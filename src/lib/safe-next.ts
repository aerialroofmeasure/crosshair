/**
 * Turn an arbitrary post-login `next` target into a safe in-app destination.
 *
 * Guards against:
 *  - open redirects (external or protocol-relative URLs like //evil.com)
 *  - 404 landings from auth-page guesses (e.g. typing /admin/login, which
 *    isn't a real route — the only sign-in page is /login)
 *
 * Auth-page guesses under a known area resolve to that area's home so an
 * admin/employee still lands somewhere useful; anything else unusable falls
 * back to the customer dashboard.
 */
const AUTH_SEGMENTS = new Set(["login", "signup", "forgot-password", "reset-password"]);

export const DEFAULT_NEXT = "/portal/dashboard";

export function safeNext(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_NEXT;

  // Must be a root-relative path — never a protocol-relative or absolute URL.
  if (!raw.startsWith("/") || raw.startsWith("//")) return DEFAULT_NEXT;

  const path = raw.split(/[?#]/)[0];
  const segments = path.split("/").filter(Boolean);

  // A guessed auth URL under an area (e.g. /admin/login) → send them to the
  // area's real home instead of a page that doesn't exist.
  if (segments.some((s) => AUTH_SEGMENTS.has(s))) {
    if (segments[0] === "admin") return "/admin";
    if (segments[0] === "employee") return "/employee";
    return DEFAULT_NEXT;
  }

  return raw;
}
