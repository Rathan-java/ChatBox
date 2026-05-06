import 'dart:io';
import 'package:dio/dio.dart';
import 'package:http_parser/http_parser.dart';
import '../config.dart';
import 'storage_service.dart';

class ApiException implements Exception {
  final int? status;
  final String message;
  ApiException(this.status, this.message);
  @override
  String toString() => 'ApiException($status): $message';
}

class ApiService {
  final StorageService _storage;
  late final Dio dio;

  ApiService(this._storage) {
    dio = Dio(BaseOptions(
      baseUrl: AppConfig.apiBaseUrl,
      connectTimeout: AppConfig.apiTimeout,
      receiveTimeout: AppConfig.apiTimeout,
      sendTimeout: AppConfig.apiTimeout,
      contentType: 'application/json',
      responseType: ResponseType.json,
    ));

    dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        final token = await _storage.getToken();
        if (token != null && token.isNotEmpty) {
          options.headers['Authorization'] = 'Bearer $token';
        }
        handler.next(options);
      },
      onError: (e, handler) {
        final status = e.response?.statusCode;
        final msg = (e.response?.data is Map && (e.response!.data as Map)['error'] != null)
            ? (e.response!.data as Map)['error'].toString()
            : e.message ?? 'Network error';
        handler.reject(DioException(
          requestOptions: e.requestOptions,
          response: e.response,
          type: e.type,
          error: ApiException(status, msg),
          message: msg,
        ));
      },
    ));
  }

  // ==== Auth ====
  Future<Map<String, dynamic>> googleAuth(String idToken) async {
    final r = await dio.post('/api/auth/google', data: {'idToken': idToken});
    return Map<String, dynamic>.from(r.data);
  }

  Future<Map<String, dynamic>> me() async {
    final r = await dio.get('/api/auth/me');
    return Map<String, dynamic>.from(r.data['user']);
  }

  Future<Map<String, dynamic>> updateMe({String? displayName, String? bio, String? avatarUrl}) async {
    final r = await dio.patch('/api/auth/me', data: {
      if (displayName != null) 'displayName': displayName,
      if (bio != null) 'bio': bio,
      if (avatarUrl != null) 'avatarUrl': avatarUrl,
    });
    return Map<String, dynamic>.from(r.data['user']);
  }

  // ==== Users ====
  Future<List<dynamic>> searchUsers(String q) async {
    final r = await dio.get('/api/users/search', queryParameters: {'q': q});
    return List<dynamic>.from(r.data['users'] ?? const []);
  }

  // ==== Conversations ====
  Future<List<dynamic>> conversations() async {
    final r = await dio.get('/api/conversations');
    return List<dynamic>.from(r.data['conversations'] ?? const []);
  }

  Future<Map<String, dynamic>> openConversation(String otherUserId) async {
    final r = await dio.post('/api/conversations', data: {'otherUserId': otherUserId});
    return Map<String, dynamic>.from(r.data['conversation']);
  }

  Future<Map<String, dynamic>> conversation(String id) async {
    final r = await dio.get('/api/conversations/$id');
    return Map<String, dynamic>.from(r.data['conversation']);
  }

  Future<void> deleteConversation(String id) async {
    await dio.delete('/api/conversations/$id');
  }

  Future<void> deleteMessage(String convoId, String messageId) async {
    await dio.delete('/api/conversations/$convoId/messages/$messageId');
  }

  // ==== Messages ====
  Future<Map<String, dynamic>> messages(String convoId, {String? before, int limit = 30}) async {
    final r = await dio.get('/api/conversations/$convoId/messages', queryParameters: {
      if (before != null) 'before': before,
      'limit': limit,
    });
    return Map<String, dynamic>.from(r.data);
  }

  Future<Map<String, dynamic>> sendText(String convoId, String text) async {
    final r = await dio.post('/api/conversations/$convoId/messages', data: {
      'type': 'text',
      'text': text,
    });
    return Map<String, dynamic>.from(r.data['message']);
  }

  Future<Map<String, dynamic>> sendMedia(String convoId, {
    required String type,
    required String mediaUrl,
    int? mediaWidth,
    int? mediaHeight,
    int? durationMs,
  }) async {
    final r = await dio.post('/api/conversations/$convoId/messages', data: {
      'type': type,
      'mediaUrl': mediaUrl,
      if (mediaWidth != null) 'mediaWidth': mediaWidth,
      if (mediaHeight != null) 'mediaHeight': mediaHeight,
      if (durationMs != null) 'durationMs': durationMs,
    });
    return Map<String, dynamic>.from(r.data['message']);
  }

  Future<void> markRead(String convoId) async {
    await dio.post('/api/conversations/$convoId/read');
  }

  // ==== Uploads (Cloudinary signed direct upload) ====
  Future<Map<String, dynamic>> _uploadSign(String resourceType) async {
    final r = await dio.post('/api/uploads/sign', data: {'resourceType': resourceType});
    return Map<String, dynamic>.from(r.data);
  }

  /// resourceType: 'image' or 'video'.
  Future<Map<String, dynamic>> uploadFileToCloudinary(
    File file,
    String resourceType, {
    void Function(int sent, int total)? onProgress,
    CancelToken? cancelToken,
  }) async {
    final sig = await _uploadSign(resourceType);
    final cloudName = sig['cloudName'];
    final apiKey = sig['apiKey'];
    final timestamp = sig['timestamp'];
    final folder = sig['folder'];
    final signature = sig['signature'];

    final url = 'https://api.cloudinary.com/v1_1/$cloudName/$resourceType/upload';

    final form = FormData.fromMap({
      'file': await MultipartFile.fromFile(
        file.path,
        contentType: MediaType.parse(_guessMime(file.path, resourceType)),
      ),
      'api_key': apiKey.toString(),
      'timestamp': timestamp.toString(),
      'folder': folder.toString(),
      'signature': signature.toString(),
    });

    // Use a fresh Dio instance — Cloudinary host, no auth header.
    final upload = Dio(BaseOptions(
      sendTimeout: AppConfig.uploadTimeout,
      receiveTimeout: AppConfig.uploadTimeout,
      contentType: 'multipart/form-data',
    ));

    final r = await upload.post(
      url,
      data: form,
      cancelToken: cancelToken,
      onSendProgress: onProgress,
    );
    return Map<String, dynamic>.from(r.data);
  }

  String _guessMime(String path, String resourceType) {
    final lower = path.toLowerCase();
    if (resourceType == 'image') {
      if (lower.endsWith('.png')) return 'image/png';
      if (lower.endsWith('.webp')) return 'image/webp';
      return 'image/jpeg';
    }
    if (lower.endsWith('.webm')) return 'video/webm';
    return 'video/mp4';
  }

  // ==== Blocks ====
  Future<List<dynamic>> blocks() async {
    final r = await dio.get('/api/blocks');
    return List<dynamic>.from(r.data['users'] ?? const []);
  }

  Future<void> block(String userId) async {
    await dio.post('/api/blocks', data: {'userId': userId});
  }

  Future<void> unblock(String userId) async {
    await dio.delete('/api/blocks/$userId');
  }
}
