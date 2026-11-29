import { bouwCallsheet, callsheetBestandsnaam, samenvatting as callsheetSamenvatting, datumLang, maakCallsheetWerkboek } from "../../lib/callsheet-logica";
import { draaidagenVan } from "../../lib/projecten-logica";
import { C, S } from "./gedeeld";
import { ChevronDown, X } from "lucide-react";
import { useEffect, useState } from "react";

// ════════════════════════════════════════════════════════════════════
// CALLSHEET — per draaidag, vooraf ingevuld uit het project; download als
// Excel in de opmaak van je eigen template.
// ════════════════════════════════════════════════════════════════════
export const CS_INP = { ...S.inp, padding: "6px 8px", fontSize: 13 };

export function CsRijen({ rijen, velden, zet, nieuw, toevoegTekst = "+ Regel" }) {
  return (
    <div>
      {rijen.map((r, n) => (
        <div key={n} style={{ display: "flex", gap: 5, marginBottom: 5, alignItems: "center", ...(r.geel ? { background: "#FFF8C4", borderRadius: 8, padding: 3 } : {}) }}>
          {velden.map(v => (
            <input key={v.key} value={r[v.key] || ""} placeholder={v.placeholder} aria-label={v.placeholder}
              onChange={e => zet(rijen.map((x, i) => (i === n ? { ...x, [v.key]: e.target.value } : x)))}
              style={{ ...CS_INP, ...(v.breedte ? { width: v.breedte, flexShrink: 0 } : {}) }} />
          ))}
          <button onClick={() => zet(rijen.filter((_, i) => i !== n))} aria-label="Regel verwijderen" style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><X size={14} color={C.licht} /></button>
        </div>
      ))}
      {nieuw && <button onClick={() => zet([...rijen, nieuw()])} style={{ ...S.chip(false), padding: "4px 9px", fontSize: 12 }}>{toevoegTekst}</button>}
    </div>
  );
}

export function CsSectie({ titel, children, extra }) {
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: "flex", alignItems: "center", background: "#404040", color: "#fff", borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 700, letterSpacing: 0.4 }}>
        <span style={{ flex: 1 }}>{titel}</span>{extra}
      </div>
      <div style={{ marginTop: 6 }}>{children}</div>
    </div>
  );
}

export function verkleinLogo(bestand) {
  return new Promise((ok, fout) => {
    const lezer = new FileReader();
    lezer.onerror = fout;
    lezer.onload = () => {
      const img = new Image();
      img.onerror = fout;
      img.onload = () => {
        const schaal = Math.min(1, 480 / img.width, 200 / img.height);
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * schaal)); c.height = Math.max(1, Math.round(img.height * schaal));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        ok({ dataUrl: c.toDataURL("image/png"), breedte: c.width, hoogte: c.height });
      };
      img.src = lezer.result;
    };
    lezer.readAsDataURL(bestand);
  });
}

