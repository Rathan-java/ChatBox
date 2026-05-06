import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../providers/chats_provider.dart';
import '../theme/app_theme.dart';
import '../widgets/avatar.dart';
import '../widgets/conversation_tile.dart';
import 'chat_screen.dart';
import 'profile_screen.dart';
import 'search_screen.dart';
import 'blocked_screen.dart';

class ChatsScreen extends StatefulWidget {
  const ChatsScreen({super.key});
  @override
  State<ChatsScreen> createState() => _ChatsScreenState();
}

class _ChatsScreenState extends State<ChatsScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<ChatsProvider>().refresh();
    });
  }

  Future<void> _confirmDelete(BuildContext ctx, String id, String name) async {
    final ok = await showDialog<bool>(
      context: ctx,
      builder: (d) => AlertDialog(
        title: Text('Delete chat with $name?'),
        content: const Text(
          'This conversation will be removed from your list. It will reappear automatically if either of you sends a new message.',
        ),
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
      await ctx.read<ChatsProvider>().deleteConversation(id);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(ctx).showSnackBar(
        SnackBar(content: Text('Failed to delete: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final chats = context.watch<ChatsProvider>();
    final auth = context.watch<AuthProvider>();

    return Scaffold(
      appBar: AppBar(
        title: ShaderMask(
          shaderCallback: (b) => const LinearGradient(
            colors: [Color(0xFF7C3AED), Color(0xFFEC4899), Color(0xFFF59E0B)],
          ).createShader(b),
          child: const Text('ChatBox', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.white)),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.search),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const SearchScreen()),
            ),
          ),
          PopupMenuButton<String>(
            icon: auth.user == null
                ? const Icon(Icons.account_circle)
                : Avatar(url: auth.user!.avatarUrl, name: auth.user!.displayName, size: 28),
            onSelected: (v) {
              if (v == 'me') {
                Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ProfileScreen()));
              } else if (v == 'blocked') {
                Navigator.of(context).push(MaterialPageRoute(builder: (_) => const BlockedScreen()));
              } else if (v == 'logout') {
                context.read<AuthProvider>().signOut();
              }
            },
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'me', child: Text('My profile')),
              PopupMenuItem(value: 'blocked', child: Text('Blocked users')),
              PopupMenuDivider(),
              PopupMenuItem(value: 'logout', child: Text('Sign out')),
            ],
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => chats.refresh(),
        child: chats.loading && chats.items.isEmpty
            ? const Center(child: CircularProgressIndicator())
            : chats.items.isEmpty
                ? ListView(
                    children: [
                      const SizedBox(height: 80),
                      Icon(Icons.chat_bubble_outline, size: 60, color: Colors.grey.shade400),
                      const SizedBox(height: 16),
                      const Center(child: Text('No conversations yet')),
                      const SizedBox(height: 8),
                      Center(
                        child: Text('Find someone to chat with.',
                            style: TextStyle(color: Colors.grey.shade600)),
                      ),
                      const SizedBox(height: 24),
                      Center(
                        child: FilledButton.icon(
                          icon: const Icon(Icons.add),
                          label: const Text('Find people'),
                          onPressed: () => Navigator.of(context).push(
                            MaterialPageRoute(builder: (_) => const SearchScreen()),
                          ),
                        ),
                      ),
                    ],
                  )
                : ListView.separated(
                    itemCount: chats.items.length,
                    separatorBuilder: (_, __) => const Divider(height: 0),
                    itemBuilder: (_, i) {
                      final c = chats.items[i];
                      return ConversationTile(
                        c: c,
                        onTap: () async {
                          await Navigator.of(context).push(
                            MaterialPageRoute(builder: (_) => ChatScreen(conversationId: c.id)),
                          );
                          if (mounted) context.read<ChatsProvider>().refresh();
                        },
                        onLongPress: () => _confirmDelete(context, c.id, c.other.displayName),
                      );
                    },
                  ),
      ),
      floatingActionButton: FloatingActionButton(
        backgroundColor: AppTheme.primary,
        onPressed: () => Navigator.of(context).push(
          MaterialPageRoute(builder: (_) => const SearchScreen()),
        ),
        child: const Icon(Icons.add, color: Colors.white),
      ),
    );
  }
}
