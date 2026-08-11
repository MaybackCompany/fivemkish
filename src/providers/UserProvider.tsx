"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type {
  Cadence,
  EntitlementTier,
  ModuleAccess,
} from "@/lib/access-control";

interface UserData {
  user: {
    id: string;
    name?: string | null;
    username?: string | null;
    email?: string | null;
    image?: string | null;
    avatarUrl?: string | null;
  };
  role: string;
  permissionLevel: number;
  isAdmin: boolean;
  isLifetime: boolean;
  selectedPath: string | null;
  // Canonical entitlement contract — /api/me returns these at the root and
  // setUser(data) stores them verbatim.
  planLabel?: string | null;
  tier?: EntitlementTier | null;
  cadence?: Cadence | null;
  isMember?: boolean;
  is1to1?: boolean;
  modules?: ModuleAccess;
}

interface UserContextValue {
  user: UserData | null;
  loading: boolean;
}

const UserContext = createContext<UserContextValue>({ user: null, loading: true });

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!document.cookie.includes("qu_auth=1")) {
      setUser(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let retryCount = 0;
    const maxRetries = 2;

    async function fetchUser() {
      try {
        const res = await fetch("/api/me");
        if (res.status === 401) {
          if (!cancelled) setUser(null);
          return;
        }
        if (!res.ok) {
          throw new Error(`API returned ${res.status}`);
        }
        const data = await res.json();
        if (!cancelled && data?.user) {
          setUser(data);
        }
      } catch {
        // Retry on failure (network issues, cold start timeouts)
        if (!cancelled && retryCount < maxRetries) {
          retryCount++;
          await new Promise((r) => setTimeout(r, 1000 * retryCount));
          return fetchUser();
        }
        if (!cancelled) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchUser();

    return () => { cancelled = true; };
  }, []);

  return (
    <UserContext value={{ user, loading }}>
      {children}
    </UserContext>
  );
}

export function useUser() {
  return useContext(UserContext);
}

