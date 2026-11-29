import { momentTijd } from "../../lib/calls-logica";
import { isWeekend } from "../../lib/projecten-logica";
import { DRUKTE, DRUKTE_GRENS, perWeek, werkbelasting, werkplanningWaarschuwingen } from "../../lib/werkplanning-logica";
import { C, DAGKORT, S, SheetKop, datumKort } from "./gedeeld";
import { useState } from "react";

export function WerkplanningSheet({ werkLijsten, klantVan, vandaag, sluit, openProjectPlanning, openLijst, openAfwezigheid, ik }) {
  const [weken, setWeken] = useState(6);
  const [open, setOpen] = useState(vandaag);
  const maandag = (() => { const x = new Date(`${vandaag}T12:00:00`); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; })();
  const dagen = werkbelasting(werkLijsten, { vandaag, van: maandag, dagen: weken * 7 });
  const waarsch = werkplanningWaarschuwingen(dagen.filter(d => d.datum >= vandaag));
  const perW = perWeek(dagen);
  const kleurVan = { rustig: "#5E9C6E", druk: "#E3A51C", vol: C.rood };
  const gekozen = dagen.find(d => d.datum === open);
  const regelsVan = (d) => {
    const groepen = new Map();
    const voeg = (x, soort) => { if (!groepen.has(x.lijstId)) groepen.set(x.lijstId, { ...x, regels: [] }); groepen.get(x.lijstId).regels.push({ soort, x }); };
    d.draaidagen.forEach(x => voeg(x, "draai")); d.momenten.forEach(x => voeg(x, "moment")); d.deadlines.forEach(x => voeg(x, "deadline")); d.bezig.forEach(x => voeg(x, "bezig"));
    return [...groepen.values()];
  };
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={{ ...S.sheet, maxWidth: 820 }} onClick={e => e.stopPropagation()} data-testid="werkplanning">
        <SheetKop titel="📊 Werkplanning" sluit={sluit} />
        <p style={{ ...S.hint, marginTop: 0 }}>Al je projecten en losse werktaken samen. Per dag: 🎬 draaidag · 📍 vaste momenten · deadlines · ⏱ bezig (taken met een duur).</p>
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", margin: "6px 0 10px" }}>
          {[4, 6, 8].map(n => <button key={n} style={{ ...S.chip(weken === n), padding: "5px 11px", fontSize: 13 }} onClick={() => setWeken(n)}>{n} weken</button>)}
          <span style={{ flex: 1 }} />
          <span style={{ fontSize: 12, color: C.muted }}>{Object.entries(DRUKTE).map(([k, v]) => `${v.icoon} ${v.label}`).join("  ")}</span>
        </div>
        {waarsch.length > 0 && (
          <div data-testid="werkplanning-waarschuwingen" style={{ background: "#FFF4E5", border: "1px solid #F1D3A8", borderRadius: 12, padding: "8px 12px", marginBottom: 10, display: "grid", gap: 4 }}>
            {waarsch.slice(0, 8).map((w, n) => (
              <button key={n} onClick={() => setOpen(w.datum)} style={{ background: "none", border: "none", textAlign: "left", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 13, color: C.tekst }}>
                {w.soort === "dubbele-draaidag" ? "🎬🎬" : w.soort === "vrije-dag" ? "🙋" : w.soort === "draaidag-druk" ? "🎬" : "🔴"} <b>{datumKort(w.datum)}</b> — {w.tekst}
              </button>
            ))}
            {waarsch.length > 8 && <span style={{ fontSize: 12, color: C.muted }}>en nog {waarsch.length - 8}…</span>}
          </div>
        )}
        {perW.map(w => {
          const werkdagen = w.dagen.filter(d => !isWeekend(d.datum) || !d.leeg);
          const openInWeek = gekozen && w.dagen.some(d => d.datum === gekozen.datum);
          return (
            <div key={w.maandag} style={{ ...S.kaart, marginBottom: 8, padding: 10 }}>
              <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
                <b style={{ fontSize: 13, flex: 1 }}>Week van {datumKort(w.maandag).toLowerCase()}</b>
                <span style={{ fontSize: 12, color: C.muted }}>{DRUKTE[w.zwaarste].icoon} {w.totaal} {w.totaal === 1 ? "ding" : "dingen"}</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${werkdagen.length}, minmax(0, 1fr))`, gap: 4 }}>
                {werkdagen.map(d => {
                  const g = new Date(`${d.datum}T12:00:00`);
                  const verleden = d.datum < vandaag;
                  const actief = open === d.datum;
                  return (
                    <button key={d.datum} data-testid="wp-dag" data-datum={d.datum} onClick={() => setOpen(actief ? null : d.datum)}
                      style={{ border: `${actief ? 2 : 1}px solid ${actief ? C.groen : d.datum === vandaag ? C.rood : C.rand2}`, borderRadius: 10, padding: "6px 2px", background: d.vrij && d.vrij !== "Weekend" ? "#F3EEE3" : verleden ? "#FAF8F3" : C.kaart, cursor: "pointer", opacity: verleden ? 0.55 : 1, fontFamily: "inherit", minWidth: 0 }}>
                      <div style={{ fontSize: 11, color: C.muted }}>{DAGKORT[g.getDay()]} {g.getDate()}</div>
                      <div style={{ height: 6, borderRadius: 3, margin: "5px 6px", background: d.leeg ? "#EFE9DC" : kleurVan[d.niveau] }} />
                      <div style={{ fontSize: 12, fontWeight: 700, color: d.leeg ? C.licht : C.tekst, whiteSpace: "nowrap" }}>
                        {d.draaidagen.length ? "🎬" : ""}{d.momenten.length ? "📍" : ""}{d.score || (d.draaidagen.length ? "" : "–")}
                      </div>
                      {d.vrij && d.vrij !== "Weekend" && <div style={{ fontSize: 9, color: C.oranje, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.vrij === "Jouw vrije dag" ? "vrij" : d.vrij}</div>}
                    </button>
                  );
                })}
              </div>
              {openInWeek && (
                <div data-testid="wp-detail" style={{ marginTop: 10, borderTop: `1px solid ${C.rand2}`, paddingTop: 8 }}>
                  <b style={{ fontSize: 13 }}>{new Date(`${gekozen.datum}T12:00:00`).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" })}</b>
                  {gekozen.vrij && <span style={{ fontSize: 12, color: C.oranje, marginLeft: 6 }}>· {gekozen.vrij}</span>}
                  {gekozen.leeg && <p style={{ ...S.hint, margin: "6px 0 0" }}>Niets gepland.</p>}
                  {regelsVan(gekozen).map(gr => {
                    const k = gr.klantId ? klantVan(gr.klantId) : null;
                    return (
                      <div key={gr.lijstId} style={{ marginTop: 8 }}>
                        <button onClick={() => (gr.project ? openProjectPlanning(gr.lijstId) : openLijst(gr.lijstId))} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700, color: k?.kleur || C.groen, textAlign: "left" }}>
                          {gr.icoon} {gr.lijstNaam}{k ? ` · ${k.naam}` : ""} ›
                        </button>
                        {gr.regels.map((r, n) => (
                          <div key={n} style={{ fontSize: 13, padding: "2px 0 2px 16px", color: r.soort === "bezig" ? C.muted : C.tekst }}>
                            {r.soort === "draai" ? "🎬 Draaidag" : r.soort === "moment" ? `📍 ${r.x.naam}${momentTijd(r.x.item) ? ` · ${momentTijd(r.x.item)}` : ""}` : r.soort === "bezig" ? `⏱ bezig: ${r.x.naam}` : `• ${r.x.naam}`}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        <button onClick={() => openAfwezigheid({ eigen: true, naam: ik || "Ik" })} style={{ ...S.rij, color: C.groen, fontWeight: 700, fontSize: 14 }}>🙋 Eigen vrije dagen / vakantie toevoegen</button>
        <p style={{ ...S.hint, marginTop: 4 }}>Drukte: 🎬 draaidag = vol; anders telt elke deadline, elk vast moment en elke dag dat een taak bezig is als 1 — {DRUKTE_GRENS.druk}+ is druk, {DRUKTE_GRENS.vol}+ is vol.</p>
      </div>
    </div>
  );
}
