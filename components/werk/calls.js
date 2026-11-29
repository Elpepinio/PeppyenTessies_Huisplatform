import { afwezigOpDatum, herkenAfwezigheid, noemtPersoon } from "../../lib/afwezigheid-logica";
import { callActiepunten, callSamenvatting, callTakenVan, callsVan } from "../../lib/calls-logica";
import { FASES, projectStatus } from "../../lib/projecten-logica";
import { ontleedSnelleInvoer, plusDagen, vandaagStr, volgendeWerkdag } from "../../lib/taken-logica";
import { periodeKort } from "./afwezigheid";
import { C, S, SheetKop, datumKort, useSpraak } from "./gedeeld";
import { ChevronRight, Mic, Plus, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function CallsBlok({ lijst, openCall }) {
  const calls = callsVan(lijst.project);
  const [alles, setAlles] = useState(false);
  const zichtbaar = alles ? calls : calls.slice(0, 3);
  return (
    <div style={{ marginBottom: 6 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "14px 4px 8px" }}>
        <p style={{ ...S.sectieKop, margin: 0, flex: 1 }}>📞 Calls{calls.length ? ` · ${calls.length}` : ""}</p>
        <button onClick={() => openCall(null)} style={{ ...S.chip(false), padding: "6px 12px", fontWeight: 700, color: C.groen }}>＋ Nieuwe call</button>
      </div>
      {calls.length > 0 && (
        <div style={S.kaart}>
          {zichtbaar.map(c => {
            const taken = callTakenVan(lijst, c.id);
            const open = taken.filter(i => !i.checked).length;
            return (
              <button key={c.id} onClick={() => openCall(c.id)} style={{ ...S.rij, borderBottom: "1px solid #F3EEE3", alignItems: "flex-start" }}>
                <span style={{ fontSize: 18, lineHeight: "22px" }}>📞</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 600, fontSize: 15 }}>
                    {c.onderwerp ? `${c.onderwerp.replace(/^📞\s*/, "")} · ` : ""}{c.datum ? datumKort(c.datum) : "Call"}{c.tijd ? ` ${c.tijd}` : ""}{c.met ? ` · ${c.met}` : ""}
                    {c.datum && c.datum >= vandaagStr() && !String(c.notities || "").trim() && <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 700, color: C.blauw, background: "#2C6E8C14", borderRadius: 999, padding: "2px 7px" }}>📅 gepland</span>}
                  </span>
                  {callSamenvatting(c.notities) && <span style={{ display: "block", fontSize: 13, color: C.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{callSamenvatting(c.notities)}</span>}
                  {taken.length > 0 && <span style={{ display: "block", fontSize: 12, color: open ? C.oranje : C.groen, fontWeight: 600, marginTop: 2 }}>{taken.length} {taken.length === 1 ? "taak" : "taken"}{open ? ` · ${open} open` : " · alles klaar ✓"}</span>}
                </span>
                <ChevronRight size={16} color={C.licht} style={{ marginTop: 3 }} />
              </button>
            );
          })}
          {calls.length > 3 && (
            <button onClick={() => setAlles(!alles)} style={{ ...S.rij, justifyContent: "center", color: C.groen, fontSize: 13, fontWeight: 600 }}>{alles ? "Minder tonen" : `Alle ${calls.length} calls tonen`}</button>
          )}
        </div>
      )}
    </div>
  );
}

// Alles in de call-sheet wordt automatisch bewaard: notities kort na het
// typen (en bij sluiten / app wegklikken), taken direct bij ＋. Daarnaast een
// kopie op het toestel, voor als het opslaan naar de server mislukt.
export const CALL_CONCEPT = (id) => `call-concept:${id}`;

export function leesCallConcept(id) {
  try { const v = JSON.parse(localStorage.getItem(CALL_CONCEPT(id)) || "null"); return v && typeof v === "object" ? v : null; } catch { return null; }
}

export function schrijfCallConcept(id, v) {
  try { localStorage.setItem(CALL_CONCEPT(id), JSON.stringify({ ...v, t: Date.now() })); } catch { /* geen opslag op dit toestel */ }
}

