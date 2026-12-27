import { describe, expect, it } from "vitest";
import { formatStatus, getStatusClass } from "./status";

describe("account status presentation", () => {
  it.each([
    ["pending", "pending"],
    ["confirmed", "quoted"],
    ["PROCESSING", "quoted"],
    ["in_progress", "quoted"],
    ["ready", "approved"],
    ["resolved", "approved"],
    ["completed", "approved"],
    ["cancelled", "rejected"],
    ["closed", "rejected"],
  ] as const)("maps %s to the %s badge tone", (status, expectedClass) => {
    expect(getStatusClass(status)).toBe(expectedClass);
  });

  it("formats status labels with consistent capitalization", () => {
    expect(formatStatus("In_Progress")).toBe("In Progress");
    expect(formatStatus("CANCELLED")).toBe("Cancelled");
    expect(formatStatus(" ")).toBe("Pending");
  });
});
