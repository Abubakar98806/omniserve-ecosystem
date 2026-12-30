import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/theme/app_theme.dart';
import 'features/auth/application/session_controller.dart';
import 'router.dart';

class OmniServeRiderApp extends ConsumerWidget {
  const OmniServeRiderApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    final tenant = ref.watch(sessionProvider.select((state) => state.session?.tenant));

    // The restaurant's own colour once a rider is signed in.
    final brand = tenant?.primaryColor ?? platformBrand;

    return MaterialApp.router(
      title: 'OmniServe Rider',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(brand, Brightness.light),
      darkTheme: buildAppTheme(brand, Brightness.dark),
      themeAnimationDuration: const Duration(milliseconds: 250),
      routerConfig: router,
    );
  }
}
