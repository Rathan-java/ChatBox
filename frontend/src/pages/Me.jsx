import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import TopBar from '../components/TopBar.jsx';
import Avatar from '../components/Avatar.jsx';

export default function Me() {
  const { user, updateProfile, logout } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName || user.name || '');
      setBio(user.bio || '');
    }
  }, [user]);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      await updateProfile({ displayName, bio });
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (err) {
      setError(err?.response?.data?.error || err.message);
    } finally {
      setSaving(false);
    }
  }

  function doLogout() {
    logout();
    navigate('/', { replace: true });
  }

  if (!user) return null;

  return (
    <main className="page">
      <TopBar title="My profile" back="/chats" />
      <div className="page-body">
        <section className="glass card">
          <div className="profile-head">
            <Avatar user={user} size={84} />
            <div>
              <h2 className="profile-name">{user.name}</h2>
              <p className="muted">{user.email}</p>
            </div>
          </div>
          <form className="form" onSubmit={save}>
            <label>
              <span>Display name</span>
              <input
                type="text"
                value={displayName}
                maxLength={40}
                onChange={(e) => setDisplayName(e.target.value)}
              />
              <span className="muted small">{displayName.length}/40</span>
            </label>
            <label>
              <span>Bio</span>
              <textarea
                rows={3}
                value={bio}
                maxLength={200}
                onChange={(e) => setBio(e.target.value)}
              />
              <span className="muted small">{bio.length}/200</span>
            </label>
            {error ? <div className="error">{error}</div> : null}
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving…' : saved ? 'Saved ✓' : 'Save'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={doLogout}>
                <LogOut size={16} /> Sign out
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
