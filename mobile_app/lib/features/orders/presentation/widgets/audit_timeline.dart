import 'package:flutter/material.dart';

import '../../../../core/utils/formatters.dart';
import '../../domain/order.dart';
import 'status_chip.dart';

/// Status history from `order_status_logs` (or the order's timestamps when the
/// API did not send the logs).
class AuditTimeline extends StatelessWidget {
  const AuditTimeline({super.key, required this.order});

  final Order order;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final trail = buildAuditTrail(order);

    if (trail.entries.isEmpty) {
      return Text('No status history yet.', style: TextStyle(color: scheme.onSurfaceVariant));
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final (index, entry) in trail.entries.indexed)
          _TimelineRow(entry: entry, isLast: index == trail.entries.length - 1),
        if (!trail.fromLogs)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text(
              'Built from order timestamps; this server did not send who made each change.',
              style: theme.textTheme.bodySmall?.copyWith(color: scheme.outline),
            ),
          ),
      ],
    );
  }
}

class _TimelineRow extends StatelessWidget {
  const _TimelineRow({required this.entry, required this.isLast});

  final AuditEntry entry;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final style = statusStyle(entry.status, scheme);

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 28,
            child: Column(
              children: [
                Container(
                  width: 28,
                  height: 28,
                  decoration: BoxDecoration(color: style.background, shape: BoxShape.circle),
                  child: Icon(style.icon, size: 15, color: style.foreground),
                ),
                if (!isLast) Expanded(child: Container(width: 2, color: scheme.outlineVariant)),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: isLast ? 0 : 16, top: 3),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(entry.title, style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                  Text(
                    entry.at == null ? 'Time not recorded' : formatTimestamp(entry.at!),
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: scheme.onSurfaceVariant,
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                  ),
                  if (entry.actor != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 2),
                      child: Row(
                        children: [
                          Icon(Icons.person_outline_rounded, size: 14, color: scheme.outline),
                          const SizedBox(width: 4),
                          Flexible(child: Text(entry.actor!, style: theme.textTheme.bodySmall)),
                        ],
                      ),
                    ),
                  if (entry.note != null)
                    Container(
                      margin: const EdgeInsets.only(top: 6),
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: scheme.surfaceContainerHighest.withValues(alpha: 0.6),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(entry.note!, style: theme.textTheme.bodySmall),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
