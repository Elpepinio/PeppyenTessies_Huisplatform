// ════════════════════════════════════════════════════════════════════
// TAKEN — vervanger van Microsoft To Do (dat op 30 juni 2027 stopt).
//
// Twee ruimtes:
//  • Thuis — de gedeelde to-do-lijsten uit Lijsten (zelfde data, dus ook
//    daar gewoon zichtbaar en bewerkbaar).
//  • Werk  — per persoon, afgeschermd met een eigen pincode. Pepijn ziet
//    alleen zijn eigen werkruimte, Tessa alleen de hare.
//
// Slimme overzichten over beide ruimtes heen: Mijn dag, Belangrijk,
// Gepland en Aan mij toegewezen. Verder: herinneringen op een tijdstip
// (pushmelding), uitgebreide herhaling, klanten/projecten, snel invoeren in
// gewoon Nederlands, taken via e-mail en plakken vanuit een andere app.
// ════════════════════════════════════════════════════════════════════

import { AfwezigheidSheet, periodeKort } from "../components/werk/afwezigheid";
import { CallSheet, leesCallConcept } from "../components/werk/calls";
import { C, KLANT_KLEUREN, MargeContext, S, SLIM, base64ToUint8Array, datumKort, kopieer, nieuweLijstObject, uid, werkdagVoorTaak } from "../components/werk/gedeeld";
import { LegeStaat, LijstWeergave, Overzicht, SlimOverzicht } from "../components/werk/lijstweergave";
import { PinSheet } from "../components/werk/pin";
import { noemtPersoon, normAfwezigheid } from "../lib/afwezigheid-logica";
import { bewaarCallInProject, callVoorMoment, callsVan, faseVoorDatum, momentTijd, synchroniseerMomentMetCall, verwijderCall, verzetMoment } from "../lib/calls-logica";
import { callsheetGeheugen } from "../lib/callsheet-logica";
import { herkenUitOfferte, leesIntake } from "../lib/intake-logica";
import { eigenPostSleutels, maakNacalculatie, nacalculatieInzichten, vulBezettingUitOfferte, werkelijkUitBezetting } from "../lib/offerte-pdf-logica";
import { kiesOfferteVersie, synchroniseerPlekken, voegOfferteVersieToe } from "../lib/offerte-versies-logica";
import { laadPdfjs } from "../lib/pdf-worker";
import { extrasUitOnderdelen, standaardOpzet, REGEL_ZELF, STANDAARD_SJABLONEN, aanvraagNaarOfferte, bewaarKetenInSjabloon, kiesSjabloon, leesPlanningUitTaken, leidAfhankelijkhedenAf, maakAanvraag, maakLosProject, maakOfferte, maakProjectUitSjabloon, normaliseerDeliverables, normaliseerMarge, offerteAfgewezen, offerteAkkoord, offerteNagevraagd, onthoudContact, onthoudPlanningNamen, pasLeerVoorstellenToe, pasOnderdelenToe, pasOpzetToe, projectStatus, registreerGebruik, schuifKeten, schuifPlanning, synchroniseerBuyoutHerinneringen, tijdMin, vergelijkPlanning, verschuifProject, verwijderVoorganger, voegVoorgangerToe, zetAfhankelijkheid, zetDraaidagen, zetDuur, zetEigenVrijeDagen, zetOfferteDeadline, zetWachtDagen } from "../lib/projecten-logica";
import { rondHerhalingAf, isOpDePlank, recentAfgevinkt, zetTaakTerug, isInMijnDag, nieuweTaak, normaliseerHerhaling, ontleedSnelleInvoer, planDatum, vandaagStr, vinkTaak } from "../lib/taken-logica";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";

// Schermen die je pas opent als je erop tikt, worden apart geladen. Zo opent
// Taken sneller; na het laden halen we ze op de achtergrond alvast op
// (dan werken ze ook zonder bereik, via de service worker).
const PlanningSheet = dynamic(() => import("../components/werk/planning").then(m => m.PlanningSheet), { ssr: false });
const CallsheetSheet = dynamic(() => import("../components/werk/callsheet").then(m => m.CallsheetSheet), { ssr: false });
const CijfersSheet = dynamic(() => import("../components/werk/cijfers").then(m => m.CijfersSheet), { ssr: false });
const RecentAfgevinktSheet = dynamic(() => import("../components/werk/beheer").then(m => m.RecentAfgevinktSheet), { ssr: false });
const BackupSheet = dynamic(() => import("../components/werk/beheer").then(m => m.BackupSheet), { ssr: false });
const ImportSheet = dynamic(() => import("../components/werk/beheer").then(m => m.ImportSheet), { ssr: false });
const KlantenSheet = dynamic(() => import("../components/werk/beheer").then(m => m.KlantenSheet), { ssr: false });
const MailSheet = dynamic(() => import("../components/werk/beheer").then(m => m.MailSheet), { ssr: false });
const NieuweLijstSheet = dynamic(() => import("../components/werk/beheer").then(m => m.NieuweLijstSheet), { ssr: false });
const AanvraagSheet = dynamic(() => import("../components/werk/nieuw-project").then(m => m.AanvraagSheet), { ssr: false });
const AfwijzenSheet = dynamic(() => import("../components/werk/nieuw-project").then(m => m.AfwijzenSheet), { ssr: false });
const LosProjectSheet = dynamic(() => import("../components/werk/nieuw-project").then(m => m.LosProjectSheet), { ssr: false });
const NieuwProjectSheet = dynamic(() => import("../components/werk/nieuw-project").then(m => m.NieuwProjectSheet), { ssr: false });
const OfferteSheet = dynamic(() => import("../components/werk/nieuw-project").then(m => m.OfferteSheet), { ssr: false });
const OnderdelenSheet = dynamic(() => import("../components/werk/nieuw-project").then(m => m.OnderdelenSheet), { ssr: false });
const LeerSheet = dynamic(() => import("../components/werk/sjablonen").then(m => m.LeerSheet), { ssr: false });
const SjablonenSheet = dynamic(() => import("../components/werk/sjablonen").then(m => m.SjablonenSheet), { ssr: false });
const TaakDetail = dynamic(() => import("../components/werk/taakdetail").then(m => m.TaakDetail), { ssr: false });
const WerkplanningSheet = dynamic(() => import("../components/werk/werkplanning").then(m => m.WerkplanningSheet), { ssr: false });
const OfferteVersieSheet = dynamic(() => import("../components/werk/begroting").then(m => m.OfferteVersieSheet), { ssr: false });
const VOORLADEN = [() => import("../components/werk/begroting"), () => import("../components/werk/bezetting"), () => import("../components/werk/planning"), () => import("../components/werk/callsheet"), () => import("../components/werk/cijfers"), () => import("../components/werk/beheer"), () => import("../components/werk/nieuw-project"), () => import("../components/werk/sjablonen"), () => import("../components/werk/taakdetail"), () => import("../components/werk/werkplanning")];


