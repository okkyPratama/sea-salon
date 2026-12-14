import { API_URL } from "../utils/config";
import axios, { AxiosInstance } from "axios";
import {
  ReactNode,
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

interface User {
  user_id:number;
  fullname: string;
  email: string;
  phone_number: string;
  role: "Customer" | "Admin";
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) =>  Promise<{ role: "Customer" | "Admin" }>;
  logout: () => void;
  authAxios: AxiosInstance;
}

export const AuthContext = createContext< AuthContextType| undefined>(undefined);

interface AuthProviderProps {
    children: ReactNode;
}

const USER_KEY = "user";
const TOKEN_KEY = "token";

// Returns the JWT expiry time in milliseconds, or null if the token can't be read.
const getTokenExpiry = (token: string): number | null => {
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const { exp } = JSON.parse(json);
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
};

const isTokenValid = (token: string | null): token is string => {
  if (!token) return false;
  const expiry = getTokenExpiry(token);
  return expiry !== null && expiry > Date.now();
};

const clearStoredSession = () => {
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(TOKEN_KEY);
};

// Restore the logged-in user from localStorage so a page refresh keeps the session.
const loadStoredUser = (): User | null => {
  const token = localStorage.getItem(TOKEN_KEY);
  const storedUser = localStorage.getItem(USER_KEY);
  if (!isTokenValid(token) || !storedUser) {
    clearStoredSession();
    return null;
  }
  try {
    return JSON.parse(storedUser) as User;
  } catch {
    clearStoredSession();
    return null;
  }
};

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(loadStoredUser);

  const login = async (email: string, password: string): Promise<{ role: "Customer" | "Admin" }> => {
    try {
      const response = await axios.post(`${API_URL}/login`, { email, password });
      localStorage.setItem(TOKEN_KEY, response.data.token);
      localStorage.setItem(USER_KEY, JSON.stringify(response.data.user));
      setUser(response.data.user);
      return { role: response.data.user.role };
    } catch (error) {
      console.error('Login failed:', error);
      throw error;
    }
  };

  const logout = useCallback(() => {
    setUser(null);
    clearStoredSession();
  }, []);

  // Log out automatically when the token expires.
  useEffect(() => {
    if (!user) return;
    const token = localStorage.getItem(TOKEN_KEY);
    const expiry = token ? getTokenExpiry(token) : null;
    if (expiry === null) {
      logout();
      return;
    }
    const timeout = setTimeout(logout, Math.max(expiry - Date.now(), 0));
    return () => clearTimeout(timeout);
  }, [user, logout]);

  // Created once so components that depend on it don't refetch on every render.
  const authAxios = useMemo(() => {
    const instance = axios.create();

    instance.interceptors.request.use((config) => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    // 401 = missing, invalid or expired token. (403 means the role isn't allowed,
    // which doesn't end the session.)
    instance.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error?.response?.status === 401) {
          logout();
        }
        return Promise.reject(error);
      }
    );

    return instance;
  }, [logout]);

  return (
    <AuthContext.Provider value={{ user, login, logout,authAxios }}>
      {children}
    </AuthContext.Provider>
  );
};