export function CallsheetSheet({ lijst, dagId, klant, instellingen, logos, sluit, kiesDag, bewaar, bewaarInstellingen, voegLogoToe, meld }) {
  const p = lijst.project;
  const dagen = draaidagenVan(p);
  const [wijz, setWijz] = useState(() => (p.callsheets || {})[dagId] || {});
  const [vuil, setVuil] = useState(false);
  const [notesOnthouden, setNotesOnthouden] = useState(false);
  const [ins, setIns] = useState({ mijnNaam: "", mijnTelefoon: "", productiebedrijf: "", ...instellingen });
  const [bezig, setBezig] = useState(false);
  const [gegevensOpen, setGegevensOpen] = useState(!instellingen.mijnNaam);
  useEffect(() => { setWijz((p.callsheets || {})[dagId] || {}); setVuil(false); }, [dagId]);
  const cs = bouwCallsheet({ ...lijst, project: { ...p, callsheets: { ...(p.callsheets || {}), [dagId]: wijz } } }, dagId, { klant, instellingen: { ...instellingen, ...ins } });
  const zet = (velden) => { setWijz(w => ({ ...w, ...velden })); setVuil(true); };
  const kanDelen = typeof navigator !== "undefined" && !!navigator.canShare;

  function opslaan() {
    if (!vuil) return;
    bewaar(lijst.id, cs.dagId, wijz, cs, { onthoudNotes: notesOnthouden && !!wijz.notes });
    setVuil(false);
  }
  function bewaarIns() {
    const velden = { mijnNaam: ins.mijnNaam.trim(), mijnTelefoon: ins.mijnTelefoon.trim(), productiebedrijf: ins.productiebedrijf.trim() };
    if (["mijnNaam", "mijnTelefoon", "productiebedrijf"].some(k => (instellingen[k] || "") !== velden[k])) bewaarInstellingen(velden);
  }
  async function maakExcel(delen) {
    setBezig(true);
    try {
      opslaan();
      const ExcelJS = (await import("exceljs")).default;
      const logoData = {};
      for (const slot of ["productie", "agency", "klant"]) {
        const l = logos.find(x => x.id === cs.logos[slot]);
        if (l) logoData[slot] = { base64: l.dataUrl.split(",")[1], extension: /jpeg/.test(l.dataUrl) ? "jpeg" : "png", breedte: l.breedte, hoogte: l.hoogte };
      }
      const wb = maakCallsheetWerkboek(cs, ExcelJS, logoData);
      const buf = await wb.xlsx.writeBuffer();
      const naam = callsheetBestandsnaam(cs);
      const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      const file = typeof File !== "undefined" ? new File([buf], naam, { type }) : null;
      if (delen && file && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: naam.replace(/\.xlsx$/, "").replace(/_/g, " ") }); } catch (e) { if (e?.name !== "AbortError") throw e; }
      } else {
        const url = URL.createObjectURL(new Blob([buf], { type }));
        const a = document.createElement("a");
        a.href = url; a.download = naam; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        meld("📋 Callsheet gedownload");
      }
    } catch (e) {
      console.error(e);
      meld("⚠️ Callsheet maken mislukt");
    } finally { setBezig(false); }
  }
  async function uploadLogo(slot, bestand) {
    if (!bestand) return;
    try {
      const l = await verkleinLogo(bestand);
      const id = voegLogoToe({ naam: bestand.name.replace(/\.[^.]+$/, "").slice(0, 60), ...l });
      zet({ logos: { ...(wijz.logos || {}), [slot]: id } });
    } catch { meld("⚠️ Dit plaatje kon niet worden gelezen"); }
  }
  const sluitEnBewaar = () => { opslaan(); bewaarIns(); sluit(); };
  const sam = callsheetSamenvatting(cs);
  const castDetails = wijz.castDetails || {};

  return (
    <div style={S.sheetAchter} onClick={sluitEnBewaar}>
      <div style={{ ...S.sheet, paddingBottom: 0 }} onClick={e => e.stopPropagation()} role="dialog" aria-label="Callsheet">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 19, flex: 1 }}>📋 Callsheet</h2>
          <button onClick={sluitEnBewaar} aria-label="Sluiten" style={{ background: "none", border: "none", cursor: "pointer", padding: 6 }}><X size={20} color={C.licht} /></button>
        </div>
        <p style={{ ...S.hint, marginTop: 2 }}>{datumLang(cs.datum)}{cs.aantalDagen > 1 ? ` · draaidag ${cs.dagNr} van ${cs.aantalDagen}` : ""}. Vooraf ingevuld uit het project — alles is aan te passen.</p>
        {dagen.length > 1 && (
          <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
            {dagen.map((d, n) => (
              <button key={d.id} onClick={() => { opslaan(); kiesDag(d.id); }} style={{ ...S.chip(d.id === cs.dagId), padding: "5px 10px", fontSize: 12 }}>Dag {n + 1}</button>
            ))}
          </div>
        )}

        <div style={{ marginTop: 10, background: C.bg, borderRadius: 12, padding: "8px 10px", fontSize: 12, lineHeight: 1.6 }}>
          {sam.map((s, i) => <div key={i}><strong>{s.split(":")[0]}:</strong>{s.slice(s.indexOf(":") + 1)}</div>)}
        </div>

        <button onClick={() => setGegevensOpen(!gegevensOpen)} style={{ ...S.rij, padding: "10px 0 0", borderBottom: "none" }}>
          <span style={{ fontSize: 13, flex: 1, fontWeight: 700 }}>⚙️ Jouw gegevens <span style={{ fontWeight: 400, color: C.muted }}>— voor elke callsheet</span></span>
          <ChevronDown size={15} color={C.licht} style={{ transform: gegevensOpen ? "none" : "rotate(-90deg)" }} />
        </button>
        {gegevensOpen && (
          <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
            <input value={ins.mijnNaam} placeholder="Jouw naam" aria-label="Jouw naam" onChange={e => setIns({ ...ins, mijnNaam: e.target.value })} onBlur={bewaarIns} style={{ ...CS_INP, flex: "1 1 140px", width: "auto" }} />
            <input value={ins.mijnTelefoon} type="tel" placeholder="Jouw telefoon" aria-label="Jouw telefoon" onChange={e => setIns({ ...ins, mijnTelefoon: e.target.value })} onBlur={bewaarIns} style={{ ...CS_INP, flex: "1 1 120px", width: "auto" }} />
            <input value={ins.productiebedrijf} placeholder="Productiebedrijf" aria-label="Productiebedrijf" onChange={e => setIns({ ...ins, productiebedrijf: e.target.value })} onBlur={bewaarIns} style={{ ...CS_INP, flex: "1 1 140px", width: "auto" }} />
          </div>
        )}

        <CsSectie titel="KOP">
          <input value={cs.titel} aria-label="Titel" onChange={e => zet({ titel: e.target.value })} style={{ ...CS_INP, fontWeight: 700, marginBottom: 5 }} />
          <div style={{ display: "flex", gap: 5 }}>
            <input value={cs.plaats} placeholder="Plaats, bv. Ostercappeln (Duitsland)" aria-label="Plaats" onChange={e => zet({ plaats: e.target.value })} style={CS_INP} />
            <input value={cs.setTelefoon} placeholder="Set telefoon" aria-label="Set telefoon" onChange={e => zet({ setTelefoon: e.target.value })} style={CS_INP} />
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
            {[["productie", "Productie"], ["agency", "Bureau"], ["klant", "Klant"]].map(([slot, label]) => {
              const huidig = logos.find(l => l.id === cs.logos[slot]);
              return (
                <div key={slot} style={{ flex: 1, minWidth: 0, background: C.bg, borderRadius: 10, padding: 6, textAlign: "center" }}>
                  <div style={{ fontSize: 11, color: C.muted, fontWeight: 700 }}>LOGO {label.toUpperCase()}</div>
                  <div style={{ height: 40, display: "flex", alignItems: "center", justifyContent: "center", margin: "4px 0" }}>
                    {huidig ? <img src={huidig.dataUrl} alt={huidig.naam} style={{ maxHeight: 40, maxWidth: "100%" }} /> : <span style={{ fontSize: 11, color: C.licht }}>geen</span>}
                  </div>
                  <select value={cs.logos[slot] || ""} aria-label={`Logo ${label}`} onChange={e => { if (e.target.value === "__upload") { document.getElementById(`logo-${slot}`).click(); return; } zet({ logos: { ...(wijz.logos || {}), [slot]: e.target.value || null } }); }}
                    style={{ ...CS_INP, padding: "4px", fontSize: 11 }}>
                    <option value="">Geen</option>
                    {logos.map(l => <option key={l.id} value={l.id}>{l.naam}</option>)}
                    <option value="__upload">＋ Uploaden…</option>
                  </select>
                  <input id={`logo-${slot}`} type="file" accept="image/png,image/jpeg" style={{ display: "none" }} onChange={e => { uploadLogo(slot, e.target.files?.[0]); e.target.value = ""; }} />
                </div>
              );
            })}
          </div>
        </CsSectie>

        <CsSectie titel="LOCATIES">
          <CsRijen rijen={cs.locaties} zet={(locaties) => zet({ locaties })} nieuw={() => ({ label: "Locatie", naam: "", adres: "" })}
            velden={[{ key: "label", placeholder: "Soort", breedte: 92 }, { key: "naam", placeholder: "Naam" }, { key: "adres", placeholder: "Adres" }]} />
          <input value={cs.reistijd} placeholder="Reistijd, bv. Hotel → fabriek: 20 minuten rijden" aria-label="Reistijd" onChange={e => zet({ reistijd: e.target.value })} style={{ ...CS_INP, marginTop: 5 }} />
        </CsSectie>

        <CsSectie titel="PRODUCTIE">
          <CsRijen rijen={cs.productie} zet={(productie) => zet({ productie })} nieuw={() => ({ functie: "", naam: "" })}
            velden={[{ key: "functie", placeholder: "Functie", breedte: 140 }, { key: "naam", placeholder: "Naam" }]} />
          <textarea value={cs.factuur} rows={3} placeholder={"Factuurgegevens (bedrijf, adres, BTW)"} aria-label="Factuurgegevens" onChange={e => zet({ factuur: e.target.value })} style={{ ...CS_INP, marginTop: 5, resize: "vertical" }} />
          <input value={cs.po} placeholder="PO nummer" aria-label="PO nummer" onChange={e => zet({ po: e.target.value })} style={{ ...CS_INP, marginTop: 5, width: 160 }} />
        </CsSectie>

        <CsSectie titel="CALLS">
          <CsRijen rijen={cs.calls} zet={(calls) => zet({ calls })} nieuw={() => ({ wat: "", tijd: "", locatie: "" })}
            velden={[{ key: "wat", placeholder: "Call", breedte: 110 }, { key: "tijd", placeholder: "Tijd", breedte: 96 }, { key: "locatie", placeholder: "Locatie" }]} />
        </CsSectie>

        <CsSectie titel="CAST CALL">
          {cs.cast.filter(c => c.bezettingId).map(c => (
            <div key={c.bezettingId} style={{ background: c.geel ? "#FFF8C4" : C.bg, borderRadius: 10, padding: 6, marginBottom: 5 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>{c.naam}</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(90px, 1fr))", gap: 5 }}>
                {[["calltijd", "Calltijd"], ["visagie", "Visagie"], ["kleding", "Kleding"], ["draaiklaar", "Draaiklaar"], ["rol", "Rol"]].map(([k, ph]) => (
                  <input key={k} value={c[k] || ""} placeholder={ph} aria-label={`${ph} ${c.naam}`}
                    onChange={e => zet({ castDetails: { ...castDetails, [c.bezettingId]: { ...(castDetails[c.bezettingId] || {}), [k]: e.target.value } } })} style={CS_INP} />
                ))}
              </div>
            </div>
          ))}
          <CsRijen rijen={wijz.castExtra || []} zet={(castExtra) => zet({ castExtra })} nieuw={() => ({ naam: "", calltijd: "", rol: "", geel: false })} toevoegTekst="+ Cast"
            velden={[{ key: "naam", placeholder: "Naam" }, { key: "calltijd", placeholder: "Calltijd", breedte: 80 }, { key: "rol", placeholder: "Rol", breedte: 110 }]} />
          {!cs.cast.some(c => c.bezettingId) && <p style={S.hint}>Cast-namen uit het project (acteurs, figuranten) verschijnen hier vanzelf.</p>}
        </CsSectie>

        <CsSectie titel="DRAAISCHEMA" extra={<button onClick={() => zet({ schema: [...cs.schema, { pauze: true, wat: "LUNCH", tijd: "12:30 – 13:00" }] })} style={{ background: "none", border: "1px solid #999", color: "#fff", borderRadius: 999, fontSize: 11, padding: "1px 8px", cursor: "pointer", fontFamily: "inherit" }}>+ Pauze</button>}>
          {cs.schema.map((s, n) => {
            const zetS = (v) => zet({ schema: cs.schema.map((x, i) => (i === n ? { ...x, ...v } : x)) });
            const weg = () => zet({ schema: cs.schema.filter((_, i) => i !== n) });
            return s.pauze ? (
              <div key={n} style={{ display: "flex", gap: 5, marginBottom: 5, background: "#D9D9D9", borderRadius: 8, padding: 4 }}>
                <input value={s.wat || ""} aria-label="Pauze" onChange={e => zetS({ wat: e.target.value })} style={{ ...CS_INP, fontWeight: 700, width: 110, flexShrink: 0 }} />
                <input value={s.tijd || ""} placeholder="Tijd" aria-label="Pauze tijd" onChange={e => zetS({ tijd: e.target.value })} style={CS_INP} />
                <button onClick={weg} aria-label="Regel verwijderen" style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><X size={14} color={C.muted} /></button>
              </div>
            ) : (
              <div key={n} style={{ marginBottom: 6, background: C.bg, borderRadius: 8, padding: 4 }}>
                <div style={{ display: "flex", gap: 5 }}>
                  <input value={s.tijd || ""} placeholder="08:00 – 09:00" aria-label="Tijd" onChange={e => zetS({ tijd: e.target.value })} style={{ ...CS_INP, width: 110, flexShrink: 0 }} />
                  <input value={s.wat || ""} placeholder="Wat (shot, opbouw…)" aria-label="Wat" onChange={e => zetS({ wat: e.target.value })} style={CS_INP} />
                  <button onClick={weg} aria-label="Regel verwijderen" style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><X size={14} color={C.licht} /></button>
                </div>
                <div style={{ display: "flex", gap: 5, marginTop: 4, paddingRight: 22 }}>
                  <input value={s.cast || ""} placeholder="Cast" aria-label="Cast" onChange={e => zetS({ cast: e.target.value })} style={{ ...CS_INP, width: 110, flexShrink: 0 }} />
                  <input value={s.notes || ""} placeholder="Notes" aria-label="Notes" onChange={e => zetS({ notes: e.target.value })} style={CS_INP} />
                </div>
              </div>
            );
          })}
          <button onClick={() => zet({ schema: [...cs.schema, { tijd: "", wat: "", cast: "", notes: "" }] })} style={{ ...S.chip(false), padding: "4px 9px", fontSize: 12 }}>+ Regel</button>
        </CsSectie>

        <CsSectie titel="BELANGRIJKE NOTES">
          {cs.notes.map((n, i) => (
            <div key={i} style={{ display: "flex", gap: 5, marginBottom: 5 }}>
              <input value={n} aria-label={`Note ${i + 1}`} onChange={e => zet({ notes: cs.notes.map((x, j) => (j === i ? e.target.value : x)) })} style={{ ...CS_INP, color: "#C00000", fontWeight: 700 }} />
              <button onClick={() => zet({ notes: cs.notes.filter((_, j) => j !== i) })} aria-label="Note verwijderen" style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><X size={14} color={C.licht} /></button>
            </div>
          ))}
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <button onClick={() => zet({ notes: [...cs.notes, ""] })} style={{ ...S.chip(false), padding: "4px 9px", fontSize: 12 }}>+ Note</button>
            {wijz.notes && (
              <label style={{ fontSize: 12, color: C.muted, display: "flex", alignItems: "center", gap: 4 }}>
                <input type="checkbox" checked={notesOnthouden} onChange={e => { setNotesOnthouden(e.target.checked); setVuil(true); }} /> Als standaard gebruiken
              </label>
            )}
            {wijz.notes && <button onClick={() => { const { notes, ...rest } = wijz; setWijz(rest); setVuil(true); }} style={{ background: "none", border: "none", color: C.muted, fontSize: 12, cursor: "pointer", fontFamily: "inherit", textDecoration: "underline" }}>standaard terugzetten</button>}
          </div>
        </CsSectie>

        <CsSectie titel="CREW & KLANT">
          {cs.crew.filter(c => c.bezettingId).map(c => (
            <div key={c.bezettingId} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13, padding: "5px 6px", borderRadius: 8, marginBottom: 3, background: c.geel ? "#FFF8C4" : C.bg }}>
              <span style={{ width: 110, color: C.muted, flexShrink: 0 }}>{c.functie}</span>
              <span style={{ flex: 1, fontWeight: 700 }}>{c.naam}</span>
              <span style={{ color: c.telefoon ? C.tekst : C.licht }}>{c.telefoon || "geen tel."}</span>
              <button onClick={() => zet({ afwezig: [...(wijz.afwezig || []), c.bezettingId] })} aria-label={`${c.naam} niet op deze dag`} title="Niet op deze draaidag"
                style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><X size={14} color={C.licht} /></button>
            </div>
          ))}
          {cs.crew.filter(c => !c.bezettingId && c.naam === (ins.mijnNaam || instellingen.mijnNaam) && !(wijz.crewExtra || []).includes(c)).map(c => (
            <div key="ik" style={{ display: "flex", gap: 6, fontSize: 13, padding: "5px 6px", borderRadius: 8, marginBottom: 3, background: C.bg }}>
              <span style={{ width: 110, color: C.muted, flexShrink: 0 }}>{c.functie}</span><span style={{ flex: 1, fontWeight: 700 }}>{c.naam}</span><span>{c.telefoon}</span>
            </div>
          ))}
          {(wijz.afwezig || []).length > 0 && (
            <button onClick={() => zet({ afwezig: [] })} style={{ background: "none", border: "none", color: C.muted, fontSize: 12, cursor: "pointer", padding: "2px 0 6px", fontFamily: "inherit", textDecoration: "underline" }}>
              {(wijz.afwezig || []).length} {(wijz.afwezig || []).length === 1 ? "naam" : "namen"} niet op deze dag — terugzetten
            </button>
          )}
          <CsRijen rijen={wijz.crewExtra || []} zet={(crewExtra) => zet({ crewExtra })} nieuw={() => ({ functie: "", naam: "", telefoon: "" })} toevoegTekst="+ Crew"
            velden={[{ key: "functie", placeholder: "Functie", breedte: 100 }, { key: "naam", placeholder: "Naam" }, { key: "telefoon", placeholder: "Telefoon", breedte: 110 }]} />
          <p style={{ ...S.label, margin: "10px 0 4px" }}>Bureau & klant op set</p>
          <CsRijen rijen={cs.klantOpSet} zet={(klantOpSet) => zet({ klantOpSet })} nieuw={() => ({ organisatie: klant?.naam || "", naam: "", telefoon: "" })} toevoegTekst="+ Persoon"
            velden={[{ key: "organisatie", placeholder: "Organisatie", breedte: 100 }, { key: "naam", placeholder: "Naam" }, { key: "telefoon", placeholder: "Telefoon", breedte: 110 }]} />
        </CsSectie>

        <CsSectie titel="CAMERA / DATA">
          <input value={cs.camera} placeholder="Camera / formaten" aria-label="Camera" onChange={e => zet({ camera: e.target.value })} style={{ ...CS_INP, marginBottom: 5 }} />
          <input value={cs.data} placeholder="Data, bv. SSD-schijven beschikbaar via productie" aria-label="Data" onChange={e => zet({ data: e.target.value })} style={CS_INP} />
        </CsSectie>
        <p style={S.hint}>Geel = nog niet bevestigd; dat blijft geel gemarkeerd in de Excel. Bureau, factuurgegevens, klant op set en logo's worden per klant onthouden.</p>

        <div style={{ position: "sticky", bottom: 0, margin: "14px -18px 0", padding: "10px 18px max(22px, env(safe-area-inset-bottom))", background: C.kaart, borderTop: `1px solid ${C.rand}`, display: "flex", gap: 8 }}>
          <button style={{ ...S.knop(C.bg, C.tekst), flex: 1, border: `1px solid ${C.rand2}` }} onClick={() => { opslaan(); meld("💾 Callsheet bewaard"); }} disabled={!vuil}>{vuil ? "Bewaren" : "Bewaard ✓"}</button>
          {kanDelen && <button style={{ ...S.knop(C.bg, C.groen), flex: 1, border: `1px solid ${C.rand2}` }} disabled={bezig} onClick={() => maakExcel(true)}>📤 Delen</button>}
          <button style={{ ...S.knop(), flex: 1.3 }} disabled={bezig} onClick={() => maakExcel(false)}>{bezig ? "Bezig…" : "⬇︎ Excel"}</button>
        </div>
      </div>
    </div>
  );
}
