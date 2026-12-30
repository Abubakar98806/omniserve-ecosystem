import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/utils/formatters.dart';
import '../../../core/widgets/elapsed_label.dart';
import '../../../core/widgets/error_view.dart';
import '../../../core/widgets/tenant_logo.dart';
import '../../auth/application/session_controller.dart';
import '../../auth/domain/models.dart';
import '../../auth/presentation/server_settings_sheet.dart';
import '../application/rider_queue_controller.dart';
import '../domain/order.dart';
import 'order_actions.dart';
import 'widgets/order_card.dart';

/// "Ready for Pickup" and "My Active Deliveries".
class RiderHomeScreen extends ConsumerStatefulWidget {
  const RiderHomeScreen({super.key});

  @override
  ConsumerState<RiderHomeScreen> createState() => _RiderHomeScreenState();
}

class _RiderHomeScreenState extends ConsumerState<RiderHomeScreen> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    ref.read(riderQueueProvider.notifier).setForeground(state == AppLifecycleState.resumed);
  }

  Future<void> _signOut() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Sign out?'),
        content: const Text('You will need your email and password to sign back in.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Sign out')),
        ],
      ),
    );
    if (confirmed == true) {
      await ref.read(sessionProvider.notifier).signOut();
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionProvider).session;
    final queueState = ref.watch(riderQueueProvider);

    if (session == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    final queue = queueState.queue;
    final theme = Theme.of(context);

    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          titleSpacing: 16,
          title: _AppBarTitle(session: session),
          actions: [
            _LiveToggle(
              enabled: queueState.autoRefresh,
              onChanged: (value) => ref.read(riderQueueProvider.notifier).setAutoRefresh(value),
            ),
            IconButton(
              tooltip: 'Refresh now',
              onPressed: queueState.isLoading ? null : () => ref.read(riderQueueProvider.notifier).refresh(force: true),
              icon: queueState.isLoading
                  ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2.5))
                  : const Icon(Icons.refresh_rounded),
            ),
            PopupMenuButton<String>(
              tooltip: 'More',
              onSelected: (value) => switch (value) {
                'server' => showServerSettingsSheet(context),
                _ => _signOut(),
              },
              itemBuilder: (context) => const [
                PopupMenuItem(
                  value: 'server',
                  child: ListTile(leading: Icon(Icons.dns_rounded), title: Text('Server settings')),
                ),
                PopupMenuItem(
                  value: 'logout',
                  child: ListTile(leading: Icon(Icons.logout_rounded), title: Text('Sign out')),
                ),
              ],
            ),
          ],
          bottom: TabBar(
            tabs: [
              Tab(text: 'Ready for Pickup${queue == null ? '' : ' (${queue.available.length})'}'),
              Tab(text: 'My Active Deliveries${queue == null ? '' : ' (${queue.assigned.length})'}'),
            ],
          ),
        ),
        body: Column(
          children: [
            if (queue != null && queueState.error != null)
              ErrorBanner(
                error: queueState.error!,
                onRetry: () => ref.read(riderQueueProvider.notifier).refresh(force: true),
              ),
            if (queue != null) _StatusStrip(state: queueState, queue: queue),
            Expanded(
              child: queue == null
                  ? _InitialState(state: queueState)
                  : TabBarView(
                      children: [
                        _OrderList(
                          orders: queue.available,
                          session: session,
                          state: queueState,
                          emptyIcon: Icons.inventory_2_outlined,
                          emptyTitle: 'Nothing ready yet',
                          emptyMessage: 'Delivery orders appear here as soon as the kitchen marks them ready.',
                        ),
                        _OrderList(
                          orders: queue.assigned,
                          session: session,
                          state: queueState,
                          emptyIcon: Icons.delivery_dining_outlined,
                          emptyTitle: 'No active deliveries',
                          emptyMessage:
                              'Confirm a pickup to start a delivery. '
                              '${pluralize(queue.deliveredToday, 'delivery', 'deliveries')} completed today.',
                        ),
                      ],
                    ),
            ),
          ],
        ),
        backgroundColor: theme.scaffoldBackgroundColor,
      ),
    );
  }
}

class _AppBarTitle extends StatelessWidget {
  const _AppBarTitle({required this.session});

