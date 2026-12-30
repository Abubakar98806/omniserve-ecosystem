import 'dart:async';

import 'package:flutter/material.dart';

import '../utils/formatters.dart';

/// Text that ticks every second: `builder(elapsed since [since])`.
///
/// [clockSkew] is server time minus device time, so elapsed times stay right
/// even when the phone's clock is off.
class ElapsedLabel extends StatefulWidget {
  const ElapsedLabel({super.key, required this.since, required this.builder, this.clockSkew = Duration.zero});

  final DateTime since;
  final Duration clockSkew;
  final Widget Function(BuildContext context, Duration elapsed, String formatted) builder;

  @override
  State<ElapsedLabel> createState() => _ElapsedLabelState();
}

class _ElapsedLabelState extends State<ElapsedLabel> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) {
        setState(() {});
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final elapsed = DateTime.now().add(widget.clockSkew).difference(widget.since);

    return widget.builder(context, elapsed, formatElapsed(elapsed));
  }
}
