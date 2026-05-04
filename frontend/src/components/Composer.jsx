import { useRef, useState } from 'react';
import { Send, Paperclip, X } from 'lucide-react';
import { uploadToCloudinary, validateFile } from '../utils/cloudinary.js';

export default function Composer({ onSendText, onSendMedia, onTyping, disabled, disabledReason }) {
  const [text, setText] = useState('');
  const [progress, setProgress] = useState(null); // { kind, percent, name }
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);
  const cancelRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  function handleType(v) {
    setText(v);
    if (onTyping) {
      onTyping(true);
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => onTyping(false), 1500);
    }
  }

  async function send() {
    const t = text.trim();
    if (!t || disabled) return;
    setText('');
    if (onTyping) onTyping(false);
    try {
      await onSendText(t);
    } catch (err) {
      setText(t);
      setError(err?.response?.data?.error || err.message || 'Failed to send');
    }
  }

  async function pickFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    const v = validateFile(file);
    if (!v.ok) {
      setError(v.reason);
      return;
    }
    const ctrl = new AbortController();
    cancelRef.current = ctrl;
    setProgress({ kind: v.kind, percent: 0, name: file.name });
    try {
      const result = await uploadToCloudinary(file, v.kind, {
        signal: ctrl.signal,
        onProgress: (p) => setProgress((s) => (s ? { ...s, percent: p } : s)),
      });
      await onSendMedia({
        type: v.kind,
        mediaUrl: result.secureUrl,
        mediaWidth: result.width,
        mediaHeight: result.height,
        durationMs: result.durationMs,
      });
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.name === 'AbortError') {
        setError('Upload cancelled');
      } else {
        setError(err?.response?.data?.error || err.message || 'Upload failed');
      }
    } finally {
      setProgress(null);
      cancelRef.current = null;
    }
  }

  function cancelUpload() {
    if (cancelRef.current) cancelRef.current.abort();
  }

  if (disabled) {
    return (
      <div className="composer composer-disabled glass">
        <span className="muted">{disabledReason || 'You can no longer message this user.'}</span>
      </div>
    );
  }

  return (
    <div className="composer glass">
      {error ? (
        <div className="composer-error">
          {error}
          <button className="icon-btn" onClick={() => setError('')} aria-label="dismiss">
            <X size={14} />
          </button>
        </div>
      ) : null}
      {progress ? (
        <div className="upload-row">
          <span className="ellipsis">
            Uploading {progress.kind} — {progress.name} ({progress.percent}%)
          </span>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progress.percent}%` }} />
          </div>
          <button className="btn btn-ghost" onClick={cancelUpload}>
            Cancel
          </button>
        </div>
      ) : null}
      <div className="composer-row">
        <button
          className="icon-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={Boolean(progress)}
          aria-label="Attach"
        >
          <Paperclip size={20} />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
          hidden
          onChange={pickFile}
        />
        <textarea
          rows={1}
          placeholder="Type a message"
          value={text}
          onChange={(e) => handleType(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <button
          className="icon-btn icon-btn-primary"
          onClick={send}
          disabled={!text.trim()}
          aria-label="Send"
        >
          <Send size={20} />
        </button>
      </div>
    </div>
  );
}
