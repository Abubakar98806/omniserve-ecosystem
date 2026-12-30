import 'package:intl/intl.dart';

final Map<String, NumberFormat> _currencyFormats = {};

/// `12.5, 'GBP'` → `£12.50`; unknown codes fall back to `XYZ 12.50`.
String formatMoney(double amount, String currency) {
  final code = currency.trim().toUpperCase();

  try {
    final format = _currencyFormats.putIfAbsent(code, () => NumberFormat.simpleCurrency(name: code));

    return format.format(amount);
  } on Object {
    return '$code ${amount.toStringAsFixed(2)}';
  }
}

/// `75 s` → `1m 15s`, `3 725 s` → `1h 02m`.
String formatElapsed(Duration duration) {
  final seconds = duration.isNegative ? 0 : duration.inSeconds;
  final hours = seconds ~/ 3600;
  final minutes = (seconds % 3600) ~/ 60;
  final rest = seconds % 60;

  if (hours > 0) {
    return '${hours}h ${minutes.toString().padLeft(2, '0')}m';
  }
  if (minutes > 0) {
    return '${minutes}m ${rest.toString().padLeft(2, '0')}s';
  }

  return '${rest}s';
}

/// Local clock time, e.g. `6:42 PM`.
String formatClockTime(DateTime time) => DateFormat.jm().format(time.toLocal());

/// Local timestamp with seconds, e.g. `Dec 28, 6:42:05 PM`.
String formatTimestamp(DateTime time) => DateFormat('MMM d, h:mm:ss a').format(time.toLocal());

String pluralize(int count, String singular, [String? plural]) =>
    '$count ${count == 1 ? singular : (plural ?? '${singular}s')}';
