"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ApiResponse } from "@/types";
import type { PublicUser } from "@/types/auth";

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  setUser: (user: PublicUser | null) => void;
  refreshAuth: () => Promise<PublicUser | null>;
  logout: (options?: { redirectTo?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async (): Promise<PublicUser | null> => {
    try {
      const res = await fetch("/api/auth/me", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      if (!res.ok) {
        setUser(null);
        return null;
      }

      const payload = (await res.json()) as ApiResponse<{
        user: PublicUser | null;
      }>;

      const resolvedUser = payload.success ? payload.data.user : null;
      setUser(resolvedUser);
      return resolvedUser;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(
    async (options?: { redirectTo?: string }) => {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
        });
      } catch {
        // Proceed with local state cleanup even if network fails
      } finally {
        setUser(null);
        if (typeof window !== "undefined") {
          if (options?.redirectTo) {
            window.location.assign(options.redirectTo);
          } else {
            window.location.reload();
          }
        }
      }
    },
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      setUser,
      refreshAuth,
      logout,
    }),
    [user, loading, refreshAuth, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
