import { naarWerkdag } from "../../lib/projecten-logica";
import { plusDagen, vandaagStr } from "../../lib/taken-logica";
import { CalendarDays, Coffee, ChevronDown, Star, Sun, User, X } from "lucide-react";
import { createContext, useEffect, useRef, useState } from "react";

// Marge-doel (standaard minimaal 20%, streven 25%), overal in de projecten nodig.
export const MargeContext = createContext({ minimum: 20, doel: 25, zet: () => {} });

export const MARGE_KLEUR = { goed: "#2D4A3E", krap: "#C97D0C", "te-laag": "#C0392B" };

// ── Stijl (zelfde palet als de rest van Ons Huishouden) ─────────────
export const C = {
  bg: "#FAF6F0", kaart: "#FFFFFF", rand: "#EFE9DC", rand2: "#E4DCCB", tekst: "#2D2A26", groen: "#2D4A3E",
  terra: "#C86E4A", muted: "#8C8576", licht: "#B8B2A8", oranje: "#C97D0C", rood: "#C0392B", blauw: "#2C6E8C",
};

export const S = {
  app: { minHeight: "100vh", background: C.bg, color: C.tekst, fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', Segoe UI, Roboto, sans-serif" },
  header: { padding: "22px 16px 10px", display: "flex", alignItems: "center", gap: 8, maxWidth: 720, margin: "0 auto" },
  main: { padding: "4px 16px 150px", maxWidth: 720, margin: "0 auto" },
  titel: { margin: 0, fontSize: 24, fontWeight: 700, color: C.groen, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  kaart: { background: C.kaart, border: `1px solid ${C.rand}`, borderRadius: 16, overflow: "hidden", marginBottom: 14 },
  sectieKop: { fontSize: 12, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.05em", margin: "18px 4px 8px", display: "flex", alignItems: "center", gap: 6 },
  rij: { display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderBottom: `1px solid #F3EEE3`, cursor: "pointer", background: "none", border: "none", width: "100%", textAlign: "left", font: "inherit", color: "inherit" },
  inp: { background: C.bg, border: `1px solid ${C.rand2}`, borderRadius: 12, padding: "11px 14px", fontSize: 16, width: "100%", boxSizing: "border-box", color: C.tekst, fontFamily: "inherit" },
  knop: (bg = C.groen, kl = "#FAF6F0") => ({ background: bg, color: kl, border: "none", borderRadius: 12, padding: "11px 16px", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }),
  chip: (aan) => ({ border: `1px solid ${aan ? C.groen : C.rand2}`, background: aan ? C.groen : C.bg, color: aan ? "#FAF6F0" : C.tekst, borderRadius: 999, padding: "7px 12px", fontSize: 13, cursor: "pointer", fontWeight: aan ? 700 : 400, fontFamily: "inherit", whiteSpace: "nowrap" }),
  label: { fontSize: 12, color: C.muted, fontWeight: 700, margin: "16px 0 6px", display: "flex", alignItems: "center", gap: 6 },
  sheetAchter: { position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", zIndex: 100, display: "flex", alignItems: "flex-end", justifyContent: "center" },
  sheet: { background: C.kaart, width: "100%", maxWidth: 720, maxHeight: "90vh", overflowY: "auto", padding: "18px 18px 34px", borderTopLeftRadius: 22, borderTopRightRadius: 22, boxSizing: "border-box" },
  hint: { fontSize: 12, color: C.muted, margin: "6px 0 0", lineHeight: 1.45 },
};

export const KLANT_KLEUREN = ["#2D4A3E", "#C86E4A", "#2C6E8C", "#8A6FB0", "#C97D0C", "#4A7A6B", "#D6336C", "#7A2E3B"];

export const LIJST_ICONEN = ["📋", "✅", "🏠", "🧹", "🔧", "🛠️", "💼", "📞", "🎬", "📷", "🎨", "💡", "📚", "🧾", "🚗", "🎁", "🌱", "🧒", "📥", "⭐"];

export const TOEWIJSBAAR = ["Pepijn", "Tessa", "Jimmy"];

export const SLIM = {
  mijndag: { label: "Mijn dag", icoon: Sun, kleur: C.oranje },
  belangrijk: { label: "Belangrijk", icoon: Star, kleur: C.terra },
  gepland: { label: "Gepland", icoon: CalendarDays, kleur: C.blauw },
  aanmij: { label: "Aan mij toegewezen", icoon: User, kleur: C.groen },
  plank: { label: "Algemene taken – als er tijd is", icoon: Coffee, kleur: C.terra },
};

export const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function datumKort(s) {
  if (!s) return "";
  const v = vandaagStr();
  if (s === v) return "Vandaag";
  if (s === plusDagen(v, 1)) return "Morgen";
  if (s === plusDagen(v, -1)) return "Gisteren";
  const [j, m, d] = s.split("-").map(Number);
  return new Date(j, m - 1, d).toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" });
}

export function herinneringKort(h) {
  if (!h) return "";
  return `${datumKort(h.slice(0, 10))} ${h.slice(11, 16)}`;
}

export function nieuweLijstObject(naam, icoon, extra = {}) {
  return {
    id: uid(), name: naam, icon: icoon, type: "todo",
    categories: [{ id: "taken", label: "Taken", icon: "📌" }],
    items: [], history: {}, favorites: [], archief: [], createdAt: Date.now(), ...extra,
  };
}

export async function kopieer(tekst) {
  try { await navigator.clipboard.writeText(tekst); return true; } catch {
    try {
      const t = document.createElement("textarea");
      t.value = tekst; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); return true;
    } catch { return false; }
  }
}

export function base64ToUint8Array(base64) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from([...window.atob(b64)].map(c => c.charCodeAt(0)));
}

// ════════════════════════════════════════════════════════════════════
// OVERZICHT
// ════════════════════════════════════════════════════════════════════
// Lijsten per klant groeperen, met inklapbare klantkoppen. Wat je in- of
// uitklapt wordt per sectie op dit toestel onthouden. Korte lijsten (of maar
// één klant) blijven plat — dan heeft groeperen geen zin.
export function leesIngeklapt(sectie) {
  try { const v = JSON.parse(localStorage.getItem(`ingeklapt:${sectie}`) || "null"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}

export function KlantGroepen({ sectie, items, klantVan, render, samenvatting = null, minItems = 4, standaardDicht = true }) {
  const [staat, setStaat] = useState({});
  useEffect(() => { setStaat(leesIngeklapt(sectie)); }, [sectie]);
  const groepen = [];
  const perKlant = new Map();
  for (const l of items) {
    const id = l.project?.klantId || l.klantId || "";
    if (!perKlant.has(id)) { const g = { id, klant: id ? klantVan(id) : null, items: [] }; perKlant.set(id, g); groepen.push(g); }
    perKlant.get(id).items.push(l);
  }
  // Zonder klant altijd onderaan.
  groepen.sort((a, b) => (a.id ? 0 : 1) - (b.id ? 0 : 1));
  if (groepen.length < 2 || items.length < minItems) return <>{items.map(render)}</>;
  const isDicht = (id) => (staat[id || "_geen"] ?? standaardDicht);
  function zet(nieuw) {
    setStaat(nieuw);
    try { localStorage.setItem(`ingeklapt:${sectie}`, JSON.stringify(nieuw)); } catch { /* niets */ }
  }
  const allesDicht = groepen.every(g => isDicht(g.id));
  return (
    <>
      <button onClick={() => zet(Object.fromEntries(groepen.map(g => [g.id || "_geen", !allesDicht])))}
        style={{ ...S.rij, padding: "8px 14px", justifyContent: "flex-end", color: C.muted, fontSize: 12, fontWeight: 600 }}>
        {allesDicht ? "Alles uitklappen" : "Alles inklappen"} · {groepen.length} klanten
      </button>
      {groepen.map(g => {
        const dicht = isDicht(g.id);
        const kleur = g.klant?.kleur || C.muted;
        return (
          <div key={g.id || "_geen"} data-testid={`klantgroep-${sectie}`}>
            <button onClick={() => zet({ ...staat, [g.id || "_geen"]: !dicht })} aria-expanded={!dicht}
              style={{ ...S.rij, background: dicht ? C.kaart : "#FBF8F2", padding: "11px 14px" }}>
              <ChevronDown size={16} color={C.muted} style={{ transform: dicht ? "rotate(-90deg)" : "none", transition: "transform .15s", flexShrink: 0 }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: g.klant ? kleur : C.muted }}>● {g.klant?.naam || "Zonder klant"} <span style={{ fontWeight: 500, color: C.muted }}>· {g.items.length}</span></span>
                {dicht && samenvatting && <span style={{ display: "block", fontSize: 12, color: C.muted, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{samenvatting(g.items)}</span>}
              </span>
            </button>
            {!dicht && <div style={{ borderLeft: `3px solid ${g.klant ? kleur : C.rand2}`, marginLeft: 0 }}>{g.items.map(render)}</div>}
          </div>
        );
      })}
    </>
  );
}

// ════════════════════════════════════════════════════════════════════
// WERKPLANNING — al je projecten en losse werktaken samen, per dag
// ════════════════════════════════════════════════════════════════════
export const DAGKORT = ["zo", "ma", "di", "wo", "do", "vr", "za"];

// ── Begroting: offerte tegenover de kosten van alle namen + overige posten ──
export const euro = (n) => `€ ${Number(n || 0).toLocaleString("nl-NL", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

// ════════════════════════════════════════════════════════════════════
// CIJFERS — omzet, scoringskans, winst, klanten (per jaar)
// ════════════════════════════════════════════════════════════════════
export const MAAND_KORT = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

// ════════════════════════════════════════════════════════════════════
// SHEETS
// ════════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════════
// CALLS PER PROJECT — notities + taken die uit een call komen
// ════════════════════════════════════════════════════════════════════
// Spraak → tekst (doorlopend), voor het inspreken van notities.
export function useSpraak() {
  const [luistert, setLuistert] = useState(false);
  const [hint, setHint] = useState(null);
  const ref = useRef(null);
  useEffect(() => () => { try { ref.current?.abort(); } catch { /* niets */ } }, []);
  function toggle(opTekst) {
    if (luistert) { try { ref.current?.stop(); } catch { /* al gestopt */ } return; }
    const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) { setHint("Inspreken kan hier niet rechtstreeks — gebruik de 🎤 op je iPhone-toetsenbord."); return; }
    setHint(null);
    let r;
    try { r = new SR(); } catch { setHint("Inspreken lukte niet — gebruik de 🎤 op je toetsenbord."); return; }
    r.lang = "nl-NL"; r.interimResults = true; r.continuous = true;
    r.onresult = (e) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      opTekst(t.trim());
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setHint("Geen toegang tot de microfoon — zet die aan voor Safari in Instellingen › Apps › Safari.");
      else if (e.error !== "aborted" && e.error !== "no-speech") setHint("Inspreken lukte niet — probeer opnieuw.");
    };
    r.onend = () => { setLuistert(false); ref.current = null; };
    ref.current = r;
    setLuistert(true);
    try { r.start(); } catch { setLuistert(false); }
  }
  return { luistert, hint, setHint, toggle };
}

export function SheetKop({ titel, sluit }) {
  return (
    <div style={{ display: "flex", alignItems: "center", marginBottom: 6 }}>
      <h2 style={{ margin: 0, flex: 1, fontSize: 18, color: C.groen }}>{titel}</h2>
      <button onClick={sluit} aria-label="Sluiten" style={{ background: "none", border: "none", cursor: "pointer", padding: 6 }}><X size={20} color={C.licht} /></button>
    </div>
  );
}

// Weekenddeadline → werkdag: taken ná het anker (offset > 0, bv. post) naar
// de maandag, de rest naar de vrijdag ervoor — maar nooit vóór vandaag.
export function werkdagVoorTaak(i, vandaag) {
  const richting = (Number(i.offset) || 0) > 0 ? 1 : -1;
  let d = naarWerkdag(i.dueDate, richting);
  if (d < vandaag) d = naarWerkdag(i.dueDate, 1);
  return d;
}
