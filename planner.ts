export type Category = "Meeting" | "Meal" | "Medication" | "Workout";
export type Energy = "Low" | "Medium" | "High";
export interface PlannerEvent {
  id: string;
  title: string;
  start: number;
  duration: number;
  category: Category;
  flexible?: boolean;
}
export type Disruption = "meeting" | "fatigue" | "meal" | "voice" | "energy";
export const initialEvents: PlannerEvent[] = [
  {
    id: "breakfast",
    title: "Breakfast & a fresh start",
    start: 480,
    duration: 30,
    category: "Meal",
  },
  {
    id: "medication",
    title: "Morning medication",
    start: 540,
    duration: 10,
    category: "Medication",
  },
  { id: "sync", title: "Project sync", start: 600, duration: 60, category: "Meeting" },
  { id: "lunch", title: "Lunch break", start: 780, duration: 45, category: "Meal" },
  { id: "deep", title: "Deep work", start: 900, duration: 90, category: "Meeting", flexible: true },
  {
    id: "workout",
    title: "Evening workout",
    start: 1050,
    duration: 45,
    category: "Workout",
    flexible: true,
  },
  { id: "dinner", title: "Dinner & unwind", start: 1200, duration: 45, category: "Meal" },
];
export const isProtected = (event: PlannerEvent) =>
  event.category === "Meal" || event.category === "Medication";
export const overlaps = (a: PlannerEvent, b: PlannerEvent) =>
  a.start < b.start + b.duration && b.start < a.start + a.duration;
