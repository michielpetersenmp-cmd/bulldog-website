"use client";

import { useMemo, useState } from "react";
import { CheckCircle, Clock, Mail, PackageCheck, Truck, XCircle } from "lucide-react";

type Item = { id: number; lot_id: number; lot_number: number; title: string; unit_price: number; status: string };
type Order = {
  id: string;
  order_number: number;
  customer_name: string;
  email: string;
  country: "NL" | "BE";
  subtotal: number;
  shipping_cost: number;
  total: number;
  status: string;
  reserved_until: string;
  confirmation_sent_at: string | null;
  confirmation_error: string | null;
  address_name: string | null;
  address_street: string | null;
  address_postcode: string | null;
  address_city: string | null;
  address_country: string | null;
  payment_sent_at: string | null;
  paid_at: string | null;
  shipped_at: string | null;
  tracking_code: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  kerstmarkt_order_items: Item[];
};

const statusOptions = [
  ["reserved", "Gereserveerd"],
  ["address_received", "Adres ontvangen"],
  ["tikkie_sent", "Tikkie verstuurd"],
  ["paid", "Betaald"],
  ["shipped", "Verzonden"],
  ["cancelled", "Geannuleerd"],
  ["expired", "Verlopen"],
] as const;

const euro = (value: number) => new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(value);
const dateTime = (value: string | null) => value ? new Intl.DateTimeFormat("nl-NL", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Amsterdam" }).format(new Date(value)) : "—";

function badge(status: string) {
  const values: Record<string, string> = {
    reserved: "bg-amber-100 text-amber-900",
    address_received: "bg-blue-100 text-blue-900",
    tikkie_sent: "bg-purple-100 text-purple-900",
    paid: "bg-emerald-100 text-emerald-900",
    shipped: "bg-green-700 text-white",
    cancelled: "bg-red-100 text-red-900",
    expired: "bg-slate-200 text-slate-700",
  };
  return values[status] || "bg-slate-100 text-slate-700";
}

export default function KerstmarktBeheer({ initialOrders, settings }: { initialOrders: Order[]; settings: { enabled: boolean; closesAt: string; shippingNl: number; shippingBe: number } }) {
  const [orders, setOrders] = useState(initialOrders);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("all");

  const stats = useMemo(() => ({
    total: orders.length,
    open: orders.filter(order => ["reserved","address_received","tikkie_sent"].includes(order.status)).length,
    paid: orders.filter(order => order.status === "paid").length,
    shipped: orders.filter(order => order.status === "shipped").length,
    revenue: orders.filter(order => ["paid","shipped"].includes(order.status)).reduce((sum, order) => sum + Number(order.total), 0),
  }), [orders]);

  const visible = filter === "all" ? orders : orders.filter(order => order.status === filter);

  async function save(event: React.FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(id);
    setMessage(current => ({ ...current, [id]: "" }));
    try {
      const response = await fetch("/api/admin/kerstmarkt", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          status: data.get("status"),
          addressName: data.get("addressName"),
          addressStreet: data.get("addressStreet"),
          addressPostcode: data.get("addressPostcode"),
          addressCity: data.get("addressCity"),
          addressCountry: data.get("addressCountry"),
          trackingCode: data.get("trackingCode"),
          adminNotes: data.get("adminNotes"),
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Opslaan is niet gelukt.");
      const status = String(data.get("status"));
      setOrders(current => current.map(order => order.id === id ? {
        ...order,
        status,
        address_name: String(data.get("addressName") || "") || null,
        address_street: String(data.get("addressStreet") || "") || null,
        address_postcode: String(data.get("addressPostcode") || "") || null,
        address_city: String(data.get("addressCity") || "") || null,
        address_country: String(data.get("addressCountry") || "") || null,
        tracking_code: String(data.get("trackingCode") || "") || null,
        admin_notes: String(data.get("adminNotes") || "") || null,
        updated_at: json.updatedAt,
      } : order));
      setMessage(current => ({ ...current, [id]: "Bestelling bijgewerkt." }));
    } catch (error) {
      setMessage(current => ({ ...current, [id]: error instanceof Error ? error.message : "Opslaan is niet gelukt." }));
    } finally {
      setBusy(null);
    }
  }

  async function resend(id: string) {
    setBusy(id);
    setMessage(current => ({ ...current, [id]: "" }));
    try {
      const response = await fetch("/api/admin/kerstmarkt", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action: "resend" }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Mail verzenden is niet gelukt.");
      setOrders(current => current.map(order => order.id === id ? { ...order, confirmation_sent_at: json.sentAt, confirmation_error: null } : order));
      setMessage(current => ({ ...current, [id]: "Bevestigingsmail opnieuw verzonden." }));
    } catch (error) {
      setMessage(current => ({ ...current, [id]: error instanceof Error ? error.message : "Mail verzenden is niet gelukt." }));
    } finally {
      setBusy(null);
    }
  }

  return <div className="mt-7">
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
      <strong>Kerstmarkt {settings.enabled ? "staat open" : "is gesloten"}.</strong> Sluiting: {dateTime(settings.closesAt)} · Verzendkosten NL {euro(settings.shippingNl)} · BE {euro(settings.shippingBe)}.
    </div>

    <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
      <Stat icon={<Clock size={20}/>} label="Bestellingen" value={String(stats.total)}/>
      <Stat icon={<Mail size={20}/>} label="Openstaand" value={String(stats.open)}/>
      <Stat icon={<CheckCircle size={20}/>} label="Betaald" value={String(stats.paid)}/>
      <Stat icon={<Truck size={20}/>} label="Verzonden" value={String(stats.shipped)}/>
      <Stat icon={<PackageCheck size={20}/>} label="Ontvangen" value={euro(stats.revenue)}/>
    </div>

    <div className="mt-6 flex flex-wrap gap-2">
      <button onClick={() => setFilter("all")} className={`rounded-full px-4 py-2 text-sm font-bold ${filter === "all" ? "bg-primary text-white" : "bg-white text-slate-700"}`}>Alles</button>
      {statusOptions.map(([value, label]) => <button key={value} onClick={() => setFilter(value)} className={`rounded-full px-4 py-2 text-sm font-bold ${filter === value ? "bg-primary text-white" : "bg-white text-slate-700"}`}>{label}</button>)}
    </div>

    {!visible.length ? <div className="mt-6 rounded-2xl bg-white p-10 text-center text-slate-500">Nog geen bestellingen in deze selectie.</div> :
      <div className="mt-6 space-y-5">{visible.map(order => <form key={order.id} onSubmit={event => save(event, order.id)} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b bg-slate-50 p-5">
          <div><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-extrabold text-primary">K2026-{String(order.order_number).padStart(4, "0")}</h2><span className={`rounded-full px-3 py-1 text-xs font-extrabold ${badge(order.status)}`}>{statusOptions.find(([value]) => value === order.status)?.[1] || order.status}</span></div><p className="mt-1 text-sm text-slate-600">{order.customer_name} · <a className="font-semibold text-blue-700 underline" href={`mailto:${order.email}`}>{order.email}</a> · {order.country}</p><p className="mt-1 text-xs text-slate-500">Besteld {dateTime(order.created_at)} · gereserveerd tot {dateTime(order.reserved_until)}</p></div>
          <div className="text-right"><p className="text-2xl font-black text-primary">{euro(Number(order.total))}</p><p className="text-xs text-slate-500">{euro(Number(order.subtotal))} + {euro(Number(order.shipping_cost))} verzending</p></div>
        </div>

        <div className="grid gap-6 p-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <h3 className="font-extrabold text-primary">Bestelde artikelen</h3>
            <div className="mt-3 overflow-hidden rounded-xl border">{order.kerstmarkt_order_items.map(item => <div key={item.id} className="flex justify-between gap-3 border-b p-3 last:border-b-0"><div><strong>Artikel {String(item.lot_number).padStart(3, "0")}</strong><p className="text-sm text-slate-600">{item.title}</p></div><strong className="whitespace-nowrap">{euro(Number(item.unit_price))}</strong></div>)}</div>
            <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">
              <p><strong>Bevestigingsmail:</strong> {order.confirmation_sent_at ? `verzonden ${dateTime(order.confirmation_sent_at)}` : "niet verzonden"}</p>
              {order.confirmation_error && <p className="mt-1 text-red-700"><strong>Fout:</strong> {order.confirmation_error}</p>}
              <button type="button" disabled={busy === order.id} onClick={() => resend(order.id)} className="mt-3 rounded-lg border border-primary px-3 py-2 font-bold text-primary disabled:opacity-50">Bevestigingsmail opnieuw sturen</button>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-sm font-bold">Status<select name="status" defaultValue={order.status} className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3">{statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field name="addressName" label="Naam adres" value={order.address_name}/>
              <Field name="addressStreet" label="Straat + huisnummer" value={order.address_street}/>
              <Field name="addressPostcode" label="Postcode" value={order.address_postcode}/>
              <Field name="addressCity" label="Woonplaats" value={order.address_city}/>
            </div>
            <Field name="addressCountry" label="Land" value={order.address_country}/>
            <Field name="trackingCode" label="Trackingcode" value={order.tracking_code}/>
            <label className="block text-sm font-bold">Notities<textarea name="adminNotes" defaultValue={order.admin_notes || ""} rows={3} className="mt-1 block w-full rounded-xl border border-slate-300 px-4 py-3"/></label>
            {message[order.id] && <p className={`rounded-xl p-3 text-sm font-semibold ${message[order.id].includes("bijgewerkt") || message[order.id].includes("verzonden") ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}`}>{message[order.id]}</p>}
            <button disabled={busy === order.id} className="w-full rounded-xl bg-primary px-5 py-3 font-extrabold text-white disabled:opacity-50">{busy === order.id ? "Bezig..." : "Bestelling opslaan"}</button>
          </div>
        </div>
      </form>)}</div>}
  </div>;
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div className="rounded-2xl bg-white p-4 shadow-sm"><div className="text-primary">{icon}</div><p className="mt-2 text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 text-xl font-black text-primary">{value}</p></div>;
}

function Field({ name, label, value }: { name: string; label: string; value: string | null }) {
  return <label className="block text-sm font-bold">{label}<input name={name} defaultValue={value || ""} className="mt-1 block w-full rounded-xl border border-slate-300 px-4 py-3"/></label>;
}
