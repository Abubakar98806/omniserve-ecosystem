/// API-shaped JSON for tests, matching `OrderResource` / `GET /api/rider/orders`.
library;

Map<String, dynamic> orderJson({
  int id = 1,
  String number = 'BL-ABC123',
  String status = 'ready',
  bool withLogs = true,
  bool withBranchAddress = true,
  int? riderId,
}) => {
  'id': id,
  'tenant_id': 1,
  'order_number': number,
  'type': 'delivery',
  'status': status,
  'customer': {'name': 'Aria Gupta', 'phone': '+1 917 555 0454', 'email': null},
  'delivery_address': '27 Bedford Ave, Brooklyn, NY',
  'table_number': null,
  'notes': 'Leave at the door',
  'totals': {'subtotal': 45.7, 'tax': 4.06, 'delivery_fee': 3.99, 'total': 53.75},
  'estimated_prep_mins': 12,
  'timer': {'stage_elapsed_seconds': 60, 'total_elapsed_seconds': 900, 'target_seconds': 720, 'is_late': false},
  'timeline': {
    'placed_at': '2026-12-28T10:00:00+00:00',
    'preparing_started_at': '2026-12-28T10:02:00+00:00',
    'ready_at': '2026-12-28T10:12:00+00:00',
    'dispatched_at': status == 'dispatched' ? '2026-12-28T10:15:00+00:00' : null,
    'delivered_at': null,
    'cancelled_at': null,
  },
  'branch': {'id': 1, 'name': 'Burger Lab SoHo', if (withBranchAddress) 'address': '148 Spring St, New York, NY 10012'},
  if (riderId != null) 'rider': {'id': riderId, 'name': 'Diego Ramos', 'phone': null},
  'items': [
    {
      'id': 11,
      'menu_item_id': 3,
      'name': 'Truffle Parmesan Fries',
      'quantity': 1,
      'unit_price': 6.5,
      'line_total': 6.5,
      'modifiers': [
        {'group': 'Size', 'option': 'Regular', 'price': 0},
      ],
      'prep_time_mins': 6,
      'notes': null,
    },
    {
      'id': 12,
      'menu_item_id': 9,
      'name': 'Lab Power Bowl',
      'quantity': 2,
      'unit_price': 11.9,
      'line_total': 23.8,
      'modifiers': <Map<String, dynamic>>[],
      'prep_time_mins': 8,
      'notes': 'No onions',
    },
  ],
  if (withLogs)
    'status_logs': [
      {
        'id': 1,
        'from': null,
        'to': 'pending',
        'user_id': null,
        'user': null,
        'ip_address': null,
        'note': 'Order placed via storefront.',
        'at': '2026-12-28T10:00:00+00:00',
      },
      {
        'id': 2,
        'from': 'pending',
        'to': 'preparing',
        'user_id': 4,
        'user': {'id': 4, 'name': 'Marco Rossi', 'role': 'kitchen'},
        'ip_address': null,
        'note': null,
        'at': '2026-12-28T10:02:00+00:00',
      },
      {
        'id': 3,
        'from': 'preparing',
        'to': 'ready',
        'user_id': 4,
        'user': {'id': 4, 'name': 'Marco Rossi', 'role': 'kitchen'},
        'ip_address': null,
        'note': null,
        'at': '2026-12-28T10:12:00+00:00',
      },
    ],
};

Map<String, dynamic> queueJson({
  List<Map<String, dynamic>>? available,
  List<Map<String, dynamic>>? assigned,
  int deliveredToday = 2,
}) => {
  'data': {
    'available': available ?? [orderJson()],
    'assigned': assigned ?? <Map<String, dynamic>>[],
  },
  'meta': {
    'available_count': available?.length ?? 1,
    'assigned_count': assigned?.length ?? 0,
    'delivered_today': deliveredToday,
    'server_time': DateTime.now().toUtc().toIso8601String(),
  },
};

Map<String, dynamic> tenantJson({String slug = 'burger-lab'}) => {
  'id': 1,
  'name': slug == 'burger-lab' ? 'Burger Lab' : 'Artisan Roasters',
  'slug': slug,
  'plan': 'pro',
  'subscription_status': 'active',
  'branding': {'primary_color': slug == 'burger-lab' ? '#E63946' : '#6F4E37', 'logo_url': null},
  'currency': slug == 'burger-lab' ? 'USD' : 'GBP',
  'timezone': 'America/New_York',
  'tax_rate': 8.88,
  'delivery_fee': 3.99,
};

Map<String, dynamic> riderJson() => {
  'id': 7,
  'tenant_id': 1,
  'name': 'Diego Ramos',
  'email': 'rider@burger-lab.example',
  'phone': null,
  'role': 'rider',
  'role_label': 'Rider',
};
