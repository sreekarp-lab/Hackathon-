import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, GraduationCap, Leaf, LockKeyhole, Mail, Moon, ShieldCheck, Sun, Sunrise, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { chronotypes, profileSchema, type PersonalProfile } from "@/lib/profile";
import { useAccount } from "./auth-context";
import { ElephantMascot } from "./elephant-mascot";
import { personalProfileQuery } from "@/lib/profile-query";

export function AuthScreen() {
  const { ready, user, demo, startDemo, showWelcome } = useAccount();
  const queryClient = useQueryClient();
  const entering = useRef(false);
  const navigate = useNavigate();
  const [tab, setTab] = useState("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [chronotype, setChronotype] = useState<PersonalProfile["chronotype"]>("Balanced");
  const [lunchTime, setLunchTime] = useState("13:00");
  const [medicationTime, setMedicationTime] = useState("09:00");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [forgot, setForgot] = useState(false);
  useEffect(() => {
    if (!ready || entering.current) return;
    if (user) void navigate({ to: "/dashboard", replace: true });
    else if (demo) void navigate({ to: "/demo", replace: true });
  }, [ready, user, demo, navigate]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    entering.current = true;
    setError(""); setMessage(""); setBusy(true);
    try {
      if (forgot) {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
        if (resetError) throw resetError;
        setMessage("Check your email for a password reset link.");
      } else if (tab === "create") {
        const parsed = profileSchema.safeParse({ id: "new-profile", name, email: email.trim(), chronotype, lunchTime, medicationTime });
        if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check your profile details.");
        const { data, error: signupError } = await supabase.auth.signUp({
          email: parsed.data.email, password,
          options: { emailRedirectTo: window.location.origin, data: { name: parsed.data.name, chronotype, lunch_time: lunchTime, medication_time: medicationTime } },
        });
        if (signupError) throw signupError;
        setPassword("");
        await showWelcome(parsed.data.name, true);
        if (!data.session) setMessage("Your profile is ready. Check your email to confirm your account, then sign in.");
        else await navigate({ to: "/dashboard", replace: true });
      } else {
        const { error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (loginError) throw loginError;
        setPassword("");
        const profile = await queryClient.fetchQuery(personalProfileQuery);
        await showWelcome(profile.name, false);
        await navigate({ to: "/dashboard", replace: true });
      }
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Something went wrong. Please try again."); }
    finally { entering.current = false; setBusy(false); }
  }
  const emailField = <label htmlFor="account-email"><span><Mail size={14} />Email</span><Input id="account-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>;
  const passwordField = <label htmlFor="account-password"><span><LockKeyhole size={14} />Password</span><Input id="account-password" type="password" autoComplete={tab === "create" ? "new-password" : "current-password"} required minLength={tab === "create" ? 8 : 1} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={tab === "create" ? "At least 8 characters" : "Your password"} /></label>;
  return <main className="welcome-page">
    <section className="welcome-card" aria-labelledby="welcome-title">
      <div className="brand welcome-brand"><span className="brand-symbol"><Leaf size={25} /></span>velmore<span className="text-primary">.</span></div>
      <ElephantMascot />
      <h1 id="welcome-title">Welcome to your space.</h1>
      <p className="welcome-subtitle">A calmer day starts with you.</p>
      <Tabs value={tab} onValueChange={(value) => { setTab(value); setError(""); setMessage(""); setForgot(false); setPassword(""); }}>
        <TabsList className="welcome-tabs"><TabsTrigger value="signin">Sign In</TabsTrigger><TabsTrigger value="create">Create Profile</TabsTrigger></TabsList>
        <TabsContent value="signin">
          <form className="welcome-form" onSubmit={submit}>
            {forgot && <h2 className="text-base font-semibold">Reset your password</h2>}
            {emailField}{!forgot && passwordField}
            <Button type="button" variant="link" className="forgot-link" onClick={() => { setForgot(!forgot); setError(""); setMessage(""); }}>{forgot ? "Back to sign in" : "Forgot password?"}</Button>
            <Button type="submit" className="welcome-submit" disabled={busy}>{busy ? "Please wait…" : forgot ? "Send reset link" : "Sign In"}<ArrowRight /></Button>
          </form>
        </TabsContent>
        <TabsContent value="create">
          <form className="welcome-form" onSubmit={submit}>
            <label htmlFor="profile-name"><span><UserRound size={14} />Name</span><Input id="profile-name" autoComplete="name" required maxLength={70} value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" /></label>
            {emailField}{passwordField}
            <fieldset className="chronotype-field"><legend>Energy Chronotype</legend><div className="chronotype-options">
              {chronotypes.map((value) => {
                const Icon = value === "Morning Peak" ? Sunrise : value === "Balanced" ? Sun : Moon;
                return <label key={value} className={chronotype === value ? "selected" : ""}><input type="radio" name="chronotype" value={value} checked={chronotype === value} onChange={() => setChronotype(value)} /><Icon size={18} /><span>{value}</span></label>;
              })}
            </div></fieldset>
            <fieldset className="guardrail-field"><legend><ShieldCheck size={15} />Health Guardrails</legend><div className="form-pair">
              <label htmlFor="lunch-time">Protected Lunch Time<Input id="lunch-time" type="time" required max="23:15" value={lunchTime} onChange={(event) => setLunchTime(event.target.value)} /></label>
              <label htmlFor="medication-time">Medication Time<Input id="medication-time" type="time" required max="23:50" value={medicationTime} onChange={(event) => setMedicationTime(event.target.value)} /></label>
            </div></fieldset>
            <Button type="submit" className="welcome-submit" disabled={busy}>{busy ? "Creating your profile…" : "Create Profile"}<ArrowRight /></Button>
          </form>
        </TabsContent>
      </Tabs>
      {error && <p className="welcome-feedback text-destructive" role="alert">{error}</p>}
      {message && <p className="welcome-feedback text-primary" role="status">{message}</p>}
      <div className="welcome-divider"><span>or step right in</span></div>
      <Button variant="secondary" className="demo-login" onClick={async () => { entering.current = true; setBusy(true); try { await startDemo(); } finally { entering.current = false; setBusy(false); } }} disabled={busy}><GraduationCap /><span>Quick Demo Login (Student Profile)</span><ArrowRight /></Button>
      <p className="welcome-footnote"><ShieldCheck size={13} />Your wellbeing. Your pace. Your plan.</p>
    </section>
  </main>;
}