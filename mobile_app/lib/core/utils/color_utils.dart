import 'package:flutter/material.dart';

/// `#E63946` / `E63946` / `#e39` → Color, or null when it cannot be parsed.
Color? parseHexColor(String? value) {
  if (value == null) {
    return null;
  }

  var hex = value.trim().replaceFirst('#', '');
  if (hex.length == 3) {
    hex = hex.split('').map((digit) => '$digit$digit').join();
  }
  if (hex.length != 6) {
    return null;
  }

  final parsed = int.tryParse(hex, radix: 16);

  return parsed == null ? null : Color(0xFF000000 | parsed);
}

/// Black or white, whichever reads better on [background].
Color readableOn(Color background) => background.computeLuminance() > 0.45 ? Colors.black : Colors.white;
