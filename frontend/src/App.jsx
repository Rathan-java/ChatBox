import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './auth/AuthContext.jsx';
import RequireAuth from './auth/RequireAuth.jsx';
import Landing from './pages/Landing.jsx';
import Chats from './pages/Chats.jsx';
import Search from './pages/Search.jsx';
import Chat from './pages/Chat.jsx';
import Me from './pages/Me.jsx';
import Blocked from './pages/Blocked.jsx';

export default function App() {
  const { loading } = useAuth();
  if (loading) {
    return (
      <div className="app-shell">
        <div className="loading-card">Loading…</div>
      </div>
    );
  }
  return (
    <div className="app-shell">
      <div className="bg-blobs" aria-hidden="true">
        <span className="blob blob-1" />
        <span className="blob blob-2" />
        <span className="blob blob-3" />
      </div>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route
          path="/chats"
          element={
            <RequireAuth>
              <Chats />
            </RequireAuth>
          }
        />
        <Route
          path="/search"
          element={
            <RequireAuth>
              <Search />
            </RequireAuth>
          }
        />
        <Route
          path="/chat/:id"
          element={
            <RequireAuth>
              <Chat />
            </RequireAuth>
          }
        />
        <Route
          path="/me"
          element={
            <RequireAuth>
              <Me />
            </RequireAuth>
          }
        />
        <Route
          path="/settings/blocked"
          element={
            <RequireAuth>
              <Blocked />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
