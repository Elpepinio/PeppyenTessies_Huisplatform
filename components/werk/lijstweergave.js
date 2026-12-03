import { afwezigheidConflicten, komendeAfwezigheden } from "../../lib/afwezigheid-logica";
import { leesIntake } from "../../lib/intake-logica";
import { openVersies } from "../../lib/offerte-versies-logica";
import { FASES, SOORTEN, offerteStatistiek, projectStatus, projectVoortgang } from "../../lib/projecten-logica";
import { dagenTussen, groepeerGepland, herhalingLabel, isInMijnDag, isOpDePlank, normaliseerHerhaling, ontleedSnelleInvoer, planDatum, plusDagen, sorteerTaken, splitsTaken, vandaagStr, volgendeWerkdag } from "../../lib/taken-logica";
import { DRUKTE, werkbelasting, werkplanningWaarschuwingen } from "../../lib/werkplanning-logica";
import { AfwezigheidMelding, afwStatus, periodeKort } from "./afwezigheid";
import { CallsBlok } from "./calls";
import { C, DAGKORT, KlantGroepen, LIJST_ICONEN, S, SLIM, datumKort, euro, herinneringKort } from "./gedeeld";
import { AanvraagKop, OfferteKop, ProjectKop } from "./projectkop";
import { Bell, Briefcase, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, Home, KeyRound, Lock, Mail, Mic, Plus, Square, Star, Sun, Tag, Trash2, Upload, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export function Overzicht({ openRecent, recentAantal = 0, openWerkplanning, afwezigheden = [], openAfwezigheid, ik, status, thuisLijsten, werkLijsten, werkStaat, klanten, klantVan, mailInfo, meldingen, aantal, open, nieuweLijst, openPin, openMail, openKlanten, openImport, openNieuwProject, openLosProject, openSjablonen, openOfferte, openAanvraag, openCijfers, openBackup, openAkkoord, openAfwijzen, zetMeldingenAan, vergrendel, kopieerAdres }) {
  const openAantal = (l) => (l.items || []).filter(i => !i.checked).length;
  const [afgerondOpen, setAfgerondOpen] = useState(false);
  const offertes = werkLijsten.filter(l => projectStatus(l) === "offerte" && !l.project.afgerond)
    .sort((a, b) => (a.project.offerte?.verstuurdOp || "").localeCompare(b.project.offerte?.verstuurdOp || ""));
  const aanvragen = werkLijsten.filter(l => projectStatus(l) === "aanvraag" && !l.project.afgerond)
    .sort((a, b) => (a.project.gestartOp || 0) - (b.project.gestartOp || 0));
  const stat = offerteStatistiek(werkLijsten);
  const projecten = werkLijsten.filter(l => l.project && !l.project.afgerond && !["offerte", "aanvraag"].includes(projectStatus(l)))
    .sort((a, b) => (a.project.draaidag || "9999").localeCompare(b.project.draaidag || "9999"));
  const afgerond = werkLijsten.filter(l => l.project?.afgerond);
  const gewoon = werkLijsten.filter(l => !l.project);
  return (
    <>
      <header style={S.header}>
        <Link href="/" aria-label="Terug naar overzicht" style={{ display: "flex", padding: 4 }}><ChevronLeft size={22} color={C.groen} /></Link>
        <h1 style={S.titel}>Taken</h1>
        {ik && <span style={{ fontSize: 12, color: C.muted }}>👋 {ik}</span>}
      </header>
      <main style={S.main}>
        {meldingen === "uit" && (
          <button onClick={zetMeldingenAan} style={{ ...S.kaart, ...S.rij, borderBottom: `1px solid ${C.rand}`, background: "#FFF8EC" }}>
            <Bell size={18} color={C.oranje} />
            <span style={{ flex: 1, fontSize: 14 }}><strong>Meldingen aanzetten</strong> op dit toestel, zodat herinneringen binnenkomen</span>
            <ChevronRight size={16} color={C.licht} />
          </button>
        )}

        <div style={S.kaart}>
          {Object.entries(SLIM).map(([id, v]) => {
            const Icoon = v.icoon;
            const n = aantal(id);
            return (
              <button key={id} style={S.rij} onClick={() => open({ soort: "slim", id })}>
                <Icoon size={19} color={v.kleur} />
                <span style={{ flex: 1, fontSize: 15 }}>{v.label}</span>
                {n > 0 && <span style={{ fontSize: 13, color: C.muted }}>{n}</span>}
                <ChevronRight size={16} color={C.licht} />
              </button>
            );
          })}
        </div>

        <p style={S.sectieKop}><Briefcase size={13} /> Werk {ik && <span style={{ fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>— alleen voor {ik}</span>}</p>
        {werkStaat === "geen-naam" && (
          <div style={{ ...S.kaart, padding: 16 }}>
            <p style={{ margin: 0, fontSize: 14 }}>Log uit en weer in en kies daarbij je naam — dan kun je een eigen werkruimte gebruiken.</p>
          </div>
        )}
        {werkStaat === "geen-pin" && (
          <button style={{ ...S.kaart, ...S.rij, borderBottom: `1px solid ${C.rand}` }} onClick={() => openPin("instellen")}>
            <KeyRound size={20} color={C.groen} />
            <span style={{ flex: 1 }}>
              <strong style={{ fontSize: 15 }}>Werkruimte instellen</strong>
              <span style={{ display: "block", fontSize: 13, color: C.muted, marginTop: 2 }}>Kies een eigen pincode. Alleen jij ziet daarna je werktaken — ook {ik === "Tessa" ? "Pepijn" : "Tessa"} niet.</span>
            </span>
            <ChevronRight size={16} color={C.licht} />
          </button>
        )}
        {werkStaat === "vergrendeld" && (
          <button style={{ ...S.kaart, ...S.rij, borderBottom: `1px solid ${C.rand}` }} onClick={() => openPin("ontgrendel")}>
            <Lock size={20} color={C.groen} />
            <span style={{ flex: 1 }}>
              <strong style={{ fontSize: 15 }}>Werkruimte ontgrendelen</strong>
              <span style={{ display: "block", fontSize: 13, color: C.muted, marginTop: 2 }}>Eén keer per toestel, daarna blijft hij 30 dagen open.</span>
            </span>
            <ChevronRight size={16} color={C.licht} />
          </button>
        )}
        {werkStaat === "open" && (
          <>
            <button onClick={openCijfers} style={{ ...S.kaart, ...S.rij, border: `1px solid ${C.rand}`, background: C.kaart, padding: "12px 14px", marginBottom: 10 }}>
              <span style={{ fontSize: 18 }}>📊</span>
              <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>Cijfers <span style={{ fontWeight: 400, color: C.muted }}>— omzet, scoringskans, winst, klanten</span></span>
              <ChevronRight size={16} color={C.licht} />
            </button>
            {/* Aanvragen: eerste telefoongesprek, offerte moet nog de deur uit */}
            <p style={{ ...S.sectieKop, marginTop: 4 }}>📞 Aanvragen</p>
            <div style={S.kaart}>
              <KlantGroepen sectie="aanvragen" items={aanvragen} klantVan={klantVan}
                samenvatting={(ls) => {
                  const d = ls.map(l => (l.items || []).find(i => i.aanvraagTaak && !i.checked)?.dueDate).filter(Boolean).sort()[0];
                  return `${ls.map(l => l.name).join(", ")}${d ? ` · eerste offerte ${datumKort(d).toLowerCase()}` : ""}`;
                }}
                render={(l) => {
                const klant = klantVan(l.project.klantId);
                const taak = (l.items || []).find(i => i.aanvraagTaak && !i.checked);
                const h = leesIntake(l.project.intake?.tekst || "", { vandaag: vandaagStr(), klanten: [] });
                return (
                  <button key={l.id} onClick={() => open({ soort: "lijst", ruimte: "werk", listId: l.id })} style={{ ...S.rij, alignItems: "flex-start" }}>
                    <span style={{ fontSize: 18 }}>📞</span>
                    <span style={{ flex: 1 }}>
                      <span style={{ display: "block", fontSize: 15 }}>{l.name}</span>
                      <span style={{ display: "block", fontSize: 12, color: C.muted, marginTop: 2 }}>
                        {klant && <span style={{ color: klant.kleur || C.groen, fontWeight: 700 }}>● {klant.naam} · </span>}
                        {taak ? `offerte uiterlijk ${datumKort(taak.dueDate).toLowerCase()}` : "offerte opstellen"}
                        {h.draaidag ? ` · draaien ${datumKort(h.draaidag).toLowerCase()}` : ""}
                      </span>
                    </span>
                    <ChevronRight size={16} color={C.licht} />
                  </button>
                );
              }} />
              <button style={{ ...S.rij, color: C.groen, borderBottom: "none" }} onClick={openAanvraag}>
                <Plus size={18} color={C.groen} /><span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>Nieuwe aanvraag — notities van het eerste gesprek</span>
              </button>
            </div>

            {/* Werkplanning: drukte deze week over alle projecten */}
            {(() => {
              const vd = vandaagStr();
              const x = new Date(`${vd}T12:00:00`); x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
              const ma = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
              const week = werkbelasting(werkLijsten, { vandaag: vd, van: ma, dagen: 5 });
              const waarsch = werkplanningWaarschuwingen(werkbelasting(werkLijsten, { vandaag: vd, dagen: 42 }));
              return (
                <button data-testid="werkplanning-knop" style={{ ...S.kaart, ...S.rij, width: "100%", marginBottom: 12, padding: "12px 14px", alignItems: "center" }} onClick={openWerkplanning}>
                  <span style={{ fontSize: 18 }}>📊</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 15, fontWeight: 700 }}>Werkplanning <span style={{ fontWeight: 400, color: C.muted, fontSize: 13 }}>— alle projecten</span></span>
                    <span style={{ display: "flex", gap: 8, marginTop: 4, fontSize: 12, color: C.muted }}>
                      {week.map(d => <span key={d.datum} style={{ opacity: d.datum < vd ? 0.45 : 1, fontWeight: d.datum === vd ? 700 : 400 }}>{DAGKORT[new Date(`${d.datum}T12:00:00`).getDay()]} {d.leeg ? "⚪" : DRUKTE[d.niveau].icoon}</span>)}
                    </span>
                    {waarsch.length > 0 && <span style={{ display: "block", fontSize: 12, color: C.oranje, fontWeight: 700, marginTop: 3 }}>⚠️ {waarsch.length} {waarsch.length === 1 ? "aandachtspunt" : "aandachtspunten"} de komende weken</span>}
                  </span>
                  <ChevronRight size={16} color={C.licht} />
                </button>
              );
            })()}

            {/* Afwezig: wie is er binnenkort (of nu) niet */}
            {komendeAfwezigheden(afwezigheden, vandaagStr(), 30).length > 0 && (
              <>
                <p style={{ ...S.sectieKop, marginTop: 4 }}>🏖️ Afwezig</p>
                <div style={S.kaart} data-testid="afwezig-overzicht">
                  {komendeAfwezigheden(afwezigheden, vandaagStr(), 30).slice(0, 5).map(a => {
                    const st = afwStatus(a, vandaagStr());
                    const k = a.klantId ? klantVan(a.klantId) : null;
                    return (
                      <button key={a.id} style={S.rij} onClick={() => openAfwezigheid()}>
                        <span style={{ fontSize: 17 }}>🏖️</span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: "block", fontSize: 15, fontWeight: 600 }}>{a.naam}{k ? <span style={{ color: k.kleur || C.muted }}> · ● {k.naam}</span> : ""}</span>
                          <span style={{ display: "block", fontSize: 12, color: C.muted }}>{periodeKort(a)} · <span style={{ color: st.k, fontWeight: 700 }}>{st.t}</span></span>
                        </span>
                        <ChevronRight size={16} color={C.licht} />
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* Offertes: verstuurd, wachten op akkoord — wekelijks navragen */}
            <p style={{ ...S.sectieKop, marginTop: 4 }}>📨 Offertes uitstaand
              {(stat.akkoord + stat.afgewezen) > 0 && (
                <span style={{ fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>
                  — {stat.scoringPct}% akkoord{stat.mediaanDagenTotAkkoord != null ? `, meestal na ${stat.mediaanDagenTotAkkoord} dagen` : ""}
                </span>
              )}
            </p>
            <div style={S.kaart}>
              <KlantGroepen sectie="offertes" items={offertes} klantVan={klantVan}
                samenvatting={(ls) => {
                  const som = ls.reduce((n, l) => n + (Number(l.project.offerte?.bedrag) || 0), 0);
                  const nav = ls.map(l => (l.items || []).find(i => i.offerteNavraag && !i.checked)?.dueDate).filter(Boolean).sort()[0];
                  return `${som ? `${euro(som)} uitstaand` : ls.map(l => l.name).join(", ")}${nav ? ` · ${nav <= vandaagStr() ? "⚠️ " : ""}eerst navragen ${datumKort(nav).toLowerCase()}` : ""}`;
                }}
                render={(l) => {
                const o = l.project.offerte || {};
                const dagen = o.verstuurdOp ? dagenTussen(o.verstuurdOp, vandaagStr()) : 0;
                const navraag = (l.items || []).find(i => i.offerteNavraag && !i.checked);
                const klant = klantVan(l.project.klantId);
                return (
                  <div key={l.id} style={{ padding: "12px 14px", borderBottom: "1px solid #F3EEE3" }}>
                    <button onClick={() => open({ soort: "lijst", ruimte: "werk", listId: l.id })} style={{ background: "none", border: "none", padding: 0, textAlign: "left", width: "100%", cursor: "pointer", fontFamily: "inherit", color: "inherit" }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 15, flex: 1 }}>{l.name}</span>
                        <span style={{ fontSize: 11, fontWeight: 700, color: C.oranje, background: "#FCF1DE", borderRadius: 999, padding: "2px 8px", whiteSpace: "nowrap" }}>⏳ Wacht op reactie</span>
                      </span>
                      <span style={{ display: "block", fontSize: 12, color: C.muted, marginTop: 2 }}>
                        {klant && <span style={{ color: klant.kleur || C.groen, fontWeight: 700 }}>● {klant.naam} · </span>}
                        verstuurd {dagen === 0 ? "vandaag" : `${dagen} ${dagen === 1 ? "dag" : "dagen"} geleden`}
                        {openVersies(l.project).length > 1 ? ` · ${openVersies(l.project).length} opties: ${openVersies(l.project).map(v => (v.bedrag != null ? euro(v.bedrag) : "—")).join(" / ")}` : o.bedrag ? ` · ${euro(o.bedrag)}` : ""}
                        {navraag ? ` · navragen ${datumKort(navraag.dueDate).toLowerCase()}` : ""}
                      </span>
                    </button>
                    <div style={{ display: "flex", gap: 6, marginTop: 8, alignItems: "center" }}>
                      <span style={{ fontSize: 12, color: C.muted, flex: 1, minWidth: 0 }}>Reactie binnen?</span>
                      <button style={{ ...S.chip(false), padding: "5px 11px", fontSize: 13, color: C.groen }} onClick={() => openAkkoord(l.id)}>👍 Akkoord</button>
                      <button style={{ ...S.chip(false), padding: "5px 11px", fontSize: 13 }} onClick={() => openAfwijzen(l.id)}>✕ Afgewezen</button>
                    </div>
                  </div>
                );
              }} />
              <button style={{ ...S.rij, color: C.groen, borderBottom: "none" }} onClick={openOfferte}>
                <Plus size={18} color={C.groen} /><span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>Offerte verstuurd — herinner me wekelijks</span>
              </button>
            </div>

            {/* Projecten (uit een sjabloon) — op volgorde van draaidag */}
            <p style={{ ...S.sectieKop, marginTop: 4 }}>🎬 Projecten</p>
            <div style={S.kaart}>
              <KlantGroepen sectie="projecten" items={projecten} klantVan={klantVan}
                samenvatting={(ls) => {
                  const d = ls.map(l => l.project.draaidag).filter(Boolean).sort().find(x => x >= vandaagStr()) || ls.map(l => l.project.draaidag).filter(Boolean).sort()[0];
                  return `${ls.map(l => l.name).join(", ")}${d ? ` · draaidag ${datumKort(d).toLowerCase()}` : ""}`;
                }}
                render={(l) => {
                const vg = projectVoortgang(l);
                const klaar = vg.reduce((n, f) => n + f.klaar, 0), totaal = vg.reduce((n, f) => n + f.totaal, 0);
                const klant = klantVan(l.project.klantId);
                return (
                  <button key={l.id} style={S.rij} onClick={() => open({ soort: "lijst", ruimte: "werk", listId: l.id })}>
                    <span style={{ fontSize: 18, width: 22, textAlign: "center" }}>{l.icon || "🎬"}</span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", fontSize: 15 }}>{l.name}</span>
                      {/* draaidag kan ontbreken bij een (oud) project zonder datum */}
                      <span style={{ display: "block", fontSize: 12, color: C.muted, marginTop: 2 }}>
                        {klant && <span style={{ color: klant.kleur || C.groen, fontWeight: 700 }}>● {klant.naam} · </span>}
                        {l.project.draaidag ? `Draaidag ${datumKort(l.project.draaidag)}` : "Nog geen draaidag"}{l.project.opdrachtVia ? ` · via ${l.project.opdrachtVia}` : ""} · {klaar}/{totaal} klaar
                      </span>
                      <span style={{ display: "flex", gap: 3, marginTop: 6 }}>
                        {vg.map(f => (
                          <span key={f.id} title={`${f.label}: ${f.klaar}/${f.totaal}`} style={{ flex: Math.max(1, f.totaal), height: 4, borderRadius: 4, background: "#EFE9DC", overflow: "hidden" }}>
                            <span style={{ display: "block", height: "100%", width: `${f.totaal ? (100 * f.klaar) / f.totaal : 0}%`, background: C.groen }} />
                          </span>
                        ))}
                      </span>
                    </span>
                    <ChevronRight size={16} color={C.licht} />
                  </button>
                );
              }} />
              <button style={{ ...S.rij, color: C.groen }} onClick={() => openNieuwProject(null)}>
                <Plus size={18} color={C.groen} /><span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>Nieuw project uit sjabloon</span>
              </button>
              <button style={{ ...S.rij, color: C.groen }} onClick={openLosProject}>
                <Plus size={18} color={C.groen} /><span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>Los project <span style={{ fontWeight: 400, color: C.muted }}>— offerte niet door mij</span></span>
              </button>
              <button style={{ ...S.rij, borderBottom: "none" }} onClick={openSjablonen}>
                <span style={{ fontSize: 16, width: 18, textAlign: "center" }}>📐</span>
                <span style={{ flex: 1, fontSize: 14 }}>Sjablonen beheren</span>
                <ChevronRight size={16} color={C.licht} />
              </button>
            </div>

            <p style={{ ...S.sectieKop, marginTop: 4 }}>📋 Werklijsten</p>
            <div style={S.kaart}>
              {gewoon.map(l => (
                <button key={l.id} style={S.rij} onClick={() => open({ soort: "lijst", ruimte: "werk", listId: l.id })}>
                  <span style={{ fontSize: 18, width: 22, textAlign: "center" }}>{l.icon || "💼"}</span>
                  <span style={{ flex: 1, fontSize: 15 }}>{l.name}</span>
                  {openAantal(l) > 0 && <span style={{ fontSize: 13, color: C.muted }}>{openAantal(l)}</span>}
                  <ChevronRight size={16} color={C.licht} />
                </button>
              ))}
              <button style={{ ...S.rij, color: C.groen }} onClick={() => nieuweLijst("werk")}>
                <Plus size={18} color={C.groen} /><span style={{ fontSize: 14, fontWeight: 600 }}>Nieuwe werklijst</span>
              </button>
            </div>
            {afgerond.length > 0 && (
              <>
                <button onClick={() => setAfgerondOpen(!afgerondOpen)} style={{ ...S.sectieKop, background: "none", border: "none", cursor: "pointer", padding: 0, fontFamily: "inherit" }}>
                  <ChevronDown size={14} style={{ transform: afgerondOpen ? "none" : "rotate(-90deg)" }} /> Afgeronde projecten · {afgerond.length}
                </button>
                {afgerondOpen && (
                  <div style={S.kaart}>
                    <KlantGroepen sectie="afgerond" items={afgerond} klantVan={klantVan}
                      samenvatting={(ls) => `${ls.filter(l => projectStatus(l) !== "afgewezen").length} gedaan · ${ls.filter(l => projectStatus(l) === "afgewezen").length} afgewezen`}
                      render={(l) => (
                      <button key={l.id} style={S.rij} onClick={() => open({ soort: "lijst", ruimte: "werk", listId: l.id })}>
                        <span style={{ fontSize: 18, width: 22, textAlign: "center", opacity: 0.6 }}>{l.icon || "🎬"}</span>
                        <span style={{ flex: 1, fontSize: 14, color: C.muted }}>{l.name} · {projectStatus(l) === "afgewezen" ? "✕ offerte afgewezen" : l.project.draaidag ? datumKort(l.project.draaidag) : "afgerond"}</span>
                        <ChevronRight size={16} color={C.licht} />
                      </button>
                    )} />
                  </div>
                )}
              </>
            )}

            {/* Het persoonlijke e-mailadres staat bewust hier, op het overzicht:
                zo is het altijd met één tik terug te vinden en te kopiëren. */}
            <div style={{ ...S.kaart, padding: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Mail size={18} color={C.groen} />
                <strong style={{ flex: 1, fontSize: 15 }}>Taak via e-mail</strong>
                <button style={{ ...S.chip(false), padding: "5px 10px" }} onClick={openMail}>Instellingen</button>
              </div>
              {mailInfo?.adres ? (
                <>
                  <button onClick={kopieerAdres} title="Kopieer adres" style={{ marginTop: 10, width: "100%", display: "flex", alignItems: "center", gap: 8, background: C.bg, border: `1px dashed ${C.rand2}`, borderRadius: 10, padding: "10px 12px", cursor: "pointer", fontFamily: "inherit" }}>
                    <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: C.groen, wordBreak: "break-all", textAlign: "left" }}>{mailInfo.adres}</span>
                    <Copy size={16} color={C.muted} />
                  </button>
                  <p style={S.hint}>
                    Stuur of forward een mail hierheen: het onderwerp wordt de taak (een datum erin, zoals "vrijdag offerte", wordt herkend).
                    {!mailInfo.webhookIngericht && " ⚠️ Ontvangen staat nog niet aan — zie Instellingen."}
                    {mailInfo.webhookIngericht && !(mailInfo.toegestaneAfzenders || []).length && " ⚠️ Geef bij Instellingen nog op vanaf welke adressen je mailt."}
                  </p>
                </>
              ) : (
                <p style={S.hint}>{mailInfo && !mailInfo.domein ? "Nog één stap: vul bij Instellingen het ontvangstdomein van Resend in, dan verschijnt hier je adres." : "Adres laden…"}</p>
              )}
            </div>

            <div style={S.kaart}>
              <button style={S.rij} onClick={openKlanten}>
                <Tag size={18} color={C.groen} />
                <span style={{ flex: 1, fontSize: 15 }}>Klanten & projecten</span>
                <span style={{ fontSize: 13, color: C.muted }}>{klanten.length || ""}</span>
                <ChevronRight size={16} color={C.licht} />
              </button>
              <button style={S.rij} onClick={() => openAfwezigheid()}>
                <span style={{ fontSize: 17, width: 18, textAlign: "center" }}>🏖️</span>
                <span style={{ flex: 1, fontSize: 15 }}>Afwezigheid (vakanties)</span>
                <span style={{ fontSize: 13, color: C.muted }}>{komendeAfwezigheden(afwezigheden, vandaagStr(), 365).length || ""}</span>
                <ChevronRight size={16} color={C.licht} />
              </button>
              <button style={S.rij} onClick={openBackup}>
                <span style={{ fontSize: 17, width: 18, textAlign: "center" }}>💾</span>
                <span style={{ flex: 1, fontSize: 15 }}>Back-up</span>
                <span style={{ fontSize: 12, color: C.muted }}>dagelijks automatisch</span>
                <ChevronRight size={16} color={C.licht} />
              </button>
              <button style={S.rij} onClick={() => openPin("wijzig")}>
                <KeyRound size={18} color={C.groen} />
                <span style={{ flex: 1, fontSize: 15 }}>Pincode wijzigen</span>
                <ChevronRight size={16} color={C.licht} />
              </button>
              <button style={{ ...S.rij, borderBottom: "none" }} onClick={vergrendel}>
                <Lock size={18} color={C.groen} />
                <span style={{ flex: 1, fontSize: 15 }}>Vergrendelen op dit toestel</span>
              </button>
            </div>
          </>
        )}

        <p style={S.sectieKop}><Home size={13} /> Thuis <span style={{ fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>— gedeeld met het huishouden</span></p>
        <div style={S.kaart}>
          {thuisLijsten.map(l => (
            <button key={l.id} style={S.rij} onClick={() => open({ soort: "lijst", ruimte: "thuis", listId: l.id })}>
              <span style={{ fontSize: 18, width: 22, textAlign: "center" }}>{l.icon || "📋"}</span>
              <span style={{ flex: 1, fontSize: 15 }}>{l.name}</span>
              {openAantal(l) > 0 && <span style={{ fontSize: 13, color: C.muted }}>{openAantal(l)}</span>}
              <ChevronRight size={16} color={C.licht} />
            </button>
          ))}
          <button style={{ ...S.rij, color: C.groen }} onClick={() => nieuweLijst("thuis")}>
            <Plus size={18} color={C.groen} /><span style={{ fontSize: 14, fontWeight: 600 }}>Nieuwe thuislijst</span>
          </button>
        </div>

        <p style={S.sectieKop}>Overzetten</p>
        <div style={S.kaart}>
          <button style={S.rij} onClick={openRecent}>
            <span style={{ fontSize: 17, width: 18, textAlign: "center" }}>↩️</span>
            <span style={{ flex: 1 }}>
              <span style={{ fontSize: 15 }}>Recent afgevinkt</span>
              <span style={{ display: "block", fontSize: 12, color: C.muted, marginTop: 2 }}>Per ongeluk afgevinkt? Zet het hier terug (laatste 14 dagen)</span>
            </span>
            {recentAantal > 0 && <span style={{ fontSize: 13, color: C.muted }}>{recentAantal}</span>}
            <ChevronRight size={16} color={C.licht} />
          </button>
          <button style={{ ...S.rij, borderBottom: "none" }} onClick={openImport}>
            <Upload size={18} color={C.groen} />
            <span style={{ flex: 1 }}>
              <span style={{ fontSize: 15 }}>Taken plakken / importeren</span>
              <span style={{ display: "block", fontSize: 12, color: C.muted, marginTop: 2 }}>Bijvoorbeeld uit Microsoft To Do, Notities of een e-mail</span>
            </span>
            <ChevronRight size={16} color={C.licht} />
          </button>
        </div>

        {status && !status.herinneringenOpTijd && (
          <p style={{ ...S.hint, margin: "8px 4px" }}>
            ℹ️ Herinneringen op een exact tijdstip zijn op deze deployment nog niet ingericht (QStash). Tot die tijd krijg je elke ochtend één melding met de taken van vandaag.
          </p>
        )}
      </main>
    </>
  );
}

// ════════════════════════════════════════════════════════════════════
// TAAKREGEL + INVOERBALK (gedeeld door lijst- en slimme weergaven)
// ════════════════════════════════════════════════════════════════════
export function TaakRegel({ item, lijst, ruimte, toonLijst, klant, vink, ster, open, extraKnop }) {
  const verlopen = !item.checked && planDatum(item) && planDatum(item) < vandaagStr();
  const stappen = item.substappen || [];
  const meta = [];
  if (toonLijst) meta.push(<span key="l">{ruimte === "werk" ? "💼" : "🏠"} {lijst.name}</span>);
  if (item.mijnDag === vandaagStr() && !toonLijst) meta.push(<span key="md">☀️ Mijn dag</span>);
  if (item.ooit && !item.dueDate && !item.herinnering && !item.checked && item.mijnDag !== vandaagStr()) meta.push(<span key="o">☕ als er tijd is</span>);
  if (item.dueDate) meta.push(<span key="d" style={{ color: verlopen ? C.rood : undefined, fontWeight: verlopen ? 700 : 400 }}>📅 {datumKort(item.dueDate)}</span>);
  if (item.herinnering) meta.push(<span key="h">🔔 {herinneringKort(item.herinnering)}</span>);
  if (normaliseerHerhaling(item.herhaling)) meta.push(<span key="r">🔁 {herhalingLabel(item.herhaling)}</span>);
  if (stappen.length) meta.push(<span key="s">{stappen.filter(s => s.afgevinkt).length}/{stappen.length} stappen</span>);
  if (klant) meta.push(<span key="k" style={{ color: klant.kleur || C.groen, fontWeight: 700 }}>● {klant.naam}</span>);
  if (item.assignedTo) meta.push(<span key="a">👤 {item.assignedTo}</span>);
  if (item.callId) meta.push(<span key="c" title="Uit een call">📞</span>);
  if (item.note) meta.push(<span key="n">📝</span>);
  const bez = (item.bezetting || []).filter(b => b.naam);
  if (bez.length) {
    const ok = bez.filter(b => b.status === "bevestigd").length;
    meta.push(<span key="b" style={{ color: ok === bez.length ? C.groen : C.oranje, fontWeight: 700 }}>👥 {ok}/{bez.length} bevestigd</span>);
  }
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 12px", borderBottom: "1px solid #F3EEE3", background: C.kaart }}>
      <button onClick={vink} aria-label={item.checked ? "Markeer als niet gedaan" : "Markeer als gedaan"}
        style={{ width: 24, height: 24, minWidth: 24, borderRadius: 999, border: `2px solid ${item.checked ? C.groen : "#CFC6B4"}`, background: item.checked ? C.groen : "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
        {item.checked && <Check size={14} color="#FAF6F0" strokeWidth={3} />}
      </button>
      <button onClick={open} style={{ flex: 1, minWidth: 0, background: "none", border: "none", textAlign: "left", cursor: "pointer", padding: 0, fontFamily: "inherit", color: "inherit" }}>
        <span style={{ display: "block", fontSize: 15, lineHeight: 1.3, color: item.checked ? C.licht : C.tekst, textDecoration: item.checked ? "line-through" : "none", wordBreak: "break-word" }}>
          {SOORTEN[item.soort] && item.soort !== "taak" && <span title={SOORTEN[item.soort].label} style={{ marginRight: 5 }}>{SOORTEN[item.soort].icon}</span>}{item.name}
        </span>
        {meta.length > 0 && (
          <span style={{ display: "flex", flexWrap: "wrap", gap: "2px 10px", fontSize: 12, color: C.muted, marginTop: 3 }}>{meta}</span>
        )}
      </button>
      {extraKnop}
      <button onClick={ster} aria-label={item.belangrijk ? "Niet meer belangrijk" : "Markeer als belangrijk"} style={{ background: "none", border: "none", cursor: "pointer", padding: 4, display: "flex" }}>
        <Star size={18} color={item.belangrijk ? C.terra : "#D8D0BF"} fill={item.belangrijk ? C.terra : "none"} />
      </button>
    </div>
  );
}

// Invoerbalk onderaan: Enter = snel toevoegen (met datumherkenning in de
// tekst). De + opent een klein paneel: waar komt de taak, voor wanneer,
// eventueel een notitie. De 🎤 zet ingesproken tekst om in een taak.
export function InvoerBalk({ placeholder, voegToe, chronoRef, boven = null, doelen = [], standaardDoel = null, basisExtra = {}, voegToeNaar = null, vandaag, klanten = [] }) {
  const [tekst, setTekst] = useState("");
  const [paneel, setPaneel] = useState(null); // { doel, fase, wanneer, datum, tijd, notitie }
  const [luistert, setLuistert] = useState(false);
  const [spraakHint, setSpraakHint] = useState(null);
  const herkenRef = useRef(null);
  const invoerRef = useRef(null);
  const dag0 = vandaag || vandaagStr();
  // Werk: "morgen" op vrijdag = maandag. Thuis: gewoon morgen.
  const morgenVoor = (ruimte) => (ruimte === "werk" ? volgendeWerkdag(dag0) : plusDagen(dag0, 1));
  // Meerdere taken in één keer ("taak … taak …")?
  const [weg, setWeg] = useState([]);
  const alleMeer = splitsTaken(tekst);
  const meer = alleMeer.map((t, i) => ({ i, t, v: ontleedSnelleInvoer(t, chronoRef.current, new Date()) })).filter(x => !weg.includes(x.i));
  const voorbeeld = !alleMeer.length && tekst.trim().length > 2 ? ontleedSnelleInvoer(tekst, chronoRef.current, new Date()) : null;
  const chips = [];
  if (alleMeer.length && !paneel) chips.push(`🗂️ ${meer.length} taken herkend`);
  if (!paneel) {
    if (voorbeeld?.herinnering) chips.push(`🔔 ${herinneringKort(voorbeeld.herinnering)}`);
    else if (voorbeeld?.dueDate) chips.push(`📅 ${datumKort(voorbeeld.dueDate)}`);
  }
  if (voorbeeld?.herhaling) chips.push(`🔁 ${herhalingLabel(voorbeeld.herhaling)}`);
  if (voorbeeld?.ooit) chips.push("☕ Als er tijd is");
  if (voorbeeld?.belangrijk) chips.push("⭐ Belangrijk");
  const kanUitklappen = !!voegToeNaar && doelen.length > 0;
  const sleutel = (d) => (d ? `${d.ruimte}:${d.listId}` : "");
  const doelLijst = paneel ? doelen.find(d => sleutel(d) === paneel.doel) : null;
  const isProjectDoel = !!doelLijst?.lopendProject;

  function prefill(t) {
    const v = t.trim().length > 2 && !splitsTaken(t).length ? ontleedSnelleInvoer(t, chronoRef.current, new Date()) : null;
    const datum = v?.dueDate || basisExtra.dueDate || null;
    const tijd = v?.herinnering ? v.herinnering.slice(11, 16) : "";
    const start = standaardDoel && doelen.some(d => sleutel(d) === sleutel(standaardDoel)) ? standaardDoel : doelen[0];
    return {
      doel: sleutel(start), fase: standaardDoel?.fase || "pre", klantId: basisExtra.klantId || "",
      wanneer: v?.ooit || (basisExtra.ooit && !v?.dueDate) ? "ooit" : !datum ? "geen" : datum === dag0 ? "vandaag" : datum === morgenVoor(start?.ruimte) ? "morgen" : "datum",
      datum: datum || "", tijd, notitie: "",
    };
  }
  function openPaneel(t = tekst) { setPaneel(prefill(t)); }
  function sluitPaneel() { setPaneel(null); }

  function verstuur() {
    if (!tekst.trim()) return;
    if (alleMeer.length) {
      if (!meer.length) return;
      if (paneel && kanUitklappen) {
        const d = doelLijst || doelen[0];
        const datum = paneel.wanneer === "vandaag" ? dag0 : paneel.wanneer === "morgen" ? morgenVoor(d.ruimte) : paneel.wanneer === "datum" ? (paneel.datum || null) : null;
        meer.forEach(({ t, v }) => {
          // Een datum/tijd die je bij de taak zelf zegt, gaat vóór de keuze in het paneel.
          const ooit = !v.dueDate && !v.herinnering && (v.ooit || paneel.wanneer === "ooit");
          const dueDate = ooit ? null : v.dueDate || datum || (paneel.tijd ? dag0 : null);
          const herinnering = ooit ? null : v.herinnering || (dueDate && paneel.tijd ? `${dueDate}T${paneel.tijd}` : null);
          const extra = { ...basisExtra, dueDate, herinnering, ...(ooit ? { ooit: true, mijnDag: null } : {}) };
          if (!ooit) delete extra.ooit;
          if (v.herhaling) extra.herhaling = v.herhaling;
          if (v.belangrijk) extra.belangrijk = true;
          if (paneel.notitie.trim()) extra.note = paneel.notitie.trim();
          if (d.lopendProject) extra.category = paneel.fase;
          delete extra.klantId;
          if (d.ruimte === "werk" && d.groep !== "project" && paneel.klantId) extra.klantId = paneel.klantId;
          const titel = (v.titel || t).trim();
          voegToeNaar(d.ruimte, d.listId, titel.charAt(0).toUpperCase() + titel.slice(1), extra, `${d.label} (${meer.length} taken)`);
        });
        setPaneel(null);
      } else {
        meer.forEach(({ t }) => voegToe(t));
      }
      setTekst(""); setWeg([]);
      return;
    }
    if (paneel && kanUitklappen) {
      const d = doelLijst || doelen[0];
      const datum = paneel.wanneer === "vandaag" ? dag0 : paneel.wanneer === "morgen" ? morgenVoor(d.ruimte) : paneel.wanneer === "datum" ? (paneel.datum || null) : null;
      const ooit = paneel.wanneer === "ooit";
      const dueDate = ooit ? null : datum || (paneel.tijd ? dag0 : null);
      const titel = (voorbeeld?.titel || tekst).trim();
      const extra = { ...basisExtra, dueDate, herinnering: dueDate && paneel.tijd ? `${dueDate}T${paneel.tijd}` : null, ...(ooit ? { ooit: true, mijnDag: null } : {}) };
      if (!ooit) delete extra.ooit;
      if (voorbeeld?.herhaling) extra.herhaling = voorbeeld.herhaling;
      if (voorbeeld?.belangrijk) extra.belangrijk = true;
      if (paneel.notitie.trim()) extra.note = paneel.notitie.trim();
      if (d.lopendProject) extra.category = paneel.fase;
      delete extra.klantId;
      // Losse werktaak: klant uit het paneel (algemene taak voor die klant).
      // Projecttaak: de klant van het project (zie voegToeNaar).
      if (d.ruimte === "werk" && d.groep !== "project" && paneel.klantId) extra.klantId = paneel.klantId;
      voegToeNaar(d.ruimte, d.listId, titel.charAt(0).toUpperCase() + titel.slice(1), extra, d.label);
      setPaneel(null);
    } else {
      voegToe(tekst);
    }
    setTekst("");
  }

  // ── Spraak → tekst (Web Speech API; op iPhone via Safari) ──────────
  function spraak() {
    if (luistert) { try { herkenRef.current?.stop(); } catch { /* al gestopt */ } return; }
    const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) { setSpraakHint("geen"); invoerRef.current?.focus(); return; }
    setSpraakHint(null);
    const basis = tekst.trim() ? tekst.trim() + " " : "";
    let gehoord = "";
    let r;
    try { r = new SR(); } catch { setSpraakHint("geen"); invoerRef.current?.focus(); return; }
    // Doorlopend luisteren, zodat je meerdere taken achter elkaar kunt
    // inspreken ("taak … taak …"). Na 3 s stilte stopt hij vanzelf.
    r.lang = "nl-NL"; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
    let stilte = null;
    const wachtOpStilte = () => { clearTimeout(stilte); stilte = setTimeout(() => { try { r.stop(); } catch { /* al gestopt */ } }, 3000); };
    wachtOpStilte();
    r.onresult = (e) => {
      wachtOpStilte();
      const stukken = [];
      for (let i = 0; i < e.results.length; i++) {
        const st = e.results[i][0].transcript.trim();
        if (st && st !== stukken[stukken.length - 1]) stukken.push(st); // Safari herhaalt soms een stuk
      }
      const t = stukken.join(" ");
      gehoord = t.trim();
      const zin = basis + gehoord;
      setTekst(zin.charAt(0).toUpperCase() + zin.slice(1));
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setSpraakHint("geweigerd");
      else if (e.error === "no-speech") setSpraakHint("stil");
      else if (e.error !== "aborted") setSpraakHint("fout");
    };
    r.onend = () => {
      clearTimeout(stilte);
      setLuistert(false); herkenRef.current = null;
      if (gehoord && kanUitklappen) { const zin = basis + gehoord; setPaneel(p => p || prefill(zin)); }
    };
    herkenRef.current = r;
    setLuistert(true);
    try { r.start(); } catch { setLuistert(false); setSpraakHint("fout"); }
  }
  useEffect(() => () => { try { herkenRef.current?.abort(); } catch { /* niets */ } }, []);

  const HINTS = {
    geen: "Inspreken kan hier niet rechtstreeks. Tik op de 🎤 rechtsonder op je iPhone-toetsenbord om in te spreken.",
    geweigerd: "Geen toegang tot de microfoon. Zet 'Microfoon' en 'Spraakherkenning' aan voor Safari in Instellingen › Apps › Safari, of gebruik de 🎤 op het toetsenbord.",
    stil: "Ik hoorde niets — tik nog eens op de 🎤 en spreek je taak in. Meerdere taken? Zeg 'taak' vóór elke taak.",
    fout: "Inspreken lukte niet. Probeer opnieuw, of gebruik de 🎤 op je toetsenbord.",
  };
  const klein = { ...S.chip(false), padding: "5px 10px", fontSize: 12 };
  const kleinAan = (aan) => ({ ...S.chip(aan), padding: "5px 10px", fontSize: 12 });
  const veld = { border: `1px solid ${C.rand2}`, borderRadius: 10, padding: "7px 9px", fontSize: 16, fontFamily: "inherit", background: C.bg, color: C.tekst, minWidth: 0 };

  return (
    <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, padding: "10px 16px 24px", background: `linear-gradient(180deg, rgba(250,246,240,0) 0%, ${C.bg} 30%)`, zIndex: 20 }}>
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        {!paneel && boven}
        {spraakHint && (
          <div style={{ display: "flex", gap: 8, alignItems: "flex-start", background: "#FFF4E5", border: "1px solid #F1D3A8", borderRadius: 12, padding: "8px 10px", marginBottom: 6, fontSize: 13, color: C.tekst }}>
            <span style={{ flex: 1 }}>{HINTS[spraakHint]}</span>
            <button onClick={() => setSpraakHint(null)} aria-label="Sluiten" style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex" }}><X size={16} color={C.muted} /></button>
          </div>
        )}
        {paneel && kanUitklappen && (
          <div data-testid="invoer-paneel" style={{ background: C.kaart, border: `1px solid ${C.rand2}`, borderRadius: 16, padding: 12, marginBottom: 8, boxShadow: "0 6px 18px rgba(45,42,38,.10)", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, boxSizing: "border-box", width: "100%", maxWidth: "100%", overflow: "hidden", maxHeight: "70vh", overflowY: "auto" }}>
            {alleMeer.length > 0 && (
              <div data-testid="meer-taken" style={{ background: "#2D4A3E0D", borderRadius: 12, padding: "8px 10px" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: C.groen, marginBottom: 4 }}>🗂️ {meer.length} taken herkend</div>
                {meer.map(({ i, t, v }) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", borderTop: "1px solid #EAE3D4" }}>
                    <span style={{ flex: 1, minWidth: 0, fontSize: 14 }}>{v.titel || t}</span>
                    {(v.herinnering || v.dueDate) && <span style={{ fontSize: 11, color: C.groen, fontWeight: 600, whiteSpace: "nowrap" }}>{v.herinnering ? `🔔 ${herinneringKort(v.herinnering)}` : `📅 ${datumKort(v.dueDate)}`}</span>}
                    <button aria-label={`${t} weghalen`} onClick={() => setWeg(w => [...w, i])} style={{ background: "none", border: "none", cursor: "pointer", padding: 2, display: "flex" }}><X size={14} color={C.licht} /></button>
                  </div>
                ))}
                <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>Waar en wanneer hieronder gelden voor alle taken; een datum die je bij een taak zelf zegt, gaat voor.</div>
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12, color: C.muted, width: 58, flexShrink: 0 }}>Waar</span>
              <select aria-label="Lijst" value={paneel.doel} onChange={e => setPaneel(p => ({ ...p, doel: e.target.value }))} style={{ ...veld, flex: 1, width: 0, minWidth: 0, textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap", WebkitAppearance: "none", appearance: "none", paddingRight: 28, backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%238C8576' stroke-width='1.6'/%3E%3C/svg%3E\")", backgroundRepeat: "no-repeat", backgroundPosition: "right 10px center" }}>
                {[["werk", "💼 Werk — losse taken"], ["project", "🎬 Projecten"], ["thuis", "🏠 Thuis"]].map(([r, kop]) => {
                  const groep = doelen.filter(d => (d.groep || d.ruimte) === r);
                  if (!groep.length) return null;
                  return (
                    <optgroup key={r} label={kop}>
                      {groep.map(d => <option key={sleutel(d)} value={sleutel(d)}>{d.label}</option>)}
                    </optgroup>
                  );
                })}
              </select>
              <button onClick={sluitPaneel} aria-label="Paneel sluiten" style={{ background: "none", border: "none", cursor: "pointer", padding: 2, display: "flex" }}><X size={18} color={C.muted} /></button>
            </div>
            {isProjectDoel && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 12, color: C.muted, width: 58, flexShrink: 0 }}>Fase</span>
                <div style={{ display: "flex", gap: 6, overflowX: "auto", flex: 1, minWidth: 0 }}>
                  {FASES.map(f => <button key={f.id} style={kleinAan(paneel.fase === f.id)} onClick={() => setPaneel(p => ({ ...p, fase: f.id }))}>{f.icon} {f.label}</button>)}
                </div>
              </div>
            )}
            {doelLijst?.ruimte === "werk" && doelLijst?.groep !== "project" && klanten.length > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 12, color: C.muted, width: 58, flexShrink: 0 }}>Klant</span>
                <select aria-label="Klant" value={paneel.klantId} onChange={e => setPaneel(p => ({ ...p, klantId: e.target.value }))} style={{ ...veld, flex: 1, width: 0, minWidth: 0, textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap", WebkitAppearance: "none", appearance: "none", paddingRight: 28, backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%238C8576' stroke-width='1.6'/%3E%3C/svg%3E\")", backgroundRepeat: "no-repeat", backgroundPosition: "right 10px center" }}>
                  <option value="">Geen klant</option>
                  {klanten.map(k => <option key={k.id} value={k.id}>● {k.naam} (algemeen)</option>)}
                </select>
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12, color: C.muted, width: 58, flexShrink: 0 }}>Wanneer</span>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", flex: 1, minWidth: 0 }}>
                {[["geen", "Geen"], ["vandaag", "Vandaag"], ["morgen", (doelLijst?.ruimte === "werk" && morgenVoor("werk") !== plusDagen(dag0, 1)) ? "Maandag" : "Morgen"], ["ooit", "☕ Als er tijd is"]].map(([k, l]) => (
                  <button key={k} style={kleinAan(paneel.wanneer === k)} onClick={() => setPaneel(p => ({ ...p, wanneer: k, ...(k === "geen" || k === "ooit" ? { tijd: "" } : {}) }))}>{l}</button>
                ))}
                <label style={{ ...kleinAan(paneel.wanneer === "datum"), display: "flex", alignItems: "center", gap: 4, position: "relative" }}>
                  📅 {paneel.wanneer === "datum" && paneel.datum ? datumKort(paneel.datum) : "Datum…"}
                  <input type="date" aria-label="Datum" value={paneel.datum || ""} min={dag0}
                    onChange={e => setPaneel(p => ({ ...p, datum: e.target.value, wanneer: e.target.value ? "datum" : "geen" }))}
                    style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", cursor: "pointer" }} />
                </label>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12, color: C.muted, width: 58, flexShrink: 0 }}>Herinner</span>
              <input type="time" aria-label="Tijd herinnering" value={paneel.tijd} onChange={e => setPaneel(p => ({ ...p, tijd: e.target.value, ...(p.wanneer === "geen" && e.target.value ? { wanneer: "vandaag" } : {}) }))} style={{ ...veld, width: 104, minHeight: 38, boxSizing: "border-box" }} />
              {paneel.tijd ? <button style={klein} onClick={() => setPaneel(p => ({ ...p, tijd: "" }))}>Geen</button> : <span style={{ fontSize: 12, color: C.muted, flex: 1, minWidth: 0 }}>optioneel — met melding</span>}
            </div>
            <textarea aria-label="Notitie" value={paneel.notitie} onChange={e => setPaneel(p => ({ ...p, notitie: e.target.value }))} placeholder="Notitie (optioneel)" rows={2}
              style={{ ...veld, resize: "vertical", width: "100%", boxSizing: "border-box" }} />
            <button onClick={verstuur} disabled={!tekst.trim()} style={{ ...S.knop(), opacity: tekst.trim() ? 1 : 0.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>
              {alleMeer.length ? `${meer.length} taken toevoegen` : "Toevoegen"}
            </button>
          </div>
        )}
        {chips.length > 0 && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
            {chips.map(c => <span key={c} style={{ fontSize: 12, background: "#2D4A3E14", color: C.groen, borderRadius: 999, padding: "4px 10px", fontWeight: 600 }}>{c}</span>)}
            {voorbeeld?.titel && <span style={{ fontSize: 12, color: C.muted, padding: "4px 2px" }}>→ "{voorbeeld.titel}"</span>}
            {alleMeer.length > 0 && <span style={{ fontSize: 12, color: C.muted, padding: "4px 2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" }}>→ {meer.map(x => x.v.titel || x.t).join(" · ")}</span>}
          </div>
        )}
        <form onSubmit={e => { e.preventDefault(); verstuur(); }} style={{ display: "flex", gap: 6, background: C.kaart, border: `1px solid ${luistert ? C.rood : C.rand2}`, borderRadius: 16, padding: 6, boxShadow: "0 6px 18px rgba(45,42,38,.08)" }}>
          <input ref={invoerRef} value={tekst} onChange={e => { setTekst(e.target.value); setWeg([]); }} placeholder={luistert ? "Ik luister…" : placeholder} aria-label="Taak toevoegen"
            style={{ flex: 1, border: "none", outline: "none", fontSize: 16, padding: "8px 10px", background: "transparent", minWidth: 0, fontFamily: "inherit", color: C.tekst }} />
          <button type="button" onClick={spraak} aria-label={luistert ? "Stoppen met inspreken" : "Taak inspreken"} title="Taak inspreken"
            style={{ ...S.knop(luistert ? C.rood : C.bg, luistert ? "#FAF6F0" : C.groen), border: `1px solid ${luistert ? C.rood : C.rand2}`, padding: "8px 11px", display: "flex", alignItems: "center", animation: luistert ? "luisterPuls 1.2s ease-in-out infinite" : "none" }}>
            {luistert ? <Square size={16} fill="#FAF6F0" /> : <Mic size={18} />}
          </button>
          {kanUitklappen ? (
            <button type="button" onClick={() => (paneel ? sluitPaneel() : openPaneel())} aria-label={paneel ? "Opties sluiten" : "Taak toevoegen met opties"} aria-expanded={!!paneel}
              style={{ ...S.knop(), padding: "8px 12px", display: "flex", alignItems: "center" }}>
              {paneel ? <ChevronDown size={18} /> : <Plus size={18} />}
            </button>
          ) : (
            <button type="submit" aria-label="Toevoegen" style={{ ...S.knop(), padding: "8px 12px", display: "flex", alignItems: "center" }}><Plus size={18} /></button>
          )}
        </form>
        <style>{"@keyframes luisterPuls{0%,100%{box-shadow:0 0 0 0 rgba(180,60,50,.45)}50%{box-shadow:0 0 0 7px rgba(180,60,50,0)}}"}</style>
      </div>
    </div>
  );
}

