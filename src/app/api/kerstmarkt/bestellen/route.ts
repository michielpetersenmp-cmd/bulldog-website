import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { sendVeilingAdminMail, sendVeilingParticipantMail } from "@/lib/veiling-mail";
import { getKerstmarktAdminTemplate, getKerstmarktConfirmationTemplate } from "@/lib/kerstmarkt-mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const activeStatuses = ["reserved", "address_received", "tikkie_sent", "paid", "shipped"];

function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function POST(request: Request) {
  const admin = getSupabaseAdmin();
  try {
    const body = await request.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const country = body.country === "BE" ? "BE" : body.country === "NL" ? "NL" : "";
    const lotIds = Array.from(new Set((Array.isArray(body.lotIds) ? body.lotIds : []).map(Number).filter(Number.isInteger)));

    if (name.length < 2) return NextResponse.json({ error: "Vul je naam in." }, { status: 400 });
    if (!validEmail(email)) return NextResponse.json({ error: "Vul een geldig e-mailadres in." }, { status: 400 });
    if (!country) return NextResponse.json({ error: "Kies Nederland of België." }, { status: 400 });
    if (!lotIds.length || lotIds.length > 30) return NextResponse.json({ error: "Kies minimaal één artikel." }, { status: 400 });

    const { data: settings, error: settingsError } = await admin.from("kerstmarkt_settings")
      .select("enabled,closes_at,shipping_nl,shipping_be,reservation_hours").eq("id", true).maybeSingle();
    if (settingsError || !settings) throw settingsError || new Error("Instellingen ontbreken.");
    if (!settings.enabled || Date.now() > new Date(settings.closes_at).getTime()) {
      return NextResponse.json({ error: "De Bulldog Kerstmarkt is gesloten." }, { status: 409 });
    }

    const nowIso = new Date().toISOString();
    const { data: expiredOrders } = await admin.from("kerstmarkt_orders").select("id")
      .eq("status", "reserved").lt("reserved_until", nowIso);
    const expiredIds = (expiredOrders || []).map(order => order.id);
    if (expiredIds.length) {
      await Promise.all([
        admin.from("kerstmarkt_orders").update({ status: "expired", updated_at: nowIso }).in("id", expiredIds),
        admin.from("kerstmarkt_order_items").update({ status: "expired" }).in("order_id", expiredIds),
      ]);
    }

    const [{ data: lots, error: lotsError }, { data: winners }, { data: unavailable }, { data: productOverrides }] = await Promise.all([
      admin.from("veiling_test_lots").select("id,lot_number,title,start_bid,active").in("id", lotIds),
      admin.from("veiling_winners").select("lot_id").in("lot_id", lotIds),
      admin.from("kerstmarkt_order_items").select("lot_id").in("lot_id", lotIds).in("status", activeStatuses),
      admin.from("kerstmarkt_products").select("lot_id,title_override,price_override,enabled").in("lot_id", lotIds),
    ]);
    if (lotsError) throw lotsError;
    const winnerIds = new Set((winners || []).map(item => Number(item.lot_id)));
    const unavailableIds = new Set((unavailable || []).map(item => Number(item.lot_id)));
    const overrides = new Map((productOverrides || []).map(item => [Number(item.lot_id), item]));
    const eligible = (lots || []).filter(lot => {
      const override = overrides.get(Number(lot.id));
      return lot.active && !winnerIds.has(Number(lot.id)) && !unavailableIds.has(Number(lot.id)) && (override?.enabled ?? true);
    }).map(lot => {
      const override = overrides.get(Number(lot.id));
      return {
        ...lot,
        marketTitle: override?.title_override || lot.title,
        marketPrice: override?.price_override == null ? Number(lot.start_bid) : Number(override.price_override),
      };
    });
    if (eligible.length !== lotIds.length) {
      return NextResponse.json({ error: "Eén of meer artikelen zijn zojuist gereserveerd of niet meer beschikbaar. Vernieuw de pagina en kies opnieuw." }, { status: 409 });
    }

    const subtotal = eligible.reduce((sum, lot) => sum + Number(lot.marketPrice), 0);
    const shipping = country === "BE" ? Number(settings.shipping_be) : Number(settings.shipping_nl);
    const total = subtotal + shipping;
    const reservedUntil = new Date(Date.now() + Number(settings.reservation_hours) * 60 * 60 * 1000).toISOString();

    const { data: order, error: orderError } = await admin.from("kerstmarkt_orders").insert({
      customer_name: name,
      email,
      country,
      subtotal,
      shipping_cost: shipping,
      total,
      status: "reserved",
      reserved_until: reservedUntil,
    }).select("id,order_number").single();
    if (orderError || !order) throw orderError || new Error("Bestelling kon niet worden aangemaakt.");

    const items = eligible.map(lot => ({
      order_id: order.id,
      lot_id: lot.id,
      lot_number: lot.lot_number,
      title: lot.marketTitle,
      unit_price: lot.marketPrice,
      status: "reserved",
    }));
    const { error: itemError } = await admin.from("kerstmarkt_order_items").insert(items);
    if (itemError) {
      await admin.from("kerstmarkt_orders").delete().eq("id", order.id);
      if (itemError.code === "23505") {
        return NextResponse.json({ error: "Een artikel is zojuist door iemand anders gereserveerd. Vernieuw de pagina en probeer opnieuw." }, { status: 409 });
      }
      throw itemError;
    }

    const origin = new URL(request.url).origin;
    let emailSent = false;
    try {
      const template = getKerstmarktConfirmationTemplate({
        name,
        orderNumber: Number(order.order_number),
        items: eligible.map(lot => ({ lotNumber: lot.lot_number, title: lot.marketTitle, price: Number(lot.marketPrice) })),
        subtotal,
        shipping,
        total,
        country,
        reservedUntil,
        marketUrl: `${origin}/kerstmarkt`,
        testMode: process.env.VERCEL_ENV !== "production",
      });
      await sendVeilingParticipantMail(email, template);
      emailSent = true;
      await admin.from("kerstmarkt_orders").update({ confirmation_sent_at: new Date().toISOString(), confirmation_error: null, updated_at: new Date().toISOString() }).eq("id", order.id);
    } catch (mailError) {
      await admin.from("kerstmarkt_orders").update({
        confirmation_error: mailError instanceof Error ? mailError.message.slice(0, 500) : "Onbekende e-mailfout",
        updated_at: new Date().toISOString(),
      }).eq("id", order.id);
    }

    try {
      const adminTemplate = getKerstmarktAdminTemplate({
        name,
        email,
        orderNumber: Number(order.order_number),
        items: eligible.map(lot => ({ lotNumber: lot.lot_number, title: lot.marketTitle, price: Number(lot.marketPrice) })),
        subtotal,
        shipping,
        total,
        country,
        reservedUntil,
        adminUrl: origin + "/admin/kerstmarkt",
      });
      await sendVeilingAdminMail(adminTemplate);
    } catch (adminMailError) {
      console.error("Kerstmarkt beheerdersmelding:", adminMailError);
    }

    return NextResponse.json({
      ok: true,
      emailSent,
      orderReference: `K2026-${String(order.order_number).padStart(4, "0")}`,
      reservedUntil,
    });
  } catch (error) {
    console.error("Kerstmarkt bestelling:", error);
    return NextResponse.json({ error: "Bestellen is nu niet gelukt. Probeer het later opnieuw." }, { status: 500 });
  }
}
