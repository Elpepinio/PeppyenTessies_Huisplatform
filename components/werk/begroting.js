import { compacteSpecificatie, eigenPostSleutels, inzichtenVoorOfferte, kostenBestandsnaam, kostenUitExcel, leesKostenRijen, leesOfferte, maakKostenWerkboek, postNaamSleutel, regelsUitOffertePdf, specificatieStand, werkelijkUitBezetting } from "../../lib/offerte-pdf-logica";
import { offerteVersies, vergelijkOffertes } from "../../lib/offerte-versies-logica";
import { laadPdfjs } from "../../lib/pdf-worker";
import { kostenPlafond, leesBedragInvoer, margeStatus, onderdeelVan, prijsTekst, projectBegroting } from "../../lib/projecten-logica";
import { C, MARGE_KLEUR, MargeContext, S, SheetKop, datumKort, euro, uid } from "./gedeeld";
import { ChevronDown, X } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";

export function BegrotingBlok({ lijst, zetProject }) {
  const p = lijst.project;
  const b = projectBegroting(lijst);
  const [open, setOpen] = useState(false);
  const [budget, setBudget] = useState(p.budget != null ? String(p.budget).replace(".", ",") : "");
  if (!b.regels.length && !b.posten.length && b.offerte == null && !open) {
    return (
      <button onClick={() => setOpen(true)} style={{ ...S.rij, padding: "10px 0 0", borderBottom: "none" }}>
        <span style={{ fontSize: 13, flex: 1, color: C.muted }}>💶 Begroting — offerte tegenover kosten</span>
        <ChevronDown size={15} color={C.licht} style={{ transform: "rotate(-90deg)" }} />
      </button>
    );
  }
  const md = useContext(MargeContext);
  const status = b.overschreden ? "te-laag" : margeStatus(b.margePct, md);
  const kleur = status ? MARGE_KLEUR[status] : C.groen;
  const posten = p.kostenposten || [];
  const zetPosten = (next) => zetProject({ kostenposten: next });
  return (
    <div>
      <button onClick={() => setOpen(!open)} style={{ ...S.rij, padding: "10px 0 0", borderBottom: "none" }} aria-label="Begroting">
        <span style={{ fontSize: 13, flex: 1 }}>
          💶 <strong>{euro(b.inclOpties)}</strong> kosten{b.offerte != null ? <> van <strong>{euro(b.offerte)}</strong> · <span style={{ color: kleur, fontWeight: 700 }}>{b.overschreden ? `${euro(-b.marge)} over budget` : `marge ${euro(b.marge)} (${b.margePct}%)`}</span></> : ""}
        </span>
        <ChevronDown size={15} color={C.licht} style={{ transform: open ? "none" : "rotate(-90deg)" }} />
      </button>
      {b.overschreden && !open && <p style={{ ...S.hint, color: C.rood, fontWeight: 700 }}>⚠️ De kosten (incl. opties) zijn hoger dan de offerte.</p>}
      {!b.overschreden && status === "te-laag" && !open && <p style={{ ...S.hint, color: C.rood, fontWeight: 700 }}>⚠️ Marge {b.margePct}% — onder je minimum van {md.minimum}%.</p>}
      {open && (
        <div style={{ marginTop: 8, background: C.bg, borderRadius: 12, padding: 10 }}>
          {p.offerte?.bedrag != null ? (
            <p style={{ margin: "0 0 8px", fontSize: 13 }}>Offerte: <strong>{euro(p.offerte.bedrag)}</strong></p>
          ) : (
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 8 }}>Budget / offerte €
              <input value={budget} inputMode="decimal" placeholder="bv. 25.000" aria-label="Budget"
                onChange={e => setBudget(e.target.value)} onBlur={() => zetProject({ budget: leesBedragInvoer(budget) })}
                style={{ ...S.inp, padding: "6px 8px", fontSize: 14, width: 120 }} />
            </label>
          )}
          {b.regels.map(r => (
            <div key={r.id} style={{ display: "flex", gap: 8, fontSize: 13, padding: "4px 0", borderBottom: `1px solid ${C.rand}` }}>
              <span style={{ width: 12 }}>{r.status === "bevestigd" ? "✅" : "○"}</span>
              <span style={{ flex: 1, minWidth: 0 }}>{r.naam} <span style={{ color: C.muted }}>· {onderdeelVan(r.onderdeelId)?.label || r.taak}</span></span>
              <span style={{ whiteSpace: "nowrap", textAlign: "right", color: r.bedrag == null ? C.oranje : C.tekst }}>
                {r.bedrag == null ? "geen prijs" : euro(r.kosten.totaal)}
                {r.bedrag != null && r.eenheid !== "totaal" && <span style={{ display: "block", fontSize: 11, color: C.muted }}>{r.kosten.aantal} × {prijsTekst(r.bedrag, r.eenheid)}{r.kosten.buyouts ? ` + buy-out ${euro(r.kosten.buyouts)}` : ""}</span>}
                {r.bedrag != null && r.eenheid === "totaal" && r.kosten.buyouts > 0 && <span style={{ display: "block", fontSize: 11, color: C.muted }}>incl. buy-out {euro(r.kosten.buyouts)}</span>}
              </span>
            </div>
          ))}
          <p style={{ ...S.label, margin: "10px 0 4px" }}>Overige kosten</p>
          {posten.map(k => <KostenpostRegel key={k.id} k={k} wijzig={(v) => zetPosten(posten.map(x => (x.id === k.id ? { ...x, ...v } : x)))} verwijder={() => zetPosten(posten.filter(x => x.id !== k.id))} />)}
          <button onClick={() => zetPosten([...posten, { id: uid(), omschrijving: "", bedrag: null }])} style={{ ...S.chip(false), padding: "5px 10px", fontSize: 12 }}>+ Kostenpost (huur, reis, materiaal…)</button>
          <div style={{ marginTop: 10, fontSize: 13, lineHeight: 1.7 }}>
            <div style={{ display: "flex" }}><span style={{ flex: 1 }}>Bevestigd</span><strong>{euro(b.bevestigd)}</strong></div>
            <div style={{ display: "flex" }}><span style={{ flex: 1 }}>Incl. opties / aangevraagd</span><strong>{euro(b.inclOpties)}</strong></div>
            {b.buyouts > 0 && <div style={{ display: "flex", color: C.muted }}><span style={{ flex: 1 }}>waarvan buy-outs</span>{euro(b.buyouts)}</div>}
            {b.offerte != null && <div style={{ display: "flex", color: kleur, fontWeight: 700 }}><span style={{ flex: 1 }}>{b.overschreden ? "Over budget" : "Marge"}</span>{euro(Math.abs(b.marge))} ({b.margePct}%)</div>}
          </div>
          {b.offerte != null && (
            <div style={{ fontSize: 12, color: C.muted, marginTop: 6, lineHeight: 1.6 }}>
              <div style={{ display: "flex" }}><span style={{ flex: 1 }}>Max. kosten voor {md.minimum}% marge</span><span>{euro(kostenPlafond(b.offerte, md.minimum))}{b.inclOpties <= kostenPlafond(b.offerte, md.minimum) ? ` · nog ${euro(kostenPlafond(b.offerte, md.minimum) - b.inclOpties)} ruimte` : ""}</span></div>
              <div style={{ display: "flex" }}><span style={{ flex: 1 }}>Max. kosten voor {md.doel}% marge</span><span>{euro(kostenPlafond(b.offerte, md.doel))}</span></div>
            </div>
          )}
          <MargeDoelInstelling />
          {b.zonderPrijs > 0 && <p style={{ ...S.hint, color: C.oranje }}>{b.zonderPrijs} {b.zonderPrijs === 1 ? "naam heeft" : "namen hebben"} nog geen prijs — die tellen nog niet mee.</p>}
          <p style={S.hint}>Dagprijzen tellen × {b.draaidagen} {b.draaidagen === 1 ? "draaidag" : "draaidagen"}, tenzij je bij de naam een ander aantal invult.</p>
        </div>
      )}
    </div>
  );
}

