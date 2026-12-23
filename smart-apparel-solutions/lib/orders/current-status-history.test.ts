import { describe, expect, it } from "vitest";
import { getCurrentOrderStatusHistory } from "./current-status-history";

describe("getCurrentOrderStatusHistory", () => {
  it("returns only the current status with its newest timestamp, regardless of input order", () => {
    const history = getCurrentOrderStatusHistory(
      [
        { status: "shipped", created_at: "2026-12-20T10:00:00Z" },
        { status: "processing", created_at: "2026-12-21T10:00:00Z" },
        { status: "shipped", created_at: "2026-12-22T10:00:00Z" },
      ],
      "shipped",
    );

    expect(history).toEqual([
      { status: "shipped", created_at: "2026-12-22T10:00:00.000Z" },
    ]);
  });

  it("uses the authoritative current status when it has no matching history row", () => {
    expect(
      getCurrentOrderStatusHistory(
        [{ status: "processing", created_at: "2026-12-21T10:00:00Z" }],
        "delivered",
      ),
    ).toEqual([{ status: "delivered" }]);
  });

  it("does not choose between conflicting statuses with the same newest timestamp", () => {
    expect(
      getCurrentOrderStatusHistory([
        { status: "shipped", created_at: "2026-12-22T10:00:00Z" },
        { status: "delivered", created_at: "2026-12-22T10:00:00Z" },
      ]),
    ).toEqual([]);
  });
});
