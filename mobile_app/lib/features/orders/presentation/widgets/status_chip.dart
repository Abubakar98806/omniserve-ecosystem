import 'package:flutter/material.dart';

import '../../domain/order.dart';

({Color background, Color foreground, IconData icon}) statusStyle(OrderStatus status, ColorScheme scheme) =>
    switch (status) {
      OrderStatus.ready => (
        background: const Color(0xFFDCFCE7),
        foreground: const Color(0xFF166534),
        icon: Icons.inventory_2_rounded,
      ),
      OrderStatus.dispatched => (
        background: const Color(0xFFE0E7FF),
        foreground: const Color(0xFF3730A3),
        icon: Icons.delivery_dining_rounded,
      ),
      OrderStatus.delivered => (
        background: const Color(0xFFD1FAE5),
        foreground: const Color(0xFF065F46),
        icon: Icons.task_alt_rounded,
      ),
      OrderStatus.cancelled => (
        background: scheme.errorContainer,
        foreground: scheme.onErrorContainer,
        icon: Icons.cancel_rounded,
      ),
      OrderStatus.preparing => (
        background: const Color(0xFFFEF3C7),
        foreground: const Color(0xFF92400E),
        icon: Icons.local_fire_department_rounded,
      ),
      _ => (
        background: scheme.surfaceContainerHighest,
        foreground: scheme.onSurfaceVariant,
        icon: Icons.receipt_rounded,
      ),
    };

class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.status});

  final OrderStatus status;

  @override
  Widget build(BuildContext context) {
    final style = statusStyle(status, Theme.of(context).colorScheme);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(color: style.background, borderRadius: BorderRadius.circular(999)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(style.icon, size: 14, color: style.foreground),
          const SizedBox(width: 4),
          Flexible(
            child: Text(
              status.label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(color: style.foreground, fontWeight: FontWeight.w600, fontSize: 12),
            ),
          ),
        ],
      ),
    );
  }
}
