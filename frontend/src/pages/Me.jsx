import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Camera } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import TopBar from '../components/TopBar.jsx';
import Avatar from '../components/Avatar.jsx';
import { uploadToCloudinary, validateFile } from '../utils/cloudinary.js';

export default function Me() {
  const { user, updateProfile, logout } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);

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

  function pickPhoto() {
    fileInputRef.current?.click();
  }

  async function onPhotoChosen(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const v = validateFile(file);
    if (!v.ok || v.kind !== 'image') {
      setError(v.reason || 'Please choose a JPG, PNG, or WebP image');
      return;
    }
    setError('');
    setUploading(true);
    setUploadPct(0);
    try {
      const { secureUrl } = await uploadToCloudinary(file, 'image', {
        onProgress: (pct) => setUploadPct(pct),
      });
      await updateProfile({ avatarUrl: secureUrl });
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Upload failed');
    } finally {
      setUploading(false);
      setUploadPct(0);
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
            <div style={{ position: 'relative' }}>
              <Avatar user={user} size={84} />
              <button
                type="button"
                className="icon-btn"
                onClick={pickPhoto}
                disabled={uploading}
                aria-label="Change photo"
                title="Change photo"
                style={{
                  position: 'absolute',
                  right: -4,
                  bottom: -4,
                  background: '#fff',
                  borderRadius: '50%',
                  width: 32,
                  height: 32,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                }}
              >
                <Camera size={16} />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: 'none' }}
                onChange={onPhotoChosen}
              />
            </div>
            <div>
              <h2 className="profile-name">{user.name}</h2>
              <p className="muted">{user.email}</p>
              {uploading ? (
                <p className="muted small">Uploading… {uploadPct}%</p>
              ) : null}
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
              <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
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
