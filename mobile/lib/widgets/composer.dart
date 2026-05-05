import 'dart:async';
import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';

typedef SendText = Future<void> Function(String text);
typedef SendMedia = Future<void> Function({
  required String type,
  required String mediaUrl,
  int? width,
  int? height,
  int? durationMs,
});
typedef OnTyping = void Function(bool isTyping);

class Composer extends StatefulWidget {
  final ApiService api;
  final SendText onSendText;
  final SendMedia onSendMedia;
  final OnTyping? onTyping;
  final bool disabled;
  final String? disabledReason;

  const Composer({
    super.key,
    required this.api,
    required this.onSendText,
    required this.onSendMedia,
    this.onTyping,
    this.disabled = false,
    this.disabledReason,
  });

  @override
  State<Composer> createState() => _ComposerState();
}

class _ComposerState extends State<Composer> {
  final _textCtrl = TextEditingController();
  final _picker = ImagePicker();
  Timer? _typingTimer;
  CancelToken? _cancel;
  double? _progress;
  String? _error;

  @override
  void dispose() {
    _textCtrl.dispose();
    _typingTimer?.cancel();
    _cancel?.cancel();
    super.dispose();
  }

  void _onTextChanged(String _) {
    if (widget.onTyping == null) return;
    widget.onTyping!(true);
    _typingTimer?.cancel();
    _typingTimer = Timer(const Duration(milliseconds: 1500), () {
      widget.onTyping?.call(false);
    });
  }

  Future<void> _send() async {
    final t = _textCtrl.text.trim();
    if (t.isEmpty) return;
    _textCtrl.clear();
    widget.onTyping?.call(false);
    try {
      await widget.onSendText(t);
    } catch (e) {
      _textCtrl.text = t;
      setState(() => _error = e.toString());
    }
  }

  Future<void> _attachImage() async {
    final x = await _picker.pickImage(source: ImageSource.gallery, imageQuality: 90);
    if (x == null) return;
    await _uploadAndSend(File(x.path), 'image');
  }

  Future<void> _attachVideo() async {
    final x = await _picker.pickVideo(
      source: ImageSource.gallery,
      maxDuration: const Duration(minutes: 3),
    );
    if (x == null) return;
    await _uploadAndSend(File(x.path), 'video');
  }

  Future<void> _uploadAndSend(File file, String kind) async {
    final size = await file.length();
    final maxBytes = kind == 'image' ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
    if (size > maxBytes) {
      setState(() => _error =
          'File too large (max ${kind == 'image' ? '10' : '50'} MB)');
      return;
    }
    setState(() {
      _error = null;
      _progress = 0;
    });
    final cancel = CancelToken();
    _cancel = cancel;
    try {
      final result = await widget.api.uploadFileToCloudinary(
        file,
        kind,
        cancelToken: cancel,
        onProgress: (sent, total) {
          if (total > 0 && mounted) {
            setState(() => _progress = sent / total);
          }
        },
      );
      final secureUrl = result['secure_url'].toString();
      final w = (result['width'] is int) ? result['width'] as int : null;
      final h = (result['height'] is int) ? result['height'] as int : null;
      final dur = result['duration'] is num
          ? ((result['duration'] as num) * 1000).round()
          : null;
      await widget.onSendMedia(
        type: kind,
        mediaUrl: secureUrl,
        width: w,
        height: h,
        durationMs: dur,
      );
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _progress = null);
      _cancel = null;
    }
  }

  void _cancelUpload() {
    _cancel?.cancel('cancelled');
  }

  @override
  Widget build(BuildContext context) {
    if (widget.disabled) {
      return Container(
        padding: const EdgeInsets.all(14),
        color: Colors.white,
        child: Center(
          child: Text(
            widget.disabledReason ?? 'You can no longer message this user.',
            style: TextStyle(color: Colors.grey.shade600),
          ),
        ),
      );
    }

    return SafeArea(
      top: false,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
        decoration: BoxDecoration(
          color: Colors.white,
          boxShadow: [
            BoxShadow(color: Colors.black12, blurRadius: 6, offset: const Offset(0, -1)),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (_error != null)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(8),
                margin: const EdgeInsets.only(bottom: 6),
                decoration: BoxDecoration(
                  color: Colors.red.shade50,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Row(children: [
                  Expanded(child: Text(_error!, style: TextStyle(color: Colors.red.shade800))),
                  IconButton(
                    icon: const Icon(Icons.close, size: 16),
                    onPressed: () => setState(() => _error = null),
                  )
                ]),
              ),
            if (_progress != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(children: [
                  Expanded(child: LinearProgressIndicator(value: _progress)),
                  const SizedBox(width: 8),
                  Text('${((_progress ?? 0) * 100).round()}%'),
                  TextButton(onPressed: _cancelUpload, child: const Text('Cancel')),
                ]),
              ),
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                PopupMenuButton<String>(
                  icon: const Icon(Icons.attach_file),
                  onSelected: (v) {
                    if (v == 'image') _attachImage();
                    if (v == 'video') _attachVideo();
                  },
                  itemBuilder: (_) => const [
                    PopupMenuItem(value: 'image', child: Text('Image')),
                    PopupMenuItem(value: 'video', child: Text('Video')),
                  ],
                ),
                Expanded(
                  child: TextField(
                    controller: _textCtrl,
                    minLines: 1,
                    maxLines: 5,
                    onChanged: _onTextChanged,
                    onSubmitted: (_) => _send(),
                    textInputAction: TextInputAction.send,
                    decoration: const InputDecoration(
                      hintText: 'Type a message',
                      border: InputBorder.none,
                    ),
                  ),
                ),
                IconButton.filled(
                  style: IconButton.styleFrom(backgroundColor: AppTheme.primary),
                  icon: const Icon(Icons.send, size: 20),
                  onPressed: _send,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
