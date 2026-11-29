import { afwezigOpDatum, afwezigheidConflicten } from "../../lib/afwezigheid-logica";
import { callVoorMoment, isDraaiMoment, momentTijd } from "../../lib/calls-logica";
import { FASES, draaidagenVan, duurVan, feestdagNaam, isKritiek, isVastePlanning, isVrijeDag, isWeekend, naarWerkdag, opvolgersVan, plusWerkdagen, spelingVan, startVan, voorgangersVan } from "../../lib/projecten-logica";
import { dagenTussen, plusDagen } from "../../lib/taken-logica";
import { AfwezigheidMelding, periodeKort } from "./afwezigheid";
import { C, S, SheetKop, datumKort } from "./gedeeld";
import { VerschuifVoorvertoning } from "./projectkop";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// ════════════════════════════════════════════════════════════════════
// PLANNING PER PROJECT — tijdlijn (lijst) en tijdbalk (gantt)
// Geïnspireerd op GitHub Projects (roadmap: slepen, vaste momenten als
// lijnen, zoom) en frappe/gantt (afhankelijkheden: opvolgers schuiven mee).
// Modus 🔗 Keten: alleen taken die op de verzette taak wachten schuiven mee.
// Modus ⏩ Alles erna: alles wat later kwam (tot draaidag/oplevering).
// Modus Los: alleen de taak zelf.
// ════════════════════════════════════════════════════════════════════
export const PLAN_MODI = [["keten", "🔗 Keten"], ["alles", "⏩ Alles erna"], ["los", "Los"]];

export const MODUS_UITLEG = {
  keten: "Verzet je een taak, dan schuiven de taken die erop wachten mee — met hun eigen wachttijd.",
  alles: "Verzet je een taak, dan schuift alles erna mee (tot de draaidag of oplevering).",
  los: "Alleen de taak die je verzet verandert.",
};

export function SpelingLabel({ n }) {
  if (n == null) return null;
  const kleur = n < 0 ? C.rood : n <= 1 ? C.oranje : C.groen;
  return <span title="Werkdagen speling tot het volgende vaste moment" style={{ fontSize: 11, fontWeight: 700, color: kleur, background: `${kleur}14`, borderRadius: 999, padding: "2px 7px", whiteSpace: "nowrap" }}>{n < 0 ? `${-n} wd te laat` : `${n} wd speling`}</span>;
}

