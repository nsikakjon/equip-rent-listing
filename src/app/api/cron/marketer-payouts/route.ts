import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { autoPayoutsOn, runMarketerPayouts } from "@/lib/marketer-payouts";
import { notifyMarketerPaid, notifyPayoutRun } from "@/lib/notify";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * The weekly marketer payout run. A scheduler (the GitHub Action in .github/workflows,
 * or any cron service) calls it with "Authorization: Bearer <CRON_SECRET>".
 * It only sends money when MARKETER_PAYOUTS_AUTO=on; otherwise it reports what it would send.
 */
async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  const given = Buffer.from((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim());
  const want = Buffer.from(secret);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  const dryRun = !autoPayoutsOn() || req.nextUrl.searchParams.get("dry") === "1";
  const report = await runMarketerPayouts(getStore(), { trigger: "auto", dryRun, onPaid: notifyMarketerPaid });
  if (!dryRun) await notifyPayoutRun(report);
  return NextResponse.json(report);
}

export const POST = handle;
export const GET = handle;
