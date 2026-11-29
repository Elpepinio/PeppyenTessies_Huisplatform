import { normAfwezigheid } from "../../lib/afwezigheid-logica";
import { plusDagen } from "../../lib/taken-logica";
import { C, S, SheetKop, datumKort, uid } from "./gedeeld";
import { ChevronRight } from "lucide-react";
import { useState } from "react";

// ════════════════════════════════════════════════════════════════════
// AFWEZIGHEID — wie is er wanneer niet (vakantie, vrije dagen)
// ════════════════════════════════════════════════════════════════════
export function periodeKort(a) {
  return a.van === a.tot ? datumKort(a.van) : `${datumKort(a.van)} – ${datumKort(a.tot)}`;
}

export function afwStatus(a, vandaag) {
  if (a.van <= vandaag && vandaag <= a.tot) return { t: `nu afwezig · terug ${datumKort(plusDagen(a.tot, 1)).toLowerCase()}`, k: C.rood };
  const n = Math.round((new Date(`${a.van}T12:00:00`) - new Date(`${vandaag}T12:00:00`)) / 86400000);
  return { t: n === 1 ? "vanaf morgen" : `over ${n} dagen`, k: n <= 7 ? C.oranje : C.muted };
}

export function AfwezigheidSheet({ afwezigheden, klanten, klantVan, namen, vandaag, sluit, bewaar, start = null }) {
  const leeg = { id: null, naam: "", klantId: "", van: "", tot: "", notitie: "", eigen: false };
  const [form, setForm] = useState(start ? { ...leeg, ...start } : null);
  const [oudOpen, setOudOpen] = useState(false);
  const komend = afwezigheden.filter(a => a.tot >= vandaag).sort((a, b) => a.van.localeCompare(b.van));
  const voorbij = afwezigheden.filter(a => a.tot < vandaag).sort((a, b) => b.van.localeCompare(a.van));
  const kan = form && form.naam.trim() && form.van;
  function opslaan() {
    const a = normAfwezigheid({ ...form, id: form.id || uid(), klantId: form.eigen ? null : form.klantId || null });
    bewaar(form.id ? afwezigheden.map(x => (x.id === form.id ? a : x)) : [...afwezigheden, a]);
    setForm(null);
  }
  const rij = (a) => {
    const st = afwStatus(a, vandaag);
    const k = a.klantId ? klantVan(a.klantId) : null;
    return (
      <button key={a.id} onClick={() => setForm({ ...a, klantId: a.klantId || "" })} style={{ ...S.rij, alignItems: "flex-start" }}>
        <span style={{ fontSize: 18 }}>🏖️</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontWeight: 600, fontSize: 15 }}>{a.eigen ? "🙋 " : ""}{a.naam}{a.eigen ? <span style={{ color: C.groen, fontWeight: 600 }}> · jouw vrije dagen</span> : ""}{k ? <span style={{ color: k.kleur || C.muted, fontWeight: 600 }}> · ● {k.naam}</span> : ""}</span>
          <span style={{ display: "block", fontSize: 13, color: C.muted }}>{periodeKort(a)}{a.notitie ? ` · ${a.notitie}` : ""}</span>
          {a.tot >= vandaag && <span style={{ display: "block", fontSize: 12, fontWeight: 700, color: st.k, marginTop: 2 }}>{st.t}</span>}
        </span>
        <ChevronRight size={16} color={C.licht} />
      </button>
    );
  };
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()} data-testid="afwezigheid-sheet">
        <SheetKop titel="🏖️ Afwezigheid" sluit={sluit} />
        <p style={{ ...S.hint, marginTop: 0 }}>Vakanties en vrije dagen van klanten, crew en cast. Valt een kickoff, PPM, call, akkoord of draaidag in zo'n periode, dan zie je een waarschuwing in het project en de planning.</p>
        {form ? (
          <div style={{ background: C.bg, borderRadius: 14, padding: 12, marginTop: 10, display: "grid", gap: 8 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, cursor: "pointer" }}>
              <input type="checkbox" aria-label="Dit ben ik zelf" checked={!!form.eigen} onChange={e => setForm(f => ({ ...f, eigen: e.target.checked, klantId: e.target.checked ? "" : f.klantId }))} style={{ marginTop: 2, width: 18, height: 18 }} />
              <span><b>🙋 Dit ben ik zelf</b><span style={{ display: "block", fontSize: 12, color: C.muted }}>Je eigen vakantie of vrije dagen: de app plant hier geen deadlines en telt ze niet als werkdag.</span></span>
            </label>
            <label style={{ fontSize: 12, color: C.muted, display: "grid", gap: 4 }}>Wie
              <input aria-label="Naam afwezige" list="afw-namen" value={form.naam} onChange={e => setForm(f => ({ ...f, naam: e.target.value }))} placeholder="Bijv. Leonie Schröder" style={S.inp} autoFocus={!form.naam} />
              <datalist id="afw-namen">{namen.map(n => <option key={n} value={n} />)}</datalist>
            </label>
            {!form.eigen && <label style={{ fontSize: 12, color: C.muted, display: "grid", gap: 4 }}>Klant (als het iemand van de klant is)
              <select aria-label="Klant afwezige" value={form.klantId || ""} onChange={e => setForm(f => ({ ...f, klantId: e.target.value }))} style={S.inp}>
                <option value="">— geen (crew, cast, eigen team) —</option>
                {klanten.map(k => <option key={k.id} value={k.id}>{k.naam}</option>)}
              </select>
            </label>}
            <div style={{ display: "flex", gap: 8 }}>
              <label style={{ flex: 1, minWidth: 0, fontSize: 12, color: C.muted, display: "grid", gap: 4 }}>Van
                <input type="date" aria-label="Afwezig van" value={form.van} onChange={e => setForm(f => ({ ...f, van: e.target.value, tot: !f.tot || f.tot < e.target.value ? e.target.value : f.tot }))} style={S.inp} />
              </label>
              <label style={{ flex: 1, minWidth: 0, fontSize: 12, color: C.muted, display: "grid", gap: 4 }}>Tot en met
                <input type="date" aria-label="Afwezig tot" value={form.tot} min={form.van || undefined} onChange={e => setForm(f => ({ ...f, tot: e.target.value }))} style={S.inp} />
              </label>
            </div>
            <input aria-label="Notitie afwezigheid" value={form.notitie} onChange={e => setForm(f => ({ ...f, notitie: e.target.value }))} placeholder="Notitie (optioneel) — bv. 'vervanger: Mark'" style={S.inp} />
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setForm(null)} style={{ ...S.knop(C.kaart, C.tekst), border: `1px solid ${C.rand2}`, flex: 1 }}>Annuleer</button>
              <button disabled={!kan} onClick={opslaan} style={{ ...S.knop(), flex: 2, opacity: kan ? 1 : 0.5 }}>Bewaren</button>
            </div>
            {form.id && <button onClick={() => { bewaar(afwezigheden.filter(x => x.id !== form.id)); setForm(null); }} style={{ background: "none", border: "none", color: C.rood, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Verwijderen</button>}
          </div>
        ) : (
          <button onClick={() => setForm({ ...leeg })} style={{ ...S.knop(), width: "100%", marginTop: 12 }}>＋ Afwezigheid toevoegen</button>
        )}
        <p style={S.label}>Komend & nu · {komend.length}</p>
        <div style={S.kaart}>
          {komend.map(rij)}
          {!komend.length && <p style={{ ...S.hint, padding: 12 }}>Niemand afwezig gepland.</p>}
        </div>
        {voorbij.length > 0 && (
          <>
            <button onClick={() => setOudOpen(!oudOpen)} style={{ background: "none", border: "none", color: C.muted, fontSize: 13, cursor: "pointer", marginTop: 10, fontFamily: "inherit" }}>{oudOpen ? "▾" : "▸"} Voorbij ({voorbij.length})</button>
            {oudOpen && <div style={S.kaart}>{voorbij.map(rij)}</div>}
          </>
        )}
      </div>
    </div>
  );
}

