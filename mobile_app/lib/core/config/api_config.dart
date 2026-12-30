import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../storage/preferences.dart';

/// Where the app sends API requests.
///
/// The base URL is resolved in this order:
/// 1. the server picked at runtime in the Server settings sheet (saved on the device),
/// 2. `--dart-define=API_BASE_URL=...` given at build time,
/// 3. the Android emulator default, [ApiConfig.emulatorBaseUrl].
abstract final class ApiConfig {
  static const String _buildBaseUrl = String.fromEnvironment('API_BASE_URL');

  /// The deployed API. Set it at build time with `--dart-define=RENDER_API_URL=...`.
  static const String renderBaseUrl = String.fromEnvironment(
    'RENDER_API_URL',
    defaultValue: 'https://omniserve-api.onrender.com/api',
  );

  /// Laragon on the host PC, as seen from the Android emulator.
  static const String emulatorBaseUrl = 'http://10.0.2.2:8000/api';

  /// A phone on USB after `adb reverse tcp:8000 tcp:8000`.
  static const String usbBaseUrl = 'http://127.0.0.1:8000/api';

  static const String defaultLanHost = '192.168.1.100:8000';

  static bool get hasBuildOverride => _buildBaseUrl.trim().isNotEmpty;

  static String get buildBaseUrl => normalize(_buildBaseUrl);

  /// The URL used when nothing was chosen at runtime.
  static String get baseUrl => hasBuildOverride ? buildBaseUrl : emulatorBaseUrl;

  /// Trims the URL, drops trailing slashes and appends `/api` when it is missing.
  static String normalize(String input) {
    var url = input.trim();
    while (url.endsWith('/')) {
      url = url.substring(0, url.length - 1);
    }
    if (!url.endsWith('/api')) {
      url = '$url/api';
    }

    return url;
  }

  /// `192.168.1.20` or `192.168.1.20:8000` → `http://192.168.1.20:8000/api`.
  static String lanBaseUrl(String host) {
    var value = host.trim().replaceFirst(RegExp(r'^https?://'), '');
    value = value.split('/').first;
    if (!value.contains(':')) {
      value = '$value:8000';
    }

    return 'http://$value/api';
  }

  /// Null when [url] is a usable http(s) base URL, otherwise a message for the user.
  static String? validate(String url) {
    final uri = Uri.tryParse(url.trim());
    if (uri == null || !(uri.isScheme('http') || uri.isScheme('https')) || uri.host.isEmpty) {
      return 'Enter a full address such as https://my-api.onrender.com/api';
    }

    return null;
  }
}

/// The servers the rider app can talk to.
enum ApiTarget {
  emulator('Android emulator', 'Laragon on this PC, reached from the emulator as 10.0.2.2.'),
  usb('USB (adb reverse)', 'Phone on a USB cable. Run "adb reverse tcp:8000 tcp:8000" on the PC first.'),
  lan('Wi-Fi / LAN', 'Phone on the same Wi-Fi as the PC. Start the API with "php artisan serve --host=0.0.0.0".'),
  render('Render (live)', 'The deployed API on Render. The free tier can take up to a minute to wake up.'),
  custom('Custom URL', 'Any other OmniServe API base URL.');

  const ApiTarget(this.label, this.hint);

  final String label;
  final String hint;
}

@immutable
class ApiSettings {
  const ApiSettings({required this.target, required this.lanHost, required this.renderUrl, required this.customUrl});

  factory ApiSettings.initial() => ApiSettings(
    target: ApiConfig.hasBuildOverride ? ApiTarget.custom : ApiTarget.emulator,
    lanHost: ApiConfig.defaultLanHost,
    renderUrl: ApiConfig.renderBaseUrl,
    customUrl: ApiConfig.hasBuildOverride ? ApiConfig.buildBaseUrl : '',
  );

  factory ApiSettings.fromJson(Map<String, dynamic> json) {
    final initial = ApiSettings.initial();
    final targetName = json['target'];

    return ApiSettings(
      target: ApiTarget.values.firstWhere((target) => target.name == targetName, orElse: () => initial.target),
      lanHost: json['lan_host'] as String? ?? initial.lanHost,
      renderUrl: json['render_url'] as String? ?? initial.renderUrl,
      customUrl: json['custom_url'] as String? ?? initial.customUrl,
    );
  }

  final ApiTarget target;
  final String lanHost;
  final String renderUrl;
  final String customUrl;

  String get baseUrl => switch (target) {
    ApiTarget.emulator => ApiConfig.emulatorBaseUrl,
    ApiTarget.usb => ApiConfig.usbBaseUrl,
    ApiTarget.lan => ApiConfig.lanBaseUrl(lanHost),
    ApiTarget.render => ApiConfig.normalize(renderUrl),
    ApiTarget.custom => customUrl.trim().isEmpty ? ApiConfig.baseUrl : ApiConfig.normalize(customUrl),
  };

  ApiSettings copyWith({ApiTarget? target, String? lanHost, String? renderUrl, String? customUrl}) => ApiSettings(
    target: target ?? this.target,
    lanHost: lanHost ?? this.lanHost,
    renderUrl: renderUrl ?? this.renderUrl,
    customUrl: customUrl ?? this.customUrl,
  );

  Map<String, dynamic> toJson() => {
    'target': target.name,
    'lan_host': lanHost,
    'render_url': renderUrl,
    'custom_url': customUrl,
  };
}

class ApiSettingsController extends Notifier<ApiSettings> {
  static const _storageKey = 'omniserve.rider.api_settings.v1';

  @override
  ApiSettings build() {
    final raw = ref.read(sharedPreferencesProvider).getString(_storageKey);
    if (raw == null) {
      return ApiSettings.initial();
    }

    try {
      return ApiSettings.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } on Object {
      return ApiSettings.initial();
    }
  }

  Future<void> save(ApiSettings settings) async {
    state = settings;
    await ref.read(sharedPreferencesProvider).setString(_storageKey, jsonEncode(settings.toJson()));
  }

  Future<void> reset() async {
    state = ApiSettings.initial();
    await ref.read(sharedPreferencesProvider).remove(_storageKey);
  }
}

final apiSettingsProvider = NotifierProvider<ApiSettingsController, ApiSettings>(ApiSettingsController.new);
