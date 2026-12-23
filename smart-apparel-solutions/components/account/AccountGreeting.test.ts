import { describe, expect, it } from "vitest";
import { getSriLankaGreeting } from "./AccountGreeting";

describe("getSriLankaGreeting", () => {
  it.each([
    ["2026-12-23T04:59:00+05:30", "Good evening"],
    ["2026-12-23T05:00:00+05:30", "Good morning"],
    ["2026-12-23T11:59:00+05:30", "Good morning"],
    ["2026-12-23T12:00:00+05:30", "Good afternoon"],
    ["2026-12-23T16:59:00+05:30", "Good afternoon"],
    ["2026-12-23T17:00:00+05:30", "Good evening"],
    ["2026-12-23T23:53:00+05:30", "Good evening"],
  ])("returns %s as the Colombo-time greeting", (date, greeting) => {
    expect(getSriLankaGreeting(new Date(date))).toBe(greeting);
  });
});
