import { FASES, SOORTEN, STANDAARD_SJABLONEN, berekenLeerVoorstellen, normaliseerStap, offsetTekst, sorteerStappen, timingHint } from "../../lib/projecten-logica";
import { NacalculatieBlok } from "./begroting";
import { C, S, SheetKop, uid } from "./gedeeld";
import { ChevronLeft, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

export function SjablonenSheet({ sjablonen, sluit, bewaar, startProject, meld }) {
  const [bewerkId, setBewerkId] = useState(null);
  const bewerk = sjablonen.find(t => t.id === bewerkId);
  if (bewerk) {
    return <SjabloonEditor sjabloon={bewerk} terug={() => setBewerkId(null)} sluit={sluit}
      bewaar={(nieuw) => { bewaar(sjablonen.map(t => (t.id === nieuw.id ? nieuw : t))); setBewerkId(null); meld("📐 Sjabloon bewaard"); }} />;
  }
  const ontbrekend = STANDAARD_SJABLONEN.filter(st => !sjablonen.some(t => t.id === st.id));
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()}>
        <SheetKop titel="Projectsjablonen" sluit={sluit} />
        <p style={{ ...S.hint, marginTop: 0 }}>
          Vaste stappen voor terugkerende projecten, van pre-productie tot oplevering. Na elk project kun je de app laten leren:
          wat je toevoegde, weghaalde of op een ander moment deed, wordt (als jij dat wilt) in het sjabloon overgenomen.
        </p>
        {sjablonen.map(t => {
          const tellen = FASES.map(f => t.stappen.filter(s => s.fase === f.id).length);
          return (
            <div key={t.id} style={{ border: `1px solid ${C.rand}`, borderRadius: 14, padding: 12, marginTop: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 22 }}>{t.icoon}</span>
                <strong style={{ flex: 1, fontSize: 15 }}>{t.naam}</strong>
              </div>
              <p style={{ ...S.hint, marginTop: 4 }}>
                {FASES.map((f, i) => `${f.icon} ${tellen[i]}`).join("  ")} · {t.gebruikt || 0}× gebruikt{t.geleerdVan ? ` · 🧠 geleerd van ${t.geleerdVan}` : ""}
              </p>
              <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                <button style={{ ...S.knop(), padding: "7px 12px" }} onClick={() => startProject(t.id)}>🎬 Nieuw project</button>
                <button style={{ ...S.chip(false) }} onClick={() => setBewerkId(t.id)}>Bewerken</button>
                <button style={{ ...S.chip(false) }} onClick={() => { const kopie = { ...t, id: uid(), naam: `${t.naam} (kopie)`, gebruikt: 0, geleerd: {}, geleerdVan: 0, stappen: t.stappen.map(s => ({ ...s, id: uid() })) }; bewaar([...sjablonen, kopie]); setBewerkId(kopie.id); }}>Dupliceren</button>
                <button style={{ ...S.chip(false), color: C.rood }} onClick={() => { if (window.confirm(`Sjabloon "${t.naam}" verwijderen? Lopende projecten blijven bestaan.`)) bewaar(sjablonen.filter(x => x.id !== t.id)); }}>Verwijderen</button>
              </div>
            </div>
          );
        })}
        <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
          <button style={S.knop(C.bg, C.groen)} onClick={() => {
            const nieuw = { id: uid(), naam: "Nieuw sjabloon", icoon: "📐", omschrijving: "", standaardDoorlooptijd: 14, stappen: [{ id: uid(), fase: "pre", soort: "taak", tekst: "Eerste stap", anker: "draai", offset: -7 }] };
            bewaar([...sjablonen, nieuw]); setBewerkId(nieuw.id);
          }}>+ Nieuw sjabloon</button>
          {ontbrekend.length > 0 && <button style={S.knop(C.bg, C.muted)} onClick={() => bewaar([...sjablonen, ...ontbrekend])}>Standaardsjablonen terugzetten</button>}
        </div>
      </div>
    </div>
  );
}

