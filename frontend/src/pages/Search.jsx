import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search as SearchIcon } from 'lucide-react';
import { api } from '../api/client.js';
import TopBar from '../components/TopBar.jsx';
import Avatar from '../components/Avatar.jsx';

export default function Search() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const navigate = useNavigate();
  const reqIdRef = useRef(0);

  useEffect(() => {
    const term = q.trim();
    if (!term) {
      setResults([]);
      setSearched(false);
      return;
    }
    const reqId = ++reqIdRef.current;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await api.get('/api/users/search', { params: { q: term } });
        if (reqId === reqIdRef.current) {
          setResults(r.data.users);
          setSearched(true);
        }
      } finally {
        if (reqId === reqIdRef.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  async function open(u) {
    const r = await api.post('/api/conversations', { otherUserId: u._id });
    navigate(`/chat/${r.data.conversation._id}`);
  }

  return (
    <main className="page">
      <TopBar title="Find people" back="/chats" />
      <div className="page-body">
        <div className="search-bar glass">
          <SearchIcon size={18} className="muted" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or email"
          />
        </div>
        {loading ? (
          <div className="muted center pad">Searching…</div>
        ) : results.length > 0 ? (
          <ul className="list">
            {results.map((u) => (
              <li
                key={u._id}
                className="list-item glass"
                role="button"
                tabIndex={0}
                onClick={() => open(u)}
              >
                <Avatar user={u} size={44} />
                <div className="list-item-body">
                  <strong className="ellipsis">{u.displayName}</strong>
                  <span className="muted small ellipsis">{u.email}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : searched ? (
          <div className="muted center pad">No users found.</div>
        ) : (
          <div className="muted center pad">Type a name or email to begin.</div>
        )}
      </div>
    </main>
  );
}
