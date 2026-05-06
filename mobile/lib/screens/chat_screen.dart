import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models/message.dart';
import '../services/api_service.dart';
import '../services/socket_service.dart';
import '../providers/auth_provider.dart';
import '../widgets/avatar.dart';
import '../widgets/composer.dart';
import '../widgets/message_bubble.dart';

class ChatScreen extends StatefulWidget {
  final String conversationId;
  const ChatScreen({super.key, required this.conversationId});
  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> with WidgetsBindingObserver {
  final _scrollCtrl = ScrollController();
  Map<String, dynamic>? _convo;
  final List<Message> _messages = [];
  bool _hasMore = true;
  bool _loadingOlder = false;
  bool _peerTyping = false;
  bool _peerOnline = false;
  String? _error;

  late final ApiService _api;
  late final SocketService _socket;
  late final String _myId;

  // Socket handlers
  late final void Function(dynamic) _onNew;
  late final void Function(dynamic) _onRead;
  late final void Function(dynamic) _onTyping;
  late final void Function(dynamic) _onPresence;
  late final void Function(dynamic) _onDeleted;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _api = context.read<ApiService>();
    _socket = context.read<SocketService>();
    _myId = context.read<AuthProvider>().user!.id;

    _onNew = (data) {
      final m = Message.fromJson(Map<String, dynamic>.from(data['message']));
      if (m.conversationId != widget.conversationId) return;
      if (_messages.any((x) => x.id == m.id)) return;
      setState(() => _messages.add(m));
      if (m.senderId != _myId) _api.markRead(widget.conversationId);
      _scrollToBottomSoon();
    };

    _onRead = (data) {
      if (data['conversationId'].toString() != widget.conversationId) return;
      if (data['readerId'].toString() == _myId) return;
      final at = DateTime.tryParse(data['at'].toString())?.toLocal();
      if (at == null) return;
      setState(() {
        for (var i = 0; i < _messages.length; i++) {
          if (_messages[i].senderId == _myId && _messages[i].readAt == null) {
            _messages[i] = _messages[i].copyWith(readAt: at);
          }
        }
      });
    };

    _onTyping = (data) {
      if (data['conversationId'].toString() != widget.conversationId) return;
      if (data['userId'].toString() == _myId) return;
      setState(() => _peerTyping = data['isTyping'] == true);
    };

    _onPresence = (data) {
      final otherId = (_convo?['other'] is Map)
          ? (_convo!['other']['_id'] ?? '').toString()
          : '';
      if (data['userId'].toString() == otherId) {
        setState(() => _peerOnline = data['online'] == true);
      }
    };

    _onDeleted = (data) {
      if (data['conversationId'].toString() != widget.conversationId) return;
      final messageId = data['messageId'].toString();
      final at = DateTime.tryParse(data['at'].toString())?.toLocal();
      setState(() {
        for (var i = 0; i < _messages.length; i++) {
          if (_messages[i].id == messageId) {
            _messages[i] = _messages[i].copyWith(
              deletedAt: at ?? DateTime.now(),
              text: '',
              mediaUrl: '',
            );
          }
        }
      });
    };

    _socket.on('message:new', _onNew);
    _socket.on('message:read', _onRead);
    _socket.on('typing', _onTyping);
    _socket.on('user:online', _onPresence);
    _socket.on('message:deleted', _onDeleted);
    _socket.joinConversation(widget.conversationId);

    _scrollCtrl.addListener(() {
      if (_scrollCtrl.position.pixels < 60) _loadOlder();
    });

    _bootstrap();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _socket.off('message:new', _onNew);
    _socket.off('message:read', _onRead);
    _socket.off('typing', _onTyping);
    _socket.off('user:online', _onPresence);
    _socket.off('message:deleted', _onDeleted);
    _socket.leaveConversation(widget.conversationId);
    _scrollCtrl.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _socket.connect().then((_) {
        _socket.joinConversation(widget.conversationId);
      });
    }
  }

  Future<void> _bootstrap() async {
    try {
      final convo = await _api.conversation(widget.conversationId);
      final res = await _api.messages(widget.conversationId, limit: 30);
      final list = (res['messages'] as List)
          .map((e) => Message.fromJson(Map<String, dynamic>.from(e)))
          .toList();
      if (!mounted) return;
      setState(() {
        _convo = convo;
        _messages
          ..clear()
          ..addAll(list);
        _hasMore = res['hasMore'] == true;
      });
      _scrollToBottomSoon();
      _api.markRead(widget.conversationId);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    }
  }

  Future<void> _loadOlder() async {
    if (!_hasMore || _loadingOlder || _messages.isEmpty) return;
    setState(() => _loadingOlder = true);
    final oldest = _messages.first;
    try {
      final res = await _api.messages(widget.conversationId,
          before: oldest.id, limit: 30);
      final list = (res['messages'] as List)
          .map((e) => Message.fromJson(Map<String, dynamic>.from(e)))
          .toList();
      if (!mounted) return;
      setState(() {
        _messages.insertAll(0, list);
        _hasMore = res['hasMore'] == true;
      });
    } finally {
      if (mounted) setState(() => _loadingOlder = false);
    }
  }

  void _scrollToBottomSoon() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_scrollCtrl.hasClients) return;
      _scrollCtrl.animateTo(
        _scrollCtrl.position.maxScrollExtent,
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOut,
      );
    });
  }

  Future<void> _sendText(String text) async {
    final res = await _api.sendText(widget.conversationId, text);
    final m = Message.fromJson(res);
    if (!_messages.any((x) => x.id == m.id)) {
      setState(() => _messages.add(m));
      _scrollToBottomSoon();
    }
  }

  Future<void> _sendMedia({
    required String type,
    required String mediaUrl,
    int? width,
    int? height,
    int? durationMs,
  }) async {
    final res = await _api.sendMedia(
      widget.conversationId,
      type: type,
      mediaUrl: mediaUrl,
      mediaWidth: width,
      mediaHeight: height,
      durationMs: durationMs,
    );
    final m = Message.fromJson(res);
    if (!_messages.any((x) => x.id == m.id)) {
      setState(() => _messages.add(m));
      _scrollToBottomSoon();
    }
  }

  void _emitTyping(bool isTyping) {
    _socket.typing(widget.conversationId, isTyping);
  }

  Future<void> _confirmDeleteMessage(Message m) async {
    if (m.senderId != _myId || m.isDeleted) return;
    final ok = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Delete message?'),
        content: const Text('This cannot be undone.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(d, false), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Colors.red),
            onPressed: () => Navigator.pop(d, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await _api.deleteMessage(widget.conversationId, m.id);
      // Optimistic update; the server will also broadcast via socket.
      setState(() {
        for (var i = 0; i < _messages.length; i++) {
          if (_messages[i].id == m.id) {
            _messages[i] = _messages[i].copyWith(
              deletedAt: DateTime.now(),
              text: '',
              mediaUrl: '',
            );
          }
        }
      });
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Failed to delete: $e')),
      );
    }
  }

  Future<void> _toggleBlock() async {
    final c = _convo;
    if (c == null) return;
    final other = c['other'];
    if (other is! Map) return;
    final otherId = other['_id'].toString();
    final otherName = (other['displayName'] ?? other['name'] ?? '').toString();
    final iBlocked = c['iBlocked'] == true;

    if (iBlocked) {
      await _api.unblock(otherId);
    } else {
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('Block $otherName?'),
          content: Text("They won't be able to message you."),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Block')),
          ],
        ),
      );
      if (ok != true) return;
      await _api.block(otherId);
    }
    _bootstrap();
  }

  @override
  Widget build(BuildContext context) {
    final convo = _convo;
    final other = convo?['other'] as Map?;
    final iBlocked = convo?['iBlocked'] == true;
    final isBlocked = convo?['isBlocked'] == true;
    final blockedMutual = isBlocked && !iBlocked;

    return Scaffold(
      appBar: AppBar(
        titleSpacing: 0,
        title: other == null
            ? const Text('Chat')
            : Row(children: [
                Avatar(
                  url: (other['avatarUrl'] ?? '').toString(),
                  name: (other['displayName'] ?? other['name'] ?? '?').toString(),
                  size: 36,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        (other['displayName'] ?? other['name'] ?? '').toString(),
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                      ),
                      Text(
                        _peerTyping ? 'typing…' : (_peerOnline ? 'online' : ''),
                        style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
                      ),
                    ],
                  ),
                ),
              ]),
        actions: [
          if (other != null)
            IconButton(
              icon: Icon(iBlocked ? Icons.shield : Icons.block),
              onPressed: _toggleBlock,
              tooltip: iBlocked ? 'Unblock' : 'Block',
            ),
        ],
      ),
      body: Column(
        children: [
          if (_error != null)
            Container(
              width: double.infinity,
              color: Colors.red.shade50,
              padding: const EdgeInsets.all(8),
              child: Text(_error!, style: TextStyle(color: Colors.red.shade800)),
            ),
          Expanded(
            child: _messages.isEmpty
                ? const Center(child: Text('No messages yet — say hi 👋'))
                : ListView.builder(
                    controller: _scrollCtrl,
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    itemCount: _messages.length + (_loadingOlder ? 1 : 0),
                    itemBuilder: (_, i) {
                      if (_loadingOlder && i == 0) {
                        return const Padding(
                          padding: EdgeInsets.all(8),
                          child: Center(
                              child: SizedBox(
                                  width: 16, height: 16,
                                  child: CircularProgressIndicator(strokeWidth: 2))),
                        );
                      }
                      final idx = _loadingOlder ? i - 1 : i;
                      final m = _messages[idx];
                      final mine = m.senderId == _myId;
                      return MessageBubble(
                        msg: m,
                        mine: mine,
                        onLongPress: mine ? () => _confirmDeleteMessage(m) : null,
                      );
                    },
                  ),
          ),
          if (_peerTyping)
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text('…', style: TextStyle(fontSize: 18, color: Colors.grey)),
              ),
            ),
          Composer(
            api: _api,
            onSendText: _sendText,
            onSendMedia: _sendMedia,
            onTyping: _emitTyping,
            disabled: iBlocked || blockedMutual,
            disabledReason: iBlocked
                ? 'You blocked this user. Unblock to send messages.'
                : (blockedMutual ? 'You can no longer message this user.' : null),
          ),
        ],
      ),
    );
  }
}
