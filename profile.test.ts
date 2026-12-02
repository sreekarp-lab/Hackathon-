import { describe, expect, it } from "vitest";
import { createStartingSchedule, profileSchema, readProfile, serializeProfile, studentProfile } from "./profile";
import { isProtected, overlaps, removeEvent, replan } from "./planner";

describe("personal profile schedules", () => {
  it("applies the chosen lunch time and protects it from deletion", () => {
    const events = createStartingSchedule({ ...studentProfile, lunchTime: "12:15" });
    expect(removeEvent(events, "lunch").find((event) => event.id === "lunch")).toMatchObject({ start: 735, duration: 45 });
  });
  it("keeps the chosen medication time across disruptions", () => {
    const events = createStartingSchedule({ ...studentProfile, medicationTime: "08:15" });
    for (const disruption of ["meeting", "fatigue", "meal", "voice", "energy"] as const)
      expect(replan(events, "Low", disruption).events.find((event) => event.id === "medication")?.start).toBe(495);
  });
  it.each([["Morning Peak", 565], ["Balanced", 900], ["Night Owl", 1200]] as const)("places %s focus in its starting window", (chronotype, start) => {
    expect(createStartingSchedule({ ...studentProfile, chronotype }).find((event) => event.id === "deep")?.start).toBe(start);
  });
  it("retains four guardrails without starting overlaps", () => {
    const events = createStartingSchedule({ ...studentProfile, lunchTime: "15:00", medicationTime: "08:00" });
    expect(events.filter(isProtected)).toHaveLength(4);
    for (let i = 0; i < events.length; i++) for (const other of events.slice(i + 1)) {
      const event = events[i];
      if (event) expect(overlaps(event, other)).toBe(false);
    }
  });
  it("rejects overlapping protected routines", () => {
    expect(profileSchema.safeParse({ ...studentProfile, medicationTime: "13:15" }).success).toBe(false);
  });
  it("restores the profile while excluding passwords from localStorage", () => {
    const serialized = serializeProfile({ ...studentProfile, password: "not-to-store" } as typeof studentProfile);
    expect(readProfile(serialized)).toEqual(studentProfile);
    expect(JSON.parse(serialized)).not.toHaveProperty("password");
  });
  it("does not restore malformed browser data", () => {
    expect(readProfile("{invalid")).toBeNull();
    expect(readProfile('{"name":"Someone"}')).toBeNull();
  });
});