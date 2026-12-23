import { apiFetch } from "@/lib/api/client";
import type { ApiResponse } from "@/types";

export type CreditApplicationStatus =
  | "Pending"
  | "Under Review"
  | "Approved"
  | "Rejected";

export type CreditApplication = {
  application_id: string;
  website_customer_id: string | number;
  requested_credit_limit: number | string;
  business_name: string | null;
  business_registration_number: string | null;
  contact_person: string;
  contact_number: string;
  email: string;
  business_address: string;
  reason: string;
  additional_information: string | null;
  status: CreditApplicationStatus;
  created_at: string;
};

export type CreditApplicationSubmission = {
  requestedCreditLimit: number;
  businessName?: string;
  businessRegistrationNumber?: string;
  contactPerson: string;
  contactNumber: string;
  businessAddress: string;
  reason: string;
  additionalInformation?: string;
};

const ENDPOINT = "/account/credit-applications";

export async function submitCreditApplication(
  application: CreditApplicationSubmission,
): Promise<CreditApplication> {
  const result = await apiFetch<ApiResponse<CreditApplication>>(ENDPOINT, {
    method: "POST",
    body: JSON.stringify(application),
    cache: "no-store",
  });
  if (!result.success || !result.data) {
    throw new Error(result.message || "Unable to submit your application.");
  }
  return result.data;
}

export async function getMyCreditApplications(): Promise<CreditApplication[]> {
  const result = await apiFetch<ApiResponse<CreditApplication[]>>(ENDPOINT, {
    cache: "no-store",
  });
  if (!result.success || !Array.isArray(result.data)) {
    throw new Error(result.message || "Unable to load your applications.");
  }
  return result.data;
}

export async function getMyCreditApplicationById(
  applicationId: string,
): Promise<CreditApplication> {
  const query = new URLSearchParams({ id: applicationId });
  const result = await apiFetch<ApiResponse<CreditApplication>>(
    `${ENDPOINT}?${query}`,
    { cache: "no-store" },
  );
  if (!result.success || !result.data) {
    throw new Error(result.message || "Unable to load this application.");
  }
  return result.data;
}
