"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createBookingForListing, lagosTodayIso, normalizePhone, updateBookingOptions } from "@/lib/bookings";
import { computePerks, FREE_LISTING_LIMIT, ownerPerks } from "@/lib/growth";
import { notifyFinanceLead, notifyNewBooking, notifyNewListing } from "@/lib/notify";
import { parseNairaToKobo } from "@/lib/pricing";
import { normalizeMarketerCode, REF_COOKIE } from "@/lib/referral";
import { getStore } from "@/lib/store";
import type { CoverTier } from "@/lib/types";

export type FormState = { error?: string; ok?: boolean; message?: string };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
const cover = (fd: FormData): CoverTier | undefined => {
  const v = str(fd, "coverTier");
  return v === "none" || v === "standard" || v === "premium" ? v : undefined;
};

export async function requestBooking(_prev: FormState, fd: FormData): Promise<FormState> {
  const store = getStore();
  const listing = await store.getListing(Number(str(fd, "listingId")));
  if (!listing || listing.status !== "active") return { error: "This listing is no longer available." };

  const renterName = str(fd, "name");
  const phone = normalizePhone(str(fd, "phone"));
  const email = str(fd, "email");
  const startDate = str(fd, "startDate");
  const days = Number(str(fd, "days"));

  if (renterName.length < 2) return { error: "Please enter your name." };
  if (!phone) return { error: "Please enter a valid Nigerian phone number, e.g. 0803 123 4567." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "That email address doesn't look right." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || startDate < lagosTodayIso()) return { error: "Pick a start date from today onwards." };
  if (!Number.isInteger(days) || days < 1 || days > 365) return { error: "Number of days must be between 1 and 365." };

  const booking = await createBookingForListing(store, listing, {
    renterName,
    renterPhone: phone,
    renterEmail: email || null,
    siteAddress: str(fd, "siteAddress"),
    startDate,
    days,
    withOperator: bool(fd, "withOperator"),
    wantsDelivery: bool(fd, "wantsDelivery"),
    damageWaiver: bool(fd, "damageWaiver"),
    coverTier: cover(fd),
    channel: "web",
    marketerCode: normalizeMarketerCode((await cookies()).get(REF_COOKIE)?.value),
  });
  await notifyNewBooking(booking, listing);
  redirect(`/bookings/${booking.reference}`);
}

export async function changeBookingOptions(fd: FormData): Promise<void> {
  const reference = str(fd, "reference");
  await updateBookingOptions(getStore(), reference, {
    withOperator: bool(fd, "withOperator"),
    damageWaiver: bool(fd, "damageWaiver"),
    coverTier: cover(fd),
    siteAddress: str(fd, "siteAddress") || undefined,
    renterEmail: str(fd, "email") || undefined,
  });
  redirect(`/bookings/${reference}`);
}

