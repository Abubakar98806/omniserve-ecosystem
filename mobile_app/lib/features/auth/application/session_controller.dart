import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/network/session_bridge.dart';
import '../../../core/storage/preferences.dart';
import '../data/auth_repository.dart';
import '../domain/models.dart';

@immutable
class SessionState {
  const SessionState({this.session, this.notice});

  final Session? session;

  /// Why the rider was signed out (shown once on the login screen).
  final String? notice;

  bool get isSignedIn => session != null;
}

class SessionController extends Notifier<SessionState> {
  static const _storageKey = 'omniserve.rider.session.v1';
  static const _lastEmailKey = 'omniserve.rider.last_email';

  @override
  SessionState build() {
    final prefs = ref.read(sharedPreferencesProvider);
    final restored = _decode(prefs.getString(_storageKey));

    if (restored == null || restored.isExpired) {
      if (restored != null) {
        unawaited(prefs.remove(_storageKey));
      }

      return SessionState(notice: restored == null ? null : 'Your session expired. Sign in again to continue.');
    }

    // Refresh branding and confirm the token is still valid.
    Future.microtask(refreshProfile);

    return SessionState(session: restored);
  }

  /// `POST /api/login`. Only rider accounts may use this app.
  Future<void> signIn({required String email, required String password, bool remember = false}) async {
    final repository = ref.read(authRepositoryProvider);
    final login = await repository.login(email: email, password: password, remember: remember);
    final tenant = login.tenant;

    if (tenant == null || login.user.role != 'rider') {
      _revoke(login.token);
      throw const ApiException(
        ApiErrorKind.forbidden,
        'This app is for riders. Use the OmniServe website for your account.',
      );
    }
    if (!ref.mounted) {
      return;
    }

    final session = Session(token: login.token, expiresAt: login.expiresAt, user: login.user, tenant: tenant);
    await _persist(session);
    await ref.read(sharedPreferencesProvider).setString(_lastEmailKey, email);
    state = SessionState(session: session);
  }

  /// Re-reads `GET /api/me` for the current session (fresh branding, valid token).
  Future<void> refreshProfile() async {
    final current = state.session;
    if (current == null) {
      return;
    }

    try {
      final profile = await ref.read(authRepositoryProvider).me();
      if (!ref.mounted || state.session?.token != current.token) {
        return;
      }
      final updated = current.copyWith(user: profile.user, tenant: profile.tenant ?? current.tenant);
      state = SessionState(session: updated);
      await _persist(updated);
    } on ApiException catch (error) {
      // 401 is handled by the bridge. A cancelled subscription or a tenant
      // mismatch cannot be fixed with this session.
      if (ref.mounted &&
          (error.kind == ApiErrorKind.subscriptionInactive || error.kind == ApiErrorKind.tenantMismatch)) {
        await signOut(notice: error.message);
      }
      // Network problems keep the stored session; the queue screen shows them.
    }
  }

  /// The API rejected the token (revoked, or expired).
  void expire() {
    if (!state.isSignedIn) {
      return;
    }
    unawaited(ref.read(sharedPreferencesProvider).remove(_storageKey));
    state = const SessionState(notice: 'Your session expired. Sign in again to continue.');
  }

  Future<void> signOut({String? notice}) async {
    final token = state.session?.token;
    if (token != null) {
      _revoke(token);
    }
    await ref.read(sharedPreferencesProvider).remove(_storageKey);
    if (ref.mounted) {
      state = SessionState(notice: notice);
    }
  }

  void clearNotice() {
    if (state.notice != null) {
      state = SessionState(session: state.session);
    }
  }

  /// The address used last time, to prefill the sign-in form.
  String? get lastEmail => ref.read(sharedPreferencesProvider).getString(_lastEmailKey);

  /// Best effort: the device forgets the token either way, and it expires on its own.
  void _revoke(String token) => unawaited(ref.read(authRepositoryProvider).logout(token).catchError((Object _) {}));

  Future<void> _persist(Session session) =>
      ref.read(sharedPreferencesProvider).setString(_storageKey, jsonEncode(session.toJson()));

  static Session? _decode(String? raw) {
    if (raw == null) {
      return null;
    }
    try {
      return Session.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } on Object {
      return null;
    }
  }
}

final sessionProvider = NotifierProvider<SessionController, SessionState>(SessionController.new);

/// The bridge the HTTP client uses to read the session and report a 401.
class RiverpodSessionBridge implements SessionBridge {
  RiverpodSessionBridge(this._ref);

  final Ref _ref;

  @override
  Credentials? get credentials => _ref.read(sessionProvider).session?.credentials;

  @override
  void onUnauthorized() => _ref.read(sessionProvider.notifier).expire();
}
