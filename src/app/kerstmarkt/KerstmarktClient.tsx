"use client";

import { useMemo, useState } from "react";
import { Check, Gift, Minus, Search, ShoppingBasket, Snowflake, X } from "lucide-react";

type Product = {
  id: number;
  lot_number: number;
  title: string;
  category: string;
  sponsor: string | null;
  description: string | null;
  start_bid: number;
  retail_value: number | null;
  photos: { path: string; url: string }[];
  available: boolean;
};

type Settings = {
  enabled: boolean;
  closesAt: string;
  shippingNl: number;
  shippingBe: number;
  reservationHours: number;
};

const euro = (value: number) => new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(value);

export default function KerstmarktClient({ products, settings }: { products: Product[]; settings: Settings }) {
  const [cart, setCart] = useState<number[]>([]);
  const [category, setCategory] = useState("Alle categorieën");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const categories = useMemo(() => Array.from(new Set(products.map(product => product.category || "Overig"))).sort(), [products]);
  const cartProducts = useMemo(() => cart.map(id => products.find(product => product.id === id)).filter(Boolean) as Product[], [cart, products]);
  const subtotal = cartProducts.reduce((sum, product) => sum + Number(product.start_bid), 0);
  const marketClosed = !settings.enabled || Date.now() > new Date(settings.closesAt).getTime();

  const visible = useMemo(() => products.filter(product => {
    const matchesCategory = category === "Alle categorieën" || product.category === category;
    const haystack = `${product.title} ${product.sponsor || ""} ${product.description || ""}`.toLowerCase();
    return matchesCategory && haystack.includes(search.toLowerCase().trim());
  }), [products, category, search]);

  function add(product: Product) {
    if (!product.available || marketClosed) return;
    setCart(current => current.includes(product.id) ? current : [...current, product.id]);
    setSelected(null);
  }

  function remove(id: number) {
    setCart(current => current.filter(item => item !== id));
  }

  async function order(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim().toLowerCase();
    const emailConfirm = String(data.get("emailConfirm") || "").trim().toLowerCase();
    if (email !== emailConfirm) {
      setResult({ ok: false, text: "De twee e-mailadressen zijn niet hetzelfde." });
      return;
    }
    setSending(true);
    try {
      const response = await fetch("/api/kerstmarkt/bestellen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          email,
          country: data.get("country"),
          lotIds: cart,
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Bestellen is niet gelukt.");
      setResult({
        ok: true,
        text: json.emailSent
          ? `Bestelling ${json.orderReference} is gereserveerd. Controleer je e-mail en eventueel je spammap.`
          : `Bestelling ${json.orderReference} is gereserveerd. De bevestigingsmail kon nog niet worden verzonden; wij zien dit in het beheer.`,
      });
      setCart([]);
      form.reset();
    } catch (error) {
      setResult({ ok: false, text: error instanceof Error ? error.message : "Bestellen is niet gelukt." });
    } finally {
      setSending(false);
    }
  }

  const closeText = new Intl.DateTimeFormat("nl-NL", {
    dateStyle: "long", timeStyle: "short", timeZone: "Europe/Amsterdam",
  }).format(new Date(settings.closesAt));

  return <div className="min-h-screen bg-[#f4f7f2] text-[#173b2d]">
    <section className="relative overflow-hidden bg-gradient-to-br from-[#0d3b2b] via-[#14523b] to-[#7d1024] px-4 pb-14 pt-28 text-white sm:pt-32">
      <div className="pointer-events-none absolute inset-0 opacity-30" aria-hidden="true">
        {Array.from({ length: 28 }).map((_, index) => <Snowflake key={index} className="absolute text-white" size={12 + (index % 4) * 7} style={{ left: `${(index * 37) % 100}%`, top: `${(index * 53) % 90}%` }} />)}
      </div>
      <div className="absolute left-0 right-0 top-20 flex justify-center gap-3 overflow-hidden px-2 text-xl" aria-hidden="true">
        {Array.from({ length: 18 }).map((_, index) => <span key={index} className={index % 3 === 0 ? "text-amber-300" : index % 3 === 1 ? "text-red-300" : "text-emerald-200"}>●</span>)}
      </div>
      <div className="relative mx-auto max-w-6xl text-center">
        <p className="text-sm font-extrabold uppercase tracking-[0.22em] text-[#f7d77a]">Stichting Bulldog Steunfonds Nederland</p>
        <div className="mt-4 text-5xl" aria-hidden="true">🎄🐾🎁</div>
        <h1 className="mt-3 text-4xl font-black sm:text-6xl">Bulldog Kerstmarkt 2026</h1>
        <p className="mx-auto mt-5 max-w-3xl text-lg leading-relaxed text-emerald-50 sm:text-xl">Koop een bijzonder cadeau en help tegelijkertijd Bulldogs in nood. Alle artikelen zijn uniek: op is echt op.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <a href="#artikelen" className="rounded-xl bg-[#f3c653] px-6 py-3 font-extrabold text-[#173b2d] shadow-lg">Bekijk de kerstcadeaus</a>
          <button onClick={() => setCartOpen(true)} className="rounded-xl border-2 border-white/70 bg-white/10 px-6 py-3 font-extrabold text-white backdrop-blur">Kerstmandje ({cart.length})</button>
        </div>
        <p className="mt-5 text-sm font-semibold text-emerald-100">Open tot {closeText} uur · bestellen zonder account</p>
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-5 bg-[radial-gradient(circle_at_10px_-2px,transparent_12px,#f4f7f2_13px)] bg-[length:24px_24px]" />
    </section>

    <section className="mx-auto max-w-6xl px-4 py-8">
      <div className="grid gap-4 rounded-3xl border border-[#d9c16f] bg-[#fff9df] p-5 shadow-sm sm:grid-cols-3">
        <div className="flex gap-3"><span className="text-2xl">🛍️</span><div><strong>Geen account nodig</strong><p className="mt-1 text-sm text-slate-600">Vul bij bestellen alleen je naam en e-mailadres in.</p></div></div>
        <div className="flex gap-3"><span className="text-2xl">✉️</span><div><strong>Alles in één e-mail</strong><p className="mt-1 text-sm text-slate-600">Je ontvangt alle artikelen en het totaalbedrag bij elkaar.</p></div></div>
        <div className="flex gap-3"><span className="text-2xl">🐾</span><div><strong>Jouw aankoop helpt</strong><p className="mt-1 text-sm text-slate-600">De opbrengst helpt Bulldogs die medische zorg nodig hebben.</p></div></div>
      </div>
      <div className="mt-5 rounded-2xl border border-red-200 bg-white p-4 text-sm leading-relaxed text-slate-700">
        Verzendkosten: <strong>Nederland {euro(settings.shippingNl)}</strong> · <strong>België {euro(settings.shippingBe)}</strong>. Bij meerdere artikelen betaal je maar één keer verzendkosten. Na je bestelling vragen we per e-mail om je adres en ontvang je daarna een Tikkie. Levering vóór Kerstmis is niet gegarandeerd.
      </div>
    </section>

    <section id="artikelen" className="mx-auto max-w-6xl px-4 pb-20">
      <div className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-sm sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm font-extrabold uppercase tracking-widest text-[#a71930]">Cadeaus met een goed doel</p><h2 className="mt-2 text-3xl font-black">Ontdek de kerstmarkt</h2><p className="mt-2 text-sm text-slate-600">{products.filter(product => product.available).length} artikelen beschikbaar</p></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-bold">Categorie<select value={category} onChange={event => setCategory(event.target.value)} className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900"><option>Alle categorieën</option>{categories.map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="text-sm font-bold">Zoeken<div className="relative mt-1"><Search className="absolute left-3 top-3.5 text-slate-400" size={18}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Artikel of sponsor..." className="block w-full rounded-xl border border-slate-300 py-3 pl-10 pr-4 text-slate-900"/></div></label>
        </div>
      </div>

      {marketClosed && <div className="mt-5 rounded-2xl border border-red-300 bg-red-50 p-5 font-bold text-red-900">De Bulldog Kerstmarkt is gesloten. Bestellen is niet meer mogelijk.</div>}

      <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        {visible.map(product => {
          const inCart = cart.includes(product.id);
          return <article key={product.id} className={`relative overflow-hidden rounded-2xl border bg-white shadow-sm transition sm:rounded-3xl ${product.available ? "border-emerald-100 hover:-translate-y-1 hover:shadow-xl" : "border-slate-200 opacity-75"}`}>
            {!product.available && <div className="absolute inset-x-0 top-24 z-10 bg-[#7d1024]/95 py-2 text-center text-xs font-extrabold uppercase tracking-wider text-white sm:top-40">Gereserveerd of verkocht</div>}
            {product.photos[0]?.url ? <button onClick={() => setSelected(product)} className="block w-full"><img src={product.photos[0].url} alt={product.title} className="h-28 w-full object-cover sm:h-48"/></button> : <div className="flex h-28 items-center justify-center bg-gradient-to-br from-emerald-100 to-red-50 text-3xl sm:h-48">🎁</div>}
            <div className="p-3 sm:p-5">
              <div className="flex flex-wrap items-center gap-1"><span className="text-[10px] font-extrabold uppercase tracking-wider text-[#a71930] sm:text-xs">Artikel {String(product.lot_number).padStart(3, "0")}</span><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-800 sm:text-[10px]">{product.category || "Overig"}</span></div>
              <h3 className="mt-2 line-clamp-2 min-h-10 text-sm font-extrabold leading-snug sm:min-h-14 sm:text-lg">{product.title}</h3>
              {product.sponsor && <p className="mt-1 line-clamp-2 text-[10px] text-slate-500 sm:text-sm">Geschonken door <strong>{product.sponsor}</strong></p>}
              <div className="mt-3 border-t border-slate-100 pt-3">
                {product.retail_value !== null && <p className="text-[10px] text-slate-500 sm:text-xs">Winkelwaarde {euro(Number(product.retail_value))}</p>}
                <p className="text-lg font-black text-[#a71930] sm:text-2xl">{euro(Number(product.start_bid))}</p>
                <div className="mt-3 grid gap-2">
                  <button onClick={() => setSelected(product)} className="w-full rounded-lg border border-[#174d3a] px-2 py-2 text-xs font-extrabold text-[#174d3a] sm:rounded-xl sm:text-sm">Bekijk artikel</button>
                  <button disabled={!product.available || marketClosed} onClick={() => inCart ? remove(product.id) : add(product)} className={`flex w-full items-center justify-center gap-2 rounded-lg px-2 py-2 text-xs font-extrabold disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 sm:rounded-xl sm:text-sm ${inCart ? "bg-emerald-100 text-emerald-900" : "bg-[#f3c653] text-[#173b2d]"}`}>{inCart ? <><Check size={16}/> In mandje</> : <><Gift size={16}/> In kerstmandje</>}</button>
                </div>
              </div>
            </div>
          </article>;
        })}
      </div>
    </section>

    {cart.length > 0 && <button onClick={() => setCartOpen(true)} className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-full bg-[#a71930] px-5 py-4 font-extrabold text-white shadow-2xl"><ShoppingBasket size={22}/><span>{cart.length} · {euro(subtotal)}</span></button>}

    {selected && <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/70 p-3" onClick={() => setSelected(null)}>
      <div className="my-4 max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={event => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b px-5 py-3"><strong>🎄 Artikel {String(selected.lot_number).padStart(3, "0")}</strong><button onClick={() => setSelected(null)} aria-label="Sluiten" className="rounded-full border p-2"><X size={20}/></button></div>
        <div className="grid md:grid-cols-2">
          <div className="bg-emerald-50 p-3">{selected.photos[0]?.url ? <img src={selected.photos[0].url} alt={selected.title} className="h-72 w-full rounded-2xl object-cover md:h-full"/> : <div className="flex h-72 items-center justify-center text-6xl">🎁</div>}</div>
          <div className="p-6"><h2 className="text-2xl font-black">{selected.title}</h2>{selected.sponsor && <p className="mt-2 text-sm text-slate-600">Geschonken door <strong>{selected.sponsor}</strong></p>}<p className="mt-5 whitespace-pre-wrap leading-relaxed text-slate-700">{selected.description || "Een bijzonder artikel van onze Bulldog Kerstmarkt."}</p><p className="mt-6 text-3xl font-black text-[#a71930]">{euro(Number(selected.start_bid))}</p><button disabled={!selected.available || marketClosed} onClick={() => add(selected)} className="mt-4 w-full rounded-xl bg-[#f3c653] px-5 py-4 font-extrabold text-[#173b2d] disabled:bg-slate-200 disabled:text-slate-500">{selected.available ? "In mijn kerstmandje" : "Niet meer beschikbaar"}</button></div>
        </div>
      </div>
    </div>}

    {cartOpen && <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/70 p-3" onClick={() => setCartOpen(false)}>
      <div className="my-4 max-h-[96vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={event => event.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-5 py-4"><div><p className="text-xs font-extrabold uppercase tracking-widest text-[#a71930]">Bulldog Kerstmarkt</p><h2 className="text-2xl font-black">Mijn kerstmandje</h2></div><button onClick={() => setCartOpen(false)} aria-label="Sluiten" className="rounded-full border p-2"><X size={20}/></button></div>
        <div className="p-5">
          {!cartProducts.length ? <div className="py-12 text-center"><div className="text-5xl">🛍️</div><p className="mt-4 font-bold">Je kerstmandje is nog leeg.</p>{result && <p className={`mx-auto mt-4 max-w-lg rounded-xl p-4 text-sm font-semibold ${result.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}`}>{result.text}</p>}</div> : <>
            <div className="space-y-3">{cartProducts.map(product => <div key={product.id} className="flex items-center gap-3 rounded-2xl border p-3">{product.photos[0]?.url ? <img src={product.photos[0].url} alt="" className="h-16 w-16 rounded-xl object-cover"/> : <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-emerald-50">🎁</div>}<div className="min-w-0 flex-1"><p className="text-xs font-bold text-[#a71930]">Artikel {String(product.lot_number).padStart(3, "0")}</p><p className="truncate font-bold">{product.title}</p><p className="text-sm">{euro(Number(product.start_bid))}</p></div><button onClick={() => remove(product.id)} aria-label="Verwijderen" className="rounded-full border p-2 text-slate-500"><Minus size={18}/></button></div>)}</div>
            <div className="mt-5 rounded-2xl bg-[#fff9df] p-4"><div className="flex justify-between"><span>Artikelen</span><strong>{euro(subtotal)}</strong></div><p className="mt-2 text-sm text-slate-600">Verzendkosten worden hieronder op basis van het land toegevoegd.</p></div>
            <form onSubmit={order} className="mt-6 space-y-4">
              <h3 className="text-xl font-black">Bestellen zonder account</h3>
              <label className="block text-sm font-bold">Naam<input name="name" required minLength={2} className="mt-1 block w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900"/></label>
              <label className="block text-sm font-bold">E-mailadres<input name="email" type="email" required className="mt-1 block w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900"/></label>
              <label className="block text-sm font-bold">E-mailadres nogmaals<input name="emailConfirm" type="email" required className="mt-1 block w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900"/></label>
              <label className="block text-sm font-bold">Land<select name="country" required className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900"><option value="NL">Nederland · {euro(settings.shippingNl)}</option><option value="BE">België · {euro(settings.shippingBe)}</option></select></label>
              <label className="flex items-start gap-3 text-sm text-slate-700"><input type="checkbox" required className="mt-1 h-4 w-4"/><span>Ik begrijp dat de artikelen {settings.reservationHours} uur worden gereserveerd en dat ik per e-mail mijn adres moet doorgeven. Daarna ontvang ik een Tikkie.</span></label>
              {result && <p role="status" className={`rounded-xl p-4 text-sm font-semibold ${result.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}`}>{result.text}</p>}
              <button disabled={sending || marketClosed} className="w-full rounded-xl bg-[#a71930] px-5 py-4 text-lg font-extrabold text-white disabled:opacity-60">{sending ? "Bestelling reserveren..." : "Bestelling plaatsen"}</button>
              <p className="text-center text-xs text-slate-500">Je hoeft niet in te loggen. De bestelling is definitief nadat de betaling is ontvangen.</p>
            </form>
          </>}
        </div>
      </div>
    </div>}
  </div>;
}
