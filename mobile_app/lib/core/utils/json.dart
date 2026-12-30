/// Lenient readers for API JSON: numbers may arrive as strings, optional fields may be missing.
library;

int readInt(Object? value, {int fallback = 0}) => switch (value) {
  final int number => number,
  final num number => number.toInt(),
  final String text => int.tryParse(text) ?? num.tryParse(text)?.toInt() ?? fallback,
  _ => fallback,
};

int? readIntOrNull(Object? value) => value == null ? null : readInt(value);

double readDouble(Object? value, {double fallback = 0}) => switch (value) {
  final num number => number.toDouble(),
  final String text => double.tryParse(text) ?? fallback,
  _ => fallback,
};

String? readString(Object? value) {
  if (value == null) {
    return null;
  }
  final text = '$value'.trim();

  return text.isEmpty ? null : text;
}

DateTime? readDate(Object? value) => value is String ? DateTime.tryParse(value) : null;

Map<String, dynamic> readMap(Object? value) => value is Map ? Map<String, dynamic>.from(value) : const {};

Map<String, dynamic>? readMapOrNull(Object? value) => value is Map ? Map<String, dynamic>.from(value) : null;

List<Map<String, dynamic>> readList(Object? value) =>
    value is List ? value.whereType<Map<Object?, Object?>>().map(Map<String, dynamic>.from).toList() : const [];

/// The id is the one field every API object must have.
int requireId(Map<String, dynamic> json, String what) {
  final id = readIntOrNull(json['id']);
  if (id == null) {
    throw FormatException('$what is missing its id');
  }

  return id;
}
