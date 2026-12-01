import { getSupabaseAdmin } from "@/lib/supabase";
import { getVeilingTestLots } from "@/lib/veiling-test";
import KerstmarktClient from "./KerstmarktClient";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Bulldog Kerstmarkt 2026",
  description: "Koop een bijzonder cadeau en help tegelijkertijd Bulldogs in nood.",
  robots: { index: true, follow: true },
};

export default async function KerstmarktPage() {
  const admin = getSupabaseAdmin();
  const [lots, winnersResult, ordersResult, settingsResult, productsResult] = await Promise.all([
    getVeilingTestLots("none"),
    admin.from("veiling_winners").select("lot_id"),
    admin.from("kerstmarkt_orders").select("status,reserved_until,kerstmarkt_order_items(lot_id)").in("status", ["reserved","address_received","tikkie_sent","paid","shipped"]),
    admin.from("kerstmarkt_settings").select("enabled,closes_at,shipping_nl,shipping_be,reservation_hours").eq("id", true).maybeSingle(),
    admin.from("kerstmarkt_products").select("lot_id,title_override,price_override,enabled"),
  ]);

  const winnerIds = new Set((winnersResult.data || []).map(item => Number(item.lot_id)));
  const overrides = new Map((productsResult.data || []).map(item => [Number(item.lot_id), item]));
  const unavailableIds = new Set<number>();
  const now = Date.now();
  for (const order of ordersResult.data || []) {
    const active = order.status !== "reserved" || new Date(order.reserved_until).getTime() > now;
    if (!active) continue;
    for (const item of order.kerstmarkt_order_items || []) unavailableIds.add(Number(item.lot_id));
  }

  const products = lots
    .filter(lot => {
      const override = overrides.get(Number(lot.id));
      return lot.active && !winnerIds.has(Number(lot.id)) && (override?.enabled ?? true);
    })
    .map(lot => {
      const override = overrides.get(Number(lot.id));
      const price = override?.price_override == null ? Number(lot.start_bid) : Number(override.price_override);
      return {
        ...lot,
        title: override?.title_override || lot.title,
        start_bid: price,
        current_bid: price,
        available: !unavailableIds.has(Number(lot.id)),
      };
    });

  const settings = settingsResult.data || {
    enabled: false, closes_at: "2026-12-20T19:00:00Z", shipping_nl: 6.95, shipping_be: 10, reservation_hours: 48,
  };
  return <KerstmarktClient products={products} settings={{
    enabled: Boolean(settings.enabled),
    closesAt: settings.closes_at,
    shippingNl: Number(settings.shipping_nl),
    shippingBe: Number(settings.shipping_be),
    reservationHours: Number(settings.reservation_hours),
  }} />;
}
