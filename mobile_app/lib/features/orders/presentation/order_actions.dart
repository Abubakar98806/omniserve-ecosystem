import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_exception.dart';
import '../../auth/application/session_controller.dart';
import '../application/rider_queue_controller.dart';
import '../domain/order.dart';

void showMessage(BuildContext context, String message, {bool isError = false}) {
  final scheme = Theme.of(context).colorScheme;
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(content: Text(message), backgroundColor: isError ? scheme.error : null, showCloseIcon: isError),
    );
}

/// Reacts to a failed status change: errors this session cannot recover from
/// sign the rider out with an explanation; everything else becomes a message.
Future<void> handleActionError(BuildContext context, WidgetRef ref, ApiException error) async {
  if (error.kind == ApiErrorKind.subscriptionInactive || error.kind == ApiErrorKind.tenantMismatch) {
    await ref.read(sessionProvider.notifier).signOut(notice: error.message);

    return;
  }
  if (error.kind == ApiErrorKind.sessionExpired) {
    return; // The session bridge already signed out and the router shows the login.
  }
  if (!context.mounted) {
    return;
  }

  final message = switch (error.kind) {
    ApiErrorKind.invalidTransition => '${error.message} The queue has been refreshed.',
    ApiErrorKind.forbidden => '${error.message} The queue has been refreshed.',
    _ => error.message,
  };
  showMessage(context, message, isError: true);
}

/// `ready` → `dispatched`: the rider takes the order (self-assigned by the API).
Future<bool> confirmPickup(BuildContext context, WidgetRef ref, Order order) async {
  final error = await ref.read(riderQueueProvider.notifier).transition(order, OrderStatus.dispatched);
  if (!context.mounted) {
    return error == null;
  }

  if (error != null) {
    await handleActionError(context, ref, error);

    return false;
  }

  ref.read(itemVerificationProvider.notifier).clear(order.id);
  showMessage(context, 'Picked up #${order.orderNumber}. It is now in My Active Deliveries.');

  return true;
}

/// `dispatched` → `delivered`, after a confirmation.
Future<bool> markDelivered(BuildContext context, WidgetRef ref, Order order) async {
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      icon: const Icon(Icons.task_alt_rounded),
      title: Text('Deliver #${order.orderNumber}?'),
      content: Text(
        'Confirm the order was handed to ${order.customerName}'
        '${order.deliveryAddress == null ? '' : ' at ${order.deliveryAddress}'}.',
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Not yet')),
        FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Mark delivered')),
      ],
    ),
  );
  if (confirmed != true || !context.mounted) {
    return false;
  }

  final error = await ref.read(riderQueueProvider.notifier).transition(order, OrderStatus.delivered);
  if (!context.mounted) {
    return error == null;
  }
  if (error != null) {
    await handleActionError(context, ref, error);

    return false;
  }

  showMessage(context, 'Delivered #${order.orderNumber}. Nice work!');

  return true;
}