export function KostenpostRegel({ k, wijzig, verwijder }) {
  const [oms, setOms] = useState(k.omschrijving || "");
  const [bedrag, setBedrag] = useState(k.bedrag != null ? String(k.bedrag).replace(".", ",") : "");
  return (
    <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
      <input value={oms} placeholder="Omschrijving" aria-label="Omschrijving kostenpost" onChange={e => setOms(e.target.value)} onBlur={() => oms !== (k.omschrijving || "") && wijzig({ omschrijving: oms.trim() })}
        style={{ ...S.inp, padding: "6px 8px", fontSize: 13 }} />
      <input value={bedrag} inputMode="decimal" placeholder="€" aria-label="Bedrag kostenpost" onChange={e => setBedrag(e.target.value)} onBlur={() => wijzig({ bedrag: leesBedragInvoer(bedrag) })}
        style={{ ...S.inp, padding: "6px 8px", fontSize: 13, width: 100 }} />
      <button onClick={verwijder} aria-label="Kostenpost verwijderen" style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}><X size={15} color={C.licht} /></button>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// OFFERTE-PDF — inlezen (op het toestel zelf, via pdf.js) en omzetten naar
// een kostenoverzicht in Excel: begroot tegenover werkelijk per post.
// ════════════════════════════════════════════════════════════════════
export async function leesOffertePdfBestand(file) {
  const pdfjsLib = await laadPdfjs();
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  const paginas = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const tc = await (await pdf.getPage(n)).getTextContent();
    paginas.push(tc.items.filter(i => i.str !== undefined).map(i => ({ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width })));
  }
  return leesOfferte(regelsUitOffertePdf(paginas));
}

export async function deelOfDownload(buf, naam, { delen = false, meld } = {}) {
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const file = typeof File !== "undefined" ? new File([buf], naam, { type }) : null;
  if (delen && file && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: naam.replace(/\.xlsx$/, "").replace(/_/g, " ") }); } catch (e) { if (e?.name !== "AbortError") throw e; }
    return;
  }
  const url = URL.createObjectURL(new Blob([buf], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = naam; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  meld?.("⬇︎ Excel gedownload");
}

export async function downloadKostenoverzicht(spec, werkelijk, { projectNaam, klantNaam, delen, meld, marge, eigen, details }) {
  try {
    const ExcelJS = (await import("exceljs")).default;
    const wb = maakKostenWerkboek(spec, ExcelJS, { projectNaam, klantNaam, werkelijk: werkelijk || {}, marge: marge ? { minimum: marge.minimum, doel: marge.doel } : undefined, eigen, details: details || {} });
    await deelOfDownload(await wb.xlsx.writeBuffer(), kostenBestandsnaam(spec, projectNaam), { delen, meld });
  } catch (e) { console.error(e); meld?.("⚠️ Excel maken mislukt"); }
}

// Een (in Excel bijgewerkt) kostenoverzicht inlezen → rijen voor kostenUitExcel.
export async function leesKostenExcelBestand(file) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.getWorksheet("Kostenoverzicht") || wb.worksheets[0];
  const rijen = [];
  ws.eachRow({ includeEmpty: true }, (r, n) => { rijen[n - 1] = r.values; });
  return leesKostenRijen(rijen);
}

