import 'package:flutter/material.dart';

import '../utils/color_utils.dart';

/// The tenant's logo, or its initials on the brand colour when there is none.
class TenantLogo extends StatelessWidget {
  const TenantLogo({super.key, required this.name, required this.color, this.logoUrl, this.size = 40});

  final String name;
  final Color color;
  final String? logoUrl;
  final double size;

  @override
  Widget build(BuildContext context) {
    final initials = name
        .split(RegExp(r'\s+'))
        .where((word) => word.isNotEmpty)
        .take(2)
        .map((word) => word[0].toUpperCase())
        .join();
    final radius = BorderRadius.circular(size * 0.28);

    final fallback = Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: color, borderRadius: radius),
      child: Text(
        initials,
        style: TextStyle(color: readableOn(color), fontWeight: FontWeight.w700, fontSize: size * 0.38),
      ),
    );

    final url = logoUrl;
    if (url == null || url.isEmpty) {
      return fallback;
    }

    return ClipRRect(
      borderRadius: radius,
      child: Image.network(
        url,
        width: size,
        height: size,
        fit: BoxFit.cover,
        semanticLabel: '$name logo',
        errorBuilder: (context, error, stackTrace) => fallback,
      ),
    );
  }
}
