import { datumKortNl, herkenUitOfferte, leesIntake } from "../../lib/intake-logica";
import { compacteSpecificatie, korteProjectnaam } from "../../lib/offerte-pdf-logica";
import { openVersies } from "../../lib/offerte-versies-logica";
import { DELIVERABLE_KANALEN, FASES, FORMATEN, ONDERDELEN, REGEL_ZELF, stapVoorOpzet, extrasUitOnderdelen, EXTRA_STANDAARD_UIT, SOORTEN, STANDAARD_FORMATEN, isVrijeDag, leesPlanningUitTaken, normaliseerDeliverables, planningSuggesties, postOnderdeelIds, regelZelfIds, sorteerStappen, standaardMeetings, standaardOnderdelen, standaardOpzet, stapDatum, telVerdwijnendeTaken } from "../../lib/projecten-logica";
import { plusDagen } from "../../lib/taken-logica";
import { AkkoordVersieKeuze, OffertePdfKnop, SpecificatieSamenvatting } from "./begroting";
import { C, S, SheetKop, datumKort, uid } from "./gedeeld";
import { HerkendChips, OpzetKiezer } from "./projectkop";
import { Bell, Tag, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

// Los project: zonder offertefase, met of zonder datums, gekoppeld aan een klant.
export function LosProjectSheet({ klanten, nieuweKlant, sluit, maak, naarSjabloon, heeftSjablonen }) {
  const [naam, setNaam] = useState("");
  const [klantId, setKlantId] = useState("");
  const [nieuweKlantNaam, setNieuweKlantNaam] = useState("");
  const [via, setVia] = useState("");
  const [draaidag, setDraaidag] = useState("");
  const [oplever, setOplever] = useState("");
  const [budget, setBudget] = useState("");
  const fout = draaidag && oplever && oplever < draaidag;
  const kan = naam.trim() && !fout;
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()} role="dialog" aria-label="Los project">
        <SheetKop titel="📂 Los project" sluit={sluit} />
        <p style={{ ...S.hint, marginTop: 0 }}>Voor een productie die je oppakt zonder dat jij de offerte deed. Je begint met een lege takenlijst (pre-productie, productie, post) en kunt calls, crew, callsheets en kosten gewoon gebruiken.</p>
        <p style={S.label}>Projectnaam</p>
        <input style={S.inp} autoFocus aria-label="Projectnaam los project" placeholder="Bijv. Fabrieksfilm Häcker" value={naam} onChange={e => setNaam(e.target.value)} />

        <p style={S.label}><Tag size={14} /> Klant</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button style={S.chip(!klantId)} onClick={() => setKlantId("")}>Geen</button>
          {klanten.map(k => <button key={k.id} style={{ ...S.chip(klantId === k.id), ...(klantId === k.id ? { background: k.kleur || C.groen, borderColor: k.kleur || C.groen } : {}) }} onClick={() => setKlantId(k.id)}>● {k.naam}</button>)}
        </div>
        <form onSubmit={e => { e.preventDefault(); if (nieuweKlantNaam.trim()) { setKlantId(nieuweKlant(nieuweKlantNaam)); setNieuweKlantNaam(""); } }} style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input style={{ ...S.inp, padding: "8px 12px" }} aria-label="Nieuwe klant" placeholder="+ Nieuwe klant" value={nieuweKlantNaam} onChange={e => setNieuweKlantNaam(e.target.value)} />
          {nieuweKlantNaam.trim() && <button type="submit" style={S.knop()}>Voeg toe</button>}
        </form>

        <p style={S.label}>Opdracht via <span style={{ fontWeight: 400, color: C.muted }}>(optioneel)</span></p>
        <input style={S.inp} aria-label="Opdracht via" placeholder="Bijv. bureau of productiehuis dat de offerte deed" value={via} onChange={e => setVia(e.target.value)} />

        <div style={{ display: "flex", gap: 8 }}>
          <label style={{ flex: 1, minWidth: 0 }}><span style={S.label}>🎬 Draaidag</span>
            <input type="date" aria-label="Draaidag los project" style={S.inp} value={draaidag} onChange={e => setDraaidag(e.target.value)} />
          </label>
          <label style={{ flex: 1, minWidth: 0 }}><span style={S.label}>📦 Oplevering</span>
            <input type="date" aria-label="Oplevering los project" style={S.inp} value={oplever} onChange={e => setOplever(e.target.value)} />
          </label>
        </div>
        {fout ? <p style={{ ...S.hint, color: C.rood }}>De oplevering ligt vóór de draaidag.</p> : <p style={S.hint}>Mag leeg blijven — je kunt de datums later in het project invullen.</p>}

        <p style={S.label}>💶 Budget / jouw deel <span style={{ fontWeight: 400, color: C.muted }}>(optioneel)</span></p>
        <input style={S.inp} aria-label="Budget los project" inputMode="decimal" placeholder="€" value={budget} onChange={e => setBudget(e.target.value.replace(/[^\d.,]/g, ""))} />

        <button disabled={!kan} onClick={() => maak({ naam: naam.trim(), klantId: klantId || null, opdrachtVia: via, draaidag: draaidag || null, opleverdatum: oplever || null, budget: budget ? Number(budget.replace(/\./g, "").replace(",", ".")) : null })}
          style={{ ...S.knop(), width: "100%", marginTop: 16, opacity: kan ? 1 : 0.5 }}>📂 Project aanmaken</button>
        {heeftSjablonen && (
          <button onClick={naarSjabloon} style={{ background: "none", border: "none", color: C.groen, fontSize: 13, marginTop: 12, cursor: "pointer", fontFamily: "inherit", width: "100%" }}>
            Liever meteen de standaardtaken? → Nieuw project uit sjabloon
          </button>
        )}
      </div>
    </div>
  );
}

