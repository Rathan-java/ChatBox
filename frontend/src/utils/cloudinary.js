import axios from 'axios';
import { api } from '../api/client.js';

export const LIMITS = {
  image: { maxBytes: 10 * 1024 * 1024, types: ['image/jpeg', 'image/png', 'image/webp'] },
  video: { maxBytes: 50 * 1024 * 1024, types: ['video/mp4', 'video/webm'] },
};

export function classifyFile(file) {
  if (!file) return null;
  if (LIMITS.image.types.includes(file.type)) return 'image';
  if (LIMITS.video.types.includes(file.type)) return 'video';
  return null;
}

export function validateFile(file) {
  const kind = classifyFile(file);
  if (!kind) return { ok: false, reason: 'Only JPG/PNG/WebP images and MP4/WebM videos are allowed' };
  const limit = LIMITS[kind].maxBytes;
  if (file.size > limit) {
    return {
      ok: false,
      reason: `File too large (max ${kind === 'image' ? '10' : '50'} MB)`,
    };
  }
  return { ok: true, kind };
}

export async function uploadToCloudinary(file, kind, { onProgress, signal } = {}) {
  const sigRes = await api.post('/api/uploads/sign', { resourceType: kind });
  const { cloudName, apiKey, timestamp, folder, signature } = sigRes.data;
  const url = `https://api.cloudinary.com/v1_1/${cloudName}/${kind}/upload`;

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', apiKey);
  form.append('timestamp', timestamp);
  form.append('folder', folder);
  form.append('signature', signature);

  const res = await axios.post(url, form, {
    onUploadProgress: (e) => {
      if (e.total && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    },
    signal,
  });
  return {
    secureUrl: res.data.secure_url,
    width: res.data.width || null,
    height: res.data.height || null,
    durationMs: res.data.duration ? Math.round(res.data.duration * 1000) : null,
  };
}
