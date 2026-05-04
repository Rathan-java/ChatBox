import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client.js';
import TopBar from '../components/TopBar.jsx';
import Avatar from '../components/Avatar.jsx';

export default function Blocked() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/api/blocks');
      setUsers(r.data.users);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function unblock(id) {
    await api.delete(`/api/blocks/${id}`);
    setUsers((u) => u.filter((x) => String(x._id) !== String(id)));
  }

  return (
    <main className="page">
      <TopBar title="Blocked users" back="/chats" />
      <div className="page-body">
        {loading ? (
          <div className="muted center pad">Loading…</div>
        ) : users.length === 0 ? (
          <div className="empty glass">
            <h3>No blocked users</h3>
            <p className="muted">When you block someone they'll appear here.</p>
          </div>
        ) : (
          <ul className="list">
            {users.map((u) => (
              <li key={u._id} className="list-item glass">
                <Avatar user={u} size={44} />
                <div className="list-item-body">
                  <strong className="ellipsis">{u.displayName}</strong>
                  <span className="muted small ellipsis">{u.email}</span>
                </div>
                <button className="btn btn-ghost" onClick={() => unblock(u._id)}>
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
