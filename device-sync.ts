import { isProtected, overlaps, type Category, type Energy, type PlannerEvent } from "./planner";

// The demo's "today" (matches the dashboard date pill).
export const TODAY = { year: 2026, month: 12, day: 1 };

interface RawIcsEvent { title: string; date: string; start: number; duration: number }

function unfold(text: string) {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}
function unescapeText(v: string) {
  return v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
}
// Returns local date key YYYYMMDD and minutes since midnight, or null for all-day values.
function parseIcsDate(params: string, value: string): { date: string; minutes: number } | null {
  if (/VALUE=DATE(?!-)/i.test(params) || /^\d{8}$/.test(value)) return null;
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, , z] = m;
  if (z) {
    const dt = new Date(Date.UTC(+y!, +mo! - 1, +d!, +h!, +mi!));
    const key = `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, "0")}${String(dt.getDate()).padStart(2, "0")}`;
    return { date: key, minutes: dt.getHours() * 60 + dt.getMinutes() };
  }
  // Floating or TZID times are taken as written (wall-clock time).
  return { date: `${y}${mo}${d}`, minutes: +h! * 60 + +mi! };
}
function parseDuration(v: string) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/.exec(v.trim());
  if (!m) return null;
  return (+(m[1] ?? 0)) * 1440 + (+(m[2] ?? 0)) * 60 + +(m[3] ?? 0);
}

export function parseIcs(text: string): RawIcsEvent[] {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error("This doesn’t look like a calendar (.ics) file.");
  const out: RawIcsEvent[] = [];
  let cur: Record<string, { params: string; value: string }> | null = null;
  for (const line of unfold(text)) {
    if (/^BEGIN:VEVENT/i.test(line)) cur = {};
    else if (/^END:VEVENT/i.test(line) && cur) {
      const s = cur["DTSTART"];
      const start = s && parseIcsDate(s.params, s.value);
      if (start) {
        const e = cur["DTEND"];
        const end = e && parseIcsDate(e.params, e.value);
        let duration = end ? (end.date === start.date ? end.minutes - start.minutes : 1440 - start.minutes) : null;
        if (duration === null && cur["DURATION"]) duration = parseDuration(cur["DURATION"].value);
        duration = Math.max(5, Math.min(duration ?? 60, 1440 - start.minutes));
        out.push({ title: unescapeText(cur["SUMMARY"]?.value ?? "Calendar event").slice(0, 70) || "Calendar event", date: start.date, start: start.minutes, duration });
      }
      cur = null;
    } else if (cur) {
      const idx = line.indexOf(":");
      if (idx < 0) continue;
      const [name, ...params] = line.slice(0, idx).split(";");
      cur[name!.toUpperCase()] = { params: params.join(";"), value: line.slice(idx + 1) };
    }
  }
  return out;
}

export function guessCategory(title: string): Category {
  const t = title.toLowerCase();
  if (/\b(breakfast|lunch|dinner|brunch|meal|snack)\b/.test(t)) return "Meal";
  if (/\b(medication|meds?|pill|dose|insulin)\b/.test(t)) return "Medication";
  if (/\b(gym|workout|run|running|walk|yoga|swim|cycling|training|exercise|pilates)\b/.test(t)) return "Workout";
  return "Meeting";
}

const todayKey = `${TODAY.year}${String(TODAY.month).padStart(2, "0")}${String(TODAY.day).padStart(2, "0")}`;

/** Picks today's events, or the first day in the file that has timed events. */
export function pickDay(raw: RawIcsEvent[]) {
  if (raw.some((e) => e.date === todayKey)) return { date: todayKey, events: raw.filter((e) => e.date === todayKey) };
  const first = [...raw].sort((a, b) => a.date.localeCompare(b.date))[0];
  return first ? { date: first.date, events: raw.filter((e) => e.date === first.date) } : { date: todayKey, events: [] };
}

/**
 * Replaces unprotected events with imported ones while keeping current meals and
 * medication as health guardrails. Medication never moves; a meal that collides
 * with an imported event moves to after it, keeping its full duration.
 */
export function mergeImported(current: PlannerEvent[], imported: RawIcsEvent[]) {
  const guardrails = current.filter(isProtected).map((e) => ({ ...e }));
  const medication = guardrails.filter((e) => e.category === "Medication");
  const incoming: PlannerEvent[] = [];
  imported.forEach((r, i) => {
    const category = guessCategory(r.title);
    // Imported meals/medication become guardrails only if they don't duplicate an existing one.
    const event: PlannerEvent = { id: `ics-${i}-${r.start}`, title: r.title, start: r.start, duration: r.duration, category, ...(category === "Workout" ? { flexible: true } : {}) };
    for (const med of medication) if (!isProtected(event) && overlaps(event, med)) event.start = med.start + med.duration;
    if (event.start + event.duration > 1440) event.duration = Math.max(5, 1440 - event.start);
    if (isProtected(event) && guardrails.some((g) => overlaps(g, event))) return;
    incoming.push(event);
  });
  const work = incoming.filter((e) => !isProtected(e)).sort((a, b) => a.start - b.start);
  for (const meal of guardrails.filter((e) => e.category === "Meal")) {
    for (const w of work) if (overlaps(meal, w)) meal.start = w.start + w.duration;
    meal.start = Math.min(meal.start, 1440 - meal.duration);
  }
  return [...guardrails, ...incoming].sort((a, b) => a.start - b.start);
}

