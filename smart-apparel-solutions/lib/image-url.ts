export const FALLBACK_IMAGE_URL = "/images/logo/smart-apperal-logo.png";

export function getPublicImageUrl(path: string | null | undefined): string {
  if (!path) return FALLBACK_IMAGE_URL;
  if (/^(https?:|data:|blob:)/i.test(path) || path.startsWith("/")) return path;

  const baseUrl = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/rest\/v1$/, "");
  if (!baseUrl) return FALLBACK_IMAGE_URL;

  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return `${baseUrl}/storage/v1/object/public/website-images/${encodedPath}`;
}

export function resolveImageUrl(
  path: string | null | undefined,
  legacyUrl?: string | null,
): string {
  if (path) return getPublicImageUrl(path);
  return legacyUrl || FALLBACK_IMAGE_URL;
}
