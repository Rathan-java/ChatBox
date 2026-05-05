import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models/user.dart';
import '../services/api_service.dart';
import '../widgets/avatar.dart';
import 'chat_screen.dart';

class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key});
  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final _ctrl = TextEditingController();
  Timer? _debounce;
  bool _loading = false;
  bool _searched = false;
  List<AppUser> _results = [];
  String? _error;
  int _reqId = 0;

  @override
  void dispose() {
    _ctrl.dispose();
    _debounce?.cancel();
    super.dispose();
  }

  void _onChanged(String v) {
    final term = v.trim();
    _debounce?.cancel();
    if (term.isEmpty) {
      setState(() {
        _results = [];
        _searched = false;
      });
      return;
    }
    _debounce = Timer(const Duration(milliseconds: 250), () => _run(term));
  }

  Future<void> _run(String term) async {
    final reqId = ++_reqId;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = context.read<ApiService>();
      final list = await api.searchUsers(term);
      if (reqId != _reqId) return;
      setState(() {
        _results = list.map((e) => AppUser.fromJson(Map<String, dynamic>.from(e))).toList();
        _searched = true;
      });
    } catch (e) {
      if (reqId != _reqId) return;
      setState(() => _error = e.toString());
    } finally {
      if (reqId == _reqId) setState(() => _loading = false);
    }
  }

  Future<void> _open(AppUser u) async {
    final api = context.read<ApiService>();
    try {
      final convo = await api.openConversation(u.id);
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => ChatScreen(conversationId: convo['_id'].toString())),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Find people'),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              controller: _ctrl,
              autofocus: true,
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.search),
                hintText: 'Search by name or email',
                border: OutlineInputBorder(),
              ),
              onChanged: _onChanged,
            ),
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Text(_error!, style: const TextStyle(color: Colors.red)),
            ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _results.isNotEmpty
                    ? ListView.separated(
                        itemCount: _results.length,
                        separatorBuilder: (_, __) => const Divider(height: 0),
                        itemBuilder: (_, i) {
                          final u = _results[i];
                          return ListTile(
                            leading: Avatar(url: u.avatarUrl, name: u.displayName, size: 44),
                            title: Text(u.displayName),
                            subtitle: Text(u.email),
                            onTap: () => _open(u),
                          );
                        },
                      )
                    : Center(
                        child: Text(
                          _searched ? 'No users found.' : 'Type a name or email to begin.',
                          style: TextStyle(color: Colors.grey.shade600),
                        ),
                      ),
          ),
        ],
      ),
    );
  }
}
