import { useAccount } from "./auth-context";
import { createStartingSchedule, profileCacheKey, serializeProfile, type PersonalProfile } from "@/lib/profile";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { speakText } from "@/lib/tts.functions";
import { DiabeticGuardrailCard } from "./DiabeticGuardrailCard";
import {
  CalendarDays,
  ChartNoAxesCombined,
  Bell,
  LogOut,
  ShieldCheck,
  Sparkles,
  Plus,
  Zap,
  Sun,
  BatteryLow,
  Coffee,
  Mic,
  ArrowRight,
  LockKeyhole,
  Utensils,
  Pill,
  Dumbbell,
  Video,
  Clock3,
  Check,
  RotateCcw,
  Leaf,
  Lightbulb,
  Trash2,
  Headphones,
  CircleCheck,
  Heart,
  Volume2,
  Square,
  X,
  RefreshCw,
  FileDown,
} from "lucide-react";
import { SyncDeviceDialog } from "@/components/planner/sync-device-dialog";
import { buildIcs, mergeImported, type HealthSummary } from "@/lib/device-sync";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { WeeklyInsights } from "@/components/planner/weekly-insights";
import { EnergyMeter } from "@/components/planner/energy-meter";
import {
  isProtected,
  removeEvent,
  replan,
  applyCheckIn,
  timeLabel,
  overlaps,
  type Energy,
  type PlannerEvent,
  type Category,
  type Disruption,
} from "@/lib/planner";
const categoryIcons = { Meeting: Video, Meal: Utensils, Medication: Pill, Workout: Dumbbell };
export function Dashboard({ profile, demo }: { profile: PersonalProfile; demo: boolean }) {
  const { signOut } = useAccount();
  const [signOutBusy, setSignOutBusy] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  useEffect(() => {
    if (demo) return;
    try { localStorage.setItem(profileCacheKey, serializeProfile(profile)); } catch { /* Browser storage is optional. */ }
  }, [profile, demo]);
  async function leave() {
    setSignOutBusy(true); setSignOutError("");
    try { await signOut(); }
    catch (error) { setSignOutError(error instanceof Error ? error.message : "Please try again."); setSignOutBusy(false); }
  }
  const [tab, setTab] = useState<"today" | "weekly">("today");
  const [accepted, setAccepted] = useState<PlannerEvent[]>(() => createStartingSchedule(profile));
  const [proposal, setProposal] = useState<PlannerEvent[] | null>(null);
  const [energy, setEnergy] = useState<Energy>("Medium");
  const [acceptedEnergy, setAcceptedEnergy] = useState<Energy>("Medium");
  const [skippedMeals, setSkippedMeals] = useState(0);
  const [explanation, setExplanation] = useState(
    "Your meals and medication have their own protected space. Focus time and movement can adapt whenever your day takes a turn.",
  );
  const [notice, setNotice] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("14:00");
  const [duration, setDuration] = useState("30");
  const [category, setCategory] = useState<Category>("Meeting");
  const [formError, setFormError] = useState("");
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceText, setVoiceText] = useState(
    "I'm feeling exhausted after class and have a sudden 5 PM meeting",
  );
  const [notifications, setNotifications] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [health, setHealth] = useState<HealthSummary | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speak = useServerFn(speakText);
  useEffect(() => () => {
    recognitionRef.current?.stop();
    audioRef.current?.pause();
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);
  const events = proposal ?? accepted;
  const pending = proposal !== null;
  function trigger(disruption: Disruption, nextEnergy: Energy = energy) {
    const updated = replan(events, nextEnergy, disruption);
    setProposal(updated.events);
    setExplanation(updated.explanation);
    setEnergy(nextEnergy);
    setNotice("A new schedule is ready for your review.");
  }
  function applyVoice(text: string) {
    const clean = text.trim();
    if (!clean) return;
    const result = applyCheckIn(events, energy, clean);
    setProposal(result.events);
    setEnergy(result.energy);
    setExplanation(`You said: “${clean}”. ${result.explanation}`);
    setNotice("Voice check-in applied. Review and accept your new schedule.");
    setVoiceOpen(false);
  }
  function startListening() {
    setVoiceError("");
    const w = window as unknown as Record<string, unknown>;
    const Ctor = (w["SpeechRecognition"] ?? w["webkitSpeechRecognition"]) as
      | (new () => {
          lang: string;
          interimResults: boolean;
          continuous: boolean;
          onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void;
          onerror: (e: { error: string }) => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        })
      | undefined;
    setVoiceOpen(true);
    if (!Ctor) {
      setVoiceError("Live voice isn’t supported in this browser. Try Chrome or Edge, or type your check-in below.");
      return;
    }
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        const alt = res?.[0];
        if (alt) text += alt.transcript;
        if (res?.isFinal) finalText = text;
      }
      setVoiceText(text);
    };
    rec.onerror = (e) => {
      setVoiceError(
        e.error === "not-allowed"
          ? "Microphone access was blocked. Allow it in your browser, or type your check-in below."
          : e.error === "no-speech"
            ? "I didn’t hear anything. Tap the microphone and try again."
            : "Voice capture stopped. You can try again or type your check-in below.",
      );
    };
    rec.onend = () => {
      setListening(false);
      recognitionRef.current = null;
      if (finalText.trim()) applyVoice(finalText);
    };
    setVoiceText("");
    recognitionRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
      setVoiceError("Couldn’t start the microphone. Please try again.");
    }
  }
  function browserSpeak(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  }
  async function speakUpdate() {
    if (speaking) {
      audioRef.current?.pause();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    try {
      const res = await speak({ data: { text: explanation.slice(0, 2000) } });
      if (!res.audio) throw new Error(res.error ?? "unavailable");
      const audio = new Audio(`data:audio/mpeg;base64,${res.audio}`);
      audioRef.current = audio;
      audio.onended = () => setSpeaking(false);
      audio.onerror = () => browserSpeak(explanation);
      await audio.play();
    } catch {
      browserSpeak(explanation);
    }
  }
  function accept() {
    if (!proposal) return;
    setAccepted(proposal);
    setAcceptedEnergy(energy);
    setProposal(null);
    setNotice("Your updated schedule is accepted. You’re all set.");
  }
  function revert() {
    setProposal(null);
    setEnergy(acceptedEnergy);
    setExplanation(
      "Your last accepted schedule has been restored. All meals and medication remain protected.",
    );
    setNotice("Schedule reverted.");
  }
  function importCalendar(day: { date: string; events: Parameters<typeof mergeImported>[1] }, source: string) {
    setProposal(mergeImported(events, day.events));
    const d = `${day.date.slice(0, 4)}-${day.date.slice(4, 6)}-${day.date.slice(6)}`;
    setExplanation(
      `Imported ${day.events.length} events from ${source}${day.date === "20261201" ? "" : ` (from ${d}, placed on today)`}. Your meals and medication stayed locked; any meal that collided with an imported event was moved so you still get a full break.`,
    );
    setTab("today");
    setNotice("Calendar imported. Review and accept your new schedule.");
  }
  function importHealth(summary: HealthSummary, source: string) {
    setHealth(summary);
    const updated = replan(events, summary.energy, "energy");
    setProposal(updated.events);
    setEnergy(summary.energy);
    setExplanation(
      `From your ${source}: ${summary.latest.sleepHours} hrs of sleep last night, so today’s energy is set to ${summary.energy}. ${updated.explanation}`,
    );
    setNotice(`Health data synced. Energy set to ${summary.energy}.`);
  }
  function exportIcs() {
    const blob = new Blob([buildIcs(events)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "velmore-schedule-2026-12-01.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    setNotice("Schedule exported. Open the file to add it to your calendar.");
  }
  function addEvent(e: React.FormEvent) {
    e.preventDefault();
    const [h, m] = time.split(":").map(Number);
    if (h === undefined || m === undefined || !title.trim()) return;
    const start = h * 60 + m;
    const minutes = Number(duration);
    if (minutes < 5 || minutes > 240 || start + minutes > 1440) {
      setFormError("Choose 5–240 minutes and an event that ends before midnight.");
      return;
    }
    const event: PlannerEvent = {
      id: crypto.randomUUID(),
      title: title.trim(),
      start,
      duration: minutes,
      category,
      ...(category === "Workout" ? { flexible: true } : {}),
    };
    const collision = events.find((other) => overlaps(event, other));
    if (collision) {
      setFormError(
        `This overlaps with ${collision.title} at ${timeLabel(collision.start)}. Please choose another time.`,
      );
      return;
    }
    const updated = [...events, event].sort((a, b) => a.start - b.start);
    if (pending) setProposal(updated);
    else setAccepted(updated);
    setAddOpen(false);
    setTitle("");
    setFormError("");
    setNotice(`${event.title} added to your day.`);
  }
  function deleteEvent(id: string) {
    const updated = removeEvent(events, id);
    if (pending) setProposal(updated);
    else setAccepted(updated);
    setNotice("Event removed. Protected routines are unchanged.");
  }
  const totalFocus = events
    .filter((e) => e.category === "Meeting")
    .reduce((sum, e) => sum + e.duration, 0);
  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-symbol">
              <Leaf size={23} />
            </span>
            velmore<span className="text-primary">.</span>
          </div>
          <nav className="header-nav" aria-label="Main navigation">
            <Button
              variant="ghost"
              className={`nav-button ${tab === "today" ? "active" : ""}`}
              onClick={() => setTab("today")}
            >
              <CalendarDays /> My day
            </Button>
            <Button
              variant="ghost"
              className={`nav-button ${tab === "weekly" ? "active" : ""}`}
              onClick={() => setTab("weekly")}
            >
              <ChartNoAxesCombined /> Weekly insights
            </Button>
          </nav>
          <div className="header-user flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => setSyncOpen(true)}>
              <RefreshCw /> <span className="sync-label">Sync Device Data</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              title="Notifications"
              onClick={() => setNotifications(true)}
            >
              <Bell size={18} />
            </Button>
            <div className="active-profile">
              <span className="profile-avatar">{profile.name.charAt(0).toUpperCase()}</span>
              <div className="profile-identity"><strong title={profile.name}>{profile.name}</strong><span className="chronotype-badge">{profile.chronotype}{demo ? " · Demo" : ""}</span></div>
            </div>
            <Button variant="ghost" size="sm" onClick={leave} disabled={signOutBusy}><LogOut /><span>Sign Out</span></Button>
          </div>
        </div>
      </header>
      {signOutError && <p role="alert" className="text-destructive text-center">{signOutError}</p>}
      <div className="disclaimer">
        <ShieldCheck size={13} />
        Wellness & scheduling assistant only — not a substitute for professional medical advice.
      </div>
      <DiabeticGuardrailCard
  onTriggerGuardrail={({ summary }) => {
    setEnergy("Low");
    setAcceptedEnergy("Low");
    setExplanation(summary);

    const recoveryBlock: PlannerEvent = {
      id: `glucose-recovery-${Date.now()}`,
      title: "15-Min Glucose Recovery & Snack",
      start: 855, // 2:15 PM immediate recovery window
      duration: 15,
      category: "Meal",
      flexible: false,
    };

    const currentList = proposal ?? accepted;
    let lastMealEnd = 870;

    const updatedList: PlannerEvent[] = [
      recoveryBlock,
      ...currentList.map((ev) => {
        if (ev.category === "Meal") {
          lastMealEnd = ev.start + ev.duration;
          return { ...ev, flexible: false };
        }
        if (ev.category === "Medication") {
          return { ...ev, start: lastMealEnd, flexible: false };
        }
        if (ev.category === "Meeting") {
          return {
            ...ev,
            title: ev.title.includes("(Light Task)") ? ev.title : `${ev.title} (Light Task)`,
          };
        }
        if (ev.category === "Workout") {
          return {
            ...ev,
            title: "Gentle 15-Min Recovery Stretch",
            duration: 15,
          };
        }
        return ev;
      }),
    ].sort((a, b) => a.start - b.start);

    setProposal(updatedList);
  }}
/>
      <main className="dashboard">
        <div className="page-intro">
          <div>
            <span className="eyebrow">A LITTLE BALANCE, EVERY DAY</span>
            <h1>
              {tab === "today" ? "A day that works with you." : "Your week, in a healthier rhythm."}{" "}
              <span className="text-primary">
                {tab === "today" ? (
                  <Sun className="inline-block ml-1" size={25} />
                ) : (
                  <Leaf className="inline-block ml-1" size={25} />
                )}
              </span>
            </h1>
            <div className="subtitle">
              {tab === "today"
                ? "Make room for what matters. We’ll help with the rest."
                : "Small routines. Meaningful progress. A little more balance."}
            </div>
          </div>
          <div className="date-pill">
            <CalendarDays size={15} className="text-primary" />
            {tab === "today" ? "Tuesday, December 1, 2026" : "November 23 – 29, 2026"}
            <span className="text-muted-foreground text-[10px]">
              {tab === "today" ? "Today" : "Example week"}
            </span>
          </div>
        </div>
        {tab === "weekly" ? (
          <WeeklyInsights health={health} />
        ) : (
          <div className="fade-in">
            <EnergyMeter events={events} energy={energy} skippedMeals={skippedMeals} onSkippedMealsChange={setSkippedMeals} />
            <div className="overview">
              {[
                {
                  icon: CalendarDays,
                  value: `${events.length}`,
                  label: "Events in your day",
                  tone: "category-meeting",
                },
                {
                  icon: ShieldCheck,
                  value: `${events.filter(isProtected).length}`,
                  label: "Protected health routines",
                  tone: "category-meal",
                },
                {
                  icon: Zap,
                  value: energy,
                  label: "Your energy level",
                  tone: "category-medication",
                },
                {
                  icon: Clock3,
                  value: `${(totalFocus / 60).toFixed(1)} hrs`,
                  label: "Work & meeting time",
                  tone: "category-workout",
                },
              ].map((s) => (
                <div className="stat-card" key={s.label}>
                  <div className={`stat-icon ${s.tone}`}>
                    <s.icon size={20} />
                  </div>
                  <div>
                    <strong>{s.value}</strong>
                    <small>{s.label}</small>
                  </div>
                </div>
              ))}
            </div>
            <div className="workspace">
              <aside className="left-column">
                <section className="panel panel-padded">
                  <h2 className="panel-heading">
                    <Heart /> A moment for you
                  </h2>
                  <p className="panel-subtitle">
                    Check in with yourself. Your schedule can meet you where you are.
                  </p>
                  <h3 className="small-heading">How’s your energy today?</h3>
                  <div className="energy-selector" role="group" aria-label="Energy level">
                    {(["Low", "Medium", "High"] as const).map((level) => (
                      <Button
                        variant="ghost"
                        key={level}
                        aria-pressed={energy === level}
                        className={`energy-button ${energy === level ? "selected" : ""}`}
                        onClick={() => trigger("energy", level)}
                      >
                        {level === "Low" ? <BatteryLow /> : level === "Medium" ? <Zap /> : <Sun />}
                        {level}
                      </Button>
                    ))}
                  </div>
                  <div className="energy-caption">
                    <Leaf size={11} />
                    {energy === "Low"
                      ? "A gentler pace is perfectly okay."
                      : energy === "High"
                        ? "A little extra energy to work with."
                        : "A steady pace feels right today."}
                  </div>
                  <div className="panel-divider" />
                  <h3 className="small-heading">Life happens. What changed?</h3>
                  <div className="disruption-list">
                    <Button
                      variant="outline"
                      className="disruption-button"
                      onClick={() => trigger("meeting")}
                    >
                      <Video className="text-work" />
                      <span>
                        Sudden 1-hour meeting
                        <small className="block text-muted-foreground text-[9px] mt-1">
                          At 1:00 PM · overlaps lunch
                        </small>
                      </span>
                      <Plus className="ml-auto text-muted-foreground" />
                    </Button>
                    <Button
                      variant="outline"
                      className="disruption-button"
                      onClick={() => trigger("fatigue", "Low")}
                    >
                      <BatteryLow className="text-health" />
                      I’m feeling low on energy
                      <ArrowRight className="ml-auto text-muted-foreground" />
                    </Button>
                    <Button
                      variant="outline"
                      className="disruption-button"
                      onClick={() => trigger("meal")}
                    >
                      <Utensils className="text-meal" />
                      Lunch is running late
                      <ArrowRight className="ml-auto text-muted-foreground" />
                    </Button>
                  </div>
                  <div className="panel-divider" />
                  <h3 className="small-heading flex items-center gap-2">
                    <Headphones size={13} /> Or, say what’s on your mind
                  </h3>
                  <div className="voice-box">
                    <Button
                      variant="ghost"
                      className="mic-button"
                      aria-label="Start live voice check-in"
                      title="Speak your check-in"
                      onClick={startListening}
                    >
                      <Mic />
                    </Button>
                    <p>
                      “I’m feeling exhausted after class
                      <br />
                      and have a sudden 5 PM meeting.”
                    </p>
                    <Button
                      variant="link"
                      className="voice-sample"
                      onClick={() => trigger("voice", "Low")}
                    >
                      Try this voice check-in <ArrowRight />
                    </Button>
                  </div>
                </section>
                <div className="guardrail-note">
                  <ShieldCheck />
                  <div>
                    <strong>Your health comes first.</strong>
                    <p>
                      Meals and medication are protected. Your day can change, but your essentials
                      stay.
                    </p>
                  </div>
                </div>
              </aside>
              <section className="panel timeline-panel">
                <div className="timeline-top">
                  <div className="timeline-header">
                    <h2 className="panel-heading">
                      <CalendarDays />
                      Your daily timeline
                    </h2>
                    <span className="status-pill">
                      <span className="status-dot" />
                      {pending ? "Proposed changes" : "In balance"}
                    </span>
                  </div>
                  <div className="legend">
                    <span>
                      <i className="work" />
                      Work
                    </span>
                    <span>
                      <i className="meal" />
                      Meals
                    </span>
                    <span>
                      <i className="health" />
                      Medication
                    </span>
                    <span>
                      <i className="movement" />
                      Movement
                    </span>
                  </div>
                </div>
                <div className="timeline-body" aria-label="Daily schedule">
                  {events.map((event) => {
                    const Icon = event.id === "deep" ? Headphones : categoryIcons[event.category];
                    const changed = accepted.find((e) => e.id === event.id);
                    const updated =
                      pending &&
                      (!changed ||
                        changed.start !== event.start ||
                        changed.duration !== event.duration ||
                        changed.title !== event.title);
                    return (
                      <div className="event-row" key={event.id}>
                        <div className="event-time">{timeLabel(event.start)}</div>
                        <div className="event-rail">
                          <span className="event-dot" />
                        </div>
                        <article className={`event-card category-${event.category.toLowerCase()}`}>
                          <div className="event-title">
                            <Icon />
                            {event.title}
                            {updated && (
                              <span className="ml-auto text-[8px] font-medium text-primary">
                                UPDATED
                              </span>
                            )}
                          </div>
                          <div className="event-details">
                            {timeLabel(event.start)} – {timeLabel(event.start + event.duration)}
                            <span className="mx-1.5">·</span>
                            {event.duration} min
                          </div>
                          <div className="event-footer">
                            <span>
                              {event.flexible
                                ? "Flexible"
                                : event.category === "Meal"
                                  ? "Nourish & recharge"
                                  : event.category === "Medication"
                                    ? "Your daily routine"
                                    : "Work & connect"}
                            </span>
                            {isProtected(event) ? (
                              <span className="lock-badge" title="Protected from deletion">
                                <LockKeyhole size={9} /> Health guardrail lock
                              </span>
                            ) : (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="delete-event"
                                aria-label={`Delete ${event.title}`}
                                title={`Delete ${event.title}`}
                                onClick={() => deleteEvent(event.id)}
                              >
                                <Trash2 />
                              </Button>
                            )}
                          </div>
                        </article>
                      </div>
                    );
                  })}
                </div>
                <div className="timeline-bottom">
                  <Button
                    variant="ghost"
                    className="add-event text-primary"
                    onClick={() => {
                      setAddOpen(true);
                      setFormError("");
                    }}
                  >
                    <Plus />
                    Add an event
                  </Button>
                </div>
              </section>
              <aside className="right-column">
                <section className="panel panel-padded">
                  <div className="ai-heading">
                    <h2 className="panel-heading">
                      <Sparkles />
                      Your mindful co-planner
                    </h2>
                    <span className="ai-tag">SMART PLAN</span>
                  </div>
                  <div className="plan-visual">
                    <div className="visual-circle">
                      <Leaf />
                    </div>
                    <Sparkles className="visual-spark" />
                  </div>
                  <h3 className="plan-title">
                    {pending ? "A little change. More balance." : "Room to breathe, built in."}
                  </h3>
                  <p className="plan-description">
                    {pending
                      ? "Your day has shifted. Here’s a thoughtful new plan, ready when you are."
                      : "Your day is looking balanced. When life changes, your plan can too."}
                  </p>
                  <div className="explanation" aria-live="polite">
                    <strong>
                      <Sparkles size={13} />
                      {pending ? "Why your schedule changed" : "A plan with your wellbeing in mind"}
                    </strong>
                    <p>{explanation}</p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={speakUpdate}>
                      {speaking ? <Square /> : <Volume2 />}
                      {speaking ? "Stop speaking" : "Speak Update (ElevenLabs)"}
                    </Button>
                  </div>
                  <div className="protection-list">
                    <div>
                      <CircleCheck />
                      Meals & medication protected
                    </div>
                    <div>
                      <CircleCheck />
                      Focus time matched to your energy
                    </div>
                    <div>
                      <CircleCheck />
                      Movement with room for recovery
                    </div>
                  </div>
                  <div className="plan-actions">
                    <Button className="accept-button" disabled={!pending} onClick={accept}>
                      <Check />
                      Accept new schedule
                    </Button>
                    <Button
                      variant="ghost"
                      className="revert-button"
                      disabled={!pending}
                      onClick={revert}
                    >
                      <RotateCcw />
                      Revert changes
                    </Button>
                    <Button variant="outline" className="h-8 text-[11px]" onClick={exportIcs}>
                      <FileDown />
                      Export Updated Schedule (.ics)
                    </Button>
                  </div>
                  <p className="text-[9px] text-center text-muted-foreground mt-3 mb-0">
                    You’re always in control of your day.
                  </p>
                </section>
                <section className="tip-card">
                  <div className="tip-heading">
                    <Lightbulb size={16} />A little reminder
                  </div>
                  <p>
                    Rest isn’t a reward for finishing everything. It’s part of a day well spent.
                  </p>
                  <div className="mt-4 text-[9px] text-health flex items-center gap-1.5">
                    <Leaf size={11} /> Progress, not perfection.
                  </div>
                </section>
              </aside>
            </div>
          </div>
        )}
        <footer className="dashboard-footer">
          <span className="flex items-center justify-center gap-1.5">
            <ShieldCheck size={11} /> Your wellbeing. Your pace. Your plan.
          </span>
          <span>{demo ? "Student demo · Example data" : "Personal profile · Example schedule"} · Schedule changes reset on refresh</span>
        </footer>
      </main>
      {notice && (
        <div
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 bg-card border border-border rounded-lg shadow-lg flex items-center gap-3 p-3 max-w-[calc(100%-32px)] text-xs"
          role="status"
        >
          <CircleCheck size={16} className="text-primary shrink-0" />
          <span>{notice}</span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X />
          </Button>
        </div>
      )}
      <SyncDeviceDialog open={syncOpen} onOpenChange={setSyncOpen} onCalendar={importCalendar} onHealth={importHealth} />
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Make room for something new</DialogTitle>
            <DialogDescription>
              Add an event to your day. Meals and medication are automatically protected.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={addEvent} className="form-grid">
            <label>
              Event title
              <input
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Afternoon project review"
                maxLength={70}
              />
            </label>
            <div className="form-pair">
              <label>
                Start time
                <input
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </label>
              <label>
                Duration (minutes)
                <input
                  type="number"
                  required
                  min={5}
                  max={240}
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                />
              </label>
            </div>
            <label>
              Category
              <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                {(["Meeting", "Meal", "Medication", "Workout",] as const).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            {formError && (
              <p className="text-destructive text-xs" role="alert">
                {formError}
              </p>
            )}
            <Button type="submit">
              <Plus />
              Add to my day
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={voiceOpen}
        onOpenChange={(o) => {
          if (!o) recognitionRef.current?.stop();
          setVoiceOpen(o);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Voice check-in</DialogTitle>
            <DialogDescription>
              {listening
                ? "Listening… say something like “I have a sudden 4 PM meeting and feel exhausted.”"
                : "Tap the microphone and speak. Your words are transcribed by your browser and your plan updates automatically. Meals and medication stay locked."}
            </DialogDescription>
          </DialogHeader>
          <div className="voice-box">
            <Button
              variant="ghost"
              className="mic-button"
              aria-label={listening ? "Stop listening" : "Start listening"}
              onClick={() => (listening ? recognitionRef.current?.stop() : startListening())}
            >
              {listening ? <Square /> : <Mic />}
            </Button>
          </div>
          <textarea
            aria-label="Check-in text"
            className="w-full min-h-20 rounded-md border border-input bg-background p-2 text-sm"
            value={voiceText}
            onChange={(e) => setVoiceText(e.target.value)}
          />
          {voiceError && <p className="text-sm text-destructive">{voiceError}</p>}
          <Button onClick={() => applyVoice(voiceText)} disabled={listening || !voiceText.trim()}>
            <Sparkles />
            Update my plan
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog open={notifications} onOpenChange={setNotifications}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Your daily reminders</DialogTitle>
            <DialogDescription>
              On-screen reminders for your example schedule. No push notifications are sent.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            {events.filter(isProtected).map((e) => (
              <div key={e.id} className="flex items-center gap-3 p-3 bg-secondary rounded-md">
                <ShieldCheck size={17} className="text-primary" />
                <div>
                  <strong className="text-xs">{e.title}</strong>
                  <p className="text-[11px] text-muted-foreground m-0 mt-1">
                    {timeLabel(e.start)} · Protected
                  </p>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
