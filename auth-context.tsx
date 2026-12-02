import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { demoSessionKey, profileCacheKey, readProfile, serializeProfile, studentProfile, type PersonalProfile } from "@/lib/profile";
import { WelcomeOverlay } from "./elephant-mascot";
import { waitForWelcome } from "@/lib/welcome-timing";

interface AccountState {
  ready: boolean;
  user: User | null;
  demo: PersonalProfile | null;
  recovery: boolean;
  showWelcome: (name: string, firstTime: boolean) => Promise<void>;
  startDemo: () => Promise<void>;
  signOut: () => Promise<void>;
}
const AccountContext = createContext<AccountState | null>(null);
export function AccountProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [demo, setDemo] = useState<PersonalProfile | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [welcome, setWelcome] = useState<{ name: string; firstTime: boolean } | null>(null);
  const router = useRouter();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useEffect(() => {
    let alive = true;
    let revision = 0;
    setRecovery(new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery");
    try { setDemo(readProfile(localStorage.getItem(demoSessionKey))); } catch { /* Storage can be disabled. */ }
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (!["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED", "PASSWORD_RECOVERY"].includes(event)) return;
      revision++;
      setUser(session?.user ?? null);
      setReady(true);
      if (event === "SIGNED_OUT") {
        queryClient.clear();
        try { localStorage.removeItem(profileCacheKey); } catch { /* Best effort. */ }
      } else {
        setDemo(null);
        try { localStorage.removeItem(demoSessionKey); } catch { /* Best effort. */ }
        void queryClient.invalidateQueries();
      }
      void router.invalidate();
    });
    const initialRevision = revision;
    void supabase.auth.getUser().then(({ data }) => {
      if (alive && revision === initialRevision) { setUser(data.user); setReady(true); }
    }).catch(() => { if (alive) setReady(true); });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [router, queryClient]);
  async function showWelcome(name: string, firstTime: boolean) {
    setWelcome({ name, firstTime });
    await waitForWelcome();
    setWelcome(null);
  }
  async function startDemo() {
    try { localStorage.setItem(demoSessionKey, serializeProfile(studentProfile)); } catch { /* Still usable without storage. */ }
    setDemo(studentProfile);
    await showWelcome(studentProfile.name, false);
    await navigate({ to: "/demo" });
  }
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error("Could not sign out. Please try again.");
    setUser(null);
    setDemo(null);
    try { localStorage.removeItem(demoSessionKey); localStorage.removeItem(profileCacheKey); } catch { /* Best effort. */ }
    await navigate({ to: "/auth", replace: true });
  }
  return <AccountContext.Provider value={{ ready, user, demo, recovery, showWelcome, startDemo, signOut }}>{children}{welcome && <WelcomeOverlay name={welcome.name} firstTime={welcome.firstTime} />}</AccountContext.Provider>;
}
export function useAccount() {
  const account = useContext(AccountContext);
  if (!account) throw new Error("Account provider is missing.");
  return account;
}