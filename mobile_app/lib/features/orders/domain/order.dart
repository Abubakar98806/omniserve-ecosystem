import '../../../core/utils/json.dart';

enum OrderStatus {
  pending('pending', 'New'),
  preparing('preparing', 'Preparing'),
  ready('ready', 'Ready for pickup'),
  dispatched('dispatched', 'Out for delivery'),
  delivered('delivered', 'Delivered'),
  cancelled('cancelled', 'Cancelled'),
  unknown('unknown', 'Unknown');

  const OrderStatus(this.apiValue, this.label);

  final String apiValue;
  final String label;

  static OrderStatus fromApi(Object? value) =>
      values.firstWhere((status) => status.apiValue == value, orElse: () => OrderStatus.unknown);
}

enum OrderType {
  delivery('delivery', 'Delivery'),
  pickup('pickup', 'Pickup'),
  dineIn('dine_in', 'Dine-in'),
  unknown('unknown', 'Order');

  const OrderType(this.apiValue, this.label);

  final String apiValue;
  final String label;

  static OrderType fromApi(Object? value) =>
      values.firstWhere((type) => type.apiValue == value, orElse: () => OrderType.unknown);
}

class OrderModifier {
  const OrderModifier({required this.group, required this.option, required this.price});

  factory OrderModifier.fromJson(Map<String, dynamic> json) => OrderModifier(
    group: readString(json['group']) ?? '',
    option: readString(json['option']) ?? '',
    price: readDouble(json['price']),
  );

  final String group;
  final String option;
  final double price;
}

class OrderItem {
  const OrderItem({
    required this.id,
    required this.name,
    required this.quantity,
    required this.unitPrice,
    required this.lineTotal,
    this.modifiers = const [],
    this.notes,
  });

  factory OrderItem.fromJson(Map<String, dynamic> json) => OrderItem(
    id: requireId(json, 'Order item'),
    name: readString(json['name']) ?? 'Item',
    quantity: readInt(json['quantity'], fallback: 1),
    unitPrice: readDouble(json['unit_price']),
    lineTotal: readDouble(json['line_total']),
    modifiers: readList(json['modifiers']).map(OrderModifier.fromJson).toList(),
    notes: readString(json['notes']),
  );

  final int id;
  final String name;
  final int quantity;
  final double unitPrice;
  final double lineTotal;
  final List<OrderModifier> modifiers;
  final String? notes;
}

class BranchRef {
  const BranchRef({required this.id, required this.name, this.address, this.phone});

  factory BranchRef.fromJson(Map<String, dynamic> json) => BranchRef(
    id: readInt(json['id']),
    name: readString(json['name']) ?? 'Branch',
    address: readString(json['address']),
    phone: readString(json['phone']),
  );

  final int id;
  final String name;
  final String? address;
  final String? phone;
}

class RiderRef {
  const RiderRef({required this.id, required this.name, this.phone});

  factory RiderRef.fromJson(Map<String, dynamic> json) =>
      RiderRef(id: readInt(json['id']), name: readString(json['name']) ?? 'Rider', phone: readString(json['phone']));

  final int id;
  final String name;
  final String? phone;
}

/// One row of `order_status_logs`. Everything but the target status is optional.
class StatusLog {
  const StatusLog({required this.to, this.id, this.from, this.actorName, this.actorRole, this.note, this.at});

  factory StatusLog.fromJson(Map<String, dynamic> json) {
    final user = readMapOrNull(json['user']);
    final from = json['from'];

    return StatusLog(
      id: readIntOrNull(json['id']),
      from: from == null ? null : OrderStatus.fromApi(from),
      to: OrderStatus.fromApi(json['to']),
      actorName: readString(user?['name']),
      actorRole: readString(user?['role']),
      note: readString(json['note']),
      at: readDate(json['at']),
    );
  }

  final int? id;
  final OrderStatus? from;
  final OrderStatus to;
  final String? actorName;
  final String? actorRole;
  final String? note;
  final DateTime? at;
}

