import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/app.dart';
import 'package:mobile_app/core/network/api_exception.dart';
import 'package:mobile_app/core/network/session_bridge.dart';
import 'package:mobile_app/core/storage/preferences.dart';
import 'package:mobile_app/features/auth/application/session_controller.dart';
import 'package:mobile_app/features/auth/data/auth_repository.dart';
import 'package:mobile_app/features/auth/domain/models.dart';
import 'package:mobile_app/features/orders/data/orders_repository.dart';
import 'package:mobile_app/features/orders/domain/order.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'fixtures.dart';

class FakeAuthRepository extends AuthRepository {
  FakeAuthRepository() : super(Dio());

  final List<(String, String, bool)> logins = [];
  final List<String> revoked = [];
  String role = 'rider';
  ApiException? loginError;

  @override
  Future<LoginResult> login({required String email, required String password, bool remember = false}) async {
    logins.add((email, password, remember));
    final error = loginError;
    if (error != null) {
      throw error;
    }

    final tenantSlug = email.split('@').last.split('.').first;

    return LoginResult(
      token: '1|test-token-$tenantSlug',
      expiresAt: DateTime.now().add(const Duration(hours: 12)),
      user: AppUser.fromJson({...riderJson(), 'role': role}),
      tenant: Tenant.fromJson(tenantJson(slug: tenantSlug)),
    );
  }

  @override
  Future<void> logout(String token) async => revoked.add(token);

  @override
  Future<Profile> me({Credentials? credentials}) async => Profile(
    user: AppUser.fromJson(riderJson()),
    tenant: Tenant.fromJson(tenantJson(slug: credentials?.tenantSlug ?? 'burger-lab')),
  );
}

class FakeOrdersRepository extends OrdersRepository {
  FakeOrdersRepository(this.queue) : super(Dio());

  Map<String, dynamic> queue;
  final List<(int, OrderStatus)> transitions = [];
  ApiException? transitionError;
  int fetchCount = 0;

  @override
  Future<RiderQueue> fetchRiderQueue() async {
    fetchCount++;

    return RiderQueue.fromJson(queue);
  }

  @override
  Future<Order> updateStatus(int orderId, OrderStatus status) async {
    transitions.add((orderId, status));
    final error = transitionError;
    if (error != null) {
      throw error;
    }

    final current = RiderQueue.fromJson(queue).find(orderId)!;
    final updated = orderJson(id: orderId, number: current.orderNumber, status: status.apiValue, riderId: 7);
    queue = queueJson(
      available: [
        for (final order in (queue['data'] as Map)['available'] as List)
          if ((order as Map)['id'] != orderId) order as Map<String, dynamic>,
      ],
      assigned: status == OrderStatus.dispatched ? [updated] : [],
    );

    return Order.fromJson(updated);
  }
}

/// The real app with fake repositories and in-memory preferences.
Future<Widget> buildTestApp({
  required FakeAuthRepository auth,
  required FakeOrdersRepository orders,
  Map<String, Object> preferences = const {},
}) async {
  SharedPreferences.setMockInitialValues(preferences);
  final prefs = await SharedPreferences.getInstance();

  return ProviderScope(
    retry: (retryCount, error) => null,
    overrides: [
      sharedPreferencesProvider.overrideWithValue(prefs),
      sessionBridgeProvider.overrideWith(RiverpodSessionBridge.new),
      authRepositoryProvider.overrideWithValue(auth),
      ordersRepositoryProvider.overrideWithValue(orders),
    ],
    child: const OmniServeRiderApp(),
  );
}
