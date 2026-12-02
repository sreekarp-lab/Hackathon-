import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/planner/auth-context";
export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Reset Password — Velmore" },
    { name: "description", content: "Choose a new password for your Velmore personal account." },
    { property: "og:title", content: "Reset Password — Velmore" },
    { property: "og:description", content: "Securely reset your Velmore account password." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: ResetPassword,
});
function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const { recovery, user } = useAccount();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setMessage("");
    if (password !== confirm) { setMessage("The passwords do not match."); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setSuccess(true); setPassword(""); setConfirm("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Please try again."); }
    finally { setBusy(false); }
  }
  return <main className="welcome-page"><section className="welcome-card"><h1>Reset your password.</h1>
    {success ? <p role="status">Your password has been updated.</p> : recovery && user ? <form className="welcome-form" onSubmit={submit}>
      <label htmlFor="new-password">New password<Input id="new-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      <label htmlFor="confirm-password">Confirm password<Input id="confirm-password" type="password" autoComplete="new-password" required minLength={8} value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>
      <Button disabled={busy} type="submit">{busy ? "Saving…" : "Update password"}</Button>
    </form> : <p>Open the password reset link from your email to continue.</p>}
    {message && <p role="alert" className="text-destructive">{message}</p>}
    <Button variant="link" asChild><Link to="/auth">Back to Velmore</Link></Button>
  </section></main>;
}