class OrderTimeline {
  const OrderTimeline({
    this.placedAt,
    this.preparingStartedAt,
    this.readyAt,
    this.dispatchedAt,
    this.deliveredAt,
    this.cancelledAt,
  });

  factory OrderTimeline.fromJson(Map<String, dynamic> json) => OrderTimeline(
    placedAt: readDate(json['placed_at']),
    preparingStartedAt: readDate(json['preparing_started_at']),
    readyAt: readDate(json['ready_at']),
    dispatchedAt: readDate(json['dispatched_at']),
    deliveredAt: readDate(json['delivered_at']),
    cancelledAt: readDate(json['cancelled_at']),
  );

  final DateTime? placedAt;
  final DateTime? preparingStartedAt;
  final DateTime? readyAt;
  final DateTime? dispatchedAt;
  final DateTime? deliveredAt;
  final DateTime? cancelledAt;
}

class Order {
  const Order({
    required this.id,
    required this.orderNumber,
    required this.type,
    required this.status,
    required this.customerName,
    required this.total,
    required this.timeline,
    this.subtotal = 0,
    this.tax = 0,
    this.deliveryFee = 0,
    this.customerPhone,
    this.deliveryAddress,
    this.notes,
    this.estimatedPrepMins,
    this.branch,
    this.rider,
    this.items = const [],
    this.statusLogs,
  });

  factory Order.fromJson(Map<String, dynamic> json) {
    final customer = readMap(json['customer']);
    final totals = readMap(json['totals']);
    final branch = readMapOrNull(json['branch']);
    final rider = readMapOrNull(json['rider']);
    final logs = json['status_logs'];

    return Order(
      id: requireId(json, 'Order'),
      orderNumber: readString(json['order_number']) ?? '${json['id']}',
      type: OrderType.fromApi(json['type']),
      status: OrderStatus.fromApi(json['status']),
      customerName: readString(customer['name']) ?? 'Customer',
      customerPhone: readString(customer['phone']),
      deliveryAddress: readString(json['delivery_address']),
      notes: readString(json['notes']),
      subtotal: readDouble(totals['subtotal']),
      tax: readDouble(totals['tax']),
      deliveryFee: readDouble(totals['delivery_fee']),
      total: readDouble(totals['total']),
      estimatedPrepMins: readIntOrNull(json['estimated_prep_mins']),
      timeline: OrderTimeline.fromJson(readMap(json['timeline'])),
      branch: branch == null ? null : BranchRef.fromJson(branch),
      rider: rider == null ? null : RiderRef.fromJson(rider),
      items: readList(json['items']).map(OrderItem.fromJson).toList(),
      statusLogs: logs is List ? readList(logs).map(StatusLog.fromJson).toList() : null,
    );
  }

  final int id;
  final String orderNumber;
  final OrderType type;
  final OrderStatus status;
  final String customerName;
  final String? customerPhone;
  final String? deliveryAddress;
  final String? notes;
  final double subtotal;
  final double tax;
  final double deliveryFee;
  final double total;
  final int? estimatedPrepMins;
  final OrderTimeline timeline;
  final BranchRef? branch;
  final RiderRef? rider;
  final List<OrderItem> items;

  /// Null when the API did not include the audit trail.
  final List<StatusLog>? statusLogs;

  int get itemCount => items.fold(0, (sum, item) => sum + item.quantity);

  /// When the order entered its current stage (for the elapsed timer).
  DateTime? get stageStartedAt =>
      switch (status) {
        OrderStatus.dispatched => timeline.dispatchedAt ?? timeline.readyAt,
        OrderStatus.ready => timeline.readyAt ?? timeline.preparingStartedAt,
        OrderStatus.delivered => timeline.deliveredAt,
        _ => timeline.placedAt,
      } ??
      timeline.placedAt;
}

/// `GET /api/rider/orders`.
class RiderQueue {
  const RiderQueue({required this.available, required this.assigned, this.deliveredToday = 0, this.serverTime});

