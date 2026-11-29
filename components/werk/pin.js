import { isGeldigePin } from "../../lib/taken-logica";
import { C, S, SheetKop, kopieer } from "./gedeeld";
import { Copy } from "lucide-react";
import { useState } from "react";

export function PinSheet({ modus, setModus, ik, sluit, klaar }) {
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [nieuwePin, setNieuwePin] = useState("");
  const [herstelcode, setHerstelcode] = useState("");
  const [fout, setFout] = useState(null);
  const [bezig, setBezig] = useState(false);
  const [toonCode, setToonCode] = useState(null);
  const pinInput = (waarde, zet, label, autoFocus) => (
    <input type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={8} autoFocus={autoFocus} aria-label={label} placeholder={label}
      value={waarde} onChange={e => zet(e.target.value.replace(/\D/g, ""))} style={{ ...S.inp, fontSize: 22, letterSpacing: "0.4em", textAlign: "center", marginBottom: 8 }} />
  );
  async function stuur(body) {
    setBezig(true); setFout(null);
    try {
      const r = await fetch("/api/taken/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) { setFout(d.error || "Dat lukte niet"); return; }
      if (d.herstelcode) setToonCode(d.herstelcode); else klaar();
    } catch { setFout("Geen verbinding"); } finally { setBezig(false); }
  }
  if (toonCode) {
    return (
      <div style={S.sheetAchter}>
        <div style={S.sheet}>
          <SheetKop titel="Bewaar je herstelcode" sluit={klaar} />
          <p style={{ fontSize: 14, lineHeight: 1.5 }}>Ben je je pincode ooit kwijt, dan heb je deze code nodig. Hij wordt maar één keer getoond — zet hem bijvoorbeeld in je wachtwoordmanager.</p>
          <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: "0.12em", textAlign: "center", padding: 16, background: C.bg, borderRadius: 14, color: C.groen, fontFamily: "ui-monospace, Menlo, monospace" }}>{toonCode}</div>
          <button style={{ ...S.knop(C.bg, C.tekst), width: "100%", marginTop: 10, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }} onClick={() => kopieer(toonCode)}><Copy size={15} /> Kopiëren</button>
          <button style={{ ...S.knop(), width: "100%", marginTop: 10 }} onClick={klaar}>Ik heb hem bewaard</button>
        </div>
      </div>
    );
  }
  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()}>
        {modus === "instellen" && (
          <form onSubmit={e => { e.preventDefault(); if (!isGeldigePin(pin)) return setFout("Kies 6 tot 8 cijfers"); if (pin !== pin2) return setFout("De twee pincodes zijn niet gelijk"); stuur({ actie: "instellen", pin }); }}>
            <SheetKop titel={`Werkruimte voor ${ik || "jou"}`} sluit={sluit} />
            <p style={{ fontSize: 14, lineHeight: 1.5, color: C.muted, marginTop: 0 }}>Kies een pincode van 6 tot 8 cijfers. Je voert hem één keer per toestel in; daarna blijft je werkruimte daar 30 dagen open.</p>
            {pinInput(pin, setPin, "Pincode", true)}
            {pinInput(pin2, setPin2, "Herhaal pincode")}
            {fout && <p style={{ color: C.rood, fontSize: 13 }}>{fout}</p>}
            <button type="submit" disabled={bezig} style={{ ...S.knop(), width: "100%", marginTop: 6 }}>{bezig ? "Bezig…" : "Werkruimte aanmaken"}</button>
          </form>
        )}
        {modus === "ontgrendel" && (
          <form onSubmit={e => { e.preventDefault(); stuur({ actie: "ontgrendel", pin }); }}>
            <SheetKop titel="Werkruimte ontgrendelen" sluit={sluit} />
            {pinInput(pin, setPin, "Pincode", true)}
            {fout && <p style={{ color: C.rood, fontSize: 13 }}>{fout}</p>}
            <button type="submit" disabled={bezig || pin.length < 6} style={{ ...S.knop(), width: "100%", marginTop: 6, opacity: pin.length < 6 ? 0.5 : 1 }}>{bezig ? "Bezig…" : "Ontgrendelen"}</button>
            <button type="button" onClick={() => { setModus("herstel"); setFout(null); }} style={{ ...S.knop("transparent", C.muted), width: "100%", marginTop: 6, fontWeight: 400 }}>Pincode vergeten?</button>
          </form>
        )}
        {modus === "herstel" && (
          <form onSubmit={e => { e.preventDefault(); if (!isGeldigePin(nieuwePin)) return setFout("Kies 6 tot 8 cijfers"); stuur({ actie: "herstel", herstelcode, nieuwePin }); }}>
            <SheetKop titel="Pincode herstellen" sluit={sluit} />
            <p style={{ fontSize: 14, color: C.muted, marginTop: 0 }}>Vul de herstelcode in die je kreeg bij het instellen (bijv. ABCD-EFGH-JKLM) en kies een nieuwe pincode.</p>
            <input style={{ ...S.inp, textTransform: "uppercase", marginBottom: 8, fontFamily: "ui-monospace, Menlo, monospace" }} placeholder="Herstelcode" value={herstelcode} onChange={e => setHerstelcode(e.target.value)} autoFocus />
            {pinInput(nieuwePin, setNieuwePin, "Nieuwe pincode")}
            {fout && <p style={{ color: C.rood, fontSize: 13 }}>{fout}</p>}
            <button type="submit" disabled={bezig} style={{ ...S.knop(), width: "100%", marginTop: 6 }}>{bezig ? "Bezig…" : "Herstellen"}</button>
          </form>
        )}
        {modus === "wijzig" && (
          <form onSubmit={e => { e.preventDefault(); if (!isGeldigePin(nieuwePin)) return setFout("Kies 6 tot 8 cijfers"); stuur({ actie: "wijzig", pin, nieuwePin }); }}>
            <SheetKop titel="Pincode wijzigen" sluit={sluit} />
            {pinInput(pin, setPin, "Huidige pincode", true)}
            {pinInput(nieuwePin, setNieuwePin, "Nieuwe pincode")}
            <p style={S.hint}>Na het wijzigen moet je op je andere toestellen opnieuw ontgrendelen.</p>
            {fout && <p style={{ color: C.rood, fontSize: 13 }}>{fout}</p>}
            <button type="submit" disabled={bezig} style={{ ...S.knop(), width: "100%", marginTop: 10 }}>{bezig ? "Bezig…" : "Wijzigen"}</button>
          </form>
        )}
      </div>
    </div>
  );
}
