import { createContext, useContext, useEffect, useState } from 'react';
import { UNAUTHORIZED_EVENT, useApi } from '../hooks/useApi';
import { clearAccessToken, getAccessToken, setAccessToken } from '../utils/authToken';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(() => Boolean(getAccessToken()));

  const meApi = useApi({ url: '/auth/me' });
  const loginApi = useApi({ method: 'POST', url: '/auth/login', auth: false });
  const registerApi = useApi({ method: 'POST', url: '/auth/register', auth: false });
  const logoutApi = useApi({ method: 'POST', url: '/auth/logout' });

  // Restore the session from a stored token.
  useEffect(() => {
    if (!getAccessToken()) return;
    meApi.makeCall().then((res) => {
      if (res) setUser(res.data);
      setInitializing(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Any 401 on an authenticated call signs the user out (ProtectedRoute then redirects to /login).
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const login = async (values) => {
    const res = await loginApi.makeCall(values);
    if (!res) return false;
    setAccessToken(res.data.access_token);
    setUser(res.data.user);
    return true;
  };

  const register = async ({ full_name, email, password }) => {
    const res = await registerApi.makeCall({ full_name, email, password });
    if (!res) return false;
    return login({ email, password });
  };

  const logout = async () => {
    await logoutApi.makeCall(); // revokes the token server-side; sign out locally either way
    clearAccessToken();
    setUser(null);
  };

  const value = {
    user, initializing, login, register, logout,
    loginError: loginApi.error, loginLoading: loginApi.isLoading,
    registerError: registerApi.error, registerLoading: registerApi.isLoading,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