  factory RiderQueue.fromJson(Map<String, dynamic> json) {
    final data = readMap(json['data']);
    final meta = readMap(json['meta']);

    return RiderQueue(
      available: readList(data['available']).map(Order.fromJson).toList(),
      assigned: readList(data['assigned']).map(Order.fromJson).toList(),
      deliveredToday: readInt(meta['delivered_today']),
      serverTime: readDate(meta['server_time']),
    );
  }

  /// Ready delivery orders nobody has picked up.
  final List<Order> available;

  /// Orders out for delivery with this rider.
  final List<Order> assigned;
  final int deliveredToday;
  final DateTime? serverTime;

  Order? find(int id) {
    for (final order in [...available, ...assigned]) {
      if (order.id == id) {
        return order;
      }
    }

    return null;
  }

  /// The queue after the server accepted a status change on [updated].
  RiderQueue apply(Order updated) {
    final available = this.available.where((order) => order.id != updated.id).toList();
    final assigned = this.assigned.where((order) => order.id != updated.id).toList();
    var deliveredToday = this.deliveredToday;

    switch (updated.status) {
      case OrderStatus.ready when updated.rider == null:
        available.add(updated);
      case OrderStatus.dispatched:
        assigned.add(updated);
      case OrderStatus.delivered:
        deliveredToday++;
      default:
        break;
    }

    return RiderQueue(available: available, assigned: assigned, deliveredToday: deliveredToday, serverTime: serverTime);
  }
}

/// One line of the audit timeline on the detail screen.
class AuditEntry {
  const AuditEntry({required this.title, required this.status, this.at, this.actor, this.note});

  final String title;
  final OrderStatus status;
  final DateTime? at;
  final String? actor;
  final String? note;
}

String _roleLabel(String role) => switch (role) {
  'owner' => 'Owner',
  'kitchen' => 'Kitchen',
  'rider' => 'Rider',
  'super_admin' => 'Super admin',
  _ => role,
};

/// The audit trail from `status_logs` when the API sent it, otherwise rebuilt
/// from the timeline timestamps (without actors). `fromLogs` says which.
({List<AuditEntry> entries, bool fromLogs}) buildAuditTrail(Order order) {
  final logs = order.statusLogs;

  if (logs != null && logs.isNotEmpty) {
    return (
      fromLogs: true,
      entries: [
        for (final log in logs)
          AuditEntry(
            title: log.from == null ? 'Order placed' : log.to.label,
            status: log.to,
            at: log.at,
            actor: log.actorName != null
                ? '${log.actorName}${log.actorRole == null ? '' : ' · ${_roleLabel(log.actorRole!)}'}'
                : (log.from == null ? 'Customer (storefront)' : null),
            note: log.note,
          ),
      ],
    );
  }

  final timeline = order.timeline;
  final entries = <AuditEntry>[
    if (timeline.placedAt != null)
      AuditEntry(title: 'Order placed', status: OrderStatus.pending, at: timeline.placedAt),
    if (timeline.preparingStartedAt != null)
      AuditEntry(title: OrderStatus.preparing.label, status: OrderStatus.preparing, at: timeline.preparingStartedAt),
    if (timeline.readyAt != null)
      AuditEntry(title: OrderStatus.ready.label, status: OrderStatus.ready, at: timeline.readyAt),
    if (timeline.dispatchedAt != null)
      AuditEntry(
        title: OrderStatus.dispatched.label,
        status: OrderStatus.dispatched,
        at: timeline.dispatchedAt,
        actor: order.rider == null ? null : '${order.rider!.name} · Rider',
      ),
    if (timeline.deliveredAt != null)
      AuditEntry(title: OrderStatus.delivered.label, status: OrderStatus.delivered, at: timeline.deliveredAt),
    if (timeline.cancelledAt != null)
      AuditEntry(title: OrderStatus.cancelled.label, status: OrderStatus.cancelled, at: timeline.cancelledAt),
  ];

  return (fromLogs: false, entries: entries);
}
