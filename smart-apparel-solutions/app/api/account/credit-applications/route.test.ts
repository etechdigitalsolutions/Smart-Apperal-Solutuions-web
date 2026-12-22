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

import { GET, POST } from "./route";

const CUSTOMER_ID = "customer-42";
const APPLICATION_ID = "9c2c3dfa-a6a2-42de-9f88-8061747be05f";

function applicationRequest(
  body: unknown,
  url = "https://store.example/api/account/credit-applications",
): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://store.example",
    },
    body: JSON.stringify(body),
  });
}

function validApplication() {
  return {
    requestedCreditLimit: 250000,
    businessName: "Sample Workshop",
    businessRegistrationNumber: "BR-1042",
    contactPerson: "Test Customer",
    contactNumber: "0771234567",
    businessAddress: "12 Main Street, Colombo",
    reason: "To purchase equipment for workshop expansion.",
    additionalInformation: "Existing customer",
  };
}

describe("customer credit applications API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isSupabaseConfigured.mockReturnValue(true);
    getCustomerSessionResult.mockResolvedValue({
      authenticated: true,
      customer: {
        accessToken: "customer-access-token",
        customerId: CUSTOMER_ID,
        email: "customer@example.test",
        id: "auth-user-42",
        name: "Test Customer",
      },
    });
  });

  it("lists only the authenticated customer's applications", async () => {
    supabaseFetch.mockResolvedValue(Response.json([]));

    const response = await GET(
      new NextRequest("https://store.example/api/account/credit-applications"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, data: [] });
    expect(supabaseFetch).toHaveBeenCalledWith(
      expect.stringContaining(`website_customer_id=eq.${CUSTOMER_ID}`),
      {},
      "customer-access-token",
    );
  });

  it("creates an application for the authenticated customer with server-owned status and email", async () => {
    const savedApplication = {
      application_id: APPLICATION_ID,
      website_customer_id: CUSTOMER_ID,
      requested_credit_limit: 250000,
      status: "Pending",
      email: "customer@example.test",
    };
    supabaseFetch
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([savedApplication], { status: 201 }));

    const response = await POST(
      applicationRequest({
        ...validApplication(),
        website_customer_id: "another-customer",
        status: "Approved",
        email: "attacker@example.test",
      }),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      success: true,
      data: savedApplication,
    });
    const insertCall = supabaseFetch.mock.calls[1];
    expect(insertCall[0]).toBe("/credit_applications");
    expect(JSON.parse(insertCall[1].body)).toMatchObject({
      website_customer_id: CUSTOMER_ID,
      status: "Pending",
      email: "customer@example.test",
      requested_credit_limit: 250000,
    });
    expect(JSON.parse(insertCall[1].body)).not.toHaveProperty("auth_user_id");
    expect(insertCall[2]).toBe("customer-access-token");
  });

  it("blocks a second active application", async () => {
    supabaseFetch.mockResolvedValueOnce(
      Response.json([{ application_id: APPLICATION_ID }]),
    );

    const response = await POST(applicationRequest(validApplication()));

    expect(response.status).toBe(409);
    expect(supabaseFetch).toHaveBeenCalledTimes(1);
  });

  it("scopes a single-application lookup to both its ID and the current customer", async () => {
    supabaseFetch.mockResolvedValue(Response.json([]));

    const response = await GET(
      new NextRequest(
        `https://store.example/api/account/credit-applications?id=${APPLICATION_ID}`,
      ),
    );

    expect(response.status).toBe(404);
    expect(supabaseFetch).toHaveBeenCalledWith(
      expect.stringContaining(`application_id=eq.${APPLICATION_ID}`),
      {},
      "customer-access-token",
    );
    expect(supabaseFetch.mock.calls[0][0]).toContain(
      `website_customer_id=eq.${CUSTOMER_ID}`,
    );
  });

  it("requires a customer session before database access", async () => {
    getCustomerSessionResult.mockResolvedValue({
      authenticated: false,
      customer: null,
    });

    const response = await POST(applicationRequest(validApplication()));

    expect(response.status).toBe(401);
    expect(supabaseFetch).not.toHaveBeenCalled();
  });

  it("rejects invalid credit limits before database access", async () => {
    const response = await POST(
      applicationRequest({
        ...validApplication(),
        requestedCreditLimit: -1,
      }),
    );

    expect(response.status).toBe(400);
    expect(supabaseFetch).not.toHaveBeenCalled();
  });
});
