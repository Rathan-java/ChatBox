import { useState } from 'react';
import { Check, CheckCheck, Trash2 } from 'lucide-react';
import { formatTime } from '../utils/format.js';

export default function MessageBubble({ msg, mine, showStatus, onDelete }) {
  const [hover, setHover] = useState(false);
  const deleted = Boolean(msg.deletedAt);
  const canDelete = mine && !deleted && typeof onDelete === 'function';

  return (
    <div
      className={`bubble-row ${mine ? 'mine' : 'theirs'}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className={`bubble ${mine ? 'bubble-mine' : 'bubble-theirs'}`} style={{ position: 'relative' }}>
        {deleted ? (
          <div className="bubble-text" style={{ opacity: 0.7, fontStyle: 'italic' }}>
            This message was deleted
          </div>
        ) : msg.type === 'text' ? (
          <div className="bubble-text">{msg.text}</div>
        ) : msg.type === 'image' ? (
          <a href={msg.mediaUrl} target="_blank" rel="noreferrer" className="bubble-media-link">
            <img src={msg.mediaUrl} alt="" className="bubble-image" />
          </a>
        ) : msg.type === 'video' ? (
          <video src={msg.mediaUrl} controls preload="metadata" className="bubble-video" />
        ) : null}
        <div className="bubble-meta">
          <span className="bubble-time">{formatTime(msg.createdAt)}</span>
          {!deleted && mine && showStatus ? (
            msg.readAt ? (
              <CheckCheck size={14} className="status status-read" />
            ) : (
              <CheckCheck size={14} className="status status-delivered" />
            )
          ) : !deleted && mine ? (
            <Check size={14} className="status status-sent" />
          ) : null}
        </div>
        {canDelete && hover ? (
          <button
            className="icon-btn"
            onClick={() => onDelete(msg)}
            aria-label="Delete message"
            title="Delete message"
            style={{
              position: 'absolute',
              top: -10,
              right: -10,
              background: '#fff',
              borderRadius: '50%',
              width: 26,
              height: 26,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 6px rgba(0,0,0,0.18)',
              color: '#dc2626',
            }}
          >
            <Trash2 size={14} />
          </button>
        ) : null}
      </div>
    </div>
  );
}
