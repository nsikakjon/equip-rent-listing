import { NextResponse, type NextRequest } from "next/server";
import { isMarketerPayoutReference, settleMarketerPayout } from "@/lib/marketer-payouts";
import { notifyMarketerPaid, notifyPaid } from "@/lib/notify";
import { confirmPaystackPayment } from "@/lib/payments";
import { isValidPaystackSignature, paystackConfigured } from "@/lib/paystack";
import { confirmPromotionPayment, isPromotionReference } from "@/lib/promotions";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!paystackConfigured()) return new NextResponse("Paystack not configured", { status: 500 });
  const raw = await req.text();
  if (!isValidPaystackSignature(raw, req.headers.get("x-paystack-signature"))) {
    return new NextResponse("Invalid signature", { status: 401 });
  }
  const event = JSON.parse(raw) as { event: string; data?: { reference?: string; transfer_code?: string; reason?: string } };
  const ref = event.data?.reference;
  if (event.event.startsWith("transfer.") && ref && isMarketerPayoutReference(ref)) {
    const status = event.event === "transfer.success" ? "success" : event.event === "transfer.reversed" ? "reversed" : event.event === "transfer.failed" ? "failed" : null;
    if (status) {
      await settleMarketerPayout(getStore(), ref, status, {
        transferCode: event.data?.transfer_code,
        reason: status === "success" ? undefined : `Paystack: ${event.event}${event.data?.reason ? ` (${event.data.reason})` : ""}`,
        onPaid: notifyMarketerPaid,
      });
    }
  } else if (event.event === "charge.success" && event.data?.reference && isPromotionReference(event.data.reference)) {
    await confirmPromotionPayment(getStore(), event.data.reference);
  } else if (event.event === "charge.success" && event.data?.reference) {
    const store = getStore();
    const before = await store.getBookingByReference(event.data.reference.replace(/-[A-Z0-9]+$/, ""));
    const booking = await confirmPaystackPayment(store, event.data.reference);
    if (booking?.status === "paid" && before?.status !== "paid") {
      await notifyPaid(booking, await store.getListing(booking.listing_id));
    }
  }
  return NextResponse.json({ ok: true });
}
