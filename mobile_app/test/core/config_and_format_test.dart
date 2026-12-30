import 'package:flutter_test/flutter_test.dart';
import 'package:mobile_app/core/config/api_config.dart';
import 'package:mobile_app/core/utils/color_utils.dart';
import 'package:mobile_app/core/utils/formatters.dart';

void main() {
  group('ApiConfig', () {
    test('defaults to the Android emulator address of Laragon', () {
      expect(ApiConfig.baseUrl, 'http://10.0.2.2:8000/api');
      expect(ApiSettings.initial().baseUrl, 'http://10.0.2.2:8000/api');
    });

    test('normalises base URLs and builds LAN URLs', () {
      expect(ApiConfig.normalize('https://omniserve.onrender.com/'), 'https://omniserve.onrender.com/api');
      expect(ApiConfig.normalize(' https://omniserve.onrender.com/api/ '), 'https://omniserve.onrender.com/api');
      expect(ApiConfig.lanBaseUrl('192.168.1.20'), 'http://192.168.1.20:8000/api');
      expect(ApiConfig.lanBaseUrl('http://192.168.1.20:8080/'), 'http://192.168.1.20:8080/api');
    });

    test('rejects addresses without a scheme or host', () {
      expect(ApiConfig.validate('omniserve.onrender.com/api'), isNotNull);
      expect(ApiConfig.validate('https://omniserve.onrender.com/api'), isNull);
    });

    test('settings survive a JSON round trip', () {
      const settings = ApiSettings(
        target: ApiTarget.lan,
        lanHost: '10.0.0.5:8000',
        renderUrl: 'https://x.onrender.com/api',
        customUrl: '',
      );

      expect(ApiSettings.fromJson(settings.toJson()).baseUrl, 'http://10.0.0.5:8000/api');
    });
  });

  test('formats money in the tenant currency', () {
    expect(formatMoney(53.75, 'USD'), r'$53.75');
    expect(formatMoney(12.5, 'GBP'), '£12.50');
  });

  test('formats elapsed time compactly', () {
    expect(formatElapsed(const Duration(seconds: 42)), '42s');
    expect(formatElapsed(const Duration(minutes: 4, seconds: 5)), '4m 05s');
    expect(formatElapsed(const Duration(hours: 1, minutes: 2)), '1h 02m');
    expect(formatElapsed(const Duration(seconds: -5)), '0s');
  });

  test('parses tenant colours', () {
    expect(parseHexColor('#E63946')?.toARGB32(), 0xFFE63946);
    expect(parseHexColor('#fff')?.toARGB32(), 0xFFFFFFFF);
    expect(parseHexColor('not-a-colour'), isNull);
  });
}
