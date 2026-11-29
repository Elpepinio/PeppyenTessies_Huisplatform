import { afwezigheidConflicten } from "../../lib/afwezigheid-logica";
import { leesIntake } from "../../lib/intake-logica";
import { offerteVersies, openVersies } from "../../lib/offerte-versies-logica";
import { PRELIGHT, REGEL_ZELF, bezettingSamenvatting, deliverablesTekst, draaidagenVan, isVastePlanning, isVrijeDag, normaliseerDeliverables, onderdeelVan, planningWaarschuwingen, prijsTekst, projectStatus, projectVoortgang, standaardOpzet, vergelijkPlanning, verschuifProject } from "../../lib/projecten-logica";
import { dagenTussen, herhalingLabel, plusDagen, vandaagStr } from "../../lib/taken-logica";
import { C, S, datumKort, euro, herinneringKort, uid } from "./gedeeld";
import { ChevronDown, X } from "lucide-react";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

// Offerte, begroting en bezetting zijn groot en pas nodig in een project:
// apart geladen (Taken laadt ze na het openen op de achtergrond alvast voor).
const lui = (mod, naam) => dynamic(() => mod().then(m => m[naam]), { ssr: false });
const laadBegroting = () => import("./begroting");
const BegrotingBlok = lui(laadBegroting, "BegrotingBlok");
const OffertesBlok = lui(laadBegroting, "OffertesBlok");
const SpecificatieBlok = lui(laadBegroting, "SpecificatieBlok");
const BezettingOverzicht = lui(() => import("./bezetting"), "BezettingOverzicht");