export function CallTaakRegel({ taak, lopend, vandaag, wijzig, verwijder }) {
  const [naam, setNaam] = useState(taak.name);
  useEffect(() => { setNaam(taak.name); }, [taak.name]);
  const mini = (aan) => ({ ...S.chip(aan), padding: "4px 9px", fontSize: 12 });
  const morgen = volgendeWerkdag(vandaag);
  const eigenDatum = !!taak.dueDate && taak.dueDate !== vandaag && taak.dueDate !== morgen;
  const bewaarNaam = () => { const n = naam.trim(); if (n && n !== taak.name) wijzig({ name: n }); else setNaam(taak.name); };
  return (
    <div style={{ padding: "9px 12px", borderBottom: "1px solid #F3EEE3" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <span style={{ color: taak.checked ? C.groen : C.licht, width: 14 }}>{taak.checked ? "✓" : "○"}</span>
        <input aria-label="Taaknaam" value={naam} onChange={e => setNaam(e.target.value)} onBlur={bewaarNaam} onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
          style={{ flex: 1, minWidth: 0, border: "none", outline: "none", fontSize: 16, fontFamily: "inherit", background: "transparent", color: taak.checked ? C.muted : C.tekst, textDecoration: taak.checked ? "line-through" : "none", padding: 0 }} />
        <button aria-label="Taak weghalen" onClick={verwijder} style={{ background: "none", border: "none", cursor: "pointer", padding: 2, display: "flex" }}><X size={15} color={C.licht} /></button>
      </div>
      {!taak.checked && (
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 6, marginLeft: 22 }}>
          {lopend && FASES.map(f => <button key={f.id} title={f.label} aria-label={f.label} style={mini(taak.category === f.id)} onClick={() => wijzig({ category: f.id })}>{f.icon}</button>)}
          {[["", "Geen"], [vandaag, "Vandaag"], [morgen, morgen === plusDagen(vandaag, 1) ? "Morgen" : "Maandag"]].map(([d, l]) => (
            <button key={l} style={mini((taak.dueDate || "") === d)} onClick={() => wijzig({ dueDate: d || null, herinnering: d && taak.herinnering ? `${d}T${taak.herinnering.slice(11, 16)}` : null })}>{l}</button>
          ))}
          <label style={{ ...mini(eigenDatum), position: "relative" }}>
            📅 {eigenDatum ? datumKort(taak.dueDate) : "Datum"}
            <input type="date" aria-label="Datum taak" value={taak.dueDate || ""} onChange={e => wijzig({ dueDate: e.target.value || null, herinnering: e.target.value && taak.herinnering ? `${e.target.value}T${taak.herinnering.slice(11, 16)}` : null })} style={{ position: "absolute", inset: 0, opacity: 0, width: "100%" }} />
          </label>
          {taak.herinnering && <span style={{ fontSize: 12, color: C.muted, padding: "4px 2px" }}>🔔 {taak.herinnering.slice(11, 16)}</span>}
        </div>
      )}
    </div>
  );
}

