import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCustomerSessionResult, isSupabaseConfigured, supabaseFetch } =
  vi.hoisted(() => ({
    getCustomerSessionResult: vi.fn(),
    isSupabaseConfigured: vi.fn(),
    supabaseFetch: vi.fn(),
  }));

vi.mock("@/lib/supabase-server", () => ({
  getCustomerSessionResult,
  isSupabaseConfigured,
  supabaseFetch,
}));

vi.mock("@/lib/supabase-storage", () => ({
  deleteInquiryImage: vi.fn(),
  getInquiryStoragePath: vi.fn(),
  uploadInquiryImage: vi.fn(),
}));

import { POST } from "./route";

function inquiryRequest(inquiryType: string): NextRequest {
  const formData = new FormData();
  formData.set("inquiryType", inquiryType);
  formData.set("reference", "INQ-20261222-0123456789ABCDEF0123456789ABCDEF");
  formData.set("name", "Test Customer");
  formData.set("email", "customer@example.test");
  formData.set("phone", "0771234567");
  formData.set("model", "");
  formData.set("message", "Please contact me about your products.");

  return new NextRequest("http://localhost/api/inquiries", {
    method: "POST",
    headers: { origin: "http://localhost" },
    body: formData,
  });
}

describe("inquiry submission API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isSupabaseConfigured.mockReturnValue(true);
    getCustomerSessionResult.mockResolvedValue({
      authenticated: true,
      customer: {
        id: "auth-user-1",
        customerId: "customer-1",
        accessToken: "customer-access-token",
      },
    });
  });

  it.each([
    ["general enquiries", "General"],
    ["service and repair enquiries", "Service & Repair"],
  ])("persists the selected type for %s", async (_description, inquiryType) => {
    supabaseFetch
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([{ inquiry_id: 1 }]))
      .mockResolvedValueOnce(
        Response.json([
          {
            inquiry_id: 1,
            inquiry_type: inquiryType,
            inquiry_images: [],
          },
        ]),
      );

    const response = await POST(inquiryRequest(inquiryType));

    expect(response.status).toBe(201);
    expect(supabaseFetch).toHaveBeenNthCalledWith(
      2,
      "/inquiries",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining(`"inquiry_type":"${inquiryType}"`),
      }),
      "customer-access-token",
    );
  });

  it("rejects unsupported inquiry types before making database requests", async () => {
    const response = await POST(inquiryRequest("SERVICE_REPAIR"));

    expect(response.status).toBe(400);
    expect(supabaseFetch).not.toHaveBeenCalled();
  });
});
