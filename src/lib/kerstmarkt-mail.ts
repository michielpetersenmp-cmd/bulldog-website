export type KerstmarktMailItem = {
  lotNumber: number;
  title: string;
  price: number;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  }[character] || character));
}

function euro(value: number) {
  return new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(value);
}

export function getKerstmarktConfirmationTemplate(input: {
  name: string;
  orderNumber: number;
  items: KerstmarktMailItem[];
  subtotal: number;
  shipping: number;
  total: number;
  country: "NL" | "BE";
  reservedUntil: string;
  marketUrl: string;
  testMode: boolean;
}) {
  const rows = [...input.items].sort((a, b) => a.lotNumber - b.lotNumber).map(item =>
    `<tr><td style="padding:10px;border-bottom:1px solid #e5e7eb"><strong>Artikel ${String(item.lotNumber).padStart(3, "0")}</strong><br><span style="color:#4b5563">${escapeHtml(item.title)}</span></td><td style="padding:10px;text-align:right;border-bottom:1px solid #e5e7eb;white-space:nowrap"><strong>${euro(item.price)}</strong></td></tr>`
  ).join("");
  const deadline = new Intl.DateTimeFormat("nl-NL", {
    dateStyle: "long", timeStyle: "short", timeZone: "Europe/Amsterdam",
  }).format(new Date(input.reservedUntil));
  const testNotice = input.testMode
    ? '<div style="border:2px solid #f4c95d;background:#fff8dc;padding:12px;border-radius:10px;font-weight:700">TESTMODUS — deze mail is alleen naar de eigen mailbox van de stichting gestuurd.</div>'
    : "";

  return {
    subject: `Bevestiging Bulldog Kerstmarkt bestelling K2026-${String(input.orderNumber).padStart(4, "0")}`,
    html: `<!doctype html><html lang="nl"><body style="margin:0;background:#eef4ef;font-family:Arial,sans-serif;color:#173b2d"><div style="max-width:640px;margin:0 auto;padding:24px 14px"><div style="background:#174d3a;color:#fff;padding:24px;border-radius:18px 18px 0 0;border-bottom:5px solid #d5ad45"><p style="margin:0;color:#f8df89;font-weight:700">STICHTING BULLDOG STEUNFONDS NEDERLAND</p><h1 style="margin:8px 0 0;font-size:28px">🎄 Bedankt voor je bestelling!</h1></div><div style="background:#fff;padding:26px;border-radius:0 0 18px 18px">${testNotice}<p style="font-size:17px;line-height:1.6">Beste ${escapeHtml(input.name)},</p><p style="font-size:16px;line-height:1.6">We hebben je bestelling op onze Bulldog Kerstmarkt ontvangen en de artikelen tijdelijk voor je gereserveerd.</p><p style="font-size:14px;color:#64748b"><strong>Bestelnummer:</strong> K2026-${String(input.orderNumber).padStart(4, "0")}</p><table role="presentation" style="width:100%;border-collapse:collapse;margin:20px 0;background:#f8faf8;border:1px solid #d9e3dc"><tbody>${rows}<tr><td style="padding:9px 10px">Artikelen</td><td style="padding:9px 10px;text-align:right">${euro(input.subtotal)}</td></tr><tr><td style="padding:9px 10px">Verzendkosten ${input.country === "BE" ? "België" : "Nederland"}</td><td style="padding:9px 10px;text-align:right">${euro(input.shipping)}</td></tr><tr style="background:#f9edbd"><td style="padding:13px 10px;font-size:18px"><strong>Totaal</strong></td><td style="padding:13px 10px;text-align:right;font-size:18px"><strong>${euro(input.total)}</strong></td></tr></tbody></table><div style="margin:22px 0;padding:17px;border-radius:12px;background:#fff7d6;border:1px solid #d5ad45"><strong>Wat moet je nu doen?</strong><p style="margin:8px 0 0;line-height:1.6">Beantwoord deze e-mail met je volledige naam, straat en huisnummer, postcode, woonplaats en land. Daarna sturen wij je per e-mail één Tikkie-link voor het totaalbedrag. Na ontvangst van de betaling worden de artikelen verzonden.</p></div><p style="font-size:14px;line-height:1.6;color:#7c2d12"><strong>Let op:</strong> je reservering is geldig tot ${deadline} uur. Levering vóór Kerstmis kunnen wij niet garanderen.</p><p style="margin:28px 0"><a href="${escapeHtml(input.marketUrl)}" style="display:inline-block;background:#a71930;color:#fff;text-decoration:none;padding:14px 22px;border-radius:10px;font-weight:700">Bekijk de Bulldog Kerstmarkt</a></p><p style="font-size:16px;line-height:1.6;margin-top:30px">Met vriendelijke groet,<br><strong>Stichting Bulldog Steunfonds Nederland</strong></p></div></div></body></html>`,
  };
}