export function KlantFilter({ klanten, klantFilter, setKlantFilter }) {
  if (!klanten.length) return null;
  return (
    <div style={{ display: "flex", gap: 6, overflowX: "auto", padding: "2px 0 10px" }}>
      <button style={S.chip(!klantFilter)} onClick={() => setKlantFilter(null)}>Alle klanten</button>
      {klanten.map(k => (
        <button key={k.id} style={{ ...S.chip(klantFilter === k.id), ...(klantFilter === k.id ? { background: k.kleur || C.groen, borderColor: k.kleur || C.groen } : {}) }} onClick={() => setKlantFilter(klantFilter === k.id ? null : k.id)}>
          <span style={{ color: klantFilter === k.id ? "#FAF6F0" : (k.kleur || C.groen) }}>●</span> {k.naam}
        </button>
      ))}
    </div>
  );
}

export function LegeStaat({ terug, tekst }) {
  return (
    <main style={{ ...S.main, textAlign: "center", paddingTop: 80 }}>
      <p style={{ color: C.muted }}>{tekst}</p>
      <button style={S.knop()} onClick={terug}>Terug</button>
    </main>
  );
}

// ════════════════════════════════════════════════════════════════════
// SLIMME OVERZICHTEN
// ════════════════════════════════════════════════════════════════════
export function SlimOverzicht({ id, regels, alleRegels, ruimteFilter, setRuimteFilter, klantFilter, setKlantFilter, klanten, werkStaat, vandaag, suggestiesOpen, setSuggestiesOpen, klantVan, chronoRef, terug, vink, ster, openTaak, naarMijnDag, voegToe, doelen, voegToeNaar, standaardDoel, basisExtra }) {
  const v = SLIM[id];
  const Icoon = v.icoon;
  const regel = (r) => (
    <TaakRegel key={`${r.ruimte}-${r.lijst.id}-${r.item.id}`} item={r.item} lijst={r.lijst} ruimte={r.ruimte} toonLijst
      klant={r.ruimte === "werk" ? klantVan(r.item.klantId) : null}
      vink={() => vink(r)} ster={() => ster(r)} open={() => openTaak(r)} />
  );
  // Suggesties voor Mijn dag (zoals in To Do): open taken die binnenkort
  // vervallen of belangrijk zijn, maar nog niet in Mijn dag staan.
  const suggesties = id === "mijndag"
    ? alleRegels.filter(r => (ruimteFilter === "alles" || r.ruimte === ruimteFilter) && !r.item.checked && !isInMijnDag(r.item, vandaag)
        && ((planDatum(r.item) && planDatum(r.item) <= plusDagen(vandaag, 3)) || r.item.belangrijk)).slice(0, 12)
    : [];
  const datumTekst = new Date().toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });
  // "Als er tijd is": taken zonder dag. Bij Mijn dag eronder; open zodra alles van vandaag af is.
  const plank = id === "mijndag"
    ? alleRegels.filter(r => (ruimteFilter === "alles" || r.ruimte === ruimteFilter) && (!klantFilter || r.item.klantId === klantFilter) && isOpDePlank(r.item, vandaag))
    : [];
  const [plankOpen, setPlankOpen] = useState(null); // null = automatisch
  const plankZichtbaar = plankOpen ?? regels.length === 0;
  const pakOp = (r) => (
    <button onClick={() => naarMijnDag(r)} aria-label="Vandaag oppakken" title="Vandaag oppakken (naar Mijn dag)" style={{ ...S.chip(false), padding: "4px 8px", display: "flex", alignItems: "center", gap: 4, fontSize: 12, whiteSpace: "nowrap" }}><Plus size={13} /><Sun size={13} color={C.oranje} /></button>
  );

  return (
    <>
      <header style={S.header}>
        <button onClick={terug} aria-label="Terug" style={{ background: "none", border: "none", cursor: "pointer", padding: 4, display: "flex" }}><ChevronLeft size={22} color={C.groen} /></button>
        <Icoon size={22} color={v.kleur} />
        <h1 style={S.titel}>{v.label}</h1>
      </header>
      <main style={S.main}>
        {id === "mijndag" && <p style={{ margin: "-4px 4px 10px", color: C.muted, fontSize: 14 }}>{datumTekst}</p>}
        {werkStaat === "open" && id !== "aanmij" && (
          <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
            {[["alles", "Alles"], ["werk", "💼 Werk"], ["thuis", "🏠 Thuis"]].map(([k, l]) => (
              <button key={k} style={S.chip(ruimteFilter === k)} onClick={() => { setRuimteFilter(k); if (k === "thuis") setKlantFilter(null); }}>{l}</button>
            ))}
          </div>
        )}
        {ruimteFilter === "werk" && <KlantFilter {...{ klanten, klantFilter, setKlantFilter }} />}

        {id === "gepland" ? (
          groepeerGepland(regels.map(r => ({ ...r.item, __r: r })), vandaag).map(g => (
            <div key={g.id}>
              <p style={{ ...S.sectieKop, color: g.id === "telaat" ? C.rood : C.muted }}>{g.label} · {g.items.length}</p>
              <div style={S.kaart}>{g.items.map(i => regel(i.__r))}</div>
            </div>
          ))
        ) : (
          regels.length > 0 && <div style={S.kaart}>{sorteerTaken(regels.map(r => ({ ...r.item, __r: r })), id === "belangrijk" ? "vervaldatum" : "handmatig").map(i => (id === "plank"
            ? <TaakRegel key={`${i.__r.ruimte}-${i.__r.lijst.id}-${i.id}`} item={i} lijst={i.__r.lijst} ruimte={i.__r.ruimte} toonLijst klant={i.__r.ruimte === "werk" ? klantVan(i.klantId) : null}
                vink={() => vink(i.__r)} ster={() => ster(i.__r)} open={() => openTaak(i.__r)} extraKnop={pakOp(i.__r)} />
            : regel(i.__r)))}</div>
        )}
        {id === "plank" && regels.length > 0 && <p style={{ ...S.hint, margin: "0 4px 10px" }}>Taken zonder dag, voor als je dagtaken af zijn. Tik op <Plus size={11} /><Sun size={11} color={C.oranje} /> om er vandaag een op te pakken.</p>}

        {regels.length === 0 && (
          <div style={{ textAlign: "center", padding: "40px 20px", color: C.muted }}>
            <Icoon size={34} color={v.kleur} style={{ opacity: 0.5 }} />
            <p style={{ fontSize: 15, marginTop: 10 }}>
              {id === "mijndag" ? (plank.length ? "Niets (meer) voor vandaag. Tijd over? Pak iets op uit ☕ Algemene taken hieronder." : "Niets meer voor vandaag. Voeg iets toe, of kies uit de suggesties.") :
                id === "plank" ? "Nog niets op de plank. Voeg een taak toe zonder dag, of zeg er \"als er tijd is\" bij." :
                id === "belangrijk" ? "Geen belangrijke taken. Tik op het sterretje bij een taak." :
                  id === "gepland" ? "Geen taken met een datum of herinnering." : "Er is niets aan jou toegewezen."}
            </p>
          </div>
        )}

        {id === "mijndag" && plank.length > 0 && (
          <>
            <button onClick={() => setPlankOpen(!plankZichtbaar)} style={{ ...S.sectieKop, background: "none", border: "none", cursor: "pointer", padding: 0, fontFamily: "inherit" }}>
              <ChevronDown size={14} style={{ transform: plankZichtbaar ? "none" : "rotate(-90deg)" }} /> ☕ Algemene taken – als er tijd is · {plank.length}
            </button>
            {plankZichtbaar && (
              <div style={S.kaart}>
                {plank.map(r => (
                  <TaakRegel key={`p-${r.item.id}`} item={r.item} lijst={r.lijst} ruimte={r.ruimte} toonLijst
                    klant={r.ruimte === "werk" ? klantVan(r.item.klantId) : null}
                    vink={() => vink(r)} ster={() => ster(r)} open={() => openTaak(r)} extraKnop={pakOp(r)} />
                ))}
              </div>
            )}
          </>
        )}

        {id === "mijndag" && suggesties.length > 0 && (
          <>
            <button onClick={() => setSuggestiesOpen(!suggestiesOpen)} style={{ ...S.sectieKop, background: "none", border: "none", cursor: "pointer", padding: 0, fontFamily: "inherit" }}>
              <ChevronDown size={14} style={{ transform: suggestiesOpen ? "none" : "rotate(-90deg)" }} /> Suggesties · {suggesties.length}
            </button>
            {suggestiesOpen && (
              <div style={S.kaart}>
                {suggesties.map(r => (
                  <TaakRegel key={`s-${r.item.id}`} item={r.item} lijst={r.lijst} ruimte={r.ruimte} toonLijst
                    klant={r.ruimte === "werk" ? klantVan(r.item.klantId) : null}
                    vink={() => vink(r)} ster={() => ster(r)} open={() => openTaak(r)}
                    extraKnop={<button onClick={() => naarMijnDag(r)} aria-label="Toevoegen aan Mijn dag" title="Toevoegen aan Mijn dag" style={{ ...S.chip(false), padding: "4px 8px", display: "flex", alignItems: "center", gap: 4 }}><Plus size={13} /><Sun size={13} color={C.oranje} /></button>} />
                ))}
              </div>
            )}
          </>
        )}
      </main>
      <InvoerBalk chronoRef={chronoRef} voegToe={voegToe} {...{ doelen, voegToeNaar, standaardDoel, basisExtra, vandaag }} klanten={klanten.filter(k => !k.gearchiveerd)}
        placeholder={ruimteFilter === "werk" && werkStaat === "open"
          ? (klantFilter && klanten.find(k => k.id === klantFilter) ? `Algemene taak voor ${klanten.find(k => k.id === klantFilter).naam}…` : "Werktaak toevoegen…")
          : "Taak toevoegen — bv. 'morgen 9:00 tandarts bellen'"} />
    </>
  );
}

