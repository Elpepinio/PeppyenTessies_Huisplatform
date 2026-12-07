import { FASES, SOORTEN, offsetTekst, onderdeelVan } from "../../lib/projecten-logica";
import { herhalingLabel, isoWeekdag, normaliseerHerhaling, plusDagen, volgendeWerkdag } from "../../lib/taken-logica";
import { BezettingEditor } from "./bezetting";
import { C, S, TOEWIJSBAAR, uid } from "./gedeeld";
import { ArrowRightLeft, Bell, CalendarDays, Check, ChevronDown, Pencil, Repeat, Star, Sun, Tag, Trash2, User, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// ════════════════════════════════════════════════════════════════════
// TAAKDETAIL
// ════════════════════════════════════════════════════════════════════
export function TaakDetail({ ruimte, lijst, taak, ik, klanten, status, meldingen, zetMeldingenAan, vandaag, thuisLijsten, werkLijsten, werkStaat, sluit, zet: zetRuw, vink, rondAf, verwijder, verplaats, nieuweKlant, contacten = [], onthoud, wijzigLaatste }) {
  const [naam, setNaam] = useState(taak.name);
  const [notitie, setNotitie] = useState(taak.note || "");
  const [stap, setStap] = useState("");
  const [aangepast, setAangepast] = useState(false);
  const [nieuweKlantNaam, setNieuweKlantNaam] = useState("");
  const [verplaatsOpen, setVerplaatsOpen] = useState(false);
  useEffect(() => { setNaam(taak.name); setNotitie(taak.note || ""); }, [taak.id]);
  // Titel automatisch bewaren: kort na het typen én bij sluiten, zodat een
  // wijziging nooit verloren gaat (ook niet als je meteen wegtikt).
  const [titelFocus, setTitelFocus] = useState(false);
  const titelEl = useRef(null);
  // Titelveld groeit mee met de tekst (geen afgeknipte regels).
  useEffect(() => { const el = titelEl.current; if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } }, [naam, titelFocus]);
  const naamRef = useRef(naam);
  naamRef.current = naam;
  const taakNaamRef = useRef(taak.name);
  taakNaamRef.current = taak.name;
  // Krijgt een taak "als er tijd is" toch een dag of herinnering, dan gaat hij van de plank.
  const zet = (p) => zetRuw((p.dueDate || p.herinnering) && taak.ooit ? { ...p, ooit: false } : p);
  const zetRef = useRef(zet);
  zetRef.current = zet;
  const bewaarTitel = () => { const n = naamRef.current.replace(/\s+/g, " ").trim(); if (n && n !== taakNaamRef.current) zetRef.current({ name: n }); };
  useEffect(() => {
    if (naam.trim() === taak.name) return;
    const t = setTimeout(bewaarTitel, 700);
    return () => clearTimeout(t);
  }, [naam]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => bewaarTitel(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const h = normaliseerHerhaling(taak.herhaling);
  const presetId = !h ? "geen" : (h.interval === 1 && !h.dagen ? h.freq : (h.interval === 1 && h.dagen?.join() === "1,2,3,4,5" ? "werkdagen" : "aangepast"));
  const inMijnDag = taak.mijnDag === vandaag;
  const nu = new Date();
  // Werktaak op vrijdag: "morgen" = maandag.
  const morgenDag = ruimte === "werk" ? volgendeWerkdag(vandaag) : plusDagen(vandaag, 1);
  const morgenLabel = morgenDag === plusDagen(vandaag, 1) ? "Morgen" : "Maandag";
  const morgen9 = `${morgenDag}T09:00`;
  const laterVandaag = (() => {
    const d = new Date(nu.getTime() + 3 * 3600 * 1000);
    if (d.getDate() !== nu.getDate()) return null;
    return `${vandaag}T${String(d.getHours()).padStart(2, "0")}:00`;
  })();
  const volgendeMaandag = plusDagen(vandaag, ((8 - isoWeekdag(vandaag)) % 7) || 7);
  const overTweeWeken = plusDagen(volgendeMaandag, 7);
  const snelleDatums = [["Vandaag", vandaag], [morgenLabel, morgenDag],
    ...(volgendeMaandag !== morgenDag ? [["Volgende week", volgendeMaandag]] : []), ["Over 2 weken", overTweeWeken]];
  const datumLabel = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" });
  const stappen = taak.substappen || [];

  function zetHerhalingPreset(id) {
    const map = { geen: null, dag: { freq: "dag", interval: 1 }, werkdagen: { freq: "week", interval: 1, dagen: [1, 2, 3, 4, 5] }, week: { freq: "week", interval: 1 }, maand: { freq: "maand", interval: 1 }, jaar: { freq: "jaar", interval: 1 } };
    if (id === "aangepast") { setAangepast(true); if (!h) zet({ herhaling: { freq: "week", interval: 1, dagen: [isoWeekdag(taak.dueDate || vandaag)] }, dueDate: taak.dueDate || vandaag }); return; }
    setAangepast(false);
    const nieuw = map[id];
    zet({ herhaling: nieuw, dueDate: nieuw && !taak.dueDate && !taak.herinnering ? vandaag : taak.dueDate });
  }
  function wijzigAangepast(velden) {
    const basis = h || { freq: "week", interval: 1 };
    zet({ herhaling: normaliseerHerhaling({ ...basis, ...velden }), dueDate: taak.dueDate || (taak.herinnering ? null : vandaag) });
  }

  return (
    <div style={S.sheetAchter} onClick={sluit}>
      <div style={S.sheet} onClick={e => e.stopPropagation()} role="dialog" aria-label="Taak bewerken">
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <button onClick={vink} aria-label="Afvinken" style={{ width: 26, height: 26, minWidth: 26, marginTop: 6, borderRadius: 999, border: `2px solid ${taak.checked ? C.groen : "#CFC6B4"}`, background: taak.checked ? C.groen : "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
            {taak.checked && <Check size={15} color="#FAF6F0" strokeWidth={3} />}
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <textarea ref={titelEl} value={naam} rows={1} onChange={e => setNaam(e.target.value.replace(/\n/g, ""))}
              onFocus={() => setTitelFocus(true)}
              onBlur={() => { setTitelFocus(false); if (!naam.trim()) setNaam(taak.name); else bewaarTitel(); }}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } if (e.key === "Escape") { setNaam(taak.name); e.currentTarget.blur(); } }}
              enterKeyHint="done"
              style={{ width: "100%", boxSizing: "border-box", overflow: "hidden", lineHeight: 1.3, fontSize: 18, fontWeight: 700, resize: "none", outline: "none", fontFamily: "inherit", color: C.tekst, padding: "4px 8px", margin: "0 -8px", borderRadius: 10,
                border: `1px solid ${titelFocus ? C.groen : "transparent"}`, background: titelFocus ? C.bg : "transparent", transition: "background .15s, border-color .15s" }} aria-label="Titel" />
            {!titelFocus && <span style={{ fontSize: 11, color: C.licht, display: "flex", alignItems: "center", gap: 4, marginTop: -2 }}><Pencil size={10} /> Tik op de tekst om te wijzigen</span>}
          </div>
          <button onClick={() => zet({ belangrijk: !taak.belangrijk })} aria-label="Belangrijk" style={{ background: "none", border: "none", cursor: "pointer", padding: 6 }}>
            <Star size={20} color={taak.belangrijk ? C.terra : "#D8D0BF"} fill={taak.belangrijk ? C.terra : "none"} />
          </button>
          <button onClick={sluit} aria-label="Sluiten" style={{ background: "none", border: "none", cursor: "pointer", padding: 6 }}><X size={20} color={C.licht} /></button>
        </div>
        <p style={{ margin: "0 0 0 36px", fontSize: 12, color: C.muted }}>{ruimte === "werk" ? "💼" : "🏠"}{lijst.icon && lijst.icon !== (ruimte === "werk" ? "💼" : "🏠") ? ` ${lijst.icon}` : ""} {lijst.name}</p>

        {/* Stappen */}
        <div style={{ margin: "14px 0 0" }}>
          {stappen.map(s => (
            <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0" }}>
              <button onClick={() => zet({ substappen: stappen.map(x => (x.id === s.id ? { ...x, afgevinkt: !x.afgevinkt } : x)) })} aria-label="Stap afvinken"
                style={{ width: 18, height: 18, minWidth: 18, borderRadius: 999, border: `2px solid ${s.afgevinkt ? C.groen : "#CFC6B4"}`, background: s.afgevinkt ? C.groen : "transparent", padding: 0, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                {s.afgevinkt && <Check size={10} color="#FAF6F0" strokeWidth={3} />}
              </button>
              <span style={{ flex: 1, fontSize: 14, color: s.afgevinkt ? C.licht : C.tekst, textDecoration: s.afgevinkt ? "line-through" : "none" }}>{s.tekst}</span>
              <button onClick={() => zet({ substappen: stappen.filter(x => x.id !== s.id) })} aria-label="Stap verwijderen" style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><X size={14} color="#D8D0BF" /></button>
            </div>
          ))}
          <form onSubmit={e => { e.preventDefault(); if (stap.trim()) { zet({ substappen: [...stappen, { id: uid(), tekst: stap.trim(), afgevinkt: false }] }); setStap(""); } }} style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <input style={{ ...S.inp, padding: "8px 12px", fontSize: 14 }} placeholder="+ Stap toevoegen" value={stap} onChange={e => setStap(e.target.value)} />
          </form>
        </div>

        {/* Mijn dag */}
        <button onClick={() => zet({ mijnDag: inMijnDag ? null : vandaag })} style={{ ...S.rij, padding: "12px 0", marginTop: 8, borderBottom: `1px solid ${C.rand}`, color: inMijnDag ? C.oranje : C.tekst }}>
          <Sun size={18} color={C.oranje} />
          <span style={{ flex: 1, fontSize: 15, fontWeight: inMijnDag ? 700 : 400 }}>{inMijnDag ? "Staat in Mijn dag" : "Toevoegen aan Mijn dag"}</span>
          {inMijnDag && <X size={16} color={C.licht} />}
        </button>

        {/* Herinnering */}
        <p style={S.label}><Bell size={14} /> Herinnering</p>
        <div style={{ display: "flex", gap: 8 }}>
          <input type="datetime-local" style={S.inp} value={taak.herinnering || ""} onChange={e => zet({ herinnering: e.target.value || null })} aria-label="Herinnering" />
          {taak.herinnering && <button style={{ ...S.chip(false), display: "flex", alignItems: "center" }} onClick={() => zet({ herinnering: null })} aria-label="Herinnering wissen"><X size={14} /></button>}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
          {laterVandaag && <button style={S.chip(taak.herinnering === laterVandaag)} onClick={() => zet({ herinnering: laterVandaag })}>Later vandaag {laterVandaag.slice(11)}</button>}
          <button style={S.chip(taak.herinnering === morgen9)} onClick={() => zet({ herinnering: morgen9 })}>{morgenLabel} 09:00</button>
          {volgendeMaandag !== morgenDag && <button style={S.chip(taak.herinnering === `${volgendeMaandag}T09:00`)} onClick={() => zet({ herinnering: `${volgendeMaandag}T09:00` })}>Maandag 09:00</button>}
        </div>
        {taak.herinnering && meldingen !== "aan" && meldingen !== "niet-ondersteund" && (
          <p style={S.hint}>🔕 Meldingen staan uit op dit toestel. <button onClick={zetMeldingenAan} style={{ background: "none", border: "none", color: C.groen, fontWeight: 700, cursor: "pointer", padding: 0, fontFamily: "inherit", fontSize: 12 }}>Zet ze aan</button></p>
        )}
        {taak.herinnering && status && !status.herinneringenOpTijd && (
          <p style={S.hint}>ℹ️ Op-tijd-meldingen zijn nog niet ingericht; je krijgt deze taak 's ochtends in je dagoverzicht.</p>
        )}
        {taak.herinnering && ruimte === "thuis" && <p style={S.hint}>{taak.assignedTo ? `Melding gaat naar ${taak.assignedTo}.` : "Melding gaat naar iedereen in huis (wijs de taak toe om dat te beperken)."}</p>}

        {/* Vervaldatum */}
        <p style={S.label}><CalendarDays size={14} /> Vervaldatum</p>
        <div style={{ display: "flex", gap: 8 }}>
          <input type="date" style={{ ...S.inp, cursor: "pointer" }} value={taak.dueDate || ""} onChange={e => zet({ dueDate: e.target.value || null })} aria-label="Vervaldatum"
            onClick={e => { try { e.currentTarget.showPicker?.(); } catch { /* geen showPicker */ } }} />
          {taak.dueDate && <button style={{ ...S.chip(false), display: "flex", alignItems: "center" }} onClick={() => zet({ dueDate: null })} aria-label="Vervaldatum wissen"><X size={14} /></button>}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
          {snelleDatums.map(([l, d]) => (
            <button key={l} style={S.chip(taak.dueDate === d)} onClick={() => zet({ dueDate: d })}>{l}</button>
          ))}
          {/* Eigen datum: opent de kalender (iPhone én computer). */}
          <label style={{ ...S.chip(!!taak.dueDate && !snelleDatums.some(([, d]) => d === taak.dueDate)), position: "relative", display: "flex", alignItems: "center", gap: 4 }}>
            📅 {taak.dueDate && !snelleDatums.some(([, d]) => d === taak.dueDate) ? datumLabel(taak.dueDate) : "Kies datum…"}
            <input type="date" aria-label="Kies een eigen vervaldatum" value={taak.dueDate || ""}
              onClick={e => { try { e.currentTarget.showPicker?.(); } catch { /* oudere browser: gewone klik */ } }}
              onChange={e => e.target.value && zet({ dueDate: e.target.value })}
              style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", cursor: "pointer" }} />
          </label>
          {(() => {
            const opPlank = !!taak.ooit && !taak.dueDate && !taak.herinnering;
            return <button style={S.chip(opPlank)} aria-pressed={opPlank} onClick={() => zet(opPlank ? { ooit: false } : { ooit: true, dueDate: null, herinnering: null, mijnDag: null })}>☕ Als er tijd is</button>;
          })()}
        </div>

        {/* Herhaling */}
        <p style={S.label}><Repeat size={14} /> Herhaling {h && <span style={{ fontWeight: 400 }}>— {herhalingLabel(h)}</span>}</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[["geen", "Geen"], ["dag", "Dagelijks"], ["werkdagen", "Werkdagen"], ["week", "Wekelijks"], ["maand", "Maandelijks"], ["jaar", "Jaarlijks"], ["aangepast", "Aangepast…"]].map(([id, l]) => (
            <button key={id} style={S.chip(id === "aangepast" ? (presetId === "aangepast" || aangepast) : presetId === id && !aangepast)} onClick={() => zetHerhalingPreset(id)}>{l}</button>
          ))}
        </div>
        {(h || taak.offerteNavraag) && !taak.checked && rondAf && (
          <button onClick={rondAf} style={{ ...S.knop(C.bg, C.groen), border: `1px solid ${C.rand2}`, width: "100%", marginTop: 8, padding: "9px 12px", fontSize: 14 }}>
            ✓ {taak.offerteNavraag ? "Klaar met navragen (niet meer terugzetten)" : "Helemaal afronden — herhaling stoppen"}
          </button>
        )}
        {(aangepast || presetId === "aangepast") && h && (
          <div style={{ background: C.bg, borderRadius: 12, padding: 12, marginTop: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 14 }}>Elke</span>
              <input type="number" min={1} max={365} value={h.interval} onChange={e => wijzigAangepast({ interval: e.target.value })} style={{ ...S.inp, width: 70, padding: "8px 10px" }} aria-label="Interval" />
              <select value={h.freq} onChange={e => wijzigAangepast({ freq: e.target.value, dagen: e.target.value === "week" ? h.dagen : undefined })} style={{ ...S.inp, width: "auto", padding: "8px 10px" }} aria-label="Eenheid">
                <option value="dag">dag(en)</option><option value="week">week/weken</option><option value="maand">maand(en)</option><option value="jaar">jaar</option>
              </select>
            </div>
            {h.freq === "week" && (
              <div style={{ display: "flex", gap: 5, marginTop: 10, flexWrap: "wrap" }}>
                {["ma", "di", "wo", "do", "vr", "za", "zo"].map((d, idx) => {
                  const nr = idx + 1;
                  const aan = (h.dagen || []).includes(nr);
                  return <button key={d} style={{ ...S.chip(aan), padding: "6px 10px" }} onClick={() => wijzigAangepast({ dagen: aan ? (h.dagen || []).filter(x => x !== nr) : [...(h.dagen || []), nr] })}>{d}</button>;
                })}
              </div>
            )}
          </div>
        )}

        {/* Namen, status en prijsafspraken per onderdeel / crew-rol */}
        {ruimte === "werk" && taak.onderdeelId && (taak.onderdeelId === "crew" || !onderdeelVan(taak.onderdeelId)?.geenNamen) && (
          <BezettingEditor taak={taak} wijzigLaatste={wijzigLaatste} contacten={contacten} onthoud={onthoud} project={lijst.project || {}} />
        )}

        {/* Projecttaak: fase en soort (het sjabloon leert hiervan) */}
        {lijst.project && (
          <>
            <p style={S.label}>Fase</p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {FASES.map(f => <button key={f.id} style={S.chip(taak.category === f.id)} onClick={() => zet({ category: f.id })}>{f.icon} {f.label}</button>)}
            </div>
            <p style={S.label}>Soort</p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {Object.entries(SOORTEN).map(([id, v]) => <button key={id} style={S.chip((taak.soort || "taak") === id)} onClick={() => zet({ soort: id })}>{v.icon} {v.label}</button>)}
            </div>
            {taak.sjabloonStapId && <p style={S.hint}>📐 Uit het sjabloon ({offsetTekst(taak)}). Pas je naam, fase of soort aan, dan stelt de app bij het afronden voor om dat in het sjabloon over te nemen.</p>}
          </>
        )}

        {/* Toewijzen (thuis) / klant (werk) */}
        {ruimte === "thuis" && (
          <>
            <p style={S.label}><User size={14} /> Toewijzen aan</p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {TOEWIJSBAAR.map(p => <button key={p} style={S.chip(taak.assignedTo === p)} onClick={() => zet({ assignedTo: taak.assignedTo === p ? null : p })}>👤 {p}{p === ik ? " (ik)" : ""}</button>)}
            </div>
          </>
        )}
        {ruimte === "werk" && (
          <>
            <p style={S.label}><Tag size={14} /> Klant / project</p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button style={S.chip(!taak.klantId)} onClick={() => zet({ klantId: null })}>Geen</button>
              {klanten.map(k => (
                <button key={k.id} style={{ ...S.chip(taak.klantId === k.id), ...(taak.klantId === k.id ? { background: k.kleur || C.groen, borderColor: k.kleur || C.groen } : {}) }} onClick={() => zet({ klantId: k.id })}><span style={{ color: taak.klantId === k.id ? "#FAF6F0" : (k.kleur || C.groen) }}>●</span> {k.naam}</button>
              ))}
            </div>
            <form onSubmit={e => { e.preventDefault(); if (nieuweKlantNaam.trim()) { const id = nieuweKlant(nieuweKlantNaam); zet({ klantId: id }); setNieuweKlantNaam(""); } }} style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <input style={{ ...S.inp, padding: "8px 12px", fontSize: 14 }} placeholder="+ Nieuwe klant of project" value={nieuweKlantNaam} onChange={e => setNieuweKlantNaam(e.target.value)} />
              {nieuweKlantNaam.trim() && <button type="submit" style={S.knop()}>Voeg toe</button>}
            </form>
          </>
        )}

        {/* Notitie */}
        <p style={S.label}>📝 Notitie</p>
        <textarea value={notitie} onChange={e => setNotitie(e.target.value)} onBlur={() => notitie !== (taak.note || "") && zet({ note: notitie })} rows={4}
          placeholder="Notitie, link, adres…" style={{ ...S.inp, resize: "vertical", fontSize: 14 }} />

        {/* Verplaatsen */}
        <button onClick={() => setVerplaatsOpen(!verplaatsOpen)} style={{ ...S.rij, padding: "12px 0", marginTop: 6 }}>
          <ArrowRightLeft size={17} color={C.groen} /><span style={{ flex: 1, fontSize: 14 }}>Verplaatsen naar andere lijst</span>
          <ChevronDown size={15} color={C.licht} style={{ transform: verplaatsOpen ? "none" : "rotate(-90deg)" }} />
        </button>
        {verplaatsOpen && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
            {thuisLijsten.filter(l => !(ruimte === "thuis" && l.id === lijst.id)).map(l => <button key={l.id} style={S.chip(false)} onClick={() => verplaats({ ruimte: "thuis", listId: l.id })}>🏠 {l.icon} {l.name}</button>)}
            {werkStaat === "open" && werkLijsten.filter(l => !(ruimte === "werk" && l.id === lijst.id)).map(l => <button key={l.id} style={S.chip(false)} onClick={() => verplaats({ ruimte: "werk", listId: l.id })}>💼 {l.icon} {l.name}</button>)}
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 14, paddingTop: 12, borderTop: `1px solid ${C.rand}` }}>
          <span style={{ flex: 1, fontSize: 11, color: C.licht }}>
            {taak.addedBy ? `Toegevoegd door ${taak.addedBy}` : "Toegevoegd"}{taak.addedAt ? ` op ${new Date(taak.addedAt).toLocaleDateString("nl-NL", { day: "numeric", month: "short" })}` : ""}
            {taak.bron === "mail" ? " · via e-mail" : ""}
          </span>
          <button onClick={verwijder} style={{ ...S.knop("#FBEDE8", C.rood), display: "flex", alignItems: "center", gap: 6, padding: "9px 12px" }}><Trash2 size={15} /> Verwijderen</button>
        </div>
      </div>
    </div>
  );
}
