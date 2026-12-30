import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/api_config.dart';
import 'session_bridge.dart';

/// Request extra: send without the session's Authorization / X-Tenant-Slug headers.
const String publicRequest = 'omniserve.public';

const String _sentToken = 'omniserve.sent_token';
const String tenantHeader = 'X-Tenant-Slug';

/// The app's HTTP client, rebuilt whenever the server address changes.
final dioProvider = Provider<Dio>((ref) {
  final baseUrl = ref.watch(apiSettingsProvider.select((settings) => settings.baseUrl));
  final bridge = ref.watch(sessionBridgeProvider);

  final dio = Dio(
    BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: const Duration(seconds: 20),
      // Render's free tier can take close to a minute to wake up.
      receiveTimeout: const Duration(seconds: 75),
      headers: const {'Accept': 'application/json'},
    ),
  );
  dio.interceptors.add(SessionInterceptor(bridge));
  ref.onDispose(() => dio.close(force: true));

  return dio;
});

/// Adds `Authorization: Bearer <token>` and `X-Tenant-Slug` to every authenticated
/// request and reports a 401 on the current session to the [SessionBridge].
class SessionInterceptor extends Interceptor {
  SessionInterceptor(this._bridge);

  final SessionBridge _bridge;

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    final explicitAuth = options.headers.containsKey('Authorization');

    if (options.extra[publicRequest] != true && !explicitAuth) {
      final credentials = _bridge.credentials;
      if (credentials != null) {
        options.headers['Authorization'] = 'Bearer ${credentials.token}';
        options.headers[tenantHeader] = credentials.tenantSlug;
        options.extra[_sentToken] = credentials.token;
      }
    }

    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    final sentToken = err.requestOptions.extra[_sentToken];

    // Only expire the session the request was made with (not a newer one).
    if (err.response?.statusCode == 401 && sentToken != null && sentToken == _bridge.credentials?.token) {
      _bridge.onUnauthorized();
    }

    handler.next(err);
  }
}
