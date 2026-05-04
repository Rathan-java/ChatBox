import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Landing() {
  const { user, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate('/chats', { replace: true });
  }, [user, navigate]);

  async function onSuccess(cred) {
    try {
      await loginWithGoogle(cred.credential);
      navigate('/chats', { replace: true });
    } catch (err) {
      alert('Sign-in failed: ' + (err?.response?.data?.error || err.message));
    }
  }

  return (
    <main className="page page-center">
      <div className="hero glass">
        <h1 className="title-gradient hero-title">ChatRoom</h1>
        <p className="hero-tagline">
          Calm, private 1-to-1 chat. Sign in with Google to start a conversation.
        </p>
        <div className="hero-cta">
          <GoogleLogin
            onSuccess={onSuccess}
            onError={() => alert('Google sign-in failed')}
            useOneTap={false}
            theme="outline"
            size="large"
            shape="pill"
          />
        </div>
        <p className="hero-foot">
          Pastel chats. Real-time delivery. Photos and short videos via Cloudinary.
        </p>
      </div>
    </main>
  );
}
