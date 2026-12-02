import { describe, expect, it } from "vitest";
import { initialEvents, isProtected, removeEvent, replan, overlaps, calculateBurnoutRisk, type PlannerEvent } from "./planner";
describe("Velmore health guardrails", () => {
  it("preloads the seven requested events at their specified times", () => {
    expect(initialEvents.map((e) => e.start)).toEqual([480, 540, 600, 780, 900, 1050, 1200]);
  });
  it("prevents deletion of meals", () => {
    expect(removeEvent(initialEvents, "lunch").some((e) => e.id === "lunch")).toBe(true);
  });
  it("prevents deletion of medication", () => {
    expect(removeEvent(initialEvents, "medication").some((e) => e.id === "medication")).toBe(true);
  });
  it("allows deletion of an unprotected meeting", () => {
    expect(removeEvent(initialEvents, "sync").some((e) => e.id === "sync")).toBe(false);
  });
  it("adds a one-hour meeting at 1 PM and preserves a full lunch", () => {
    const { events } = replan(initialEvents, "Medium", "meeting");
    expect(events.find((e) => e.id === "sudden-780")).toMatchObject({ start: 780, duration: 60 });
    expect(events.find((e) => e.id === "lunch")).toMatchObject({ start: 840, duration: 45 });
  });
  it("keeps medication at 9 AM across all disruptions", () => {
    for (const d of ["meeting", "fatigue", "meal", "voice", "energy"] as const)
      expect(
        replan(initialEvents, "Low", d).events.find((e) => e.id === "medication"),
      ).toMatchObject({ start: 540, duration: 10 });
  });
  it("shortens movement to 20 minutes for low energy", () => {
    expect(
      replan(initialEvents, "Low", "fatigue").events.find((e) => e.id === "workout"),
    ).toMatchObject({ duration: 20, title: "Light walk & reset" });
  });
  it("retains every health guardrail after a meal delay", () => {
    const result = replan(initialEvents, "Medium", "meal");
    expect(result.events.filter(isProtected)).toHaveLength(4);
    expect(result.events.find((e) => e.id === "lunch")?.start).toBe(810);
  });
  it("avoids flexible task collisions after the 5 PM voice meeting", () => {
    const { events } = replan(initialEvents, "Low", "voice");
    const meeting = events.find((e) => e.id === "sudden-1020");
    const workout = events.find((e) => e.id === "workout");
    expect(meeting).toMatchObject({ start: 1020, duration: 60 });
    expect(workout).toBeDefined();
    if (!meeting || !workout) throw new Error("Missing events");
    expect(overlaps(meeting, workout)).toBe(false);
  });
});
describe("illustrative burnout risk", () => {
  const work = (id: string, start: number, duration: number): PlannerEvent => ({ id, start, duration, title: id, category: "Meeting" });
  it("uses consecutive work hours, not daily work totals", () => {
    const consecutive = [work("a", 600, 60), work("b", 660, 120)];
    expect(calculateBurnoutRisk(consecutive, "High", 0)).toMatchObject({ percentage: 30, longestWorkMinutes: 180 });
    expect(calculateBurnoutRisk([work("a", 600, 60), work("b", 675, 120)], "High", 0)).toMatchObject({ percentage: 20, longestWorkMinutes: 120 });
  });
  it("merges overlapping work without counting minutes twice", () => {
    expect(calculateBurnoutRisk([work("a", 600, 120), work("b", 660, 120)], "High", 0).longestWorkMinutes).toBe(180);
  });
  it("only counts work, not meal, medication, or movement time", () => {
    expect(calculateBurnoutRisk(initialEvents.filter(isProtected), "High", 0).percentage).toBe(0);
    expect(calculateBurnoutRisk([{ id: "walk", title: "Walk", start: 600, duration: 120, category: "Workout" }], "High", 0).percentage).toBe(0);
  });
  it("adds 15 points for each reported skipped meal", () => {
    expect(calculateBurnoutRisk(initialEvents, "Medium", 0).percentage).toBe(25);
    expect(calculateBurnoutRisk(initialEvents, "Medium", 1).percentage).toBe(40);
    expect(calculateBurnoutRisk(initialEvents, "Medium", 2).percentage).toBe(55);
  });
  it("uses current reported energy", () => {
    expect(calculateBurnoutRisk(initialEvents, "High", 0).percentage).toBe(15);
    expect(calculateBurnoutRisk(initialEvents, "Low", 0).percentage).toBe(40);
  });
  it("recalculates after adding, deleting, proposing, accepting, or reverting work", () => {
    const added = [...initialEvents, work("extra", 990, 60)];
    expect(calculateBurnoutRisk(added, "Medium", 0).percentage).toBe(35);
    expect(calculateBurnoutRisk(removeEvent(added, "extra"), "Medium", 0).percentage).toBe(25);
    const proposal = replan(initialEvents, "Low", "fatigue").events;
    expect(calculateBurnoutRisk(proposal, "Low", 0).percentage).toBe(35);
    expect(calculateBurnoutRisk(initialEvents, "Medium", 0).percentage).toBe(25);
  });
  it("bounds the estimate and sanitizes skipped-meal reports", () => {
    expect(calculateBurnoutRisk([work("long", 0, 720)], "Low", 3).percentage).toBe(100);
    expect(calculateBurnoutRisk([], "High", -1).percentage).toBe(0);
    expect(calculateBurnoutRisk([], "High", Number.NaN).percentage).toBe(0);
    expect(calculateBurnoutRisk([], "High", 99).percentage).toBe(45);
  });
});
describe("voice check-ins", () => {
  it("reads a 4 PM meeting and exhaustion", async () => {
    const { parseCheckIn } = await import("./planner");
    expect(parseCheckIn("I have a sudden 4 PM meeting and feel exhausted")).toEqual({ meetingStart: 960, energy: "Low", mealLate: false });
  });
  it("adds the meeting, keeps meds fixed, and moves flexible work off it", async () => {
    const { applyCheckIn } = await import("./planner");
    const r = applyCheckIn(initialEvents, "Medium", "I have a sudden 4 PM meeting and feel exhausted");
    const meeting = r.events.find((e) => e.id === "voice-960");
    expect(meeting).toMatchObject({ start: 960, duration: 60 });
    expect(r.events.find((e) => e.id === "medication")).toMatchObject({ start: 540 });
    expect(r.events.filter(isProtected)).toHaveLength(4);
    for (const e of r.events.filter((x) => x.flexible)) expect(overlaps(e, meeting!)).toBe(false);
  });
});
