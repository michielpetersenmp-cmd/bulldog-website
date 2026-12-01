"use client";

import { useState } from "react";

export type KerstmarktSettingsData = {
  enabled: boolean;
  closesAt: string;
  shippingNl: number;
  shippingBe: number;
  reservationHours: number;
};

function inputDateTime(value: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(value)).replace(" ", "T");
}

export default function KerstmarktInstellingen({ initialSettings }: { initialSettings: KerstmarktSettingsData }) {
  const [settings, setSettings] = useState(initialSettings);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true); setMessage("");
    try {
      const closeValue = String(data.get("closesAt") || "");
      const response = await fetch("/api/admin/kerstmarkt", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "settings",
          enabled: data.get("enabled") === "on",
          closesAt: new Date(closeValue).toISOString(),
          shippingNl: data.get("shippingNl"),
          shippingBe: data.get("shippingBe"),
          reservationHours: data.get("reservationHours"),
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Instellingen opslaan is niet gelukt.");
      setSettings(json.settings);
      setMessage("Instellingen opgeslagen.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Instellingen opslaan is niet gelukt.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="mt-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
    <p className="text-sm font-bold uppercase tracking-widest text-red-700">Kerstmarktinstellingen</p>
    <h2 className="mt-1 text-2xl font-extrabold text-primary">Openstelling en verzendkosten</h2>
    <form onSubmit={save} className="mt-5 max-w-2xl">
      <label className="flex items-center gap-3 rounded-xl bg-emerald-50 p-4 font-extrabold text-emerald-950">
        <input name="enabled" type="checkbox" defaultChecked={settings.enabled} className="h-5 w-5"/>
        Kerstmarkt staat open
      </label>
      <label className="mt-4 block font-bold">Sluitingsdatum en tijd
        <input name="closesAt" type="datetime-local" defaultValue={inputDateTime(settings.closesAt)} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3"/>
      </label>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block font-bold">Verzendkosten Nederland (€)
          <input name="shippingNl" type="number" min="0" step="0.01" defaultValue={settings.shippingNl} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3"/>
        </label>
        <label className="block font-bold">Verzendkosten België (€)
          <input name="shippingBe" type="number" min="0" step="0.01" defaultValue={settings.shippingBe} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3"/>
        </label>
      </div>
      <label className="mt-4 block font-bold">Reservering geldig (uren)
        <input name="reservationHours" type="number" min="1" max="168" step="1" defaultValue={settings.reservationHours} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3"/>
      </label>
      {message && <p className={"mt-4 rounded-xl p-3 text-sm font-semibold " + (message.includes("opgeslagen") ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900")}>{message}</p>}
      <button disabled={busy} className="mt-5 w-full rounded-xl bg-primary px-5 py-3 font-extrabold text-white disabled:opacity-50">
        {busy ? "Bezig..." : "Instellingen opslaan"}
      </button>
    </form>
  </section>;
}
