// ════════════════════════════════════════════════════════════════════
// CADEAULIJST — prioriteit (favoriet eerst) en links
// Per categorie (persoon) krijgen cadeaus een volgorde: prio 1 = favoriet.
// Items zonder prio (oudere lijsten) komen erachter, op volgorde van toevoegen.
// ════════════════════════════════════════════════════════════════════

export function sorteerOpPrio(items) {
  return [...(items || [])].sort((a, b) =>
    (a.prio ?? Infinity) - (b.prio ?? Infinity) || (a.addedAt || 0) - (b.addedAt || 0));
}

// Hoogste prio + 1 binnen een categorie (nieuw cadeau komt onderaan).
export function volgendePrio(items, categorie) {
  const inCat = sorteerOpPrio((items || []).filter(i => i.category === categorie));
  return inCat.length + 1;
}

// Verschuif een cadeau binnen zijn categorie: "op" | "neer" | "top".
// Nummert daarna de hele categorie opnieuw 1..n (geeft een nieuwe items-array).
export function verschuifPrio(items, itemId, richting) {
  const item = (items || []).find(i => i.id === itemId);
  if (!item) return items;
  const volgorde = sorteerOpPrio(items.filter(i => i.category === item.category));
  const idx = volgorde.findIndex(i => i.id === itemId);
  const doel = richting === "top" ? 0 : richting === "op" ? idx - 1 : idx + 1;
  if (doel < 0 || doel >= volgorde.length || doel === idx) {
    // Wel netjes nummeren als er nog items zonder prio waren.
    if (volgorde.every((x, n) => x.prio === n + 1)) return items;
  } else {
    volgorde.splice(idx, 1);
    volgorde.splice(doel, 0, item);
  }
  const nieuw = new Map(volgorde.map((x, n) => [x.id, n + 1]));
  return items.map(i => (nieuw.has(i.id) ? { ...i, prio: nieuw.get(i.id) } : i));
}

// Link netjes maken: "bol.com/p/123" → "https://bol.com/p/123". Leeg/ongeldig → "".
export function normLink(invoer) {
  const t = String(invoer || "").trim();
  if (!t) return "";
  const met = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(met);
    if (!u.hostname.includes(".")) return "";
    return u.href;
  } catch { return ""; }
}

// Korte naam voor de link-knop: "www.bol.com" → "bol.com".
export function linkLabel(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "link"; }
}