export function SjabloonEditor({ sjabloon, terug, sluit, bewaar }) {
  const [t, setT] = useState(() => ({ ...sjabloon, stappen: sjabloon.stappen.map(s => ({ ...s })) }));
  const zetStap = (id, velden) => setT(x => ({ ...x, stappen: x.stappen.map(s => (s.id === id ? { ...s, ...velden } : s)) }));
  const verplaats = (id, richting) => setT(x => {
    const st = [...x.stappen];
    const i = st.findIndex(s => s.id === id);
    const j = i + richting;
    if (j < 0 || j >= st.length || st[j].fase !== st[i].fase) return x;
    [st[i], st[j]] = [st[j], st[i]];
    return { ...x, stappen: st };
  });
  function opslaan() {
    const stappen = t.stappen.map(s => normaliseerStap(s, uid));
    bewaar({ ...t, naam: t.naam.trim() || "Sjabloon", stappen: sorteerStappen(stappen, +t.standaardDoorlooptijd || 14), standaardDoorlooptijd: Math.max(0, Math.round(+t.standaardDoorlooptijd || 14)), bijgewerktOp: Date.now() });
  }
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
          <button onClick={terug} aria-label="Terug naar sjablonen" style={{ background: "none", border: "none", cursor: "pointer", padding: 4, display: "flex" }}><ChevronLeft size={20} color={C.groen} /></button>
          <h2 style={{ margin: 0, flex: 1, fontSize: 18, color: C.groen }}>Sjabloon bewerken</h2>
          <button style={{ ...S.knop(), padding: "8px 14px" }} onClick={opslaan}>Bewaar</button>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input style={{ ...S.inp, width: 64, textAlign: "center", fontSize: 20, padding: 8 }} value={t.icoon} onChange={e => setT({ ...t, icoon: e.target.value.slice(0, 4) })} aria-label="Icoon" />
          <input style={S.inp} value={t.naam} onChange={e => setT({ ...t, naam: e.target.value })} aria-label="Naam sjabloon" />
        </div>
        <input style={{ ...S.inp, marginTop: 8, fontSize: 14 }} placeholder="Korte omschrijving (optioneel)" value={t.omschrijving || ""} onChange={e => setT({ ...t, omschrijving: e.target.value })} />
        <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 14 }}>
          Oplevering standaard
          <input type="number" min={0} max={365} style={{ ...S.inp, width: 74, padding: "6px 8px" }} value={t.standaardDoorlooptijd ?? 14} onChange={e => setT({ ...t, standaardDoorlooptijd: e.target.value })} />
          dagen na de draaidag
        </label>

        {FASES.map(f => (
          <div key={f.id}>
            <p style={{ ...S.sectieKop, marginTop: 18 }}>{f.icon} {f.label}</p>
            {t.stappen.filter(s => s.fase === f.id).map(s => {
              const hint = timingHint(sjabloon, s.id);
              return (
                <div key={s.id} style={{ border: `1px solid ${C.rand}`, borderRadius: 12, padding: 8, marginBottom: 6 }}>
                  <div style={{ display: "flex", gap: 6 }}>
                    <select value={s.soort} onChange={e => zetStap(s.id, { soort: e.target.value })} aria-label="Soort" style={{ ...S.inp, width: 52, padding: "6px 2px", fontSize: 16 }}>
                      {Object.entries(SOORTEN).map(([id, v]) => <option key={id} value={id}>{v.icon} {v.label}</option>)}
                    </select>
                    <input value={s.tekst} onChange={e => zetStap(s.id, { tekst: e.target.value })} aria-label="Stap" style={{ ...S.inp, padding: "6px 10px", fontSize: 14 }} />
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 6, flexWrap: "wrap", fontSize: 13 }}>
                    <input type="number" value={Math.abs(+s.offset || 0)} min={0} max={365} onChange={e => zetStap(s.id, { offset: (+s.offset < 0 || (+s.offset === 0 && s.__voor) ? -1 : 1) * Math.abs(+e.target.value || 0) })} aria-label="Aantal dagen" style={{ ...S.inp, width: 62, padding: "5px 6px", fontSize: 13 }} />
                    <span>dagen</span>
                    <select value={+s.offset < 0 ? "voor" : "na"} onChange={e => zetStap(s.id, { offset: (e.target.value === "voor" ? -1 : 1) * Math.abs(+s.offset || 0) })} aria-label="Voor of na" style={{ ...S.inp, width: "auto", padding: "5px 6px", fontSize: 13 }}>
                      <option value="voor">vóór</option><option value="na">na / op</option>
                    </select>
                    <select value={s.anker} onChange={e => zetStap(s.id, { anker: e.target.value })} aria-label="Ten opzichte van" style={{ ...S.inp, width: "auto", padding: "5px 6px", fontSize: 13 }}>
                      <option value="draai">draaidag</option><option value="oplever">oplevering</option>
                    </select>
                    <span style={{ flex: 1 }} />
                    <button onClick={() => verplaats(s.id, -1)} aria-label="Omhoog" style={{ ...S.chip(false), padding: "3px 8px" }}>↑</button>
                    <button onClick={() => verplaats(s.id, 1)} aria-label="Omlaag" style={{ ...S.chip(false), padding: "3px 8px" }}>↓</button>
                    <button onClick={() => setT(x => ({ ...x, stappen: x.stappen.filter(y => y.id !== s.id) }))} aria-label="Stap verwijderen" style={{ ...S.chip(false), padding: "3px 8px", color: C.rood }}><Trash2 size={13} /></button>
                  </div>
                  {hint && hint.mediaan !== +s.offset && (
                    <p style={{ ...S.hint, marginTop: 4 }}>
                      🧠 {hint.aantal === 1 ? "Vorige keer deed je dit" : `De afgelopen ${hint.aantal} keer deed je dit meestal`} {offsetTekst({ offset: hint.mediaan, anker: s.anker })}.{" "}
                      <button onClick={() => zetStap(s.id, { offset: hint.mediaan })} style={{ background: "none", border: "none", color: C.groen, fontWeight: 700, cursor: "pointer", padding: 0, fontSize: 12, fontFamily: "inherit" }}>Neem over</button>
                    </p>
                  )}
                </div>
              );
            })}
            <button onClick={() => setT(x => ({ ...x, stappen: [...x.stappen, { id: uid(), fase: f.id, soort: "taak", tekst: "", anker: f.id === "post" ? "oplever" : "draai", offset: f.id === "pre" ? -7 : f.id === "post" ? -3 : 0 }] }))}
              style={{ ...S.chip(false), marginTop: 2 }}>+ Stap in {f.label.toLowerCase()}</button>
          </div>
        ))}
        <button style={{ ...S.knop(), width: "100%", marginTop: 18 }} onClick={opslaan}>Sjabloon bewaren</button>
      </div>
    </div>
  );
}