export function CallSheet({ afwezigheden = [], voegAfwezigheidToe = null, klantNaam = "", lijst, callId, vandaag, chronoRef, metSuggesties = [], voorinvulling = null, sluit, bewaarCall, voegTaakToe, wijzigTaak, verwijderTaak, verwijder }) {
  const call = (lijst.project?.calls || []).find(c => c.id === callId) || null;
  // Call bij een vast moment (kickoff, PPM, geplande call): onderwerp, tijd en koppeling.
  const extraVast = { onderwerp: call?.onderwerp || voorinvulling?.onderwerp || "", momentTaakId: call?.momentTaakId || voorinvulling?.momentTaakId || null };
  const lopend = !!lijst.project && !["aanvraag", "offerte"].includes(projectStatus(lijst));
  const standaardFase = lopend ? (FASES.find(f => (lijst.items || []).some(i => i.category === f.id && !i.checked)) || FASES[0]).id : null;
  // Startwaarden: de bewaarde call, of een nieuwere kopie op dit toestel.
  const [start] = useState(() => {
    const basis = { datum: call?.datum || voorinvulling?.datum || vandaag, met: call?.met ?? voorinvulling?.met ?? "", notities: call?.notities || "", tijd: call?.tijd || voorinvulling?.tijd || "" };
    const c = leesCallConcept(callId);
    const nieuwer = c && (!call || c.t > (call.bijgewerktOp || 0) + 2000) && (c.notities !== basis.notities || c.met !== basis.met);
    return nieuwer ? { datum: c.datum || basis.datum, met: c.met || "", notities: c.notities || "", tijd: c.tijd ?? basis.tijd, hersteld: true } : basis;
  });
  const [datum, setDatum] = useState(start.datum);
  const [tijd, setTijd] = useState(start.tijd || "");
  const [met, setMet] = useState(start.met);
  const [notities, setNotities] = useState(start.notities);
  const [invoer, setInvoer] = useState("");
  const [genegeerd, setGenegeerd] = useState([]);
  const [verwijderVraag, setVerwijderVraag] = useState(false);
  const [status, setStatus] = useState(start.hersteld ? "hersteld" : call ? "bewaard" : "leeg");
  const spraak = useSpraak();
  const spraakBasis = useRef("");
  const laatste = useRef({ datum, met, notities, tijd });
  const wachtend = useRef(!!start.hersteld);
  const timer = useRef(null);
  laatste.current = { datum, met, notities, tijd };

  const bestaatAl = !!call;
  const heeftInhoud = (v) => !!(v.notities.trim() || v.met.trim());
  function nuBewaren() {
    clearTimeout(timer.current);
    if (!wachtend.current) return;
    const v = laatste.current;
    if (!bestaatAl && !heeftInhoud(v)) { wachtend.current = false; return; }
    bewaarCall({ id: callId, ...v, ...extraVast });
    wachtend.current = false;
    setStatus("bewaard");
  }
  const nuBewarenRef = useRef(nuBewaren);
  nuBewarenRef.current = nuBewaren;
  // Bij elke wijziging: kopie op het toestel + na 0,8 s naar de server.
  function gewijzigd(velden) {
    const v = { ...laatste.current, ...velden };
    laatste.current = v;
    schrijfCallConcept(callId, { ...v, listId: lijst.id });
    wachtend.current = true;
    setStatus("bezig");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => nuBewarenRef.current(), 800);
  }
  useEffect(() => {
    if (start.hersteld) nuBewarenRef.current();
    const weg = () => nuBewarenRef.current();
    const zicht = () => { if (document.visibilityState === "hidden") weg(); };
    window.addEventListener("pagehide", weg);
    document.addEventListener("visibilitychange", zicht);
    return () => { window.removeEventListener("pagehide", weg); document.removeEventListener("visibilitychange", zicht); nuBewarenRef.current(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const taken = callTakenVan(lijst, callId);
  const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
  const bekend = new Set([...taken.map(i => norm(i.name)), ...taken.map(i => norm(i.callBron)), ...genegeerd]);
  const suggesties = callActiepunten(notities).filter(a => !bekend.has(norm(a.tekst)) && !bekend.has(norm(ontleedSnelleInvoer(a.tekst, chronoRef.current, new Date()).titel)));

  function maakTaak(tekst) {
    const slim = ontleedSnelleInvoer(tekst, chronoRef.current, new Date());
    const titel = (slim.titel || tekst).trim();
    voegTaakToe({ id: callId, ...laatste.current, ...extraVast }, {
      titel: titel.charAt(0).toUpperCase() + titel.slice(1), bron: tekst, fase: standaardFase,
      dueDate: slim.dueDate || null, herinnering: slim.herinnering || null,
    });
    wachtend.current = false;
    setStatus("bewaard");
  }
  function voegInvoerToe() {
    if (!invoer.trim()) return;
    maakTaak(invoer.trim());
    setInvoer("");
  }
  function klaar() {
    if (invoer.trim()) voegInvoerToe();
    nuBewaren();
    sluit();
  }
  function spreekIn() {
    if (!spraak.luistert) spraakBasis.current = notities.trim() ? notities.replace(/\s+$/, "") + "\n" : "";
    spraak.toggle(t => { const n = spraakBasis.current + t; setNotities(n); gewijzigd({ notities: n }); });
  }
  const mini = (aan) => ({ ...S.chip(aan), padding: "4px 9px", fontSize: 12 });
  const STATUS = {
    leeg: { t: "Wordt automatisch bewaard", k: C.muted },
    bezig: { t: "Bewaren…", k: C.muted },
    bewaard: { t: "✓ Automatisch bewaard", k: C.groen },
    hersteld: { t: "↺ Niet-bewaarde notities teruggezet", k: C.oranje },
  }[status];

  return (
    <div style={S.sheetAchter} onClick={klaar}>
      <div style={S.sheet} onClick={e => e.stopPropagation()} data-testid="call-sheet">
        <SheetKop titel={extraVast.onderwerp ? `📞 ${extraVast.onderwerp.replace(/^📞\s*/, "")}` : bestaatAl ? "📞 Call" : "📞 Nieuwe call"} sluit={klaar} />
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: -4 }}>
          <p style={{ ...S.hint, margin: 0, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lijst.icon} {lijst.name}{extraVast.momentTaakId ? " · 📌 staat in de planning" : ""}</p>
          <span data-testid="call-status" style={{ fontSize: 12, fontWeight: 600, color: STATUS.k, whiteSpace: "nowrap" }}>{STATUS.t}</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: "0 0 150px" }}>
            <p style={{ ...S.label, marginTop: 8 }}>Datum</p>
            <input type="date" aria-label="Datum call" value={datum || ""} onChange={e => { setDatum(e.target.value); gewijzigd({ datum: e.target.value }); }} style={S.inp} />
          </div>
          <div style={{ flex: "0 0 96px" }}>
            <p style={{ ...S.label, marginTop: 8 }}>Tijd</p>
            <input type="time" aria-label="Tijd call" value={tijd || ""} onChange={e => { setTijd(e.target.value); gewijzigd({ tijd: e.target.value }); }} style={{ ...S.inp, padding: "10px 8px" }} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ ...S.label, marginTop: 8 }}>Met wie</p>
            <input aria-label="Met wie" list="call-met" value={met} onChange={e => { setMet(e.target.value); gewijzigd({ met: e.target.value }); }} placeholder="Bijv. Leonie (klant)" style={S.inp} />
            <datalist id="call-met">{metSuggesties.map(n => <option key={n} value={n} />)}</datalist>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <p style={{ ...S.label, flex: 1 }}>Notities</p>
          <button onClick={spreekIn} aria-label={spraak.luistert ? "Stoppen met inspreken" : "Notities inspreken"}
            style={{ ...mini(spraak.luistert), marginTop: 10, display: "flex", alignItems: "center", gap: 4, ...(spraak.luistert ? { background: C.rood, borderColor: C.rood } : {}) }}>
            {spraak.luistert ? <><Square size={11} fill="#FAF6F0" /> Stop</> : <><Mic size={13} /> Inspreken</>}
          </button>
        </div>
        {(() => {
          const weg = datum ? (met.trim() ? afwezigOpDatum(afwezigheden, datum, { naam: met }) : afwezigOpDatum(afwezigheden, datum, { klantId: lijst.project?.klantId || "__geen" })) : [];
          return weg.length ? <p style={{ ...S.hint, color: C.oranje, fontWeight: 700, marginTop: 0 }}>⚠️ {weg.map(a => `${a.naam} is op ${datumKort(datum).toLowerCase()} afwezig (${periodeKort(a).toLowerCase()})`).join(" · ")}</p> : null;
        })()}
        {spraak.hint && <p style={{ ...S.hint, color: C.oranje, marginTop: 0 }}>{spraak.hint}</p>}
        <textarea aria-label="Notities call" value={notities} onChange={e => { setNotities(e.target.value); gewijzigd({ notities: e.target.value }); }} onBlur={nuBewaren} rows={7}
          placeholder={"Wat is er besproken?\n\nTip: begin een regel met -> of [ ] en het wordt een taaksuggestie:\n-> moodboard sturen vrijdag"}
          style={{ ...S.inp, resize: "vertical", lineHeight: 1.45 }} />
        {voegAfwezigheidToe && (() => {
          const g = herkenAfwezigheid(notities, chronoRef.current, new Date());
          if (!g) return null;
          const wie = met.trim() || klantNaam || "";
          const al = afwezigheden.some(a => a.van === g.van && a.tot === g.tot && (!wie || noemtPersoon(a.naam, wie) || noemtPersoon(wie, a.naam)));
          return (
            <div data-testid="afw-gevonden" style={{ display: "flex", gap: 8, alignItems: "center", background: "#FFF4E5", border: "1px solid #F1D3A8", borderRadius: 12, padding: "8px 10px", marginTop: 8, fontSize: 13 }}>
              <span style={{ flex: 1, minWidth: 0 }}>🏖️ Afwezigheid gevonden: <b>{wie || "iemand"}</b> {periodeKort(g).toLowerCase()}</span>
              {al ? <span style={{ color: C.groen, fontWeight: 700 }}>✓ Staat erin</span>
                : <button onClick={() => voegAfwezigheidToe({ naam: wie, van: g.van, tot: g.tot, notitie: g.regel.slice(0, 120) })} style={{ ...S.chip(true), padding: "4px 10px", fontSize: 12 }}>＋ Toevoegen</button>}
            </div>
          );
        })()}

        <p style={S.label}>✅ Taken uit deze call</p>
        {suggesties.length > 0 && (
          <div style={{ background: "#2D4A3E0D", border: `1px dashed ${C.groen}55`, borderRadius: 12, padding: 10, marginBottom: 8 }} data-testid="call-suggesties">
            <div style={{ display: "flex", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontSize: 12, color: C.groen, fontWeight: 700, flex: 1 }}>Gevonden in je notities</span>
              {suggesties.length > 1 && <button style={mini(false)} onClick={() => suggesties.forEach(a => maakTaak(a.tekst))}>Alle {suggesties.length} toevoegen</button>}
            </div>
            {suggesties.map(a => (
              <div key={a.regel} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0" }}>
                <span style={{ flex: 1, fontSize: 14, minWidth: 0 }}>{a.tekst}</span>
                <button style={mini(true)} onClick={() => maakTaak(a.tekst)}>＋ Taak</button>
                <button aria-label="Negeren" style={{ background: "none", border: "none", cursor: "pointer", padding: 2, display: "flex" }} onClick={() => setGenegeerd(g => [...g, norm(a.tekst)])}><X size={15} color={C.licht} /></button>
              </div>
            ))}
          </div>
        )}
        {taken.length > 0 && (
          <div style={{ ...S.kaart, marginBottom: 8 }} data-testid="call-taken">
            {taken.map(t => (
              <CallTaakRegel key={t.id} taak={t} lopend={lopend} vandaag={vandaag} wijzig={(v) => wijzigTaak(t.id, v)} verwijder={() => verwijderTaak(t.id)} />
            ))}
          </div>
        )}
        <form onSubmit={e => { e.preventDefault(); voegInvoerToe(); }} style={{ display: "flex", gap: 8 }}>
          <input aria-label="Nieuwe taak uit call" value={invoer} onChange={e => setInvoer(e.target.value)} placeholder="Taak — bv. 'vrijdag moodboard sturen'" style={{ ...S.inp, flex: 1, minWidth: 0 }} />
          <button type="submit" aria-label="Taak toevoegen aan call" style={{ ...S.knop(C.bg, C.groen), border: `1px solid ${C.rand2}`, padding: "8px 12px", display: "flex", alignItems: "center" }}><Plus size={18} /></button>
        </form>
        <p style={{ ...S.hint, marginTop: 6 }}>Taken komen meteen in het project. Alles wordt automatisch bewaard — ook als je dit venster sluit.</p>

        <button onClick={klaar} style={{ ...S.knop(), width: "100%", marginTop: 12 }}>Klaar</button>
        {bestaatAl && (verwijderVraag ? (
          <div style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center" }}>
            <span style={{ flex: 1, fontSize: 13, color: C.muted }}>Call verwijderen? De taken blijven staan.</span>
            <button style={S.knop(C.bg, C.tekst)} onClick={() => setVerwijderVraag(false)}>Nee</button>
            <button style={S.knop("#FBEDE8", C.rood)} onClick={() => { clearTimeout(timer.current); wachtend.current = false; try { localStorage.removeItem(CALL_CONCEPT(callId)); } catch { /* niets */ } verwijder(); }}>Verwijder</button>
          </div>
        ) : (
          <button onClick={() => setVerwijderVraag(true)} style={{ background: "none", border: "none", color: C.rood, fontSize: 13, marginTop: 12, cursor: "pointer", fontFamily: "inherit", width: "100%" }}>Call verwijderen</button>
        ))}
      </div>
    </div>
  );
}
