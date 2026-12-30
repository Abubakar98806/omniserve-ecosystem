import 'package:flutter/material.dart';

import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/elapsed_label.dart';
import '../../domain/order.dart';
import 'status_chip.dart';

/// A job in the rider's queue with its one primary action.
class OrderCard extends StatelessWidget {
  const OrderCard({
    super.key,
    required this.order,
    required this.currency,
    required this.clockSkew,
    required this.busy,
    required this.onOpen,
    required this.onPrimaryAction,
    this.verifiedCount = 0,
  });

  final Order order;
  final String currency;
  final Duration clockSkew;
  final bool busy;
  final VoidCallback onOpen;
  final VoidCallback onPrimaryAction;

  /// Items already checked off (pickup only).
  final int verifiedCount;

  bool get _isPickup => order.status == OrderStatus.ready;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final since = order.stageStartedAt;
    final itemLines = order.items.length;

    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onOpen,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      '#${order.orderNumber}',
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontFamily: 'monospace',
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  if (since != null)
                    ElapsedLabel(
                      since: since,
                      clockSkew: clockSkew,
                      builder: (context, elapsed, formatted) {
                        // A pickup waiting over 10 minutes is getting cold.
                        final waiting = _isPickup && elapsed.inMinutes >= 10;

                        return Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.timer_outlined,
                              size: 16,
                              color: waiting ? scheme.error : scheme.onSurfaceVariant,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              _isPickup ? 'Ready $formatted' : 'Out $formatted',
                              style: theme.textTheme.labelLarge?.copyWith(
                                fontFeatures: const [FontFeature.tabularFigures()],
                                color: waiting ? scheme.error : scheme.onSurfaceVariant,
                                fontWeight: waiting ? FontWeight.w700 : FontWeight.w500,
                              ),
                            ),
                          ],
                        );
                      },
                    ),
                ],
              ),
              const SizedBox(height: 8),
              StatusChip(status: order.status),
              const SizedBox(height: 12),
              if (order.branch != null)
                _InfoRow(
                  icon: Icons.storefront_rounded,
                  title: order.branch!.name,
                  subtitle: order.branch!.address,
                  label: 'Pick up from',
                ),
              _InfoRow(
                icon: Icons.location_on_rounded,
                title: order.customerName,
                subtitle: order.deliveryAddress,
                label: 'Deliver to',
              ),
              const Divider(height: 24),
              Row(
                children: [
                  Icon(Icons.shopping_bag_outlined, size: 18, color: scheme.onSurfaceVariant),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text.rich(
                      TextSpan(
                        text: pluralize(order.itemCount, 'item'),
                        children: [
                          if (_isPickup && itemLines > 0)
                            TextSpan(
                              text: ' · $verifiedCount/$itemLines checked',
                              style: theme.textTheme.bodySmall?.copyWith(
                                color: verifiedCount == itemLines ? Colors.green.shade700 : scheme.onSurfaceVariant,
                              ),
                            ),
                        ],
                      ),
                      style: theme.textTheme.bodyMedium,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    formatMoney(order.total, currency),
                    style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              FilledButton.icon(
                onPressed: busy ? null : onPrimaryAction,
                icon: busy
                    ? SizedBox.square(
                        dimension: 20,
                        child: CircularProgressIndicator(strokeWidth: 2.5, color: scheme.onSurfaceVariant),
                      )
                    : Icon(_isPickup ? Icons.inventory_2_rounded : Icons.task_alt_rounded),
                label: Text(busy ? 'Updating…' : (_isPickup ? 'Confirm Pickup' : 'Mark Delivered')),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.icon, required this.title, required this.label, this.subtitle});

  final IconData icon;
  final String title;
  final String? subtitle;
  final String label;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: scheme.primary),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label.toUpperCase(),
                  style: theme.textTheme.labelSmall?.copyWith(color: scheme.outline, letterSpacing: 0.8),
                ),
                Text(title, style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                if (subtitle != null)
                  Text(subtitle!, style: theme.textTheme.bodySmall?.copyWith(color: scheme.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
