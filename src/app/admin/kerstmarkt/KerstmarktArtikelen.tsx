"use client";

import { useMemo, useState } from "react";

export type KerstmarktProduct = {
  id: number;
  lotNumber: number;
  title: string;
  originalTitle: string;
  price: number;
  originalPrice: number;
  enabled: boolean;
  imageUrl: string | null;
  orderStatus: string | null;
};

const euro = (value: number) => new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(value);
const labels: Record<string, string> = {
  reserved: "Gereserveerd", address_received: "Adres ontvangen", tikkie_sent: "Tikkie verstuurd",
  paid: "Betaald", shipped: "Verzonden",
};

export default function KerstmarktArtikelen({ initialProducts }: { initialProducts: KerstmarktProduct[] }) {
  const [products, setProducts] = useState(initialProducts);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [messages, setMessages] = useState<Record<number, string>>({});

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter(product => !term || product.title.toLowerCase().includes(term) || String(product.lotNumber).includes(term));
  }, [products, search]);

  async function save(event: React.FormEvent<HTMLFormElement>, product: KerstmarktProduct) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(product.id);
    setMessages(current => ({ ...current, [product.id]: "" }));
    try {
      const response = await fetch("/api/admin/kerstmarkt", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "product",
          lotId: product.id,
          title: data.get("title"),
          price: data.get("price"),
          enabled: data.get("enabled") === "on",
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Artikel opslaan is niet gelukt.");
      setProducts(current => current.map(item => item.id === product.id ? {
        ...item, title: json.title, price: json.price, enabled: json.enabled,
      } : item));
      setMessages(current => ({ ...current, [product.id]: "Artikel opgeslagen." }));
    } catch (error) {
      setMessages(current => ({ ...current, [product.id]: error instanceof Error ? error.message : "Artikel opslaan is niet gelukt." }));
    } finally {
      setBusy(null);
    }
  }

  return <section className="mt-7">
    <div className="rounded-3xl border border-red-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-red-700">Artikelen beheren</p>
          <h2 className="mt-1 text-2xl font-extrabold text-primary">{products.filter(product => product.enabled).length} artikelen zichtbaar</h2>
          <p className="mt-1 text-sm text-slate-600">Pas titel, kerstmarktprijs en zichtbaarheid aan. De veilinggegevens blijven ongewijzigd.</p>
        </div>
        <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Zoek artikelnummer of titel…" className="w-full rounded-xl border border-slate-300 px-4 py-3 sm:w-80"/>
      </div>
    </div>

    <div className="mt-5 grid gap-4 lg:grid-cols-2">
      {visible.map(product => <form key={product.id} onSubmit={event => save(event, product)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex gap-4">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100">
            {product.imageUrl ? <img src={product.imageUrl} alt="" className="h-full w-full object-cover"/> : <div className="flex h-full items-center justify-center text-2xl">🎁</div>}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-primary">Artikel {String(product.lotNumber).padStart(3, "0")}</strong>
              {product.orderStatus && <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-900">{labels[product.orderStatus] || product.orderStatus}</span>}
            </div>
            <p className="mt-2 text-sm text-slate-600 line-clamp-2">{product.originalTitle}</p>
            <p className="mt-1 text-xs text-slate-500">Oorspronkelijk startbod: {euro(product.originalPrice)}</p>
          </div>
        </div>

        <label className="mt-4 block text-sm font-bold">Titel op de kerstmarkt
          <input name="title" defaultValue={product.title} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3"/>
        </label>
        <label className="mt-3 block text-sm font-bold">Kerstmarktprijs (€)
          <input name="price" type="number" min="0" step="0.01" defaultValue={product.price} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3"/>
        </label>
        <label className="mt-3 flex items-center gap-3 rounded-xl bg-slate-50 p-3 font-bold">
          <input name="enabled" type="checkbox" defaultChecked={product.enabled} className="h-5 w-5"/>
          Zichtbaar en te koop
        </label>
        {messages[product.id] && <p className={"mt-3 rounded-xl p-3 text-sm font-semibold " + (messages[product.id].includes("opgeslagen") ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900")}>{messages[product.id]}</p>}
        <button disabled={busy === product.id} className="mt-3 w-full rounded-xl bg-primary px-5 py-3 font-extrabold text-white disabled:opacity-50">
          {busy === product.id ? "Bezig..." : "Artikel opslaan"}
        </button>
      </form>)}
    </div>
  </section>;
}
