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
  const hasDiscount = promoPrice !== null &&
    originalPrice !== null &&
    originalPrice > promoPrice;

  return {
    price: promoPrice ?? cataloguePrice,
    comparePrice: hasDiscount ? originalPrice : undefined,
  };
}
