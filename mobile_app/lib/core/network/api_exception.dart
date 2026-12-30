import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

/// What went wrong, in terms the UI can act on.
enum ApiErrorKind {
  /// The server could not be reached (wrong address, no Wi-Fi, API not running).
  network,

  /// The server accepted the connection but did not answer in time.
  timeout,

  /// 401: the token was revoked or expired.
  sessionExpired,

  /// 402: the tenant's subscription is cancelled or past due.
  subscriptionInactive,

  /// 403 caused by the X-Tenant-Slug header not matching the user's tenant.
  tenantMismatch,

  /// Any other 403 (for example, an order assigned to another rider).
  forbidden,

  /// 404: the order (or tenant) no longer exists.
  notFound,

  /// 422 on a status change: the order moved on or the move is not allowed.
  invalidTransition,

  /// Any other 422.
  validation,

  /// 429: rate limited.
  rateLimited,

  /// 5xx.
  server,

  unknown,
}

/// A failed API call, mapped from Dio and the Laravel error format
/// (`{ "message": "...", "errors": { "field": ["..."] } }`).
@immutable
class ApiException implements Exception {
  const ApiException(this.kind, this.message, {this.statusCode, this.fieldErrors = const {}});

  factory ApiException.fromDio(DioException error) {
    final response = error.response;

    if (response == null) {
      return switch (error.type) {
        DioExceptionType.connectionTimeout ||
        DioExceptionType.sendTimeout ||
        DioExceptionType.receiveTimeout => const ApiException(
          ApiErrorKind.timeout,
          "The server took too long to answer. Render's free tier can need up to a minute to wake up, so try again.",
        ),
        DioExceptionType.cancel => const ApiException(ApiErrorKind.unknown, 'The request was cancelled.'),
        DioExceptionType.badCertificate => const ApiException(
          ApiErrorKind.network,
          "The server's HTTPS certificate is not trusted.",
        ),
        _ => ApiException(
          ApiErrorKind.network,
          'Could not reach ${error.requestOptions.uri.origin}. Check the server address and that the API is running.',
        ),
      };
    }

    final status = response.statusCode ?? 0;
    final body = response.data;
    String? serverMessage;
    final fields = <String, List<String>>{};

    if (body is Map) {
      final message = body['message'];
      if (message is String && message.trim().isNotEmpty) {
        serverMessage = message.trim();
      }
      final errors = body['errors'];
      if (errors is Map) {
        errors.forEach((key, value) {
          if (value is List) {
            fields['$key'] = value.map((item) => '$item').toList();
          }
        });
      }
    }

    switch (status) {
      case 401:
        return const ApiException(
          ApiErrorKind.sessionExpired,
          'Your session has expired. Sign in again to continue.',
          statusCode: 401,
        );
      case 402:
        return ApiException(
          ApiErrorKind.subscriptionInactive,
          serverMessage ?? "This restaurant's subscription is inactive.",
          statusCode: 402,
        );
      case 403:
        final mismatch =
            serverMessage != null &&
            (serverMessage.contains('X-Tenant-Slug') || serverMessage.contains('not attached to a tenant'));

        return mismatch
            ? const ApiException(
                ApiErrorKind.tenantMismatch,
                'This account belongs to a different restaurant. Sign in again.',
                statusCode: 403,
              )
            : ApiException(ApiErrorKind.forbidden, serverMessage ?? 'You are not allowed to do that.', statusCode: 403);
      case 404:
        if (body is! Map) {
          return const ApiException(
            ApiErrorKind.notFound,
            'The server answered 404. Check that the API address ends in /api.',
            statusCode: 404,
          );
        }

        return ApiException(
          ApiErrorKind.notFound,
          serverMessage == null || serverMessage == 'Resource not found.'
              ? 'This order no longer exists. It may have been cancelled or removed.'
              : serverMessage,
          statusCode: 404,
        );
      case 422:
        final transitionError = fields['status'] ?? fields['rider_id'];
        if (transitionError != null && transitionError.isNotEmpty) {
          return ApiException(
            ApiErrorKind.invalidTransition,
            transitionError.first,
            statusCode: 422,
            fieldErrors: fields,
          );
        }

        return ApiException(
          ApiErrorKind.validation,
          fields.values.firstOrNull?.firstOrNull ?? serverMessage ?? 'The server rejected the request.',
          statusCode: 422,
          fieldErrors: fields,
        );
      case 429:
        return const ApiException(
          ApiErrorKind.rateLimited,
          'Too many requests. Wait a moment, then try again.',
          statusCode: 429,
        );
      default:
        if (status >= 500) {
          return ApiException(
            ApiErrorKind.server,
            'The server had a problem ($status). Try again.',
            statusCode: status,
          );
        }

        return ApiException(
          ApiErrorKind.unknown,
          serverMessage ?? 'Unexpected response ($status).',
          statusCode: status,
        );
    }
  }

  /// Wraps anything that is not already an [ApiException].
  factory ApiException.from(Object error) {
    if (error is ApiException) {
      return error;
    }
    if (error is DioException) {
      return ApiException.fromDio(error);
    }

    return const ApiException(ApiErrorKind.unknown, 'The server sent a response the app could not read.');
  }

  final ApiErrorKind kind;
  final String message;
  final int? statusCode;
  final Map<String, List<String>> fieldErrors;

  String get title => switch (kind) {
    ApiErrorKind.network => "Can't reach the server",
    ApiErrorKind.timeout => 'The server is slow to respond',
    ApiErrorKind.sessionExpired => 'Session expired',
    ApiErrorKind.subscriptionInactive => 'Subscription inactive',
    ApiErrorKind.tenantMismatch => 'Wrong restaurant',
    ApiErrorKind.forbidden => 'Not allowed',
    ApiErrorKind.notFound => 'Not found',
    ApiErrorKind.invalidTransition => 'Order already updated',
    ApiErrorKind.validation => 'Check the details',
    ApiErrorKind.rateLimited => 'Slow down',
    ApiErrorKind.server => 'Server error',
    ApiErrorKind.unknown => 'Something went wrong',
  };

  /// Trying the same request again may succeed.
  bool get isRetryable => switch (kind) {
    ApiErrorKind.network ||
    ApiErrorKind.timeout ||
    ApiErrorKind.rateLimited ||
    ApiErrorKind.server ||
    ApiErrorKind.unknown => true,
    _ => false,
  };

  /// Only signing in again (possibly to another tenant) can fix this.
  bool get requiresSignIn => switch (kind) {
    ApiErrorKind.sessionExpired || ApiErrorKind.tenantMismatch || ApiErrorKind.subscriptionInactive => true,
    _ => false,
  };

  /// The server address is the likely cause.
  bool get suggestsServerSettings => kind == ApiErrorKind.network || kind == ApiErrorKind.timeout;

  @override
  String toString() => 'ApiException(${kind.name}, $statusCode): $message';
}

/// Runs an API call and turns Dio and parsing failures into [ApiException]s.
Future<T> apiCall<T>(Future<T> Function() call) async {
  try {
    return await call();
  } on ApiException {
    rethrow;
  } on DioException catch (error) {
    throw ApiException.fromDio(error);
  } on Object catch (error, stack) {
    debugPrint('Unexpected API response: $error\n$stack');
    throw ApiException.from(error);
  }
}
