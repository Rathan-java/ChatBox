import 'dart:async';
import 'package:flutter/foundation.dart';
import '../models/conversation.dart';
import '../services/api_service.dart';
import '../services/socket_service.dart';

class ChatsProvider extends ChangeNotifier {
  final ApiService api;
  final SocketService socket;

  List<Conversation> _items = [];
  bool _loading = false;
  String? _error;

  List<Conversation> get items => _items;
  bool get loading => _loading;
  String? get error => _error;

  void Function(dynamic)? _onBump;

  ChatsProvider({required this.api, required this.socket}) {
    _onBump = (_) => refresh();
    socket.on('conversation:bump', _onBump!);
  }

  @override
  void dispose() {
    if (_onBump != null) socket.off('conversation:bump', _onBump);
    super.dispose();
  }

  Future<void> deleteConversation(String id) async {
    await api.deleteConversation(id);
    _items = _items.where((c) => c.id != id).toList();
    notifyListeners();
  }

  Future<void> refresh() async {
    _loading = true;
    _error = null;
    notifyListeners();
    try {
      final list = await api.conversations();
      _items = list.map((e) => Conversation.fromJson(Map<String, dynamic>.from(e))).toList();
    } catch (e) {
      _error = e.toString();
    } finally {
      _loading = false;
      notifyListeners();
    }
  }
}
