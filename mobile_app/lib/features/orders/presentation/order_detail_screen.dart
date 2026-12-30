import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/utils/formatters.dart';
import '../../../core/widgets/elapsed_label.dart';
import '../../auth/application/session_controller.dart';
import '../application/rider_queue_controller.dart';
import '../domain/order.dart';
import 'order_actions.dart';
import 'widgets/audit_timeline.dart';
import 'widgets/status_chip.dart';

/// Pickup verification (item checklist), order details and the audit trail.
class OrderDetailScreen extends ConsumerWidget {
  const OrderDetailScreen({super.key, required this.orderId});

  final int? orderId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final id = orderId;
    final order = id == null ? null : ref.watch(riderOrderProvider(id));
    final queueState = ref.watch(riderQueueProvider);

    if (order == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Order')),
        body: queueState.queue == null && queueState.isLoading
            ? const Center(child: CircularProgressIndicator())
            : _GoneState(onBack: () => context.canPop() ? context.pop() : context.go('/orders')),
      );
    }

    final currency = ref.watch(sessionProvider.select((state) => state.session?.tenant.currency)) ?? 'USD';
    final verified = ref.watch(itemVerificationProvider)[order.id] ?? const <int>{};
    final isPickup = order.status == OrderStatus.ready;
    final busy = queueState.busyOrderIds.contains(order.id);
    final allVerified = isFullyVerified(ref.watch(itemVerificationProvider), order);

    return Scaffold(
      appBar: AppBar(
        title: Text(
          '#${order.orderNumber}',
          style: const TextStyle(fontFamily: 'monospace', fontWeight: FontWeight.w700),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.read(riderQueueProvider.notifier).refresh(force: true),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
          children: [
            _SummaryCard(order: order, clockSkew: queueState.clockSkew),
            const SizedBox(height: 16),
            _Section(
              title: isPickup ? 'Verify items' : 'Items',
              trailing: isPickup && order.items.isNotEmpty
                  ? TextButton(
                      onPressed: () {
                        final notifier = ref.read(itemVerificationProvider.notifier);
                        allVerified
                            ? notifier.clear(order.id)
                            : notifier.setAll(order.id, order.items.map((item) => item.id));
                      },
                      child: Text(allVerified ? 'Uncheck all' : 'Check all'),
                    )
                  : null,
              subtitle: isPickup
                  ? '${verified.length} of ${order.items.length} checked. Tap each item as you bag it.'
                  : 'Verified at pickup.',
              child: Column(
                children: [
                  for (final item in order.items)
                    _ItemTile(
                      item: item,
                      currency: currency,
                      interactive: isPickup,
                      checked: !isPickup || verified.contains(item.id),
                      onToggle: () => ref.read(itemVerificationProvider.notifier).toggle(order.id, item.id),
                    ),
                  if (order.items.isEmpty) const Text('This order has no items.'),
                ],
              ),
            ),
            const SizedBox(height: 16),
            _Section(
              title: 'Totals',
              child: _Totals(order: order, currency: currency),
            ),
            const SizedBox(height: 16),
            _Section(
              title: 'Status history',
              child: AuditTimeline(order: order),
            ),
          ],
        ),
      ),
      bottomNavigationBar: _ActionBar(
        order: order,
        busy: busy,
        canConfirmPickup: allVerified,
        onConfirmPickup: () async {
          if (await confirmPickup(context, ref, order) && context.mounted) {
            context.pop();
          }
        },
        onMarkDelivered: () async {
          if (await markDelivered(context, ref, order) && context.mounted) {
            context.pop();
          }
        },
      ),
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({required this.order, required this.clockSkew});

  final Order order;
  final Duration clockSkew;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final since = order.stageStartedAt;
    final branch = order.branch;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Wrap(
                    spacing: 8,
                    runSpacing: 4,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      StatusChip(status: order.status),
                      Text(
                        order.type.label,
                        style: theme.textTheme.labelLarge?.copyWith(color: scheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                if (since != null)
                  ElapsedLabel(
                    since: since,
                    clockSkew: clockSkew,
                    builder: (context, elapsed, formatted) => Text(
                      formatted,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontFeatures: const [FontFeature.tabularFigures()],
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
              ],
            ),
            const Divider(height: 28),
            if (branch != null)
              _Detail(
                icon: Icons.storefront_rounded,
                label: 'Pick up from',
                value: branch.name,
                extra: [?branch.address, ?branch.phone],
              ),
            _Detail(
              icon: Icons.person_rounded,
              label: 'Customer',
              value: order.customerName,
              extra: [?order.customerPhone],
            ),
            if (order.deliveryAddress != null)
              _Detail(icon: Icons.location_on_rounded, label: 'Deliver to', value: order.deliveryAddress!),
            if (order.rider != null)
              _Detail(icon: Icons.delivery_dining_rounded, label: 'Rider', value: order.rider!.name),
            if (order.notes != null)
              Container(
                width: double.infinity,
                margin: const EdgeInsets.only(top: 4),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: const Color(0xFFFEF3C7), borderRadius: BorderRadius.circular(12)),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(Icons.sticky_note_2_rounded, size: 18, color: Color(0xFF92400E)),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(order.notes!, style: const TextStyle(color: Color(0xFF78350F))),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _Detail extends StatelessWidget {
  const _Detail({required this.icon, required this.label, required this.value, this.extra = const []});

  final IconData icon;
  final String label;
  final String value;
  final List<String> extra;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 20, color: scheme.primary),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label.toUpperCase(),
                  style: theme.textTheme.labelSmall?.copyWith(color: scheme.outline, letterSpacing: 0.8),
                ),
                SelectableText(value, style: theme.textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w600)),
                for (final line in extra)
                  SelectableText(line, style: theme.textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.child, this.subtitle, this.trailing});

  final String title;
  final String? subtitle;
  final Widget? trailing;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(title, style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                ),
                ?trailing,
              ],
            ),
            if (subtitle != null)
              Text(subtitle!, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
            const SizedBox(height: 12),
            child,
          ],
        ),
      ),
    );
  }
}