export function AanvraagSheet({ klanten, alleKlanten, vandaag, nieuweKlant, sluit, maak }) {
  const [naam, setNaam] = useState("");
  const [klantId, setKlantId] = useState("");
  const [nieuweKlantNaam, setNieuweKlantNaam] = useState("");
  const [tekst, setTekst] = useState("");
  const [gesprekDatum, setGesprekDatum] = useState(vandaag);
  const [deadline, setDeadline] = useState(null); // null = automatisch (notities of over 2 dagen)
  const h = leesIntake(tekst, { vandaag, klanten: alleKlanten });
  const deadlineNu = deadline || h.offerteDeadline || plusDagen(vandaag, 2);
  // Klant genoemd in de notities en nog niets gekozen? Dan die voorstellen.
  const voorgesteld = !klantId && h.klantId ? klanten.find(k => k.id === h.klantId) : null;
  const kan = naam.trim();
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()} role="dialog" aria-label="Nieuwe aanvraag">
        <SheetKop titel="📞 Nieuwe aanvraag" sluit={sluit} />
        <p style={{ ...S.hint, marginTop: 0 }}>De notitie van het eerste gesprek. Vanaf hier schuift alles door: offerte → akkoord → productie, met wat de app in je notities herkent al ingevuld.</p>
        <p style={S.label}>Projectnaam</p>
        <input style={S.inp} autoFocus placeholder="Bijv. Häcker keukencampagne" value={naam} onChange={e => setNaam(e.target.value)} aria-label="Projectnaam" />
        <p style={S.label}><Tag size={14} /> Klant</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button style={S.chip(!klantId)} onClick={() => setKlantId("")}>Geen</button>
          {klanten.map(k => <button key={k.id} style={{ ...S.chip(klantId === k.id), ...(klantId === k.id ? { background: k.kleur || C.groen, borderColor: k.kleur || C.groen } : {}) }} onClick={() => setKlantId(k.id)}>● {k.naam}</button>)}
        </div>
        {voorgesteld && <p style={S.hint}>In je notities staat <strong>{voorgesteld.naam}</strong> — die wordt gekoppeld als je niets anders kiest.</p>}
        <form onSubmit={e => { e.preventDefault(); if (nieuweKlantNaam.trim()) { setKlantId(nieuweKlant(nieuweKlantNaam)); setNieuweKlantNaam(""); } }} style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input style={{ ...S.inp, padding: "8px 12px", fontSize: 14 }} placeholder="+ Nieuwe klant" value={nieuweKlantNaam} onChange={e => setNieuweKlantNaam(e.target.value)} />
          {nieuweKlantNaam.trim() && <button type="submit" style={S.knop()}>Voeg toe</button>}
        </form>
        <p style={S.label}>📝 Notities van het gesprek</p>
        <textarea rows={7} style={{ ...S.inp, fontSize: 15, lineHeight: 1.45, resize: "vertical" }} value={tekst} onChange={e => setTekst(e.target.value)} aria-label="Notities eerste gesprek"
          placeholder={"Bijv.: Angela (Scheepens) 06 12345678 belde. 2 draaidagen begin december, prelight de dag ervoor. Post doet het bureau zelf. Budget rond 25k. Online 16:9 + 9:16. Acteur + 10 figuranten, in de fabriek, hotel nodig. Live 5 januari."} />
        <HerkendChips h={h} />
        <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
          <label style={{ flex: 1, fontSize: 11, color: C.muted, fontWeight: 700 }}>📅 OFFERTE UITERLIJK
            <input type="date" value={deadlineNu} min={vandaag} aria-label="Offerte uiterlijk" onChange={e => setDeadline(e.target.value || null)} style={{ ...S.inp, padding: "8px 10px", fontSize: 15, marginTop: 3 }} />
          </label>
          <label style={{ flex: 1, fontSize: 11, color: C.muted, fontWeight: 700 }}>📞 GESPREK OP
            <input type="date" value={gesprekDatum} max={vandaag} aria-label="Datum gesprek" onChange={e => setGesprekDatum(e.target.value || vandaag)} style={{ ...S.inp, padding: "8px 10px", fontSize: 15, marginTop: 3 }} />
          </label>
        </div>
        <p style={S.hint}>{deadline ? "Zelf gekozen." : h.offerteDeadline ? "✨ Uit je notities." : "Standaard over 2 dagen."} De offerte-taak komt op die dag in je planning, met een herinnering om 9:00.</p>
        <button disabled={!kan} onClick={() => maak({ naam: naam.trim(), klantId: klantId || h.klantId || null, tekst, gesprekDatum, offerteUiterlijk: deadlineNu })}
          style={{ ...S.knop(), width: "100%", marginTop: 16, opacity: kan ? 1 : 0.5 }}>📞 Aanvraag vastleggen</button>
      </div>
    </div>
  );
}