function icsTime(minutes: number) {
  const m = Math.min(minutes, 1439);
  return `${todayKey}T${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`;
}
function escapeText(v: string) {
  return v.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n");
}
export function buildIcs(events: PlannerEvent[]) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Velmore//Daily Planner//EN", "CALSCALE:GREGORIAN"];
  for (const e of events) {
    lines.push("BEGIN:VEVENT", `UID:${e.id}@velmore`, `DTSTAMP:${todayKey}T000000Z`, `DTSTART:${icsTime(e.start)}`, `DTEND:${icsTime(e.start + e.duration)}`, `SUMMARY:${escapeText(e.title)}`, `CATEGORIES:${isProtected(e) ? "Health guardrail," : ""}${e.category}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

export interface HealthRow { date: string; sleepHours: number; steps: number; restingHr: number }
export interface HealthSummary { rows: HealthRow[]; latest: HealthRow; avgSleep: number; avgSteps: number; avgRestingHr: number; energy: Energy }

function splitCsvLine(line: string) {
  const cells: string[] = [];
  let cur = "", quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) { cells.push(cur); cur = ""; }
    else cur += ch;
  }
  cells.push(cur);
  return cells.map((c) => c.trim());
}

export function parseHealthCsv(text: string): HealthRow[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const header = splitCsvLine(lines[0] ?? "").map((h) => h.toLowerCase().replace(/[^a-z]/g, ""));
  const col = (name: string) => header.indexOf(name);
  const idx = { date: col("date"), sleep: col("sleephours"), steps: col("steps"), hr: col("restinghr") };
  if (Object.values(idx).some((i) => i < 0)) throw new Error("The CSV needs the columns Date, Sleep_Hours, Steps and Resting_HR.");
  const rows: HealthRow[] = [];
  for (const line of lines.slice(1)) {
    const c = splitCsvLine(line);
    const row = { date: c[idx.date] ?? "", sleepHours: Number(c[idx.sleep]), steps: Number(c[idx.steps]), restingHr: Number(c[idx.hr]) };
    if (row.date && [row.sleepHours, row.steps, row.restingHr].every(Number.isFinite)) rows.push(row);
  }
  if (!rows.length) throw new Error("No valid rows were found in this CSV.");
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

/** Under 6 hours of sleep → Low; 6 to under 7.5 → Medium; 7.5+ → High. */
export function energyFromSleep(hours: number): Energy {
  return hours < 6 ? "Low" : hours < 7.5 ? "Medium" : "High";
}

export function summarizeHealth(rows: HealthRow[]): HealthSummary {
  const avg = (f: (r: HealthRow) => number) => rows.reduce((s, r) => s + f(r), 0) / rows.length;
  const latest = rows[rows.length - 1]!;
  return { rows, latest, avgSleep: avg((r) => r.sleepHours), avgSteps: avg((r) => r.steps), avgRestingHr: avg((r) => r.restingHr), energy: energyFromSleep(latest.sleepHours) };
}

export const SAMPLE_STUDENT_ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Sample University//Student Calendar//EN
BEGIN:VEVENT
UID:s1@sample
DTSTART:20261201T091500
DTEND:20261201T103000
SUMMARY:CS 201 Lecture – Data Structures
END:VEVENT
BEGIN:VEVENT
UID:s2@sample
DTSTART:20261201T110000
DTEND:20261201T120000
SUMMARY:Study group: Linear Algebra
END:VEVENT
BEGIN:VEVENT
UID:s3@sample
DTSTART:20261201T130000
DTEND:20261201T140000
SUMMARY:Office hours with Prof. Chen
END:VEVENT
BEGIN:VEVENT
UID:s4@sample
DTSTART:20261201T150000
DTEND:20261201T163000
SUMMARY:Chemistry Lab
END:VEVENT
BEGIN:VEVENT
UID:s5@sample
DTSTART:20261201T180000
DTEND:20261201T183000
SUMMARY:Campus run club
END:VEVENT
END:VCALENDAR
`;

export const SAMPLE_HEALTH_CSV = `Date,Sleep_Hours,Steps,Resting_HR
2026-11-25,7.2,8432,62
2026-11-26,6.8,10215,63
2026-11-27,7.9,6120,60
2026-11-28,6.1,4890,66
2026-11-29,8.3,12034,59
2026-11-30,6.4,7350,64
2026-12-01,5.4,3120,69
`;
