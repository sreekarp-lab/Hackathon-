import { afterEach, describe, expect, it, vi } from "vitest";
import { waitForWelcome } from "./welcome-timing";
afterEach(() => vi.useRealTimers());
describe("welcome timing", () => {
  it("holds dashboard entry for exactly two seconds", async () => {
    vi.useFakeTimers();
    let finished = false;
    const wait = waitForWelcome().then(() => { finished = true; });
    await vi.advanceTimersByTimeAsync(1999);
    expect(finished).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await wait;
    expect(finished).toBe(true);
  });
});