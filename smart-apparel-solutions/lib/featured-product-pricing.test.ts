import { describe, expect, it } from "vitest";
import { getFeaturedProductPriceFields } from "./featured-product-pricing";

describe("getFeaturedProductPriceFields", () => {
  it("uses the promotional price and exposes the earlier price when discounted", () => {
    expect(getFeaturedProductPriceFields(54000, {
      original_price: "61999",
      promo_price: "44999",
    })).toEqual({
      price: 44999,
      comparePrice: 61999,
    });
  });

  it("falls back to the catalogue price when no valid promotional price exists", () => {
    expect(getFeaturedProductPriceFields(54000, {
      original_price: 61999,
      promo_price: null,
    })).toEqual({
      price: 54000,
      comparePrice: undefined,
    });
  });

  it("does not show an earlier price when it is not higher than the promotion", () => {
    expect(getFeaturedProductPriceFields(54000, {
      original_price: 44999,
      promo_price: 44999,
    })).toEqual({
      price: 44999,
      comparePrice: undefined,
    });
  });
});