function KostenExcelInlezen({ spec, huidig, toepassen }) {
  const ref = useRef(null);
  const [voorstel, setVoorstel] = useState(null);
  const [fout, setFout] = useState(null);
  const [bezig, setBezig] = useState(false);
  async function kies(file) {
    if (!file) return;
    setBezig(true); setFout(null); setVoorstel(null);
    try { setVoorstel(kostenUitExcel(spec, await leesKostenExcelBestand(file), huidig)); }
    catch (e) {
      console.error(e);
      setFout(e?.message === "andere offerte" ? "Dit kostenoverzicht hoort bij een andere offerte."
        : e?.message === "geen kostenoverzicht" ? "Geen kostenoverzicht gevonden (download het eerst uit de app)." : "Dit bestand kon niet worden gelezen.");
    } finally { setBezig(false); }
  }
  return (
    <div style={{ marginTop: 6 }}>
      <button type="button" disabled={bezig} onClick={() => ref.current?.click()} style={{ ...S.knop(C.bg, C.groen), border: `1px solid ${C.rand2}`, width: "100%", padding: "8px 10px", fontSize: 13 }}>
        {bezig ? "Excel lezen…" : "📥 Bijgewerkt Excel inlezen"}
      </button>
      <input ref={ref} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" aria-label="Kostenoverzicht Excel" style={{ display: "none" }} onChange={e => { kies(e.target.files?.[0]); e.target.value = ""; }} />
      {fout && <p style={{ ...S.hint, color: C.rood }}>{fout}</p>}
      {voorstel && (
        <div style={{ marginTop: 8, background: "#FFF8DC", borderRadius: 12, padding: 10, fontSize: 13, lineHeight: 1.5 }}>
          {voorstel.wijzigingen.length === 0
            ? <p style={{ margin: 0 }}>✓ Niets nieuws: de app en het bestand zijn gelijk.</p>
            : <>
              <strong>{voorstel.wijzigingen.length} {voorstel.wijzigingen.length === 1 ? "post" : "posten"} gewijzigd in Excel:</strong>
              {voorstel.wijzigingen.slice(0, 8).map(w => <div key={w.sleutel} style={{ fontSize: 12 }}>• {w.naam}: {w.wat.join(", ")}</div>)}
              {voorstel.wijzigingen.length > 8 && <div style={{ fontSize: 12, color: C.muted }}>… en nog {voorstel.wijzigingen.length - 8}</div>}
            </>}
          <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
            <button style={{ ...S.knop(C.bg, C.tekst), padding: "7px 12px", fontSize: 13 }} onClick={() => setVoorstel(null)}>{voorstel.wijzigingen.length ? "Annuleer" : "Sluiten"}</button>
            {voorstel.wijzigingen.length > 0 && <button style={{ ...S.knop(), flex: 1, padding: "7px 12px", fontSize: 13 }} onClick={() => { toepassen(voorstel); setVoorstel(null); }}>Overnemen in de app</button>}
          </div>
        </div>
      )}
    </div>
  );
}

export function OffertePdfKnop({ onGelezen, label = "📄 Offerte-PDF inlezen", stijl = {} }) {
  const ref = useRef(null);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState(null);
  async function kies(file) {
    if (!file) return;
    setBezig(true); setFout(null);
    try {
      const o = await leesOffertePdfBestand(file);
      if (!o.aantalPosten) throw new Error("geen posten");
      onGelezen(o, file.name);
    } catch (e) {
      console.error(e);
      setFout(e?.message === "geen posten" ? "Geen kostenposten gevonden in deze PDF (staat er een specificatie in met aantal, prijs en totaal?)." : "Deze PDF kon niet worden gelezen.");
    } finally { setBezig(false); }
  }
  return (
    <div>
      <button type="button" disabled={bezig} onClick={() => ref.current?.click()} style={{ ...S.knop(C.bg, C.groen), border: `1px solid ${C.rand2}`, width: "100%", ...stijl }}>
        {bezig ? "PDF lezen…" : label}
      </button>
      <input ref={ref} type="file" accept="application/pdf,.pdf" aria-label="Offerte-PDF" style={{ display: "none" }} onChange={e => { kies(e.target.files?.[0]); e.target.value = ""; }} />
      {fout && <p style={{ ...S.hint, color: C.rood }}>{fout}</p>}
    </div>
  );
}

export function SpecificatieSamenvatting({ spec }) {
  return (
    <p style={{ ...S.hint, color: spec.klopt ? C.groen : C.oranje }}>
      ✓ {spec.nummer ? `Offerte ${spec.nummer} · ` : ""}{spec.kopjes.reduce((n, k) => n + k.posten.length, 0)} posten in {spec.kopjes.length} kopjes · {euro(spec.totaal)}
      {spec.klopt ? " — komt overeen met de PDF" : ` — let op: de posten tellen op tot ${euro(spec.somKopjes)}`}
    </p>
  );
}

