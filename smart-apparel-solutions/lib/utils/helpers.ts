export function formatCurrency(
  amount: number,
  currency = "LKR",
  language: "en" | "si" | "ta" = "en"
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;

  const formatted = new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(safeAmount));

  if (currency === "Rs." || currency === "LKR") {
    if (language === "si") return `රු. ${formatted}`;
    if (language === "ta") return `ரூ. ${formatted}`;
    return currency === "Rs."
      ? `Rs. ${formatted}`
      : `LKR ${formatted}`;
  }

  return `${currency} ${formatted}`;
}