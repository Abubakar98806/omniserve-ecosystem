/// Contract test against a running OmniServe API (not run by default).
///
///   php artisan migrate:fresh --seed && php artisan serve
///   flutter test test/contract --dart-define=OMNISERVE_LIVE_API=http://127.0.0.1:8000/api
///     --dart-define=OMNISERVE_SEED_PASSWORD="$SEED_USER_PASSWORD"
///
/// It changes order statuses, so run it against a throwaway database only.
library;

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile_app/core/network/api_client.dart';
import 'package:mobile_app/core/network/api_exception.dart';
import 'package:mobile_app/core/network/session_bridge.dart';
import 'package:mobile_app/features/auth/data/auth_repository.dart';
import 'package:mobile_app/features/orders/data/orders_repository.dart';
import 'package:mobile_app/features/orders/domain/order.dart';

const String liveApi = String.fromEnvironment('OMNISERVE_LIVE_API');
const String seedPassword = String.fromEnvironment('OMNISERVE_SEED_PASSWORD');

class _StaticBridge implements SessionBridge {
  _StaticBridge(this.credentials);

  @override
  Credentials? credentials;

  int unauthorizedCalls = 0;

  @override
  void onUnauthorized() => unauthorizedCalls++;
}

Dio _dio(SessionBridge bridge) =>
    Dio(BaseOptions(baseUrl: liveApi, headers: const {'Accept': 'application/json'}))
      ..interceptors.add(SessionInterceptor(bridge));

Future<Credentials> _login(String role, String slug) async {
  final response = await Dio(
    BaseOptions(baseUrl: liveApi),
  ).post<Map<String, dynamic>>('/login', data: {'email': '$role@$slug.example', 'password': seedPassword});

  return Credentials(token: response.data!['token'] as String, tenantSlug: slug);
}

/// Has the kitchen push a delivery order to `ready`, so the rider has a pickup.
Future<int> _prepareReadyDeliveryOrder() async {
  final kitchen = _dio(_StaticBridge(await _login('kitchen', 'burger-lab')));
  final board = (await kitchen.get<Map<String, dynamic>>('/kds/orders')).data!['data'] as Map<String, dynamic>;

  for (final status in ['ready', 'preparing', 'pending']) {
    for (final order in (board[status] as List).cast<Map<String, dynamic>>()) {
      if (order['type'] != 'delivery') {
        continue;
      }
      final id = order['id'] as int;
      if (status == 'pending') {
        await kitchen.patch<Object?>('/orders/$id/status', data: {'status': 'preparing'});
      }
      if (status != 'ready') {
        await kitchen.patch<Object?>('/orders/$id/status', data: {'status': 'ready'});
      }

      return id;
    }
  }

  throw StateError('No live delivery order on the Burger Lab KDS. Reseed the database.');
}

void main() {
  final skip = liveApi.isEmpty || seedPassword.isEmpty
      ? 'Pass OMNISERVE_LIVE_API and OMNISERVE_SEED_PASSWORD as --dart-define to run'
      : null;

  test('rider login, /me branding, queue, pickup and delivery against the real API', () async {
    final auth = AuthRepository(Dio(BaseOptions(baseUrl: liveApi)));
    final login = await auth.login(email: 'rider@burger-lab.example', password: seedPassword);
    final credentials = Credentials(token: login.token, tenantSlug: 'burger-lab');
    final profile = await auth.me(credentials: credentials);

    expect(profile.user.role, 'rider');
    expect(profile.tenant?.slug, 'burger-lab');
    expect(profile.tenant?.primaryColorHex, '#E63946');
    expect(profile.tenant?.currency, 'USD');

    final orderId = await _prepareReadyDeliveryOrder();
    final bridge = _StaticBridge(credentials);
    final orders = OrdersRepository(_dio(bridge));

    final queue = await orders.fetchRiderQueue();
    final job = queue.available.firstWhere((order) => order.id == orderId);
    expect(job.status, OrderStatus.ready);
    expect(job.branch?.name, isNotEmpty);
    expect(job.branch?.address, isNotEmpty, reason: 'branch.address is sent by the rider API');
    expect(job.statusLogs, isNotNull, reason: 'status_logs are sent by the rider API');
    expect(job.statusLogs!.last.to, OrderStatus.ready);
    expect(job.items, isNotEmpty);

    final dispatched = await orders.updateStatus(orderId, OrderStatus.dispatched);
    expect(dispatched.status, OrderStatus.dispatched);
    expect(dispatched.rider?.id, profile.user.id, reason: 'the rider self-assigns on dispatch');
    expect(dispatched.statusLogs?.last.actorRole, 'rider');

    final afterPickup = await orders.fetchRiderQueue();
    expect(afterPickup.assigned.map((order) => order.id), contains(orderId));
    expect(afterPickup.available.map((order) => order.id), isNot(contains(orderId)));

    // Confirming the same pickup twice is rejected as an invalid transition (422).
    await expectLater(
      orders.updateStatus(orderId, OrderStatus.dispatched),
      throwsA(isA<ApiException>().having((error) => error.kind, 'kind', ApiErrorKind.invalidTransition)),
    );

    final delivered = await orders.updateStatus(orderId, OrderStatus.delivered);
    expect(delivered.status, OrderStatus.delivered);
    expect((await orders.fetchRiderQueue()).deliveredToday, afterPickup.deliveredToday + 1);
    expect(bridge.unauthorizedCalls, 0);
  }, skip: skip);

  test('error contract: 404, 403 tenant mismatch and 401', () async {
    final credentials = await _login('rider', 'burger-lab');

    // 404: an order that does not exist (or belongs to another tenant).
    final orders = OrdersRepository(_dio(_StaticBridge(credentials)));
    await expectLater(
      orders.updateStatus(99999999, OrderStatus.dispatched),
      throwsA(isA<ApiException>().having((error) => error.kind, 'kind', ApiErrorKind.notFound)),
    );

    // 403: the X-Tenant-Slug header names another tenant.
    final mismatched = OrdersRepository(
      _dio(_StaticBridge(Credentials(token: credentials.token, tenantSlug: 'artisan-roasters'))),
    );
    await expectLater(
      mismatched.fetchRiderQueue(),
      throwsA(isA<ApiException>().having((error) => error.kind, 'kind', ApiErrorKind.tenantMismatch)),
    );

    // 401: a revoked token is reported to the session bridge.
    final revokedBridge = _StaticBridge(const Credentials(token: '1|not-a-real-token', tenantSlug: 'burger-lab'));
    await expectLater(
      OrdersRepository(_dio(revokedBridge)).fetchRiderQueue(),
      throwsA(isA<ApiException>().having((error) => error.kind, 'kind', ApiErrorKind.sessionExpired)),
    );
    expect(revokedBridge.unauthorizedCalls, 1);
  }, skip: skip);
}