// In de offerte- en projectkop: specificatie bekijken, werkelijke kosten
// per post invullen en het kostenoverzicht als Excel downloaden/delen.
export function SpecificatieBlok({ lijst, klantNaam, zetProject, meld, vulPlekken }) {
  const p = lijst.project;
  const o = p.offerte || {};
  const spec = o.specificatie;
  const [open, setOpen] = useState(false);
  const [kopOpen, setKopOpen] = useState(null);
  const md = useContext(MargeContext);
  const kanDelen = typeof navigator !== "undefined" && !!navigator.canShare;
  const zetSpec = (nieuw) => {
    zetProject({ offerte: { ...(lijst.project.offerte || {}), specificatie: compacteSpecificatie(nieuw), werkelijk: {}, details: {}, ...(o.bedrag == null ? { bedrag: nieuw.totaal } : {}) } });
    meld?.(`📄 ${nieuw.aantalPosten} posten ingelezen — ${euro(nieuw.totaal)}`);
  };
  if (!spec) return <div style={{ marginTop: 10 }}><OffertePdfKnop onGelezen={zetSpec} /></div>;
  // Werkelijk = wat je per post invult, anders wat uit de namen + prijsafspraken volgt.
  const auto = werkelijkUitBezetting(lijst, spec);
  const werkelijkAlles = { ...auto, ...(o.werkelijk || {}) };
  // Eigen werk: keuze in dit project, anders wat je eerder koos voor die postnaam, anders een gok.
  const eigen = eigenPostSleutels(spec, o.eigen || {}, md.eigenGeleerd || {});
  const st = specificatieStand(spec, werkelijkAlles, eigen);
  const zetEigen = (pp, waarde) => {
    zetProject({ offerte: { ...(lijst.project.offerte || {}), eigen: { ...(lijst.project.offerte?.eigen || {}), [pp.sleutel]: waarde } } });
    md.zetEigenGeleerd?.(postNaamSleutel(pp.naam), waarde);
  };
  const heeftPlekken = (lijst.items || []).some(i => (i.bezetting || []).some(b => b.offerte));
  const zetWerkelijk = (sleutel, bedrag) => {
    const w = { ...(lijst.project.offerte?.werkelijk || {}) };
    if (bedrag == null) delete w[sleutel]; else w[sleutel] = bedrag;
    zetProject({ offerte: { ...(lijst.project.offerte || {}), werkelijk: w } });
  };
  const details = o.details || {};
  const zetDetail = (sleutel, patch) => {
    const huidigD = lijst.project.offerte?.details || {};
    const d = { ...(huidigD[sleutel] || {}), ...patch };
    const nieuw = { ...huidigD };
    if (d.leverancier || d.betaald || d.opmerking) nieuw[sleutel] = d; else delete nieuw[sleutel];
    zetProject({ offerte: { ...(lijst.project.offerte || {}), details: nieuw } });
  };
  const neemExcelOver = (v) => {
    const huidigO = lijst.project.offerte || {};
    zetProject({ offerte: { ...huidigO, werkelijk: v.werkelijk, details: v.details, eigen: { ...(huidigO.eigen || {}), ...v.eigen } } });
    meld?.(`📥 ${v.wijzigingen.length} ${v.wijzigingen.length === 1 ? "post" : "posten"} bijgewerkt uit Excel`);
  };
  const exportOpties = { projectNaam: lijst.name, klantNaam, meld, marge: md, eigen, details };
  const status = margeStatus(st.margeIngevuldPct, md);
  const kleur = status ? MARGE_KLEUR[status] : C.groen;
  return (
    <div style={{ marginTop: 10 }}>
      <button onClick={() => setOpen(!open)} style={{ ...S.rij, padding: "4px 0", borderBottom: "none" }} aria-label="Offerte-specificatie">
        <span style={{ fontSize: 13, flex: 1 }}>
          📄 <strong>Offerte{spec.nummer ? ` ${spec.nummer}` : ""}</strong> · {euro(st.begroot)} · winst min. <strong>{euro(st.winst)}</strong> ({String(st.winstPct).replace(".", ",")}%)
          {st.margeIngevuldPct != null && <span style={{ color: kleur, fontWeight: 700 }}> · inkoop {String(st.margeIngevuldPct).replace(".", ",")}%</span>}
        </span>
        <ChevronDown size={15} color={C.licht} style={{ transform: open ? "none" : "rotate(-90deg)" }} />
      </button>
      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
        <button style={{ ...S.knop(), flex: 1, padding: "8px 10px", fontSize: 13 }} onClick={() => downloadKostenoverzicht(spec, werkelijkAlles, exportOpties)}>⬇︎ Kostenoverzicht (Excel)</button>
        {kanDelen && <button style={{ ...S.knop(C.bg, C.groen), border: `1px solid ${C.rand2}`, padding: "8px 10px", fontSize: 13 }} onClick={() => downloadKostenoverzicht(spec, werkelijkAlles, { ...exportOpties, delen: true })}>📤 Delen</button>}
      </div>
      {(() => {
        const iz = inzichtenVoorOfferte(spec, md.inzichten || []);
        if (!iz.length || p.afgerond) return null;
        return (
          <div style={{ marginTop: 6, fontSize: 12, background: "#FFF8DC", borderRadius: 10, padding: "6px 10px", lineHeight: 1.5 }}>
            <strong>📊 Uit je nacalculaties:</strong>
            {iz.slice(0, 4).map(x => <div key={x.categorie}>{onderdeelVan(x.categorie)?.label || x.naam}: gemiddeld <strong style={{ color: x.gemiddeldPct > 0 ? C.rood : C.groen }}>{x.gemiddeldPct > 0 ? "+" : ""}{String(x.gemiddeldPct).replace(".", ",")}%</strong> t.o.v. begroot ({x.aantal} projecten)</div>)}
          </div>
        );
      })()}
      {vulPlekken && !heeftPlekken && (
        <button style={{ ...S.knop(C.bg, C.groen), border: `1px solid ${C.rand2}`, width: "100%", marginTop: 6, padding: "8px 10px", fontSize: 13 }} onClick={vulPlekken}>
          👥 Crew, cast en locaties uit de offerte klaarzetten
        </button>
      )}
      {open && (
        <div style={{ marginTop: 8, background: C.bg, borderRadius: 12, padding: 10 }}>
          <div style={{ display: "flex", fontSize: 11, color: C.muted, fontWeight: 700, padding: "0 0 4px" }}>
            <span style={{ flex: 1 }}>KOPJE</span><span style={{ width: 84, textAlign: "right" }}>BEGROOT</span><span style={{ width: 84, textAlign: "right" }}>WERKELIJK</span>
          </div>
          {st.kopjes.map((k, ki) => (
            <div key={ki} style={{ borderTop: `1px solid ${C.rand}` }}>
              <button onClick={() => setKopOpen(kopOpen === ki ? null : ki)} style={{ ...S.rij, padding: "7px 0", borderBottom: "none", gap: 0 }}>
                <span style={{ flex: 1, fontSize: 13, fontWeight: 700, minWidth: 0 }}>{k.naam}{k.ingevuld > 0 && <span style={{ fontWeight: 400, color: C.muted }}> · {k.ingevuld}/{k.posten.length}</span>}
                  {(() => { const b = k.posten.filter(pp => details[pp.sleutel]?.betaald === "ja").length; return b > 0 ? <span style={{ fontWeight: 400, color: C.groen }}> · {b} betaald</span> : null; })()}</span>
                <span style={{ width: 84, textAlign: "right", fontSize: 13 }}>{euro(k.begroot)}</span>
                <span style={{ width: 84, textAlign: "right", fontSize: 13, color: k.verschil == null ? C.licht : k.verschil < 0 ? C.rood : C.groen }}>{k.werkelijk == null ? "—" : euro(k.werkelijk)}</span>
              </button>
              {kopOpen === ki && k.posten.map(pp => (
                <SpecPostRegel key={pp.sleutel} post={pp} handmatig={(o.werkelijk || {})[pp.sleutel] != null} auto={auto[pp.sleutel]} zet={(b) => zetWerkelijk(pp.sleutel, b)} zetEigen={(v) => zetEigen(pp, v)}
                  detail={details[pp.sleutel] || {}} zetDetail={(patch) => zetDetail(pp.sleutel, patch)} />
              ))}
            </div>
          ))}
          <div style={{ marginTop: 8, fontSize: 13, lineHeight: 1.7, borderTop: `1px solid ${C.rand2}`, paddingTop: 6 }}>
            <div style={{ display: "flex" }}><span style={{ flex: 1 }}>Eigen werk (blijft bij jou)</span><strong>{euro(st.eigenTotaal)}</strong></div>
            <div style={{ display: "flex" }}><span style={{ flex: 1 }}>Werkelijk ingevuld ({st.ingevuld}/{st.posten})</span><strong>{euro(st.werkelijk)}</strong></div>
            {st.margeIngevuldPct != null && <div style={{ display: "flex" }}><span style={{ flex: 1 }}>Marge op inkoop (doel ≥ {md.doel}%, min. {md.minimum}%)</span><strong style={{ color: kleur }}>{String(st.margeIngevuldPct).replace(".", ",")}%</strong></div>}
            <div style={{ display: "flex" }}><span style={{ flex: 1 }}>Verwachte kosten</span><strong>{euro(st.prognose)}</strong></div>
            <div style={{ display: "flex", fontWeight: 700 }}><span style={{ flex: 1 }}>Verwachte winst (minimaal)</span><span>{euro(st.winst)} · {String(st.winstPct).replace(".", ",")}%</span></div>
          </div>
          <KostenExcelInlezen spec={spec} huidig={{ werkelijk: o.werkelijk || {}, auto, eigen, details }} toepassen={neemExcelOver} />
          <p style={S.hint}>De app is leidend: hier staat altijd de actuele stand, de Excel is een momentopname om te delen. Toch in Excel gewerkt? Lees het bestand hierboven weer in. Tik op een kopje om per post de werkelijke kosten in te vullen, en op een post voor leverancier, betaald en opmerking. 🔗 = automatisch uit de namen en prijsafspraken. <strong>Eigen</strong> = werk dat je zelf doet: dat kost niets extra en telt als winst (tik om te wisselen; de app onthoudt het per postnaam). Nog niet ingevulde inkoop telt voorzichtig als "kost wat begroot is".</p>
          <OffertePdfKnop label="📄 Andere PDF inlezen" stijl={{ marginTop: 8, padding: "7px 10px", fontSize: 13 }}
            onGelezen={(nieuw) => { if (!Object.keys(o.werkelijk || {}).length || window.confirm("De ingevulde werkelijke kosten worden gewist. Doorgaan?")) zetSpec(nieuw); }} />
        </div>
      )}
    </div>
  );
}

