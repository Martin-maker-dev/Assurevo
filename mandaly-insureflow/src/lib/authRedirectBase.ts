/**
 * Origin used for Supabase auth redirects from this SPA (sign-up email, password reset, invites, OAuth).
 * Must match Supabase Dashboard → Authentication → URL configuration → Redirect URLs (or a wildcard like http://localhost:8080/**).
 */
export function getAuthRedirectBaseUrl(): string {
  const raw = import.meta.env.VITE_AUTH_REDIRECT_BASE_URL as string | undefined;
  if (typeof raw === "string") {
    const trimmed = raw.trim().replace(/\/+$/, "");
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  return window.location.origin;
}
