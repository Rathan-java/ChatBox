import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models/user.dart';
import '../services/api_service.dart';
import '../widgets/avatar.dart';

class BlockedScreen extends StatefulWidget {
  const BlockedScreen({super.key});
  @override
  State<BlockedScreen> createState() => _BlockedScreenState();
}

class _BlockedScreenState extends State<BlockedScreen> {
  bool _loading = true;
  List<AppUser> _users = [];
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = context.read<ApiService>();
      final list = await api.blocks();
      if (!mounted) return;
      setState(() {
        _users = list.map((e) => AppUser.fromJson(Map<String, dynamic>.from(e))).toList();
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _unblock(AppUser u) async {
    try {
      await context.read<ApiService>().unblock(u.id);
      setState(() => _users.removeWhere((x) => x.id == u.id));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Blocked users')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(child: Padding(padding: const EdgeInsets.all(16), child: Text(_error!)))
              : _users.isEmpty
                  ? Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.shield_outlined, size: 60, color: Colors.grey.shade400),
                          const SizedBox(height: 12),
                          const Text('No blocked users'),
                        ],
                      ),
                    )
                  : ListView.separated(
                      itemCount: _users.length,
                      separatorBuilder: (_, __) => const Divider(height: 0),
                      itemBuilder: (_, i) {
                        final u = _users[i];
                        return ListTile(
                          leading: Avatar(url: u.avatarUrl, name: u.displayName, size: 44),
                          title: Text(u.displayName),
                          subtitle: Text(u.email),
                          trailing: TextButton(
                            onPressed: () => _unblock(u),
                            child: const Text('Unblock'),
                          ),
                        );
                      },
                    ),
    );
  }
}
