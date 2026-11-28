import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { api } from '../services/api';
import type { AuthUser } from '../types/aia';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isCoordinator: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const saved = localStorage.getItem('aia_user');
    return saved ? (JSON.parse(saved) as AuthUser) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('aia_token');
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get('/auth/me')
      .then(({ data }) => {
        const normalized: AuthUser = {
          id: data.id || data.userId,
          name: data.name || user?.name || data.email,
          email: data.email,
          role: data.role,
        };
        setUser(normalized);
        localStorage.setItem('aia_user', JSON.stringify(normalized));
      })
      .catch(() => {
        localStorage.removeItem('aia_token');
        localStorage.removeItem('aia_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('aia_token', data.accessToken);
    localStorage.setItem('aia_user', JSON.stringify(data.user));
    setUser(data.user);
  }

  function logout() {
    localStorage.removeItem('aia_token');
    localStorage.removeItem('aia_user');
    setUser(null);
  }

  const isCoordinator =
    user?.role === 'ADMIN' || user?.role === 'COORDENADOR';

  return (
    <AuthContext.Provider
      value={{ user, loading, isCoordinator, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  }
  return ctx;
}