import { ontleedPlakImport, ontleedSnelleInvoer } from "../../lib/taken-logica";
import { C, KLANT_KLEUREN, LIJST_ICONEN, S, SheetKop, datumKort, kopieer, uid } from "./gedeeld";
import { Copy, Download, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// ════════════════════════════════════════════════════════════════════
// BACK-UP — automatische dagelijkse momentopnames (14 dagen, op de server)
// + zelf een bestand downloaden of terugzetten.
// ════════════════════════════════════════════════════════════════════
export const LAATSTE_DOWNLOAD_SLEUTEL = "taken:laatste-werk-backup";

export function leesLaatsteDownload() { try { return Number(localStorage.getItem(LAATSTE_DOWNLOAD_SLEUTEL)) || null; } catch { return null; } }

export function BackupSheet({ sluit, meld, naHerstel }) {
  const [info, setInfo] = useState(null);
  const [bezig, setBezig] = useState(false);
  const [laatste, setLaatste] = useState(leesLaatsteDownload());
  const bestandRef = useRef(null);
  const laad = () => fetch("/api/taken/backup").then(r => r.json()).then(setInfo).catch(() => setInfo({ fout: true }));
  useEffect(() => { laad(); }, []);
  async function download(bron) {
    setBezig(true);
    try {
      const r = await fetch(`/api/taken/backup?download=${encodeURIComponent(bron)}`);
      if (!r.ok) throw new Error((await r.json()).error);
      const tekst = await r.text();
      const naam = (r.headers.get("Content-Disposition") || "").match(/filename="([^"]+)"/)?.[1] || "werkruimte-backup.json";
      const file = typeof File !== "undefined" ? new File([tekst], naam, { type: "application/json" }) : null;
      if (file && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: naam }); } catch (e) { if (e?.name !== "AbortError") throw e; else { setBezig(false); return; } }
      } else {
        const url = URL.createObjectURL(new Blob([tekst], { type: "application/json" }));
        const a = document.createElement("a"); a.href = url; a.download = naam; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
      if (bron === "nu") { try { localStorage.setItem(LAATSTE_DOWNLOAD_SLEUTEL, String(Date.now())); } catch { /* geen opslag */ } setLaatste(Date.now()); }
      meld("💾 Back-up opgeslagen");
    } catch (e) { meld(`⚠️ ${e.message || "Back-up mislukt"}`); }
    setBezig(false);
  }
  async function herstel(body, uitleg) {
    if (!window.confirm(`${uitleg}\n\nJe huidige stand wordt eerst apart bewaard, dus dit is terug te draaien. Doorgaan?`)) return;
    setBezig(true);
    try {
      const r = await fetch("/api/taken/backup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      meld(`↩️ Teruggezet (${j.lijsten} lijsten)`);
      naHerstel();
      laad();
    } catch (e) { meld(`⚠️ ${e.message || "Terugzetten mislukt"}`); }
    setBezig(false);
  }
  async function importeer(file) {
    if (!file) return;
    try { const data = JSON.parse(await file.text()); herstel({ importeer: data }, `Back-up "${file.name}" terugzetten?`); }
    catch { meld("⚠️ Dit is geen geldig back-upbestand"); }
  }
  const kb = (b) => `${Math.max(1, Math.round(b / 1024))} kB`;
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()} role="dialog" aria-label="Back-up">
        <SheetKop titel="💾 Back-up werkruimte" sluit={sluit} />
        <p style={{ ...S.hint, marginTop: 0 }}>De app bewaart elke dag automatisch een kopie van je werkruimte (projecten, offertes, contacten, sjablonen), {info?.bewaarDagen || 14} dagen lang. Download af en toe ook zelf een bestand, bijvoorbeeld naar iCloud Drive.</p>
        <button disabled={bezig} style={{ ...S.knop(), width: "100%", marginTop: 6 }} onClick={() => download("nu")}>⬇︎ Back-up nu downloaden</button>
        <p style={S.hint}>{laatste ? `Laatst zelf gedownload op dit toestel: ${new Date(laatste).toLocaleDateString("nl-NL", { day: "numeric", month: "long" })}` : "Op dit toestel nog nooit zelf gedownload."}</p>
        <p style={{ ...S.label, marginTop: 14 }}>Automatische momentopnames</p>
        {!info ? <p style={S.hint}>Laden…</p> : info.fout ? <p style={{ ...S.hint, color: C.rood }}>Kon de lijst niet laden.</p> : !info.momentopnames.length ? (
          <p style={S.hint}>Nog geen — de eerste wordt gemaakt bij je volgende wijziging.</p>
        ) : (
          <div style={{ background: C.bg, borderRadius: 12, padding: "2px 12px" }}>
            {info.momentopnames.map(m => (
              <div key={m.datum} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderBottom: `1px solid ${C.rand}`, fontSize: 13 }}>
                <span style={{ flex: 1 }}>{datumKort(m.datum)} <span style={{ color: C.muted }}>· {kb(m.bytes)}</span></span>
                <button disabled={bezig} onClick={() => download(m.datum)} style={{ ...S.chip(false), padding: "4px 9px", fontSize: 12 }}>Download</button>
                <button disabled={bezig} onClick={() => herstel({ herstel: m.datum }, `Je werkruimte terugzetten naar de stand van ${datumKort(m.datum).toLowerCase()}?`)} style={{ ...S.chip(false), padding: "4px 9px", fontSize: 12 }}>Terugzetten</button>
              </div>
            ))}
          </div>
        )}
        {info?.voorHerstel && (
          <button disabled={bezig} onClick={() => herstel({ herstel: "voor-herstel" }, "De stand van vlak vóór het laatste terugzetten herstellen?")} style={{ background: "none", border: "none", color: C.muted, fontSize: 12, padding: "8px 0", cursor: "pointer", fontFamily: "inherit", textDecoration: "underline" }}>
            ↩️ Laatste terugzetten ongedaan maken
          </button>
        )}
        <p style={{ ...S.label, marginTop: 14 }}>Bestand terugzetten</p>
        <button disabled={bezig} onClick={() => bestandRef.current?.click()} style={{ ...S.knop(C.bg, C.tekst), border: `1px solid ${C.rand2}`, width: "100%" }}>📂 Kies een back-upbestand…</button>
        <input ref={bestandRef} type="file" accept="application/json,.json" style={{ display: "none" }} onChange={e => { importeer(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
    </div>
  );
}

export function NieuweLijstSheet({ ruimte, sluit, maak }) {
  const [naam, setNaam] = useState("");
  const [icoon, setIcoon] = useState(ruimte === "werk" ? "💼" : "📋");
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()}>
        <SheetKop titel={ruimte === "werk" ? "Nieuwe werklijst" : "Nieuwe thuislijst"} sluit={sluit} />
        <form onSubmit={e => { e.preventDefault(); if (naam.trim()) maak(naam.trim(), icoon); }}>
          <input autoFocus style={S.inp} placeholder={ruimte === "werk" ? "Bijv. Häcker-shoot of Administratie" : "Bijv. Klusjes"} value={naam} onChange={e => setNaam(e.target.value)} />
          <p style={S.label}>Icoon</p>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {LIJST_ICONEN.map(ic => <button type="button" key={ic} onClick={() => setIcoon(ic)} style={{ ...S.chip(icoon === ic), padding: "6px 9px", fontSize: 17 }}>{ic}</button>)}
          </div>
          <p style={S.hint}>{ruimte === "werk" ? "Werklijsten zijn alleen voor jou zichtbaar." : "Thuislijsten zijn gedeeld en verschijnen ook in Lijsten."}</p>
          <button type="submit" style={{ ...S.knop(), width: "100%", marginTop: 16, opacity: naam.trim() ? 1 : 0.5 }} disabled={!naam.trim()}>Lijst maken</button>
        </form>
      </div>
    </div>
  );
}