// Illustrative planning score, not a clinically validated probability.
// Work contributes 10 points/hour (max 60), skipped meals 15 each (max 45),
// and reported energy contributes High: 0, Medium: 10, Low: 25. Cap at 100.
export function calculateBurnoutRisk(events: PlannerEvent[], energy: Energy, skippedMeals: number) {
  const work = events
    .filter((event) => event.category === "Meeting")
    .map((event) => ({ start: event.start, end: event.start + event.duration }))
    .sort((a, b) => a.start - b.start);
  let start = 0;
  let end = 0;
  let longestWorkMinutes = 0;
  for (const event of work) {
    if (event.start > end) {
      start = event.start;
      end = event.end;
    } else {
      end = Math.max(end, event.end);
    }
    longestWorkMinutes = Math.max(longestWorkMinutes, end - start);
  }
  const meals = Number.isFinite(skippedMeals) ? Math.min(3, Math.max(0, Math.floor(skippedMeals))) : 0;
  const energyPoints = { High: 0, Medium: 10, Low: 25 }[energy];
  const percentage = Math.min(100, Math.round(Math.min(60, longestWorkMinutes / 6) + meals * 15 + energyPoints));
  return {
    percentage,
    longestWorkMinutes,
    skippedMeals: meals,
    level: percentage >= 60 ? "High" : percentage >= 30 ? "Moderate" : "Low",
  };
}
export function timeLabel(minutes: number) {
  const h = Math.floor(minutes / 60);
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}
export function removeEvent(events: PlannerEvent[], id: string) {
  return events.filter((e) => e.id !== id || isProtected(e));
}
export function replan(events: PlannerEvent[], energy: Energy, disruption: Disruption) {
  const next = events.map((e) => ({ ...e }));
  const explanations: string[] = [];
  if (disruption === "meeting" || disruption === "voice") {
    const start = disruption === "meeting" ? 780 : 1020;
    const id = `sudden-${start}`;
    if (!next.some((e) => e.id === id))
      next.push({
        id,
        title: disruption === "meeting" ? "Sudden team meeting" : "Last-minute meeting",
        start,
        duration: 60,
        category: "Meeting",
      });
    explanations.push(`Added your ${timeLabel(start)} meeting.`);
  }
  if (disruption === "meal") {
    const lunch = next.find((e) => e.id === "lunch");
    if (lunch) lunch.start = Math.max(lunch.start + 30, 810);
    explanations.push(
      "Rescheduled lunch rather than skipping it; your meal break stays protected.",
    );
  }
  // Fixed medication is never moved. Meals keep their duration and move only for a new fixed meeting.
  const fixedMeetings = next.filter((e) => e.category === "Meeting" && !e.flexible);
  for (const meal of next.filter((e) => e.category === "Meal")) {
    for (const meeting of [...fixedMeetings].sort((a, b) => a.start - b.start)) {
      if (overlaps(meal, meeting)) {
        meal.start = meeting.start + meeting.duration;
        explanations.push(
          `Moved ${meal.title.toLowerCase()} to ${timeLabel(meal.start)} so you still have a full meal break.`,
        );
      }
    }
  }
  if (energy === "Low") {
    const deep = next.find((e) => e.id === "deep");
    if (deep) {
      deep.start = 960;
      deep.duration = 45;
    }
    const workout = next.find((e) => e.id === "workout");
    if (workout) {
      workout.title = "Light walk & reset";
      workout.duration = 20;
    }
    explanations.push(
      "Moved deep work to 4:00 PM for a shorter 45-minute focus session and replaced your workout with a 20-minute light walk to match your low energy.",
    );
  } else
    explanations.push(`Kept your ${energy.toLowerCase()}-energy focus time and movement balanced.`);
  const occupied = next.filter((e) => !e.flexible);
  for (const event of next.filter((e) => e.flexible).sort((a, b) => a.start - b.start)) {
    let conflict = occupied.find((e) => overlaps(event, e));
    while (conflict) {
      event.start = conflict.start + conflict.duration + 15;
      conflict = occupied.find((e) => overlaps(event, e));
    }
    occupied.push(event);
  }
  explanations.push("All meals and medication remain protected.");
  return { events: next.sort((a, b) => a.start - b.start), explanation: explanations.join(" ") };
}
export interface CheckIn {
  meetingStart?: number;
  energy?: Energy;
  mealLate: boolean;
}
// Reads a spoken check-in: a meeting time, an energy word, and a late meal.
export function parseCheckIn(text: string): CheckIn {
  const t = text.toLowerCase();
  const result: CheckIn = { mealLate: /(lunch|meal|dinner|breakfast).{0,20}(late|delay)|(late|delayed).{0,20}(lunch|meal)/.test(t) };
  if (/\b(meeting|call|class|appointment|interview)\b/.test(t)) {
    const m = t.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?(?=\W|$)/);
    if (m) {
      let h = Number(m[1]);
      const min = Number(m[2] ?? 0);
      const suffix = m[3]?.replace(/\./g, "");
      if (h >= 1 && h <= 23 && min < 60) {
        if (suffix === "pm" && h < 12) h += 12;
        else if (suffix === "am" && h === 12) h = 0;
        else if (!suffix && h >= 1 && h <= 7) h += 12;
        result.meetingStart = h * 60 + min;
      }
    }
  }
  if (/(exhausted|tired|drained|sleepy|burn(ed|t) out|low energy|wiped|fatigued)/.test(t)) result.energy = "Low";
  else if (/(energi[sz]ed|great|rested|high energy|motivated|refreshed)/.test(t)) result.energy = "High";
  else if (/(okay|fine|alright|medium energy)/.test(t)) result.energy = "Medium";
  return result;
}
export function applyCheckIn(events: PlannerEvent[], currentEnergy: Energy, text: string) {
  const checkIn = parseCheckIn(text);
  const energy = checkIn.energy ?? currentEnergy;
  let base = events.map((e) => ({ ...e }));
  const notes: string[] = [];
  if (checkIn.meetingStart !== undefined) {
    const id = `voice-${checkIn.meetingStart}`;
    if (!base.some((e) => e.id === id))
      base.push({ id, title: "Meeting from voice check-in", start: checkIn.meetingStart, duration: 60, category: "Meeting" });
    notes.push(`Added your ${timeLabel(checkIn.meetingStart)} meeting.`);
  }
  let updated = replan(base, energy, checkIn.mealLate ? "meal" : "energy");
  base = updated.events;
  if (checkIn.meetingStart === undefined && !checkIn.energy && !checkIn.mealLate)
    notes.push("I didn’t catch a meeting time or energy level, so your plan stays balanced.");
  updated = { events: base, explanation: [...notes, updated.explanation].join(" ") };
  return { ...updated, energy, checkIn };
}
