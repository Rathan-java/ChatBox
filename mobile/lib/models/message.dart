class Message {
  final String id;
  final String conversationId;
  final String senderId;
  final String type; // text | image | video
  final String text;
  final String mediaUrl;
  final int? mediaWidth;
  final int? mediaHeight;
  final int? durationMs;
  final DateTime createdAt;
  final DateTime? readAt;
  final DateTime? deletedAt;

  Message({
    required this.id,
    required this.conversationId,
    required this.senderId,
    required this.type,
    required this.text,
    required this.mediaUrl,
    required this.mediaWidth,
    required this.mediaHeight,
    required this.durationMs,
    required this.createdAt,
    required this.readAt,
    required this.deletedAt,
  });

  bool get isDeleted => deletedAt != null;

  factory Message.fromJson(Map<String, dynamic> j) {
    DateTime? parseDate(dynamic v) {
      if (v == null) return null;
      return DateTime.tryParse(v.toString())?.toLocal();
    }

    return Message(
      id: (j['_id'] ?? j['id'] ?? '').toString(),
      conversationId: (j['conversationId'] ?? '').toString(),
      senderId: (j['senderId'] ?? '').toString(),
      type: (j['type'] ?? 'text').toString(),
      text: (j['text'] ?? '').toString(),
      mediaUrl: (j['mediaUrl'] ?? '').toString(),
      mediaWidth: (j['mediaWidth'] is int) ? j['mediaWidth'] as int : null,
      mediaHeight: (j['mediaHeight'] is int) ? j['mediaHeight'] as int : null,
      durationMs: (j['durationMs'] is int) ? j['durationMs'] as int : null,
      createdAt: parseDate(j['createdAt']) ?? DateTime.now(),
      readAt: parseDate(j['readAt']),
      deletedAt: parseDate(j['deletedAt']),
    );
  }

  Message copyWith({DateTime? readAt, DateTime? deletedAt, String? text, String? mediaUrl}) =>
      Message(
        id: id,
        conversationId: conversationId,
        senderId: senderId,
        type: type,
        text: text ?? this.text,
        mediaUrl: mediaUrl ?? this.mediaUrl,
        mediaWidth: mediaWidth,
        mediaHeight: mediaHeight,
        durationMs: durationMs,
        createdAt: createdAt,
        readAt: readAt ?? this.readAt,
        deletedAt: deletedAt ?? this.deletedAt,
      );
}
