import { Check, CheckCheck } from 'lucide-react';
import { formatTime } from '../utils/format.js';

export default function MessageBubble({ msg, mine, showStatus }) {
  return (
    <div className={`bubble-row ${mine ? 'mine' : 'theirs'}`}>
      <div className={`bubble ${mine ? 'bubble-mine' : 'bubble-theirs'}`}>
        {msg.type === 'text' ? (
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
          {mine && showStatus ? (
            msg.readAt ? (
              <CheckCheck size={14} className="status status-read" />
            ) : (
              <CheckCheck size={14} className="status status-delivered" />
            )
          ) : mine ? (
            <Check size={14} className="status status-sent" />
          ) : null}
        </div>
      </div>
    </div>
  );
}
