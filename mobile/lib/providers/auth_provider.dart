import 'package:flutter/foundation.dart';
import '../models/user.dart';
import '../services/api_service.dart';
import '../services/auth_service.dart';
import '../services/socket_service.dart';
import '../services/storage_service.dart';

class AuthProvider extends ChangeNotifier {
  final ApiService api;
  final AuthService auth;
  final SocketService socket;
  final StorageService storage;

  AppUser? _user;
  bool _loading = true;
  String? _error;

  AppUser? get user => _user;
  bool get loading => _loading;
  String? get error => _error;
  bool get authenticated => _user != null;

  AuthProvider({
    required this.api,
    required this.auth,
    required this.socket,
    required this.storage,
  });

  Future<void> bootstrap() async {
    _loading = true;
    notifyListeners();
    try {
      final has = await auth.hasToken();
      if (has) {
        final me = await api.me();
        _user = AppUser.fromJson(me);
        await socket.connect();
      }
    } catch (_) {
      await storage.clearToken();
      _user = null;
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<bool> signIn() async {
    _error = null;
    notifyListeners();
    try {
      final u = await auth.signInWithGoogle();
      if (u == null) return false; // user cancelled
      _user = AppUser.fromJson(u);
      await socket.reauth();
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<void> signOut() async {
    await auth.signOut();
    socket.disconnect();
    _user = null;
    notifyListeners();
  }

  Future<void> updateProfile({String? displayName, String? bio, String? avatarUrl}) async {
    final u = await api.updateMe(displayName: displayName, bio: bio, avatarUrl: avatarUrl);
    _user = AppUser.fromJson(u);
    notifyListeners();
  }
}
