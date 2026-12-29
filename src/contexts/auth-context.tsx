import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  authError: string | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        setSession(nextSession);
        setAuthError(null);
        setLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) {
        console.error("Unable to restore auth session:", error.message);
        setSession(null);
        setAuthError("Your session could not be restored. Please sign in again.");
      } else {
        setSession(data.session);
        setAuthError(null);
      }
      setLoading(false);
    }).catch((error: unknown) => {
      if (!mounted) return;
      console.error("Auth session restoration failed:", error instanceof Error ? error.message : "Unknown error");
      setSession(null);
      setAuthError("Your session could not be restored. Please sign in again.");
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function signOut() {
    // Clear tenant-scoped UI state immediately; a full navigation below also
    // disposes any mounted page-local state on shared devices.
    setSession(null);
    setLoading(false);
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    window.location.replace("/login");
  }

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, loading, authError, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
