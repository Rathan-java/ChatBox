import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../models/conversation.dart';
import '../theme/app_theme.dart';
import 'avatar.dart';

class ConversationTile extends StatelessWidget {
  final Conversation c;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;
  const ConversationTile({super.key, required this.c, required this.onTap, this.onLongPress});

  String _relative(DateTime d) {
    final now = DateTime.now();
    if (now.difference(d).inDays == 0 && d.day == now.day) {
      return DateFormat.Hm().format(d);
    }
    if (now.difference(d).inDays < 1) return 'Yesterday';
    if (now.difference(d).inDays < 7) return DateFormat('EEE').format(d);
    return DateFormat.MMMd().format(d);
  }

  @override
  Widget build(BuildContext context) {
    final last = c.lastMessage;
    return InkWell(
      onTap: onTap,
      onLongPress: onLongPress,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        child: Row(
          children: [
            Avatar(url: c.other.avatarUrl, name: c.other.displayName, size: 48),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Expanded(
                      child: Text(
                        c.other.displayName,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
                      ),
                    ),
                    if (last?.at != null)
                      Text(_relative(last!.at!),
                          style: TextStyle(fontSize: 12, color: Colors.grey.shade600)),
                  ]),
                  const SizedBox(height: 2),
                  Row(children: [
                    Expanded(
                      child: Text(
                        last?.text ?? 'Say hello',
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(color: Colors.grey.shade700, fontSize: 14),
                      ),
                    ),
                    if (c.unread > 0)
                      Container(
                        margin: const EdgeInsets.only(left: 8),
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(
                          color: AppTheme.primary,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text(
                          '${c.unread}',
                          style: const TextStyle(color: Colors.white, fontSize: 12),
                        ),
                      ),
                  ]),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
