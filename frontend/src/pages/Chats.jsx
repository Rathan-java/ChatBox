import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../api/client.js';
import { getSocket } from '../api/socket.js';
import TopBar from '../components/TopBar.jsx';
import Avatar from '../components/Avatar.jsx';
import { formatRelative } from '../utils/format.js';

export default function Chats() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/api/conversations');
      setItems(r.data.conversations);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onBump = () => load();
    socket.on('conversation:bump', onBump);
    return () => socket.off('conversation:bump', onBump);
  }, [load]);

  async function deleteChat(c, e) {
    e?.stopPropagation();
    if (busyId) return;
    if (!confirm(`Delete chat with ${c.other.displayName}? It will reappear if either of you sends a new message.`)) return;
    setBusyId(c._id);
    try {
      await api.delete(`/api/conversations/${c._id}`);
      setItems((prev) => prev.filter((x) => x._id !== c._id));
    } catch (err) {
      alert(err?.response?.data?.error || 'Failed to delete chat');
    } finally {
      setBusyId('');
    }
  }

  return (
    <main className="page">
      <TopBar title="Chats" />
      <div className="page-body">
        {loading ? (
          <div className="muted center pad">Loading…</div>
        ) : items.length === 0 ? (
          <div className="empty glass">
            <h3>No conversations yet</h3>
            <p className="muted">Find someone to chat with.</p>
            <Link to="/search" className="btn btn-primary">
              <Plus size={16} /> Find people
            </Link>
          </div>
        ) : (
          <ul className="list">
            {items.map((c) => (
              <li
                key={c._id}
                className="list-item glass"
                onClick={() => navigate(`/chat/${c._id}`)}
                role="button"
                tabIndex={0}
              >
                <Avatar user={c.other} size={48} />
                <div className="list-item-body">
                  <div className="list-item-row">
                    <strong className="ellipsis">{c.other.displayName}</strong>
                    <span className="muted small">
                      {c.lastMessage?.at ? formatRelative(c.lastMessage.at) : ''}
                    </span>
                  </div>
                  <div className="list-item-row">
                    <span className="muted ellipsis">
                      {c.lastMessage?.text || 'Say hello 👋'}
                    </span>
                    {c.unread > 0 ? <span className="badge">{c.unread}</span> : null}
                  </div>
                </div>
                <button
                  className="icon-btn"
                  onClick={(e) => deleteChat(c, e)}
                  disabled={busyId === c._id}
                  aria-label="Delete chat"
                  title="Delete chat"
                  style={{ marginLeft: 8 }}
                >
                  <Trash2 size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Link to="/search" className="fab" aria-label="New chat">
        <Plus size={24} />
      </Link>
    </main>
  );
}
