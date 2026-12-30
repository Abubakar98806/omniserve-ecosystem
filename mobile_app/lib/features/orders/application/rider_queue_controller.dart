import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/storage/preferences.dart';
import '../../auth/application/session_controller.dart';
import '../data/orders_repository.dart';
import '../domain/order.dart';

@immutable
class RiderQueueState {
  const RiderQueueState({
    this.queue,
    this.isLoading = false,
    this.error,
    this.updatedAt,
    this.clockSkew = Duration.zero,
    this.busyOrderIds = const {},
    this.autoRefresh = true,
  });

  final RiderQueue? queue;
  final bool isLoading;

  /// The last refresh failed. With [queue] still set, the data on screen is stale.
  final ApiException? error;
  final DateTime? updatedAt;

  /// Server time minus device time, from the last response.
  final Duration clockSkew;

  /// Orders with a status change in flight.
  final Set<int> busyOrderIds;
  final bool autoRefresh;

  Order? findOrder(int id) => queue?.find(id);

  RiderQueueState copyWith({
    RiderQueue? queue,
    bool? isLoading,
    ApiException? error,
    bool clearError = false,
    DateTime? updatedAt,
    Duration? clockSkew,
    Set<int>? busyOrderIds,
    bool? autoRefresh,
  }) => RiderQueueState(
    queue: queue ?? this.queue,
    isLoading: isLoading ?? this.isLoading,
    error: clearError ? null : (error ?? this.error),
    updatedAt: updatedAt ?? this.updatedAt,
    clockSkew: clockSkew ?? this.clockSkew,
    busyOrderIds: busyOrderIds ?? this.busyOrderIds,
    autoRefresh: autoRefresh ?? this.autoRefresh,
  );
}

/// The rider's queues, kept fresh by polling while the app is in the foreground.
class RiderQueueController extends Notifier<RiderQueueState> {
  static const pollInterval = Duration(seconds: 15);
  static const _autoRefreshKey = 'omniserve.rider.auto_refresh';

  Timer? _timer;
  Future<void>? _inFlight;
  bool _foreground = true;

  /// Bumped to discard responses that started before a newer change.
  int _generation = 0;

  @override
  RiderQueueState build() {
    final token = ref.watch(sessionProvider.select((state) => state.session?.token));
    final autoRefresh = ref.read(sharedPreferencesProvider).getBool(_autoRefreshKey) ?? true;

    _timer = null;
    _inFlight = null;
    _generation++;
    ref.onDispose(() {
      _timer?.cancel();
      _timer = null;
    });

    if (token == null) {
      return RiderQueueState(autoRefresh: autoRefresh);
    }

    Future.microtask(() {
      if (ref.mounted) {
        unawaited(refresh());
        _syncTimer();
      }
    });

    return RiderQueueState(isLoading: true, autoRefresh: autoRefresh);
  }

  /// Reloads the queues. Joins a refresh already in flight unless [force] is set.
  Future<void> refresh({bool force = false}) {
    if (force) {
      _generation++;
      _inFlight = null;
    }

    final running = _inFlight;
    if (running != null) {
      return running;
    }

    late final Future<void> started;
    started = _load().whenComplete(() {
      if (identical(_inFlight, started)) {
        _inFlight = null;
      }
    });

    return _inFlight = started;
  }

  Future<void> _load() async {
    if (!ref.read(sessionProvider).isSignedIn) {
      return;
    }

    final generation = _generation;
    state = state.copyWith(isLoading: true);

    try {
      final queue = await ref.read(ordersRepositoryProvider).fetchRiderQueue();
      if (!ref.mounted || generation != _generation) {
        return;
      }
      final serverTime = queue.serverTime;
      state = state.copyWith(
        queue: queue,
        isLoading: false,
        clearError: true,
        updatedAt: DateTime.now(),
        clockSkew: serverTime == null ? Duration.zero : serverTime.difference(DateTime.now()),
      );
    } on ApiException catch (error) {
      if (ref.mounted && generation == _generation) {
        state = state.copyWith(isLoading: false, error: error);
      }
    }
  }

  /// Moves [order] to [target]. Returns the error to show, or null on success.
  Future<ApiException?> transition(Order order, OrderStatus target) async {
    if (state.busyOrderIds.contains(order.id)) {
      return null;
    }
    state = state.copyWith(busyOrderIds: {...state.busyOrderIds, order.id});

    try {
      final updated = await ref.read(ordersRepositoryProvider).updateStatus(order.id, target);
      if (!ref.mounted) {
        return null;
      }
      // Show the change at once, then reload so nothing stale overwrites it.
      _generation++;
      final queue = state.queue;
      if (queue != null) {
        state = state.copyWith(queue: queue.apply(updated));
      }
      unawaited(refresh(force: true));

      return null;
    } on ApiException catch (error) {
      // The order moved on, vanished or belongs to someone else: show the truth.
      if (ref.mounted &&
          (error.kind == ApiErrorKind.invalidTransition ||
              error.kind == ApiErrorKind.notFound ||
              error.kind == ApiErrorKind.forbidden)) {
        unawaited(refresh(force: true));
      }

      return error;
    } finally {
      if (ref.mounted) {
        state = state.copyWith(busyOrderIds: {...state.busyOrderIds}..remove(order.id));
      }
    }
  }

  void setAutoRefresh(bool enabled) {
    state = state.copyWith(autoRefresh: enabled);
    unawaited(ref.read(sharedPreferencesProvider).setBool(_autoRefreshKey, enabled));
    _syncTimer();
    if (enabled) {
      unawaited(refresh());
    }
  }

  /// Polling pauses while the app is in the background.
  void setForeground(bool foreground) {
    if (_foreground == foreground) {
      return;
    }
    _foreground = foreground;
    _syncTimer();
    if (foreground) {
      unawaited(refresh());
    }
  }

  void _syncTimer() {
    _timer?.cancel();
    _timer = null;
    if (state.autoRefresh && _foreground && ref.read(sessionProvider).isSignedIn) {
      _timer = Timer.periodic(pollInterval, (_) => unawaited(refresh()));
    }
  }
}

final riderQueueProvider = NotifierProvider<RiderQueueController, RiderQueueState>(RiderQueueController.new);

/// One order from the queues, or null once it has left them.
final riderOrderProvider = Provider.family<Order?, int>(
  (ref, id) => ref.watch(riderQueueProvider.select((state) => state.findOrder(id))),
);

/// Items the rider has checked off before pickup, per order.
class ItemVerificationController extends Notifier<Map<int, Set<int>>> {
  @override
  Map<int, Set<int>> build() {
    ref.watch(sessionProvider.select((state) => state.session?.token));

    return const {};
  }

  void toggle(int orderId, int itemId) {
    final checked = {...?state[orderId]};
    if (!checked.remove(itemId)) {
      checked.add(itemId);
    }
    state = {...state, orderId: checked};
  }

  void setAll(int orderId, Iterable<int> itemIds) => state = {...state, orderId: itemIds.toSet()};

  void clear(int orderId) => state = {...state}..remove(orderId);
}

final itemVerificationProvider = NotifierProvider<ItemVerificationController, Map<int, Set<int>>>(
  ItemVerificationController.new,
);

/// Every item of [order] is checked off.
bool isFullyVerified(Map<int, Set<int>> verified, Order order) {
  final checked = verified[order.id] ?? const <int>{};

  return order.items.isNotEmpty && order.items.every((item) => checked.contains(item.id));
}
