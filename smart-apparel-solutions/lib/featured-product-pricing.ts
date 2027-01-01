type PriceValue = number | string | null;

export type FeaturedPricingRow = {
  original_price: PriceValue;
  promo_price: PriceValue;
};

function parsePositivePrice(value: PriceValue) {
  if (value === null || (typeof value === "string" && value.trim() === "")) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function getFeaturedProductPriceFields(
  cataloguePrice: number,
  item: FeaturedPricingRow,
) {
  const promoPrice = parsePositivePrice(item.promo_price);
  const originalPrice = parsePositivePrice(item.original_price);
  const activePrice = promoPrice ?? cataloguePrice;
  const hasDiscount = promoPrice !== null &&
    originalPrice !== null &&
    originalPrice > promoPrice;
  const oldPrice = hasDiscount ? originalPrice : null;
  const savingsAmount = oldPrice === null ? 0 : oldPrice - activePrice;
  const discountPercent =
    oldPrice !== null && oldPrice > 0
      ? Math.round((savingsAmount / oldPrice) * 100)
      : 0;

  return {
    activePrice,
    oldPrice,
    hasDiscount,
    savingsAmount,
    discountPercent,
  };
}
