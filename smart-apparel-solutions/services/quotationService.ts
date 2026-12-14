import { apiFetch } from "@/lib/api/client";
import type { ApiResponse } from "@/types";

export type QuotationItemRecord = {
  quotation_item_id?: string | number;
  item_id: string | number;
  item_name: string;
  quantity: number;
  snapshot_unit_price: number;
};

export type QuotationRecord = {
  quotation_id: string | number;
  reference: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  notes?: string | null;
  status?: string;
  created_at?: string;
  quotation_items?: QuotationItemRecord[];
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

export async function listQuotations(): Promise<QuotationRecord[]> {
  const result = await apiFetch<ApiResponse<QuotationRecord[]>>("/quotations", {
    cache: "no-store",
  });
  if (!result.success || !Array.isArray(result.data)) {
    throw new Error("Unable to load your quotations.");
  }
  return result.data;
}
