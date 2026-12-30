import 'package:flutter/material.dart';

import '../utils/color_utils.dart';

/// Platform colour, used before a tenant is known.
const Color platformBrand = Color(0xFF4F46E5);

/// Material 3 theme with the tenant's primary colour as the accent.
ThemeData buildAppTheme(Color brand, Brightness brightness) {
  final seeded = ColorScheme.fromSeed(seedColor: brand, brightness: brightness);
  // In light mode the tenant colour is used as-is; in dark mode the seeded tone
  // keeps enough contrast against dark surfaces.
  final scheme = brightness == Brightness.light
      ? seeded.copyWith(primary: brand, onPrimary: readableOn(brand))
      : seeded;

  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: brightness == Brightness.light ? const Color(0xFFF6F7F9) : scheme.surface,
    appBarTheme: AppBarTheme(
      centerTitle: false,
      backgroundColor: scheme.surface,
      foregroundColor: scheme.onSurface,
      surfaceTintColor: Colors.transparent,
      scrolledUnderElevation: 1,
    ),
    cardTheme: CardThemeData(
      elevation: 0,
      margin: EdgeInsets.zero,
      color: scheme.surfaceContainerLowest,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: scheme.outlineVariant.withValues(alpha: 0.6)),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size.fromHeight(52),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(0, 48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: scheme.surfaceContainerHighest.withValues(alpha: 0.4),
      // Underline rather than outline, so a floating label sits inside the filled box.
      border: UnderlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
    ),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
    tabBarTheme: TabBarThemeData(
      labelStyle: const TextStyle(fontWeight: FontWeight.w600),
      indicatorColor: scheme.primary,
      labelColor: scheme.primary,
      dividerColor: scheme.outlineVariant,
    ),
  );
}