export function PlanningSheet({ afwezigheden = [], klantVan = () => null, openAfwezigheid, voegVoorganger, haalVoorgangerWeg, zetDuurFn, voorbeeldAnker, bewaarKeten, lijst, vandaag, sluit, schuif, herstel, zetVast, weekendWeg, koppel, wachtDagen, stelVoor, verzetMomentFn, verschuifAnker, planCall, openMomentCall, metSuggesties = [] }) {
  const p = lijst.project || {};
  const heeftKeten = (lijst.items || []).some(i => !i.checked && voorgangersVan(i).length);
  const [modus, setModus] = useState(() => { try { return localStorage.getItem("planning-modus") || (heeftKeten ? "keten" : "alles"); } catch { return heeftKeten ? "keten" : "alles"; } });
  const [weergave, setWeergave] = useState(() => (typeof window !== "undefined" && window.innerWidth >= 900 ? "balk" : "lijst"));
  const [laatste, setLaatste] = useState(null);
  const [geraakt, setGeraakt] = useState([]);
  const [koppelOpen, setKoppelOpen] = useState(null);
  const [melding, setMelding] = useState(null);
  const [planOpen, setPlanOpen] = useState(null); // { onderwerp, met, datum, tijd }
  const [ankerVoorstel, setAnkerVoorstel] = useState(null); // { soort, datum, nieuw }
  const [alleenKritiek, setAlleenKritiek] = useState(false);
  const [laatsteInfo, setLaatsteInfo] = useState(null);
  useEffect(() => { if (!geraakt.length) return; const t = setTimeout(() => setGeraakt([]), 2500); return () => clearTimeout(t); }, [geraakt]);
  const zetModus = (m) => { setModus(m); try { localStorage.setItem("planning-modus", m); } catch { /* niets */ } };
  const open = (lijst.items || []).filter(i => !i.checked);
  const perId = new Map((lijst.items || []).map(i => [i.id, i]));
  const metDatum = open.filter(i => i.dueDate).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || (isVastePlanning(b) ? 1 : 0) - (isVastePlanning(a) ? 1 : 0));
  const zonder = open.filter(i => !i.dueDate);
  const inWeekend = metDatum.filter(i => isVrijeDag(i.dueDate) && !isVastePlanning(i));
  const markers = [
    ...draaidagenVan(p).map((d, n, alle) => ({ datum: d.datum, label: `🎬 Draaidag${alle.length > 1 ? ` ${n + 1}` : ""}`, kleur: C.groen, ...(n === 0 ? { anker: "draaidag" } : {}) })),
    ...(p.opleverdatum ? [{ datum: p.opleverdatum, label: p.opleverOnbekend ? "📦 Oplevering (voorlopig)" : "📦 Oplevering", kleur: "#2C6E8C", anker: "opleverdatum" }] : []),
  ];

  function snapshotNu() {
    return {
      ...Object.fromEntries((lijst.items || []).map(i => [i.id, { dueDate: i.dueDate || null, herinnering: i.herinnering || null, note: i.note || "", datumHandmatig: !!i.datumHandmatig, voorgangers: voorgangersVan(i), duur: duurVan(i) }])),
      _project: { draaidag: p.draaidag || null, draaidagen: p.draaidagen || null, opleverdatum: p.opleverdatum || null, calls: p.calls || [] },
    };
  }
  function verzet(taak, datum, tijd) {
    if (!datum || (datum === taak.dueDate && (!tijd || tijd === momentTijd(taak)))) return;
    const snapshot = snapshotNu();
    const r = isVastMoment(taak) ? verzetMomentFn(taak.id, { datum, tijd }, modus === "keten") : schuif(taak.id, datum, modus);
    const n = r?.meegeschoven?.length || 0;
    setGeraakt([taak.id, ...(r?.meegeschoven || [])]);
    setLaatste({ snapshot, ids: Object.keys(snapshot), tekst: `"${taak.name}" → ${datumKort(datum).toLowerCase()}${tijd ? ` om ${tijd}` : ""}${r?.draaidag ? " (draaidag verzet)" : ""}${n ? ` · ${n} ${n === 1 ? "taak schoof" : "taken schoven"} mee` : ""}${r?.conflicten?.length ? ` · ⚠️ ${r.conflicten.length} vaste ${r.conflicten.length === 1 ? "taak komt" : "taken komen"} in de knel` : ""}` });
  }
  function koppelAan(taak, naId) {
    if (!naId) return;
    const snapshot = snapshotNu();
    const r = voegVoorganger(taak.id, naId);
    if (r?.fout) { setMelding(r.fout); return; }
    setMelding(null);
    setGeraakt([taak.id, ...(r?.meegeschoven || [])]);
    setLaatste({ snapshot, tekst: `"${taak.name}" wacht nu (ook) op "${perId.get(naId)?.name}"` });
  }
  function ontkoppel(taak, naId) {
    const snapshot = snapshotNu();
    haalVoorgangerWeg(taak.id, naId);
    setLaatste({ snapshot, tekst: `"${taak.name}" wacht niet meer op "${perId.get(naId)?.name}"` });
  }
  function wacht(taak, naId, n) {
    const snapshot = snapshotNu();
    const r = wachtDagen(taak.id, n, naId);
    setGeraakt([taak.id, ...(r?.meegeschoven || [])]);
    setLaatste({ snapshot, tekst: `Wachttijd "${taak.name}" → ${n} wd${r?.meegeschoven?.length ? ` · ${r.meegeschoven.length} schoven mee` : ""}` });
  }
  function duur(taak, n) {
    const snapshot = snapshotNu();
    const r = zetDuurFn(taak.id, n);
    setGeraakt([taak.id, ...(r?.meegeschoven || [])]);
    setLaatste({ snapshot, tekst: `Duur "${taak.name}" → ${n} wd${r?.meegeschoven?.length ? ` · ${r.meegeschoven.length} schoven mee` : ""}` });
  }
  const stapKnop = { background: C.bg, border: `1px solid ${C.rand2}`, borderRadius: 8, width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0, color: C.groen, flexShrink: 0 };
  const isVastMoment = (i) => isVastePlanning(i) && !i.vast;
  const afwConflicten = afwezigheidConflicten(lijst, afwezigheden);
  const afwVan = (id) => afwConflicten.filter(c => c.item.id === id).map(c => c.afwezigheid);
  // Relevante afwezigheden voor dit project (klant of ingeplande mensen) — voor de tijdbalk.
  const afwBanden = afwezigheden.filter(a => (a.klantId && a.klantId === p.klantId) || afwConflicten.some(c => c.afwezigheid.id === a.id));
  function stelAnkerVoor(soort, datum) {
    if (!datum) return;
    setAnkerVoorstel({ soort, datum, nieuw: voorbeeldAnker({ [soort]: datum }) });
  }
  function verzetAnker(soort, datum) {
    if (!datum) return;
    setAnkerVoorstel(null);
    const snapshot = snapshotNu();
    const voor = new Map((lijst.items || []).map(i => [i.id, i.dueDate]));
    const nieuw = verschuifAnker({ [soort]: datum });
    const ids = (nieuw?.items || []).filter(i => voor.get(i.id) !== i.dueDate).map(i => i.id);
    setGeraakt(ids);
    setLaatste({ snapshot, tekst: `${soort === "draaidag" ? "🎬 Draaidag" : "📦 Oplevering"} → ${datumKort(datum).toLowerCase()} · ${ids.length} ${ids.length === 1 ? "taak schoof" : "taken schoven"} mee` });
  }
  function bevestigPlan() {
    if (!planOpen?.datum) return;
    const snapshot = snapshotNu();
    const id = planCall(planOpen);
    setGeraakt(id ? [id] : []);
    setLaatste({ snapshot, tekst: `📞 ${planOpen.onderwerp || "Call"} ingepland op ${datumKort(planOpen.datum).toLowerCase()}${planOpen.tijd ? ` om ${planOpen.tijd}` : ""}` });
    setPlanOpen(null);
  }

  // Lijstweergave: weken + vaste momenten tussen de taken.
  const week = (d) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const regels = [];
  let vorigeWeek = null;
  [...metDatum.map(i => ({ soort: "taak", datum: i.dueDate, i })), ...markers.map(m => ({ soort: "marker", ...m }))]
    .sort((a, b) => a.datum.localeCompare(b.datum) || (a.soort === "marker" ? -1 : 1) - (b.soort === "marker" ? -1 : 1))
    .forEach(r => { const w = week(r.datum); if (w !== vorigeWeek) { regels.push({ soort: "week", w }); vorigeWeek = w; } regels.push(r); });

  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={{ ...S.sheet, maxWidth: weergave === "balk" ? 1180 : 720 }} onClick={e => e.stopPropagation()} data-testid="planning-sheet">
        <SheetKop titel="📅 Planning" sluit={sluit} />
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: -4 }}>
          <p style={{ ...S.hint, margin: 0, flex: 1, minWidth: 140 }}>{lijst.icon} {lijst.name}</p>
          <div role="tablist" aria-label="Weergave" style={{ display: "flex", gap: 4 }}>
            {[["lijst", "☰ Lijst"], ["balk", "▭ Tijdbalk"]].map(([k, l]) => <button key={k} role="tab" aria-selected={weergave === k} style={{ ...S.chip(weergave === k), padding: "5px 11px", fontSize: 13 }} onClick={() => setWeergave(k)}>{l}</button>)}
          </div>
        </div>

        <div style={{ background: C.bg, border: `1px solid ${C.rand2}`, borderRadius: 12, padding: "10px 12px", margin: "10px 0 8px" }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }} role="radiogroup" aria-label="Meeschuiven">
            <span style={{ fontSize: 12, fontWeight: 700, color: C.muted, marginRight: 2 }}>Meeschuiven:</span>
            {PLAN_MODI.map(([k, l]) => <button key={k} role="radio" aria-checked={modus === k} data-testid={`modus-${k}`} style={{ ...S.chip(modus === k), padding: "5px 11px", fontSize: 13 }} onClick={() => zetModus(k)}>{l}</button>)}
          </div>
          <p style={{ ...S.hint, margin: "6px 0 0" }}>{MODUS_UITLEG[modus]}</p>
          {modus === "keten" && (
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, color: heeftKeten ? C.muted : C.oranje, flex: 1, minWidth: 160 }}>{heeftKeten ? "Tik bij een taak op ⛓ om in te stellen waar hij op wacht." : "Nog geen afhankelijkheden. Laat een voorstel maken op basis van de huidige volgorde:"}</span>
              <button onClick={() => { const snapshot = snapshotNu(); const r = stelVoor(heeftKeten); setLaatste({ snapshot, ids: Object.keys(snapshot), tekst: `${r?.gekoppeld || 0} taken gekoppeld op volgorde` }); }} style={{ ...S.chip(false), padding: "5px 11px", fontSize: 12, color: C.groen, fontWeight: 700 }}>
                {heeftKeten ? "↻ Opnieuw voorstellen" : "✨ Voorstel maken"}
              </button>
              {heeftKeten && p.sjabloonId && bewaarKeten && (
                <button onClick={() => { const r = bewaarKeten(); setLaatste(null); setMelding(null); setGeraakt([]); if (r) setLaatsteInfo(r); }} style={{ ...S.chip(false), padding: "5px 11px", fontSize: 12 }}>📐 Keten in sjabloon bewaren</button>
              )}
            </div>
          )}
        </div>
        {laatste && (
          <div data-testid="planning-melding" style={{ display: "flex", gap: 8, alignItems: "center", background: "#2D4A3E0D", borderRadius: 12, padding: "8px 12px", marginBottom: 8, fontSize: 13 }}>
            <span style={{ flex: 1, minWidth: 0 }}>✓ {laatste.tekst}</span>
            <button onClick={() => { herstel(laatste.snapshot); setGeraakt([]); setLaatste(null); }} style={{ ...S.chip(false), padding: "5px 10px", fontSize: 12 }}>↩︎ Ongedaan maken</button>
          </div>
        )}
        {melding && <p style={{ ...S.hint, color: C.rood, margin: "0 0 8px" }}>{melding}</p>}
        {laatsteInfo && <p style={{ ...S.hint, color: C.groen, fontWeight: 700, margin: "0 0 8px" }}>{laatsteInfo}</p>}
        <AfwezigheidMelding conflicten={afwConflicten} klantVan={klantVan} compact />
        {ankerVoorstel && (
          <div data-testid="anker-voorstel" style={{ border: `2px solid ${C.groen}`, borderRadius: 14, padding: 12, margin: "0 0 8px", display: "grid", gap: 8 }}>
            <b style={{ fontSize: 14 }}>{ankerVoorstel.soort === "draaidag" ? "🎬 Draaidag" : "📦 Oplevering"} → {datumKort(ankerVoorstel.datum)}?</b>
            <VerschuifVoorvertoning oud={lijst} nieuw={ankerVoorstel.nieuw} afwezigheden={afwezigheden} klantVan={klantVan} />
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setAnkerVoorstel(null)} style={{ ...S.knop(C.bg, C.tekst), border: `1px solid ${C.rand2}`, flex: 1 }}>Annuleer</button>
              <button onClick={() => verzetAnker(ankerVoorstel.soort, ankerVoorstel.datum)} style={{ ...S.knop(), flex: 2 }}>Doorvoeren</button>
            </div>
          </div>
        )}
        {(() => {
          const kritiek = metDatum.filter(i => isKritiek(lijst, i));
          const telaat = metDatum.filter(i => (spelingVan(lijst, i) ?? 0) < 0);
          if (!kritiek.length) return null;
          return (
            <div data-testid="kritiek-pad" style={{ display: "flex", gap: 8, alignItems: "center", background: telaat.length ? "#FBEDE8" : "#FFF6F2", border: `1px solid ${telaat.length ? "#E8B4A6" : "#F1D3C6"}`, borderRadius: 12, padding: "8px 12px", margin: "0 0 8px", fontSize: 13 }}>
              <span style={{ flex: 1 }}>🔴 <b>{kritiek.length} {kritiek.length === 1 ? "taak" : "taken"} op het kritieke pad</b>{telaat.length ? ` — ${telaat.length} al te laat` : ""}. Loopt er één uit, dan haal je de draaidag/oplevering niet.</span>
              <button onClick={() => setAlleenKritiek(!alleenKritiek)} style={{ ...S.chip(alleenKritiek), padding: "4px 10px", fontSize: 12 }}>{alleenKritiek ? "Alles tonen" : "Alleen deze"}</button>
            </div>
          );
        })()}
        {inWeekend.length > 0 && (
          <div style={{ background: "#FFF4E5", border: "1px solid #F1D3A8", borderRadius: 12, padding: "10px 12px", margin: "0 0 8px", display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ flex: 1, fontSize: 13 }}>⚠️ {inWeekend.length} {inWeekend.length === 1 ? "deadline valt" : "deadlines vallen"} in het weekend of op een feestdag.</span>
            <button onClick={() => weekendWeg(inWeekend.map(i => i.id))} style={{ ...S.knop(), padding: "7px 12px", fontSize: 13 }}>Naar werkdagen</button>
          </div>
        )}

        {planOpen ? (
          <div data-testid="plan-call" style={{ background: C.bg, border: `1px solid ${C.rand2}`, borderRadius: 12, padding: 12, margin: "0 0 8px", display: "grid", gap: 8 }}>
            <b style={{ fontSize: 14 }}>📞 Call of afspraak inplannen</b>
            <input aria-label="Onderwerp" value={planOpen.onderwerp} onChange={e => setPlanOpen(v => ({ ...v, onderwerp: e.target.value }))} placeholder="Bijv. Review rough cut, Locatiebezoek, Call regisseur" style={S.inp} />
            <input aria-label="Met wie (gepland)" list="plan-met" value={planOpen.met} onChange={e => setPlanOpen(v => ({ ...v, met: e.target.value }))} placeholder="Met wie (optioneel)" style={S.inp} />
            <datalist id="plan-met">{metSuggesties.map(n => <option key={n} value={n} />)}</datalist>
            <div style={{ display: "flex", gap: 8 }}>
              <input type="date" aria-label="Datum afspraak" value={planOpen.datum} onChange={e => setPlanOpen(v => ({ ...v, datum: e.target.value }))} style={{ ...S.inp, flex: 1, minWidth: 0 }} />
              <input type="time" aria-label="Tijd afspraak" value={planOpen.tijd} onChange={e => setPlanOpen(v => ({ ...v, tijd: e.target.value }))} style={{ ...S.inp, width: 110 }} />
            </div>
            {(() => {
              const weg = !planOpen.datum ? [] : planOpen.met?.trim() ? afwezigOpDatum(afwezigheden, planOpen.datum, { naam: planOpen.met }) : afwezigOpDatum(afwezigheden, planOpen.datum, { klantId: p.klantId || "__geen" });
              const uniek = [...new Map(weg.map(a => [a.id, a])).values()];
              return uniek.length ? <p style={{ ...S.hint, margin: 0, color: C.oranje, fontWeight: 700 }}>⚠️ {uniek.map(a => `${a.naam} is dan afwezig (${periodeKort(a).toLowerCase()})`).join(" · ")}</p> : null;
            })()}
            <p style={{ ...S.hint, margin: 0 }}>Komt als vast moment in de planning (met een melding een uur van tevoren) en bij 📞 Calls, waar je straks je notities maakt.</p>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setPlanOpen(null)} style={{ ...S.knop(C.bg, C.tekst), border: `1px solid ${C.rand2}`, flex: 1 }}>Annuleer</button>
              <button disabled={!planOpen.datum} onClick={bevestigPlan} style={{ ...S.knop(), flex: 2, opacity: planOpen.datum ? 1 : 0.5 }}>Inplannen</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setPlanOpen({ onderwerp: "", met: "", datum: plusWerkdagen(vandaag, 1), tijd: "10:00" })} style={{ ...S.rij, color: C.groen, fontWeight: 700, fontSize: 14, padding: "8px 4px", marginBottom: 4 }}>
            <Plus size={16} /> Call of afspraak inplannen
          </button>
        )}
        {openAfwezigheid && !planOpen && (
          <button onClick={openAfwezigheid} style={{ ...S.rij, color: C.muted, fontSize: 13, padding: "4px 4px 8px" }}>🏖️ Afwezigheid (vakanties) beheren{afwBanden.length ? ` · ${afwBanden.length} relevant` : ""}</button>
        )}

        {weergave === "balk" ? (
          <Tijdbalk lijst={lijst} taken={metDatum} markers={markers} vandaag={vandaag} geraakt={geraakt} verzet={verzet} isVastMoment={isVastMoment} banden={afwBanden} afwVan={afwVan} />
        ) : (
          <div style={S.kaart}>
            {regels.map((r, n) => {
              if (r.soort === "week") return <div key={`w${r.w}`} style={{ padding: "6px 12px", fontSize: 11, fontWeight: 700, color: C.muted, background: C.bg, letterSpacing: 0.4 }}>WEEK VAN {datumKort(r.w).toUpperCase()}</div>;
              if (r.soort === "marker") return (
                <div key={`m${n}`} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", fontSize: 13, fontWeight: 700, color: r.kleur, background: `${r.kleur}12`, borderBottom: "1px solid #F3EEE3" }}>
                  <span style={{ flex: 1 }}>{r.label} · {datumKort(r.datum)}</span>
                  {r.anker && (
                    <label style={{ position: "relative", fontSize: 12, fontWeight: 600, color: r.kleur, cursor: "pointer", border: `1px solid ${r.kleur}55`, borderRadius: 999, padding: "3px 10px", background: "#FFFFFF" }}>
                      ✏️ Verzetten
                      <input type="date" aria-label={`${r.label} verzetten`} value={r.datum} onChange={e => e.target.value && stelAnkerVoor(r.anker, e.target.value)} style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", cursor: "pointer" }} />
                    </label>
                  )}
                </div>
              );
              const i = r.i;
              if (alleenKritiek && !isKritiek(lijst, i)) return null;
              const vastMoment = isVastMoment(i);
              const weekend = isVrijeDag(i.dueDate) && !vastMoment;
              const telaat = i.dueDate < vandaag;
              const voorgs = voorgangersVan(i).map(v => ({ ...v, t: perId.get(v.id) })).filter(v => v.t);
              const voor = voorgs[0]?.t || null;
              const kritiek = isKritiek(lijst, i);
              const speling = spelingVan(lijst, i);
              return (
                <div key={i.id} data-testid="planning-regel" style={{ padding: "7px 10px", borderBottom: "1px solid #F3EEE3", background: geraakt.includes(i.id) ? "#FFF6D6" : "transparent", transition: "background .6s" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <button aria-label={`${i.name} een werkdag eerder`} style={stapKnop} onClick={() => verzet(i, plusWerkdagen(i.dueDate, -1))}><ChevronLeft size={16} /></button>
                    <label style={{ width: 82, flexShrink: 0, position: "relative", fontSize: 13, textAlign: "center", cursor: "pointer", color: telaat ? C.rood : weekend ? C.oranje : C.muted, fontWeight: i.datumHandmatig ? 700 : 400, borderBottom: `1px dashed ${C.rand2}` }}>
                      {datumKort(i.dueDate)}{weekend ? " ⚠️" : ""}
                      {vastMoment && momentTijd(i) && <span style={{ display: "block", fontSize: 11, fontWeight: 700, color: C.groen }}>{momentTijd(i)}</span>}
                      {duurVan(i) > 1 && <span style={{ display: "block", fontSize: 10, color: C.muted }}>vanaf {datumKort(startVan(i)).toLowerCase()}</span>}
                      {feestdagNaam(i.dueDate) && <span style={{ display: "block", fontSize: 10, color: C.oranje }}>{feestdagNaam(i.dueDate)}</span>}
                      <input type="date" aria-label={`Datum ${i.name}`} value={i.dueDate} onChange={e => e.target.value && verzet(i, e.target.value)} style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", cursor: "pointer" }} />
                    </label>
                    <button aria-label={`${i.name} een werkdag later`} style={stapKnop} onClick={() => verzet(i, plusWerkdagen(i.dueDate, 1))}><ChevronRight size={16} /></button>
                    <span style={{ flex: 1, minWidth: 0, fontSize: 14, marginLeft: 4 }}>{FASES.find(f => f.id === i.category)?.icon || ""} {i.name}</span>
                    {!vastMoment && (
                      <button aria-label={i.vast ? `${i.name} losmaken` : `${i.name} vastzetten`} title={i.vast ? "Vast — schuift niet mee" : "Vastzetten"} onClick={() => zetVast(i.id, !i.vast)}
                        style={{ background: "none", border: "none", cursor: "pointer", padding: 4, fontSize: 14, opacity: i.vast ? 1 : 0.3 }}>📌</button>
                    )}
                  </div>
                  {afwVan(i.id).length > 0 && (
                    <div style={{ margin: "4px 0 0 72px", fontSize: 12, fontWeight: 700, color: C.oranje }}>
                      🏖️ {afwVan(i.id).map(a => `${a.naam} afwezig ${periodeKort(a).toLowerCase()}`).join(" · ")}
                    </div>
                  )}
                  {vastMoment && (
                    <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "4px 0 0 72px", flexWrap: "wrap", fontSize: 12 }}>
                      <span style={{ color: C.groen, fontWeight: 700 }}>📍 Vast moment</span>
                      {isDraaiMoment(i) ? (
                        <span style={{ color: C.muted }}>verzetten = de draaidag verzetten (planning schuift mee)</span>
                      ) : (
                        <>
                          <label style={{ display: "flex", alignItems: "center", gap: 4, color: C.muted }}>🕒
                            <input type="time" aria-label={`Tijd ${i.name}`} value={momentTijd(i) || ""} onChange={e => e.target.value && verzet(i, i.dueDate, e.target.value)} style={{ border: `1px solid ${C.rand2}`, borderRadius: 8, padding: "3px 6px", fontSize: 14, fontFamily: "inherit", background: C.kaart, color: C.tekst }} />
                          </label>
                          <button onClick={() => openMomentCall(i)} style={{ ...S.chip(!!callVoorMoment(lijst, i)), padding: "3px 10px", fontSize: 12 }}>
                            📞 {callVoorMoment(lijst, i)?.notities?.trim() ? "Call-notities" : "Notities maken"}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                  {!vastMoment && (
                    <div style={{ display: "flex", alignItems: "center", gap: 6, margin: "4px 0 0 72px", flexWrap: "wrap" }}>
                      <button aria-label={`Afhankelijkheid ${i.name}`} onClick={() => setKoppelOpen(koppelOpen === i.id ? null : i.id)}
                        style={{ background: "none", border: "none", cursor: "pointer", padding: 0, fontSize: 12, color: voor ? C.groen : C.licht, fontFamily: "inherit", textAlign: "left" }}>
                        ⛓ {voorgs.length ? <>na {voorgs.slice(0, 2).map((v, n) => <span key={v.id}>{n ? ", " : ""}<b>{v.t.name.length > 26 ? v.t.name.slice(0, 25) + "…" : v.t.name}</b>{v.dagen ? ` +${v.dagen}` : ""}</span>)}{voorgs.length > 2 ? ` +${voorgs.length - 2} meer` : ""}</> : "wacht nergens op"}
                      </button>
                      {duurVan(i) > 1 && <span style={{ fontSize: 11, color: C.muted, fontWeight: 600 }}>⏱ {duurVan(i)} wd</span>}
                      <SpelingLabel n={speling} />
                      {kritiek && <span style={{ fontSize: 11, fontWeight: 700, color: C.rood }}>🔴 kritiek</span>}
                    </div>
                  )}
                  {koppelOpen === i.id && (
                    <div data-testid="koppel-editor" style={{ margin: "8px 0 2px 34px", background: C.bg, borderRadius: 10, padding: 10, display: "grid", gap: 8 }}>
                      <span style={{ fontSize: 12, color: C.muted, fontWeight: 700 }}>Wacht op</span>
                      {voorgs.map(v => (
                        <div key={v.id} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                          <span style={{ flex: 1, minWidth: 0 }}>{v.t.name} <span style={{ color: C.muted }}>({datumKort(v.t.dueDate).toLowerCase()})</span></span>
                          <button aria-label={`Minder wachttijd na ${v.t.name}`} style={stapKnop} onClick={() => wacht(i, v.id, Math.max(0, (v.dagen || 0) - 1))}>−</button>
                          <b title="werkdagen erna" style={{ minWidth: 34, textAlign: "center" }}>+{v.dagen || 0}</b>
                          <button aria-label={`Meer wachttijd na ${v.t.name}`} style={stapKnop} onClick={() => wacht(i, v.id, (v.dagen || 0) + 1)}>+</button>
                          <button aria-label={`Niet meer wachten op ${v.t.name}`} onClick={() => ontkoppel(i, v.id)} style={{ background: "none", border: "none", cursor: "pointer", padding: 4, display: "flex" }}><X size={14} color={C.licht} /></button>
                        </div>
                      ))}
                      <select aria-label="Wacht ook op" value="" onChange={e => koppelAan(i, e.target.value)} style={{ ...S.inp, padding: "8px 10px", fontSize: 15 }}>
                        <option value="">{voorgs.length ? "＋ Wacht ook op…" : "＋ Wacht op…"}</option>
                        {metDatum.filter(x => x.id !== i.id && !isVastMoment(x) && !voorgs.some(v => v.id === x.id)).map(x => <option key={x.id} value={x.id}>{datumKort(x.dueDate)} · {x.name}</option>)}
                      </select>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                        <span style={{ color: C.muted, flex: 1 }}>⏱ Duur (werkdagen)</span>
                        <button aria-label="Korter" style={stapKnop} onClick={() => duur(i, Math.max(1, duurVan(i) - 1))}>−</button>
                        <b style={{ minWidth: 20, textAlign: "center" }}>{duurVan(i)}</b>
                        <button aria-label="Langer" style={stapKnop} onClick={() => duur(i, duurVan(i) + 1)}>+</button>
                      </div>
                      <span style={{ fontSize: 11, color: C.muted }}>De taak begint pas als álles waar hij op wacht klaar is (+ wachttijd). Duur 1 = alleen een deadline.</span>
                      {opvolgersVan(lijst, i.id).length > 0 && <span style={{ fontSize: 12, color: C.muted }}>Hierop wachten: {opvolgersVan(lijst, i.id).map(x => x.name).join(", ")}</span>}
                    </div>
                  )}
                </div>
              );
            })}
            {!metDatum.length && <p style={{ ...S.hint, padding: 12 }}>Nog geen taken met een datum.</p>}
          </div>
        )}
        {zonder.length > 0 && (
          <>
            <p style={S.label}>Zonder datum · {zonder.length}</p>
            <div style={S.kaart}>
              {zonder.map(i => (
                <div key={i.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderBottom: "1px solid #F3EEE3" }}>
                  <label style={{ width: 96, flexShrink: 0, position: "relative", fontSize: 13, color: C.groen, cursor: "pointer" }}>
                    ＋ datum
                    <input type="date" aria-label={`Datum ${i.name}`} value="" onChange={e => e.target.value && schuif(i.id, e.target.value, "los")} style={{ position: "absolute", inset: 0, opacity: 0, width: "100%" }} />
                  </label>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 14 }}>{i.name}</span>
                </div>
              ))}
            </div>
          </>
        )}
        <p style={{ ...S.hint, marginTop: 10 }}>{weergave === "balk" ? "Sleep een bolletje naar een andere dag. " : "‹ › = een werkdag eerder/later. "}Weekenden en feestdagen tellen niet mee. 📍 Vaste momenten (draaidag, kickoff, PPM, geplande calls) schuiven nooit vanzelf, maar je kunt ze wel zelf verzetten. 📌 zet een gewone taak vast.</p>
      </div>
    </div>
  );
}

