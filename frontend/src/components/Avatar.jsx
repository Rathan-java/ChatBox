import { initials } from '../utils/format.js';

export default function Avatar({ user, size = 40 }) {
  const name = user?.displayName || user?.name || user?.email || '?';
  const url = user?.avatarUrl;
  const style = { width: size, height: size, fontSize: Math.round(size * 0.4) };
  if (url) {
    return (
      <img
        src={url}
        alt={name}
        className="avatar"
        style={style}
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <div className="avatar avatar-fallback" style={style}>
      {initials(name)}
    </div>
  );
}
