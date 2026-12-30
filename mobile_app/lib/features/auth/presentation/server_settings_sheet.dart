import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/api_config.dart';
import '../../../core/network/api_exception.dart';
import '../application/session_controller.dart';

/// Debug / settings sheet: pick the API server (emulator, USB, Wi-Fi, Render, custom).
Future<void> showServerSettingsSheet(BuildContext context) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (context) => const _ServerSettingsSheet(),
);

IconData _iconFor(ApiTarget target) => switch (target) {
  ApiTarget.emulator => Icons.phone_android_rounded,
  ApiTarget.usb => Icons.usb_rounded,
  ApiTarget.lan => Icons.wifi_rounded,
  ApiTarget.render => Icons.cloud_rounded,
  ApiTarget.custom => Icons.edit_rounded,
};

class _ServerSettingsSheet extends ConsumerStatefulWidget {
  const _ServerSettingsSheet();

  @override
  ConsumerState<_ServerSettingsSheet> createState() => _ServerSettingsSheetState();
}

class _ServerSettingsSheetState extends ConsumerState<_ServerSettingsSheet> {
  late ApiSettings _draft = ref.read(apiSettingsProvider);
  late final _lanController = TextEditingController(text: _draft.lanHost);
  late final _renderController = TextEditingController(text: _draft.renderUrl);
  late final _customController = TextEditingController(text: _draft.customUrl);

  bool _testing = false;
  String? _testResult;
  bool _testPassed = false;

  @override
  void dispose() {
    _lanController.dispose();
    _renderController.dispose();
    _customController.dispose();
    super.dispose();
  }

  String? get _validationError {
    if (_draft.target == ApiTarget.custom && _draft.customUrl.trim().isEmpty) {
      return 'Enter the API address.';
    }

    return ApiConfig.validate(_draft.baseUrl);
  }

  void _update(ApiSettings settings) => setState(() {
    _draft = settings;
    _testResult = null;
  });

  Future<void> _testConnection() async {
    setState(() {
      _testing = true;
      _testResult = null;
    });

    final dio = Dio(
      BaseOptions(
        baseUrl: _draft.baseUrl,
        connectTimeout: const Duration(seconds: 10),
        receiveTimeout: const Duration(seconds: 75),
        headers: const {'Accept': 'application/json'},
      ),
    );
    final stopwatch = Stopwatch()..start();

    try {
      await apiCall(() => dio.get<Object?>('/ping'));
      _testPassed = true;
      _testResult = 'Connected in ${stopwatch.elapsedMilliseconds} ms';
    } on ApiException catch (error) {
      _testPassed = false;
      _testResult = error.message;
    } finally {
      dio.close(force: true);
      if (mounted) {
        setState(() => _testing = false);
      }
    }
  }

  Future<void> _save() async {
    final current = ref.read(apiSettingsProvider);
    final session = ref.read(sessionProvider);
    final changesServer = current.baseUrl != _draft.baseUrl;

    if (changesServer && session.isSignedIn) {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Switch server?'),
          content: const Text('Your sign-in belongs to the current server, so you will be signed out.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
            FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Switch')),
          ],
        ),
      );
      if (confirmed != true) {
        return;
      }
      await ref.read(sessionProvider.notifier).signOut(notice: 'Server changed to ${_draft.baseUrl}.');
    }

    await ref.read(apiSettingsProvider.notifier).save(_draft);
    if (mounted) {
      Navigator.pop(context);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final error = _validationError;

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Server settings', style: theme.textTheme.titleLarge),
            const SizedBox(height: 4),
            Text(
              'Choose where the app sends API requests. Saved on this device.',
              style: theme.textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant),
            ),
            const SizedBox(height: 16),
            for (final target in ApiTarget.values)
              _TargetTile(
                target: target,
                selected: _draft.target == target,
                onTap: () => _update(_draft.copyWith(target: target)),
              ),
            const SizedBox(height: 8),
            if (_draft.target == ApiTarget.lan)
              TextField(
                controller: _lanController,
                keyboardType: TextInputType.url,
                autocorrect: false,
                decoration: const InputDecoration(
                  labelText: "PC's IP address and port",
                  hintText: '192.168.1.100:8000',
                ),
                onChanged: (value) => _update(_draft.copyWith(lanHost: value)),
              ),
            if (_draft.target == ApiTarget.render)
              TextField(
                controller: _renderController,
                keyboardType: TextInputType.url,
                autocorrect: false,
                decoration: const InputDecoration(
                  labelText: 'Render API URL',
                  hintText: 'https://<service>.onrender.com/api',
                ),
                onChanged: (value) => _update(_draft.copyWith(renderUrl: value)),
              ),
            if (_draft.target == ApiTarget.custom)
              TextField(
                controller: _customController,
                keyboardType: TextInputType.url,
                autocorrect: false,
                decoration: const InputDecoration(labelText: 'API base URL', hintText: 'https://api.example.com/api'),
                onChanged: (value) => _update(_draft.copyWith(customUrl: value)),
              ),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: scheme.surfaceContainerHighest.withValues(alpha: 0.5),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Requests go to', style: theme.textTheme.labelMedium?.copyWith(color: scheme.onSurfaceVariant)),
                  const SizedBox(height: 2),
                  SelectableText(
                    _draft.baseUrl,
                    style: const TextStyle(fontFamily: 'monospace', fontWeight: FontWeight.w600),
                  ),
                  if (error != null) ...[const SizedBox(height: 6), Text(error, style: TextStyle(color: scheme.error))],
                  if (_testResult != null) ...[
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        Icon(
                          _testPassed ? Icons.check_circle_rounded : Icons.error_rounded,
                          size: 18,
                          color: _testPassed ? Colors.green.shade700 : scheme.error,
                        ),
                        const SizedBox(width: 6),
                        Expanded(child: Text(_testResult!)),
                      ],
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _testing || error != null ? null : _testConnection,
                    icon: _testing
                        ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2))
                        : const Icon(Icons.network_check_rounded),
                    label: const Text('Check connection'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: FilledButton(onPressed: error != null ? null : _save, child: const Text('Save')),
                ),
              ],
            ),
            const SizedBox(height: 8),
            TextButton(
              onPressed: () {
                final initial = ApiSettings.initial();
                _lanController.text = initial.lanHost;
                _renderController.text = initial.renderUrl;
                _customController.text = initial.customUrl;
                _update(initial);
              },
              child: Text(ApiConfig.hasBuildOverride ? 'Reset to the build default' : 'Reset to the emulator default'),
            ),
          ],
        ),
      ),
    );
  }
}

class _TargetTile extends StatelessWidget {
  const _TargetTile({required this.target, required this.selected, required this.onTap});

  final ApiTarget target;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: selected ? scheme.primary.withValues(alpha: 0.08) : Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: BorderSide(color: selected ? scheme.primary : scheme.outlineVariant),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            child: Row(
              children: [
                Icon(_iconFor(target), color: selected ? scheme.primary : scheme.onSurfaceVariant),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(target.label, style: const TextStyle(fontWeight: FontWeight.w600)),
                      Text(target.hint, style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant)),
                    ],
                  ),
                ),
                Icon(
                  selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                  color: selected ? scheme.primary : scheme.outline,
                  semanticLabel: selected ? 'Selected' : null,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
