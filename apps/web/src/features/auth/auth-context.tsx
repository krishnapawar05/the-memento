import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { apiRequest, type AuthUser, type SessionResponse } from "./api";

type AuthContextValue = {
  loading: boolean;
  user: AuthUser | null;
  portal: string | null;
  csrfToken: string | null;
  refresh: () => Promise<void>;
  setSession: (data: Extract<SessionResponse, { authenticated: true }>) => void;
  logout: () => Promise<void>;
  updateUser: (user: Partial<AuthUser>) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [portal, setPortal] = useState<string | null>(null);
  const [csrfToken, setCsrfToken] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await apiRequest<SessionResponse>("/auth/session");
      if (data.authenticated) {
        setUser(data.user);
        setPortal(data.portal);
        setCsrfToken(data.csrfToken);
      } else {
        setUser(null);
        setPortal(null);
        setCsrfToken(null);
      }
    } catch {
      setUser(null);
      setPortal(null);
      setCsrfToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setSession = useCallback((data: Extract<SessionResponse, { authenticated: true }>) => {
    setUser(data.user);
    setPortal(data.portal);
    setCsrfToken(data.csrfToken);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST", csrfToken });
    } finally {
      setUser(null);
      setPortal(null);
      setCsrfToken(null);
    }
  }, [csrfToken]);

  const updateUser = useCallback((patch: Partial<AuthUser>) => {
    setUser((current) => (current ? { ...current, ...patch } : current));
  }, []);

  return (
    <AuthContext.Provider value={{ loading, user, portal, csrfToken, refresh, setSession, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
