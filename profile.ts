import { z } from "zod";
import { initialEvents, overlaps, type PlannerEvent } from "./planner";

export const chronotypes = ["Morning Peak", "Balanced", "Night Owl"] as const;
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export function timeMinutes(time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
export const profileSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(70),
  email: z.email(),
  chronotype: z.enum(chronotypes),
  lunchTime: timeSchema,
  medicationTime: timeSchema,
}).superRefine((profile, ctx) => {
  const lunch = timeMinutes(profile.lunchTime);
  const medication = timeMinutes(profile.medicationTime);
  if (lunch + 45 > 1440 || medication + 10 > 1440)
    ctx.addIssue({ code: "custom", message: "Protected routines must end before midnight." });
  if (lunch < medication + 10 && medication < lunch + 45)
    ctx.addIssue({ code: "custom", message: "Choose lunch and medication times that do not overlap." });
});
export type PersonalProfile = z.infer<typeof profileSchema>;
export const studentProfile: PersonalProfile = {
  id: "student-demo", name: "Alex Morgan", email: "student@example.com",
  chronotype: "Balanced", lunchTime: "13:00", medicationTime: "09:00",
};
export const demoSessionKey = "velmore.demo-session";
export const profileCacheKey = "velmore.active-profile";

export function readProfile(value: string | null): PersonalProfile | null {
  try {
    const parsed = profileSchema.safeParse(JSON.parse(value ?? "null"));
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}

// Only the explicitly selected profile fields are cached; never credentials.
export function serializeProfile(profile: PersonalProfile) {
  return JSON.stringify(profileSchema.parse(profile));
}

export function createStartingSchedule(profile: PersonalProfile): PlannerEvent[] {
  const events = initialEvents.map((event) => ({ ...event }));
  const lunch = events.find((event) => event.id === "lunch");
  const medication = events.find((event) => event.id === "medication");
  const focus = events.find((event) => event.id === "deep");
  if (!lunch || !medication || !focus) return events;
  lunch.start = timeMinutes(profile.lunchTime);
  medication.start = timeMinutes(profile.medicationTime);
  focus.start = { "Morning Peak": 540, Balanced: 900, "Night Owl": 1200 }[profile.chronotype];
  const occupied = [lunch, medication];
  // Profile-selected routines win; place the other starting events around them.
  for (const event of events.filter((item) => item !== lunch && item !== medication).sort((a, b) => a.start - b.start)) {
    while (occupied.some((other) => overlaps(event, other))) {
      const conflict = occupied.find((other) => overlaps(event, other));
      if (!conflict) break;
      event.start = conflict.start + conflict.duration + (event.flexible ? 15 : 0);
    }
    if (event.start + event.duration > 1440) {
      event.start = 0;
      while (occupied.some((other) => overlaps(event, other))) event.start += 15;
    }
    occupied.push(event);
  }
  return events.sort((a, b) => a.start - b.start);
}