export function MailSheet({ ik, info, setInfo, sluit, meld }) {
  const [afzenders, setAfzenders] = useState((info?.toegestaneAfzenders || []).join("\n"));
  const [domein, setDomein] = useState(info?.domein || "");
  const [bezig, setBezig] = useState(false);
  useEffect(() => {
    fetch("/api/taken/mail").then(r => (r.ok ? r.json() : null)).then(d => {
      if (!d) return;
      setInfo(d); setAfzenders((d.toegestaneAfzenders || []).join("\n")); setDomein(d.domein || "");
    }).catch(() => {});
  }, []);
  async function bewaar(body, melding) {
    setBezig(true);
    try {
      const r = await fetch("/api/taken/mail", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) { meld(`⚠️ ${d.error || "Opslaan mislukt"}`); return; }
      setInfo(d); setAfzenders((d.toegestaneAfzenders || []).join("\n")); setDomein(d.domein || "");
      meld(melding);
    } finally { setBezig(false); }
  }
  function downloadContact() {
    const vcf = `BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Taken – werk ${ik || ""}\r\nN:Werk ${ik || ""};Taken;;;\r\nEMAIL;TYPE=INTERNET:${info.adres}\r\nNOTE:Mail of forward hierheen om er een werktaak van te maken (Ons Huishouden → Taken).\r\nEND:VCARD\r\n`;
    const url = URL.createObjectURL(new Blob([vcf], { type: "text/vcard" }));
    const a = document.createElement("a");
    a.href = url; a.download = "taken-werk.vcf"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()}>
        <SheetKop titel="Taak via e-mail" sluit={sluit} />
        {info?.adres ? (
          <>
            <p style={{ ...S.label, marginTop: 6 }}>Jouw adres</p>
            <div style={{ fontSize: 16, fontWeight: 700, color: C.groen, background: C.bg, borderRadius: 12, padding: "12px 14px", wordBreak: "break-all" }}>{info.adres}</div>
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              <button style={{ ...S.knop(), display: "flex", alignItems: "center", gap: 6 }} onClick={async () => { if (await kopieer(info.adres)) meld("📋 Gekopieerd"); }}><Copy size={15} /> Kopiëren</button>
              <button style={{ ...S.knop(C.bg, C.tekst), display: "flex", alignItems: "center", gap: 6 }} onClick={downloadContact}><Download size={15} /> Zet in contacten</button>
              <a href={`mailto:${info.adres}?subject=${encodeURIComponent("Morgen 9:00 test van Taken")}`} style={{ ...S.knop(C.bg, C.tekst), display: "flex", alignItems: "center", gap: 6, textDecoration: "none" }}><Send size={15} /> Testmail</a>
            </div>
            <p style={S.hint}>Tip: met "Zet in contacten" staat het adres als <strong>Taken – werk</strong> in je adresboek, zodat je het bij forwarden gewoon kunt intypen. Dit adres staat ook altijd bovenaan bij Werk in Taken.</p>
          </>
        ) : (
          <p style={{ fontSize: 14, color: C.muted }}>Je adres verschijnt hier zodra het ontvangstdomein hieronder is ingevuld.</p>
        )}

        <p style={S.label}>Van welke adressen mail je?</p>
        <textarea rows={3} style={{ ...S.inp, fontSize: 14 }} value={afzenders} onChange={e => setAfzenders(e.target.value)} placeholder={"bijv. jouw@hotmail.com\njouw@zakelijk.nl"} />
        <p style={S.hint}>Alleen mail vanaf deze adressen wordt een taak — al het andere wordt genegeerd. Eén adres per regel.</p>
        <button disabled={bezig} style={{ ...S.knop(), marginTop: 8 }} onClick={() => bewaar({ toegestaneAfzenders: afzenders.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean) }, "✅ Afzenders bewaard")}>Afzenders bewaren</button>

        {!info?.domeinVastInVercel && (
          <>
            <p style={S.label}>Ontvangstdomein (Resend)</p>
            <div style={{ display: "flex", gap: 8 }}>
              <input style={{ ...S.inp, fontSize: 14 }} placeholder="bijv. abc123.resend.app" value={domein} onChange={e => setDomein(e.target.value)} />
              <button disabled={bezig} style={S.knop()} onClick={() => bewaar({ domein }, "✅ Domein bewaard")}>Bewaar</button>
            </div>
            <p style={S.hint}>Te vinden in Resend → Emails → Receiving. Dit domein is voor het hele huishouden hetzelfde; ieders adres blijft persoonlijk.</p>
          </>
        )}

        <p style={S.label}>Status</p>
        <p style={{ fontSize: 14, margin: 0 }}>{info?.webhookIngericht ? "✅ Ontvangen is ingericht." : "⚠️ Ontvangen is nog niet ingericht: in Vercel ontbreekt RESEND_WEBHOOK_SECRET (en/of RESEND_API_KEY)."}</p>
        {(info?.log || []).length > 0 && (
          <div style={{ marginTop: 10 }}>
            <p style={{ ...S.label, marginTop: 6 }}>Laatst ontvangen</p>
            {info.log.map((r, i) => (
              <p key={i} style={{ fontSize: 12, margin: "0 0 4px", color: r.status === "taak" ? C.tekst : C.rood }}>
                {new Date(r.op).toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {r.status === "taak" ? `✅ ${r.taak}` : `⛔ ${r.reden}`} <span style={{ color: C.muted }}>({r.van})</span>
              </p>
            ))}
          </div>
        )}
        {info?.adres && (
          <button disabled={bezig} onClick={() => { if (window.confirm("Nieuw adres maken? Het oude adres werkt daarna niet meer.")) bewaar({ vernieuw: true }, "🔄 Nieuw adres aangemaakt"); }}
            style={{ ...S.knop("transparent", C.muted), fontWeight: 400, padding: "12px 0 0" }}>Krijg je spam op dit adres? Maak een nieuw adres</button>
        )}
      </div>
    </div>
  );
}