  final Session session;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Row(
      children: [
        TenantLogo(
          name: session.tenant.name,
          color: session.tenant.primaryColor,
          logoUrl: session.tenant.logoUrl,
          size: 36,
        ),
        const SizedBox(width: 10),
        Flexible(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                session.tenant.name,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
              ),
              Text(
                '${session.user.name} · Rider',
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Auto-refresh on/off. Polls every 15 s while on and the app is open.
class _LiveToggle extends StatelessWidget {
  const _LiveToggle({required this.enabled, required this.onChanged});

  final bool enabled;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final color = enabled ? Colors.green.shade600 : scheme.outline;

    return Tooltip(
      message: enabled ? 'Auto-refresh every 15 s (tap to pause)' : 'Auto-refresh paused (tap to resume)',
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: () => onChanged(!enabled),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: scheme.outlineVariant),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(enabled ? Icons.circle : Icons.pause_circle_filled_rounded, size: 10, color: color),
              const SizedBox(width: 6),
              Text(
                enabled ? 'Live' : 'Paused',
                style: TextStyle(fontWeight: FontWeight.w600, color: color, fontSize: 12),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatusStrip extends StatelessWidget {
  const _StatusStrip({required this.state, required this.queue});

  final RiderQueueState state;
  final RiderQueue queue;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final style = theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant);
    final updatedAt = state.updatedAt;

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 2),
      child: Row(
        children: [
          Expanded(
            child: updatedAt == null
                ? const SizedBox.shrink()
                : ElapsedLabel(
                    since: updatedAt,
                    builder: (context, elapsed, formatted) => Text(
                      elapsed.inSeconds < 3 ? 'Updated just now' : 'Updated $formatted ago',
                      style: style,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
          ),
          const SizedBox(width: 12),
          Icon(Icons.task_alt_rounded, size: 14, color: Colors.green.shade700),
          const SizedBox(width: 4),
          Flexible(
            child: Text(
              '${queue.deliveredToday} delivered today',
              style: style,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }
}

class _InitialState extends ConsumerWidget {
  const _InitialState({required this.state});

  final RiderQueueState state;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final error = state.error;

    if (error == null) {
      return const Center(child: CircularProgressIndicator());
    }

    return ApiErrorView(
      error: error,
      onRetry: () => ref.read(riderQueueProvider.notifier).refresh(force: true),
      onSignIn: () => ref
          .read(sessionProvider.notifier)
          .signOut(notice: error.kind == ApiErrorKind.sessionExpired ? null : error.message),
      onOpenSettings: () => showServerSettingsSheet(context),
    );
  }
}

class _OrderList extends ConsumerWidget {
  const _OrderList({
    required this.orders,
    required this.session,
    required this.state,
    required this.emptyIcon,
    required this.emptyTitle,
    required this.emptyMessage,
  });

  final List<Order> orders;
  final Session session;
  final RiderQueueState state;
  final IconData emptyIcon;
  final String emptyTitle;
  final String emptyMessage;

  Future<void> _primaryAction(BuildContext context, WidgetRef ref, Order order) async {
    if (order.status == OrderStatus.dispatched) {
      await markDelivered(context, ref, order);

      return;
    }

    if (isFullyVerified(ref.read(itemVerificationProvider), order)) {
      await confirmPickup(context, ref, order);

      return;
    }

    showMessage(context, 'Check off each item before confirming the pickup.');
    await context.push('/orders/${order.id}');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final verified = ref.watch(itemVerificationProvider);
    final theme = Theme.of(context);

    return RefreshIndicator(
      onRefresh: () => ref.read(riderQueueProvider.notifier).refresh(force: true),
      child: orders.isEmpty
          ? ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.all(32),
              children: [
                const SizedBox(height: 48),
                Icon(emptyIcon, size: 56, color: theme.colorScheme.outline),
                const SizedBox(height: 16),
                Text(emptyTitle, textAlign: TextAlign.center, style: theme.textTheme.titleMedium),
                const SizedBox(height: 6),
                Text(
                  emptyMessage,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                ),
                const SizedBox(height: 12),
                Text(
                  'Pull down to refresh.',
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.outline),
                ),
              ],
            )
          : ListView.separated(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
              itemCount: orders.length,
              separatorBuilder: (context, index) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final order = orders[index];

                return OrderCard(
                  order: order,
                  currency: session.tenant.currency,
                  clockSkew: state.clockSkew,
                  busy: state.busyOrderIds.contains(order.id),
                  verifiedCount: verified[order.id]?.length ?? 0,
                  onOpen: () => context.push('/orders/${order.id}'),
                  onPrimaryAction: () => _primaryAction(context, ref, order),
                );
              },
            ),
    );
  }
}