export function getKerstmarktAdminTemplate(input: {
  name: string;
  email: string;
  orderNumber: number;
  items: KerstmarktMailItem[];
  subtotal: number;
  shipping: number;
  total: number;
  country: "NL" | "BE";
  reservedUntil: string;
  adminUrl: string;
}) {
  const rows = [...input.items].sort((a, b) => a.lotNumber - b.lotNumber).map(item =>
    \`<tr><td style="padding:10px;border-bottom:1px solid #e5e7eb"><strong>Artikel ${String(item.lotNumber).padStart(3, "0")}</strong><br><span style="color:#4b5563">${escapeHtml(item.title)}</span></td><td style="padding:10px;text-align:right;border-bottom:1px solid #e5e7eb;white-space:nowrap"><strong>${euro(item.price)}</strong></td></tr>\`
  ).join("");
  const deadline = new Intl.DateTimeFormat("nl-NL", {
    dateStyle: "long", timeStyle: "short", timeZone: "Europe/Amsterdam",
  }).format(new Date(input.reservedUntil));
  const reference = \`K2026-${String(input.orderNumber).padStart(4, "0")}\`;

  return {
    subject: \`Nieuwe kerstmarktbestelling ${reference} – ${euro(input.total)}\`,
    html: \`<!doctype html><html lang="nl"><body style="margin:0;background:#eef4ef;font-family:Arial,sans-serif;color:#173b2d"><div style="max-width:640px;margin:0 auto;padding:24px 14px"><div style="background:#a71930;color:#fff;padding:24px;border-radius:18px 18px 0 0;border-bottom:5px solid #d5ad45"><p style="margin:0;color:#f8df89;font-weight:700">BULLDOG KERSTMARKT 2026</p><h1 style="margin:8px 0 0;font-size:27px">🎄 Nieuwe bestelling!</h1></div><div style="background:#fff;padding:26px;border-radius:0 0 18px 18px"><p style="font-size:16px;line-height:1.6"><strong>Bestelnummer:</strong> ${reference}<br><strong>Naam:</strong> ${escapeHtml(input.name)}<br><strong>E-mailadres:</strong> <a href="mailto:${escapeHtml(input.email)}">${escapeHtml(input.email)}</a><br><strong>Land:</strong> ${input.country === "BE" ? "België" : "Nederland"}</p><table role="presentation" style="width:100%;border-collapse:collapse;margin:20px 0;background:#f8faf8;border:1px solid #d9e3dc"><tbody>${rows}<tr><td style="padding:9px 10px">Artikelen</td><td style="padding:9px 10px;text-align:right">${euro(input.subtotal)}</td></tr><tr><td style="padding:9px 10px">Verzendkosten</td><td style="padding:9px 10px;text-align:right">${euro(input.shipping)}</td></tr><tr style="background:#f9edbd"><td style="padding:13px 10px;font-size:18px"><strong>Totaal</strong></td><td style="padding:13px 10px;text-align:right;font-size:18px"><strong>${euro(input.total)}</strong></td></tr></tbody></table><div style="padding:16px;border-radius:12px;background:#fff7d6;border:1px solid #d5ad45"><strong>Reservering geldig tot:</strong> ${deadline} uur.<br>De klant is gevraagd deze e-mail te beantwoorden met de adresgegevens.</div><p style="margin:26px 0"><a href="${escapeHtml(input.adminUrl)}" style="display:inline-block;background:#174d3a;color:#fff;text-decoration:none;padding:14px 22px;border-radius:10px;font-weight:700">Open kerstmarktbeheer</a></p></div></div></body></html>\`,
  };
}
