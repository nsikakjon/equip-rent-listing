/** Marketer referral codes, e.g. LEKKI1. Shared as app.primemach.ng/r/LEKKI1 or typed on the listing form. */
export const REF_COOKIE = "pm_ref";
export const REF_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // credit the marketer for 30 days after the link is opened

export function normalizeMarketerCode(raw: string | null | undefined): string | null {
  const code = String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z0-9]{2,16}$/.test(code) ? code : null;
}
