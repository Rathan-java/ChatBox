import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'providers/auth_provider.dart';
import 'providers/chats_provider.dart';
import 'screens/chats_screen.dart';
import 'screens/login_screen.dart';
import 'services/api_service.dart';
import 'services/auth_service.dart';
import 'services/socket_service.dart';
import 'services/storage_service.dart';
import 'theme/app_theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final storage = StorageService();
  final api = ApiService(storage);
  final socket = SocketService(storage);
  final auth = AuthService(api, storage);

  final authProvider = AuthProvider(api: api, auth: auth, socket: socket, storage: storage);
  final chatsProvider = ChatsProvider(api: api, socket: socket);
  authProvider.bootstrap();

  runApp(MultiProvider(
    providers: [
      Provider<StorageService>.value(value: storage),
      Provider<ApiService>.value(value: api),
      Provider<SocketService>.value(value: socket),
      Provider<AuthService>.value(value: auth),
      ChangeNotifierProvider<AuthProvider>.value(value: authProvider),
      ChangeNotifierProvider<ChatsProvider>.value(value: chatsProvider),
    ],
    child: const ChatBoxApp(),
  ));
}

class ChatBoxApp extends StatelessWidget {
  const ChatBoxApp({super.key});
  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ChatBox',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      home: const _Gate(),
    );
  }
}

class _Gate extends StatelessWidget {
  const _Gate();
  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    if (auth.loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    return auth.authenticated ? const ChatsScreen() : const LoginScreen();
  }
}
