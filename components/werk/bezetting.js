import { BEZETTING_STATUS, BUYOUT_DUUR, BUYOUT_MEDIA, EENHEDEN, bezettingKosten, buyoutEinde, buyoutSoort, buyoutStart, contactSuggesties, draaidagenVan, leesBedragInvoer, margeStatus, nieuweBezetting, onderdeelVan, prijsTekst, standaardBuyouts, synchroniseerCrewStappen } from "../../lib/projecten-logica";
import { C, MARGE_KLEUR, MargeContext, S, datumKort, euro, uid } from "./gedeeld";
import { X } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";

// ════════════════════════════════════════════════════════════════════
// BEZETTING — namen per onderdeel/crew-rol met status en prijsafspraak.
// ════════════════════════════════════════════════════════════════════
export function BezettingEditor({ taak, wijzigLaatste, contacten, onthoud, project = {} }) {
  const bezetting = taak.bezetting || [];
  const secties = taak.onderdeelId === "crew"
    ? (taak.substappen || []).filter(s => s.rolId).map(s => ({ id: s.rolId, label: s.tekst }))
    : [{ id: taak.onderdeelId, label: onderdeelVan(taak.onderdeelId)?.label || "Namen" }];
  // Altijd op de LAATSTE versie van de taak werken (niet op een kopie van
  // het moment van tekenen): snelle opeenvolgende wijzigingen — naam, prijs,
  // status — mogen elkaar niet overschrijven.
  const pasAan = (fn) => wijzigLaatste(i => synchroniseerCrewStappen({ ...i, bezetting: fn(i.bezetting || []) }));
  const wijzig = (id, velden) => pasAan(lijst => lijst.map(b => (b.id === id ? { ...b, ...velden } : b)));
  const isLocatie = /^loc-/.test(taak.onderdeelId || "");
  return (
    <div style={{ marginTop: 14 }}>
      <p style={{ ...S.label, marginTop: 0 }}>👥 {taak.onderdeelId === "crew" ? "Crew — namen per rol" : isLocatie ? "Locaties" : "Namen"}</p>
      {secties.map(sec => {
        const regels = bezetting.filter(b => b.onderdeelId === sec.id);
        const ok = regels.filter(b => b.naam && b.status === "bevestigd").length;
        return (
          <div key={sec.id} style={{ background: C.bg, borderRadius: 12, padding: 10, marginBottom: 8 }}>
            {taak.onderdeelId === "crew" && (
              <p style={{ margin: "0 0 6px", fontSize: 13, fontWeight: 700 }}>
                {sec.label} {regels.length > 0 && <span style={{ fontWeight: 400, color: ok === regels.length ? C.groen : C.muted }}>· {ok}/{regels.length} bevestigd</span>}
              </p>
            )}
            {regels.map(b => (
              <BezettingRegel key={b.id} b={b} contacten={contacten} opleverdatum={buyoutStart(project)} aantalDagen={draaidagenVan(project).length || 1} wijzig={(v) => wijzig(b.id, v)} verwijder={() => pasAan(lijst => lijst.filter(x => x.id !== b.id))}
                onthoud={(volledig) => { const contactId = onthoud(volledig); if (contactId && contactId !== b.contactId) wijzig(b.id, { contactId }); }} />
            ))}
            <button onClick={() => pasAan(lijst => [...lijst, nieuweBezetting({ onderdeelId: sec.id, buyouts: standaardBuyouts(project.deliverables, sec.id), eenheid: isLocatie || sec.id === "hotel" || sec.id === "verzekering" || sec.id === "catering" ? "totaal" : "dag" }, uid)])}
              style={{ ...S.chip(false), padding: "5px 10px", fontSize: 13, marginTop: regels.length ? 6 : 0 }}>
              + {regels.length ? "Nog iemand" : isLocatie ? "Locatie toevoegen" : "Naam toevoegen"}
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function BezettingRegel({ b, contacten, wijzig, verwijder, onthoud, opleverdatum, aantalDagen = 1 }) {
  const [naam, setNaam] = useState(b.naam || "");
  const [bedrag, setBedrag] = useState(b.bedrag != null ? String(b.bedrag).replace(".", ",") : "");
  const [notitie, setNotitie] = useState(b.notitie || "");
  const [telefoon, setTelefoon] = useState(b.telefoon || "");
  const [adres, setAdres] = useState(b.adres || "");
  const [aantal, setAantal] = useState(b.aantal != null ? String(b.aantal).replace(".", ",") : "");
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    setNaam(b.naam || ""); setBedrag(b.bedrag != null ? String(b.bedrag).replace(".", ",") : ""); setNotitie(b.notitie || "");
    setTelefoon(b.telefoon || ""); setAdres(b.adres || ""); setAantal(b.aantal != null ? String(b.aantal).replace(".", ",") : "");
  }, [b.id]);
  const isPlek = /^loc-/.test(b.onderdeelId || "") || b.onderdeelId === "hotel";
  const isPersoon = /^crew-/.test(b.onderdeelId || "") || ["acteurs", "edelfiguranten", "figuranten"].includes(b.onderdeelId);
  // Actuele invoer (ook binnen een vertraagde blur-afhandeling).
  const nu = useRef({});
  const aantalGetal = aantal.trim() === "" ? null : (Number(aantal.replace(",", ".")) || null);
  nu.current = { naam: naam.trim(), bedrag: leesBedragInvoer(bedrag), notitie: notitie.trim(), telefoon: telefoon.trim(), adres: adres.trim(), aantal: aantalGetal, eenheid: b.eenheid, status: b.status };
  const suggesties = contactSuggesties(contacten, b.onderdeelId, naam).filter(c => c.naam !== naam).slice(0, 5);
  const bekend = contacten.find(c => c.naam.trim().toLowerCase() === naam.trim().toLowerCase());
  const vorige = bekend?.prijzen?.[b.onderdeelId];

  function kies(c) {
    const p = c.prijzen?.[b.onderdeelId];
    const velden = {
      naam: c.naam, contactId: c.id, notitie: notitie || c.notitie || "",
      ...(!telefoon && c.telefoon ? { telefoon: c.telefoon } : {}),
      ...(!adres && c.adres ? { adres: c.adres } : {}),
      ...(b.bedrag == null && p?.bedrag != null ? { bedrag: p.bedrag, eenheid: p.eenheid } : {}),
      // Eerdere buy-outafspraak overnemen als er nog niets is ingevuld.
      ...(p?.buyouts && !(b.buyouts || []).some(x => x.duur || x.bedrag != null) ? { buyouts: p.buyouts } : {}),
    };
    setNaam(c.naam); if (velden.bedrag != null) setBedrag(String(velden.bedrag).replace(".", ",")); setNotitie(velden.notitie);
    if (velden.telefoon) setTelefoon(velden.telefoon);
    if (velden.adres) setAdres(velden.adres);
    setFocus(false);
    wijzig(velden);
    onthoud({ ...b, ...velden });
  }
  // Alleen het veld dat je net verliet opslaan — nooit de andere velden met
  // een oude waarde overschrijven.
  function bewaarVeld(veld) {
    const waarde = nu.current[veld];
    if (waarde === (veld === "bedrag" || veld === "aantal" ? (b[veld] ?? null) : (b[veld] || ""))) return;
    wijzig({ [veld]: waarde });
    if (nu.current.naam) onthoud({ ...b, ...nu.current });
  }
  return (
    <div style={{ background: C.kaart, border: `1px solid ${C.rand}`, borderRadius: 10, padding: 8, marginBottom: 6 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center", position: "relative" }}>
        <input value={naam} placeholder={b.offerte ? `Naam — ${b.offerte.label}` : "Naam (persoon, bedrijf of locatie)"} aria-label="Naam"
          onChange={e => setNaam(e.target.value)} onFocus={() => setFocus(true)}
          onBlur={() => setTimeout(() => { setFocus(false); bewaarVeld("naam"); }, 150)}
          style={{ ...S.inp, padding: "7px 10px", fontSize: 14 }} />
        <button onClick={verwijder} aria-label="Naam verwijderen" style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}><X size={15} color={C.licht} /></button>
        {focus && suggesties.length > 0 && (
          <div style={{ position: "absolute", top: "100%", left: 0, right: 30, background: C.kaart, border: `1px solid ${C.rand2}`, borderRadius: 10, boxShadow: "0 8px 20px rgba(0,0,0,.12)", zIndex: 5, marginTop: 2, overflow: "hidden" }}>
            {suggesties.map(c => (
              <button key={c.id} onMouseDown={e => e.preventDefault()} onClick={() => kies(c)}
                style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", borderBottom: `1px solid ${C.rand}`, padding: "8px 10px", cursor: "pointer", fontFamily: "inherit", color: C.tekst }}>
                <span style={{ fontSize: 14 }}>{c.naam}</span>
                <span style={{ display: "block", fontSize: 11, color: C.muted }}>
                  {c.zelfdeRol ? "eerder in deze rol" : "eerder ingezet"} · {(c.projecten || []).length} {(c.projecten || []).length === 1 ? "project" : "projecten"}
                  {c.laatstePrijs ? ` · ${prijsTekst(c.laatstePrijs.bedrag, c.laatstePrijs.eenheid)}` : ""}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 5, marginTop: 6, flexWrap: "wrap" }}>
        {BEZETTING_STATUS.map(st => (
          <button key={st.id} onClick={() => { wijzig({ status: st.id }); if (nu.current.naam) onthoud({ ...b, ...nu.current, status: st.id }); }}
            style={{ ...S.chip(b.status === st.id), padding: "4px 9px", fontSize: 12, ...(b.status === st.id && st.id === "bevestigd" ? { background: C.groen } : b.status === st.id ? { background: C.oranje, borderColor: C.oranje } : {}) }}>
            {st.id === "bevestigd" && b.status === st.id ? "✓ " : ""}{st.label}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
        <input value={bedrag} inputMode="decimal" placeholder="€ prijs" aria-label="Prijsafspraak" onChange={e => setBedrag(e.target.value)} onBlur={() => bewaarVeld("bedrag")}
          style={{ ...S.inp, padding: "6px 8px", fontSize: 14, width: 96 }} />
        <select value={b.eenheid || "dag"} onChange={e => { wijzig({ eenheid: e.target.value }); if (nu.current.naam) onthoud({ ...b, ...nu.current, eenheid: e.target.value }); }} aria-label="Eenheid"
          style={{ ...S.inp, padding: "6px 6px", fontSize: 13, width: "auto" }}>
          {EENHEDEN.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
        </select>
        {b.eenheid !== "totaal" && (
          <input value={aantal} inputMode="decimal" placeholder={`× ${b.eenheid === "dag" || !b.eenheid ? aantalDagen : 1}`} aria-label="Aantal" title="Aantal dagen / uren / stuks"
            onChange={e => setAantal(e.target.value)} onBlur={() => bewaarVeld("aantal")}
            style={{ ...S.inp, padding: "6px 6px", fontSize: 13, width: 48, textAlign: "center" }} />
        )}
      </div>
      {isPlek && (
        <input value={adres} placeholder="Adres (voor de callsheet + route)" aria-label="Adres" onChange={e => setAdres(e.target.value)} onBlur={() => bewaarVeld("adres")}
          style={{ ...S.inp, padding: "6px 8px", fontSize: 13, marginTop: 6 }} />
      )}
      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
        {(isPersoon || isPlek) && (
          <input value={telefoon} type="tel" placeholder="Telefoon" aria-label="Telefoon" onChange={e => setTelefoon(e.target.value)} onBlur={() => bewaarVeld("telefoon")}
            style={{ ...S.inp, padding: "6px 8px", fontSize: 13, width: 140, flexShrink: 0 }} />
        )}
        <input value={notitie} placeholder="E-mail, afspraak…" aria-label="Notitie" onChange={e => setNotitie(e.target.value)} onBlur={() => bewaarVeld("notitie")}
          style={{ ...S.inp, padding: "6px 8px", fontSize: 13 }} />
      </div>
      {b.offerte && <OffertePlekHint b={b} aantalDagen={aantalDagen} />}
      {buyoutSoort(b.onderdeelId) && (
        <BuyoutEditor b={b} opleverdatum={opleverdatum} wijzig={(buyouts) => { wijzig({ buyouts }); if (nu.current.naam) onthoud({ ...b, ...nu.current, buyouts }); }} />
      )}
      {vorige && b.bedrag == null && (
        <p style={{ ...S.hint, marginTop: 4 }}>
          Vorige keer: {prijsTekst(vorige.bedrag, vorige.eenheid)}{vorige.project ? ` (${vorige.project})` : ""}.{" "}
          <button onClick={() => { setBedrag(String(vorige.bedrag).replace(".", ",")); wijzig({ bedrag: vorige.bedrag, eenheid: vorige.eenheid }); }}
            style={{ background: "none", border: "none", color: C.groen, fontWeight: 700, cursor: "pointer", padding: 0, fontSize: 12, fontFamily: "inherit" }}>Overnemen</button>
        </p>
      )}
      {vorige && b.bedrag != null && (vorige.bedrag !== b.bedrag || vorige.eenheid !== b.eenheid) && vorige.project && (
        <p style={{ ...S.hint, marginTop: 4 }}>Vorige afspraak: {prijsTekst(vorige.bedrag, vorige.eenheid)} ({vorige.project})</p>
      )}
    </div>
  );
}

// Wat er in de offerte voor deze plek begroot is, en hoe de afspraak zich
// daartoe verhoudt (marge volgens je marge-doel).
export function OffertePlekHint({ b, aantalDagen }) {
  const md = useContext(MargeContext);
  const kosten = b.bedrag != null ? bezettingKosten(b, aantalDagen).totaal : null;
  const pct = kosten != null && b.offerte.begroot ? Math.round((1000 * (b.offerte.begroot - kosten)) / b.offerte.begroot) / 10 : null;
  const st = margeStatus(pct, md);
  if (b.offerte.vervallen) {
    return <p style={{ ...S.hint, marginTop: 6, color: C.rood, fontWeight: 700 }}>⚠️ Staat niet meer in de geldende offerte (was {euro(b.offerte.begroot)}). Nog nodig? Anders afzeggen en verwijderen.</p>;
  }
  return (
    <p style={{ ...S.hint, marginTop: 6 }}>
      {b.offerte.vorigBegroot != null && <span style={{ color: C.oranje, fontWeight: 700 }}>↻ Budget aangepast in de nieuwe offerte: {euro(b.offerte.vorigBegroot)} → {euro(b.offerte.begroot)}. </span>}
      📄 Offerte: {b.offerte.tekst} = <strong>{euro(b.offerte.begroot)}</strong>
      {kosten != null && <span style={{ color: MARGE_KLEUR[st] || C.muted, fontWeight: 700 }}> · afspraak {euro(kosten)} → {pct < 0 ? `${euro(kosten - b.offerte.begroot)} boven de offerte` : `marge ${String(pct).replace(".", ",")}%`}</span>}
      {kosten == null && <span> · max. {euro(b.offerte.begroot * (1 - md.minimum / 100))} voor {md.minimum}% marge</span>}
    </p>
  );
}

export function BezettingOverzicht({ lijst }) {
  const regels = (lijst.items || []).flatMap(i => (i.bezetting || []).filter(b => b.naam || b.offerte).map(b => ({ ...b, taak: i.name })));
  const groepNaam = (b) => (b.onderdeelId?.startsWith("crew-") ? `Crew · ${onderdeelVan(b.onderdeelId)?.label || ""}` : onderdeelVan(b.onderdeelId)?.label || b.taak);
  return (
    <div style={{ marginTop: 8, background: C.bg, borderRadius: 12, padding: 10 }}>
      {regels.map(b => (
        <div key={b.id} style={{ display: "flex", gap: 8, fontSize: 13, padding: "4px 0", borderBottom: `1px solid ${C.rand}` }}>
          <span style={{ width: 12 }}>{!b.naam ? "·" : b.status === "bevestigd" ? "✅" : b.status === "aangevraagd" ? "⏳" : "○"}</span>
          <span style={{ flex: 1, minWidth: 0 }}>{b.naam ? <strong>{b.naam}</strong> : <span style={{ color: C.oranje, fontWeight: 700 }}>{b.offerte?.label} — nog regelen</span>} <span style={{ color: C.muted }}>· {groepNaam(b)}</span>{b.offerte && <span style={{ display: "block", fontSize: 11, color: C.muted }}>offerte: {euro(b.offerte.begroot)}</span>}</span>
          <span style={{ color: C.muted, whiteSpace: "nowrap", textAlign: "right" }}>
            {prijsTekst(b.bedrag, b.eenheid)}
            {(b.buyouts || []).filter(x => x.duur || x.bedrag != null).map((x, i) => (
              <span key={i} style={{ display: "block", fontSize: 11 }}>
                buy-out {[...BUYOUT_MEDIA.cast, ...BUYOUT_MEDIA.fotografie].find(m => m.id === x.medium)?.label} {BUYOUT_DUUR.find(d => d.id === x.duur)?.label || ""}{x.bedrag != null ? ` · € ${Number(x.bedrag).toLocaleString("nl-NL")}` : ""}
              </span>
            ))}
          </span>
        </div>
      ))}
      <p style={{ ...S.hint, marginTop: 6 }}>Tik op een taak om namen, status of prijzen te wijzigen.</p>
    </div>
  );
}

// Buy-outs per naam (cast en fotograaf): per medium aan/uit, looptijd en bedrag.
export function BuyoutEditor({ b, opleverdatum, wijzig }) {
  const soort = buyoutSoort(b.onderdeelId);
  const media = BUYOUT_MEDIA[soort] || [];
  const lijst = b.buyouts || [];
  const van = (m) => lijst.find(x => x.medium === m);
  const zetMedium = (m, velden) => {
    const bestaat = van(m);
    const volgende = velden === null
      ? lijst.filter(x => x.medium !== m)
      : bestaat ? lijst.map(x => (x.medium === m ? { ...x, ...velden } : x)) : [...lijst, { medium: m, duur: null, bedrag: null, ...velden }];
    wijzig(media.map(x => volgende.find(y => y.medium === x.id)).filter(Boolean));
  };
  return (
    <div style={{ marginTop: 8, borderTop: `1px dashed ${C.rand2}`, paddingTop: 8 }}>
      <p style={{ margin: "0 0 6px", fontSize: 12, fontWeight: 700, color: C.muted }}>🔁 Buy-out{soort === "fotografie" ? " foto's" : ""}</p>
      {media.map(m => {
        const x = van(m.id);
        const einde = x?.duur ? buyoutEinde(opleverdatum, x.duur) : null;
        return (
          <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
            <button onClick={() => zetMedium(m.id, x ? null : {})} aria-pressed={!!x} style={{ ...S.chip(!!x), padding: "4px 9px", fontSize: 12, minWidth: 88 }}>
              {x ? "✓ " : ""}{m.label}
            </button>
            {x && (
              <>
                <select value={x.duur || ""} onChange={e => zetMedium(m.id, { duur: e.target.value || null })} aria-label={`Looptijd buy-out ${m.label}`}
                  style={{ ...S.inp, width: "auto", padding: "5px 6px", fontSize: 12 }}>
                  <option value="">Hoe lang?</option>
                  {BUYOUT_DUUR.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}
                </select>
                <input defaultValue={x.bedrag != null ? String(x.bedrag).replace(".", ",") : ""} key={`${m.id}-${x.bedrag}`} inputMode="decimal" placeholder="€" aria-label={`Bedrag buy-out ${m.label}`}
                  onBlur={e => { const v = leesBedragInvoer(e.target.value); if (v !== x.bedrag) zetMedium(m.id, { bedrag: v }); }}
                  style={{ ...S.inp, width: 80, padding: "5px 6px", fontSize: 12 }} />
                {einde && <span style={{ fontSize: 11, color: C.muted }}>t/m ± {datumKort(einde)} {einde.slice(0, 4)}</span>}
              </>
            )}
          </div>
        );
      })}
      {lijst.some(x => x.duur) && <p style={{ ...S.hint, marginTop: 0 }}>Looptijd vanaf "campagne live" in de projectkop (of anders de oplevering). Een maand vóór het einde krijg je een herinnering.</p>}
    </div>
  );
}
