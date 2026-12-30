import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/network/session_bridge.dart';
import '../../../core/utils/json.dart';
import '../domain/models.dart';

class LoginResult {
  const LoginResult({required this.token, required this.user, this.tenant, this.expiresAt});

  final String token;
  final DateTime? expiresAt;
  final AppUser user;
  final Tenant? tenant;
}

class Profile {
  const Profile({required this.user, this.tenant});

  final AppUser user;
  final Tenant? tenant;
}

class AuthRepository {
  AuthRepository(this._dio);

  final Dio _dio;

  /// `POST /api/login`. Works for every role; the caller decides who may continue.
  Future<LoginResult> login({required String email, required String password, bool remember = false}) =>
      apiCall(() async {
        final response = await _dio.post<Object?>(
          '/login',
          data: {'email': email, 'password': password, 'remember': remember},
          options: Options(extra: {publicRequest: true}),
        );
        final json = readMap(response.data);
        final token = readString(json['token']);
        if (token == null) {
          throw const FormatException('Login response has no token');
        }
        final tenant = readMapOrNull(json['tenant']);

        return LoginResult(
          token: token,
          expiresAt: readDate(json['expires_at']),
          user: AppUser.fromJson(readMap(json['user'])),
          tenant: tenant == null ? null : Tenant.fromJson(tenant),
        );
      });

  /// `POST /api/logout`: revokes the token on the server.
  Future<void> logout(String token) => apiCall(() async {
    await _dio.post<Object?>('/logout', options: Options(headers: {'Authorization': 'Bearer $token'}));
  });

  /// `GET /api/me`. Pass [credentials] to call it for a session that is not stored yet.
  Future<Profile> me({Credentials? credentials}) => apiCall(() async {
    final response = await _dio.get<Object?>(
      '/me',
      options: credentials == null
          ? null
          : Options(headers: {'Authorization': 'Bearer ${credentials.token}', tenantHeader: credentials.tenantSlug}),
    );
    final json = readMap(response.data);
    final tenant = readMapOrNull(json['tenant']);

    return Profile(
      user: AppUser.fromJson(readMap(json['user'])),
      tenant: tenant == null ? null : Tenant.fromJson(tenant),
    );
  });
}

final authRepositoryProvider = Provider<AuthRepository>((ref) => AuthRepository(ref.watch(dioProvider)));
