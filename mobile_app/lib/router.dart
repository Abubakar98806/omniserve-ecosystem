import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'features/auth/application/session_controller.dart';
import 'features/auth/presentation/login_screen.dart';
import 'features/orders/presentation/order_detail_screen.dart';
import 'features/orders/presentation/rider_home_screen.dart';

abstract final class Routes {
  static const login = '/login';
  static const orders = '/orders';

  static String order(int id) => '/orders/$id';
}

/// Signed-out riders always land on the login screen; signed-in riders never see it.
final routerProvider = Provider<GoRouter>((ref) {
  final signedIn = ValueNotifier<bool>(ref.read(sessionProvider).isSignedIn);
  ref.listen(sessionProvider.select((state) => state.isSignedIn), (previous, next) => signedIn.value = next);

  final router = GoRouter(
    initialLocation: Routes.orders,
    refreshListenable: signedIn,
    redirect: (context, state) {
      final atLogin = state.matchedLocation == Routes.login;
      if (!signedIn.value) {
        return atLogin ? null : Routes.login;
      }

      return atLogin ? Routes.orders : null;
    },
    routes: [
      GoRoute(path: Routes.login, builder: (context, state) => const LoginScreen()),
      GoRoute(
        path: Routes.orders,
        builder: (context, state) => const RiderHomeScreen(),
        routes: [
          GoRoute(
            path: ':id',
            builder: (context, state) => OrderDetailScreen(orderId: int.tryParse(state.pathParameters['id'] ?? '')),
          ),
        ],
      ),
    ],
  );

  ref.onDispose(() {
    router.dispose();
    signedIn.dispose();
  });

  return router;
});