export function OfferteSheet({ klanten, vandaag, nieuweKlant, sluit, maak, vanAanvraag = null }) {
  const [naam, setNaam] = useState(vanAanvraag?.name || "");
  const [klantId, setKlantId] = useState(vanAanvraag?.project?.klantId || "");
  const [nieuweKlantNaam, setNieuweKlantNaam] = useState("");
  const [verstuurdOp, setVerstuurdOp] = useState(vandaag);
  const [bedrag, setBedrag] = useState("");
  const [weken, setWeken] = useState(1);
  const [tijd, setTijd] = useState("10:00");
  const [notitie, setNotitie] = useState("");
  const [deliverables, setDeliverables] = useState(() => normaliseerDeliverables(vanAanvraag?.project?.deliverables || {}));
  const [spec, setSpec] = useState(null);
  function pdfGelezen(o) {
    setSpec(o);
    if (!naam.trim() && o.betreft) setNaam(korteProjectnaam(o.betreft));
    if (o.totaal != null) setBedrag(o.totaal.toLocaleString("nl-NL", { minimumFractionDigits: o.totaal % 1 ? 2 : 0, maximumFractionDigits: 2 }));
    const h = herkenUitOfferte(o, { vandaag, klanten });
    if (h.klantId && !klantId) setKlantId(h.klantId);
    if (Object.keys(h.deliverables || {}).length) setDeliverables(d => normaliseerDeliverables({ ...h.deliverables, ...Object.fromEntries(Object.entries(d).filter(([, v]) => (Array.isArray(v) ? v.length : v))) }));
  }
  const bedragGetal = bedrag ? Number(String(bedrag).replace(/\./g, "").replace(",", ".")) : null;
  const eerste = plusDagen(verstuurdOp || vandaag, 7 * weken);
  const kan = naam.trim() && verstuurdOp && (bedrag === "" || Number.isFinite(bedragGetal));
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()}>
        <SheetKop titel="Offerte verstuurd" sluit={sluit} />
        <p style={{ ...S.hint, marginTop: 0 }}>De app vraagt je elke week om na te vragen hoe het ervoor staat. Bij akkoord start je met één tik de productie vanuit een sjabloon.</p>
        {vanAanvraag?.project?.budget != null && <p style={S.hint}>💶 Budget uit het eerste gesprek: € {Number(vanAanvraag.project.budget).toLocaleString("nl-NL")}</p>}
        <div style={{ marginTop: 10 }}>
          <OffertePdfKnop onGelezen={pdfGelezen} label={spec ? "📄 Andere offerte-PDF kiezen" : "📄 Offerte-PDF inlezen (vult bedrag en posten in)"} />
          {spec && <SpecificatieSamenvatting spec={spec} />}
        </div>
        <p style={S.label}>Project / offerte</p>
        <input style={S.inp} autoFocus placeholder="Bijv. Häcker voorjaarscampagne" value={naam} onChange={e => setNaam(e.target.value)} />
        <p style={S.label}><Tag size={14} /> Klant</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button style={S.chip(!klantId)} onClick={() => setKlantId("")}>Geen</button>
          {klanten.map(k => <button key={k.id} style={{ ...S.chip(klantId === k.id), ...(klantId === k.id ? { background: k.kleur || C.groen, borderColor: k.kleur || C.groen } : {}) }} onClick={() => setKlantId(k.id)}>● {k.naam}</button>)}
        </div>
        <form onSubmit={e => { e.preventDefault(); if (nieuweKlantNaam.trim()) { setKlantId(nieuweKlant(nieuweKlantNaam)); setNieuweKlantNaam(""); } }} style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input style={{ ...S.inp, padding: "8px 12px", fontSize: 14 }} placeholder="+ Nieuwe klant" value={nieuweKlantNaam} onChange={e => setNieuweKlantNaam(e.target.value)} />
          {nieuweKlantNaam.trim() && <button type="submit" style={S.knop()}>Voeg toe</button>}
        </form>
        <div style={{ display: "flex", gap: 8 }}>
          <label style={{ flex: 1 }}><span style={S.label}>Verstuurd op</span>
            <input type="date" style={S.inp} value={verstuurdOp} max={vandaag} onChange={e => setVerstuurdOp(e.target.value)} />
          </label>
          <label style={{ flex: 1 }}><span style={S.label}>Bedrag (optioneel)</span>
            <input style={S.inp} inputMode="decimal" placeholder="€" value={bedrag} onChange={e => setBedrag(e.target.value)} />
          </label>
        </div>
        <p style={S.label}><Bell size={14} /> Navragen</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {[[1, "Elke week"], [2, "Om de 2 weken"]].map(([w, l]) => <button key={w} style={S.chip(weken === w)} onClick={() => setWeken(w)}>{l}</button>)}
          <span style={{ fontSize: 14, marginLeft: 4 }}>om</span>
          <input type="time" value={tijd} onChange={e => setTijd(e.target.value || "10:00")} style={{ ...S.inp, width: 110, padding: "7px 10px" }} aria-label="Tijd van de herinnering" />
        </div>
        <p style={S.hint}>Eerste herinnering: {datumKort(eerste < vandaag ? vandaag : eerste).toLowerCase()} om {tijd}. Tik bij de melding op "Nagevraagd", dan vraagt de app het een {weken === 1 ? "week" : "2 weken"} later opnieuw.</p>
        <p style={S.label}>📦 Deliverables in de offerte</p>
        <DeliverablesKiezer waarde={deliverables} zet={setDeliverables} />
        <p style={S.label}>Notitie (optioneel)</p>
        <textarea rows={2} style={{ ...S.inp, fontSize: 14 }} placeholder="Contactpersoon, wat je hebt afgesproken…" value={notitie} onChange={e => setNotitie(e.target.value)} />
        <button disabled={!kan} onClick={() => maak({ naam: naam.trim(), klantId: klantId || null, verstuurdOp, bedrag: bedragGetal, weken, tijd, notitie: notitie.trim(), deliverables, specificatie: spec ? compacteSpecificatie(spec) : null })}
          style={{ ...S.knop(), width: "100%", marginTop: 16, opacity: kan ? 1 : 0.5 }}>📨 Offerte vastleggen</button>
      </div>
    </div>
  );
}

export function AfwijzenSheet({ lijst, sluit, bevestig }) {
  const [reden, setReden] = useState("");
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()}>
        <SheetKop titel={`Offerte "${lijst.name}" afgewezen`} sluit={sluit} />
        <p style={{ ...S.hint, marginTop: 0 }}>De wekelijkse herinnering stopt en de offerte gaat naar "Afgeronde projecten". Je kunt hem daar altijd terugvinden.</p>
        <p style={S.label}>Reden (optioneel, handig voor later)</p>
        <input style={S.inp} placeholder="Bijv. te duur, ander bureau, project uitgesteld" value={reden} onChange={e => setReden(e.target.value)} />
        <button style={{ ...S.knop(C.rood), width: "100%", marginTop: 16 }} onClick={() => bevestig(reden.trim())}>Markeer als afgewezen</button>
      </div>
    </div>
  );
}