class _ItemTile extends StatelessWidget {
  const _ItemTile({
    required this.item,
    required this.currency,
    required this.interactive,
    required this.checked,
    required this.onToggle,
  });

  final OrderItem item;
  final String currency;
  final bool interactive;
  final bool checked;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final done = checked;

    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: done && interactive
            ? Colors.green.withValues(alpha: 0.08)
            : scheme.surfaceContainerHighest.withValues(alpha: 0.35),
        borderRadius: BorderRadius.circular(12),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: interactive ? onToggle : null,
          child: Semantics(
            checked: interactive ? done : null,
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 150),
                    width: 26,
                    height: 26,
                    decoration: BoxDecoration(
                      color: done ? Colors.green.shade600 : Colors.transparent,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: done ? Colors.green.shade600 : scheme.outline, width: 2),
                    ),
                    child: done ? const Icon(Icons.check_rounded, size: 18, color: Colors.white) : null,
                  ),
                  const SizedBox(width: 12),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(color: scheme.primary, borderRadius: BorderRadius.circular(6)),
                    child: Text(
                      '${item.quantity}×',
                      style: TextStyle(color: scheme.onPrimary, fontWeight: FontWeight.w700),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          item.name,
                          style: theme.textTheme.bodyLarge?.copyWith(
                            fontWeight: FontWeight.w600,
                            decoration: done && interactive ? TextDecoration.lineThrough : null,
                          ),
                        ),
                        if (item.modifiers.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Wrap(
                              spacing: 6,
                              runSpacing: 4,
                              children: [
                                for (final modifier in item.modifiers)
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                    decoration: BoxDecoration(
                                      color: scheme.secondaryContainer,
                                      borderRadius: BorderRadius.circular(6),
                                    ),
                                    child: Text(
                                      modifier.option,
                                      style: TextStyle(fontSize: 12, color: scheme.onSecondaryContainer),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        if (item.notes != null)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text(
                              '“${item.notes}”',
                              style: theme.textTheme.bodySmall?.copyWith(
                                fontStyle: FontStyle.italic,
                                color: Colors.orange.shade900,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                  Text(formatMoney(item.lineTotal, currency), style: theme.textTheme.bodyMedium),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Totals extends StatelessWidget {
  const _Totals({required this.order, required this.currency});

  final Order order;
  final String currency;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    Widget row(String label, double amount, {bool bold = false}) => Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        children: [
          Text(label, style: bold ? theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700) : null),
          const Spacer(),
          Text(
            formatMoney(amount, currency),
            style: bold ? theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700) : null,
          ),
        ],
      ),
    );

    return Column(
      children: [
        row('Subtotal', order.subtotal),
        if (order.tax > 0) row('Tax', order.tax),
        if (order.deliveryFee > 0) row('Delivery fee', order.deliveryFee),
        const Divider(),
        row('Total', order.total, bold: true),
      ],
    );
  }
}

class _ActionBar extends StatelessWidget {
  const _ActionBar({
    required this.order,
    required this.busy,
    required this.canConfirmPickup,
    required this.onConfirmPickup,
    required this.onMarkDelivered,
  });

  final Order order;
  final bool busy;
  final bool canConfirmPickup;
  final VoidCallback onConfirmPickup;
  final VoidCallback onMarkDelivered;

  @override
  Widget build(BuildContext context) {
    final isPickup = order.status == OrderStatus.ready;
    final isDelivery = order.status == OrderStatus.dispatched;
    if (!isPickup && !isDelivery) {
      return const SizedBox.shrink();
    }

    final scheme = Theme.of(context).colorScheme;
    final enabled = !busy && (isDelivery || canConfirmPickup);

    return Material(
      elevation: 8,
      color: scheme.surface,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (isPickup && !canConfirmPickup)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text(
                    'Check off every item to confirm the pickup.',
                    style: TextStyle(color: scheme.onSurfaceVariant),
                  ),
                ),
              FilledButton.icon(
                onPressed: enabled ? (isPickup ? onConfirmPickup : onMarkDelivered) : null,
                icon: busy
                    ? SizedBox.square(
                        dimension: 20,
                        child: CircularProgressIndicator(strokeWidth: 2.5, color: scheme.onSurfaceVariant),
                      )
                    : Icon(isPickup ? Icons.inventory_2_rounded : Icons.task_alt_rounded),
                label: Text(busy ? 'Updating…' : (isPickup ? 'Confirm Pickup' : 'Mark Delivered')),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _GoneState extends StatelessWidget {
  const _GoneState({required this.onBack});

  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.search_off_rounded, size: 56, color: theme.colorScheme.outline),
            const SizedBox(height: 16),
            Text(
              'This order is no longer in your queue',
              style: theme.textTheme.titleMedium,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8),
            Text(
              'It may have been delivered, cancelled, or picked up by another rider.',
              textAlign: TextAlign.center,
              style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
            ),
            const SizedBox(height: 20),
            OutlinedButton.icon(
              onPressed: onBack,
              icon: const Icon(Icons.arrow_back_rounded),
              label: const Text('Back to the queue'),
            ),
          ],
        ),
      ),
    );
  }
}
