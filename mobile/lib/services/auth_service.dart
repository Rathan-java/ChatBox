import 'package:google_sign_in/google_sign_in.dart';
import '../config.dart';
import 'api_service.dart';
import 'storage_service.dart';

class AuthService {
  final ApiService _api;
  final StorageService _storage;

  late final GoogleSignIn _google = GoogleSignIn(
    serverClientId: AppConfig.googleWebClientId,
    scopes: const ['email', 'profile', 'openid'],
  );

  AuthService(this._api, this._storage);

  /// Returns the user map, or null if the user cancels.
  Future<Map<String, dynamic>?> signInWithGoogle() async {
    final account = await _google.signIn();
    if (account == null) return null;
    final auth = await account.authentication;
    final idToken = auth.idToken;
    if (idToken == null || idToken.isEmpty) {
      throw Exception('Google did not return an ID token. '
          'Make sure an Android OAuth client exists in Google Cloud Console '
          'with your package name (com.chatbox.chatbox) and signing-cert SHA-1.');
    }
    final res = await _api.googleAuth(idToken);
    final token = res['token'].toString();
    await _storage.setToken(token);
    return Map<String, dynamic>.from(res['user']);
  }

  Future<void> signOut() async {
    try {
      await _google.signOut();
    } catch (_) {}
    await _storage.clearToken();
  }

  Future<bool> hasToken() async {
    final t = await _storage.getToken();
    return t != null && t.isNotEmpty;
  }
}
