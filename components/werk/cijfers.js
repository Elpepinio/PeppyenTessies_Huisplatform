import { cijferJaren, projectCijfers } from "../../lib/offerte-pdf-logica";
import { margeStatus, onderdeelVan } from "../../lib/projecten-logica";
import { vandaagStr } from "../../lib/taken-logica";
import { C, MAAND_KORT, MARGE_KLEUR, MargeContext, S, SheetKop, euro } from "./gedeeld";
import { useContext, useState } from "react";

export function CijferTegel({ label, waarde, sub, kleur }) {
  return (
    <div style={{ background: C.bg, borderRadius: 12, padding: "10px 12px", minWidth: 0 }}>
      <div style={{ fontSize: 11, color: C.muted, fontWeight: 700, letterSpacing: "0.03em" }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2, color: C.tekst }}>{waarde}</div>
      {sub && <div style={{ fontSize: 11, color: kleur || C.muted, marginTop: 1, fontWeight: kleur ? 700 : 400 }}>{sub}</div>}
    </div>
  );
}

export function CijfersSheet({ lijsten, klanten, sluit }) {
  const md = useContext(MargeContext);
  const huidig = Number(vandaagStr().slice(0, 4));
  const jaren = cijferJaren(lijsten, huidig);
  const [jaar, setJaar] = useState(huidig);
  const [actief, setActief] = useState(null);
  const c = projectCijfers(lijsten, { jaar, klanten, eigenGeleerd: md.eigenGeleerd || {} });
  const max = Math.max(1, ...c.maanden.map(m => m.omzet));
  const st = margeStatus(c.winstPct, md);
  const ks = (n) => (n >= 1000 ? `€ ${Math.round(n / 1000).toLocaleString("nl-NL")}k` : euro(n));
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()} role="dialog" aria-label="Cijfers">
        <SheetKop titel="📊 Cijfers" sluit={sluit} />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
          {jaren.map(j => <button key={j} onClick={() => { setJaar(j); setActief(null); }} style={{ ...S.chip(j === jaar), padding: "5px 12px" }}>{j}</button>)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <CijferTegel label="OMZET (AKKOORD)" waarde={euro(c.omzet)} sub={`${c.akkoord} ${c.akkoord === 1 ? "project" : "projecten"}${c.gemiddeldeOfferte ? ` · gem. ${ks(c.gemiddeldeOfferte)}` : ""}`} />
          <CijferTegel label="SCORINGSKANS" waarde={c.scoringPct == null ? "—" : `${c.scoringPct}%`} sub={c.scoringPct == null ? "nog niets beslist" : `${c.akkoord} akkoord · ${c.afgewezen} afgewezen${c.scoringBedragPct != null ? ` · ${c.scoringBedragPct}% van het bedrag` : ""}`} />
          <CijferTegel label="WINST" waarde={c.winstPct == null ? "—" : euro(c.winst)} sub={c.winstPct == null ? "lees offertes in voor winstcijfers" : `${String(c.winstPct).replace(".", ",")}% · ${c.winstProjecten} ${c.winstProjecten === 1 ? "project" : "projecten"}${st === "te-laag" ? " · onder je minimum" : ""}`} kleur={c.winstPct != null && st ? MARGE_KLEUR[st] : null} />
          <CijferTegel label="OPEN OFFERTES" waarde={euro(c.openWaarde)} sub={`${c.openAantal} uitstaand`} />
        </div>

        <p style={{ ...S.label, marginTop: 16 }}>Omzet per maand (moment van akkoord)</p>
        <div style={{ position: "relative", height: 150, display: "flex", alignItems: "flex-end", gap: 3, borderBottom: `1px solid ${C.rand2}`, paddingTop: 18 }} role="img" aria-label={`Omzet per maand in ${jaar}`}>
          {c.maanden.map(m => {
            const h = m.omzet ? Math.max(4, Math.round((m.omzet / max) * 120)) : 0;
            const aan = actief === m.maand;
            return (
              <button key={m.maand} onClick={() => setActief(aan ? null : m.maand)} aria-label={`${MAAND_KORT[m.maand]}: ${euro(m.omzet)}, ${m.akkoord} akkoord, ${m.verstuurd} offertes verstuurd`}
                style={{ flex: 1, height: "100%", display: "flex", alignItems: "flex-end", justifyContent: "center", background: "none", border: "none", padding: 0, cursor: "pointer", position: "relative" }}>
                {aan && (
                  <span style={{ position: "absolute", bottom: h + 4, left: "50%", transform: `translateX(${m.maand < 2 ? "-20%" : m.maand > 9 ? "-80%" : "-50%"})`, background: C.tekst, color: "#fff", fontSize: 11, borderRadius: 6, padding: "3px 6px", whiteSpace: "nowrap", zIndex: 1 }}>
                    {euro(m.omzet)} · {m.akkoord}× akkoord · {m.verstuurd} verstuurd
                  </span>
                )}
                <span style={{ width: "100%", maxWidth: 22, height: h, background: aan || actief == null ? C.groen : "#9DB5A9", borderRadius: "4px 4px 0 0" }} />
              </button>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 3 }}>
          {c.maanden.map(m => <span key={m.maand} style={{ flex: 1, textAlign: "center", fontSize: 10, color: C.muted, marginTop: 3 }}>{MAAND_KORT[m.maand]}</span>)}
        </div>
        <p style={S.hint}>Tik op een maand voor de details.</p>

        {c.klanten.length > 0 && <>
          <p style={{ ...S.label, marginTop: 14 }}>Klanten</p>
          <div style={{ background: C.bg, borderRadius: 12, padding: "4px 12px" }}>
            {c.klanten.map(k => (
              <div key={k.klantId} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 0", borderBottom: `1px solid ${C.rand}`, fontSize: 13 }}>
                <span style={{ flex: 1, fontWeight: 700 }}>{k.naam}</span>
                <span style={{ color: C.muted, fontSize: 12 }}>{k.akkoord}✓{k.afgewezen ? ` · ${k.afgewezen}✕` : ""}</span>
                <span style={{ width: 90, textAlign: "right" }}>{euro(k.omzet)}</span>
              </div>
            ))}
          </div>
        </>}

        {c.redenen.length > 0 && <>
          <p style={{ ...S.label, marginTop: 14 }}>Waarom offertes niet doorgingen</p>
          {c.redenen.map(r => <div key={r.reden} style={{ display: "flex", fontSize: 13, padding: "3px 0" }}><span style={{ flex: 1 }}>{r.reden}</span><strong>{r.aantal}×</strong></div>)}
        </>}

        {(md.inzichten || []).length > 0 && <>
          <p style={{ ...S.label, marginTop: 14 }}>Wat structureel afwijkt (nacalculaties)</p>
          {md.inzichten.slice(0, 8).map(x => (
            <div key={x.categorie} style={{ display: "flex", fontSize: 13, padding: "3px 0" }}>
              <span style={{ flex: 1 }}>{onderdeelVan(x.categorie)?.label || x.naam} <span style={{ color: C.muted }}>({x.aantal} projecten)</span></span>
              <strong>{x.gemiddeldPct > 0 ? "+" : ""}{String(x.gemiddeldPct).replace(".", ",")}%</strong>
            </div>
          ))}
        </>}
      </div>
    </div>
  );
}
