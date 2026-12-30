import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_exception.dart';
import '../application/session_controller.dart';
import 'server_settings_sheet.dart';

/// Email and password sign-in for riders.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _form = GlobalKey<FormState>();
  late final _email = TextEditingController(text: ref.read(sessionProvider.notifier).lastEmail);
  final _password = TextEditingController();
  bool _remember = false;
  bool _showPassword = false;
  bool _busy = false;
  ApiException? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _signIn() async {
    if (_busy || !_form.currentState!.validate()) {
      return;
    }

    FocusScope.of(context).unfocus();
    ref.read(sessionProvider.notifier).clearNotice();
    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      await ref
          .read(sessionProvider.notifier)
          .signIn(email: _email.text.trim(), password: _password.text, remember: _remember);
      // The router moves on to the queue once the session is set.
    } on ApiException catch (error) {
      if (mounted) {
        setState(() => _error = error);
      }
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final notice = ref.watch(sessionProvider.select((state) => state.notice));

    return Scaffold(
      body: SafeArea(
        child: Form(
          key: _form,
          child: AutofillGroup(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
              children: [
                Row(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(color: scheme.primary, borderRadius: BorderRadius.circular(12)),
                      child: Icon(Icons.delivery_dining_rounded, color: scheme.onPrimary),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        'OmniServe Rider',
                        style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Server settings',
                      onPressed: () => showServerSettingsSheet(context),
                      icon: const Icon(Icons.dns_rounded),
                    ),
                  ],
                ),
                const SizedBox(height: 48),
                Text('Start your shift', style: theme.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                Text(
                  'Sign in with the account your restaurant gave you.',
                  style: theme.textTheme.bodyLarge?.copyWith(color: scheme.onSurfaceVariant),
                ),
                if (notice != null) ...[
                  const SizedBox(height: 20),
                  _NoticeCard(message: notice, onClose: () => ref.read(sessionProvider.notifier).clearNotice()),
                ],
                const SizedBox(height: 28),
                TextFormField(
                  controller: _email,
                  enabled: !_busy,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  autocorrect: false,
                  autofillHints: const [AutofillHints.username],
                  decoration: const InputDecoration(labelText: 'Email'),
                  validator: (value) => (value ?? '').trim().contains('@') ? null : 'Enter your email address.',
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _password,
                  enabled: !_busy,
                  obscureText: !_showPassword,
                  textInputAction: TextInputAction.done,
                  autofillHints: const [AutofillHints.password],
                  onFieldSubmitted: (_) => _signIn(),
                  decoration: InputDecoration(
                    labelText: 'Password',
                    suffixIcon: IconButton(
                      tooltip: _showPassword ? 'Hide password' : 'Show password',
                      onPressed: () => setState(() => _showPassword = !_showPassword),
                      icon: Icon(_showPassword ? Icons.visibility_off_rounded : Icons.visibility_rounded),
                    ),
                  ),
                  validator: (value) => (value ?? '').isEmpty ? 'Enter your password.' : null,
                ),
                const SizedBox(height: 6),
                CheckboxListTile(
                  value: _remember,
                  onChanged: _busy ? null : (value) => setState(() => _remember = value ?? false),
                  title: const Text('Remember me'),
                  controlAffinity: ListTileControlAffinity.leading,
                  contentPadding: EdgeInsets.zero,
                ),
                const SizedBox(height: 10),
                FilledButton(
                  onPressed: _busy ? null : _signIn,
                  child: _busy
                      ? SizedBox.square(
                          dimension: 20,
                          child: CircularProgressIndicator(strokeWidth: 2.5, color: scheme.onSurfaceVariant),
                        )
                      : const Text('Sign in'),
                ),
                if (_error != null) ...[
                  const SizedBox(height: 16),
                  _LoginError(error: _error!, onRetry: _signIn, onOpenSettings: () => showServerSettingsSheet(context)),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _NoticeCard extends StatelessWidget {
  const _NoticeCard({required this.message, required this.onClose});

  final String message;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Container(
      padding: const EdgeInsets.fromLTRB(14, 6, 4, 6),
      decoration: BoxDecoration(color: scheme.secondaryContainer, borderRadius: BorderRadius.circular(12)),
      child: Row(
        children: [
          Icon(Icons.info_outline_rounded, color: scheme.onSecondaryContainer),
          const SizedBox(width: 10),
          Expanded(
            child: Text(message, style: TextStyle(color: scheme.onSecondaryContainer)),
          ),
          IconButton(
            tooltip: 'Dismiss',
            onPressed: onClose,
            icon: Icon(Icons.close_rounded, color: scheme.onSecondaryContainer),
          ),
        ],
      ),
    );
  }
}

class _LoginError extends StatelessWidget {
  const _LoginError({required this.error, required this.onRetry, required this.onOpenSettings});

  final ApiException error;
  final VoidCallback onRetry;
  final VoidCallback onOpenSettings;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: scheme.errorContainer, borderRadius: BorderRadius.circular(14)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            error.title,
            style: theme.textTheme.titleSmall?.copyWith(color: scheme.onErrorContainer, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 4),
          Text(error.message, style: TextStyle(color: scheme.onErrorContainer)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: [
              if (error.isRetryable)
                TextButton(
                  onPressed: onRetry,
                  style: TextButton.styleFrom(foregroundColor: scheme.onErrorContainer),
                  child: const Text('Try again'),
                ),
              if (error.suggestsServerSettings)
                TextButton(
                  onPressed: onOpenSettings,
                  style: TextButton.styleFrom(foregroundColor: scheme.onErrorContainer),
                  child: const Text('Server settings'),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
