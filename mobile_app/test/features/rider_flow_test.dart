import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile_app/core/network/api_exception.dart';
import 'package:mobile_app/features/auth/domain/models.dart';
import 'package:mobile_app/features/orders/domain/order.dart';

import '../support/fakes.dart';
import '../support/fixtures.dart';

/// Pumps frames without waiting for spinners and tickers to settle.
Future<void> pumpFrames(WidgetTester tester, [int frames = 12]) async {
  for (var i = 0; i < frames; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

Future<void> signIn(WidgetTester tester, String email) async {
  await tester.enterText(find.widgetWithText(TextFormField, 'Email'), email);
  await tester.enterText(find.widgetWithText(TextFormField, 'Password'), 'secret-123');
  await tester.tap(find.text('Sign in'));
  await pumpFrames(tester);
}

Map<String, Object> signedInPreferences() => {
  'omniserve.rider.session.v1': jsonEncode(
    Session(
      token: '1|stored-token',
      expiresAt: DateTime.now().add(const Duration(hours: 12)),
      user: AppUser.fromJson(riderJson()),
      tenant: Tenant.fromJson(tenantJson()),
    ).toJson(),
  ),
};

bool isEnabled(WidgetTester tester, String label) => tester
    .widget<ButtonStyleButton>(
      find
          .ancestor(of: find.text(label), matching: find.byWidgetPredicate((widget) => widget is ButtonStyleButton))
          .first,
    )
    .enabled;

void main() {
  setUp(() {
    final view = TestWidgetsFlutterBinding.instance.platformDispatcher.views.first;
    view.physicalSize = const Size(1080, 2400);
    view.devicePixelRatio = 3;
  });

  tearDown(() {
    final view = TestWidgetsFlutterBinding.instance.platformDispatcher.views.first;
    view.resetPhysicalSize();
    view.resetDevicePixelRatio();
  });

  testWidgets('signs in with email and password and shows the queue', (tester) async {
    final auth = FakeAuthRepository();
    final orders = FakeOrdersRepository(queueJson());
    await tester.pumpWidget(await buildTestApp(auth: auth, orders: orders));
    await pumpFrames(tester);

    await tester.tap(find.text('Sign in'));
    await pumpFrames(tester);
    expect(find.text('Enter your password.'), findsOneWidget);
    expect(auth.logins, isEmpty);

    await signIn(tester, 'rider@artisan-roasters.example');

    expect(auth.logins, [('rider@artisan-roasters.example', 'secret-123', false)]);
    expect(find.text('Ready for Pickup (1)'), findsOneWidget);
    expect(find.text('My Active Deliveries (0)'), findsOneWidget);
    expect(find.text('#BL-ABC123'), findsOneWidget);
    expect(find.text('£53.75'), findsOneWidget);
    expect(find.text('148 Spring St, New York, NY 10012'), findsOneWidget);
  });

  testWidgets('a failed sign-in explains the problem and offers the server settings', (tester) async {
    final auth = FakeAuthRepository()
      ..loginError = const ApiException(ApiErrorKind.network, 'Could not reach http://10.0.2.2:8000.');
    await tester.pumpWidget(await buildTestApp(auth: auth, orders: FakeOrdersRepository(queueJson())));
    await pumpFrames(tester);

    await signIn(tester, 'rider@burger-lab.example');

    expect(find.text("Can't reach the server"), findsOneWidget);
    expect(find.text('Server settings'), findsOneWidget);
  });

  testWidgets('accounts that are not riders are refused and their token is revoked', (tester) async {
    final auth = FakeAuthRepository()..role = 'kitchen';
    await tester.pumpWidget(await buildTestApp(auth: auth, orders: FakeOrdersRepository(queueJson())));
    await pumpFrames(tester);

    await signIn(tester, 'kitchen@burger-lab.example');

    expect(find.textContaining('This app is for riders'), findsOneWidget);
    expect(find.text('Ready for Pickup (1)'), findsNothing);
    expect(auth.revoked, ['1|test-token-burger-lab']);
  });

  testWidgets('items must be checked off before the pickup can be confirmed', (tester) async {
    final orders = FakeOrdersRepository(queueJson());
    await tester.pumpWidget(
      await buildTestApp(auth: FakeAuthRepository(), orders: orders, preferences: signedInPreferences()),
    );
    await pumpFrames(tester);

    // From the card, an unverified pickup opens the checklist instead.
    await tester.tap(find.text('Confirm Pickup'));
    await pumpFrames(tester);
    expect(find.text('Verify items'), findsOneWidget);
    expect(orders.transitions, isEmpty);
    expect(isEnabled(tester, 'Confirm Pickup'), isFalse);

    // The audit trail shows who did what.
    await tester.dragUntilVisible(find.text('Status history'), find.byType(ListView).first, const Offset(0, -300));
    expect(find.text('Marco Rossi · Kitchen'), findsWidgets);

    await tester.dragUntilVisible(
      find.text('Truffle Parmesan Fries'),
      find.byType(ListView).first,
      const Offset(0, 300),
    );
    await pumpFrames(tester);
    await tester.tap(find.text('Truffle Parmesan Fries'));
    await tester.pump();
    expect(isEnabled(tester, 'Confirm Pickup'), isFalse);
    await tester.tap(find.text('Lab Power Bowl'));
    await tester.pump();
    expect(isEnabled(tester, 'Confirm Pickup'), isTrue);

    await tester.tap(find.text('Confirm Pickup'));
    await pumpFrames(tester);

    expect(orders.transitions, [(1, OrderStatus.dispatched)]);
    expect(find.text('My Active Deliveries (1)'), findsOneWidget);
    expect(find.textContaining('Picked up #BL-ABC123'), findsOneWidget);
  });

  testWidgets('an order that was already taken shows the server reason and refreshes', (tester) async {
    final orders = FakeOrdersRepository(queueJson())
      ..transitionError = const ApiException(
        ApiErrorKind.invalidTransition,
        'The order is already dispatched.',
        statusCode: 422,
      );
    await tester.pumpWidget(
      await buildTestApp(auth: FakeAuthRepository(), orders: orders, preferences: signedInPreferences()),
    );
    await pumpFrames(tester);
    final fetchesBefore = orders.fetchCount;

    await tester.tap(find.text('#BL-ABC123'));
    await pumpFrames(tester);
    await tester.tap(find.text('Check all'));
    await tester.pump();
    await tester.tap(find.text('Confirm Pickup'));
    await pumpFrames(tester);

    expect(find.textContaining('The order is already dispatched.'), findsOneWidget);
    expect(orders.fetchCount, greaterThan(fetchesBefore));
  });

  testWidgets('delivering asks for confirmation, then clears the active delivery', (tester) async {
    final orders = FakeOrdersRepository(
      queueJson(
        available: [],
        assigned: [orderJson(status: 'dispatched', riderId: 7)],
      ),
    );
    await tester.pumpWidget(
      await buildTestApp(auth: FakeAuthRepository(), orders: orders, preferences: signedInPreferences()),
    );
    await pumpFrames(tester);

    await tester.tap(find.text('My Active Deliveries (1)'));
    await pumpFrames(tester);
    await tester.tap(find.text('Mark Delivered'));
    await pumpFrames(tester);

    expect(find.text('Deliver #BL-ABC123?'), findsOneWidget);
    await tester.tap(find.text('Mark delivered'));
    await pumpFrames(tester);

    expect(orders.transitions, [(1, OrderStatus.delivered)]);
    expect(find.text('My Active Deliveries (0)'), findsOneWidget);
  });
}
