import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { dataService } from '../lib/service';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    dataService
      .getSessionProfile()
      .then((p) => {
        if (!cancelled) setProfile(p);
      })
      .catch(() => {
        if (!cancelled) setProfile(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const p = await dataService.login(email, password);
    setProfile(p);
    return p;
  }, []);

  const register = useCallback(async (input) => {
    const result = await dataService.register(input);
    if (result.profile) setProfile(result.profile);
    return result;
  }, []);

  const logout = useCallback(async () => {
    await dataService.logout();
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    setProfile(await dataService.getSessionProfile());
  }, []);

  const value = useMemo(
    () => ({
      profile,
      loading,
      mode: dataService.mode,
      login,
      register,
      logout,
      refreshProfile,
      setProfile,
    }),
    [profile, loading, login, register, logout, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
