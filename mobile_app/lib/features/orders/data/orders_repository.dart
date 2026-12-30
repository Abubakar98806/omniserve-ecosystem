import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/utils/json.dart';
import '../domain/order.dart';

class OrdersRepository {
  OrdersRepository(this._dio);

  final Dio _dio;

  /// `GET /api/rider/orders`: ready orders to pick up and this rider's deliveries.
  Future<RiderQueue> fetchRiderQueue() => apiCall(() async {
    final response = await _dio.get<Object?>('/rider/orders');

    return RiderQueue.fromJson(readMap(response.data));
  });

  /// `PATCH /api/orders/{id}/status`. The rider becomes the assignee on `dispatched`.
  Future<Order> updateStatus(int orderId, OrderStatus status) => apiCall(() async {
    final response = await _dio.patch<Object?>('/orders/$orderId/status', data: {'status': status.apiValue});

    return Order.fromJson(readMap(readMap(response.data)['data']));
  });
}

final ordersRepositoryProvider = Provider<OrdersRepository>((ref) => OrdersRepository(ref.watch(dioProvider)));