export function KlantenSheet({ klanten, sluit, opslaan }) {
  const [lijst, setLijst] = useState(klanten);
  const [nieuw, setNieuw] = useState("");
  const zet = (next) => { setLijst(next); opslaan(next); };
  const actief = lijst.filter(k => !k.gearchiveerd);
  const archief = lijst.filter(k => k.gearchiveerd);
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()}>
        <SheetKop titel="Klanten & projecten" sluit={sluit} />
        <p style={{ ...S.hint, marginTop: 0 }}>Koppel werktaken aan een klant of project en filter er per klant op. Alleen zichtbaar in jouw werkruimte.</p>
        <form onSubmit={e => { e.preventDefault(); if (!nieuw.trim()) return; zet([...lijst, { id: uid(), naam: nieuw.trim(), kleur: KLANT_KLEUREN[lijst.length % KLANT_KLEUREN.length] }]); setNieuw(""); }} style={{ display: "flex", gap: 8, margin: "12px 0" }}>
          <input style={S.inp} placeholder="Nieuwe klant of project" value={nieuw} onChange={e => setNieuw(e.target.value)} />
          <button type="submit" style={S.knop()}>Voeg toe</button>
        </form>
        {actief.map(k => (
          <div key={k.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderBottom: `1px solid ${C.rand}` }}>
            <input defaultValue={k.naam} onBlur={e => e.target.value.trim() && e.target.value.trim() !== k.naam && zet(lijst.map(x => (x.id === k.id ? { ...x, naam: e.target.value.trim() } : x)))}
              style={{ ...S.inp, flex: 1, padding: "8px 10px", fontSize: 14, borderLeft: `6px solid ${k.kleur || C.groen}` }} aria-label="Naam klant" />
            <div style={{ display: "flex", gap: 3 }}>
              {KLANT_KLEUREN.slice(0, 5).map(kl => <button key={kl} aria-label="Kleur" onClick={() => zet(lijst.map(x => (x.id === k.id ? { ...x, kleur: kl } : x)))} style={{ width: 18, height: 18, borderRadius: 999, background: kl, border: k.kleur === kl ? "2px solid #000" : "none", cursor: "pointer", padding: 0 }} />)}
            </div>
            <button onClick={() => zet(lijst.map(x => (x.id === k.id ? { ...x, gearchiveerd: true } : x)))} style={{ ...S.chip(false), padding: "5px 9px", fontSize: 12 }}>Archiveer</button>
          </div>
        ))}
        {archief.length > 0 && (
          <>
            <p style={S.label}>Gearchiveerd</p>
            {archief.map(k => (
              <div key={k.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0" }}>
                <span style={{ flex: 1, fontSize: 14, color: C.muted }}>● {k.naam}</span>
                <button onClick={() => zet(lijst.map(x => (x.id === k.id ? { ...x, gearchiveerd: false } : x)))} style={{ ...S.chip(false), padding: "5px 9px", fontSize: 12 }}>Terugzetten</button>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

export function ImportSheet({ thuisLijsten, werkLijsten, werkStaat, chronoRef, sluit, importeer }) {
  const [tekst, setTekst] = useState("");
  const [ruimte, setRuimte] = useState("thuis");
  const [listId, setListId] = useState("__nieuw");
  const [perKopje, setPerKopje] = useState(true);
  const [datums, setDatums] = useState(true);
  const resultaat = ontleedPlakImport(tekst);
  const totaal = resultaat.groepen.reduce((n, g) => n + g.taken.length, 0);
  const kopjes = resultaat.groepen.filter(g => g.lijstNaam).length;
  const lijsten = ruimte === "werk" ? werkLijsten : thuisLijsten;
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()}>
        <SheetKop titel="Taken plakken" sluit={sluit} />
        <p style={{ ...S.hint, marginTop: 0 }}>
          Plak een lijst: één taak per regel. Opsommingstekens en vinkjes (☐, [ ], -, •, 1.) worden opgeruimd, afgevinkte regels ([x], ☑) overgeslagen,
          ingesprongen regels worden stappen en een regel die eindigt op ":" wordt een eigen lijst.
          Uit Microsoft To Do: gebruik daar (als je versie dat heeft) "Lijst afdrukken" of "Lijst e-mailen" en kopieer de tekst. Zodra Microsoft de beloofde export uitbrengt, kun je die tekst hier ook plakken.
        </p>
        <textarea rows={8} value={tekst} onChange={e => setTekst(e.target.value)} placeholder={"Werk:\n- Offerte Häcker vrijdag\n    draaiboek checken\n- Factuur oktober\nThuis:\n- Kliko buiten elke maandag"} style={{ ...S.inp, fontSize: 14, fontFamily: "ui-monospace, Menlo, monospace" }} />
        <p style={S.label}>Waarheen?</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button style={S.chip(ruimte === "thuis")} onClick={() => { setRuimte("thuis"); setListId("__nieuw"); }}>🏠 Thuis</button>
          {werkStaat === "open" && <button style={S.chip(ruimte === "werk")} onClick={() => { setRuimte("werk"); setListId("__nieuw"); }}>💼 Werk</button>}
        </div>
        <select value={listId} onChange={e => setListId(e.target.value)} style={{ ...S.inp, marginTop: 8, fontSize: 14 }} aria-label="Doellijst">
          <option value="__nieuw">Nieuwe lijst "Geïmporteerd"</option>
          {lijsten.map(l => <option key={l.id} value={l.id}>{l.icon} {l.name}</option>)}
        </select>
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10, fontSize: 14 }}>
          <input type="checkbox" checked={perKopje} onChange={e => setPerKopje(e.target.checked)} /> Kopjes ("Werk:") worden aparte lijsten {kopjes ? `(${kopjes} gevonden)` : ""}
        </label>
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6, fontSize: 14 }}>
          <input type="checkbox" checked={datums} onChange={e => setDatums(e.target.checked)} /> Datums en herhaling herkennen ("vrijdag", "elke maandag")
        </label>
        {totaal > 0 && (
          <div style={{ background: C.bg, borderRadius: 12, padding: 10, marginTop: 10, maxHeight: 160, overflowY: "auto", fontSize: 13 }}>
            {resultaat.groepen.map((g, gi) => (
              <div key={gi} style={{ marginBottom: 6 }}>
                {g.lijstNaam && perKopje && <strong>{g.lijstNaam}</strong>}
                {g.taken.slice(0, 30).map((t, ti) => {
                  const s = datums ? ontleedSnelleInvoer(t.tekst, chronoRef.current, new Date()) : null;
                  return <div key={ti}>• {s?.titel || t.tekst}{s?.dueDate ? ` — 📅 ${datumKort(s.dueDate)}` : ""}{s?.herhaling ? ` 🔁` : ""}{t.substappen.length ? ` (${t.substappen.length} stappen)` : ""}</div>;
                })}
              </div>
            ))}
          </div>
        )}
        {resultaat.overgeslagen > 0 && <p style={S.hint}>{resultaat.overgeslagen} afgevinkte {resultaat.overgeslagen === 1 ? "regel" : "regels"} overgeslagen.</p>}
        <button disabled={!totaal} onClick={() => importeer({ ruimte, listId, groepen: resultaat.groepen, perKopje, datums })}
          style={{ ...S.knop(), width: "100%", marginTop: 14, opacity: totaal ? 1 : 0.5 }}>
          {totaal ? `Importeer ${totaal} ${totaal === 1 ? "taak" : "taken"}` : "Plak eerst je taken"}
        </button>
      </div>
    </div>
  );
}