// Projectkop: klant, draaidag, oplevering, voortgang per fase en "leren".
export function ProjectKop({ afwezigheden = [], lijst, klanten, klantVan, sjabloon, verschuif, zetProject, openLeren, openOnderdelen, zetDagen, openCallsheet, zetOpzet, meld, vulPlekken, openVersie, openPlanning }) {
  const p = lijst.project;
  const vg = projectVoortgang(lijst);
  const klant = klantVan(p.klantId);
  const [draai, setDraai] = useState(p.draaidag);
  const opleverBekend = p.opleverOnbekend ? null : (p.opleverdatum || null);
  const [oplever, setOplever] = useState(opleverBekend);
  useEffect(() => { setDraai(p.draaidag); setOplever(opleverBekend); }, [p.draaidag, opleverBekend]);
  const opleverNieuw = oplever && oplever !== opleverBekend;
  const gewijzigd = draai !== p.draaidag || !!opleverNieuw;
  const schuifData = { draaidag: draai, ...(opleverNieuw ? { opleverdatum: oplever } : {}) };
  const [bezettingOpen, setBezettingOpen] = useState(false);
  const alles = vg.reduce((n, f) => n + f.totaal, 0), klaar = vg.reduce((n, f) => n + f.klaar, 0);
  return (
    <div style={{ ...S.kaart, padding: 14 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <select value={p.klantId || ""} onChange={e => zetProject({ klantId: e.target.value || null })} aria-label="Klant"
          style={{ ...S.inp, width: "auto", padding: "6px 10px", fontSize: 13, color: klant?.kleur || C.tekst, fontWeight: 700 }}>
          <option value="">Geen klant</option>
          {klanten.map(k => <option key={k.id} value={k.id}>● {k.naam}</option>)}
        </select>
        <span style={{ fontSize: 12, color: C.muted }}>{p.los ? "📂 Los project" : `📐 ${sjabloon?.naam || p.sjabloonNaam || "sjabloon verwijderd"}`}{p.offerteNietDoorMij && !p.los ? " · offerte niet door mij" : ""}</span>
        {(p.los || p.offerteNietDoorMij) && (
          <label style={{ display: "flex", alignItems: "center", gap: 6, flex: "1 1 100%", fontSize: 12, color: C.muted, fontWeight: 700 }}>🤝 VIA
            <input aria-label="Opdracht via" defaultValue={p.opdrachtVia || ""} key={p.opdrachtVia || ""} placeholder="bureau of productiehuis (optioneel)"
              onBlur={e => { const v = e.target.value.trim().slice(0, 80); if (v !== (p.opdrachtVia || "")) zetProject({ opdrachtVia: v || null }); }}
              style={{ ...S.inp, flex: 1, minWidth: 0, padding: "6px 10px", fontSize: 14, fontWeight: 400 }} />
          </label>
        )}
      </div>
      {p.deliverables && deliverablesTekst(p.deliverables) && (
        <p style={{ margin: "8px 0 0", fontSize: 13 }}>📦 <strong>Deliverables:</strong> {deliverablesTekst(p.deliverables)}</p>
      )}
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <label style={{ flex: 1, fontSize: 11, color: C.muted, fontWeight: 700 }}>🎬 {draaidagenVan(p).length > 1 ? "DRAAIDAG 1" : "DRAAIDAG"}
          <input type="date" value={draai || ""} onChange={e => { setDraai(e.target.value); if (!p.draaidag || !p.opleverdatum) zetProject({ draaidag: e.target.value || null }); }} style={{ ...S.inp, padding: "8px 10px", fontSize: 14, marginTop: 4 }} />
        </label>
        <label style={{ flex: 1, fontSize: 11, color: C.muted, fontWeight: 700 }}>📦 OPLEVERING
          <input type="date" aria-label="Opleverdatum project" value={oplever || ""} onChange={e => { setOplever(e.target.value); if (!p.draaidag || !p.opleverdatum) zetProject({ opleverdatum: e.target.value || null, opleverOnbekend: false }); }} style={{ ...S.inp, padding: "8px 10px", fontSize: 14, marginTop: 4 }} />
        </label>
      </div>
      {p.opleverOnbekend && !opleverNieuw
        ? <p style={{ ...S.hint, margin: "6px 0 0" }}>📦 Opleverdatum nog onbekend{p.opleverdatum ? ` — posttaken staan voorlopig rond ${datumKort(p.opleverdatum).toLowerCase()}` : ""}. Kies een datum zodra je hem weet.</p>
        : p.opleverdatum && !p.opleverOnbekend && !gewijzigd && <button onClick={() => zetProject({ opleverOnbekend: true })} style={{ background: "none", border: "none", color: C.muted, fontSize: 12, padding: "4px 0 0", cursor: "pointer", fontFamily: "inherit", textDecoration: "underline" }}>Opleverdatum toch nog onbekend?</button>}
      <DraaidagenRegel p={p} zetDagen={zetDagen} openCallsheet={openCallsheet} />
      <OpzetRegel p={p} zetOpzet={zetOpzet} />
      {/* Campagne live: startpunt van de buy-outs (leeg = opleverdatum). */}
      <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 12, color: C.muted, fontWeight: 700 }}>
        📡 CAMPAGNE LIVE
        <input type="date" value={p.liveDatum || ""} onChange={e => zetProject({ liveDatum: e.target.value || null })} aria-label="Campagne live"
          style={{ ...S.inp, padding: "6px 8px", fontSize: 13, width: "auto" }} />
        {!p.liveDatum && <span style={{ fontWeight: 400 }}>leeg = oplevering</span>}
      </label>
      {gewijzigd && draai && (oplever || p.opleverOnbekend) && p.draaidag && p.opleverdatum && (
        <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center", flexWrap: "wrap" }}>
          <VerschuifVoorvertoning oud={lijst} nieuw={verschuifProject(lijst, schuifData)} afwezigheden={afwezigheden} klantVan={klantVan} />
          <span style={{ flex: 1 }} />
          <button style={{ ...S.knop(C.bg, C.tekst), padding: "7px 12px" }} onClick={() => { setDraai(p.draaidag); setOplever(opleverBekend); }}>Annuleer</button>
          <button style={{ ...S.knop(), padding: "7px 12px" }} onClick={() => verschuif(schuifData)}>Planning verschuiven</button>
        </div>
      )}
      <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
        {vg.map(f => (
          <div key={f.id} style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: C.muted, marginBottom: 3 }}>{f.icon} {f.klaar}/{f.totaal}</div>
            <div style={{ height: 5, borderRadius: 5, background: "#EFE9DC", overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${f.totaal ? (100 * f.klaar) / f.totaal : 0}%`, background: C.groen }} />
            </div>
          </div>
        ))}
      </div>
      {(() => {
        const sam = bezettingSamenvatting(lijst.items);
        const openPlekken = (lijst.items || []).flatMap(i => (i.bezetting || []).filter(b => !b.naam && b.offerte)).length;
        if (!sam.aantal && !openPlekken) return null;
        const bedragen = Object.entries(sam.perEenheid).map(([e, b]) => prijsTekst(b, e)).join(" + ");
        return (
          <button onClick={() => setBezettingOpen(!bezettingOpen)} style={{ ...S.rij, padding: "10px 0 0", borderBottom: "none" }}>
            <span style={{ fontSize: 13, flex: 1 }}>👥 <strong>{sam.bevestigd}/{sam.aantal + openPlekken}</strong> bevestigd{openPlekken ? <span style={{ color: C.oranje, fontWeight: 700 }}> · {openPlekken} nog te regelen</span> : ""}{bedragen ? ` · ${bedragen}` : ""}</span>
            <ChevronDown size={15} color={C.licht} style={{ transform: bezettingOpen ? "none" : "rotate(-90deg)" }} />
          </button>
        );
      })()}
      {bezettingOpen && <BezettingOverzicht lijst={lijst} />}
      {offerteVersies(p).length > 0 && <OffertesBlok lijst={lijst} openVersie={openVersie} nogVoorAkkoord={false} />}
      <SpecificatieBlok lijst={lijst} klantNaam={klant?.naam} zetProject={zetProject} meld={meld} vulPlekken={vulPlekken} />
      <BegrotingBlok lijst={lijst} zetProject={zetProject} />
      {p.intake?.tekst && <IntakeBlok intake={p.intake} zetTekst={(tekst) => zetProject({ intake: { ...p.intake, tekst } })} />}
      {projectStatus(lijst) === "lopend" && !lijst.project.afgerond && openPlanning && (() => {
        const weekendAantal = (lijst.items || []).filter(i => !i.checked && i.dueDate && isVrijeDag(i.dueDate) && !isVastePlanning(i)).length;
        return (
          <button onClick={openPlanning} style={{ ...S.knop(C.bg, C.groen), width: "100%", marginTop: 12, border: `1px solid ${C.rand2}` }}>
            📅 Planning — taken verschuiven {weekendAantal > 0 && <span style={{ fontWeight: 600, color: C.oranje }}>— ⚠️ {weekendAantal} op een vrije dag</span>}
          </button>
        );
      })()}
      {projectStatus(lijst) === "lopend" && !lijst.project.afgerond && (
        <button onClick={openOnderdelen} style={{ ...S.knop(C.bg, C.groen), width: "100%", marginTop: 12, border: `1px solid ${C.rand2}` }}>
          🧩 Onderdelen aan/uit <span style={{ fontWeight: 400, color: C.muted }}>— cast, locaties, crew, hotel…</span>
        </button>
      )}
      <button onClick={openLeren} style={{ ...S.knop(klaar === alles && alles ? C.groen : C.bg, klaar === alles && alles ? "#FAF6F0" : C.groen), width: "100%", marginTop: 12, border: `1px solid ${C.rand2}` }}>
        {p.los || !p.sjabloonId ? (p.afgerond ? "✅ Afgerond" : "✅ Project afronden") : <>🧠 {p.afgerond ? "Opnieuw leren van dit project" : klaar === alles && alles ? "Alles klaar — afronden en sjabloon laten leren" : "Afronden & sjabloon laten leren"}</>}
      </button>
    </div>
  );
}

// ── Meerdere draaidagen: extra dagen toevoegen/verwijderen + callsheet per dag ──
export function DraaidagenRegel({ p, zetDagen, openCallsheet }) {
  const dagen = draaidagenVan(p);
  if (!p.draaidag) return null;
  const voegToe = () => {
    const laatste = dagen[dagen.length - 1]?.datum || p.draaidag;
    zetDagen([...dagen, { id: uid(), datum: plusDagen(laatste, 1) }]);
  };
  return (
    <div style={{ marginTop: 8 }}>
      {dagen.length > 1 && dagen.slice(1).map((d, n) => (
        <div key={d.id} style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6 }}>
          <span style={{ fontSize: 11, color: C.muted, fontWeight: 700, width: 86 }}>🎬 DRAAIDAG {n + 2}</span>
          <input type="date" value={d.datum} aria-label={`Draaidag ${n + 2}`}
            onChange={e => e.target.value && zetDagen(dagen.map(x => (x.id === d.id ? { ...x, datum: e.target.value } : x)))}
            style={{ ...S.inp, padding: "6px 8px", fontSize: 14, flex: 1 }} />
          <button onClick={() => window.confirm(`Draaidag ${n + 2} weghalen?`) && zetDagen(dagen.filter(x => x.id !== d.id))} aria-label={`Draaidag ${n + 2} verwijderen`}
            style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}><X size={16} color={C.licht} /></button>
        </div>
      ))}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
        <button onClick={voegToe} style={{ ...S.chip(false), padding: "5px 10px", fontSize: 12 }}>+ Draaidag</button>
        {dagen.map((d, n) => (
          <button key={d.id} onClick={() => openCallsheet(d.id)} style={{ ...S.chip(false), padding: "5px 10px", fontSize: 12, borderColor: C.groen, color: C.groen, fontWeight: 700 }}>
            📋 Callsheet{dagen.length > 1 ? ` dag ${n + 1}` : ""}{p.callsheets?.[d.id] ? " ✓" : ""}
          </button>
        ))}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// AANVRAAG / INTAKE — notities van het eerste telefoongesprek. De app
// herkent draaidag(en), prelight, post, budget, deliverables en onderdelen
// en neemt dat mee naar offerte en productie.
// ════════════════════════════════════════════════════════════════════
export function HerkendChips({ h, compact = false }) {
  if (!h?.herkend?.length) return compact ? null : <p style={S.hint}>Typ gewoon wat er besproken is: data, aantal draaidagen, prelight, wie de post doet, budget, formaten, cast, locaties, crew…</p>;
  const labels = h.herkend.filter(x => x.soort !== "onderdelen").map(x => x.label);
  const onderdelen = (h.onderdelen || []).map(id => onderdeelVan(id)?.label).filter(Boolean);
  return (
    <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 6 }} aria-label="Herkend">
      <span style={{ fontSize: 11, color: C.muted, fontWeight: 700, alignSelf: "center" }}>✨ HERKEND</span>
      {labels.map(l => <span key={l} style={{ fontSize: 12, background: "#E8F0EC", color: C.groen, borderRadius: 999, padding: "3px 9px" }}>{l}</span>)}
      {onderdelen.map(l => <span key={l} style={{ fontSize: 12, background: C.bg, border: `1px solid ${C.rand2}`, borderRadius: 999, padding: "2px 8px" }}>{l}</span>)}
    </div>
  );
}

export function IntakeBlok({ intake, zetTekst, standaardOpen = false }) {
  const [open, setOpen] = useState(standaardOpen);
  const [tekst, setTekst] = useState(intake.tekst || "");
  useEffect(() => setTekst(intake.tekst || ""), [intake.tekst]);
  const h = leesIntake(tekst, { vandaag: vandaagStr() });
  return (
    <div style={{ marginTop: 10 }}>
      <button onClick={() => setOpen(!open)} style={{ ...S.rij, padding: "4px 0", borderBottom: "none" }}>
        <span style={{ fontSize: 13, flex: 1 }}>📞 <strong>Eerste gesprek</strong>{intake.datum ? <span style={{ color: C.muted }}> · {datumKort(intake.datum).toLowerCase()}</span> : ""}</span>
        <ChevronDown size={15} color={C.licht} style={{ transform: open ? "none" : "rotate(-90deg)" }} />
      </button>
      {open ? (
        <>
          <textarea value={tekst} rows={Math.min(12, Math.max(3, tekst.split("\n").reduce((n, r) => n + Math.ceil((r.length || 1) / 38), 0) + 1))} aria-label="Notities eerste gesprek"
            onChange={e => setTekst(e.target.value)} onBlur={() => tekst !== intake.tekst && zetTekst(tekst)}
            style={{ ...S.inp, fontSize: 14, marginTop: 4, resize: "vertical", lineHeight: 1.45 }} />
          <HerkendChips h={h} />
        </>
      ) : (
        <p style={{ margin: "2px 0 0", fontSize: 13, color: C.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{intake.tekst}</p>
      )}
    </div>
  );
}

export function AanvraagKop({ lijst, klanten, klantVan, zetProject, openAkkoord, openAfwijzen, openOfferteVanAanvraag, zetDeadline }) {
  const p = lijst.project;
  const klant = klantVan(p.klantId);
  const taak = (lijst.items || []).find(i => i.aanvraagTaak && !i.checked);
  return (
    <div style={{ ...S.kaart, padding: 14, background: "#EEF4F1" }}>
      <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: C.groen, letterSpacing: "0.04em" }}>📞 AANVRAAG — OFFERTE NOG VERSTUREN</p>
      <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
        {taak && (
          <label style={{ flex: "1 1 150px", fontSize: 11, color: C.muted, fontWeight: 700 }}>📅 OFFERTE UITERLIJK
            <input type="date" value={taak.dueDate || ""} min={vandaagStr()} aria-label="Offerte uiterlijk"
              onChange={e => e.target.value && zetDeadline(e.target.value)} style={{ ...S.inp, padding: "6px 8px", fontSize: 14, marginTop: 3 }} />
          </label>
        )}
        <label style={{ flex: "1 1 150px", fontSize: 11, color: C.muted, fontWeight: 700 }}>📞 GESPREK OP
          <input type="date" value={p.intake?.datum || ""} aria-label="Datum gesprek"
            onChange={e => e.target.value && zetProject({ intake: { ...(p.intake || { tekst: "" }), datum: e.target.value } })} style={{ ...S.inp, padding: "6px 8px", fontSize: 14, marginTop: 3 }} />
        </label>
      </div>
      {taak && <p style={{ ...S.hint, marginTop: 4 }}>Staat in je planning en Mijn dag op die datum, met een herinnering om 9:00.</p>}
      <select value={p.klantId || ""} onChange={e => zetProject({ klantId: e.target.value || null })} aria-label="Klant"
        style={{ ...S.inp, width: "auto", padding: "6px 10px", fontSize: 13, marginTop: 10, color: klant?.kleur || C.tekst, fontWeight: 700 }}>
        <option value="">Geen klant</option>
        {klanten.map(k => <option key={k.id} value={k.id}>● {k.naam}</option>)}
      </select>
      <IntakeBlok intake={p.intake || { tekst: "" }} standaardOpen zetTekst={(tekst) => {
        const h = leesIntake(tekst, { vandaag: vandaagStr() });
        zetProject({
          intake: { ...(p.intake || {}), tekst },
          ...(h.budget ? { budget: h.budget } : {}),
          ...(h.liveDatum ? { liveDatum: h.liveDatum } : {}),
          ...(Object.keys(h.deliverables || {}).length ? { deliverables: normaliseerDeliverables(h.deliverables) } : {}),
        });
      }} />
      <div style={{ display: "flex", gap: 6, marginTop: 12, flexWrap: "wrap" }}>
        <button style={{ ...S.knop(), flex: "1 1 auto" }} onClick={openOfferteVanAanvraag}>📨 Offerte verstuurd</button>
        <button style={{ ...S.knop(C.bg, C.groen), border: `1px solid ${C.rand2}` }} onClick={openAkkoord}>✅ Direct akkoord</button>
        <button style={{ ...S.knop(C.bg, C.rood), border: `1px solid ${C.rand2}` }} onClick={openAfwijzen}>✕ Gaat niet door</button>
      </div>
    </div>
  );
}

// ── Opzet van de productie: post door ons? aantal draaidagen? prelight? ──
export function OpzetKiezer({ opzet, zet }) {
  return (
    <div style={{ background: C.bg, borderRadius: 12, padding: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 13, fontWeight: 700, width: 110 }}>🎬 Draaidagen</span>
        <button aria-label="Minder draaidagen" onClick={() => zet({ draaidagen: Math.max(1, opzet.draaidagen - 1) })} style={{ ...S.chip(false), padding: "4px 12px" }}>−</button>
        <strong style={{ fontSize: 16, minWidth: 18, textAlign: "center" }} aria-label="Aantal draaidagen">{opzet.draaidagen}</strong>
        <button aria-label="Meer draaidagen" onClick={() => zet({ draaidagen: Math.min(30, opzet.draaidagen + 1) })} style={{ ...S.chip(false), padding: "4px 12px" }}>+</button>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 700, width: 110 }}>💡 Prelight</span>
        {PRELIGHT.map(x => <button key={x.id} aria-pressed={opzet.prelight === x.id} onClick={() => zet({ prelight: x.id })} style={{ ...S.chip(opzet.prelight === x.id), padding: "5px 10px", fontSize: 12 }}>{x.label}</button>)}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 700, width: 110 }}>🎞️ Postproductie</span>
        <button aria-pressed={opzet.postDoorOns} onClick={() => zet({ postDoorOns: true })} style={{ ...S.chip(opzet.postDoorOns), padding: "5px 10px", fontSize: 12 }}>Doen wij</button>
        <button aria-pressed={!opzet.postDoorOns} onClick={() => zet({ postDoorOns: false })} style={{ ...S.chip(!opzet.postDoorOns), padding: "5px 10px", fontSize: 12 }}>Doet een ander</button>
      </div>
      {!opzet.postDoorOns && <p style={S.hint}>Geen montage-, grading- of mixtaken; wel "footage overdragen" de dag na het draaien.</p>}
      {REGEL_ZELF.filter(r => !r.extra).map(r => {
        const aan = opzet[r.vlag] !== false;
        return (
          <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 700, width: 110 }}>{r.label}</span>
            <button aria-pressed={aan} aria-label={`${r.label.slice(3)} regelen wij`} onClick={() => zet({ [r.vlag]: true })} style={{ ...S.chip(aan), padding: "5px 10px", fontSize: 12 }}>Regelen wij</button>
            <button aria-pressed={!aan} aria-label={`${r.label.slice(3)} niet nodig`} onClick={() => zet({ [r.vlag]: false })} style={{ ...S.chip(!aan), padding: "5px 10px", fontSize: 12 }}>Niet door ons</button>
          </div>
        );
      })}
      {REGEL_ZELF.some(r => !r.extra && opzet[r.vlag] === false) && <p style={S.hint}>Geen taken voor {REGEL_ZELF.filter(r => !r.extra && opzet[r.vlag] === false).map(r => r.id).join(" en ")} in de planning.</p>}
      <div style={{ marginTop: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 700 }}>➕ Extra's</span>
        <span style={{ fontSize: 12, color: C.muted }}> — tik aan wat deze productie nodig heeft</span>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
          {REGEL_ZELF.filter(r => r.extra).map(r => {
            const aan = opzet[r.vlag] === true;
            return <button key={r.id} aria-pressed={aan} onClick={() => zet({ [r.vlag]: !aan })} style={{ ...S.chip(aan), padding: "5px 10px", fontSize: 12 }}>{aan ? "✓ " : ""}{r.label}</button>;
          })}
        </div>
      </div>
    </div>
  );
}

export function OpzetRegel({ p, zetOpzet }) {
  const [open, setOpen] = useState(false);
  const o = standaardOpzet(p);
  const pre = PRELIGHT.find(x => x.id === o.prelight);
  return (
    <div style={{ marginTop: 8 }}>
      <button onClick={() => setOpen(!open)} style={{ ...S.rij, padding: "4px 0", borderBottom: "none" }} aria-label="Opzet productie">
        <span style={{ fontSize: 12, flex: 1, color: C.muted }}>
          ⚙️ {draaidagenVan(p).length ? `${draaidagenVan(p).length} ${draaidagenVan(p).length === 1 ? "draaidag" : "draaidagen"}` : "nog geen draaidag"} · {o.prelight === "geen" ? "geen prelight" : `prelight: ${pre?.label.toLowerCase()}`} · post {o.postDoorOns ? "door ons" : "door een ander"}{REGEL_ZELF.filter(r => !r.extra && o[r.vlag] === false).map(r => ` · geen ${r.id}`).join("")}{REGEL_ZELF.filter(r => r.extra && o[r.vlag] !== false).map(r => ` · ${r.label.slice(r.label.indexOf(" ") + 1).toLowerCase()}`).join("")}
        </span>
        <ChevronDown size={14} color={C.licht} style={{ transform: open ? "none" : "rotate(-90deg)" }} />
      </button>
      {open && <OpzetKiezer opzet={{ ...o, draaidagen: draaidagenVan(p).length || 1 }} zet={(v) => zetOpzet(v)} />}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// PROJECTSJABLONEN
// ════════════════════════════════════════════════════════════════════
// Offerte in de lijstweergave: status, bedrag, wanneer de volgende navraag
// komt, en de knoppen Akkoord / Nagevraagd / Afgewezen.
export function OfferteKop({ lijst, klanten, klantVan, zetProject, openAkkoord, openAfwijzen, nagevraagd, meld, openVersie }) {
  const o = lijst.project.offerte || {};
  const dagen = o.verstuurdOp ? dagenTussen(o.verstuurdOp, vandaagStr()) : 0;
  const navraag = (lijst.items || []).find(i => i.offerteNavraag && !i.checked);
  const klant = klantVan(lijst.project.klantId);
  return (
    <div style={{ ...S.kaart, padding: 14, background: "#FFF8EC" }}>
      <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: C.oranje, letterSpacing: "0.04em" }}>📨 OFFERTE — WACHT OP AKKOORD</p>
      <p style={{ margin: "6px 0 0", fontSize: 14 }}>
        Verstuurd {datumKort(o.verstuurdOp).toLowerCase()} ({dagen} {dagen === 1 ? "dag" : "dagen"} geleden)
        {openVersies(lijst.project).length > 1 ? ` · ${openVersies(lijst.project).length} opties: ${openVersies(lijst.project).map(v => (v.bedrag != null ? euro(v.bedrag) : "—")).join(" / ")}` : o.bedrag ? ` · ${euro(o.bedrag)}` : ""}
        {o.keerNagevraagd ? ` · ${o.keerNagevraagd}× nagevraagd` : ""}
      </p>
      {lijst.project.deliverables && deliverablesTekst(lijst.project.deliverables) && <p style={{ margin: "6px 0 0", fontSize: 13 }}>📦 {deliverablesTekst(lijst.project.deliverables)}</p>}
      {lijst.project.intake?.tekst && <IntakeBlok intake={lijst.project.intake} zetTekst={(tekst) => zetProject({ intake: { ...lijst.project.intake, tekst } })} />}
      <OffertesBlok lijst={lijst} openVersie={openVersie} nogVoorAkkoord />
      <SpecificatieBlok lijst={lijst} klantNaam={klant?.naam} zetProject={zetProject} meld={meld} />
      {navraag && <p style={{ ...S.hint, marginTop: 4 }}>🔔 Volgende navraag: {herinneringKort(navraag.herinnering) || datumKort(navraag.dueDate)} — en daarna {herhalingLabel(navraag.herhaling).toLowerCase()}, tot je op Akkoord of Afgewezen tikt.</p>}
      <select value={lijst.project.klantId || ""} onChange={e => zetProject({ klantId: e.target.value || null })} aria-label="Klant"
        style={{ ...S.inp, width: "auto", padding: "6px 10px", fontSize: 13, marginTop: 10, color: klant?.kleur || C.tekst, fontWeight: 700 }}>
        <option value="">Geen klant</option>
        {klanten.map(k => <option key={k.id} value={k.id}>● {k.naam}</option>)}
      </select>
      <p style={{ margin: "12px 0 0", fontSize: 12, color: C.muted }}>Reactie van de klant binnen?</p>
      <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
        <button style={{ ...S.knop(C.bg, C.groen), border: `1px solid ${C.groen}`, flex: "1 1 auto" }} onClick={openAkkoord}>👍 Akkoord gekregen — productie starten</button>
        {navraag && <button style={{ ...S.knop(C.bg, C.groen), border: `1px solid ${C.rand2}` }} onClick={nagevraagd}>Nagevraagd</button>}
        <button style={{ ...S.knop(C.bg, C.rood), border: `1px solid ${C.rand2}` }} onClick={openAfwijzen}>✕ Afgewezen</button>
      </div>
    </div>
  );
}

// Voorvertoning bij het verzetten van de draaidag/oplevering: wat schuift
// er mee, en botst er iets (te laat, vrije dag, iemand afwezig)?
export function VerschuifVoorvertoning({ oud, nieuw, afwezigheden = [], klantVan = () => null }) {
  const [alles, setAlles] = useState(false);
  const { verschoven } = vergelijkPlanning(oud, nieuw);
  const waarsch = planningWaarschuwingen(nieuw);
  const afw = afwezigheidConflicten(nieuw, afwezigheden).filter(c => !afwezigheidConflicten(oud, afwezigheden).some(o => o.item.id === c.item.id && o.afwezigheid.id === c.afwezigheid.id));
  const zicht = alles ? verschoven : verschoven.slice(0, 5);
  return (
    <div data-testid="voorvertoning" style={{ background: C.bg, border: `1px solid ${C.rand2}`, borderRadius: 12, padding: "10px 12px", fontSize: 13, display: "grid", gap: 6, flex: "1 1 100%" }}>
      <b>{verschoven.length ? `${verschoven.length} ${verschoven.length === 1 ? "taak schuift" : "taken schuiven"} mee` : "Er schuift niets mee"}</b>
      {zicht.map(v => <span key={v.id} style={{ color: C.muted }}>{datumKort(v.van)} → <b style={{ color: C.tekst }}>{datumKort(v.naar)}</b> · {v.name}</span>)}
      {verschoven.length > 5 && <button onClick={() => setAlles(!alles)} style={{ background: "none", border: "none", color: C.groen, padding: 0, textAlign: "left", cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 600 }}>{alles ? "Minder" : `Alle ${verschoven.length} tonen`}</button>}
      {waarsch.filter(w => w.soort === "te-laat").length > 0 && <span style={{ color: C.rood, fontWeight: 700 }}>⚠️ Te laat: {waarsch.filter(w => w.soort === "te-laat").map(w => `${w.item.name} (${w.tekst})`).join(", ")}</span>}
      {waarsch.filter(w => w.soort === "vrij").length > 0 && <span style={{ color: C.oranje, fontWeight: 700 }}>⚠️ Op een vrije dag: {waarsch.filter(w => w.soort === "vrij").map(w => `${w.item.name} (${w.tekst})`).join(", ")}</span>}
      {afw.length > 0 && <span style={{ color: C.oranje, fontWeight: 700 }}>🏖️ {afw.map(c => `${c.item.name}: ${c.afwezigheid.naam} is dan afwezig`).join(" · ")}</span>}
    </div>
  );
}
