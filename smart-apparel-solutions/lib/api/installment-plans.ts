import { apiFetch } from "@/lib/api/client";
import type {
  ApiResponse,
  PublicInstallmentProduct,
  PublicInstallmentTier,
} from "@/types";

export async function fetchInstallmentPlans(): Promise<PublicInstallmentProduct[]> {
  const result = await apiFetch<ApiResponse<PublicInstallmentProduct[]>>(
    "/installment-plans",
    { cache: "no-store" },
  );
  if (!result.success || !Array.isArray(result.data)) {
    throw new Error(result.message || "Unable to load installment plans.");
  }
  return result.data;
}

export function getLowestMonthlyOption(
  product: PublicInstallmentProduct,
): PublicInstallmentTier | null {
  if (!product.tiers.length) return null;
  return [...product.tiers].sort(
    (first, second) => first.monthly_amount - second.monthly_amount,
  )[0];
}
