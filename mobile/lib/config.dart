class AppConfig {
  static const String apiBaseUrl = 'https://chatbox-api-jjqj.onrender.com';

  /// Web OAuth Client ID. On Android, google_sign_in passes this as
  /// `serverClientId` so the ID token issued has this audience — which
  /// matches the backend's GOOGLE_CLIENT_ID.
  static const String googleWebClientId =
      '865276624373-kctnhpns9tud1oel3nmeuodruc70pq8v.apps.googleusercontent.com';

  /// Cloudinary cloud name (used as fallback; backend's /api/uploads/sign
  /// also returns it at runtime).
  static const String cloudinaryCloudName = 'dxvmuoqi1';

  /// Render free tier sleeps; first request after idle takes 30–60 s.
  static const Duration apiTimeout = Duration(seconds: 75);
  static const Duration uploadTimeout = Duration(minutes: 5);
}
