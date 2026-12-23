import { beforeEach, describe, expect, it, vi } from "vitest";

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));

vi.mock("@/lib/api/client", () => ({ apiFetch }));

import { submitMahamuWorkshopInquiry } from "./inquiryService";

describe("submitMahamuWorkshopInquiry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("posts the specified Mahamu JSON payload to the existing inquiries endpoint", async () => {
    const inquiry = { inquiry_id: 1, reference: "INQ-20261222-EXAMPLE" };
    apiFetch.mockResolvedValue({ success: true, data: inquiry });

    await expect(
      submitMahamuWorkshopInquiry({
        reference: "INQ-20261222-0123456789ABCDEF0123456789ABCDEF",
        name: "Test Customer",
        phone: "0771234567",
        email: "customer@example.test",
        message: "We need help planning a workshop.",
      }),
    ).resolves.toBe(inquiry);

    expect(apiFetch).toHaveBeenCalledWith(
      "/inquiries",
      expect.objectContaining({
        method: "POST",
        headers: { Accept: "application/json" },
        body: JSON.stringify({
          inquiryType: "Mahamu Workshop Inquiry",
          reference: "INQ-20261222-0123456789ABCDEF0123456789ABCDEF",
          name: "Test Customer",
          phone: "0771234567",
          email: "customer@example.test",
          model: "",
          message: "We need help planning a workshop.",
        }),
        cache: "no-store",
      }),
    );
  });
});