export async function submitListing(_prev: FormState, fd: FormData): Promise<FormState> {
  const store = getStore();
  const name = str(fd, "ownerName");
  const phone = normalizePhone(str(fd, "phone"));
  const category = await store.getCategory(str(fd, "category"));
  const title = str(fd, "title");
  const area = str(fd, "area");
  const daily = parseNairaToKobo(str(fd, "dailyRate"));
  const valueRaw = str(fd, "equipmentValue");
  const value = valueRaw ? parseNairaToKobo(valueRaw) : 0;
  const operator = bool(fd, "operatorAvailable");
  const operatorRaw = str(fd, "operatorRate");
  const operatorDaily = operator && operatorRaw ? parseNairaToKobo(operatorRaw) : 0;

  if (name.length < 2) return { error: "Please enter your name." };
  if (!phone) return { error: "Please enter a valid Nigerian phone number." };
  if (!category) return { error: "Choose a category." };
  if (title.length < 4) return { error: "Give the equipment a short title, e.g. \"CAT 320D excavator\"." };
  if (area.length < 2) return { error: "Where in Lagos is the equipment kept?" };
  if (!daily) return { error: "Enter a daily rate in naira, e.g. 290,000." };
  if (value === null) return { error: "Enter the approximate equipment value in naira, or leave it blank." };
  if (operatorDaily === null) return { error: "Enter the operator's daily rate in naira." };
  const typedCode = str(fd, "marketerCode");
  const marketerCode = normalizeMarketerCode(typedCode || (await cookies()).get(REF_COOKIE)?.value);
  if (typedCode && !marketerCode) return { error: "The marketer code should be letters and numbers only, e.g. LEKKI1." };

  // Free owners can list a few machines; Owner Pro and Fleet are unlimited.
  const existingOwner = await store.getOwnerByPhone(phone);
  if (existingOwner) {
    const plan = ownerPerks(computePerks(await store.listPromotions({ ownerId: existingOwner.id })), existingOwner.id).plan;
    const theirs = (await store.listAllListings()).filter((l) => l.owner_id === existingOwner.id && l.status !== "paused");
    if (plan === "free" && theirs.length >= FREE_LISTING_LIMIT) {
      return {
        error: `Free accounts can list ${FREE_LISTING_LIMIT} machines and you already have ${theirs.length}. Owner Pro (see /grow) lists unlimited machines at a lower commission. Message us on WhatsApp to upgrade.`,
      };
    }
  }

  const listing = await store.createListing({
    owner: { name, business_name: str(fd, "business") || undefined, phone, email: str(fd, "email") || undefined },
    category_slug: category.slug,
    title,
    description: str(fd, "description"),
    area,
    daily_rate_kobo: daily,
    equipment_value_kobo: value,
    operator_available: operator,
    operator_daily_kobo: operatorDaily,
    delivery_available: bool(fd, "deliveryAvailable"),
    marketer_code: marketerCode,
    source: "web",
  });
  await notifyNewListing(listing, phone);
  return {
    ok: true,
    message: `Thanks! "${listing.title}" is in review. We'll WhatsApp you on ${phone} to verify it, usually within one working day.`,
  };
}

const FINANCE_KINDS = ["lease_to_own", "loan", "refinance"] as const;

/** Financing and lease-to-own requests, passed to partner banks and lessors for a referral fee. */
export async function submitFinanceLead(_prev: FormState, fd: FormData): Promise<FormState> {
  const store = getStore();
  const name = str(fd, "name");
  const phone = normalizePhone(str(fd, "phone"));
  const email = str(fd, "email");
  const equipment = str(fd, "equipment");
  const kind = str(fd, "kind") as (typeof FINANCE_KINDS)[number];
  const amountRaw = str(fd, "amount");
  const amount = amountRaw ? parseNairaToKobo(amountRaw) : null;
  if (name.length < 2) return { error: "Please enter your name." };
  if (!phone) return { error: "Please enter a valid Nigerian phone number." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "That email address doesn't look right." };
  if (!FINANCE_KINDS.includes(kind)) return { error: "Choose what kind of financing you need." };
  if (equipment.length < 3) return { error: "Tell us which machine, e.g. \"CAT 320 excavator\"." };
  if (amountRaw && !amount) return { error: "Enter the amount in naira, e.g. 45,000,000 or 45m." };
  const owner = await store.getOwnerByPhone(phone);
  try {
    const lead = await store.createFinanceLead({
      name, phone, email: email || null, business_name: str(fd, "business") || null, kind, equipment,
      amount_kobo: amount, timeline: str(fd, "timeline") || null, owner_id: owner?.id ?? null,
    });
    await notifyFinanceLead(lead);
  } catch (err) {
    console.error(err);
    return { error: "We couldn't save that just now. Please message us on WhatsApp instead." };
  }
  return { ok: true, message: `Thanks ${name.split(" ")[0]}. A PrimeMach advisor will WhatsApp you on +${phone} within two working days.` };
}
