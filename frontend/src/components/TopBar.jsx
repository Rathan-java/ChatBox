import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageCircle, Search, User as UserIcon, ShieldOff } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import Avatar from './Avatar.jsx';

export default function TopBar({ title, back, right }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const location = useLocation();
  const onChats = location.pathname === '/chats';

  return (
    <header className="topbar glass">
      <div className="topbar-left">
        {back ? (
          <button
            className="icon-btn"
            onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))}
            aria-label="Back"
          >
            <ArrowLeft size={20} />
          </button>
        ) : null}
        <h1 className="title-gradient">{title || 'ChatRoom'}</h1>
      </div>
      <div className="topbar-right">
        {right}
        {!onChats && user ? (
          <Link to="/chats" className="icon-btn" title="Chats">
            <MessageCircle size={20} />
          </Link>
        ) : null}
        {user ? (
          <>
            <Link to="/search" className="icon-btn" title="Search">
              <Search size={20} />
            </Link>
            <Link to="/settings/blocked" className="icon-btn" title="Blocked">
              <ShieldOff size={20} />
            </Link>
            <Link to="/me" className="icon-btn icon-btn-avatar" title="Profile">
              <Avatar user={user} size={28} />
            </Link>
          </>
        ) : null}
      </div>
    </header>
  );
}
