import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app.dart';
import 'core/network/session_bridge.dart';
import 'core/storage/preferences.dart';
import 'features/auth/application/session_controller.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final preferences = await SharedPreferences.getInstance();

  runApp(
    ProviderScope(
      // Failures are shown to the rider with a retry action instead of being retried silently.
      retry: (retryCount, error) => null,
      overrides: [
        sharedPreferencesProvider.overrideWithValue(preferences),
        sessionBridgeProvider.overrideWith(RiverpodSessionBridge.new),
      ],
      child: const OmniServeRiderApp(),
    ),
  );
}
