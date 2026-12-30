import 'package:flutter/material.dart';

import '../network/api_exception.dart';

IconData _iconFor(ApiErrorKind kind) => switch (kind) {
  ApiErrorKind.network => Icons.wifi_off_rounded,
  ApiErrorKind.timeout => Icons.hourglass_bottom_rounded,
  ApiErrorKind.sessionExpired => Icons.lock_clock_rounded,
  ApiErrorKind.subscriptionInactive => Icons.credit_card_off_rounded,
  ApiErrorKind.tenantMismatch || ApiErrorKind.forbidden => Icons.block_rounded,
  ApiErrorKind.notFound => Icons.search_off_rounded,
  ApiErrorKind.invalidTransition => Icons.sync_problem_rounded,
  ApiErrorKind.rateLimited => Icons.speed_rounded,
  _ => Icons.error_outline_rounded,
};

/// Full error state with the recovery actions that fit the error.
class ApiErrorView extends StatelessWidget {
  const ApiErrorView({super.key, required this.error, this.onRetry, this.onSignIn, this.onOpenSettings});

  final Object error;
  final VoidCallback? onRetry;
  final VoidCallback? onSignIn;
  final VoidCallback? onOpenSettings;

  @override
  Widget build(BuildContext context) {
    final exception = ApiException.from(error);
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 64,
              height: 64,
              decoration: BoxDecoration(color: scheme.errorContainer, shape: BoxShape.circle),
              child: Icon(_iconFor(exception.kind), color: scheme.onErrorContainer, size: 30),
            ),
            const SizedBox(height: 16),
            Text(exception.title, style: theme.textTheme.titleLarge, textAlign: TextAlign.center),
            const SizedBox(height: 8),
            Text(
              exception.message,
              style: theme.textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            if (onRetry != null && !exception.requiresSignIn)
              FilledButton.icon(
                onPressed: onRetry,
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('Try again'),
              ),
            if (onSignIn != null && exception.requiresSignIn)
              FilledButton.icon(
                onPressed: onSignIn,
                icon: const Icon(Icons.login_rounded),
                label: Text(exception.kind == ApiErrorKind.subscriptionInactive ? 'Switch tenant' : 'Sign in again'),
              ),
            if (onOpenSettings != null && exception.suggestsServerSettings) ...[
              const SizedBox(height: 8),
              TextButton.icon(
                onPressed: onOpenSettings,
                icon: const Icon(Icons.dns_rounded),
                label: const Text('Server settings'),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// One-line error shown above data that is still on screen but may be stale.
class ErrorBanner extends StatelessWidget {
  const ErrorBanner({super.key, required this.error, this.onRetry});

  final Object error;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final exception = ApiException.from(error);
    final scheme = Theme.of(context).colorScheme;

    return Material(
      color: scheme.errorContainer,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 8, 8),
        child: Row(
          children: [
            Icon(_iconFor(exception.kind), color: scheme.onErrorContainer, size: 20),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                '${exception.title}. Showing the last update.',
                style: TextStyle(color: scheme.onErrorContainer),
              ),
            ),
            if (onRetry != null)
              TextButton(
                onPressed: onRetry,
                style: TextButton.styleFrom(foregroundColor: scheme.onErrorContainer),
                child: const Text('Retry'),
              ),
          ],
        ),
      ),
    );
  }
}
