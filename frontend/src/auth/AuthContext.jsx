import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../api/client.js';
import { disconnectSocket, getSocket } from '../api/socket.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/api/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => {
        localStorage.removeItem('token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (user) getSocket();
  }, [user]);

  const loginWithGoogle = useCallback(async (idToken) => {
    const r = await api.post('/api/auth/google', { idToken });
    localStorage.setItem('token', r.data.token);
    setUser(r.data.user);
    getSocket();
    return r.data.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setUser(null);
    disconnectSocket();
  }, []);

  const refreshUser = useCallback(async () => {
    const r = await api.get('/api/auth/me');
    setUser(r.data.user);
    return r.data.user;
  }, []);

  const updateProfile = useCallback(async (patch) => {
    const r = await api.patch('/api/auth/me', patch);
    setUser(r.data.user);
    return r.data.user;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, loginWithGoogle, logout, refreshUser, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
