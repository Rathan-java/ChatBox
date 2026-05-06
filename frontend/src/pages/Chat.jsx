import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ShieldOff, ShieldCheck } from 'lucide-react';
import { api } from '../api/client.js';
import { getSocket } from '../api/socket.js';
import { useAuth } from '../auth/AuthContext.jsx';
import TopBar from '../components/TopBar.jsx';
import Avatar from '../components/Avatar.jsx';
import MessageBubble from '../components/MessageBubble.jsx';
import Composer from '../components/Composer.jsx';

export default function Chat() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [convo, setConvo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [peerOnline, setPeerOnline] = useState(false);
  const [error, setError] = useState('');

  const scrollerRef = useRef(null);
  const stickToBottomRef = useRef(true);

  const loadConvo = useCallback(async () => {
    try {
      const r = await api.get(`/api/conversations/${id}`);
      setConvo(r.data.conversation);
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to load conversation');
    }
  }, [id]);

  const loadInitialMessages = useCallback(async () => {
    const r = await api.get(`/api/conversations/${id}/messages`, { params: { limit: 30 } });
    setMessages(r.data.messages);
    setHasMore(r.data.hasMore);
    requestAnimationFrame(() => {
      const el = scrollerRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, [id]);

  const loadOlder = useCallback(async () => {
    if (!hasMore || loadingOlder || messages.length === 0) return;
    setLoadingOlder(true);
    const oldest = messages[0];
    const el = scrollerRef.current;
    const prevHeight = el ? el.scrollHeight : 0;
    try {
      const r = await api.get(`/api/conversations/${id}/messages`, {
        params: { before: oldest._id, limit: 30 },
      });
      setMessages((prev) => [...r.data.messages, ...prev]);
      setHasMore(r.data.hasMore);
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - prevHeight;
      });
    } finally {
      setLoadingOlder(false);
    }
  }, [hasMore, loadingOlder, messages, id]);

  useEffect(() => {
    loadConvo();
    loadInitialMessages();
  }, [loadConvo, loadInitialMessages]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    socket.emit('conversation:join', { conversationId: id });

    const onNew = ({ message }) => {
      if (String(message.conversationId) !== String(id)) return;
      setMessages((prev) => {
        if (prev.some((m) => String(m._id) === String(message._id))) return prev;
        return [...prev, message];
      });
      const fromMe = String(message.senderId) === String(user._id);
      if (!fromMe) {
        api.post(`/api/conversations/${id}/read`).catch(() => {});
      }
      if (stickToBottomRef.current || fromMe) {
        requestAnimationFrame(() => {
          const el = scrollerRef.current;
          if (el) el.scrollTop = el.scrollHeight;
        });
      }
    };
    const onRead = ({ conversationId, readerId, at }) => {
      if (String(conversationId) !== String(id)) return;
      if (String(readerId) === String(user._id)) return;
      setMessages((prev) =>
        prev.map((m) =>
          String(m.senderId) === String(user._id) && !m.readAt ? { ...m, readAt: at } : m
        )
      );
    };
    const onTyping = ({ conversationId, userId, isTyping }) => {
      if (String(conversationId) !== String(id)) return;
      if (String(userId) === String(user._id)) return;
      setPeerTyping(Boolean(isTyping));
    };
    const onPresence = ({ userId, online }) => {
      if (convo?.other?._id && String(userId) === String(convo.other._id)) {
        setPeerOnline(Boolean(online));
      }
    };
    const onDeleted = ({ conversationId, messageId, at }) => {
      if (String(conversationId) !== String(id)) return;
      setMessages((prev) =>
        prev.map((m) =>
          String(m._id) === String(messageId)
            ? { ...m, deletedAt: at, text: '', mediaUrl: '' }
            : m
        )
      );
    };

    socket.on('message:new', onNew);
    socket.on('message:read', onRead);
    socket.on('typing', onTyping);
    socket.on('user:online', onPresence);
    socket.on('message:deleted', onDeleted);

    return () => {
      socket.emit('conversation:leave', { conversationId: id });
      socket.off('message:new', onNew);
      socket.off('message:read', onRead);
      socket.off('typing', onTyping);
      socket.off('user:online', onPresence);
      socket.off('message:deleted', onDeleted);
    };
  }, [id, user, convo?.other?._id]);

  useEffect(() => {
    if (!convo?.other?._id) return;
    const socket = getSocket();
    if (!socket) return;
    const ask = () =>
      socket.emit('presence:check', { userIds: [convo.other._id] }, (resp) => {
        if (resp?.ok) setPeerOnline(Boolean(resp.online[convo.other._id]));
      });
    if (socket.connected) ask();
    socket.on('connect', ask);
    return () => socket.off('connect', ask);
  }, [convo?.other?._id]);

  useEffect(() => {
    api.post(`/api/conversations/${id}/read`).catch(() => {});
  }, [id, messages.length]);

  function onScroll() {
    const el = scrollerRef.current;
    if (!el) return;
    const fromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = fromBottom < 80;
    if (el.scrollTop < 60) loadOlder();
  }

  async function sendText(text) {
    const r = await api.post(`/api/conversations/${id}/messages`, { type: 'text', text });
    setMessages((prev) => {
      if (prev.some((m) => String(m._id) === String(r.data.message._id))) return prev;
      return [...prev, r.data.message];
    });
    requestAnimationFrame(() => {
      const el = scrollerRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  async function sendMedia(payload) {
    const r = await api.post(`/api/conversations/${id}/messages`, payload);
    setMessages((prev) => {
      if (prev.some((m) => String(m._id) === String(r.data.message._id))) return prev;
      return [...prev, r.data.message];
    });
    requestAnimationFrame(() => {
      const el = scrollerRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  function emitTyping(isTyping) {
    const socket = getSocket();
    if (!socket) return;
    socket.emit('typing', { conversationId: id, isTyping });
  }

  async function deleteMessage(msg) {
    if (!confirm('Delete this message? This cannot be undone.')) return;
    try {
      await api.delete(`/api/conversations/${id}/messages/${msg._id}`);
      // Optimistically mark deleted; server will also broadcast via socket.
      setMessages((prev) =>
        prev.map((m) =>
          String(m._id) === String(msg._id)
            ? { ...m, deletedAt: new Date().toISOString(), text: '', mediaUrl: '' }
            : m
        )
      );
    } catch (err) {
      alert(err?.response?.data?.error || 'Failed to delete message');
    }
  }

  async function toggleBlock() {
    if (!convo?.other?._id) return;
    if (convo.iBlocked) {
      await api.delete(`/api/blocks/${convo.other._id}`);
    } else {
      if (!confirm(`Block ${convo.other.displayName}? They won't be able to message you.`)) return;
      await api.post('/api/blocks', { userId: convo.other._id });
    }
    await loadConvo();
  }

  if (error) {
    return (
      <main className="page">
        <TopBar title="Chat" back="/chats" />
        <div className="page-body">
          <div className="empty glass">
            <p>{error}</p>
            <button className="btn btn-primary" onClick={() => navigate('/chats')}>
              Back to chats
            </button>
          </div>
        </div>
      </main>
    );
  }

  const blockedMutual = convo?.isBlocked && !convo?.iBlocked;
  const peerLabel = peerTyping ? 'typing…' : peerOnline ? 'online' : '';

  return (
    <main className="page page-chat">
      <header className="topbar glass topbar-chat">
        <div className="topbar-left">
          <button className="icon-btn" onClick={() => navigate('/chats')} aria-label="Back">
            ←
          </button>
          {convo?.other ? (
            <>
              <Avatar user={convo.other} size={36} />
              <div className="chat-peer">
                <strong className="ellipsis">{convo.other.displayName}</strong>
                <span className="muted small">{peerLabel}</span>
              </div>
            </>
          ) : (
            <span>Chat</span>
          )}
        </div>
        <div className="topbar-right">
          {convo?.other ? (
            <button
              className="icon-btn"
              onClick={toggleBlock}
              title={convo.iBlocked ? 'Unblock' : 'Block'}
            >
              {convo.iBlocked ? <ShieldCheck size={20} /> : <ShieldOff size={20} />}
            </button>
          ) : null}
        </div>
      </header>
      <div className="messages" ref={scrollerRef} onScroll={onScroll}>
        {hasMore ? (
          <div className="muted center small pad">
            {loadingOlder ? 'Loading older messages…' : 'Scroll up for older messages'}
          </div>
        ) : null}
        {messages.map((m) => (
          <MessageBubble
            key={m._id}
            msg={m}
            mine={String(m.senderId) === String(user._id)}
            showStatus
            onDelete={deleteMessage}
          />
        ))}
        {peerTyping ? (
          <div className="bubble-row theirs">
            <div className="bubble bubble-theirs typing-bubble">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          </div>
        ) : null}
      </div>
      <Composer
        onSendText={sendText}
        onSendMedia={sendMedia}
        onTyping={emitTyping}
        disabled={Boolean(convo?.iBlocked || blockedMutual)}
        disabledReason={
          convo?.iBlocked
            ? 'You blocked this user. Unblock to send messages.'
            : blockedMutual
              ? 'You can no longer message this user.'
              : ''
        }
      />
    </main>
  );
}
