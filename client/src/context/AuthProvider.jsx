import { useCallback, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { api, setSessionEndHandler, tokenStore } from '../lib/api.js';
import { AuthContext } from './auth.js';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(tokenStore.get);
  const [user, setUser] = useState(null);
  const [notice, setNotice] = useState(null);

  /** Ends the login that used `endedToken` and shows why on the login page. */
  const endSession = useCallback((endedToken, { message }) => {
    // Another tab of this browser may have logged in again. Keep that newer login.
    if (tokenStore.get() === endedToken) {
      tokenStore.clear();
      setNotice(message);
    }
    setUser(null);
    setToken(tokenStore.get());
  }, []);

  useEffect(() => setSessionEndHandler(endSession), [endSession]);

  // Loads the user of a saved login, for example after the page is refreshed.
  useEffect(() => {
    if (!token || user) return undefined;
    const controller = new AbortController();
    api
      .me(controller.signal)
      .then(({ data }) => setUser(data))
      .catch((error) => {
        // A 401 is already handled by endSession.
        if (controller.signal.aborted || error.status === 401) return;
        setNotice(error.message);
        setToken(null);
      });
    return () => controller.abort();
  }, [token, user]);

  // The server sends "session:ended" as soon as this login is replaced.
  useEffect(() => {
    if (!token) return undefined;
    const socket = io({ auth: { token } });
    socket.on('session:ended', (reason) => endSession(token, reason));
    return () => socket.disconnect();
  }, [token, endSession]);

  // Follows logins and logouts made in other tabs of this browser.
  useEffect(() => {
    const onStorage = ({ key }) => {
      if (key !== tokenStore.key) return;
      setUser(null);
      setToken(tokenStore.get());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo(
    () => ({
      user,
      notice,
      loading: Boolean(token) && !user,
      async login(credentials) {
        const { data } = await api.login(credentials);
        tokenStore.set(data.token);
        setNotice(null);
        setUser(data.user);
        setToken(data.token);
        return data.user;
      },
      async logout() {
        const request = api.logout();
        tokenStore.clear();
        setNotice(null);
        setUser(null);
        setToken(null);
        // This browser is logged out either way, so a failed request is not shown.
        await request.catch(() => {});
      },
    }),
    [user, notice, token],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
