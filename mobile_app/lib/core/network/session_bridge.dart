import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// What the HTTP client attaches to authenticated requests.
@immutable
class Credentials {
  const Credentials({required this.token, required this.tenantSlug});

  final String token;
  final String tenantSlug;
}

/// Connects the network layer to whoever owns the session (the auth feature),
/// without core depending on features. Wired up in `main()`.
abstract interface class SessionBridge {
  /// Credentials of the signed-in rider, or null when signed out.
  Credentials? get credentials;

  /// Called when an authenticated request comes back 401.
  void onUnauthorized();
}

final sessionBridgeProvider = Provider<SessionBridge>(
  (ref) => throw UnimplementedError('sessionBridgeProvider must be overridden in main().'),
);
