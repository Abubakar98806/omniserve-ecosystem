import 'package:flutter_test/flutter_test.dart';
import 'package:mobile_app/features/orders/domain/order.dart';

import '../../support/fixtures.dart';

void main() {
  test('parses an order from the rider queue', () {
    final order = Order.fromJson(orderJson());

    expect(order.orderNumber, 'BL-ABC123');
    expect(order.status, OrderStatus.ready);
    expect(order.branch?.address, '148 Spring St, New York, NY 10012');
    expect(order.itemCount, 3);
    expect(order.total, 53.75);
    expect(order.items.first.modifiers.single.option, 'Regular');
    expect(order.stageStartedAt, DateTime.parse('2026-12-28T10:12:00+00:00'));
  });

  test('tolerates missing optional fields', () {
    final json = orderJson(withLogs: false, withBranchAddress: false)
      ..remove('notes')
      ..remove('estimated_prep_mins');
    final order = Order.fromJson(json);

    expect(order.branch?.address, isNull);
    expect(order.statusLogs, isNull);
    expect(order.notes, isNull);
  });

  test('the audit trail uses status_logs with actors when they are sent', () {
    final trail = buildAuditTrail(Order.fromJson(orderJson()));

    expect(trail.fromLogs, isTrue);
    expect(trail.entries.map((entry) => entry.title), ['Order placed', 'Preparing', 'Ready for pickup']);
    expect(trail.entries.first.actor, 'Customer (storefront)');
    expect(trail.entries.last.actor, 'Marco Rossi · Kitchen');
  });

  test('without status_logs the audit trail falls back to the timeline', () {
    final trail = buildAuditTrail(Order.fromJson(orderJson(status: 'dispatched', withLogs: false, riderId: 7)));

    expect(trail.fromLogs, isFalse);
    expect(trail.entries.map((entry) => entry.status), [
      OrderStatus.pending,
      OrderStatus.preparing,
      OrderStatus.ready,
      OrderStatus.dispatched,
    ]);
    expect(trail.entries.last.actor, 'Diego Ramos · Rider');
  });

  test('applying a transition moves the order between queues', () {
    final queue = RiderQueue.fromJson(queueJson(deliveredToday: 2));

    final picked = queue.apply(Order.fromJson(orderJson(status: 'dispatched', riderId: 7)));
    expect(picked.available, isEmpty);
    expect(picked.assigned.single.status, OrderStatus.dispatched);

    final delivered = picked.apply(Order.fromJson(orderJson(status: 'delivered', riderId: 7)));
    expect(delivered.assigned, isEmpty);
    expect(delivered.deliveredToday, 3);
  });
}