export function LeerSheet({ lijst, sjabloon, sluit, toepassen, nacalculatie = null }) {
  const voorstellen = useMemo(() => (lijst && sjabloon ? berekenLeerVoorstellen(sjabloon, lijst) : []), [lijst, sjabloon]);
  const [gekozen, setGekozen] = useState(() => new Set(voorstellen.map(v => v.id)));
  const [afronden, setAfronden] = useState(!lijst?.project?.afgerond);
  if (!lijst) return null;
  const al = !!lijst.project.geleerdOp;
  const open = (lijst.items || []).filter(i => !i.checked).length;
  const beschrijf = (v) => {
    if (v.type === "toevoegen") return <>➕ <strong>{v.stap.tekst}</strong> toevoegen aan {FASES.find(f => f.id === v.stap.fase)?.label.toLowerCase()} <span style={{ color: C.muted }}>({SOORTEN[v.stap.soort]?.icon} {offsetTekst(v.stap)})</span></>;
    if (v.type === "verwijderen") return <>➖ <strong>{v.tekst}</strong> uit het sjabloon halen <span style={{ color: C.muted }}>(je haalde 'm in dit project weg)</span></>;
    if (v.type === "wijzigen") {
      const d = [];
      if (v.velden.tekst) d.push(<span key="t">naam → <strong>{v.velden.tekst}</strong></span>);
      if (v.velden.soort) d.push(<span key="s">soort → {SOORTEN[v.velden.soort].icon} {SOORTEN[v.velden.soort].label}</span>);
      if (v.velden.fase) d.push(<span key="f">fase → {FASES.find(f => f.id === v.velden.fase)?.label}</span>);
      return <>✏️ <strong>{v.oud.tekst}</strong>: {d.reduce((acc, x, i) => (i ? [...acc, ", ", x] : [x]), [])}</>;
    }
    return <>⏱ <strong>{v.tekst}</strong>: {offsetTekst({ offset: v.van, anker: v.anker })} → <strong>{offsetTekst({ offset: v.naar, anker: v.anker })}</strong> <span style={{ color: C.muted }}>(zo deed je het {v.aantalProjecten === 1 ? "dit project" : `in ${v.aantalProjecten} projecten`})</span></>;
  };
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()}>
        <SheetKop titel={`Leren van "${lijst.name}"`} sluit={sluit} />
        {!sjabloon ? (
          <p style={{ fontSize: 14 }}>Het sjabloon van dit project bestaat niet meer, dus er valt niets bij te werken. Je kunt het project wel afronden.</p>
        ) : (
          <>
            <p style={{ ...S.hint, marginTop: 0 }}>
              Zo deed je dit project anders dan het sjabloon <strong>{sjabloon.naam}</strong>. Vink aan wat je volgende keer standaard wilt.
              {!al && " Wanneer je de stappen afrondde, wordt hoe dan ook onthouden: daarmee worden de deadlines steeds beter."}
            </p>
            {al && <p style={{ ...S.hint, color: C.oranje }}>Je hebt dit project al eens gebruikt om te leren; de timing telt daarom niet nog een keer mee.</p>}
            {voorstellen.length === 0 ? (
              <p style={{ fontSize: 14, background: C.bg, borderRadius: 12, padding: 12 }}>✅ Je volgde het sjabloon precies — er zijn geen aanpassingen voor te stellen.</p>
            ) : (
              <div style={{ marginTop: 8 }}>
                {voorstellen.map(v => (
                  <label key={v.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "9px 0", borderBottom: `1px solid ${C.rand}`, fontSize: 14, lineHeight: 1.4 }}>
                    <input type="checkbox" style={{ marginTop: 3 }} checked={gekozen.has(v.id)} onChange={e => { const n = new Set(gekozen); e.target.checked ? n.add(v.id) : n.delete(v.id); setGekozen(n); }} />
                    <span>{beschrijf(v)}</span>
                  </label>
                ))}
              </div>
            )}
          </>
        )}
        {nacalculatie && <NacalculatieBlok n={nacalculatie} />}
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 14, fontSize: 14 }}>
          <input type="checkbox" checked={afronden} onChange={e => setAfronden(e.target.checked)} />
          Project afronden (naar "Afgeronde projecten"){open ? ` — er staan nog ${open} open taken` : ""}
        </label>
        <button style={{ ...S.knop(), width: "100%", marginTop: 14 }} onClick={() => toepassen(voorstellen, [...gekozen].filter(id => voorstellen.some(v => v.id === id)), afronden)}>
          {sjabloon && gekozen.size ? `🧠 ${gekozen.size} ${gekozen.size === 1 ? "aanpassing" : "aanpassingen"} overnemen` : afronden ? "Afronden" : "Klaar"}
        </button>
      </div>
    </div>
  );
}
