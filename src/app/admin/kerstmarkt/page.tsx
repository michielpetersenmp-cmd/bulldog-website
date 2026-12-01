import AdminNav from "@/components/AdminNav";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getVeilingTestLots } from "@/lib/veiling-test";
import KerstmarktBeheer from "./KerstmarktBeheer";
import KerstmarktArtikelen from "./KerstmarktArtikelen";
import KerstmarktInstellingen from "./KerstmarktInstellingen";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kerstmarktbeheer | Websitebeheer", robots: { index: false, follow: false } };

export default async function KerstmarktAdminPage() {
  const admin = getSupabaseAdmin();
  const [lots, ordersResult, settingsResult, winnersResult, productsResult, reservedResult] = await Promise.all([
    getVeilingTestLots("none"),
    admin.from("kerstmarkt_orders")
      .select("*,kerstmarkt_order_items(id,lot_id,lot_number,title,unit_price,status)")
      .order("created_at", { ascending: false }),
    admin.from("kerstmarkt_settings").select("*").eq("id", true).maybeSingle(),
    admin.from("veiling_winners").select("lot_id"),
    admin.from("kerstmarkt_products").select("lot_id,title_override,price_override,enabled"),
    admin.from("kerstmarkt_order_items").select("lot_id,status").in("status", ["reserved","address_received","tikkie_sent","paid","shipped"]),
  ]);

  const winnerIds = new Set((winnersResult.data || []).map(item => Number(item.lot_id)));
  const overrides = new Map((productsResult.data || []).map(item => [Number(item.lot_id), item]));
  const itemStatuses = new Map((reservedResult.data || []).map(item => [Number(item.lot_id), item.status]));

  const products = lots
    .filter(lot => lot.active && !winnerIds.has(Number(lot.id)))
    .map(lot => {
      const override = overrides.get(Number(lot.id));
      return {
        id: Number(lot.id),
        lotNumber: Number(lot.lot_number),
        title: override?.title_override || lot.title,
        originalTitle: lot.title,
        price: override?.price_override == null ? Number(lot.start_bid) : Number(override.price_override),
        originalPrice: Number(lot.start_bid),
        enabled: override?.enabled ?? true,
        imageUrl: lot.photos?.[0]?.url || null,
        orderStatus: itemStatuses.get(Number(lot.id)) || null,
      };
    })
    .sort((a, b) => a.lotNumber - b.lotNumber);

  const settings = {
    enabled: Boolean(settingsResult.data?.enabled),
    closesAt: settingsResult.data?.closes_at || "2026-12-20T19:00:00Z",
    shippingNl: Number(settingsResult.data?.shipping_nl || 6.95),
    shippingBe: Number(settingsResult.data?.shipping_be || 10),
    reservationHours: Number(settingsResult.data?.reservation_hours || 48),
  };

  return <div className="min-h-screen bg-bg">
    <AdminNav />
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-red-700">Bulldog Kerstmarkt 2026</p>
          <h1 className="mt-2 text-3xl font-extrabold text-primary">Kerstmarktbeheer</h1>
          <p className="mt-2 text-gray-600">Beheer artikelen, instellingen en bestellingen vanuit één overzicht.</p>
        </div>
        <a href="/kerstmarkt" target="_blank" rel="noopener noreferrer" className="rounded-xl bg-[#174d3a] px-5 py-3 font-bold text-white">Open kerstmarkt</a>
      </div>
      {ordersResult.error ? <p className="mt-6 rounded-xl bg-red-50 p-4 text-red-800">De kerstmarktgegevens konden niet worden opgehaald.</p> : <>
        <KerstmarktInstellingen initialSettings={settings} />
        <KerstmarktArtikelen initialProducts={products} />
        <KerstmarktBeheer initialOrders={(ordersResult.data || []) as never[]} settings={settings} />
      </>}
    </main>
  </div>;
}
