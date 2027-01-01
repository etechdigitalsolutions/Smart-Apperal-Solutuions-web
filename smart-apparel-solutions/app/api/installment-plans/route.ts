import { NextResponse } from "next/server";
import type {
  PublicInstallmentProduct,
  PublicInstallmentTier,
} from "@/types";
import { isSupabaseConfigured, supabaseFetch } from "@/lib/supabase-server";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function toPublicTier(value: unknown): PublicInstallmentTier | null {
  if (!isRecord(value)) return null;
  if (
    !isFiniteNumber(value.months) ||
    !isFiniteNumber(value.discount_percent) ||
    !isFiniteNumber(value.discount_amount) ||
    !isFiniteNumber(value.net_total) ||
    !isFiniteNumber(value.down_payment) ||
    !isFiniteNumber(value.financed_amount) ||
    !isFiniteNumber(value.monthly_amount)
  ) {
    return null;
  }

  return {
    months: value.months,
    discount_percent: value.discount_percent,
    discount_amount: value.discount_amount,
    net_total: value.net_total,
    down_payment: value.down_payment,
    financed_amount: value.financed_amount,
    monthly_amount: value.monthly_amount,
  };
}

function toPublicPlan(value: unknown): PublicInstallmentProduct | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.item_id !== "string" ||
    typeof value.item_code !== "string" ||
    typeof value.name !== "string" ||
    !isNullableString(value.category_name) ||
    !isNullableString(value.image_url) ||
    !isFiniteNumber(value.available_qty) ||
    !isFiniteNumber(value.retail_price) ||
    !isFiniteNumber(value.max_months) ||
    !isFiniteNumber(value.min_down_payment_percent) ||
    !isFiniteNumber(value.display_order) ||
    !Array.isArray(value.tiers)
  ) {
    return null;
  }

  const tiers: PublicInstallmentTier[] = [];
  for (const tier of value.tiers) {
    const publicTier = toPublicTier(tier);
    if (!publicTier) return null;
    tiers.push(publicTier);
  }

  return {
    item_id: value.item_id,
    item_code: value.item_code,
    name: value.name,
    category_name: value.category_name,
    image_url: value.image_url,
    available_qty: value.available_qty,
    retail_price: value.retail_price,
    max_months: value.max_months,
    min_down_payment_percent: value.min_down_payment_percent,
    display_order: value.display_order,
    tiers,
  };
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { success: false, data: [], message: "Supabase is not configured." },
      { status: 503 },
    );
  }

  const upstream = await supabaseFetch(
    "/rpc/get_public_installment_plans",
    {
      method: "POST",
      body: "{}",
    },
  );
  if (!upstream.ok) {
    return NextResponse.json(
      { success: false, data: [], message: "Unable to load installment plans." },
      { status: upstream.status },
    );
  }

  const responseBody: unknown = await upstream.json();
  if (!Array.isArray(responseBody)) {
    return NextResponse.json(
      { success: false, data: [], message: "Invalid installment plans response." },
      { status: 502 },
    );
  }

  const plans: PublicInstallmentProduct[] = [];
  for (const plan of responseBody) {
    const publicPlan = toPublicPlan(plan);
    if (!publicPlan) {
      return NextResponse.json(
        { success: false, data: [], message: "Invalid installment plans response." },
        { status: 502 },
      );
    }
    plans.push(publicPlan);
  }

  return NextResponse.json({
    success: true,
    data: plans,
  });
}
