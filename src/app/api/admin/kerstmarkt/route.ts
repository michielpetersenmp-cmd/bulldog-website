import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { sendVeilingParticipantMail } from "@/lib/veiling-mail";
import { getKerstmarktConfirmationTemplate } from "@/lib/kerstmarkt-mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const statuses = ["reserved","address_received","tikkie_sent","paid","shipped","cancelled","expired"] as const;

export async function PATCH(request: Request) {
  const admin = getSupabaseAdmin();
  try {
    const body = await request.json();

    if (body.type === "product") {
      const lotId = Number(body.lotId);
      const title = String(body.title || "").trim();
      const price = Number(body.price);
      const enabled = body.enabled === true;
      if (!Number.isInteger(lotId) || !title || title.length > 250 || !Number.isFinite(price) || price < 0 || price > 10000) {
        return NextResponse.json({ error: "Controleer de titel en prijs." }, { status: 400 });
      }
      const [{ data: lot }, { data: winner }] = await Promise.all([
        admin.from("veiling_test_lots").select("id,active").eq("id", lotId).maybeSingle(),
        admin.from("veiling_winners").select("lot_id").eq("lot_id", lotId).maybeSingle(),
      ]);
      if (!lot?.active || winner) return NextResponse.json({ error: "Dit artikel hoort niet bij de overgebleven kerstmarktartikelen." }, { status: 409 });

      const { error } = await admin.from("kerstmarkt_products").upsert({
        lot_id: lotId, title_override: title, price_override: price, enabled, updated_at: new Date().toISOString(),
      }, { onConflict: "lot_id" });
      if (error) throw error;
      return NextResponse.json({ ok: true, title, price, enabled });
    }

    if (body.type === "settings") {
      const enabled = body.enabled === true;
      const closesAt = new Date(String(body.closesAt || ""));
      const shippingNl = Number(body.shippingNl);
      const shippingBe = Number(body.shippingBe);
      const reservationHours = Number(body.reservationHours);
      if (Number.isNaN(closesAt.getTime()) || !Number.isFinite(shippingNl) || shippingNl < 0 || shippingNl > 1000 ||
          !Number.isFinite(shippingBe) || shippingBe < 0 || shippingBe > 1000 ||
          !Number.isInteger(reservationHours) || reservationHours < 1 || reservationHours > 168) {
        return NextResponse.json({ error: "Controleer de sluitingsdatum, verzendkosten en reserveringsduur." }, { status: 400 });
      }
      const update = {
        enabled,
        closes_at: closesAt.toISOString(),
        shipping_nl: shippingNl,
        shipping_be: shippingBe,
        reservation_hours: reservationHours,
        updated_at: new Date().toISOString(),
      };
      const { error } = await admin.from("kerstmarkt_settings").update(update).eq("id", true);
      if (error) throw error;
      return NextResponse.json({ ok: true, settings: {
        enabled, closesAt: update.closes_at, shippingNl, shippingBe, reservationHours,
      }});
    }

    const id = String(body.id || "");
    const status = statuses.includes(body.status as typeof statuses[number]) ? body.status : null;
    if (!id || !status) return NextResponse.json({ error: "Ongeldige bestelling of status." }, { status: 400 });

    const now = new Date().toISOString();
    const update: Record<string, unknown> = {
      status,
      updated_at: now,
      address_name: String(body.addressName || "").trim() || null,
      address_street: String(body.addressStreet || "").trim() || null,
      address_postcode: String(body.addressPostcode || "").trim() || null,
      address_city: String(body.addressCity || "").trim() || null,
      address_country: String(body.addressCountry || "").trim() || null,
      tracking_code: String(body.trackingCode || "").trim() || null,
      admin_notes: String(body.adminNotes || "").trim() || null,
    };
    if (status === "tikkie_sent") update.payment_sent_at = now;
    if (status === "paid") update.paid_at = now;
    if (status === "shipped") update.shipped_at = now;

    const { error } = await admin.from("kerstmarkt_orders").update(update).eq("id", id);
    if (error) throw error;
    const { error: itemError } = await admin.from("kerstmarkt_order_items").update({ status }).eq("order_id", id);
    if (itemError) throw itemError;
    return NextResponse.json({ ok: true, updatedAt: now });
  } catch (error) {
    console.error("Kerstmarktbeheer bijwerken:", error);
    return NextResponse.json({ error: "Bijwerken is niet gelukt." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const admin = getSupabaseAdmin();
  try {
    const body = await request.json();
    const id = String(body.id || "");
    if (!id || body.action !== "resend") return NextResponse.json({ error: "Ongeldige actie." }, { status: 400 });
    const { data: order, error } = await admin.from("kerstmarkt_orders")
      .select("*,kerstmarkt_order_items(lot_number,title,unit_price)")
      .eq("id", id).single();
    if (error || !order) return NextResponse.json({ error: "Bestelling niet gevonden." }, { status: 404 });

    const origin = new URL(request.url).origin;
    const template = getKerstmarktConfirmationTemplate({
      name: order.customer_name,
      orderNumber: Number(order.order_number),
      items: order.kerstmarkt_order_items.map((item: { lot_number: number; title: string; unit_price: number }) => ({
        lotNumber: Number(item.lot_number), title: item.title, price: Number(item.unit_price),
      })),
      subtotal: Number(order.subtotal),
      shipping: Number(order.shipping_cost),
      total: Number(order.total),
      country: order.country,
      reservedUntil: order.reserved_until,
      marketUrl: origin + "/kerstmarkt",
      testMode: process.env.VERCEL_ENV !== "production",
    });
    await sendVeilingParticipantMail(order.email, template);
    const sentAt = new Date().toISOString();
    await admin.from("kerstmarkt_orders").update({ confirmation_sent_at: sentAt, confirmation_error: null, updated_at: sentAt }).eq("id", id);
    return NextResponse.json({ ok: true, sentAt });
  } catch (error) {
    console.error("Kerstmarktmail opnieuw:", error);
    return NextResponse.json({ error: "De bevestigingsmail kon niet worden verzonden." }, { status: 500 });
  }
}
