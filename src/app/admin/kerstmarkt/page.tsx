import AdminNav from "@/components/AdminNav";
import { getSupabaseAdmin } from "@/lib/supabase";
import KerstmarktBeheer from "./KerstmarktBeheer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kerstmarktbeheer | Websitebeheer", robots: { index: false, follow: false } };

export default async function KerstmarktAdminPage() {
  const admin = getSupabaseAdmin();
  const [{ data: orders, error }, { data: settings }] = await Promise.all([
    admin.from("kerstmarkt_orders")
      .select("*,kerstmarkt_order_items(id,lot_id,lot_number,title,unit_price,status)")
      .order("created_at", { ascending: false }),
    admin.from("kerstmarkt_settings").select("*").eq("id", true).maybeSingle(),
  ]);

  return <div className="min-h-screen bg-bg">
    <AdminNav />
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><p className="text-sm font-bold uppercase tracking-widest text-red-700">Bulldog Kerstmarkt 2026</p><h1 className="mt-2 text-3xl font-extrabold text-primary">Kerstmarktbeheer</h1><p className="mt-2 text-gray-600">Volg bestellingen van reservering tot verzending.</p></div>
        <a href="/kerstmarkt" target="_blank" rel="noopener noreferrer" className="rounded-xl bg-[#174d3a] px-5 py-3 font-bold text-white">Open kerstmarkt ↗</a>
      </div>
      {error ? <p className="mt-6 rounded-xl bg-red-50 p-4 text-red-800">De bestellingen konden niet worden opgehaald.</p> : <KerstmarktBeheer initialOrders={(orders || []) as never[]} settings={{
        enabled: Boolean(settings?.enabled),
        closesAt: settings?.closes_at || "2026-12-20T19:00:00Z",
        shippingNl: Number(settings?.shipping_nl || 6.95),
        shippingBe: Number(settings?.shipping_be || 10),
      }} />}
    </main>
  </div>;
}