// ════════════════════════════════════════════════════════════════════
// ÉÉN LIJST
// ════════════════════════════════════════════════════════════════════
export function LijstWeergave({ afwezigheden = [], openPlanning, openCall, doelen, voegToeNaar, vandaag, ruimte, lijst, klanten, klantFilter, setKlantFilter, klantVan, voltooidOpen, setVoltooidOpen, chronoRef, terug, vink, ster, openTaak, voegToe, wijzig, verwijder, wisVoltooid, sjabloon, verschuif, zetProject, openLeren, openAkkoord, openAfwijzen, nagevraagd, openOnderdelen, zetDagen, openCallsheet, openOfferteVanAanvraag, zetOpzet, meld, vulPlekken, zetDeadline, openVersie }) {
  const [menu, setMenu] = useState(false);
  const isAanvraag = projectStatus(lijst) === "aanvraag";
  const isOfferte = projectStatus(lijst) === "offerte" || isAanvraag;
  const isProject = !!lijst.project && !isOfferte;
  const eersteOpenFase = isProject ? (FASES.find(f => (lijst.items || []).some(i => i.category === f.id && !i.checked)) || FASES[0]).id : null;
  const [gekozenFase, setNieuweFase] = useState(eersteOpenFase);
  // Werd de lijst pas net een project (akkoord), dan was er nog geen fase gekozen.
  const nieuweFase = FASES.some(f => f.id === gekozenFase) ? gekozenFase : (eersteOpenFase || "pre");
  const [naam, setNaam] = useState(lijst.name);
  useEffect(() => setNaam(lijst.name), [lijst.id, lijst.name]);
  const sortering = lijst.takenSortering || "handmatig";
  const items = (lijst.items || []).filter(i => !klantFilter || i.klantId === klantFilter);
  const open = sorteerTaken(items.filter(i => !i.checked), sortering);
  const klaar = items.filter(i => i.checked).sort((a, b) => (b.voltooidOp || b.lastActionAt || 0) - (a.voltooidOp || a.lastActionAt || 0));
  const regel = (i) => (
    <TaakRegel key={i.id} item={i} lijst={lijst} ruimte={ruimte} klant={ruimte === "werk" ? klantVan(i.klantId) : null}
      vink={() => vink(i)} ster={() => ster(i)} open={() => openTaak(i)} />
  );
  return (
    <>
      <header style={S.header}>
        <button onClick={terug} aria-label="Terug" style={{ background: "none", border: "none", cursor: "pointer", padding: 4, display: "flex" }}><ChevronLeft size={22} color={C.groen} /></button>
        <span style={{ fontSize: 22 }}>{lijst.icon}</span>
        <h1 style={S.titel}>{lijst.name}</h1>
        {!isProject && <span style={{ fontSize: 11, color: C.muted, border: `1px solid ${C.rand2}`, borderRadius: 999, padding: "3px 8px" }}>{ruimte === "werk" ? "💼 Werk" : "🏠 Thuis"}</span>}
        <button onClick={() => setMenu(!menu)} aria-label="Lijstopties" style={{ ...S.chip(menu), padding: "5px 10px" }}>•••</button>
      </header>
      <main style={S.main}>
        {menu && (
          <div style={{ ...S.kaart, padding: 14 }}>
            <p style={{ ...S.label, marginTop: 0 }}>Naam</p>
            <div style={{ display: "flex", gap: 8 }}>
              <input style={S.inp} value={naam} onChange={e => setNaam(e.target.value)} />
              <button style={S.knop()} onClick={() => { if (naam.trim()) wijzig({ name: naam.trim() }); }}>Bewaar</button>
            </div>
            <p style={S.label}>Icoon</p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {LIJST_ICONEN.map(ic => <button key={ic} onClick={() => wijzig({ icon: ic })} style={{ ...S.chip(lijst.icon === ic), padding: "6px 9px", fontSize: 17 }}>{ic}</button>)}
            </div>
            <p style={S.label}>Sorteren</p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {[["handmatig", "Toegevoegd"], ["vervaldatum", "Datum"], ["belangrijk", "Belangrijk eerst"], ["alfabetisch", "A–Z"]].map(([k, l]) => (
                <button key={k} style={S.chip(sortering === k)} onClick={() => wijzig({ takenSortering: k })}>{l}</button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
              <button style={S.knop(C.bg, C.tekst)} onClick={wisVoltooid}>Voltooide wissen</button>
              <button style={{ ...S.knop("#FBEDE8", C.rood), display: "flex", alignItems: "center", gap: 6 }} onClick={verwijder}><Trash2 size={15} /> Lijst verwijderen</button>
            </div>
            {ruimte === "thuis" && <p style={S.hint}>Deze lijst staat ook in Lijsten en is gedeeld met het hele huishouden.</p>}
            {lijst.mailInbox && <p style={S.hint}>📥 Hier komen taken binnen die je naar je taken-e-mailadres stuurt.</p>}
          </div>
        )}
        {isProject && <ProjectKop {...{ afwezigheden, lijst, klanten, klantVan, sjabloon, verschuif, zetProject, openLeren, openOnderdelen, zetDagen, openCallsheet, zetOpzet, meld, vulPlekken, openVersie, openPlanning }} />}
        {isAanvraag && <AanvraagKop {...{ lijst, klanten, klantVan, zetProject, openAkkoord, openAfwijzen, openOfferteVanAanvraag, zetDeadline }} />}
        {isOfferte && !isAanvraag && <OfferteKop {...{ lijst, klanten, klantVan, zetProject, openAkkoord, openAfwijzen, nagevraagd, meld, openVersie }} />}
        {ruimte === "werk" && lijst.project && !lijst.project.afgerond && <AfwezigheidMelding conflicten={afwezigheidConflicten(lijst, afwezigheden)} klantVan={klantVan} openPlanning={openPlanning} />}
        {ruimte === "werk" && lijst.project && openCall && <CallsBlok lijst={lijst} openCall={openCall} />}
        {ruimte === "werk" && !isProject && <KlantFilter {...{ klanten, klantFilter, setKlantFilter }} />}
        {isProject && open.length > 0 ? (
          [...FASES, { id: "__overig", label: "Overig", icon: "📌" }].map(f => {
            const inFase = open.filter(i => (f.id === "__overig" ? !FASES.some(x => x.id === i.category) : i.category === f.id));
            if (!inFase.length) return null;
            const totaal = (lijst.items || []).filter(i => i.category === f.id).length;
            const klaarN = (lijst.items || []).filter(i => i.category === f.id && i.checked).length;
            return (
              <div key={f.id}>
                <p style={S.sectieKop}>{f.icon} {f.label} {f.id !== "__overig" && <span style={{ fontWeight: 400 }}>· {klaarN}/{totaal}</span>}</p>
                <div style={S.kaart}>{inFase.map(regel)}</div>
              </div>
            );
          })
        ) : open.length > 0 ? <div style={S.kaart}>{open.map(regel)}</div> : (
          <p style={{ textAlign: "center", color: C.muted, padding: "36px 20px", fontSize: 15 }}>
            {klaar.length ? "Alles gedaan! 🎉" : "Nog geen taken. Typ hieronder — bijvoorbeeld \"vrijdag 10:00 offerte sturen\"."}
          </p>
        )}
        {klaar.length > 0 && (
          <>
            <button onClick={() => setVoltooidOpen(!voltooidOpen)} style={{ ...S.sectieKop, background: "none", border: "none", cursor: "pointer", padding: 0, fontFamily: "inherit" }}>
              <ChevronDown size={14} style={{ transform: voltooidOpen ? "none" : "rotate(-90deg)" }} /> Voltooid · {klaar.length}
            </button>
            {voltooidOpen && <div style={S.kaart}>{klaar.map(regel)}</div>}
          </>
        )}
      </main>
      <InvoerBalk chronoRef={chronoRef} {...{ doelen, voegToeNaar, vandaag }} klanten={(klanten || []).filter(k => !k.gearchiveerd)}
        standaardDoel={{ ruimte, listId: lijst.id, fase: nieuweFase }}
        basisExtra={ruimte === "werk" && klantFilter ? { klantId: klantFilter } : {}}
        voegToe={(tekst) => voegToe(tekst, isProject ? { category: nieuweFase } : {})}
        placeholder={isProject ? `Taak toevoegen aan ${FASES.find(f => f.id === nieuweFase)?.label.toLowerCase()}…` : ruimte === "werk" ? "Werktaak toevoegen — bv. 'vrijdag offerte sturen'" : "Taak toevoegen — bv. 'morgen 9:00 tandarts bellen'"}
        boven={isProject && (
          <div style={{ display: "flex", gap: 6, marginBottom: 6, overflowX: "auto" }}>
            {FASES.map(f => <button key={f.id} style={{ ...S.chip(nieuweFase === f.id), padding: "5px 10px", fontSize: 12 }} onClick={() => setNieuweFase(f.id)}>{f.icon} {f.label}</button>)}
          </div>
        )} />
    </>
  );
}
