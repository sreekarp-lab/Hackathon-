import { describe, expect, it } from "vitest";
import { initialEvents, isProtected, overlaps } from "./planner";
import { buildIcs, energyFromSleep, mergeImported, parseHealthCsv, parseIcs, pickDay, SAMPLE_HEALTH_CSV, SAMPLE_STUDENT_ICS, summarizeHealth } from "./device-sync";

describe("calendar import", () => {
  it("parses real event titles and times, including folded lines and all-day skips", () => {
    const ics = "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;TZID=America/New_York:20261201T140000\r\nDTEND;TZID=America/New_York:20261201T143000\r\nSUMMARY:Team stand\r\n up\\, weekly\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20261201\r\nSUMMARY:Holiday\r\nEND:VEVENT\r\nEND:VCALENDAR";
    expect(parseIcs(ics)).toEqual([{ title: "Team standup, weekly", date: "20261201", start: 840, duration: 30 }]);
  });
  it("rejects non-calendar files", () => {
    expect(() => parseIcs("hello")).toThrow();
  });
  it("keeps meals and medication locked; medication never moves", () => {
    const merged = mergeImported(initialEvents, pickDay(parseIcs(SAMPLE_STUDENT_ICS)).events);
    expect(merged.filter(isProtected)).toHaveLength(4);
    expect(merged.find((e) => e.id === "medication")).toMatchObject({ start: 540, duration: 10 });
    const lunch = merged.find((e) => e.id === "lunch")!;
    expect(lunch.duration).toBe(45);
    for (const e of merged.filter((e) => e.category === "Meeting")) expect(overlaps(e, lunch)).toBe(false);
    expect(merged.some((e) => e.title === "Chemistry Lab")).toBe(true);
    expect(merged.some((e) => e.id === "sync")).toBe(false);
  });
  it("exports a schedule that re-imports to the same times", () => {
    const back = parseIcs(buildIcs(initialEvents));
    expect(back.map((e) => [e.start, e.duration])).toEqual(initialEvents.map((e) => [e.start, e.duration]));
  });
});

describe("health import", () => {
  it("maps sleep under 6 hours to Low energy", () => {
    expect(energyFromSleep(5.9)).toBe("Low");
    expect(energyFromSleep(6)).toBe("Medium");
    expect(energyFromSleep(7.5)).toBe("High");
  });
  it("calculates real averages and uses the latest day", () => {
    const s = summarizeHealth(parseHealthCsv(SAMPLE_HEALTH_CSV));
    expect(s.latest.date).toBe("2026-12-01");
    expect(s.energy).toBe("Low");
    expect(s.avgSleep).toBeCloseTo(48.1 / 7);
  });
  it("requires the expected columns", () => {
    expect(() => parseHealthCsv("Date,Steps\n2026-12-01,10")).toThrow();
  });
});