// Waarschuwing in een project: wie is er afwezig tijdens momenten die ertoe doen.
export function AfwezigheidMelding({ conflicten, klantVan, openPlanning, compact = false }) {
  if (!conflicten.length) return null;
  const perPersoon = new Map();
  for (const c of conflicten) {
    if (!perPersoon.has(c.afwezigheid.id)) perPersoon.set(c.afwezigheid.id, { a: c.afwezigheid, items: [] });
    perPersoon.get(c.afwezigheid.id).items.push(c.item);
  }
  return (
    <div data-testid="afwezig-melding" style={{ background: "#FFF4E5", border: "1px solid #F1D3A8", borderRadius: 12, padding: "10px 12px", margin: compact ? "0 0 8px" : "10px 0 4px" }}>
      {[...perPersoon.values()].map(({ a, items }) => {
        const k = a.klantId ? klantVan(a.klantId) : null;
        return (
          <div key={a.id} style={{ fontSize: 13, marginBottom: 4 }}>
            <b>🏖️ {a.naam}{k ? ` (${k.naam})` : ""} is afwezig {periodeKort(a).toLowerCase()}</b>
            <span style={{ display: "block", color: C.muted }}>
              Valt erin: {items.slice(0, 4).map(i => `${i.name.replace(/^📞\s*/, "")} (${datumKort(i.dueDate).toLowerCase()})`).join(", ")}{items.length > 4 ? ` en nog ${items.length - 4}` : ""}
            </span>
          </div>
        );
      })}
      {openPlanning && <button onClick={openPlanning} style={{ ...S.chip(false), padding: "4px 10px", fontSize: 12, marginTop: 4 }}>📅 Naar de planning</button>}
    </div>
  );
}
