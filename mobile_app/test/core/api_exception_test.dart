import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile_app/core/network/api_exception.dart';

DioException _response(int status, Object? data) {
  final options = RequestOptions(path: '/rider/orders', baseUrl: 'http://10.0.2.2:8000/api');

  return DioException(
    requestOptions: options,
    type: DioExceptionType.badResponse,
    response: Response(requestOptions: options, statusCode: status, data: data),
  );
}

void main() {
  group('ApiException.fromDio', () {
    test('401 means the session expired and needs a new sign-in', () {
      final error = ApiException.fromDio(_response(401, {'message': 'Unauthenticated.'}));

      expect(error.kind, ApiErrorKind.sessionExpired);
      expect(error.requiresSignIn, isTrue);
      expect(error.isRetryable, isFalse);
    });

    test('402 keeps the server message about the inactive subscription', () {
      final error = ApiException.fromDio(_response(402, {'message': "This tenant's subscription is inactive."}));

      expect(error.kind, ApiErrorKind.subscriptionInactive);
      expect(error.message, "This tenant's subscription is inactive.");
      expect(error.requiresSignIn, isTrue);
    });

    test('403 from the X-Tenant-Slug check is a tenant mismatch', () {
      final error = ApiException.fromDio(
        _response(403, {'message': "The X-Tenant-Slug header does not match the authenticated user's tenant."}),
      );

      expect(error.kind, ApiErrorKind.tenantMismatch);
    });

    test('other 403s keep the reason, such as another rider owning the order', () {
      final error = ApiException.fromDio(_response(403, {'message': 'This order is assigned to another rider.'}));

      expect(error.kind, ApiErrorKind.forbidden);
      expect(error.message, 'This order is assigned to another rider.');
    });

    test('404 from Laravel explains the order is gone; a non-JSON 404 points at the address', () {
      expect(
        ApiException.fromDio(_response(404, {'message': 'Resource not found.'})).message,
        contains('no longer exists'),
      );
      expect(ApiException.fromDio(_response(404, '<html>Not Found</html>')).message, contains('/api'));
    });

    test('422 on status is an invalid transition with the first validation message', () {
      final error = ApiException.fromDio(
        _response(422, {
          'message': 'The order is already dispatched.',
          'errors': {
            'status': ['The order is already dispatched.'],
          },
        }),
      );

      expect(error.kind, ApiErrorKind.invalidTransition);
      expect(error.message, 'The order is already dispatched.');
    });

    test('timeouts and unreachable hosts are retryable and suggest the server settings', () {
      final options = RequestOptions(path: '/ping', baseUrl: 'http://192.168.1.20:8000/api');
      final timeout = ApiException.fromDio(
        DioException(requestOptions: options, type: DioExceptionType.receiveTimeout),
      );
      final offline = ApiException.fromDio(
        DioException(requestOptions: options, type: DioExceptionType.connectionError),
      );

      expect(timeout.kind, ApiErrorKind.timeout);
      expect(offline.kind, ApiErrorKind.network);
      expect(offline.message, contains('192.168.1.20:8000'));
      expect(offline.isRetryable && offline.suggestsServerSettings, isTrue);
    });
  });
}
