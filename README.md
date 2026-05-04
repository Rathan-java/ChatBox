# ChatRoom

A WhatsApp-style **1-to-1** messaging web app.

- **Frontend:** React 18 + Vite, React Router v6, Axios, socket.io-client
- **Backend:** Node 20 + Express, Mongoose, Socket.IO, JWT, google-auth-library, cloudinary
- **Database:** MongoDB Atlas
- **Media:** Cloudinary (direct browser upload, signed by backend)
- **Auth:** Google Sign-In on the client (`@react-oauth/google`); the backend verifies the Google ID token, upserts a `User`, and issues a JWT (Bearer token, stored in `localStorage`)

```
.
├── backend/         Express API + Socket.IO server
├── frontend/        React + Vite SPA
└── README.md
```

---

## 1. Prerequisites

- **Node.js 20+** and **npm** (https://nodejs.org)
- A MongoDB Atlas account, a Cloudinary account, and a Google Cloud project — all have free tiers. Setup steps for each are below.

---

## 2. External services — one-time setup

### 2a. Google OAuth Client ID

1. Go to https://console.cloud.google.com/ → create (or pick) a project.
2. **APIs & Services → Credentials → Create credentials → OAuth client ID**.
3. Application type: **Web application**.
4. Under **Authorized JavaScript origins**, add:
   - `http://localhost:5173`
   - Your future Vercel URL (e.g. `https://chatroom-xyz.vercel.app`) — you can come back and add this once Vercel gives you the domain.
5. Click **Create** and copy the **Client ID**. You'll use it for both:
   - `VITE_GOOGLE_CLIENT_ID` (frontend)
   - `GOOGLE_CLIENT_ID` (backend)
6. The OAuth consent screen must be configured (External, with your email as a test user) before sign-in works.

> No client secret is needed — we only verify ID tokens.

### 2b. MongoDB Atlas

1. Sign up at https://cloud.mongodb.com/.
2. Create a free **M0** cluster.
3. **Database Access** → add a user with a username + password.
4. **Network Access** → for development, allow `0.0.0.0/0` (all IPs). For production tighten if desired.
5. **Connect → Drivers** → copy the connection string.
6. Replace `<password>` with the user's password and append a database name (e.g. `/chatroom`). This becomes `MONGO_URI`.

### 2c. Cloudinary

1. Sign up at https://cloudinary.com/.
2. From the dashboard copy:
   - `Cloud name` → `CLOUDINARY_CLOUD_NAME` and `VITE_CLOUDINARY_CLOUD_NAME`
   - `API Key` → `CLOUDINARY_API_KEY`
   - `API Secret` → `CLOUDINARY_API_SECRET`

### 2d. JWT secret

Generate a random 32-byte hex string:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Use the output as `JWT_SECRET`.

---

## 3. Local development

### 3a. Backend

```bash
cd backend
cp .env.example .env       # on Windows: copy .env.example .env
# fill in MONGO_URI, JWT_SECRET, GOOGLE_CLIENT_ID, CLOUDINARY_*, CORS_ORIGIN
npm install
npm run dev                # nodemon — restarts on changes
```

The backend listens on `http://localhost:4000`. Visit `/health` to confirm it's up.

### 3b. Frontend

In a second terminal:

```bash
cd frontend
cp .env.example .env       # on Windows: copy .env.example .env
# fill in VITE_API_URL=http://localhost:4000, VITE_GOOGLE_CLIENT_ID, VITE_CLOUDINARY_CLOUD_NAME
npm install
npm run dev
```

Open `http://localhost:5173`.

To test 1-to-1 chat locally, sign in with a different Google account in a **second browser** (or an incognito window with cookies isolated).

---

## 4. Deployment

### 4a. Backend → Render

1. Push this repo to GitHub.
2. https://dashboard.render.com → **New → Web Service** → connect the repo.
3. Settings:
   - **Root Directory:** `backend`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Node version:** 20 (set via `engines` in package.json — Render respects it)
4. Add environment variables:
   - `MONGO_URI`
   - `JWT_SECRET`
   - `GOOGLE_CLIENT_ID`
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
   - `CORS_ORIGIN` — comma-separated list, e.g. `http://localhost:5173,https://your-frontend.vercel.app`
5. Deploy. Note the resulting `https://your-backend.onrender.com` URL.

Socket.IO works over Render's HTTPS/WSS automatically — no extra config beyond CORS.

### 4b. Frontend → Vercel

1. https://vercel.com → **Add New Project** → import the same repo.
2. Settings:
   - **Root Directory:** `frontend`
   - **Framework preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add environment variables:
   - `VITE_API_URL` → `https://your-backend.onrender.com`
   - `VITE_GOOGLE_CLIENT_ID`
   - `VITE_CLOUDINARY_CLOUD_NAME`
4. Deploy. Note the Vercel domain.

### 4c. Wire it up

1. Add the Vercel domain to **Google Cloud → Authorized JavaScript origins**.
2. Add it to the backend's `CORS_ORIGIN` (Render env var) and redeploy.

You should now be able to open the Vercel URL, sign in with Google, search for another user, and chat in real time.

---

## 5. API surface

All authed routes require `Authorization: Bearer <JWT>`.

| Method | Path | Body | Response |
| - | - | - | - |
| POST   | `/api/auth/google` | `{ idToken }` | `{ token, user }` |
| GET    | `/api/auth/me` | — | `{ user }` |
| PATCH  | `/api/auth/me` | `{ displayName?, bio? }` | `{ user }` |
| GET    | `/api/users/search?q=` | — | `{ users[] }` (≤20, excludes me + blocks) |
| GET    | `/api/users/:id` | — | `{ user }` |
| GET    | `/api/conversations` | — | `{ conversations[] }` |
| POST   | `/api/conversations` | `{ otherUserId }` | `{ conversation }` |
| GET    | `/api/conversations/:id` | — | `{ conversation }` |
| GET    | `/api/conversations/:id/messages?before=&limit=` | — | `{ messages[], hasMore }` |
| POST   | `/api/conversations/:id/messages` | `{ type, text?, mediaUrl?, mediaWidth?, mediaHeight?, durationMs? }` | `{ message }` |
| POST   | `/api/conversations/:id/read` | — | `{ ok, at }` |
| POST   | `/api/uploads/sign` | `{ resourceType: 'image' \| 'video' }` | `{ cloudName, apiKey, timestamp, folder, signature, resourceType }` |
| GET    | `/api/blocks` | — | `{ users[] }` |
| POST   | `/api/blocks` | `{ userId }` | `{ ok }` |
| DELETE | `/api/blocks/:userId` | — | `{ ok }` |

### Socket.IO events

Client connects with `auth: { token: <JWT> }`. Rooms used:

- `convo:<conversationId>` — joined per conversation page
- `user:<userId>` — joined automatically on connect, used for cross-page bumps

| Event | Direction | Payload |
| - | - | - |
| `conversation:join` | C → S (with ack) | `{ conversationId }` |
| `conversation:leave` | C → S | `{ conversationId }` |
| `typing` | C ↔ S | `{ conversationId, userId, isTyping }` |
| `presence:check` | C → S (with ack) | `{ userIds[] }` → `{ ok, online: { userId: bool } }` |
| `message:new` | S → C | `{ message }` |
| `message:read` | S → C | `{ conversationId, readerId, at }` |
| `user:online` | S → C | `{ userId, online }` |
| `conversation:bump` | S → C | `{ conversationId, lastMessage }` |

---

## 6. Features

- Google Sign-In; first sign-in creates the user, returning users get a session.
- `/search` page with debounced search by name or email; results exclude self, users I've blocked, and users who blocked me.
- `/chats` — most-recent-first list with last message + unread count.
- `/chat/:id` — paginated history (newest at bottom; load older via `?before=&limit=`), text + image (≤10 MB jpg/png/webp) + video (≤50 MB mp4/webm) via direct Cloudinary upload with progress and cancel; sent / delivered / read ticks; typing indicator; live new-message delivery.
- Block/unblock from the conversation header **or** `/settings/blocked`. When A blocks B:
  - B no longer appears in A's search; A no longer appears in B's search.
  - The conversation is hidden from B's `/chats`.
  - B's POST to that conversation returns 403.
  - A unblocks anytime from `/settings/blocked`.
- `/me` — Google avatar, name, email; edit `displayName` (≤40) and `bio` (≤200).

## 7. Out of scope (intentionally)

Group chats, voice/video calls, end-to-end encryption, message edit/delete, push notifications, email/password auth.
