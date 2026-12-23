import { apiFetch } from "@/lib/api/client";
import type { ApiResponse } from "@/types";

export type InquiryImageRecord = {
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  signed_url?: string;
};

export type InquiryRecord = {
  inquiry_id: string | number;
  reference: string;
  inquiry_type: string;
  website_customer_id: string | number;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  model: string | null;
  message: string;
  status?: string;
  admin_notes?: string | null;
  created_at: string;
  inquiry_images?: InquiryImageRecord[];
};

export type InquiryType =
  | "General"
  | "Service & Repair"
  | "Mahamu Workshop Inquiry";

export type MahamuWorkshopInquirySubmission = {
  reference: string;
  name: string;
  email: string;
  phone: string;
  message: string;
};

export type ServiceInquirySubmission = {
  inquiryType: InquiryType;
  reference: string;
  name: string;
  email: string;
  phone: string;
  model: string;
  message: string;
  images: File[];
};

export async function submitServiceInquiry(
  submission: ServiceInquirySubmission,
): Promise<InquiryRecord> {
  const body = new FormData();
  body.set("inquiryType", submission.inquiryType);
  body.set("reference", submission.reference);
  body.set("name", submission.name);
  body.set("email", submission.email);
  body.set("phone", submission.phone);
  body.set("model", submission.model);
  body.set("message", submission.message);
  submission.images.forEach((image) => body.append("images", image));

  const result = await apiFetch<ApiResponse<InquiryRecord>>("/inquiries", {
    method: "POST",
    body,
    cache: "no-store",
  });
  if (!result.success || !result.data) {
    throw new Error(result.message || "Unable to submit your inquiry.");
  }
  return result.data;
}

export async function submitMahamuWorkshopInquiry(
  submission: MahamuWorkshopInquirySubmission,
): Promise<InquiryRecord> {
  const result = await apiFetch<ApiResponse<InquiryRecord>>("/inquiries", {
    method: "POST",
    headers: { Accept: "application/json" },
    body: JSON.stringify({
      inquiryType: "Mahamu Workshop Inquiry",
      reference: submission.reference,
      name: submission.name,
      phone: submission.phone,
      email: submission.email,
      model: "",
      message: submission.message,
    }),
    cache: "no-store",
  });
  if (!result.success || !result.data) {
    throw new Error(result.message || "Unable to submit your workshop inquiry.");
  }
  return result.data;
}

export async function listInquiries(): Promise<InquiryRecord[]> {
  const result = await apiFetch<ApiResponse<InquiryRecord[]>>("/inquiries", {
    cache: "no-store",
  });
  if (!result.success || !Array.isArray(result.data)) {
    throw new Error(result.message || "Unable to load inquiries.");
  }
  return result.data;
}

export async function updateInquiry(
  inquiryId: string | number,
  update: { status?: string; admin_notes?: string },
): Promise<InquiryRecord> {
  const result = await apiFetch<ApiResponse<InquiryRecord>>(
    `/inquiries/${encodeURIComponent(String(inquiryId))}`,
    {
      method: "PATCH",
      body: JSON.stringify(update),
      cache: "no-store",
    },
  );
  if (!result.success || !result.data) {
    throw new Error(result.message || "Unable to update the inquiry.");
  }
  return result.data;
}

export async function getInquiryImageUrl(storagePath: string): Promise<string> {
  const query = new URLSearchParams({ path: storagePath });
  const result = await apiFetch<ApiResponse<{ signed_url: string }>>(
    `/images/signed-url?${query}`,
    { cache: "no-store" },
  );
  if (!result.success || !result.data?.signed_url) {
    throw new Error(result.message || "Unable to open the image.");
  }
  return result.data.signed_url;
}
