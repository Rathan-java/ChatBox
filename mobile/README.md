# ChatBox — Flutter mobile app

1-to-1 real-time chat client for the deployed ChatBox backend at
`https://chatbox-api-jjqj.onrender.com`.

## ⚠ One step you must do for Google Sign-In to work — Android OAuth client

The web client ID alone won't work for mobile. Google requires a separate
Android OAuth client tied to your package name + signing-cert SHA-1.

1. https://console.cloud.google.com → existing project (with the ChatBox Web
   Client) → **APIs & Services → Credentials**
2. **+ Create Credentials → OAuth client ID** → Application type: **Android**
3. Name: `ChatBox Android Debug`
4. Package name: `com.chatbox.chatbox`
5. SHA-1: `E2:64:D8:EF:6E:8B:79:EF:D6:56:13:1F:6E:44:84:9C:A1:CF:FA:22`
6. Save. No backend or app code change needed — Google looks up the Android
   client by package + SHA-1 at sign-in. The ID token returned uses the
   **web** client ID as audience, which is what the backend already verifies.

If you sign your APK with a different keystore (release distribution), add
that keystore's SHA-1 to the same OAuth client.

## Tech stack

Flutter 3.41 + Dart 3.11 — `dio`, `socket_io_client`, `google_sign_in`,
`flutter_secure_storage`, `image_picker`, `provider`, `cached_network_image`,
`video_player`, `intl`.

## Project layout

```
lib/
├── main.dart                    entry, providers, auth gate
├── config.dart                  API URL, web client ID, timeouts
├── models/                      User, Message, Conversation
├── services/
│   ├── api_service.dart         Dio + REST + Cloudinary upload
│   ├── socket_service.dart      Socket.IO with reconnect
│   ├── auth_service.dart        Google Sign-In + backend exchange
│   └── storage_service.dart     flutter_secure_storage
├── providers/
│   ├── auth_provider.dart
│   └── chats_provider.dart
├── screens/                     Login, Chats, Search, Chat, Profile, Blocked
├── widgets/                     Avatar, ConversationTile, MessageBubble, Composer
└── theme/app_theme.dart
```

## Run / build

```powershell
cd mobile
flutter pub get
flutter run                            # USB-connected device (debug)
flutter build apk --release            # produces APK
```

APK output path:

```
mobile\build\app\outputs\flutter-apk\app-release.apk
```

## Connect a physical Android phone

1. **Settings → About phone → tap Build number 7 times** to enable developer mode
2. **Settings → Developer options → USB debugging: ON**
3. Plug in via a data USB cable (not power-only); accept the RSA prompt
4. `flutter devices` should list your phone

## Install the APK manually

1. Copy `app-release.apk` to your phone (Drive, USB, email)
2. On the phone: tap the file → "Install unknown apps" prompt → allow your
   file manager / browser → Install

## Config (lib/config.dart)

| Constant | Value | Purpose |
|---|---|---|
| `apiBaseUrl` | `https://chatbox-api-jjqj.onrender.com` | Render deployment |
| `googleWebClientId` | `865276624373-…` | Web OAuth client; used as `serverClientId` |
| `cloudinaryCloudName` | `dxvmuoqi1` | (Backend's `/api/uploads/sign` returns it at runtime; this is a fallback only) |
| `apiTimeout` | 75 s | Tolerates Render free-tier cold start |
| `uploadTimeout` | 5 min | Large video uploads |

## Production reality you should know

- **Render free tier sleeps after 15 min idle.** First request after wake takes
  30–60 s. The login screen calls this out; Dio uses a 75 s timeout.
- **Socket reconnect** is wired with exponential backoff and re-authenticates
  on app resume — see `lib/services/socket_service.dart`.
- **Block enforcement** is bidirectional on the server. The composer disables
  itself when either party has blocked the other.

## Out of scope (matches the deployed web app)

Group chats, voice/video calls, E2E encryption, message edit/delete, push
notifications, email/password auth.
