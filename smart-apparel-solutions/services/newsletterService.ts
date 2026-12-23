import { apiFetch } from "@/lib/api/client";

interface NewsletterSubscriptionResponse {
  success: boolean;
  alreadySubscribed?: boolean;
  message?: string;
}

export async function subscribeToNewsletter(email: string): Promise<boolean> {
  const result = await apiFetch<NewsletterSubscriptionResponse>("/newsletter", {
    method: "POST",
    body: JSON.stringify({ email }),
    cache: "no-store",
  });
  if (!result.success) {
    throw new Error(
      result.message || "Unable to subscribe right now. Please try again.",
    );
  }
  return result.alreadySubscribed === true;
}
