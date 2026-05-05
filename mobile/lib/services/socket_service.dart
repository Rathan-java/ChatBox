import 'dart:async';
import 'package:socket_io_client/socket_io_client.dart' as IO;
import '../config.dart';
import 'storage_service.dart';

typedef SocketHandler = void Function(dynamic data);

class SocketService {
  final StorageService _storage;
  IO.Socket? _socket;

  bool get connected => _socket?.connected ?? false;

  // Per-event listener registry so callers can `off` what they `on`'d.
  final Map<String, List<SocketHandler>> _handlers = {};

  // Stream-based broadcasts the UI can listen to.
  final _connectedCtrl = StreamController<bool>.broadcast();
  Stream<bool> get connectedStream => _connectedCtrl.stream;

  SocketService(this._storage);

  Future<void> connect() async {
    final token = await _storage.getToken();
    if (token == null || token.isEmpty) return;

    if (_socket != null) {
      _socket!.auth = {'token': token};
      if (!_socket!.connected) _socket!.connect();
      return;
    }

    _socket = IO.io(
      AppConfig.apiBaseUrl,
      IO.OptionBuilder()
          .setTransports(['websocket', 'polling'])
          .enableReconnection()
          .setReconnectionAttempts(1 << 30)
          .setReconnectionDelay(1000)
          .setReconnectionDelayMax(8000)
          .setAuth({'token': token})
          .build(),
    );

    _socket!.onConnect((_) => _connectedCtrl.add(true));
    _socket!.onDisconnect((_) => _connectedCtrl.add(false));
    _socket!.onReconnect((_) => _connectedCtrl.add(true));
    _socket!.onConnectError((_) => _connectedCtrl.add(false));

    _socket!.connect();
  }

  void disconnect() {
    _socket?.disconnect();
  }

  void dispose() {
    _socket?.dispose();
    _socket = null;
    _connectedCtrl.close();
  }

  /// Re-attach with fresh JWT (e.g. after login/logout/resume).
  Future<void> reauth() async {
    disconnect();
    _socket = null;
    await connect();
  }

  void on(String event, SocketHandler handler) {
    _handlers.putIfAbsent(event, () => []).add(handler);
    _socket?.on(event, handler);
  }

  void off(String event, [SocketHandler? handler]) {
    if (handler == null) {
      _handlers.remove(event);
      _socket?.off(event);
    } else {
      _handlers[event]?.remove(handler);
      _socket?.off(event, handler);
    }
  }

  void emit(String event, [dynamic data]) {
    _socket?.emit(event, data);
  }

  void emitWithAck(String event, dynamic data, void Function(dynamic) ack) {
    _socket?.emitWithAck(event, data, ack: ack);
  }

  void joinConversation(String conversationId) {
    emit('conversation:join', {'conversationId': conversationId});
  }

  void leaveConversation(String conversationId) {
    emit('conversation:leave', {'conversationId': conversationId});
  }

  void typing(String conversationId, bool isTyping) {
    emit('typing', {'conversationId': conversationId, 'isTyping': isTyping});
  }
}
