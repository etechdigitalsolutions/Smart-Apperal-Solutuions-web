import { apiFetch } from "@/lib/api/client";
import type { ApiResponse } from "@/types";

export type QuotationItemRecord = {
  quotation_item_id?: string | number;
  item_id: string | number;
  item_name: string;
  quantity: number;
  snapshot_unit_price?: number | null;
};

export type QuotationRecord = {
  quotation_id: string | number;
  reference: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  notes?: string | null;
  status?: string;
  quoted_total?: number | null;
  admin_message?: string | null;
  created_at?: string;
  quotation_items?: QuotationItemRecord[];
};

export type UpdateQuotationRequest = {
  quotation_id: string | number;
  status: string;
  quoted_total?: number | null;
  admin_message: string;
  item_prices: Array<{
    quotation_item_id: string | number;
    snapshot_unit_price: number;
  }>;
};

export type CreateQuotationRequest = {
  name: string;
  email: string;
  phone: string;
  notes: string;
  items: Array<{ itemId: number; quantity: number }>;
};

export async function createQuotation(
  request: CreateQuotationRequest,
): Promise<QuotationRecord> {
  const result = await apiFetch<ApiResponse<QuotationRecord>>("/quotations", {
    method: "POST",
    body: JSON.stringify(request),
    cache: "no-store",
  });
  if (
    !result.success ||
    !result.data ||
    typeof result.data.reference !== "string"
  ) {
    throw new Error("Unable to submit the quotation request.");
  }
  return result.data;
}

export async function updateQuotation(
  request: UpdateQuotationRequest,
): Promise<QuotationRecord> {
  const result = await apiFetch<ApiResponse<QuotationRecord>>("/quotations", {
    method: "PATCH",
    body: JSON.stringify(request),
    cache: "no-store",
  });
  if (!result.success || !result.data) {
    throw new Error(result.message || "Unable to update the quotation.");
  }
  return result.data;
}

export async function listQuotations(): Promise<QuotationRecord[]> {
  const result = await apiFetch<ApiResponse<QuotationRecord[]>>("/quotations", {
    cache: "no-store",
  });
  if (!result.success || !Array.isArray(result.data)) {
    throw new Error("Unable to load your quotations.");
  }
  return result.data;
}