export function MargeDoelInstelling() {
  const md = useContext(MargeContext);
  const [open, setOpen] = useState(false);
  const [min, setMin] = useState(String(md.minimum));
  const [doel, setDoel] = useState(String(md.doel));
  if (!open) {
    return <button onClick={() => { setMin(String(md.minimum)); setDoel(String(md.doel)); setOpen(true); }} style={{ background: "none", border: "none", color: C.muted, fontSize: 12, padding: "6px 0 0", cursor: "pointer", fontFamily: "inherit", textDecoration: "underline" }}>🎯 Marge-doel: minimaal {md.minimum}%, streven {md.doel}% — wijzigen</button>;
  }
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginTop: 8, fontSize: 13 }}>
      🎯 Minimaal <input value={min} inputMode="numeric" aria-label="Minimale marge" onChange={e => setMin(e.target.value)} style={{ ...S.inp, width: 52, padding: "5px 6px", fontSize: 13 }} />%
      streven <input value={doel} inputMode="numeric" aria-label="Streefmarge" onChange={e => setDoel(e.target.value)} style={{ ...S.inp, width: 52, padding: "5px 6px", fontSize: 13 }} />%
      <button style={{ ...S.knop(), padding: "6px 10px", fontSize: 12 }} onClick={() => { md.zet({ minimum: Number(min) || 0, doel: Number(doel) || 0 }); setOpen(false); }}>Bewaar</button>
    </div>
  );
}

export function NacalculatieBlok({ n }) {
  const md = useContext(MargeContext);
  const st = margeStatus(n.margeInkoopPct, md);
  const opvallend = [...n.posten].filter(p => Math.abs(p.verschilPct) >= 5).sort((a, b) => Math.abs(b.verschilPct) - Math.abs(a.verschilPct)).slice(0, 5);
  return (
    <div style={{ marginTop: 14, background: C.bg, borderRadius: 12, padding: 12, fontSize: 13, lineHeight: 1.6 }}>
      <p style={{ ...S.label, margin: "0 0 4px" }}>📊 Nacalculatie</p>
      <div style={{ display: "flex" }}><span style={{ flex: 1 }}>Offerte</span><strong>{euro(n.offerte)}</strong></div>
      <div style={{ display: "flex" }}><span style={{ flex: 1 }}>Kosten (ingevuld of begroot)</span><strong>{euro(n.kosten)}</strong></div>
      <div style={{ display: "flex", fontWeight: 700 }}><span style={{ flex: 1 }}>Winst incl. eigen werk</span><span>{euro(n.winst)} · {String(n.winstPct).replace(".", ",")}%</span></div>
      {n.margeInkoopPct != null && <div style={{ display: "flex" }}><span style={{ flex: 1 }}>Marge op inkoop</span><strong style={{ color: MARGE_KLEUR[st] }}>{String(n.margeInkoopPct).replace(".", ",")}%</strong></div>}
      {opvallend.length > 0 && (
        <div style={{ marginTop: 6 }}>
          {opvallend.map(p => <div key={p.naam} style={{ display: "flex", fontSize: 12 }}><span style={{ flex: 1 }}>{p.naam}</span><span style={{ color: p.verschilPct > 0 ? C.rood : C.groen, fontWeight: 700 }}>{p.verschilPct > 0 ? "+" : ""}{String(p.verschilPct).replace(".", ",")}%</span></div>)}
        </div>
      )}
      <p style={{ ...S.hint, marginBottom: 0 }}>Wordt bij afronden bewaard. Posten die vaker afwijken zie je terug bij je volgende offertes.</p>
    </div>
  );
}

