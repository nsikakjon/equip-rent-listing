/** Short-lived cookie holding the OAuth state and where to go afterwards. */
export const OAUTH_COOKIE = "pm_oauth";

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export interface GoogleProfile {
  email: string;
  name?: string;
}

/**
 * Reads the ID token Google returned from our own server-to-server code exchange (over TLS,
 * authenticated with the client secret), so its signature doesn't need checking again.
 * We still check who it was issued to, by whom, and that the email is verified.
 */
export function profileFromIdToken(idToken: string, clientId: string, now = Date.now()): GoogleProfile | null {
  const part = idToken.split(".")[1];
  if (!part) return null;
  let c: Record<string, unknown>;
  try {
    c = JSON.parse(Buffer.from(part, "base64url").toString());
  } catch {
    return null;
  }
  if (c.aud !== clientId) return null;
  if (c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com") return null;
  if (typeof c.exp !== "number" || c.exp * 1000 < now) return null;
  if (c.email_verified !== true || typeof c.email !== "string") return null;
  return { email: c.email.toLowerCase(), name: typeof c.name === "string" ? c.name : undefined };
}