// ════════════════════════════════════════════════════════════════════
export default function TakenApp() {
  const router = useRouter();
  useEffect(() => {
    const laad = () => VOORLADEN.forEach(f => f().catch(() => {}));
    const t = setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(laad) : laad()), 1500);
    return () => clearTimeout(t);
  }, []);
  const [ik, setIk] = useState(null);
  const [status, setStatus] = useState(null);
  const [thuisAlle, setThuisAlle] = useState([]);
  const [werk, setWerk] = useState(null); // { lists, klanten, instellingen }
  const [werkStaat, setWerkStaat] = useState("laden"); // laden | geen-naam | geen-pin | vergrendeld | open
  const [laden, setLaden] = useState(true);
  const [fout, setFout] = useState(null);
  const [weergave, setWeergave] = useState({ soort: "overzicht" }); // | {soort:"slim", id} | {soort:"lijst", ruimte, listId}
  const [ruimteFilter, setRuimteFilter] = useState("werk"); // standaard Werk
  const [klantFilter, setKlantFilter] = useState(null);
  const [detail, setDetail] = useState(null); // { ruimte, listId, itemId }
  const [sheet, setSheet] = useState(null); // nieuweLijst | pin | mail | klanten | import | lijstMenu
  const [pinModus, setPinModus] = useState("ontgrendel");
  const [toast, setToast] = useState(null);
  const [mailInfo, setMailInfo] = useState(null);
  const [meldingen, setMeldingen] = useState("onbekend");
  const [voltooidOpen, setVoltooidOpen] = useState(false);
  const [suggestiesOpen, setSuggestiesOpen] = useState(false);
  const thuisRef = useRef([]);
  const werkRef = useRef(null);
  const lastWriteRef = useRef(0);
  const chronoRef = useRef(null);
  const deepLinkKlaar = useRef(false);
  const vandaag = vandaagStr();

  thuisRef.current = thuisAlle;
  werkRef.current = werk;

  const thuisLijsten = useMemo(() => thuisAlle.filter(l => l.type === "todo"), [thuisAlle]);
  const werkLijsten = werk?.lists || [];
  const recent = useMemo(() => recentAfgevinkt([...thuisLijsten.map(lijst => ({ ruimte: "thuis", lijst })), ...werkLijsten.map(lijst => ({ ruimte: "werk", lijst }))]), [thuisLijsten, werkLijsten]);
  const klanten = (werk?.klanten || []).filter(k => !k.gearchiveerd);
  const klantVan = (id) => (werk?.klanten || []).find(k => k.id === id);
  // Nog nooit iets aan de sjablonen veranderd? Dan gelden de standaard-
  // sjablonen (klein/groot commercial); bij de eerste wijziging worden ze
  // als eigen kopie opgeslagen en vanaf dan aangepast/bijgeleerd.
  const sjablonen = werk?.sjablonen || STANDAARD_SJABLONEN;

  function bewaarSjablonen(next) {
    const w = { ...werkRef.current, sjablonen: next };
    werkRef.current = w; setWerk(w); lastWriteRef.current = Date.now();
    post("/api/taken/werk", { sjablonen: next });
  }
  // Na het starten van een project: gekozen onderdelen omzetten in taken en
  // de keuze bij het sjabloon onthouden (volgende keer staat dat weer aan).
  // Contactenboek: namen + prijsafspraken, onthouden over projecten heen.
  const contacten = werk?.contacten || [];
  // Afwezigheid (vakanties) van klanten, crew en cast.
  const afwezigheden = werk?.afwezigheden || [];
  // Je eigen vrije dagen tellen overal als niet-werkdag (planning, keten, speling).
  zetEigenVrijeDagen(afwezigheden.filter(a => a.eigen));
  function bewaarAfwezigheden(next) {
    const w = { ...werkRef.current, afwezigheden: next };
    werkRef.current = w; setWerk(w); lastWriteRef.current = Date.now();
    post("/api/taken/werk", { afwezigheden: next });
  }
  const afwezigNamen = [...new Set([
    ...contacten.map(c => c.naam), ...werkLijsten.flatMap(l => (l.project?.calls || []).map(c => c.met)),
    ...werkLijsten.flatMap(l => (l.items || []).flatMap(i => (i.bezetting || []).map(b => b.naam))),
  ].filter(Boolean).map(s => String(s).trim()))].slice(0, 200);
  function onthoud(bezetting, lijst) {
    const { contacten: next, contactId } = onthoudContact(werkRef.current?.contacten || [], bezetting, {
      projectId: lijst?.id, projectNaam: lijst?.name, datum: vandaag, nieuwId: uid,
    });
    const w = { ...werkRef.current, contacten: next };
    werkRef.current = w; setWerk(w); lastWriteRef.current = Date.now();
    post("/api/taken/werk", { contacten: next });
    return contactId;
  }
  function startMetOnderdelen(lijst, sjabloon, opties) {
    const metOnderdelen = pasOnderdelenToe(lijst, opties.onderdelen || [], {
      draaidag: opties.draaidag, opleverdatum: opties.opleverdatum, vandaag, meetings: opties.meetings || {}, deliverables: opties.deliverables || {},
      eigenPlanning: opties.eigenPlanning || [],
      verledenNaarVandaag: opties.verledenNaarVandaag, wie: ik, nieuwId: uid,
    });
    zetLijst("werk", metOnderdelen);
    bewaarSjablonen(registreerGebruik(sjablonen, sjabloon.id).map(t => (t.id === sjabloon.id
      ? onthoudPlanningNamen({ ...t, laatsteOnderdelen: opties.onderdelen || [], onderdelenBekend: metOnderdelen.project.onderdelenBekend, laatsteDeliverables: normaliseerDeliverables(opties.deliverables) }, opties.eigenPlanning)
      : t)));
    return metOnderdelen;
  }
  // ── Callsheets ────────────────────────────────────────────────────
  // Per draaidag bewaard in het project; wat per klant / per werkruimte
  // hetzelfde blijft wordt onthouden voor de volgende callsheet.
  function bewaarCallsheet(listId, dagId, opgeslagen, cs, { onthoudNotes = false } = {}) {
    wijzigLijst("werk", listId, l => ({ ...l, project: { ...l.project, callsheets: { ...(l.project.callsheets || {}), [dagId]: opgeslagen } } }));
    const geh = callsheetGeheugen(cs);
    const lijst = lijstVan("werk", listId);
    const klantId = lijst?.project?.klantId;
    let w = werkRef.current;
    if (klantId) {
      const klantenNu = (w?.klanten || []).map(k => (k.id === klantId ? { ...k, callsheet: { ...(k.callsheet || {}), ...geh.klant } } : k));
      w = { ...w, klanten: klantenNu };
      post("/api/taken/werk", { klanten: klantenNu });
    }
    const ins = { ...(w?.callsheet || {}), productieLogoId: geh.werkruimte.productieLogoId || w?.callsheet?.productieLogoId || null, ...(onthoudNotes ? { notes: opgeslagen.notes } : {}) };
    w = { ...w, callsheet: ins };
    werkRef.current = w; setWerk(w); lastWriteRef.current = Date.now();
    post("/api/taken/werk", { callsheet: ins });
  }
  const marge = normaliseerMarge(werk?.projectInstellingen?.marge);
  // Zodra de werkruimte open is: PDF-lezer en Excel-maker alvast op de
  // achtergrond laden, zodat de service worker ze bewaart en ze ook zonder
  // internet werken (op set, in het buitenland). Niet bij databesparing.
  const werkOpen = !!werk;
  useEffect(() => {
    if (!werkOpen || typeof window === "undefined" || navigator.connection?.saveData) return;
    const t = setTimeout(() => {
      laadPdfjs().then(p => fetch(p.GlobalWorkerOptions.workerSrc)).catch(() => {});
      import("exceljs").catch(() => {});
    }, 8000);
    return () => clearTimeout(t);
  }, [werkOpen]);
  function zetMarge(m) {
    const pi = { ...(werkRef.current?.projectInstellingen || {}), marge: normaliseerMarge(m) };
    const w = { ...werkRef.current, projectInstellingen: pi };
    werkRef.current = w; setWerk(w); lastWriteRef.current = Date.now();
    post("/api/taken/werk", { projectInstellingen: pi });
  }
  // Nacalculatie van een project met ingelezen offerte (werkelijk = ingevuld
  // per post, anders uit de namen + prijsafspraken; eigen werk telt niet als kosten).
  function nacalculatieVan(l) {
    const o = l?.project?.offerte;
    if (!o?.specificatie) return null;
    const werkelijk = { ...werkelijkUitBezetting(l, o.specificatie), ...(o.werkelijk || {}) };
    const eigen = eigenPostSleutels(o.specificatie, o.eigen || {}, werkRef.current?.projectInstellingen?.eigenPosten || {});
    return maakNacalculatie(o.specificatie, werkelijk, eigen, { datum: vandaag });
  }
  const inzichten = useMemo(() => nacalculatieInzichten(werk?.lists || []), [werk?.lists]);
  function zetEigenGeleerd(naamSleutel, waarde) {
    const pi = { ...(werkRef.current?.projectInstellingen || {}) };
    pi.eigenPosten = { ...(pi.eigenPosten || {}), [naamSleutel]: waarde };
    const w = { ...werkRef.current, projectInstellingen: pi };
    werkRef.current = w; setWerk(w); lastWriteRef.current = Date.now();
    post("/api/taken/werk", { projectInstellingen: pi });
  }
  function bewaarCallsheetInstellingen(velden) {
    const ins = { ...(werkRef.current?.callsheet || {}), ...velden };
    const w = { ...werkRef.current, callsheet: ins };
    werkRef.current = w; setWerk(w); lastWriteRef.current = Date.now();
    post("/api/taken/werk", { callsheet: ins });
  }
  function voegLogoToe(logo) {
    const logos = [...(werkRef.current?.logos || []), { id: uid(), ...logo }];
    const w = { ...werkRef.current, logos };
    werkRef.current = w; setWerk(w); lastWriteRef.current = Date.now();
    post("/api/taken/werk", { logos });
    return logos[logos.length - 1].id;
  }
  // Na de start: opzet (draaidagen, prelight, post) toepassen en de notities
  // van het eerste gesprek (als die bij de start zijn ingevuld) bewaren.
  function rondStartAf(lijst, opties) {
    let l = pasOpzetToe(lijst, opties.opzet || {}, { vandaag, wie: ik, nieuwId: uid });
    if (opties.opleverOnbekend) l = { ...l, project: { ...l.project, opleverOnbekend: true } };
    if (opties.intakeTekst) {
      l = { ...l, project: { ...l.project, intake: { tekst: opties.intakeTekst, datum: vandaag },
        ...(opties.budget != null && l.project.budget == null && l.project.offerte?.bedrag == null ? { budget: opties.budget } : {}),
        ...(opties.liveDatum && !l.project.liveDatum ? { liveDatum: opties.liveDatum } : {}) } };
    }
    if (l.project.offerte?.specificatie) l = vulBezettingUitOfferte(l, l.project.offerte.specificatie, { nieuwId: uid }).lijst;
    // Afhankelijkheden voorstellen op basis van de volgorde (keten-planning).
    if (l.project.sjabloonId) l = leidAfhankelijkhedenAf(l).lijst;
    zetLijst("werk", l);
    return l;
  }
  // Bestaand project: rollen uit de offerte aanzetten en open plekken maken.
  function vulPlekkenUitOfferte(listId) {
    const l0 = lijstVan("werk", listId);
    const spec = l0?.project?.offerte?.specificatie;
    if (!spec) return;
    const probeer = vulBezettingUitOfferte(l0, spec, { nieuwId: uid });
    const nodig = probeer.nodigeOnderdelen.filter(id => !(l0.project.onderdelen || []).includes(id));
    const plan = leesPlanningUitTaken(l0);
    const l1 = nodig.length
      ? pasOnderdelenToe(l0, [...(l0.project.onderdelen || []), ...nodig], { vandaag, meetings: plan.meetings, wie: ik, nieuwId: uid })
      : l0;
    const r = vulBezettingUitOfferte(l1, spec, { nieuwId: uid });
    zetLijst("werk", r.lijst);
    meld(`👥 ${r.toegevoegd} plekken klaargezet uit de offerte${nodig.length ? ` (${nodig.length} onderdelen aangezet)` : ""}`);
  }
  function maakKlant(naam) {
    const k = { id: uid(), naam: naam.trim(), kleur: KLANT_KLEUREN[(werkRef.current?.klanten || []).length % KLANT_KLEUREN.length] };
    const next = { ...werkRef.current, klanten: [...(werkRef.current?.klanten || []), k] };
    werkRef.current = next; setWerk(next); lastWriteRef.current = Date.now();
    post("/api/taken/werk", { klanten: next.klanten });
    return k.id;
  }

  function meld(tekst, ongedaan = null, extra = null) {
    setToast({ tekst, ongedaan, extra });
    clearTimeout(meld.t);
    meld.t = setTimeout(() => setToast(null), extra ? 8000 : ongedaan ? 5000 : 2600);
  }

  // ── Laden + elke 5 s verversen (behalve vlak na een eigen wijziging) ──
  async function laadThuis() {
    const r = await fetch("/api/lijsten");
    if (!r.ok) throw new Error("thuis");
    const d = await r.json();
    return d.lists || [];
  }
  async function laadWerk() {
    const r = await fetch("/api/taken/werk");
    if (r.status === 423) { const d = await r.json(); return { staat: d.pinIngesteld ? "vergrendeld" : "geen-pin" }; }
    if (r.status === 403) return { staat: "geen-naam" };
    if (!r.ok) throw new Error("werk");
    return { staat: "open", data: await r.json() };
  }
  async function verversAlles(eerste = false) {
    if (!eerste && Date.now() - lastWriteRef.current < 5000) return;
    const gestart = Date.now();
    try {
      const [t, w] = await Promise.all([laadThuis(), laadWerk()]);
      if (lastWriteRef.current > gestart) return;
      setThuisAlle(t);
      setWerkStaat(w.staat);
      setWerk(w.staat === "open" ? w.data : null);
      setFout(null);
    } catch {
      if (eerste) setFout("Kon de taken niet laden. Controleer je verbinding.");
    } finally {
      if (eerste) setLaden(false);
    }
  }
  useEffect(() => {
    fetch("/api/auth/me").then(r => r.json()).then(d => setIk(d?.user || null)).catch(() => {});
    fetch("/api/taken/status").then(r => r.json()).then(setStatus).catch(() => {});
    verversAlles(true);
    const iv = setInterval(() => verversAlles(false), 5000);
    // Datum-herkenning pas laden als de pagina er al staat (scheelt laadtijd).
    const t = setTimeout(() => { import("chrono-node").then(m => { chronoRef.current = m.nl; }).catch(() => {}); }, 300);
    if (typeof window !== "undefined") {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) setMeldingen("niet-ondersteund");
      else if (Notification.permission === "denied") setMeldingen("geweigerd");
      else navigator.serviceWorker.ready.then(reg => reg.pushManager.getSubscription()).then(s => setMeldingen(s ? "aan" : "uit")).catch(() => setMeldingen("uit"));
    }
    return () => { clearInterval(iv); clearTimeout(t); };
  }, []);

  // Werkruimte open → e-mailadres alvast ophalen (staat ook op het overzicht).
  useEffect(() => {
    if (werkStaat !== "open") { setMailInfo(null); return; }
    fetch("/api/taken/mail").then(r => (r.ok ? r.json() : null)).then(d => d && setMailInfo(d)).catch(() => {});
  }, [werkStaat]);

  // Deep-links: ?weergave=mijndag, ?lijst=ID&ruimte=werk&taak=ID
  useEffect(() => {
    if (deepLinkKlaar.current || laden || !router.isReady) return;
    const { weergave: w, lijst, ruimte, taak } = router.query;
    if (typeof w === "string" && SLIM[w]) setWeergave({ soort: "slim", id: w });
    if (typeof lijst === "string") {
      const r = ruimte === "werk" ? "werk" : "thuis";
      const bron = r === "werk" ? werkLijsten : thuisLijsten;
      if (r === "werk" && werkStaat !== "open") { setPinModus(werkStaat === "geen-pin" ? "instellen" : "ontgrendel"); setSheet("pin"); return; }
      if (bron.some(l => l.id === lijst)) {
        setWeergave({ soort: "lijst", ruimte: r, listId: lijst });
        if (typeof taak === "string") setDetail({ ruimte: r, listId: lijst, itemId: taak });
      }
    }
    deepLinkKlaar.current = true;
  }, [laden, router.isReady, werkStaat, thuisLijsten, werkLijsten]);

  // ── Opslaan ───────────────────────────────────────────────────────
  // Opslaan gaat strikt één voor één, in volgorde. Anders kunnen twee snelle
  // wijzigingen (bv. "Nagevraagd" en direct daarna "Akkoord") tegelijk
  // onderweg zijn en overschrijft de oudste de nieuwste als die later aankomt.
  const opslagKetting = useRef(Promise.resolve());
  function post(url, body) {
    const stap = opslagKetting.current.then(() => postNu(url, body));
    opslagKetting.current = stap.catch(() => false);
    return stap;
  }
  async function postNu(url, body) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (r.status === 423) { setWerkStaat("vergrendeld"); setWerk(null); meld("🔒 Werkruimte is vergrendeld — ontgrendel opnieuw"); return false; }
      if (!r.ok) throw new Error();
      return true;
    } catch {
      meld("⚠️ Opslaan mislukt — controleer je verbinding");
      return false;
    }
  }
  function lijstVan(ruimte, listId) {
    return (ruimte === "werk" ? werkRef.current?.lists || [] : thuisRef.current).find(l => l.id === listId);
  }
  function zetLijst(ruimte, nieuwOrigineel, { verwijderd = false } = {}) {
    lastWriteRef.current = Date.now();
    // Projecten: "buy-out loopt af"-herinneringen altijd in de pas houden met
    // de namen, buy-outs en datums (een maand vóór het einde, 10:00).
    const nieuw = !verwijderd && nieuwOrigineel.project
      ? synchroniseerBuyoutHerinneringen(nieuwOrigineel, { nieuwId: uid, wie: ik })
      : nieuwOrigineel;
    // Taken die in déze wijziging zijn weggehaald expliciet meesturen; de
    // server bewaart anders taken die < 10 s geleden zijn toegevoegd (bedoeld
    // voor een ander toestel) en dan zou een net verwijderde taak terugkomen.
    const oud = lijstVan(ruimte, nieuw.id);
    const nieuweIds = new Set((nieuw.items || []).map(i => i.id));
    const deletedItemIds = verwijderd ? [] : (oud?.items || []).map(i => i.id).filter(id => !nieuweIds.has(id));
    if (ruimte === "thuis") {
      const huidig = thuisRef.current;
      const next = verwijderd ? huidig.filter(l => l.id !== nieuw.id) : huidig.some(l => l.id === nieuw.id) ? huidig.map(l => (l.id === nieuw.id ? nieuw : l)) : [...huidig, nieuw];
      thuisRef.current = next; setThuisAlle(next);
      post("/api/lijsten", verwijderd ? { lists: [], deletedListIds: [nieuw.id] } : { lists: [nieuw], deletedItemIds });
    } else {
      const w = werkRef.current || { lists: [], klanten: [] };
      const lists = verwijderd ? w.lists.filter(l => l.id !== nieuw.id) : w.lists.some(l => l.id === nieuw.id) ? w.lists.map(l => (l.id === nieuw.id ? nieuw : l)) : [...w.lists, nieuw];
      const next = { ...w, lists };
      werkRef.current = next; setWerk(next);
      post("/api/taken/werk", verwijderd ? { lists: [], deletedListIds: [nieuw.id] } : { lists: [nieuw], deletedItemIds });
    }
  }
  function wijzigLijst(ruimte, listId, fn) {
    const l = lijstVan(ruimte, listId);
    if (l) zetLijst(ruimte, fn(l));
  }
  function wijzigTaak(ruimte, listId, itemId, fn) {
    wijzigLijst(ruimte, listId, l => ({ ...l, items: (l.items || []).map(i => (i.id === itemId ? fn(i) : i)) }));
  }
  function zetVelden(ruimte, listId, itemId, velden) {
    wijzigTaak(ruimte, listId, itemId, i => ({ ...i, ...velden, lastActionBy: ik, lastActionAt: Date.now() }));
  }
  function vink(ruimte, listId, itemId) {
    const l = lijstVan(ruimte, listId);
    const i = l?.items?.find(x => x.id === itemId);
    if (!i) return;
    const herhalend = !i.checked && normaliseerHerhaling(i.herhaling);
    // Helemaal klaar: afvinken en de herhaling stoppen (vanaf het item van vóór het doorrollen).
    const helemaalKlaar = { label: "Helemaal klaar", actie: () => { wijzigTaak(ruimte, listId, itemId, () => rondHerhalingAf(i, { wie: ik })); meld(`✓ ${i.name.length > 32 ? i.name.slice(0, 31) + "…" : i.name} — herhaling gestopt`, () => wijzigTaak(ruimte, listId, itemId, () => i)); } };
    if (i.offerteNavraag && !i.checked) {
      // Alleen zolang de offerte nog openstaat is afvinken "nagevraagd" (volgende
      // navraag over een week). In een lopend/afgerond project: gewoon klaar.
      if (projectStatus(l) !== "offerte") {
        wijzigTaak(ruimte, listId, itemId, () => rondHerhalingAf(i, { wie: ik }));
        meld(`✓ ${i.name.length > 32 ? i.name.slice(0, 31) + "…" : i.name}`, () => wijzigTaak(ruimte, listId, itemId, () => i));
        return;
      }
      // Offerte nagevraagd → volgende navraag over een week (of de gekozen periode).
      wijzigLijst(ruimte, listId, l => offerteNagevraagd({ ...l, items: l.items.map(x => (x.id === itemId ? vinkTaak(x, { wie: ik, vandaag }) : x)) }, vandaag));
      meld(`📨 Genoteerd — volgende keer navragen: ${datumKort(vinkTaak(i, { vandaag }).dueDate)}`, () => wijzigLijst(ruimte, listId, () => l),
        { label: "Stop met navragen", actie: () => { wijzigLijst(ruimte, listId, () => ({ ...l, items: l.items.map(x => (x.id === itemId ? rondHerhalingAf(x, { wie: ik }) : x)) })); meld("📨 Navragen gestopt — de offerte blijft open tot akkoord of afwijzing", () => wijzigLijst(ruimte, listId, () => l)); } });
      return;
    }
    wijzigTaak(ruimte, listId, itemId, x => vinkTaak(x, { wie: ik, vandaag }));
    // Per ongeluk afgevinkt? Even "Ongedaan maken" (en later via Recent afgevinkt).
    const terug = () => wijzigTaak(ruimte, listId, itemId, x => ({ ...x, ...zetTaakTerug(x, { wie: ik }) }));
    if (herhalend) meld(`🔁 Klaar — volgende keer: ${datumKort(vinkTaak(i, { vandaag }).dueDate || vinkTaak(i, { vandaag }).herinnering?.slice(0, 10))}`, terug, helemaalKlaar);
    else if (!i.checked) meld(`✓ ${i.name.length > 32 ? i.name.slice(0, 31) + "…" : i.name}`, terug);
  }
  function verwijderTaak(ruimte, listId, itemId) {
    const l = lijstVan(ruimte, listId);
    const i = l?.items?.find(x => x.id === itemId);
    if (!i) return;
    wijzigLijst(ruimte, listId, x => ({ ...x, items: x.items.filter(t => t.id !== itemId) }));
    setDetail(null);
    meld("🗑 Taak verwijderd", () => wijzigLijst(ruimte, listId, x => ({ ...x, items: [...x.items, i] })));
  }
  function verplaatsTaak(van, naar) { // { ruimte, listId, itemId } → { ruimte, listId }
    const bron = lijstVan(van.ruimte, van.listId);
    const doel = lijstVan(naar.ruimte, naar.listId);
    const taak = bron?.items?.find(i => i.id === van.itemId);
    if (!taak || !doel || (van.ruimte === naar.ruimte && van.listId === naar.listId)) return;
    const aangepast = {
      ...taak, category: doel.categories?.[0]?.id || null,
      klantId: naar.ruimte === "werk" ? taak.klantId : null,
      assignedTo: naar.ruimte === "thuis" ? taak.assignedTo : null,
    };
    zetLijst(van.ruimte, { ...bron, items: bron.items.filter(i => i.id !== taak.id) });
    zetLijst(naar.ruimte, { ...doel, items: [...(doel.items || []), aangepast] });
    setDetail({ ruimte: naar.ruimte, listId: naar.listId, itemId: taak.id });
    meld(`↪︎ Verplaatst naar ${doel.icon} ${doel.name}`);
  }
  // Standaard staat het filter op Werk; zonder (open) werkruimte → Alles.
  useEffect(() => {
    if (!["open", "laden"].includes(werkStaat) && ruimteFilter === "werk") setRuimteFilter("alles");
  }, [werkStaat]); // eslint-disable-line react-hooks/exhaustive-deps
  // Call-notities die op dit toestel staan maar (nog) niet op de server
  // (bv. opslaan mislukt zonder verbinding): bij het laden alsnog bewaren.
  const conceptenGecheckt = useRef(false);
  useEffect(() => {
    if (werkStaat !== "open" || !werk || conceptenGecheckt.current) return;
    conceptenGecheckt.current = true;
    let sleutels = [];
    try { sleutels = Object.keys(localStorage).filter(k => k.startsWith("call-concept:")); } catch { return; }
    let hersteld = 0;
    for (const k of sleutels) {
      const id = k.slice("call-concept:".length);
      const c = leesCallConcept(id);
      const weg = () => { try { localStorage.removeItem(k); } catch { /* niets */ } };
      if (!c?.listId) { weg(); continue; }
      const l = lijstVan("werk", c.listId);
      const bestaand = l?.project?.calls?.find(x => x.id === id);
      const heeftInhoud = !!(String(c.notities || "").trim() || String(c.met || "").trim());
      if (!l || (!bestaand && !heeftInhoud) || (bestaand && (bestaand.bijgewerktOp || 0) + 2000 >= c.t)) {
        if (!l || Date.now() - c.t > 2 * 86400000 || bestaand) weg();
        continue;
      }
      if (bestaand && bestaand.notities === c.notities && bestaand.met === c.met && bestaand.datum === c.datum) { weg(); continue; }
      zetLijst("werk", bewaarCallInProject(l, { id, datum: c.datum, met: c.met, notities: c.notities }, [], { nieuwId: uid, wie: ik }));
      hersteld++;
    }
    if (hersteld) meld(`📞 ${hersteld === 1 ? "Call-notities" : `${hersteld} calls`} van dit toestel alsnog bewaard`);
  }, [werkStaat, werk]); // eslint-disable-line react-hooks/exhaustive-deps
  // Alle lijsten waar je vanuit het +-paneel een taak heen kunt sturen.
  const doelen = useMemo(() => {
    // Groepen: losse werktaken (lijsten zonder project) · projecten · thuis.
    const uit = [];
    if (werkStaat === "open") {
      const los = werkLijsten.filter(l => !l.project);
      los.forEach(l => uit.push({ ruimte: "werk", groep: "werk", listId: l.id, label: `${l.icon || "💼"} ${l.name}`, lopendProject: false }));
      // Nog geen losse werklijst? Dan maakt de eerste losse taak er een aan.
      if (!los.some(l => !l.mailInbox)) uit.unshift({ ruimte: "werk", groep: "werk", listId: null, label: "💼 Taken (los)", lopendProject: false });
      werkLijsten.filter(l => l.project && !l.project.afgerond).forEach(l => {
        const st = projectStatus(l);
        uit.push({ ruimte: "werk", groep: "project", listId: l.id, label: `${l.icon || "🎬"} ${l.name}`, lopendProject: st !== "aanvraag" && st !== "offerte" });
      });
    }
    thuisLijsten.forEach(l => uit.push({ ruimte: "thuis", groep: "thuis", listId: l.id, label: `${l.icon || "✅"} ${l.name}`, lopendProject: false }));
    if (!thuisLijsten.some(l => !l.mailInbox)) uit.push({ ruimte: "thuis", groep: "thuis", listId: null, label: "✅ Taken", lopendProject: false });
    return uit;
  }, [werkLijsten, thuisLijsten, werkStaat]);
  function voegToeNaar(ruimte, listId, tekst, extra, label) {
    const id = listId || standaardLijst(ruimte).id;
    const doel = ruimte === "werk" ? lijstVan("werk", id) : null;
    if (doel?.project?.klantId && !extra.klantId) extra = { ...extra, klantId: doel.project.klantId };
    voegToe(ruimte, id, tekst, extra);
    meld(`✓ Toegevoegd aan ${label || "de lijst"}${extra?.dueDate ? ` · ${datumKort(extra.dueDate).toLowerCase()}` : extra?.ooit ? " · ☕ als er tijd is" : ""}`);
  }
  function standaardLijst(ruimte) {
    const bron = ruimte === "werk" ? werkRef.current?.lists || [] : thuisRef.current.filter(l => l.type === "todo");
    const gewoon = bron.find(l => !l.mailInbox && !l.project);
    if (gewoon) return gewoon;
    const nieuw = nieuweLijstObject("Taken", ruimte === "werk" ? "💼" : "✅");
    zetLijst(ruimte, nieuw);
    return nieuw;
  }
  function voegToe(ruimte, listId, tekst, extraVelden = {}) {
    const slim = ontleedSnelleInvoer(tekst, chronoRef.current, new Date());
    const naam = slim.titel || tekst.trim();
    if (!naam) return;
    const doel = lijstVan(ruimte, listId);
    if (!doel) return;
    const taak = nieuweTaak({
      name: naam, category: doel.categories?.[0]?.id || null,
      dueDate: slim.dueDate, herinnering: slim.herinnering, herhaling: slim.herhaling, belangrijk: slim.belangrijk,
      ...extraVelden,
      ...(extraVelden.belangrijk || slim.belangrijk ? { belangrijk: true } : {}),
      ...(slim.dueDate && extraVelden.dueDate ? { dueDate: slim.dueDate } : {}),
      // "als er tijd is" in de tekst: geen dag, op de plank.
      ...(slim.ooit ? { ooit: true, dueDate: null, herinnering: null, mijnDag: null } : {}),
    }, { wie: ik });
    zetLijst(ruimte, { ...doel, items: [...(doel.items || []), taak] });
    if (taak.herinnering && meldingen === "uit") meld("🔔 Herinnering gezet — zet meldingen aan op dit toestel om 'm te krijgen");
  }

  // ── Meldingen op dit toestel ─────────────────────────────────────
  async function zetMeldingenAan() {
    setMeldingen("bezig");
    try {
      const p = await Notification.requestPermission();
      if (p !== "granted") { setMeldingen(p === "denied" ? "geweigerd" : "uit"); return; }
      const sleutel = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!sleutel) { setMeldingen("uit"); meld("⚠️ Pushmeldingen zijn op deze deployment nog niet ingericht (VAPID-sleutels)"); return; }
      const reg = await navigator.serviceWorker.ready;
      const bestaand = await reg.pushManager.getSubscription();
      const sub = bestaand || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToUint8Array(sleutel) });
      // Ook bij een bestaand abonnement opnieuw melden: dan weet de server
      // van wie dit toestel is (nodig voor werkherinneringen).
      await fetch("/api/push-subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: sub }) });
      setMeldingen("aan");
      meld("🔔 Meldingen staan aan op dit toestel");
    } catch {
      setMeldingen("uit");
      meld("⚠️ Meldingen aanzetten lukte niet");
    }
  }
  // Toestellen die al eerder (bv. via Abonnementen) meldingen aanzetten,
  // stilletjes koppelen aan de ingelogde persoon.
  useEffect(() => {
    if (meldingen !== "aan" || !ik) return;
    navigator.serviceWorker.ready.then(reg => reg.pushManager.getSubscription()).then(sub => {
      if (sub) fetch("/api/push-subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: sub }) });
    }).catch(() => {});
  }, [meldingen, ik]);

  // ── Alle taken met hun herkomst, voor de slimme overzichten ─────────
  const alleRegels = useMemo(() => {
    const regels = [];
    thuisLijsten.forEach(l => (l.items || []).forEach(item => regels.push({ ruimte: "thuis", lijst: l, item })));
    werkLijsten.forEach(l => (l.items || []).forEach(item => regels.push({ ruimte: "werk", lijst: l, item })));
    return regels;
  }, [thuisLijsten, werkLijsten]);
  const filterRuimte = (r) => ruimteFilter === "alles" || r.ruimte === ruimteFilter;
  const filterKlant = (r) => !klantFilter || (r.ruimte === "werk" && r.item.klantId === klantFilter);
  function regelsVoor(id) {
    const basis = alleRegels.filter(r => filterRuimte(r) && filterKlant(r));
    if (id === "mijndag") return basis.filter(r => isInMijnDag(r.item, vandaag));
    if (id === "belangrijk") return basis.filter(r => r.item.belangrijk && !r.item.checked);
    if (id === "aanmij") return basis.filter(r => r.ruimte === "thuis" && r.item.assignedTo === ik && !r.item.checked);
    if (id === "gepland") return basis.filter(r => !r.item.checked && planDatum(r.item));
    if (id === "plank") return basis.filter(r => isOpDePlank(r.item, vandaag));
    return basis;
  }
  // Aantallen op het overzicht: altijd over thuis én werk samen.
  const aantal = (id) => {
    const basis = alleRegels;
    if (id === "mijndag") return basis.filter(r => isInMijnDag(r.item, vandaag)).length;
    if (id === "belangrijk") return basis.filter(r => r.item.belangrijk && !r.item.checked).length;
    if (id === "aanmij") return basis.filter(r => r.ruimte === "thuis" && r.item.assignedTo === ik && !r.item.checked).length;
    if (id === "plank") return basis.filter(r => isOpDePlank(r.item, vandaag)).length;
    return basis.filter(r => !r.item.checked && planDatum(r.item)).length;
  };

  // ═══════════════════════ RENDER ═══════════════════════════════════
  if (laden) {
    return <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center" }}><p style={{ color: C.muted }}>Taken laden…</p></div>;
  }
  if (fout) {
    return (
      <div style={{ ...S.app, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 24, textAlign: "center" }}>
        <p style={{ fontWeight: 700, color: C.groen }}>{fout}</p>
        <button style={S.knop()} onClick={() => window.location.reload()}>Opnieuw proberen</button>
        <Link href="/" style={{ color: C.muted, fontSize: 13 }}>← Terug</Link>
      </div>
    );
  }

  const detailLijst = detail ? lijstVan(detail.ruimte, detail.listId) : null;
  const detailTaak = detailLijst?.items?.find(i => i.id === detail.itemId);

  return (
    <MargeContext.Provider value={{ ...marge, zet: zetMarge, eigenGeleerd: werk?.projectInstellingen?.eigenPosten || {}, zetEigenGeleerd, inzichten }}>
    <div style={S.app}>
      <Head><title>Taken — Ons Huishouden</title></Head>

      {weergave.soort === "overzicht" && (
        <Overzicht
          {...{ ik, status, thuisLijsten, werkLijsten, werkStaat, klanten, klantVan, mailInfo, meldingen, aantal, vandaag }}
          openNieuwProject={(sjabloonId) => setSheet({ soort: "nieuwProject", sjabloonId })}
          openLosProject={() => setSheet("losProject")}
          openOfferte={() => setSheet("offerte")}
          openAanvraag={() => setSheet("aanvraag")}
          openCijfers={() => setSheet("cijfers")}
          openBackup={() => setSheet("backup")}
          openRecent={() => setSheet("recent")} recentAantal={recent.length}
          openAkkoord={(listId) => setSheet({ soort: "akkoord", listId })}
          openAfwijzen={(listId) => setSheet({ soort: "afwijzen", listId })}
          openSjablonen={() => setSheet("sjablonen")}
          open={(w) => { setKlantFilter(null); setWeergave(w); setVoltooidOpen(false); }}
          nieuweLijst={(ruimte) => setSheet({ soort: "nieuweLijst", ruimte })}
          openPin={(modus) => { setPinModus(modus); setSheet("pin"); }}
          openMail={() => setSheet("mail")}
          openKlanten={() => setSheet("klanten")}
          afwezigheden={afwezigheden}
          openAfwezigheid={(start) => setSheet({ soort: "afwezigheid", start: start || null })}
          openWerkplanning={() => setSheet({ soort: "werkplanning" })}
          openImport={() => setSheet("import")}
          zetMeldingenAan={zetMeldingenAan}
          vergrendel={async () => { await post("/api/taken/pin", { actie: "vergrendel" }); setWerk(null); setWerkStaat("vergrendeld"); meld("🔒 Werkruimte vergrendeld op dit toestel"); }}
          kopieerAdres={async () => { if (mailInfo?.adres && await kopieer(mailInfo.adres)) meld("📋 E-mailadres gekopieerd"); }}
        />
      )}

      {weergave.soort === "slim" && (
        <SlimOverzicht
          id={weergave.id} regels={regelsVoor(weergave.id)} alleRegels={alleRegels}
          {...{ ruimteFilter, setRuimteFilter, klantFilter, setKlantFilter, klanten, werkStaat, vandaag, suggestiesOpen, setSuggestiesOpen, klantVan, chronoRef, doelen, voegToeNaar }}
          standaardDoel={(() => {
            const r = ruimteFilter === "werk" && werkStaat === "open" ? "werk" : "thuis";
            const l = (r === "werk" ? werkLijsten : thuisLijsten).find(x => !x.mailInbox && !x.project);
            return { ruimte: r, listId: l ? l.id : null };
          })()}
          basisExtra={{
            ...(weergave.id === "mijndag" ? { mijnDag: vandaag } : weergave.id === "belangrijk" ? { belangrijk: true } : weergave.id === "aanmij" ? { assignedTo: ik } : weergave.id === "gepland" ? { dueDate: vandaag } : weergave.id === "plank" ? { ooit: true } : {}),
            ...(klantFilter ? { klantId: klantFilter } : {}),
          }}
          terug={() => setWeergave({ soort: "overzicht" })}
          vink={(r) => vink(r.ruimte, r.lijst.id, r.item.id)}
          ster={(r) => zetVelden(r.ruimte, r.lijst.id, r.item.id, { belangrijk: !r.item.belangrijk })}
          openTaak={(r) => setDetail({ ruimte: r.ruimte, listId: r.lijst.id, itemId: r.item.id })}
          naarMijnDag={(r) => { zetVelden(r.ruimte, r.lijst.id, r.item.id, { mijnDag: vandaag }); meld("☀️ Toegevoegd aan Mijn dag"); }}
          voegToe={(tekst) => {
            const ruimte = ruimteFilter === "werk" && werkStaat === "open" ? "werk" : "thuis";
            const lijst = standaardLijst(ruimte);
            const extra = weergave.id === "mijndag" ? { mijnDag: vandaag }
              : weergave.id === "belangrijk" ? { belangrijk: true }
              : weergave.id === "aanmij" ? { assignedTo: ik }
              : weergave.id === "gepland" ? { dueDate: vandaag }
              : weergave.id === "plank" ? { ooit: true } : {};
            if (ruimte === "werk" && klantFilter) extra.klantId = klantFilter;
            voegToe(ruimte, lijst.id, tekst, extra);
          }}
        />
      )}

      {weergave.soort === "lijst" && (() => {
        const lijst = lijstVan(weergave.ruimte, weergave.listId);
        if (!lijst) return <LegeStaat terug={() => setWeergave({ soort: "overzicht" })} tekst="Deze lijst bestaat niet meer." />;
        return (
          <LijstWeergave
            ruimte={weergave.ruimte} lijst={lijst}
            {...{ klanten, klantFilter, setKlantFilter, klantVan, voltooidOpen, setVoltooidOpen, vandaag, chronoRef, doelen, voegToeNaar }}
            sjabloon={lijst.project ? sjablonen.find(t => t.id === lijst.project.sjabloonId) : null}
            verschuif={(data) => {
              wijzigLijst(weergave.ruimte, lijst.id, l => verschuifProject(l, data));
              meld("📅 Planning verschoven — open taken schuiven mee");
            }}
            zetProject={(velden) => wijzigLijst(weergave.ruimte, lijst.id, l => ({ ...l, project: { ...l.project, ...velden } }))}
            openLeren={() => setSheet({ soort: "leren", listId: lijst.id })}
            openOnderdelen={() => setSheet({ soort: "onderdelen", listId: lijst.id })}
            openCall={(callId) => setSheet({ soort: "call", listId: lijst.id, callId: callId || uid() })}
            openPlanning={() => setSheet({ soort: "planning", listId: lijst.id })}
            afwezigheden={afwezigheden}
            zetDagen={(dagen) => { wijzigLijst(weergave.ruimte, lijst.id, l => zetDraaidagen(l, dagen, { nieuwId: uid, wie: ik })); meld("🎬 Draaidagen bijgewerkt"); }}
            openCallsheet={(dagId) => setSheet({ soort: "callsheet", listId: lijst.id, dagId })}
            openOfferteVanAanvraag={() => setSheet({ soort: "offerteVanAanvraag", listId: lijst.id })}
            meld={meld}
            vulPlekken={() => vulPlekkenUitOfferte(lijst.id)}
            openVersie={(soort) => setSheet({ soort: "offerteVersie", listId: lijst.id, versieSoort: soort })}
            zetDeadline={(datum) => { wijzigLijst("werk", lijst.id, l => zetOfferteDeadline(l, datum, { wie: ik })); meld(`📅 Offerte uiterlijk ${datumKort(datum).toLowerCase()}`); }}
            zetOpzet={(opzet) => {
              const wasExtern = lijst.project?.opzet?.postDoorOns === false;
              const oudO = lijst.project?.opzet || {};
              const weerAan = REGEL_ZELF.find(r => opzet[r.vlag] === true && oudO[r.vlag] === false);
              const nuUit = REGEL_ZELF.find(r => opzet[r.vlag] === false && oudO[r.vlag] !== false);
              wijzigLijst(weergave.ruimte, lijst.id, l => pasOpzetToe(l, opzet, { vandaag, wie: ik, nieuwId: uid }));
              meld(opzet.postDoorOns && wasExtern ? "🎞️ Post weer bij ons — zet montage, grading en mix aan bij 🧩 Onderdelen"
                : weerAan?.extra ? `${weerAan.label} aan — staat in de planning`
                : weerAan && !(oudO[weerAan.bewaarIn] || []).length ? `${weerAan.label} weer bij ons — kies wat er nodig is bij 🧩 Onderdelen`
                : nuUit ? `${nuUit.label} uit — open taken daarvoor zijn weggehaald` : "⚙️ Opzet bijgewerkt");
            }}
            openAkkoord={() => setSheet({ soort: "akkoord", listId: lijst.id })}
            openAfwijzen={() => setSheet({ soort: "afwijzen", listId: lijst.id })}
            nagevraagd={() => { const n = (lijst.items || []).find(i => i.offerteNavraag && !i.checked); if (n) vink("werk", lijst.id, n.id); }}
            terug={() => setWeergave({ soort: "overzicht" })}
            vink={(i) => vink(weergave.ruimte, lijst.id, i.id)}
            ster={(i) => zetVelden(weergave.ruimte, lijst.id, i.id, { belangrijk: !i.belangrijk })}
            openTaak={(i) => setDetail({ ruimte: weergave.ruimte, listId: lijst.id, itemId: i.id })}
            voegToe={(tekst, extra = {}) => voegToe(weergave.ruimte, lijst.id, tekst, {
              ...(weergave.ruimte === "werk" && (klantFilter || lijst.project?.klantId) ? { klantId: klantFilter || lijst.project.klantId } : {}),
              ...extra,
            })}
            wijzig={(velden) => wijzigLijst(weergave.ruimte, lijst.id, l => ({ ...l, ...velden }))}
            verwijder={() => {
              if (!window.confirm(`Lijst "${lijst.name}" met ${(lijst.items || []).length} taken verwijderen?`)) return;
              zetLijst(weergave.ruimte, lijst, { verwijderd: true });
              setWeergave({ soort: "overzicht" });
              meld("🗑 Lijst verwijderd");
            }}
            wisVoltooid={() => {
              const n = (lijst.items || []).filter(i => i.checked).length;
              if (!n || !window.confirm(`${n} voltooide ${n === 1 ? "taak" : "taken"} definitief weghalen?`)) return;
              wijzigLijst(weergave.ruimte, lijst.id, l => ({ ...l, items: l.items.filter(i => !i.checked) }));
            }}
          />
        );
      })()}

      {detailTaak && (
        <TaakDetail
          ruimte={detail.ruimte} lijst={detailLijst} taak={detailTaak}
          {...{ ik, klanten, status, meldingen, zetMeldingenAan, vandaag, thuisLijsten, werkLijsten, werkStaat }}
          sluit={() => setDetail(null)}
          zet={(velden) => zetVelden(detail.ruimte, detail.listId, detail.itemId, velden)}
          vink={() => vink(detail.ruimte, detail.listId, detail.itemId)}
          rondAf={() => { const l = lijstVan(detail.ruimte, detail.listId); const i = l?.items?.find(x => x.id === detail.itemId); if (!i) return;
            wijzigTaak(detail.ruimte, detail.listId, detail.itemId, () => rondHerhalingAf(i, { wie: ik }));
            meld(`✓ ${i.name.length > 32 ? i.name.slice(0, 31) + "…" : i.name} — afgerond, komt niet meer terug`, () => wijzigTaak(detail.ruimte, detail.listId, detail.itemId, () => i)); }}
          verwijder={() => verwijderTaak(detail.ruimte, detail.listId, detail.itemId)}
          verplaats={(naar) => verplaatsTaak(detail, naar)}
          nieuweKlant={maakKlant}
          contacten={contacten} onthoud={(b) => onthoud(b, detailLijst)}
          wijzigLaatste={(fn) => wijzigTaak(detail.ruimte, detail.listId, detail.itemId, i => ({ ...fn(i), lastActionBy: ik, lastActionAt: Date.now() }))}
        />
      )}

      {sheet?.soort === "nieuweLijst" && (
        <NieuweLijstSheet ruimte={sheet.ruimte} sluit={() => setSheet(null)} maak={(naam, icoon) => {
          const nieuw = nieuweLijstObject(naam, icoon);
          zetLijst(sheet.ruimte, nieuw);
          setSheet(null);
          setWeergave({ soort: "lijst", ruimte: sheet.ruimte, listId: nieuw.id });
        }} />
      )}
      {sheet === "pin" && (
        <PinSheet modus={pinModus} setModus={setPinModus} ik={ik} sluit={() => setSheet(null)}
          klaar={async () => { setSheet(null); lastWriteRef.current = 0; await verversAlles(true); }} />
      )}
      {sheet === "mail" && (
        <MailSheet ik={ik} info={mailInfo} setInfo={setMailInfo} sluit={() => setSheet(null)} meld={meld} />
      )}
      {sheet === "klanten" && (
        <KlantenSheet klanten={werk?.klanten || []} sluit={() => setSheet(null)} opslaan={(lijst) => {
          const next = { ...werkRef.current, klanten: lijst };
          werkRef.current = next; setWerk(next); lastWriteRef.current = Date.now();
          post("/api/taken/werk", { klanten: lijst });
        }} />
      )}
      {sheet?.soort === "offerteVersie" && (() => {
        const lijst = lijstVan("werk", sheet.listId);
        if (!lijst?.project) return null;
        return (
          <OfferteVersieSheet lijst={lijst} soort={sheet.versieSoort} vandaag={vandaag} sluit={() => setSheet(null)}
            maak={(velden) => {
              let l = voegOfferteVersieToe(lijstVan("werk", lijst.id), velden, { nieuwId: uid });
              const nieuw = l.project.offertes[l.project.offertes.length - 1];
              let extra = "";
              // Herziene offerte in een lopend project: plekken bijwerken.
              if (nieuw.status === "gekozen" && nieuw.specificatie && projectStatus(l) !== "offerte" && projectStatus(l) !== "aanvraag") {
                const r = synchroniseerPlekken(l, nieuw.specificatie, { nieuwId: uid });
                l = r.lijst;
                extra = [r.toegevoegd && `${r.toegevoegd} plekken erbij`, r.bijgewerkt && `${r.bijgewerkt} budgetten aangepast`, r.verwijderd && `${r.verwijderd} lege plekken weg`, r.vervallen && `⚠️ ${r.vervallen} met naam staan niet meer in de offerte`].filter(Boolean).join(", ");
              }
              zetLijst("werk", l);
              setSheet(null);
              meld(`${nieuw.soort === "revisie" ? "↻" : "＋"} ${nieuw.naam} vastgelegd${nieuw.wijzigingen ? ` — ${nieuw.wijzigingen.samenvatting}` : ""}${extra ? ` · ${extra}` : ""}`);
            }} />
        );
      })()}
      {sheet === "recent" && <RecentAfgevinktSheet items={recent} vandaag={vandaag} sluit={() => setSheet(null)}
        terugzetten={(x) => { wijzigTaak(x.ruimte, x.lijst.id, x.item.id, t => zetTaakTerug(t, { wie: ik })); meld(`↩︎ "${x.item.name}" teruggezet`); }} />}
      {sheet === "backup" && <BackupSheet sluit={() => setSheet(null)} meld={meld} naHerstel={() => { lastWriteRef.current = 0; verversAlles(true); }} />}
      {sheet === "cijfers" && <CijfersSheet lijsten={werk?.lists || []} klanten={werk?.klanten || []} sluit={() => setSheet(null)} />}
      {sheet === "losProject" && (
        <LosProjectSheet {...{ klanten }} nieuweKlant={maakKlant} sluit={() => setSheet(null)} heeftSjablonen={sjablonen.length > 0}
          naarSjabloon={() => setSheet({ soort: "nieuwProject", sjabloonId: null, offerteNietDoorMij: true })}
          maak={(velden) => {
            const lijst = maakLosProject({ ...velden, vandaag, wie: ik, nieuwId: uid });
            zetLijst("werk", lijst);
            setSheet(null);
            setKlantFilter(null);
            setWeergave({ soort: "lijst", ruimte: "werk", listId: lijst.id });
            meld(`📂 Project "${lijst.name}" aangemaakt`);
          }} />
      )}
      {sheet === "aanvraag" && (
        <AanvraagSheet {...{ klanten, vandaag }} alleKlanten={werk?.klanten || []} nieuweKlant={maakKlant} sluit={() => setSheet(null)}
          maak={({ naam, klantId, tekst, gesprekDatum, offerteUiterlijk }) => {
            const herkend = leesIntake(tekst, { vandaag, klanten: werkRef.current?.klanten || [] });
            const lijst = maakAanvraag({ naam, klantId: klantId || herkend.klantId || null, intakeTekst: tekst, herkend, vandaag, gesprekDatum, offerteUiterlijk, wie: ik, nieuwId: uid });
            zetLijst("werk", lijst);
            setSheet(null);
            setWeergave({ soort: "lijst", ruimte: "werk", listId: lijst.id });
            meld(`📞 Aanvraag "${naam}" vastgelegd — offerte uiterlijk ${datumKort(lijst.items[0].dueDate).toLowerCase()}`);
          }} />
      )}
      {sheet?.soort === "offerteVanAanvraag" && (() => {
        const lijst = lijstVan("werk", sheet.listId);
        if (!lijst) return null;
        return (
          <OfferteSheet {...{ klanten, vandaag }} vanAanvraag={lijst} nieuweKlant={maakKlant} sluit={() => setSheet(null)}
            maak={(opties) => {
              const basisNieuw = aanvraagNaarOfferte(lijstVan("werk", lijst.id), { ...opties, vandaag, wie: ik, nieuwId: uid });
              const nieuw = opties.specificatie ? { ...basisNieuw, project: { ...basisNieuw.project, offerte: { ...basisNieuw.project.offerte, specificatie: opties.specificatie, werkelijk: {} } } } : basisNieuw;
              zetLijst("werk", nieuw);
              setSheet(null);
              const nav = nieuw.items.find(i => i.offerteNavraag);
              meld(`📨 Offerte verstuurd — eerste navraag ${datumKort(nav.dueDate)} om ${nav.herinnering.slice(11)}`);
            }} />
        );
      })()}
      {sheet === "offerte" && (
        <OfferteSheet {...{ klanten, vandaag }} nieuweKlant={maakKlant} sluit={() => setSheet(null)}
          maak={(opties) => {
            const basis = maakOfferte({ ...opties, vandaag, wie: ik, nieuwId: uid });
            const lijst = { ...basis, project: { ...basis.project, deliverables: normaliseerDeliverables(opties.deliverables),
              ...(opties.specificatie ? { offerte: { ...basis.project.offerte, specificatie: opties.specificatie, werkelijk: {} } } : {}) } };
            zetLijst("werk", lijst);
            setSheet(null);
            meld(`📨 Offerte vastgelegd — eerste navraag ${datumKort(lijst.items[0].dueDate)} om ${lijst.items[0].herinnering.slice(11)}`);
          }} />
      )}
      {sheet?.soort === "akkoord" && (() => {
        const lijst = lijstVan("werk", sheet.listId);
        if (!lijst) return null;
        return (
          <NieuwProjectSheet {...{ sjablonen, klanten, vandaag }} vanOfferte={lijst} nieuweKlant={maakKlant} sluit={() => setSheet(null)}
            voorstel={(() => {
              const spec = lijst.project?.offerte?.specificatie;
              const h = spec ? herkenUitOfferte(spec, { vandaag }) : leesIntake(lijst.project?.intake?.tekst || "", { vandaag });
              const offerteBedrag = lijst.project?.offerte?.bedrag;
              return kiesSjabloon(sjablonen, werk?.lists || [], { bedrag: offerteBedrag ?? lijst.project?.budget ?? null, draaidagen: h.draaidagen || null, bron: offerteBedrag != null ? "offerte" : "budget" });
            })()}
            maak={(sjabloon, opties) => {
              const nu = Date.now();
              const basis = lijstVan("werk", lijst.id);
              const metKeuze = opties.versieId ? kiesOfferteVersie(basis, opties.versieId) : basis;
              rondStartAf(startMetOnderdelen(offerteAkkoord(metKeuze, sjabloon, { ...opties, akkoordOp: vandaag, vandaag, wie: ik, nu, nieuwId: uid }), sjabloon, opties), opties);
              setSheet(null);
              setWeergave({ soort: "lijst", ruimte: "werk", listId: lijst.id });
              meld(`🎉 Akkoord! Productie van "${lijst.name}" gestart`);
            }} />
        );
      })()}
      {sheet?.soort === "werkplanning" && (
        <WerkplanningSheet werkLijsten={werkLijsten} klantVan={klantVan} vandaag={vandaag} ik={ik} sluit={() => setSheet(null)}
          openProjectPlanning={(id) => { setWeergave({ soort: "lijst", ruimte: "werk", listId: id }); setSheet({ soort: "planning", listId: id }); }}
          openLijst={(id) => { setSheet(null); setWeergave({ soort: "lijst", ruimte: "werk", listId: id }); }}
          openAfwezigheid={(start) => setSheet({ soort: "afwezigheid", start, terug: { soort: "werkplanning" } })} />
      )}
      {sheet?.soort === "afwezigheid" && (
        <AfwezigheidSheet afwezigheden={afwezigheden} klanten={klanten.filter(k => !k.gearchiveerd)} klantVan={klantVan} namen={afwezigNamen} vandaag={vandaag}
          start={sheet.start} sluit={() => setSheet(sheet.terug || null)}
          bewaar={(next) => { bewaarAfwezigheden(next); meld("🏖️ Afwezigheid bewaard"); }} />
      )}
      {sheet?.soort === "planning" && (() => {
        const lijst = lijstVan("werk", sheet.listId);
        if (!lijst) return null;
        const klant = klantVan(lijst.project?.klantId);
        const metSuggesties = [...new Set([
          ...callsVan(lijst.project).map(c => c.met).filter(Boolean),
          ...(klant ? [klant.naam] : []),
          ...contacten.map(c => c.naam).filter(Boolean),
        ])].slice(0, 60);
        return (
          <PlanningSheet lijst={lijst} vandaag={vandaag} sluit={() => setSheet(null)} metSuggesties={metSuggesties}
            afwezigheden={afwezigheden} klantVan={klantVan}
            openAfwezigheid={() => setSheet({ soort: "afwezigheid", terug: { soort: "planning", listId: lijst.id } })}
            verzetMomentFn={(itemId, waarde, keten) => {
              const r = verzetMoment(lijstVan("werk", lijst.id), itemId, waarde, { keten });
              zetLijst("werk", r.lijst);
              return r;
            }}
            verschuifAnker={(data) => {
              const l = verschuifProject(lijstVan("werk", lijst.id), data);
              zetLijst("werk", l);
              return l;
            }}
            planCall={({ onderwerp, met, datum, tijd }) => {
              const l = lijstVan("werk", lijst.id);
              const callId = uid(), taakId = uid();
              const naam = `📞 ${onderwerp?.trim() || "Call"}${met?.trim() ? ` met ${met.trim()}` : ""}`;
              const taak = { ...nieuweTaak({
                name: naam, category: faseVoorDatum(l.project, datum), dueDate: datum,
                herinnering: tijd ? `${datum}T${tijdMin(tijd, 60)}` : null, klantId: l.project?.klantId || null, note: tijd ? `Om ${tijd}` : "",
              }, { wie: ik }), id: taakId, callMoment: true };
              zetLijst("werk", bewaarCallInProject(l, { id: callId, datum, tijd: tijd || null, met: met || "", onderwerp: onderwerp?.trim() || "Call", momentTaakId: taakId, notities: "" }, [taak], { nieuwId: uid, wie: ik }));
              return taakId;
            }}
            openMomentCall={(taak) => {
              const l = lijstVan("werk", lijst.id);
              const bestaand = callVoorMoment(l, taak);
              setSheet({
                soort: "call", listId: lijst.id, callId: bestaand?.id || uid(), terug: { soort: "planning", listId: lijst.id },
                voorinvulling: { datum: taak.dueDate, tijd: momentTijd(taak) || "", met: klant?.naam || "", onderwerp: taak.name.replace(/^📞\s*/, ""), momentTaakId: taak.id },
              });
            }}
            schuif={(itemId, datum, modus) => {
              const l = lijstVan("werk", lijst.id);
              const r = modus === "keten" ? schuifKeten(l, itemId, datum) : schuifPlanning(l, itemId, datum, { meeschuiven: modus === "alles" });
              zetLijst("werk", r.lijst);
              return r;
            }}
            koppel={(itemId, naId) => { const r = zetAfhankelijkheid(lijstVan("werk", lijst.id), itemId, naId); if (!r.fout) zetLijst("werk", r.lijst); return r; }}
            voegVoorganger={(itemId, naId) => { const voor = lijstVan("werk", lijst.id); const r = voegVoorgangerToe(voor, itemId, naId); if (r.fout) return r; zetLijst("werk", r.lijst); return { ...r, meegeschoven: vergelijkPlanning(voor, r.lijst).verschoven.map(v => v.id).filter(id => id !== itemId) }; }}
            haalVoorgangerWeg={(itemId, naId) => { const r = verwijderVoorganger(lijstVan("werk", lijst.id), itemId, naId); zetLijst("werk", r.lijst); return r; }}
            wachtDagen={(itemId, n, naId) => { const r = zetWachtDagen(lijstVan("werk", lijst.id), itemId, n, naId); zetLijst("werk", r.lijst); return r; }}
            zetDuurFn={(itemId, n) => { const r = zetDuur(lijstVan("werk", lijst.id), itemId, n); zetLijst("werk", r.lijst); return r; }}
            voorbeeldAnker={(data) => verschuifProject(lijstVan("werk", lijst.id), data)}
            bewaarKeten={() => {
              const l = lijstVan("werk", lijst.id);
              const sj = sjablonen.find(x => x.id === l.project?.sjabloonId);
              if (!sj) return "Sjabloon niet gevonden.";
              const { sjabloon, aangepast } = bewaarKetenInSjabloon(sj, l);
              bewaarSjablonen(sjablonen.map(x => (x.id === sj.id ? sjabloon : x)));
              return aangepast ? `📐 ${aangepast} ${aangepast === 1 ? "stap" : "stappen"} bijgewerkt in "${sj.naam}" — het volgende project begint met deze keten.` : `📐 "${sj.naam}" had deze keten al.`;
            }}
            stelVoor={(overschrijf) => { const r = leidAfhankelijkhedenAf(lijstVan("werk", lijst.id), { overschrijf }); zetLijst("werk", r.lijst); return r; }}
            herstel={(snapshot) => wijzigLijst("werk", lijst.id, l => ({
              ...l,
              // Project-datums en calls terug (draaidag/oplevering/geplande calls).
              ...(snapshot._project ? { project: { ...l.project, draaidag: snapshot._project.draaidag, opleverdatum: snapshot._project.opleverdatum, calls: snapshot._project.calls, ...(snapshot._project.draaidagen ? { draaidagen: snapshot._project.draaidagen } : {}) } } : {}),
              // Taken die na de momentopname zijn ingepland (geplande calls) weer weg.
              items: l.items.filter(i => snapshot[i.id] || !i.callMoment).map(i => {
                const s = snapshot[i.id];
                if (!s) return i;
                const { naId: _a, naDagen: _b, voorgangers: _c, duur: _d, ...rest } = { ...i, dueDate: s.dueDate, herinnering: s.herinnering, note: s.note, datumHandmatig: s.datumHandmatig };
                return { ...rest, ...(s.voorgangers?.length ? { voorgangers: s.voorgangers } : {}), ...(s.duur > 1 ? { duur: s.duur } : {}) };
              }),
            }))}
            zetVast={(itemId, vast) => zetVelden("werk", lijst.id, itemId, { vast: vast || false })}
            weekendWeg={(ids) => {
              wijzigLijst("werk", lijst.id, l => ({ ...l, items: l.items.map(i => {
                if (!ids.includes(i.id)) return i;
                const d = werkdagVoorTaak(i, vandaag);
                return { ...i, dueDate: d, ...(i.herinnering ? { herinnering: `${d}T${i.herinnering.slice(11, 16)}` } : {}) };
              }) }));
              meld(`📅 ${ids.length} ${ids.length === 1 ? "deadline" : "deadlines"} naar een werkdag verzet`);
            }} />
        );
      })()}
      {sheet?.soort === "call" && (() => {
        const lijst = lijstVan("werk", sheet.listId);
        if (!lijst) return null;
        const klant = klantVan(lijst.project?.klantId);
        const metSuggesties = [...new Set([
          ...callsVan(lijst.project).map(c => c.met).filter(Boolean),
          ...(klant ? [klant.naam] : []),
          ...contacten.map(c => c.naam).filter(Boolean),
        ])].slice(0, 60);
        return (
          <CallSheet key={sheet.callId} lijst={lijst} callId={sheet.callId} vandaag={vandaag} chronoRef={chronoRef} metSuggesties={metSuggesties}
            voorinvulling={sheet.voorinvulling || null}
            afwezigheden={afwezigheden} klantNaam={klant?.naam || ""}
            voegAfwezigheidToe={(a) => {
              if (!a.naam) { setSheet({ soort: "afwezigheid", start: { ...a, klantId: lijst.project?.klantId || "" }, terug: sheet }); return; }
              const isKlant = !!lijst.project?.klantId && !(lijst.items || []).some(i => (i.bezetting || []).some(b => b.naam && noemtPersoon(b.naam, a.naam)));
              bewaarAfwezigheden([...afwezigheden, normAfwezigheid({ ...a, id: uid(), klantId: isKlant ? lijst.project.klantId : null })]);
              meld(`🏖️ ${a.naam} afwezig ${periodeKort(a).toLowerCase()} — toegevoegd`);
            }}
            sluit={() => setSheet(sheet.terug || null)}
            bewaarCall={(c) => wijzigLijst("werk", lijst.id, l => synchroniseerMomentMetCall(bewaarCallInProject(l, c, [], { nieuwId: uid, wie: ik }), c))}
            voegTaakToe={(c, t) => wijzigLijst("werk", lijst.id, l => {
              const lopend = !!l.project && !["aanvraag", "offerte"].includes(projectStatus(l));
              const herkomst = `📞 Uit call van ${new Date(`${c.datum || vandaag}T12:00`).toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" })}${c.met?.trim() ? ` met ${c.met.trim()}` : ""}`;
              const taak = { ...nieuweTaak({
                name: t.titel, category: lopend ? (t.fase || "pre") : (l.categories?.[0]?.id || null),
                dueDate: t.dueDate || null, herinnering: t.dueDate ? t.herinnering || null : null,
                klantId: l.project?.klantId || null, note: herkomst,
              }, { wie: ik }), callBron: t.bron };
              return bewaarCallInProject(l, c, [taak], { nieuwId: uid, wie: ik });
            })}
            wijzigTaak={(itemId, velden) => zetVelden("werk", lijst.id, itemId, velden)}
            verwijderTaak={(itemId) => wijzigLijst("werk", lijst.id, l => ({ ...l, items: (l.items || []).filter(i => i.id !== itemId) }))}
            verwijder={() => { zetLijst("werk", verwijderCall(lijstVan("werk", lijst.id), sheet.callId)); setSheet(null); meld("🗑️ Call verwijderd — de taken blijven staan"); }}
          />
        );
      })()}
      {sheet?.soort === "onderdelen" && (() => {
        const lijst = lijstVan("werk", sheet.listId);
        if (!lijst) return null;
        const sjabloon = sjablonen.find(t => t.id === lijst.project?.sjabloonId);
        return (
          <OnderdelenSheet lijst={lijst} sjabloon={sjabloon} vandaag={vandaag} sluit={() => setSheet(null)}
            toepassen={(onderdelen, meetings, deliverables, eigenPlanning) => {
              const na = pasOnderdelenToe(lijstVan("werk", lijst.id), onderdelen, { draaidag: lijst.project.draaidag, vandaag, meetings, deliverables, eigenPlanning, wie: ik, nieuwId: uid });
              zetLijst("werk", { ...na, project: { ...na.project, opzet: extrasUitOnderdelen(standaardOpzet(na.project), onderdelen) } });
              // Nieuwe eigen afspraken onthouden bij het sjabloon (voor de suggesties).
              const oudeIds = new Set((lijst.project.eigenPlanning || []).map(e => e.id));
              const nieuwe = eigenPlanning.filter(e => !oudeIds.has(e.id));
              if (sjabloon && nieuwe.length) bewaarSjablonen(sjablonen.map(t => (t.id === sjabloon.id ? onthoudPlanningNamen(t, nieuwe) : t)));
              setSheet(null);
              meld("🧩 Onderdelen bijgewerkt");
            }} />
        );
      })()}
      {sheet?.soort === "callsheet" && (() => {
        const lijst = lijstVan("werk", sheet.listId);
        if (!lijst?.project) return null;
        return (
          <CallsheetSheet lijst={lijst} dagId={sheet.dagId} klant={klantVan(lijst.project.klantId)}
            instellingen={werk?.callsheet || {}} logos={werk?.logos || []}
            sluit={() => setSheet(null)}
            kiesDag={(dagId) => setSheet({ ...sheet, dagId })}
            bewaar={bewaarCallsheet} bewaarInstellingen={bewaarCallsheetInstellingen} voegLogoToe={voegLogoToe} meld={meld} />
        );
      })()}
      {sheet?.soort === "afwijzen" && (() => {
        const lijst = lijstVan("werk", sheet.listId);
        if (!lijst) return null;
        return (
          <AfwijzenSheet lijst={lijst} sluit={() => setSheet(null)} bevestig={(reden) => {
            zetLijst("werk", offerteAfgewezen(lijst, { datum: vandaag, reden }));
            setSheet(null);
            setWeergave({ soort: "overzicht" });
            meld("Offerte gearchiveerd als afgewezen");
          }} />
        );
      })()}
      {sheet?.soort === "nieuwProject" && (
        <NieuwProjectSheet
          {...{ sjablonen, klanten, vandaag }} startSjabloonId={sheet.sjabloonId} nieuweKlant={maakKlant} startOfferteNietDoorMij={!!sheet.offerteNietDoorMij}
          sluit={() => setSheet(null)}
          maak={(sjabloon, opties) => {
            const lijst = rondStartAf(startMetOnderdelen(maakProjectUitSjabloon(sjabloon, { ...opties, vandaag, wie: ik, nieuwId: uid }), sjabloon, opties), opties);
            setSheet(null);
            setKlantFilter(null);
            setWeergave({ soort: "lijst", ruimte: "werk", listId: lijst.id });
            meld(`🎬 Project "${lijst.name}" gestart met ${lijst.items.length} taken`);
          }}
        />
      )}
      {sheet === "sjablonen" && (
        <SjablonenSheet {...{ sjablonen }} sluit={() => setSheet(null)} bewaar={bewaarSjablonen}
          startProject={(id) => setSheet({ soort: "nieuwProject", sjabloonId: id })} meld={meld} />
      )}
      {sheet?.soort === "leren" && (() => {
        const lijst = lijstVan("werk", sheet.listId);
        const sjabloon = lijst?.project ? sjablonen.find(t => t.id === lijst.project.sjabloonId) : null;
        return (
          <LeerSheet lijst={lijst} sjabloon={sjabloon} sluit={() => setSheet(null)} nacalculatie={nacalculatieVan(lijst)}
            toepassen={(voorstellen, gekozen, afronden) => {
              if (sjabloon) {
                const nieuw = pasLeerVoorstellenToe(sjabloon, lijst, voorstellen, gekozen, uid, { metTiming: !lijst.project.geleerdOp });
                bewaarSjablonen(sjablonen.map(t => (t.id === sjabloon.id ? nieuw : t)));
              }
              wijzigLijst("werk", lijst.id, l => {
                const nac = afronden ? nacalculatieVan(l) : null;
                return { ...l, project: { ...l.project, geleerdOp: Date.now(), afgerond: afronden || l.project.afgerond, ...(nac ? { nacalculatie: nac } : {}) } };
              });
              setSheet(null);
              if (afronden) setWeergave({ soort: "overzicht" });
              meld(gekozen.length ? `🧠 Sjabloon bijgewerkt (${gekozen.length} ${gekozen.length === 1 ? "aanpassing" : "aanpassingen"})` : "🧠 Timing vastgelegd voor een volgende keer");
            }} />
        );
      })()}
      {sheet === "import" && (
        <ImportSheet
          {...{ thuisLijsten, werkLijsten, werkStaat, chronoRef, ik }}
          sluit={() => setSheet(null)}
          importeer={({ ruimte, listId, groepen, perKopje, datums }) => {
            let n = 0;
            const maakTaken = (taken, lijst) => taken.map(t => {
              const slim = datums ? ontleedSnelleInvoer(t.tekst, chronoRef.current, new Date()) : { titel: t.tekst };
              n++;
              return nieuweTaak({
                name: slim.titel || t.tekst, category: lijst.categories?.[0]?.id || null,
                dueDate: slim.dueDate || null, herinnering: slim.herinnering || null, herhaling: slim.herhaling || null, belangrijk: !!slim.belangrijk,
                substappen: t.substappen.map(s => ({ id: uid(), tekst: s, afgevinkt: false })),
              }, { wie: ik, id: uid() });
            });
            if (perKopje) {
              const doelZonderKop = listId === "__nieuw" ? null : lijstVan(ruimte, listId);
              for (const g of groepen) {
                const bestaand = g.lijstNaam ? (ruimte === "werk" ? werkRef.current?.lists || [] : thuisRef.current).find(l => l.name.toLowerCase() === g.lijstNaam.toLowerCase() && (ruimte === "werk" || l.type === "todo")) : null;
                const lijst = bestaand || (g.lijstNaam ? nieuweLijstObject(g.lijstNaam, "📋") : doelZonderKop || nieuweLijstObject("Geïmporteerd", "📥"));
                const actueel = lijstVan(ruimte, lijst.id) || lijst;
                zetLijst(ruimte, { ...actueel, items: [...(actueel.items || []), ...maakTaken(g.taken, actueel)] });
              }
            } else {
              const lijst = listId === "__nieuw" ? nieuweLijstObject("Geïmporteerd", "📥") : lijstVan(ruimte, listId);
              const alle = groepen.flatMap(g => g.taken);
              zetLijst(ruimte, { ...lijst, items: [...(lijst.items || []), ...maakTaken(alle, lijst)] });
            }
            setSheet(null);
            meld(`✅ ${n} ${n === 1 ? "taak" : "taken"} geïmporteerd`);
          }}
        />
      )}

      {toast && (
        <div role="status" style={{ position: "fixed", left: "50%", bottom: 96, transform: "translateX(-50%)", background: C.tekst, color: "#FAF6F0", borderRadius: 14, padding: "10px 14px", fontSize: 14, zIndex: 300, display: "flex", flexWrap: "wrap", rowGap: 6, columnGap: 16, alignItems: "center", maxWidth: "calc(100% - 32px)", width: toast.extra ? "max-content" : undefined, boxShadow: "0 8px 24px rgba(0,0,0,.2)" }}>
          <span style={toast.extra ? { flex: "1 1 100%" } : undefined}>{toast.tekst}</span>
          {toast.ongedaan && <button style={{ ...S.knop("transparent", "#F2C9B4"), padding: 0, whiteSpace: "nowrap" }} onClick={() => { toast.ongedaan(); setToast(null); }}>Ongedaan maken</button>}
          {toast.extra && <button style={{ ...S.knop("transparent", "#B8E0C8"), padding: 0, whiteSpace: "nowrap" }} onClick={() => { const a = toast.extra.actie; setToast(null); a(); }}>{toast.extra.label}</button>}
        </div>
      )}
    </div>
    </MargeContext.Provider>
  );
}
