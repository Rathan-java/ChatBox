import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../widgets/avatar.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});
  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  late final TextEditingController _nameCtrl;
  late final TextEditingController _bioCtrl;
  bool _saving = false;
  bool _saved = false;
  bool _uploading = false;
  int _uploadPct = 0;
  String? _error;

  @override
  void initState() {
    super.initState();
    final u = context.read<AuthProvider>().user;
    _nameCtrl = TextEditingController(text: u?.displayName ?? u?.name ?? '');
    _bioCtrl = TextEditingController(text: u?.bio ?? '');
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _bioCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _saved = false;
      _error = null;
    });
    try {
      await context.read<AuthProvider>().updateProfile(
            displayName: _nameCtrl.text.trim(),
            bio: _bioCtrl.text.trim(),
          );
      if (!mounted) return;
      setState(() => _saved = true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _pickAndUploadPhoto() async {
    try {
      final picker = ImagePicker();
      final picked = await picker.pickImage(
        source: ImageSource.gallery,
        maxWidth: 1024,
        maxHeight: 1024,
        imageQuality: 85,
      );
      if (picked == null) return;
      setState(() {
        _uploading = true;
        _uploadPct = 0;
        _error = null;
        _saved = false;
      });
      final api = context.read<ApiService>();
      final file = File(picked.path);
      final res = await api.uploadFileToCloudinary(
        file,
        'image',
        onProgress: (sent, total) {
          if (total > 0 && mounted) {
            setState(() => _uploadPct = ((sent / total) * 100).round());
          }
        },
      );
      final url = (res['secure_url'] ?? '').toString();
      if (url.isEmpty) throw Exception('Upload failed: no URL returned');
      if (!mounted) return;
      await context.read<AuthProvider>().updateProfile(avatarUrl: url);
      if (!mounted) return;
      setState(() => _saved = true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted) {
        setState(() {
          _uploading = false;
          _uploadPct = 0;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final u = context.watch<AuthProvider>().user;
    if (u == null) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    return Scaffold(
      appBar: AppBar(title: const Text('My profile')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  Avatar(url: u.avatarUrl, name: u.displayName, size: 84),
                  Positioned(
                    right: -4,
                    bottom: -4,
                    child: Material(
                      color: Colors.white,
                      shape: const CircleBorder(),
                      elevation: 2,
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: _uploading ? null : _pickAndUploadPhoto,
                        child: const Padding(
                          padding: EdgeInsets.all(6),
                          child: Icon(Icons.camera_alt, size: 18),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Center(child: Text(u.name, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600))),
            Center(child: Text(u.email, style: TextStyle(color: Colors.grey.shade600))),
            if (_uploading)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Center(
                  child: Text('Uploading… $_uploadPct%',
                      style: TextStyle(color: Colors.grey.shade700)),
                ),
              ),
            const SizedBox(height: 24),
            TextField(
              controller: _nameCtrl,
              maxLength: 40,
              decoration: const InputDecoration(labelText: 'Display name'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _bioCtrl,
              maxLength: 200,
              maxLines: 3,
              decoration: const InputDecoration(labelText: 'Bio'),
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(_error!, style: const TextStyle(color: Colors.red)),
              ),
            const SizedBox(height: 16),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: AppTheme.primary),
              onPressed: (_saving || _uploading) ? null : _save,
              child: Text(_saving ? 'Saving…' : (_saved ? 'Saved ✓' : 'Save')),
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              icon: const Icon(Icons.logout),
              label: const Text('Sign out'),
              onPressed: () async {
                await context.read<AuthProvider>().signOut();
                if (!context.mounted) return;
                Navigator.of(context).popUntil((r) => r.isFirst);
              },
            ),
          ],
        ),
      ),
    );
  }
}
