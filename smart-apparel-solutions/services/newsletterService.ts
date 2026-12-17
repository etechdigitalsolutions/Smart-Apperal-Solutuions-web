export async function subscribeToNewsletter(email: string): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    throw new Error("Newsletter sign-up is temporarily unavailable.");
  }

  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/public_subscribe_newsletter`,
    {
      method: "POST",
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_email: email }),
    },
  );
  if (response.ok) return;

  const responseText = await response.text();
  let message = "";
  if (responseText) {
    try {
      const body: unknown = JSON.parse(responseText);
      if (body && typeof body === "object" && "message" in body) {
        const errorMessage = (body as { message?: unknown }).message;
        if (typeof errorMessage === "string") message = errorMessage;
      }
    } catch {
      message = "";
    }
  }
  throw new Error(message || "Unable to subscribe right now. Please try again.");
}