// ── Recent afgevinkt: kort archief om per ongeluk afgevinkte taken terug te zetten ──
export function RecentAfgevinktSheet({ items, terugzetten, sluit, vandaag }) {
  const [filter, setFilter] = useState("");
  const dagLabel = (ms) => {
    const d = new Date(ms); const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const gisteren = new Date(new Date(`${vandaag}T12:00:00`).getTime() - 86400000).toISOString().slice(0, 10);
    return ds === vandaag ? "Vandaag" : ds === gisteren ? "Gisteren" : datumKort(ds);
  };
  const zichtbaar = items.filter(x => !filter || `${x.item.name} ${x.lijst.name}`.toLowerCase().includes(filter.toLowerCase()));
  const groepen = [];
  for (const x of zichtbaar) {
    const l = dagLabel(x.op);
    if (!groepen.length || groepen[groepen.length - 1].label !== l) groepen.push({ label: l, items: [] });
    groepen[groepen.length - 1].items.push(x);
  }
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()} role="dialog" aria-label="Recent afgevinkt">
        <SheetKop titel="↩️ Recent afgevinkt" sluit={sluit} />
        <p style={{ ...S.hint, marginTop: 0 }}>Alles wat de laatste 14 dagen is afgevinkt. Tik op <strong>↩︎ Terug</strong> om een taak weer open te zetten; een herhalende taak gaat terug naar de vorige datum.</p>
        {items.length > 6 && <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Zoeken…" aria-label="Zoeken in afgevinkt" style={{ ...S.inp, marginBottom: 8 }} />}
        {!zichtbaar.length && <p style={{ ...S.hint, textAlign: "center", padding: "20px 0" }}>{items.length ? "Niets gevonden." : "Nog niets afgevinkt de laatste 14 dagen."}</p>}
        {groepen.map(g => (
          <div key={g.label}>
            <p style={{ ...S.sectieKop, marginTop: 10 }}>{g.label}</p>
            <div style={S.kaart}>
              {g.items.map(x => (
                <div key={`${x.lijst.id}-${x.item.id}`} style={{ ...S.rij, cursor: "default", boxSizing: "border-box" }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: 14, textDecoration: x.herhalend ? "none" : "line-through", color: C.muted }}>{x.item.name}</span>
                    <span style={{ display: "block", fontSize: 11, color: C.licht }}>
                      {x.ruimte === "werk" ? "💼" : "🏠"} {x.lijst.name}
                      {" · "}{new Date(x.op).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}
                      {x.item.lastActionBy ? ` · ${x.item.lastActionBy}` : ""}
                      {x.herhalend && x.item.vorigeKeer?.dueDate ? ` · 🔁 terug naar ${datumKort(x.item.vorigeKeer.dueDate).toLowerCase()}` : ""}
                    </span>
                  </span>
                  <button onClick={() => terugzetten(x)} aria-label={`${x.item.name} terugzetten`} style={{ ...S.chip(false), padding: "5px 10px", fontSize: 12, flexShrink: 0, whiteSpace: "nowrap", marginRight: 4 }}>↩︎ Terug</button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