const BETAALD_STIJL = { ja: ["✓ betaald", "#2D6A4F"], deels: ["½ deels betaald", "#C97D0C"], nee: ["nog niet betaald", "#B5483B"] };
export function SpecPostRegel({ post, zet, handmatig = false, auto, zetEigen, detail = {}, zetDetail }) {
  const begin = handmatig && post.werkelijk != null ? String(post.werkelijk).replace(".", ",") : "";
  const [w, setW] = useState(begin);
  const [open, setOpen] = useState(false);
  const [lev, setLev] = useState(detail.leverancier || "");
  const [opm, setOpm] = useState(detail.opmerking || "");
  useEffect(() => setW(begin), [post.sleutel, handmatig]);
  useEffect(() => { setLev(detail.leverancier || ""); setOpm(detail.opmerking || ""); }, [post.sleutel, detail.leverancier, detail.opmerking]);
  const verschil = post.werkelijk != null ? post.totaal - post.werkelijk : null;
  const bet = BETAALD_STIJL[detail.betaald];
  return (
    <div>
    <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0 4px 10px", fontSize: 12 }}>
      <button onClick={() => zetEigen?.(!post.eigen)} aria-label={`${post.naam}: ${post.eigen ? "eigen werk" : "inkoop"}`} aria-pressed={post.eigen}
        style={{ fontSize: 10, fontWeight: 700, borderRadius: 999, padding: "2px 6px", border: `1px solid ${post.eigen ? C.groen : C.rand2}`, background: post.eigen ? C.groen : "transparent", color: post.eigen ? "#fff" : C.muted, cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}>
        {post.eigen ? "eigen" : "inkoop"}
      </button>
      <button onClick={() => zetDetail && setOpen(!open)} aria-expanded={open} aria-label={`${post.naam}: leverancier, betaald en opmerking`}
        style={{ flex: 1, minWidth: 0, background: "none", border: "none", padding: 0, textAlign: "left", fontFamily: "inherit", fontSize: 12, color: C.tekst, cursor: zetDetail ? "pointer" : "default" }}>
        {post.naam}
        <span style={{ display: "block", color: C.muted, fontSize: 11 }}>{post.aantal} {post.eenheid} × {euro(post.prijs)}{verschil ? ` · ${verschil > 0 ? "−" : "+"}${euro(Math.abs(verschil))}` : ""}</span>
        {(detail.leverancier || bet || detail.opmerking) && (
          <span style={{ display: "block", fontSize: 11 }}>
            {detail.leverancier && <span style={{ color: C.muted }}>{detail.leverancier}</span>}
            {bet && <span style={{ color: bet[1], fontWeight: 700 }}>{detail.leverancier ? " · " : ""}{bet[0]}</span>}
            {detail.opmerking && <span style={{ color: C.muted }}> · 💬</span>}
          </span>
        )}
      </button>
      <span style={{ width: 74, textAlign: "right" }}>{euro(post.totaal)}</span>
      <input value={w} inputMode="decimal" placeholder={auto != null ? `🔗 ${Number(auto).toLocaleString("nl-NL", { maximumFractionDigits: 2 })}` : "€"} aria-label={`Werkelijk ${post.naam}`} onChange={e => setW(e.target.value)}
        onBlur={() => { const b = w.trim() === "" ? null : leesBedragInvoer(w); if (b !== (handmatig ? post.werkelijk : null)) zet(b); }}
        style={{ ...S.inp, padding: "5px 6px", fontSize: 13, width: 84, textAlign: "right", background: "#FFF8DC" }} />
    </div>
    {open && zetDetail && (
      <div style={{ margin: "0 0 8px 10px", padding: 8, background: "#fff", borderRadius: 10, border: `1px solid ${C.rand}`, display: "grid", gap: 6, fontSize: 12 }}>
        <input value={lev} onChange={e => setLev(e.target.value)} onBlur={() => lev.trim() !== (detail.leverancier || "") && zetDetail({ leverancier: lev.trim() })}
          placeholder="Leverancier / naam" aria-label={`Leverancier ${post.naam}`} style={{ ...S.inp, padding: "6px 8px", fontSize: 13 }} />
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ color: C.muted }}>Betaald:</span>
          {["nee", "deels", "ja"].map(v => (
            <button key={v} aria-pressed={detail.betaald === v} onClick={() => zetDetail({ betaald: detail.betaald === v ? "" : v })} style={{ ...S.chip(detail.betaald === v), padding: "4px 10px", fontSize: 12 }}>{v}</button>
          ))}
        </div>
        <input value={opm} onChange={e => setOpm(e.target.value)} onBlur={() => opm.trim() !== (detail.opmerking || "") && zetDetail({ opmerking: opm.trim() })}
          placeholder="Opmerking (bv. factuurnummer)" aria-label={`Opmerking ${post.naam}`} style={{ ...S.inp, padding: "6px 8px", fontSize: 13 }} />
      </div>
    )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// OFFERTEVERSIES — meerdere offertes per aanvraag (varianten / revisies),
// wat er veranderd is, en welke akkoord werd.
// ════════════════════════════════════════════════════════════════════
export const VERSIE_STATUS = {
  open: { label: "verstuurd", kleur: "#C97D0C", bg: "#FCF1DE" },
  vervangen: { label: "vervangen", kleur: "#8A8577", bg: "#EFECE4" },
  gekozen: { label: "✓ akkoord", kleur: "#2D4A3E", bg: "#E8F0EC" },
  "niet-gekozen": { label: "niet gekozen", kleur: "#8A8577", bg: "#EFECE4" },
};

export function WijzigingenLijst({ w }) {
  if (!w) return null;
  const regel = (x) => `${x.naam}${x.kopje ? ` (${x.kopje})` : ""}`;
  return (
    <div style={{ fontSize: 12, lineHeight: 1.6, marginTop: 4 }}>
      {w.bedragVerschil ? <div>Bedrag: <strong style={{ color: w.bedragVerschil > 0 ? C.groen : C.rood }}>{w.bedragVerschil > 0 ? "+" : "−"}{euro(Math.abs(w.bedragVerschil))}</strong></div> : null}
      {w.toegevoegd.map(x => <div key={`t${regel(x)}`} style={{ color: C.groen }}>＋ {regel(x)} · {x.aantal} {x.eenheid} · {euro(x.totaal)}</div>)}
      {w.verwijderd.map(x => <div key={`v${regel(x)}`} style={{ color: C.rood }}>− {regel(x)} · {euro(x.totaal)}</div>)}
      {w.gewijzigd.map(x => <div key={`g${regel(x)}`}>~ {regel(x)}: {x.van.aantal} {x.van.eenheid} × {euro(x.van.prijs)} → {x.naar.aantal} {x.naar.eenheid} × {euro(x.naar.prijs)} <strong>({x.verschil > 0 ? "+" : "−"}{euro(Math.abs(x.verschil))})</strong></div>)}
      {!w.heeftPosten && <div style={{ color: C.muted }}>Lees bij beide versies de PDF in om per post te zien wat er veranderde.</div>}
    </div>
  );
}

export function OffertesBlok({ lijst, openVersie, nogVoorAkkoord }) {
  const versies = offerteVersies(lijst.project);
  const [open, setOpen] = useState(null);
  if (!versies.length) return null;
  return (
    <div style={{ marginTop: 12 }}>
      {versies.length > 1 && (
        <div style={{ background: "rgba(255,255,255,0.6)", borderRadius: 12, padding: "4px 10px" }}>
          {[...versies].reverse().map(v => {
            const st = VERSIE_STATUS[v.status] || VERSIE_STATUS.open;
            const uit = open === v.id;
            return (
              <div key={v.id} style={{ borderBottom: `1px solid ${C.rand}`, padding: "7px 0" }}>
                <button onClick={() => setOpen(uit ? null : v.id)} style={{ ...S.rij, padding: 0, borderBottom: "none", gap: 8, opacity: v.status === "vervangen" || v.status === "niet-gekozen" ? 0.7 : 1 }}>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 13 }}>
                    <strong>{v.naam}</strong>{v.soort === "revisie" ? " ↻" : ""}
                    <span style={{ display: "block", fontSize: 11, color: C.muted }}>{v.verstuurdOp ? datumKort(v.verstuurdOp).toLowerCase() : ""}{v.wijzigingen ? ` · ${v.wijzigingen.samenvatting}` : ""}{v.specificatie ? " · 📄" : ""}</span>
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>{v.bedrag != null ? euro(v.bedrag) : "—"}</span>
                  <span style={{ fontSize: 10, fontWeight: 700, color: st.kleur, background: st.bg, borderRadius: 999, padding: "2px 7px", whiteSpace: "nowrap" }}>{st.label}</span>
                </button>
                {uit && (
                  <div style={{ padding: "4px 0 2px" }}>
                    {v.notitie && <p style={{ margin: "2px 0", fontSize: 12 }}>📝 {v.notitie}</p>}
                    {v.wijzigingen ? <WijzigingenLijst w={v.wijzigingen} /> : <p style={{ margin: 0, fontSize: 12, color: C.muted }}>{v.soort === "variant" ? "Extra optie naast de andere offerte(s)." : "Eerste versie."}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
        <button onClick={() => openVersie("revisie")} style={{ ...S.chip(false), padding: "5px 10px", fontSize: 12 }}>↻ Nieuwe versie (na review)</button>
        {nogVoorAkkoord && <button onClick={() => openVersie("variant")} style={{ ...S.chip(false), padding: "5px 10px", fontSize: 12 }}>＋ Extra optie</button>}
      </div>
    </div>
  );
}

export function OfferteVersieSheet({ lijst, soort: startSoort, vandaag, sluit, maak }) {
  const versies = offerteVersies(lijst.project);
  const kandidaten = versies.filter(v => v.status === "open" || v.status === "gekozen");
  const naAkkoord = versies.some(v => v.status === "gekozen");
  const [soort, setSoort] = useState(naAkkoord ? "revisie" : startSoort);
  const [vervangtId, setVervangtId] = useState((kandidaten.find(v => v.status === "gekozen") || kandidaten[kandidaten.length - 1])?.id || null);
  const [naam, setNaam] = useState("");
  const [verstuurdOp, setVerstuurdOp] = useState(vandaag);
  const [bedrag, setBedrag] = useState("");
  const [notitie, setNotitie] = useState("");
  const [spec, setSpec] = useState(null);
  const bedragGetal = leesBedragInvoer(bedrag);
  const vorige = soort === "revisie" ? versies.find(v => v.id === vervangtId) : null;
  const voorbeeld = vorige && (bedragGetal != null || spec) ? vergelijkOffertes(vorige, { bedrag: bedragGetal, specificatie: spec ? compacteSpecificatie(spec) : null }) : null;
  const kan = bedragGetal != null || spec;
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()} role="dialog" aria-label="Offerteversie">
        <SheetKop titel={soort === "revisie" ? "↻ Nieuwe versie van de offerte" : "＋ Extra optie"} sluit={sluit} />
        {!naAkkoord && (
          <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
            <button aria-pressed={soort === "revisie"} onClick={() => setSoort("revisie")} style={{ ...S.chip(soort === "revisie"), padding: "6px 11px", fontSize: 13 }}>↻ Vervangt een versie</button>
            <button aria-pressed={soort === "variant"} onClick={() => setSoort("variant")} style={{ ...S.chip(soort === "variant"), padding: "6px 11px", fontSize: 13 }}>＋ Optie ernaast</button>
          </div>
        )}
        <p style={{ ...S.hint, marginTop: 0 }}>
          {soort === "revisie"
            ? naAkkoord ? "Bijv. meerwerk of een herziene offerte na akkoord. Deze versie wordt meteen de geldende: begroting, plekken (crew, cast…) en kostenoverzicht worden bijgewerkt." : "Na een review met de klant: de oude versie wordt 'vervangen' en de app houdt bij wat er veranderd is."
            : "Een extra optie naast de andere, bijv. '2 personen' naast '1 persoon'. Bij akkoord kies je welke het werd."}
        </p>
        {soort === "revisie" && kandidaten.length > 1 && (
          <>
            <p style={S.label}>Vervangt</p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {kandidaten.map(v => <button key={v.id} aria-pressed={vervangtId === v.id} onClick={() => setVervangtId(v.id)} style={{ ...S.chip(vervangtId === v.id), padding: "5px 10px", fontSize: 12 }}>{v.naam} · {v.bedrag != null ? euro(v.bedrag) : "—"}</button>)}
            </div>
          </>
        )}
        <div style={{ marginTop: 12 }}>
          <OffertePdfKnop onGelezen={(o) => { setSpec(o); if (o.totaal != null) setBedrag(o.totaal.toLocaleString("nl-NL", { minimumFractionDigits: o.totaal % 1 ? 2 : 0, maximumFractionDigits: 2 })); }} label={spec ? "📄 Andere PDF kiezen" : "📄 PDF van deze versie inlezen"} />
          {spec && <SpecificatieSamenvatting spec={spec} />}
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
          <label style={{ flex: 1, fontSize: 11, color: C.muted, fontWeight: 700 }}>BEDRAG (EXCL. BTW)
            <input value={bedrag} inputMode="decimal" placeholder="€" aria-label="Bedrag" onChange={e => setBedrag(e.target.value)} style={{ ...S.inp, padding: "8px 10px", fontSize: 15, marginTop: 3 }} />
          </label>
          <label style={{ flex: 1, fontSize: 11, color: C.muted, fontWeight: 700 }}>VERSTUURD OP
            <input type="date" value={verstuurdOp} aria-label="Verstuurd op" onChange={e => setVerstuurdOp(e.target.value || vandaag)} style={{ ...S.inp, padding: "8px 10px", fontSize: 15, marginTop: 3 }} />
          </label>
        </div>
        <p style={S.label}>Naam <span style={{ fontWeight: 400 }}>(optioneel)</span></p>
        <input value={naam} onChange={e => setNaam(e.target.value)} aria-label="Naam versie" placeholder={soort === "revisie" && vorige ? `${vorige.naam.replace(/\s*\(v\d+\)$/, "")} (v${versies.length + 1})` : "bijv. 2 personen"} style={S.inp} />
        <p style={S.label}>{soort === "revisie" ? "Wat is er veranderd?" : "Notitie"}</p>
        <textarea rows={2} value={notitie} onChange={e => setNotitie(e.target.value)} aria-label="Wat is er veranderd" placeholder={soort === "revisie" ? "bijv. klant wil 1 draaidag minder, geen drone" : ""} style={{ ...S.inp, fontSize: 14, resize: "vertical" }} />
        {voorbeeld && (
          <div style={{ marginTop: 10, background: C.bg, borderRadius: 12, padding: 10 }}>
            <p style={{ ...S.label, margin: 0 }}>Verschil met {vorige.naam}</p>
            <p style={{ margin: "2px 0", fontSize: 13, fontWeight: 700 }}>{voorbeeld.samenvatting}</p>
            <WijzigingenLijst w={voorbeeld} />
          </div>
        )}
        <button disabled={!kan} onClick={() => maak({ soort, vervangtId: soort === "revisie" ? vervangtId : null, naam, verstuurdOp, bedrag: bedragGetal ?? spec?.totaal ?? null, notitie: notitie.trim(), specificatie: spec ? compacteSpecificatie(spec) : null })}
          style={{ ...S.knop(), width: "100%", marginTop: 16, opacity: kan ? 1 : 0.5 }}>
          {soort === "revisie" ? "↻ Versie vastleggen" : "＋ Optie vastleggen"}
        </button>
      </div>
    </div>
  );
}

// Bij akkoord: kiezen welke offerte het werd (als er meer dan één open staat).
export function AkkoordVersieKeuze({ versies, gekozen, kies }) {
  if (versies.length < 2) return null;
  return (
    <div style={{ background: "#FFF8EC", borderRadius: 12, padding: 10, marginBottom: 12 }}>
      <p style={{ margin: "0 0 6px", fontSize: 13, fontWeight: 700 }}>Welke offerte is akkoord gegeven?</p>
      {versies.map(v => (
        <button key={v.id} aria-pressed={gekozen === v.id} onClick={() => kies(v)} style={{ ...S.rij, padding: "8px 10px", marginBottom: 4, borderRadius: 10, border: `1.5px solid ${gekozen === v.id ? C.groen : C.rand2}`, background: gekozen === v.id ? "#E8F0EC" : "#fff" }}>
          <span style={{ fontSize: 16 }}>{gekozen === v.id ? "◉" : "○"}</span>
          <span style={{ flex: 1, fontSize: 14 }}>{v.naam}{v.specificatie ? " 📄" : ""}<span style={{ display: "block", fontSize: 11, color: C.muted }}>{v.verstuurdOp ? `verstuurd ${datumKort(v.verstuurdOp).toLowerCase()}` : ""}</span></span>
          <strong style={{ fontSize: 14 }}>{v.bedrag != null ? euro(v.bedrag) : "—"}</strong>
        </button>
      ))}
      {!gekozen && <p style={{ ...S.hint, color: C.rood, margin: "4px 0 0" }}>Kies eerst de offerte; daarop worden begroting, crew/cast en kostenoverzicht gebaseerd.</p>}
    </div>
  );
}
