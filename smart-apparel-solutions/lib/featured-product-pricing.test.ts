import { describe, expect, it } from "vitest";
import { getFeaturedProductPriceFields } from "./featured-product-pricing";

describe("getFeaturedProductPriceFields", () => {
  it("uses the promotional price and exposes the earlier price when discounted", () => {
    expect(getFeaturedProductPriceFields(54000, {
      original_price: "61999",
      promo_price: "44999",
    })).toEqual({
      activePrice: 44999,
      oldPrice: 61999,
      hasDiscount: true,
      savingsAmount: 17000,
      discountPercent: 27,
    });
  });

  it("falls back to the catalogue price when no valid promotional price exists", () => {
    expect(getFeaturedProductPriceFields(54000, {
      original_price: 61999,
      promo_price: null,
    })).toEqual({
      activePrice: 54000,
      oldPrice: null,
      hasDiscount: false,
      savingsAmount: 0,
      discountPercent: 0,
    });
  });

  it("does not show an earlier price when it is not higher than the promotion", () => {
    expect(getFeaturedProductPriceFields(54000, {
      original_price: 44999,
      promo_price: 44999,
    })).toEqual({
      activePrice: 44999,
      oldPrice: null,
      hasDiscount: false,
      savingsAmount: 0,
      discountPercent: 0,
    });
  });

  it("uses the catalogue price and shows no savings when the listed old price is lower", () => {
    expect(getFeaturedProductPriceFields(54000, {
      original_price: 40000,
      promo_price: 44999,
    })).toEqual({
      activePrice: 44999,
      oldPrice: null,
      hasDiscount: false,
      savingsAmount: 0,
      discountPercent: 0,
    });
  });
});
