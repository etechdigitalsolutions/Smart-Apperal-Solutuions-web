export type StatusClass = "pending" | "quoted" | "approved" | "rejected";

export function formatStatus(status?: string | null): string {
  const normalized = status?.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  if (!normalized) return "Pending";

  return normalized.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

export function getStatusClass(status?: string | null): StatusClass {
  const normalized = (status ?? "pending").toLowerCase().replace(/[_\s-]/g, "");

  if (["quoted", "confirmed", "processing", "inprogress"].includes(normalized)) {
    return "quoted";
  }

  if (
    ["approved", "accepted", "converted", "ready", "completed", "resolved"].includes(
      normalized,
    )
  ) {
    return "approved";
  }

  if (["rejected", "declined", "cancelled", "closed"].includes(normalized)) {
    return "rejected";
  }

  return "pending";
}