// Planningsoverzicht bij een nieuw project: tik op een datum om hem aan te
// passen, ✕ om een stap over te slaan. Weekenddagen zijn al vermeden.
export function PlanningVoorbeeld({ voorbeeld, vandaag, verledenNaarVandaag, aanpassing, zet }) {
  const [alles, setAlles] = useState(false);
  const aantalAangepast = Object.keys(aanpassing).length;
  const zetStap = (id, v) => zet(a => { const n = { ...a }; if (v) n[id] = v; else delete n[id]; return n; });
  return (
    <div data-testid="planning-voorbeeld" style={{ background: C.bg, borderRadius: 12, padding: 10, marginTop: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
        <span style={{ fontSize: 12, color: C.muted, flex: 1 }}>📅 Planning — tik op een datum om hem te wijzigen. Za/zo worden overgeslagen.</span>
        {aantalAangepast > 0 && <button onClick={() => zet({})} style={{ ...S.chip(false), padding: "3px 9px", fontSize: 11 }}>↺ Herstel ({aantalAangepast})</button>}
      </div>
      <div style={{ maxHeight: alles ? "none" : 260, overflowY: alles ? "visible" : "auto" }}>
        {FASES.map(f => {
          const st = voorbeeld.filter(x => x.st.fase === f.id);
          if (!st.length) return null;
          return (
            <div key={f.id} style={{ marginBottom: 6 }}>
              <strong style={{ fontSize: 12 }}>{f.icon} {f.label}</strong>
              {st.map(({ st: s, d }) => {
                const a = aanpassing[s.id] || {};
                const weg = !!a.weg;
                const datum = a.datum || (verledenNaarVandaag && d && d < vandaag ? vandaag : d);
                const telaat = !a.datum && d && d < vandaag;
                const weekend = isVrijeDag(datum);
                return (
                  <div key={s.id} style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center", padding: "3px 0", color: weg ? C.licht : telaat ? C.rood : C.tekst }}>
                    <label style={{ width: 92, flexShrink: 0, position: "relative", cursor: weg ? "default" : "pointer", color: weg ? C.licht : a.datum ? C.groen : telaat ? C.rood : C.muted, fontWeight: a.datum ? 700 : 400, textDecoration: weg ? "line-through" : "none", borderBottom: weg ? "none" : `1px dashed ${C.rand2}` }}>
                      {datum ? datumKort(datum) : "—"}{weekend && !weg ? " ⚠️" : ""}
                      {!weg && <input type="date" aria-label={`Datum ${s.tekst}`} value={datum || ""} onChange={e => zetStap(s.id, e.target.value ? { datum: e.target.value } : null)}
                        style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", cursor: "pointer" }} />}
                    </label>
                    <span style={{ flex: 1, minWidth: 0, textDecoration: weg ? "line-through" : "none" }}>{SOORTEN[s.soort]?.icon} {s.tekst}</span>
                    <button aria-label={weg ? `${s.tekst} toch doen` : `${s.tekst} overslaan`} title={weg ? "Toch doen" : "Overslaan"} onClick={() => zetStap(s.id, weg ? null : { weg: true })}
                      style={{ background: "none", border: "none", cursor: "pointer", padding: "2px 4px", color: C.licht, fontSize: 13 }}>{weg ? "↺" : "✕"}</button>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      {voorbeeld.length > 10 && <button onClick={() => setAlles(!alles)} style={{ background: "none", border: "none", color: C.groen, fontSize: 12, fontWeight: 600, cursor: "pointer", padding: "4px 0 0", fontFamily: "inherit" }}>{alles ? "Kleiner" : `Hele planning tonen (${voorbeeld.length})`}</button>}
      <p style={{ ...S.hint, margin: "6px 0 0" }}>Later aanpassen kan ook: in het project per taak, of met 📅 Planning bovenin het project.</p>
    </div>
  );
}

export function NieuwProjectSheet({ sjablonen, klanten, vandaag, startSjabloonId, nieuweKlant, sluit, maak, vanOfferte = null, voorstel = null, startOfferteNietDoorMij = false }) {
  const [offerteNietDoorMij, setOfferteNietDoorMij] = useState(startOfferteNietDoorMij);
  const [opdrachtVia, setOpdrachtVia] = useState("");
  const [sjabloonId, setSjabloonId] = useState(startSjabloonId || voorstel?.id || sjablonen[0]?.id);
  const sjabloon = sjablonen.find(t => t.id === sjabloonId) || sjablonen[0];
  const [naam, setNaam] = useState(vanOfferte?.name || "");
  const [klantId, setKlantId] = useState(vanOfferte?.project?.klantId || "");
  const [nieuweKlantNaam, setNieuweKlantNaam] = useState("");
  // Wat er in het eerste gesprek is herkend, wordt vooraf ingevuld.
  const [intakeTekst, setIntakeTekst] = useState(vanOfferte?.project?.intake?.tekst || "");
  const [intakeOpen, setIntakeOpen] = useState(false);
  const h0 = useMemo(() => {
    const hi = leesIntake(vanOfferte?.project?.intake?.tekst || "", { vandaag, klanten });
    const spec = vanOfferte?.project?.offerte?.specificatie;
    if (!spec) return hi;
    // De offerte is concreter dan het eerste gesprek: aantal draaidagen,
    // deliverables, onderdelen en post komen daaruit; datums en prelight
    // uit het gesprek.
    const ho = herkenUitOfferte(spec, { vandaag, klanten });
    return {
      ...hi,
      draaidagen: ho.draaidagen || hi.draaidagen,
      deliverables: Object.keys(ho.deliverables || {}).length ? ho.deliverables : hi.deliverables,
      onderdelen: [...new Set([...(ho.onderdelen || []), ...(hi.onderdelen || [])])],
      postDoorOns: ho.postDoorOns ?? hi.postDoorOns,
      prelight: hi.prelight || ho.prelight,
      herkend: [...hi.herkend, ...ho.herkend],
    };
  }, []);
  const [draaidag, setDraaidag] = useState(h0.draaidag && h0.draaidag >= vandaag ? h0.draaidag : plusDagen(vandaag, 21));
  const [oplever, setOplever] = useState(h0.opleverdatum || null); // null = automatisch (draaidag + doorlooptijd)
  const [verledenNaarVandaag, setVerledenNaarVandaag] = useState(true);
  const [opleverOnbekend, setOpleverOnbekend] = useState(false);
  const [opzet, setOpzetState] = useState({ draaidagen: h0.draaidagen || 1, prelight: h0.prelight || "geen", postDoorOns: h0.postDoorOns !== false, castDoorOns: true, locatieDoorOns: true, ...EXTRA_STANDAARD_UIT });
  const zonderPost = (ids, o) => { const uit = new Set([...(o.postDoorOns ? [] : postOnderdeelIds()), ...regelZelfIds(o)]); return ids.filter(id => !uit.has(id)); };
  const [onderdelen, setOnderdelen] = useState(() => zonderPost([...new Set([...standaardOnderdelen(sjabloon), ...(h0.onderdelen || [])])], opzet));
  const setOpzet = (v) => { const n = { ...opzet, ...v }; setOpzetState(n); if (Object.values(v).includes(false)) setOnderdelen(o => zonderPost(o, n));
    // Extra weer aan → bijbehorend onderdeel (bv. Grading) weer aanvinken.
    const aan = REGEL_ZELF.filter(r => v[r.vlag] === true).flatMap(r => r.ids);
    if (aan.length) setOnderdelen(o => [...new Set([...o, ...aan])]); };
  const [deliverables, setDeliverables] = useState(() => normaliseerDeliverables(vanOfferte?.project?.deliverables || (Object.keys(h0.deliverables || {}).length ? h0.deliverables : null) || sjabloon?.laatsteDeliverables || {}));
  const hNu = leesIntake(intakeTekst, { vandaag, klanten });
  const hOpties = (hNu.draaidagOpties || hNu.opleverOpties) ? hNu : h0;
  function neemOver(h) {
    if (h.draaidag && h.draaidag >= vandaag) setDraaidag(h.draaidag);
    if (h.opleverdatum) { setOplever(h.opleverdatum); setOpleverOnbekend(false); }
    if (h.klantId && !klantId) setKlantId(h.klantId);
    const n = { ...opzet, ...(h.draaidagen ? { draaidagen: h.draaidagen } : {}), ...(h.prelight ? { prelight: h.prelight } : {}), ...(h.postDoorOns != null ? { postDoorOns: h.postDoorOns } : {}) };
    setOpzetState(n);
    setOnderdelen(o => zonderPost([...new Set([...o, ...(h.onderdelen || [])])], n));
    if (Object.keys(h.deliverables || {}).length) setDeliverables(d => normaliseerDeliverables({ ...d, ...h.deliverables }));
  }
  const [eigenPlanning, setEigenPlanning] = useState([]);
  const [planAanpassing, setPlanAanpassing] = useState({}); // { stapId: { datum } | { weg: true } }
  const [meetings, setMeetings] = useState(() => standaardMeetings({ draaidag, vandaag }));
  const [ppmAangepast, setPpmAangepast] = useState(false);
  // PPM schuift mee met de draaidag zolang je 'm niet zelf hebt aangepast.
  useEffect(() => {
    if (!ppmAangepast) setMeetings(m => ({ ...m, ppm: { ...standaardMeetings({ draaidag, vandaag }).ppm, tijd: m.ppm?.tijd || "10:00" } }));
  }, [draaidag]);
  if (!sjabloon) {
    return (
      <div style={S.sheetAchter} onClick={sluit}><div style={S.sheet} onClick={e => e.stopPropagation()}>
        <SheetKop titel="Nieuw project" sluit={sluit} /><p>Er zijn nog geen sjablonen. Maak er eerst een bij Sjablonen beheren.</p>
      </div></div>
    );
  }
  const doorlooptijd = sjabloon.standaardDoorlooptijd || 14;
  const opleverdatum = (!opleverOnbekend && oplever) || (draaidag ? plusDagen(draaidag, doorlooptijd) : "");
  const voorbeeld = draaidag ? sorteerStappen(sjabloon.stappen, sjabloon.standaardDoorlooptijd || 14).filter(st => stapVoorOpzet(st, opzet)).map(st => ({ st, d: stapDatum(st, { draaidag, opleverdatum }) })) : [];
  const teLaat = voorbeeld.filter(x => x.d < vandaag).length;
  // Meerdere offertes open? Dan eerst kiezen welke akkoord is.
  const versiesOpen = vanOfferte ? openVersies(vanOfferte.project) : [];
  const [versieId, setVersieId] = useState(versiesOpen.length === 1 ? versiesOpen[0].id : null);
  const kiesVersie = (v) => {
    setVersieId(v.id);
    if (v.specificatie) neemOver(herkenUitOfferte(v.specificatie, { vandaag, klanten }));
  };
  const kan = naam.trim() && draaidag && opleverdatum >= draaidag && (versiesOpen.length < 2 || versieId);
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()}>
        <SheetKop titel={vanOfferte ? `🎉 Akkoord — "${vanOfferte.name}"` : "Nieuw project"} sluit={sluit} />
        <AkkoordVersieKeuze versies={versiesOpen} gekozen={versieId} kies={kiesVersie} />
        {vanOfferte && <p style={{ ...S.hint, marginTop: 0 }}>Kies het sjabloon en de data; de productietaken komen in dit project. Offerte- en akkoordstappen staan meteen op klaar.</p>}
        <p style={{ ...S.label, marginTop: 6 }}>Sjabloon</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {sjablonen.map(t => <button key={t.id} style={S.chip(t.id === sjabloon.id)} onClick={() => { setSjabloonId(t.id); setOplever(null); setOnderdelen(zonderPost([...new Set([...standaardOnderdelen(t), ...(h0.onderdelen || []), ...(hNu.onderdelen || [])])], opzet)); }}>{t.icoon} {t.naam}{voorstel?.reden && voorstel.id === t.id ? " ✨" : ""}</button>)}
        </div>
        {voorstel?.reden && <p style={S.hint}>✨ {sjablonen.find(t => t.id === voorstel.id)?.naam}: {voorstel.reden}.</p>}
        {sjabloon.omschrijving && <p style={S.hint}>{sjabloon.omschrijving} · {sjabloon.stappen.length} stappen{sjabloon.geleerdVan ? ` · geleerd van ${sjabloon.geleerdVan} ${sjabloon.geleerdVan === 1 ? "project" : "projecten"}` : ""}</p>}

        {!vanOfferte && <>
        <p style={S.label}>Projectnaam</p>
        <input style={S.inp} autoFocus placeholder="Bijv. Häcker keukencampagne" value={naam} onChange={e => setNaam(e.target.value)} />

        <p style={S.label}><Tag size={14} /> Klant</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button style={S.chip(!klantId)} onClick={() => setKlantId("")}>Geen</button>
          {klanten.map(k => <button key={k.id} style={{ ...S.chip(klantId === k.id), ...(klantId === k.id ? { background: k.kleur || C.groen, borderColor: k.kleur || C.groen } : {}) }} onClick={() => setKlantId(k.id)}>● {k.naam}</button>)}
        </div>
        <form onSubmit={e => { e.preventDefault(); if (nieuweKlantNaam.trim()) { setKlantId(nieuweKlant(nieuweKlantNaam)); setNieuweKlantNaam(""); } }} style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input style={{ ...S.inp, padding: "8px 12px", fontSize: 14 }} placeholder="+ Nieuwe klant" value={nieuweKlantNaam} onChange={e => setNieuweKlantNaam(e.target.value)} />
          {nieuweKlantNaam.trim() && <button type="submit" style={S.knop()}>Voeg toe</button>}
        </form>

        <p style={S.label}>📄 Offerte</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button aria-pressed={!offerteNietDoorMij} style={S.chip(!offerteNietDoorMij)} onClick={() => setOfferteNietDoorMij(false)}>📝 Doe ik zelf nog</button>
          <button aria-pressed={offerteNietDoorMij} style={S.chip(offerteNietDoorMij)} onClick={() => setOfferteNietDoorMij(true)}>⏭️ Niet door mij</button>
        </div>
        {offerteNietDoorMij && <>
          <p style={S.hint}>De offerte- en akkoordstappen uit het sjabloon staan meteen op klaar.</p>
          <input style={S.inp} aria-label="Opdracht via" placeholder="Opdracht via (optioneel) — bv. bureau of productiehuis" value={opdrachtVia} onChange={e => setOpdrachtVia(e.target.value)} />
        </>}
        </>}

        <div style={{ display: "flex", gap: 8 }}>
          <label style={{ flex: 1 }}><span style={S.label}>🎬 (Eerste) draaidag</span>
            <input type="date" style={S.inp} value={draaidag} onChange={e => setDraaidag(e.target.value)} />
          </label>
          <label style={{ flex: 1 }}><span style={S.label}>📦 Oplevering</span>
            {opleverOnbekend
              ? <div style={{ ...S.inp, color: C.muted, background: C.bg }}>Nog onbekend</div>
              : <input type="date" style={S.inp} aria-label="Opleverdatum" value={opleverdatum} onChange={e => setOplever(e.target.value)} />}
          </label>
        </div>
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8, fontSize: 14 }}>
          <input type="checkbox" checked={opleverOnbekend} onChange={e => setOpleverOnbekend(e.target.checked)} aria-label="Opleverdatum nog onbekend" />
          Opleverdatum nog niet bekend
        </label>
        {opleverOnbekend && draaidag && <p style={S.hint}>De posttaken komen voorlopig rond {datumKortNl(opleverdatum)} te staan ({doorlooptijd} dagen na de draaidag). Vul de echte datum later in de projectkop in, dan schuiven ze mee.</p>}
        {!opleverOnbekend && opleverdatum && draaidag && opleverdatum < draaidag && <p style={{ ...S.hint, color: C.rood }}>De oplevering ligt vóór de draaidag.</p>}
        {[["🎬 Draaidag", hOpties.draaidagOpties, draaidag, setDraaidag], ["📦 Oplevering", opleverOnbekend ? null : hOpties.opleverOpties, opleverdatum, setOplever]].map(([label, opties, huidig, zet]) => (opties || []).length > 1 && (
          <div key={label} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
            <span style={{ fontSize: 12, color: C.muted, fontWeight: 700 }}>{label} — opties uit het gesprek:</span>
            {opties.map(d => <button key={d} aria-pressed={huidig === d} onClick={() => zet(d)} style={{ ...S.chip(huidig === d), padding: "4px 10px", fontSize: 12 }}>{datumKortNl(d)}</button>)}
          </div>
        ))}
        {h0.herkend.length > 0 && <p style={{ ...S.hint, color: C.groen }}>✨ Ingevuld uit het eerste gesprek{vanOfferte?.project?.offerte?.specificatie ? " en de offerte" : ""} — controleer even of het klopt.</p>}

        {!vanOfferte?.project?.intake?.tekst && (
          <div style={{ marginTop: 12 }}>
            <button onClick={() => setIntakeOpen(!intakeOpen)} style={{ ...S.chip(intakeOpen), padding: "6px 11px", fontSize: 13 }}>📞 Notities uit het eerste gesprek</button>
            {intakeOpen && (
              <>
                <textarea rows={4} value={intakeTekst} onChange={e => setIntakeTekst(e.target.value)} aria-label="Notities eerste gesprek"
                  placeholder="Typ of plak je gespreksnotities; de app vult de rest in." style={{ ...S.inp, fontSize: 14, marginTop: 6, resize: "vertical" }} />
                <HerkendChips h={hNu} />
                {hNu.herkend.length > 0 && <button onClick={() => neemOver(hNu)} style={{ ...S.knop(C.bg, C.groen), border: `1px solid ${C.rand2}`, marginTop: 8, padding: "7px 12px" }}>✨ Overnemen in dit project</button>}
              </>
            )}
          </div>
        )}

        <p style={{ ...S.sectieKop, marginTop: 18 }}>⚙️ Opzet</p>
        <OpzetKiezer opzet={opzet} zet={setOpzet} />

        {voorbeeld.length > 0 && (
          <PlanningVoorbeeld voorbeeld={voorbeeld} vandaag={vandaag} verledenNaarVandaag={verledenNaarVandaag}
            aanpassing={planAanpassing} zet={setPlanAanpassing} />
        )}
        <p style={{ ...S.sectieKop, marginTop: 18 }}>📦 Deliverables</p>
        <DeliverablesKiezer waarde={deliverables} zet={setDeliverables} />
        <p style={{ ...S.sectieKop, marginTop: 18 }}>🧩 Wat is er nodig voor deze productie?</p>
        <OnderdelenKiezer gekozen={onderdelen} setGekozen={(ids) => { setOnderdelen(ids); setOpzetState(o => ({ ...o, ...extrasUitOnderdelen(o, ids) })); }} meetings={meetings} zonderPost={!opzet.postDoorOns} opzet={opzet}
          eigenPlanning={eigenPlanning} setEigenPlanning={setEigenPlanning} suggesties={planningSuggesties(sjabloon, eigenPlanning)} draaidag={draaidag}
          setMeetings={(m) => { setMeetings(m); setPpmAangepast(true); }} />
        {teLaat > 0 && (
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10, fontSize: 14 }}>
            <input type="checkbox" checked={verledenNaarVandaag} onChange={e => setVerledenNaarVandaag(e.target.checked)} />
            {teLaat} {teLaat === 1 ? "stap ligt" : "stappen liggen"} al in het verleden — op vandaag zetten
          </label>
        )}
        <button disabled={!kan} onClick={() => maak(sjabloon, {
          naam: naam.trim(), klantId: klantId || null, draaidag, opleverdatum, opleverOnbekend, verledenNaarVandaag, onderdelen: zonderPost(onderdelen, opzet), meetings, deliverables, eigenPlanning, opzet, versieId, planAanpassing,
          ...(!vanOfferte && offerteNietDoorMij ? { offerteAlGedaan: true, opdrachtVia } : {}),
          ...(!vanOfferte?.project?.intake?.tekst && intakeTekst.trim() ? { intakeTekst: intakeTekst.trim(), budget: hNu.budget ?? null, liveDatum: hNu.liveDatum || null } : {}),
        })}
          style={{ ...S.knop(), width: "100%", marginTop: 16, opacity: kan ? 1 : 0.5 }}>
          🎬 {vanOfferte ? "Productie starten" : "Project starten"} ({sjabloon.stappen.length} taken)
        </button>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// ONDERDELEN-KIEZER — per groep chips die je met één tik aan/uit zet.
// Kickoff en PPM krijgen een datum en tijd zodra ze aan staan.
// ════════════════════════════════════════════════════════════════════
export function OnderdelenKiezer({ gekozen, setGekozen, meetings, setMeetings, eigenPlanning = null, setEigenPlanning, suggesties = [], draaidag, zonderPost = false, opzet = {} }) {
  const verborgen = new Set(REGEL_ZELF.filter(r => opzet[r.vlag] === false && r.groep).map(r => r.groep));
  const verborgenIds = new Set(regelZelfIds(Object.fromEntries(REGEL_ZELF.filter(r => !r.extra).map(r => [r.vlag, opzet[r.vlag]]))));
  const aan = new Set(gekozen);
  const zet = (id) => { const n = new Set(aan); n.has(id) ? n.delete(id) : n.add(id); setGekozen([...n]); };
  return (
    <div>
      {ONDERDELEN.filter(g => !(zonderPost && g.fase === "post") && !verborgen.has(g.groep))
        .map(g => ({ ...g, items: g.items.filter(i => !verborgenIds.has(i.id)) })).filter(g => g.items.length).map(g => {
        const ids = g.items.map(i => i.id);
        const allesAan = ids.every(id => aan.has(id));
        return (
          <div key={g.groep} style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{g.icon} {g.groep}</span>
              {g.crew && (
                <button onClick={() => { const n = new Set(aan); ids.forEach(id => (allesAan ? n.delete(id) : n.add(id))); setGekozen([...n]); }}
                  style={{ background: "none", border: "none", color: C.groen, fontSize: 12, fontWeight: 700, cursor: "pointer", padding: 0, fontFamily: "inherit" }}>
                  {allesAan ? "Alles uit" : "Alles aan"}
                </button>
              )}
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {g.items.map(o => (
                <button key={o.id} onClick={() => zet(o.id)} aria-pressed={aan.has(o.id)} style={{ ...S.chip(aan.has(o.id)), padding: "6px 11px", fontSize: 13 }}>
                  {aan.has(o.id) ? "✓ " : ""}{o.label}
                </button>
              ))}
            </div>
            {g.items.filter(o => o.meeting && aan.has(o.id)).map(o => (
              <div key={o.id} style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 8 }}>
                <span style={{ fontSize: 13, width: 72, flexShrink: 0 }}>{o.id === "ppm" ? "PPM" : "Kickoff"}</span>
                <input type="date" value={meetings?.[o.id]?.datum || ""} aria-label={`Datum ${o.label}`}
                  onChange={e => setMeetings({ ...meetings, [o.id]: { ...(meetings?.[o.id] || {}), datum: e.target.value || null } })}
                  style={{ ...S.inp, padding: "6px 8px", fontSize: 14 }} />
                <input type="time" value={meetings?.[o.id]?.tijd || "10:00"} aria-label={`Tijd ${o.label}`}
                  onChange={e => setMeetings({ ...meetings, [o.id]: { ...(meetings?.[o.id] || {}), tijd: e.target.value || "10:00" } })}
                  style={{ ...S.inp, padding: "6px 8px", fontSize: 14, width: 104 }} />
              </div>
            ))}
            {g.groep === "Planning" && eigenPlanning && (
              <EigenPlanning lijst={eigenPlanning} zet={setEigenPlanning} suggesties={suggesties} draaidag={draaidag} />
            )}
          </div>
        );
      })}
      <p style={S.hint}>Wat aan staat wordt een taak met deelstappen (crew: één taak met een stap per rol). Je kunt dit later in het project nog aan- en uitzetten.</p>
    </div>
  );
}

export function OnderdelenSheet({ lijst, sjabloon, vandaag, sluit, toepassen }) {
  const p = lijst.project;
  const opzet = standaardOpzet(p);
  const [gekozen, setGekozen] = useState(() => { const uit = new Set(regelZelfIds(opzet)); return (p.onderdelen || standaardOnderdelen(sjabloon)).filter(id => !uit.has(id)); });
  const uitTaken = useMemo(() => leesPlanningUitTaken(lijst), []);
  const [meetings, setMeetings] = useState(() => standaardMeetings({ draaidag: p.draaidag, vandaag, bestaand: { ...(p.meetings || {}), ...uitTaken.meetings } }));
  const [deliverables, setDeliverables] = useState(() => normaliseerDeliverables(p.deliverables || {}));
  const [eigenPlanning, setEigenPlanning] = useState(() => uitTaken.eigenPlanning);
  const weg = telVerdwijnendeTaken(lijst, gekozen);
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()}>
        <SheetKop titel="Onderdelen aan/uit" sluit={sluit} />
        <p style={{ ...S.hint, marginTop: 0, marginBottom: 12 }}>Zet aan wat deze productie nodig heeft. Uitzetten haalt alleen taken weg die nog open staan; wat al gedaan is blijft staan.</p>
        <p style={{ ...S.sectieKop, marginTop: 4 }}>📦 Deliverables</p>
        <DeliverablesKiezer waarde={deliverables} zet={setDeliverables} />
        <p style={{ ...S.sectieKop, marginTop: 14 }}>🧩 Onderdelen</p>
        <OnderdelenKiezer {...{ gekozen, setGekozen, meetings, setMeetings, eigenPlanning, setEigenPlanning, opzet }} zonderPost={opzet.postDoorOns === false} suggesties={planningSuggesties(sjabloon, eigenPlanning)} draaidag={p.draaidag} />
        {weg > 0 && <p style={{ ...S.hint, color: C.oranje }}>⚠️ {weg} open {weg === 1 ? "taak verdwijnt" : "taken verdwijnen"} uit het project.</p>}
        <button style={{ ...S.knop(), width: "100%", marginTop: 12 }} onClick={() => toepassen(gekozen, meetings, deliverables, eigenPlanning)}>Toepassen</button>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// DELIVERABLES-KIEZER — kanaal × formaat aanklikken, plus fotografie.
// ════════════════════════════════════════════════════════════════════
export function DeliverablesKiezer({ waarde, zet }) {
  const d = normaliseerDeliverables(waarde || {});
  const zetKanaal = (id) => {
    const n = { ...d };
    if (n[id]) delete n[id]; else n[id] = [...STANDAARD_FORMATEN[id]];
    zet(normaliseerDeliverables(n));
  };
  const zetFormaat = (id, f) => {
    const huidig = d[id] || [];
    zet(normaliseerDeliverables({ ...d, [id]: huidig.includes(f) ? huidig.filter(x => x !== f) : [...huidig, f] }));
  };
  return (
    <div style={{ background: C.bg, borderRadius: 12, padding: 10, marginBottom: 12 }}>
      {DELIVERABLE_KANALEN.map(k => (
        <div key={k.id} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
          <button onClick={() => zetKanaal(k.id)} aria-pressed={!!d[k.id]} style={{ ...S.chip(!!d[k.id]), padding: "6px 10px", fontSize: 13, minWidth: 96 }}>
            {d[k.id] ? "✓ " : ""}{k.label}
          </button>
          {d[k.id] && FORMATEN.map(f => (
            <button key={f} onClick={() => zetFormaat(k.id, f)} aria-pressed={d[k.id].includes(f)} aria-label={`${k.label} ${f}`}
              style={{ ...S.chip(d[k.id].includes(f)), padding: "5px 8px", fontSize: 12, ...(d[k.id].includes(f) ? { background: C.blauw, borderColor: C.blauw } : {}) }}>
              {f}
            </button>
          ))}
        </div>
      ))}
      <button onClick={() => zet(normaliseerDeliverables({ ...d, fotografie: !d.fotografie }))} aria-pressed={!!d.fotografie}
        style={{ ...S.chip(!!d.fotografie), padding: "6px 10px", fontSize: 13, minWidth: 96 }}>
        {d.fotografie ? "✓ " : ""}Fotografie
      </button>
      <p style={{ ...S.hint, marginTop: 8 }}>Gaat het hele project mee: in de projectkop, de PPM, de buy-outs van cast en als afvinklijst bij het opleveren.</p>
    </div>
  );
}

// Zelf toegevoegde planning: naam + datum + tijd, met snelkeuzes van eerder.
export function EigenPlanning({ lijst, zet, suggesties, draaidag }) {
  const voegToe = (naam = "") => zet([...lijst, { id: uid(), naam, datum: draaidag ? plusDagen(draaidag, -7) : null, tijd: "10:00" }]);
  const wijzig = (id, velden) => zet(lijst.map(e => (e.id === id ? { ...e, ...velden } : e)));
  return (
    <div style={{ marginTop: 10 }}>
      {lijst.map(e => (
        <div key={e.id} style={{ background: C.bg, borderRadius: 10, padding: 8, marginBottom: 6 }}>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input value={e.naam} autoFocus={!e.naam} placeholder="Bijv. moodboardpresentatie, locatiebezoek" aria-label="Naam afspraak"
              onChange={ev => wijzig(e.id, { naam: ev.target.value })} style={{ ...S.inp, padding: "6px 8px", fontSize: 14 }} />
            <button onClick={() => zet(lijst.filter(x => x.id !== e.id))} aria-label="Afspraak verwijderen" style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}><X size={15} color={C.licht} /></button>
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
            <input type="date" value={e.datum || ""} aria-label={`Datum ${e.naam || "afspraak"}`} onChange={ev => wijzig(e.id, { datum: ev.target.value || null })} style={{ ...S.inp, padding: "6px 8px", fontSize: 14 }} />
            <input type="time" value={e.tijd || "10:00"} aria-label={`Tijd ${e.naam || "afspraak"}`} onChange={ev => wijzig(e.id, { tijd: ev.target.value || "10:00" })} style={{ ...S.inp, padding: "6px 8px", fontSize: 14, width: 104 }} />
          </div>
        </div>
      ))}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <button onClick={() => voegToe()} style={{ ...S.chip(false), padding: "6px 11px", fontSize: 13, color: C.groen, fontWeight: 700 }}>+ Eigen planning toevoegen</button>
        {suggesties.map(n => (
          <button key={n} onClick={() => voegToe(n)} title="Eerder gebruikt" style={{ ...S.chip(false), padding: "5px 10px", fontSize: 12, borderStyle: "dashed" }}>+ {n}</button>
        ))}
      </div>
    </div>
  );
}
