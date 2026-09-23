/** Keep users signed in for ~90 days until explicit logout. */
export const SESSION_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 90;

function sessionCookieSecure() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");
}

export function applyLongLivedSessionCookieOptions(
  cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]
) {
  const secure = sessionCookieSecure();
  return cookiesToSet.map(({ name, value, options }) => ({
    name,
    value,
    options: {
      ...options,
      maxAge: SESSION_COOKIE_MAX_AGE_SECONDS,
      sameSite: "lax" as const,
      // Lightsail is HTTP (IP). Do not keep Secure cookies that the browser would drop.
      secure,
    },
  }));
}
