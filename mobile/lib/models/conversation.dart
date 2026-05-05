import 'user.dart';

class LastMessage {
  final String text;
  final String type;
  final DateTime? at;
  LastMessage({required this.text, required this.type, required this.at});

  factory LastMessage.fromJson(Map<String, dynamic> j) => LastMessage(
        text: (j['text'] ?? '').toString(),
        type: (j['type'] ?? '').toString(),
        at: j['at'] == null ? null : DateTime.tryParse(j['at'].toString())?.toLocal(),
      );
}

class Conversation {
  final String id;
  final AppUser other;
  final LastMessage? lastMessage;
  final int unread;
  final DateTime? updatedAt;
  final bool iBlocked;
  final bool isBlocked;

  Conversation({
    required this.id,
    required this.other,
    required this.lastMessage,
    required this.unread,
    required this.updatedAt,
    required this.iBlocked,
    required this.isBlocked,
  });

  factory Conversation.fromJson(Map<String, dynamic> j) {
    final lm = j['lastMessage'];
    return Conversation(
      id: (j['_id'] ?? j['id'] ?? '').toString(),
      other: AppUser.fromJson(Map<String, dynamic>.from(j['other'] ?? const {})),
      lastMessage: (lm == null) ? null : LastMessage.fromJson(Map<String, dynamic>.from(lm)),
      unread: (j['unread'] is int) ? j['unread'] as int : 0,
      updatedAt: j['updatedAt'] == null ? null : DateTime.tryParse(j['updatedAt'].toString())?.toLocal(),
      iBlocked: j['iBlocked'] == true,
      isBlocked: j['isBlocked'] == true,
    );
  }
}