// Tijdbalk: dagen horizontaal, taken als bolletjes die je sleept. Pijlen
// tonen waar een taak op wacht; draaidag/oplevering/vandaag als lijnen.
export function Tijdbalk({ lijst, taken, markers, vandaag, geraakt, verzet, isVastMoment, banden = [], afwVan = () => [] }) {
  const [zoom, setZoom] = useState("week");
  const [sleep, setSleep] = useState(null); // { id, startX, dagen }
  const scrollRef = useRef(null);
  // Op de iPhone: smallere namenkolom zodat er meer tijdlijn overblijft.
  const smal = typeof window !== "undefined" && window.innerWidth < 600;
  const dagB = zoom === "week" ? (smal ? 30 : 34) : (smal ? 12 : 14);
  const rijH = 36, kopH = 44, naamB = smal ? 118 : 210;
  const alle = [...taken.map(t => t.dueDate), ...taken.map(t => startVan(t)), ...markers.map(m => m.datum), vandaag].filter(Boolean).sort();
  const start = plusDagen(alle[0] || vandaag, -3);
  const eind = plusDagen(alle[alle.length - 1] || vandaag, 5);
  const aantal = Math.max(14, dagenTussen(start, eind) + 1);
  const dagen = Array.from({ length: aantal }, (_, n) => plusDagen(start, n));
  const x = (d) => dagenTussen(start, d) * dagB + dagB / 2;
  const rijen = [];
  for (const f of FASES) {
    const t = taken.filter(i => (i.category || "pre") === f.id);
    if (t.length) { rijen.push({ soort: "fase", f }); t.forEach(i => rijen.push({ soort: "taak", i })); }
  }
  const yVan = new Map();
  rijen.forEach((r, n) => { if (r.soort === "taak") yVan.set(r.i.id, kopH + n * rijH + rijH / 2); });
  const hoogte = kopH + rijen.length * rijH + 8;
  const breedte = aantal * dagB;
  useEffect(() => { // eerste keer: naar vandaag scrollen
    const el = scrollRef.current;
    if (el) el.scrollLeft = Math.max(0, x(vandaag) - 80);
  }, [zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  function neer(e, i) {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setSleep({ id: i.id, startX: e.clientX, dagen: 0 });
  }
  function beweeg(e) { if (sleep) setSleep(s => ({ ...s, dagen: Math.round((e.clientX - s.startX) / dagB) })); }
  function los(i) {
    if (!sleep || sleep.id !== i.id) return;
    const n = sleep.dagen;
    setSleep(null);
    if (!n) return;
    let d = plusDagen(i.dueDate, n);
    if (isVrijeDag(d)) d = naarWerkdag(d, n > 0 ? 1 : -1);
    verzet(i, d);
  }
  const maandNaam = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("nl-NL", { month: "short" });

  return (
    <div data-testid="tijdbalk" style={{ border: `1px solid ${C.rand2}`, borderRadius: 14, overflow: "hidden", background: C.kaart }}>
      <div style={{ display: "flex", gap: 6, padding: "8px 10px", borderBottom: `1px solid ${C.rand2}`, alignItems: "center" }}>
        <span style={{ fontSize: 12, color: C.muted, flex: 1 }}>Zoom</span>
        {[["week", "Week"], ["maand", "Maand"]].map(([k, l]) => <button key={k} style={{ ...S.chip(zoom === k), padding: "4px 10px", fontSize: 12 }} onClick={() => setZoom(k)}>{l}</button>)}
      </div>
      <div style={{ display: "flex" }}>
        <div style={{ width: naamB, flexShrink: 0, borderRight: `1px solid ${C.rand2}`, background: C.kaart }}>
          <div style={{ height: kopH, borderBottom: `1px solid ${C.rand2}` }} />
          {rijen.map((r, n) => r.soort === "fase"
            ? <div key={`f${n}`} style={{ height: rijH, display: "flex", alignItems: "center", padding: "0 10px", fontSize: 11, fontWeight: 700, color: C.muted, background: C.bg, letterSpacing: 0.4 }}>{r.f.icon} {r.f.label.toUpperCase()}</div>
            : <div key={r.i.id} title={r.i.name} style={{ height: rijH, display: "flex", alignItems: "center", gap: 6, padding: smal ? "0 6px" : "0 10px", fontSize: 13, borderBottom: "1px solid #F6F2EA", background: geraakt.includes(r.i.id) ? "#FFF6D6" : "transparent" }}>
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: smal ? 12 : 13, color: isKritiek(lijst, r.i) ? C.rood : C.tekst, fontWeight: isKritiek(lijst, r.i) ? 700 : 400 }}>{r.i.vast ? "📌 " : ""}{r.i.name}</span>
                {!smal && <SpelingLabel n={spelingVan(lijst, r.i)} />}
              </div>)}
        </div>
        <div ref={scrollRef} style={{ overflowX: "auto", flex: 1, minWidth: 0 }}>
          <div style={{ position: "relative", width: breedte, height: hoogte, touchAction: sleep ? "none" : "pan-x pan-y" }} onPointerMove={beweeg}>
            {/* weekend-kolommen + kop */}
            {dagen.map((d, n) => (
              <div key={d} title={feestdagNaam(d) || undefined} style={{ position: "absolute", left: n * dagB, top: 0, width: dagB, height: hoogte, background: feestdagNaam(d) ? "#F7E6D8" : isWeekend(d) ? "#F3EEE3" : "transparent", borderLeft: new Date(`${d}T12:00:00`).getDay() === 1 ? `1px solid ${C.rand2}` : "none" }}>
                {(zoom === "week" || new Date(`${d}T12:00:00`).getDay() === 1) && (
                  <div style={{ position: "absolute", top: 20, left: 0, width: zoom === "week" ? dagB : dagB * 7, textAlign: zoom === "week" ? "center" : "left", paddingLeft: zoom === "week" ? 0 : 3, fontSize: 11, color: d === vandaag ? C.rood : C.muted, fontWeight: d === vandaag ? 700 : 400 }}>
                    {zoom === "week" ? new Date(`${d}T12:00:00`).getDate() : `${new Date(`${d}T12:00:00`).getDate()} ${maandNaam(d)}`}
                  </div>
                )}
                {(n === 0 || d.slice(8) === "01") && <div style={{ position: "absolute", top: 3, left: 3, fontSize: 11, fontWeight: 700, color: C.tekst, whiteSpace: "nowrap" }}>{new Date(`${d}T12:00:00`).toLocaleDateString("nl-NL", { month: "long", year: "numeric" })}</div>}
              </div>
            ))}
            <div style={{ position: "absolute", left: 0, right: 0, top: kopH - 1, height: 1, background: C.rand2 }} />
            {/* afwezigheid: oranje band over de periode */}
            {banden.filter(a => a.tot >= start && a.van <= eind).map((a, n) => {
              const v = a.van < start ? start : a.van, t = a.tot > eind ? eind : a.tot;
              return (
                <div key={`afw${a.id}`} title={`${a.naam} afwezig ${periodeKort(a)}`} style={{ position: "absolute", left: dagenTussen(start, v) * dagB, width: (dagenTussen(v, t) + 1) * dagB, top: kopH, height: hoogte - kopH, background: "repeating-linear-gradient(135deg, rgba(201,125,12,.10) 0 6px, rgba(201,125,12,.04) 6px 12px)", borderLeft: "2px solid rgba(201,125,12,.5)", pointerEvents: "none" }}>
                  <span style={{ position: "absolute", top: 18 + n * 16, left: 4, fontSize: 10, fontWeight: 700, color: C.oranje, whiteSpace: "nowrap", background: "#FFFFFFCC", borderRadius: 4, padding: "0 3px" }}>🏖️ {a.naam}</span>
                </div>
              );
            })}
            {/* vaste momenten + vandaag */}
            {[...markers, { datum: vandaag, label: "Vandaag", kleur: C.rood }].map((m, n) => (
              <div key={`mk${n}`} title={`${m.label} · ${datumKort(m.datum)}`} style={{ position: "absolute", left: x(m.datum) - 1, top: kopH, width: 2, height: hoogte - kopH, background: m.kleur, opacity: m.label === "Vandaag" ? 0.5 : 0.75 }}>
                <span style={{ position: "absolute", top: 2, left: 4, fontSize: 10, fontWeight: 700, color: m.kleur, whiteSpace: "nowrap", background: "#FFFFFFCC", borderRadius: 4, padding: "0 3px" }}>{m.label}</span>
              </div>
            ))}
            {/* pijlen: voorganger → taak */}
            <svg width={breedte} height={hoogte} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
              {taken.flatMap(i => voorgangersVan(i).filter(v => yVan.has(v.id) && yVan.has(i.id)).map(vg => {
                const v = taken.find(t => t.id === vg.id);
                const dxI = sleep?.id === i.id ? sleep.dagen * dagB : 0, dxV = sleep?.id === v.id ? sleep.dagen * dagB : 0;
                const x1 = x(v.dueDate) + dxV + 7, y1 = yVan.get(v.id), x2 = x(startVan(i)) + dxI - 8, y2 = yVan.get(i.id);
                const mid = Math.max(x1 + 6, Math.min(x2 - 6, x1 + 10));
                const rood = isKritiek(lijst, i) && isKritiek(lijst, v);
                return <path key={`${v.id}>${i.id}`} d={`M${x1},${y1} H${mid} V${y2} H${x2}`} fill="none" stroke={rood ? C.rood : C.groen} strokeOpacity={rood ? 0.7 : 0.45} strokeWidth={rood ? 2 : 1.5} markerEnd={rood ? "url(#pijlR)" : "url(#pijl)"} />;
              }))}
              <defs>
                <marker id="pijl" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={C.groen} fillOpacity="0.6" /></marker>
                <marker id="pijlR" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={C.rood} fillOpacity="0.8" /></marker>
              </defs>
            </svg>
            {/* bolletjes */}
            {taken.map(i => {
              if (!yVan.has(i.id)) return null;
              const vastMoment = isVastMoment(i);
              const vast = isVastePlanning(i);
              const dx = sleep?.id === i.id ? sleep.dagen * dagB : 0;
              const doel = sleep?.id === i.id && sleep.dagen ? plusDagen(i.dueDate, sleep.dagen) : null;
              const grootte = 16, raak = 30; // zichtbaar bolletje / grotere tik-zone
              const kritiek = isKritiek(lijst, i);
              const kleur = vastMoment ? C.groen : i.dueDate < vandaag ? C.rood : geraakt.includes(i.id) ? "#E3A51C" : C.terra;
              const st = startVan(i);
              return (
                <div key={i.id}>
                  {duurVan(i) > 1 && (
                    <div style={{ position: "absolute", left: x(st) - 6 + dx, width: x(i.dueDate) - x(st) + 12, top: yVan.get(i.id) - 6, height: 12, borderRadius: 6, background: `${kleur}55`, border: `1px solid ${kleur}`, pointerEvents: "none", zIndex: 1 }} />
                  )}
                  <button aria-label={`${i.name} · ${datumKort(i.dueDate)}${duurVan(i) > 1 ? ` (${duurVan(i)} wd)` : ""}${vast ? " (vast moment)" : ""}${kritiek ? " · kritiek" : ""} — slepen om te verzetten`} data-testid="balk-taak" data-id={i.id}
                    onPointerDown={e => neer(e, i)} onPointerUp={() => los(i)} onPointerCancel={() => setSleep(null)}
                    style={{ position: "absolute", left: x(i.dueDate) - raak / 2 + dx, top: yVan.get(i.id) - raak / 2, width: raak, height: raak, padding: 0, background: "transparent", border: "none",
                      cursor: sleep?.id === i.id ? "grabbing" : "grab", touchAction: "none", zIndex: sleep?.id === i.id ? 3 : 2, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={{ width: grootte, height: grootte, borderRadius: vastMoment ? 3 : 999, transform: vastMoment ? "rotate(45deg)" : "none", background: kleur,
                      border: `2px solid ${afwVan(i.id).length ? C.oranje : i.vast ? C.tekst : "#FFFFFF"}`,
                      boxShadow: kritiek ? `0 0 0 3px ${C.rood}55, 0 1px 3px rgba(0,0,0,.25)` : afwVan(i.id).length ? `0 0 0 3px ${C.oranje}44` : "0 1px 3px rgba(0,0,0,.25)" }} />
                  </button>
                  {doel && <span style={{ position: "absolute", left: x(i.dueDate) + dx + 12, top: yVan.get(i.id) - 22, fontSize: 11, fontWeight: 700, background: C.tekst, color: "#FAF6F0", borderRadius: 6, padding: "2px 6px", whiteSpace: "nowrap", zIndex: 4 }}>{datumKort(isVrijeDag(doel) ? naarWerkdag(doel, sleep.dagen > 0 ? 1 : -1) : doel)}</span>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
