class AppUser {
  final String id;
  final String email;
  final String name;
  final String avatarUrl;
  final String displayName;
  final String bio;

  AppUser({
    required this.id,
    required this.email,
    required this.name,
    required this.avatarUrl,
    required this.displayName,
    required this.bio,
  });

  factory AppUser.fromJson(Map<String, dynamic> j) => AppUser(
        id: (j['_id'] ?? j['id'] ?? '').toString(),
        email: (j['email'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        avatarUrl: (j['avatarUrl'] ?? '').toString(),
        displayName: (j['displayName'] ?? j['name'] ?? '').toString(),
        bio: (j['bio'] ?? '').toString(),
      );
}
