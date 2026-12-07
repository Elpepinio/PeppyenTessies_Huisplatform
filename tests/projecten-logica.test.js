const fs = require("fs");
const path = require("path");
const { sectie, test, samenvatting } = require("./testhulp.js");

// Beide bestanden zijn puur; projecten-logica importeert alleen uit
// taken-logica. We laden ze achter elkaar (zonder import/export-regels), zodat
// de tests de echte, actuele code controleren.
const lees = (f) => fs.readFileSync(path.join(__dirname, "../lib", f), "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "");
const bron = lees("taken-logica.js") + "\n" + lees("projecten-logica.js");
const namen = [...bron.matchAll(/^(?:function|const) ([A-Za-z_]\w*)/gm)].map(m => m[1]);
const P = new Function(`${bron}\nreturn { ${[...new Set(namen)].join(", ")} };`)();

let teller = 0;
const nieuwId = () => `id${++teller}`;
const klein = P.STANDAARD_SJABLONEN.find(t => t.id === "commercial-klein");
const groot = P.STANDAARD_SJABLONEN.find(t => t.id === "commercial-groot");

sectie("Standaardsjablonen — compleet en geldig");
for (const t of P.STANDAARD_SJABLONEN) {
  const ids = t.stappen.map(s => s.id);
  test(`${t.naam}: unieke stap-id's`, new Set(ids).size === ids.length);
  test(`${t.naam}: alle drie de fases komen voor`, ["pre", "productie", "post"].every(f => t.stappen.some(s => s.fase === f)));
  test(`${t.naam}: alle stappen zijn geldig (normaliseren verandert niets)`, t.stappen.every(s => JSON.stringify(P.normaliseerStap(s, nieuwId)) === JSON.stringify(s)));
  test(`${t.naam}: bevat mensen, documenten én regelen/doorsturen`, ["persoon", "document", "regelen"].every(k => t.stappen.some(s => s.soort === k)));
}
test("groot sjabloon heeft de AAF-stap naar de geluidsstudio", groot.stappen.some(s => /AAF/.test(s.tekst)));

sectie("Project maken vanuit sjabloon");
const proj = P.maakProjectUitSjabloon(klein, { naam: "Häcker", klantId: "k1", draaidag: "2026-12-10", opleverdatum: "2026-12-24", vandaag: "2026-11-22", wie: "Pepijn", nu: 1000, nieuwId });
const zoek = (stapId) => proj.items.find(i => i.sjabloonStapId === stapId);
test("één taak per stap", proj.items.length === klein.stappen.length);
test("draaidag-stap: 14 dagen vóór draaidag", zoek("k-script").dueDate === "2026-11-26");
test("oplever-stap: 7 dagen vóór oplevering", zoek("k-montage").dueDate === "2026-12-17");
test("fase wordt de categorie, soort/anker/offset gaan mee", zoek("k-crew").category === "pre" && zoek("k-crew").soort === "persoon" && zoek("k-crew").anker === "draai" && zoek("k-crew").offset === -14);
test("klant gaat mee naar elke taak", proj.items.every(i => i.klantId === "k1"));
test("lijst heeft de drie fases als categorieën", proj.categories.map(c => c.id).join() === "pre,productie,post");
test("projectgegevens bewaard", proj.project.draaidag === "2026-12-10" && proj.project.stapIds.length === klein.stappen.length && proj.project.sjabloonId === "commercial-klein");
test("taken staan per fase op volgorde", proj.items.findIndex(i => i.category === "post") > proj.items.findIndex(i => i.category === "productie"));
const laat = P.maakProjectUitSjabloon(klein, { naam: "Spoed", draaidag: "2026-11-29", vandaag: "2026-11-22", nieuwId });
test("deadline in het verleden komt op vandaag", laat.items.find(i => i.sjabloonStapId === "k-offerte").dueDate === "2026-11-22");
test("zonder opleverdatum: standaarddoorlooptijd", laat.project.opleverdatum === "2026-12-13");
const laatEcht = P.maakProjectUitSjabloon(klein, { naam: "Spoed", draaidag: "2026-11-29", vandaag: "2026-11-22", verledenNaarVandaag: false, nieuwId });
test("…tenzij uitgezet", laatEcht.items.find(i => i.sjabloonStapId === "k-offerte").dueDate === "2026-11-04");
test("gebruik wordt geteld", P.registreerGebruik(P.STANDAARD_SJABLONEN, "commercial-klein")[0].gebruikt === 1);

sectie("Draaidag verschuift → taken schuiven mee");
const metAfgevinkt = { ...proj, items: proj.items.map(i => (i.sjabloonStapId === "k-offerte" ? { ...i, checked: true } : i)) };
const verschoven = P.verschuifProject(metAfgevinkt, { draaidag: "2026-12-12" });
const v = (id) => verschoven.items.find(i => i.sjabloonStapId === id);
test("open draai-stap schuift 2 dagen (za → vrijdag ervoor)", v("k-script").dueDate === "2026-11-27");
test("oplever-stap blijft staan als alleen de draaidag wijzigt", v("k-montage").dueDate === "2026-12-17");
test("afgevinkte taak blijft ongemoeid", v("k-offerte").dueDate === zoek("k-offerte").dueDate);
test("projectdatum bijgewerkt", verschoven.project.draaidag === "2026-12-12");
test("oplevering verschuiven schuift post-stappen", P.verschuifProject(proj, { opleverdatum: "2026-12-31" }).items.find(i => i.sjabloonStapId === "k-oplever").dueDate === "2026-12-31");

sectie("Voortgang per fase");
const vg = P.projectVoortgang(metAfgevinkt);
test("pre: 1 klaar", vg[0].klaar === 1 && vg[0].totaal === klein.stappen.filter(s => s.fase === "pre").length);

sectie("Leren — wat deed je anders dan het sjabloon?");
const dag = (s) => new Date(...s.split("-").map((x, i) => (i === 1 ? +x - 1 : +x)), 12).getTime();
let geleerdProject = {
  ...proj,
  items: proj.items
    .filter(i => i.sjabloonStapId !== "k-gearcheck")                                   // weggehaald
    .map(i => (i.sjabloonStapId === "k-crew" ? { ...i, name: "Crew + drone-operator boeken", checked: true, voltooidOp: dag("2026-11-19") } : i)) // hernoemd, 21 dagen vóór
    .map(i => (i.sjabloonStapId === "k-callsheet" ? { ...i, soort: "regelen", checked: true, voltooidOp: dag("2026-12-08") } : i))
    .map(i => (i.sjabloonStapId === "k-script" ? { ...i, checked: true, voltooidOp: dag("2026-11-25") } : i)) // 15 dagen vóór (−14 in sjabloon → klein verschil)
    .concat([{ id: "extra", name: "Drone-vergunning aanvragen", category: "pre", soort: "regelen", dueDate: "2026-11-20", checked: false }]),
};
const vs = P.berekenLeerVoorstellen(klein, geleerdProject);
const type = (t) => vs.filter(x => x.type === t);
test("toegevoegde taak → voorstel om toe te voegen, met fase/soort", type("toevoegen").length === 1 && type("toevoegen")[0].stap.tekst === "Drone-vergunning aanvragen" && type("toevoegen")[0].stap.soort === "regelen");
test("…met offset t.o.v. de draaidag (20 dagen vóór)", type("toevoegen")[0].stap.offset === -20);
test("weggehaalde stap → voorstel om te verwijderen", type("verwijderen").length === 1 && type("verwijderen")[0].stapId === "k-gearcheck");
test("hernoemde stap → voorstel om te wijzigen", type("wijzigen").some(x => x.stapId === "k-crew" && x.velden.tekst === "Crew + drone-operator boeken"));
test("andere soort → voorstel om te wijzigen", type("wijzigen").some(x => x.stapId === "k-callsheet" && x.velden.soort === "regelen"));
test("één project, 7 dagen eerder → timingvoorstel", type("timing").some(x => x.stapId === "k-crew" && x.naar === -21 && x.van === -14));
test("één project, maar 1 dag verschil → géén timingvoorstel", !type("timing").some(x => x.stapId === "k-script"));
test("mail-taken worden niet voorgesteld", !P.berekenLeerVoorstellen(klein, { ...proj, items: [...proj.items, { id: "m", name: "x", category: "pre", bron: "mail" }] }).some(x => x.type === "toevoegen"));

sectie("Leren — voorstellen toepassen");
const gekozen = vs.filter(x => x.type !== "verwijderen").map(x => x.id); // alles behalve verwijderen
const nieuw = P.pasLeerVoorstellenToe(klein, geleerdProject, vs, gekozen, nieuwId);
const ns = (id) => nieuw.stappen.find(s => s.id === id);
test("toegevoegde stap staat in het sjabloon", nieuw.stappen.some(s => s.tekst === "Drone-vergunning aanvragen" && s.offset === -20));
test("niet-gekozen verwijdering is niet uitgevoerd", !!ns("k-gearcheck"));
test("hernoeming + nieuwe timing doorgevoerd", ns("k-crew").tekst === "Crew + drone-operator boeken" && ns("k-crew").offset === -21);
test("soort gewijzigd", ns("k-callsheet").soort === "regelen");
test("timing van alle afgeronde stappen vastgelegd (ook zonder voorstel)", nieuw.geleerd["k-script"].offsets.join() === "-15" && nieuw.geleerd["k-crew"].offsets.join() === "-21");
test("teller 'geleerd van' loopt op", nieuw.geleerdVan === 1);
test("origineel sjabloon niet aangepast (puur)", klein.stappen.find(s => s.id === "k-crew").offset === -14 && !klein.geleerd);
test("sjabloon blijft gesorteerd per fase", nieuw.stappen.findIndex(s => s.fase === "post") > nieuw.stappen.findIndex(s => s.fase === "productie"));

sectie("Leren — over meerdere projecten (mediaan)");
const naTwee = { ...klein, geleerd: { "k-script": { offsets: [-18, -17] } } };
const p3 = { ...proj, project: { ...proj.project, startDatum: "2026-11-01" }, items: proj.items.map(i => (i.sjabloonStapId === "k-script" ? { ...i, checked: true, voltooidOp: dag("2026-11-22") } : i)) }; // −18
const t3 = P.berekenLeerVoorstellen(naTwee, p3).find(x => x.stapId === "k-script" && x.type === "timing");
test("na 3 projecten (−18, −17, −18) → voorstel −18", t3 && t3.naar === -18 && t3.aantalProjecten === 3);
test("timing-reeks bewaart maximaal 6 projecten", P.pasLeerVoorstellenToe({ ...klein, geleerd: { "k-script": { offsets: [1, 2, 3, 4, 5, 6] } } }, p3, [], [], nieuwId).geleerd["k-script"].offsets.length === 6);
test("mediaan even aantal wordt afgerond", P.mediaan([-10, -7]) === -8 || P.mediaan([-10, -7]) === -9);
test("hint in de editor", P.timingHint(naTwee, "k-script").mediaan === -17 && P.timingHint(naTwee, "k-script").aantal === 2);
test("offset-tekst", P.offsetTekst({ offset: -14, anker: "draai" }) === "14 dagen vóór draaidag" && P.offsetTekst({ offset: 1, anker: "oplever" }) === "1 dag na oplevering" && P.offsetTekst({ offset: 0, anker: "draai" }) === "op de draaidag");

test("tweede keer leren van hetzelfde project telt timing niet dubbel", (() => {
  const nogmaals = P.pasLeerVoorstellenToe(nieuw, geleerdProject, [], [], nieuwId, { metTiming: false });
  return nogmaals.geleerd["k-crew"].offsets.length === 1 && nogmaals.geleerdVan === 1;
})());

sectie("Leren — geen valse timing bij een laat gestart project");
const laatProject = P.maakProjectUitSjabloon(klein, { naam: "Laat", draaidag: "2026-12-03", vandaag: "2026-11-22", nu: dag("2026-11-22"), nieuwId });
const lp = (id, voltooid) => ({ ...laatProject, items: laatProject.items.map(i => (i.sjabloonStapId === id ? { ...i, checked: true, voltooidOp: dag(voltooid) } : i)) });
test("stap lag bij de start al in het verleden → telt niet mee", P.werkelijkeOffset(lp("k-offerte", "2026-11-24").items.find(i => i.sjabloonStapId === "k-offerte"), klein.stappen[0], laatProject.project) === null);
test("…en levert dus ook geen timingvoorstel op", !P.berekenLeerVoorstellen(klein, lp("k-offerte", "2026-11-24")).some(v => v.type === "timing"));
test("op de startdag afgevinkt → telt niet mee", P.werkelijkeOffset(lp("k-locatie", "2026-11-22").items.find(i => i.sjabloonStapId === "k-locatie"), klein.stappen.find(s => s.id === "k-locatie"), laatProject.project) === null);
test("normale stap later afgerond → telt wél mee", P.werkelijkeOffset(lp("k-locatie", "2026-11-25").items.find(i => i.sjabloonStapId === "k-locatie"), klein.stappen.find(s => s.id === "k-locatie"), laatProject.project) === -8);
test("project onthoudt startdatum en oorspronkelijke stapdatum", laatProject.project.startDatum === "2026-11-22" && laatProject.items.find(i => i.sjabloonStapId === "k-offerte").sjabloonDatum === "2026-11-06");

sectie("Offertes — wekelijks navragen tot akkoord");
const off = P.maakOfferte({ naam: "Häcker najaar", klantId: "k1", verstuurdOp: "2026-11-20", bedrag: 4500, vandaag: "2026-11-22", wie: "Pepijn", nu: 5, nieuwId });
const nv = off.items[0];
test("offerte heeft status 'offerte' en één navraagtaak", P.projectStatus(off) === "offerte" && off.items.length === 1 && nv.offerteNavraag);
test("eerste navraag een week na versturen, om 10:00", nv.dueDate === "2026-11-27" && nv.herinnering === "2026-11-27T10:00");
test("navraag herhaalt wekelijks", nv.herhaling.freq === "week" && nv.herhaling.interval === 1);
test("bedrag staat in de notitie", /4\.500/.test(nv.note));
test("achteraf ingevoerde offerte: eerste vraag vandaag", P.eersteNavraagDatum("2026-10-01", "2026-11-22") === "2026-11-22");
test("om de 2 weken navragen", P.maakOfferte({ naam: "x", verstuurdOp: "2026-11-20", weken: 2, vandaag: "2026-11-22", nieuwId }).items[0].dueDate === "2026-12-04");
const nagevraagd = P.vinkTaak(nv, { vandaag: "2026-11-27" });
test("afvinken (nagevraagd) → volgende week opnieuw, herinnering schuift mee", nagevraagd.checked === false && nagevraagd.dueDate === "2026-12-04" && nagevraagd.herinnering === "2026-12-04T10:00");
test("teller 'keer nagevraagd'", P.offerteNagevraagd(off, "2026-11-27").project.offerte.keerNagevraagd === 1);
test("project zonder status telt als lopend", P.projectStatus({ project: {} }) === "lopend" && P.projectStatus({}) === null);

const metEigen = { ...off, items: [...off.items, { id: "eigen", name: "Moodboard sturen", category: "pre" }] };
const ak = P.offerteAkkoord(metEigen, klein, { draaidag: "2026-12-10", opleverdatum: "2026-12-24", akkoordOp: "2026-11-30", vandaag: "2026-11-30", nu: dag("2026-11-30"), nieuwId });
test("akkoord: status lopend, zelfde lijst-id en naam", P.projectStatus(ak) === "lopend" && ak.id === off.id && ak.name === "Häcker najaar");
test("akkoord: navraagtaak weg, eigen taak blijft", !ak.items.some(i => i.offerteNavraag) && ak.items.some(i => i.id === "eigen"));
test("akkoord: alle sjabloonstappen erbij", ak.items.filter(i => i.sjabloonStapId).length === klein.stappen.length);
test("akkoord: offerte- en akkoordstap meteen klaar", ["k-offerte", "k-akkoord"].every(id => ak.items.find(i => i.sjabloonStapId === id).checked));
test("akkoord: overige stappen open", !ak.items.find(i => i.sjabloonStapId === "k-script").checked);
test("akkoord: klant en offertegegevens bewaard", ak.project.klantId === "k1" && ak.project.offerte.verstuurdOp === "2026-11-20" && ak.project.offerte.akkoordOp === "2026-11-30");
test("akkoord: meteen-klaar-stappen tellen niet mee voor timing", P.berekenLeerVoorstellen(klein, ak).every(v => v.type !== "timing"));
test("offertestap herkennen: vlag gaat vóór tekst", P.isOfferteStap({ fase: "pre", tekst: "Offerte", bijAkkoordKlaar: false }) === false && P.isOfferteStap({ fase: "pre", tekst: "Begroting", bijAkkoordKlaar: true }) === true);

const af = P.offerteAfgewezen(off, { datum: "2026-12-05", reden: "Te duur" });
test("afgewezen: status, afgerond, navraag weg, reden bewaard", P.projectStatus(af) === "afgewezen" && af.project.afgerond && af.items.length === 0 && af.project.offerte.reden === "Te duur");

const stat = P.offerteStatistiek([off, ak, af, { project: { status: "lopend", offerte: { verstuurdOp: "2026-11-01", akkoordOp: "2026-11-21" } } }]);
test("statistiek: open / akkoord / afgewezen", stat.open === 1 && stat.akkoord === 2 && stat.afgewezen === 1);
test("statistiek: scoringspercentage en mediaan dagen tot akkoord", stat.scoringPct === 67 && stat.mediaanDagenTotAkkoord === 15);

sectie("Onderdelen — aan/uit zetten wat er nodig is");
const basisP = P.maakProjectUitSjabloon(groot, { naam: "Groot", draaidag: "2027-01-20", opleverdatum: "2027-02-17", vandaag: "2026-11-22", nu: dag("2026-11-22"), nieuwId });
const meet = { kickoff: { datum: "2026-11-25", tijd: "14:00" }, ppm: { datum: "2027-01-13", tijd: "10:00" } };
const ctxO = { draaidag: "2027-01-20", vandaag: "2026-11-22", meetings: meet, nieuwId, nu: 1 };
const metO = P.pasOnderdelenToe(basisP, ["kickoff", "ppm", "acteurs", "figuranten", "loc-exterieur", "hotel", "verzekering", "crew-camera", "crew-gripper"], ctxO);
const od = (id) => metO.items.filter(i => i.onderdeelId === id);
test("kickoff: nieuwe taak op gekozen dag, herinnering een uur vooraf", od("kickoff").length === 1 && od("kickoff")[0].dueDate === "2026-11-25" && od("kickoff")[0].herinnering === "2026-11-25T13:00" && od("kickoff")[0].note === "Om 14:00");
test("PPM: bestaande sjabloonstap gebruikt (geen dubbele) en ingepland", od("ppm").length === 1 && od("ppm")[0].sjabloonStapId === "g-ppm" && od("ppm")[0].dueDate === "2027-01-13" && metO.items.filter(i => /PPM/.test(i.name)).length === 1);
test("acteurs: koppelt aan de casting-stap uit het sjabloon", od("acteurs").length === 1 && od("acteurs")[0].sjabloonStapId === "g-casting");
test("verzekering: koppelt aan bestaande sjabloonstap", od("verzekering")[0].sjabloonStapId === "g-verzekering");
test("figuranten: nieuwe taak met deelstappen en deadline t.o.v. draaidag", od("figuranten")[0].dueDate === "2027-01-08" && od("figuranten")[0].substappen.length === 3 && od("figuranten")[0].anker === "draai");
test("hotel en exterieur aangemaakt", od("hotel").length === 1 && od("loc-exterieur").length === 1);
test("niet gekozen → geen taak (interieur, props, edelfiguranten)", !od("loc-interieur").length && !od("props").length && !od("edelfiguranten").length);
const crewT = od("crew")[0];
test("crew: één taak (de sjabloonstap) met een deelstap per gekozen rol", od("crew").length === 1 && crewT.sjabloonStapId === "g-crew" && crewT.substappen.map(s => s.tekst).join() === "Camera,Gripper");
test("keuze en meetings worden bij het project bewaard", metO.project.onderdelen.includes("hotel") && metO.project.meetings.kickoff.tijd === "14:00");

// tijdens het project: camera afgevinkt, gripper uit, belichter aan, hotel uit, verzekering uit
const bezig = { ...metO, items: metO.items.map(i => (i.onderdeelId === "crew" ? { ...i, substappen: i.substappen.map(s => (s.tekst === "Camera" ? { ...s, afgevinkt: true } : s)) } : i.onderdeelId === "figuranten" ? { ...i, checked: true } : i)) };
const nieuweKeuze = ["kickoff", "ppm", "acteurs", "loc-exterieur", "crew-camera", "crew-belichter"];
test("waarschuwing: tel open taken die verdwijnen (hotel + verzekering)", P.telVerdwijnendeTaken(bezig, nieuweKeuze) === 2);
const na = P.pasOnderdelenToe(bezig, nieuweKeuze, ctxO);
const nd = (id) => na.items.filter(i => i.onderdeelId === id);
test("uitgezet en nog open → weg", !nd("hotel").length && !nd("verzekering").length);
test("uitgezet maar al gedaan → blijft staan", nd("figuranten").length === 1);
test("crew: afgevinkte rol blijft afgevinkt, gripper weg, belichter erbij", nd("crew")[0].substappen.map(s => `${s.tekst}:${s.afgevinkt}`).join() === "Camera:true,Belichter:false");
test("geen dubbele taken bij opnieuw toepassen", na.items.length === new Set(na.items.map(i => i.id)).size && nd("kickoff").length === 1 && nd("acteurs").length === 1);
test("weggezette sjabloonstap onthouden", na.project.uitgezetteStapIds.includes("g-verzekering"));
test("…en het leren stelt dan NIET voor die stap uit het sjabloon te halen", !P.berekenLeerVoorstellen(groot, na).some(v => v.type === "verwijderen" && v.stapId === "g-verzekering"));
test("…en stelt onderdeel-taken niet voor als nieuwe sjabloonstap", !P.berekenLeerVoorstellen(groot, na).some(v => v.type === "toevoegen"));
const alleCrewUit = P.pasOnderdelenToe(na, ["kickoff"], ctxO);
test("alle crew uit → crew-taak weg (was nog open)", !alleCrewUit.items.some(i => i.onderdeelId === "crew"));
test("weer aanzetten → sjabloonstap komt terug als nieuwe taak, niet meer 'uitgezet'", (() => {
  const terug = P.pasOnderdelenToe(alleCrewUit, ["kickoff", "verzekering"], ctxO);
  return terug.items.filter(i => i.onderdeelId === "verzekering").length === 1;
})());

sectie("Onderdelen — standaardkeuze en leren");
test("standaardsjabloon heeft eigen standaardkeuze", P.standaardOnderdelen(klein).join() === "kickoff,callsheets,snacks,crew-camera-assistent,crew-geluid,loc-interieur,edit-v1,edit-v2,kleurcorrectie,afmixen");
test("vorige keuze bij dit sjabloon gaat vóór (zelflerend)", P.standaardOnderdelen({ ...groot, laatsteOnderdelen: ["hotel"], onderdelenBekend: P.ONDERDELEN.flatMap(g => g.items.map(i => i.id)) }).join() === "hotel");
test("oude opgeslagen keuze (zonder postproductie): nieuwe onderdelen volgen de sjabloonstandaard", (() => { const r = P.standaardOnderdelen({ ...groot, laatsteOnderdelen: ["hotel"] }); return r[0] === "hotel" && r.includes("grading") && r.includes("edit-lock") && !r.includes("kickoff"); })());
test("eigen sjabloon zonder keuze: afgeleid uit de stappen + kickoff/PPM", P.standaardOnderdelen({ stappen: [{ tekst: "Productieverzekering afsluiten" }] }).join() === "kickoff,ppm,verzekering");
test("PPM standaard 5 dagen vóór draaidag, kickoff over 2 dagen", (() => { const m = P.standaardMeetings({ draaidag: "2027-01-20", vandaag: "2026-11-22" }); return m.ppm.datum === "2027-01-15" && m.kickoff.datum === "2026-11-24"; })());
test("deadline in het verleden → vandaag", P.pasOnderdelenToe(P.maakProjectUitSjabloon(klein, { naam: "x", draaidag: "2026-11-28", vandaag: "2026-11-22", nieuwId }), ["hotel"], { draaidag: "2026-11-28", vandaag: "2026-11-22", nieuwId }).items.find(i => i.onderdeelId === "hotel").dueDate === "2026-11-22");
test("elk onderdeel-id is uniek", (() => { const ids = P.ONDERDELEN.flatMap(g => g.items.map(i => i.id)); return new Set(ids).size === ids.length; })());

sectie("Nieuwe onderdelen: PPM opstellen, callsheets, catering, snacks");
const kp = P.pasOnderdelenToe(P.maakProjectUitSjabloon(klein, { naam: "K", draaidag: "2027-01-20", vandaag: "2026-11-22", nieuwId }), ["callsheets", "catering", "snacks", "ppm-document"], { draaidag: "2027-01-20", vandaag: "2026-11-22", nieuwId });
const ko = (id) => kp.items.filter(i => i.onderdeelId === id);
test("callsheets koppelt aan 'Callsheet opstellen' uit het sjabloon", ko("callsheets").length === 1 && ko("callsheets")[0].sjabloonStapId === "k-callsheet");
test("catering, snacks en PPM opstellen worden taken", ko("catering").length === 1 && ko("snacks")[0].dueDate === "2027-01-19" && ko("ppm-document")[0].soort === "document");
test("groot: catering koppelt aan bestaande cateringstap", P.pasOnderdelenToe(basisP, ["catering"], ctxO).items.filter(i => i.onderdeelId === "catering")[0].sjabloonStapId === "g-catering");
test("geen namen bij meetings en documenten", ["kickoff", "ppm", "ppm-document", "callsheets"].every(id => P.onderdeelVan(id).geenNamen));

sectie("Bezetting — namen, status en prijsafspraken");
test("bedrag-invoer: 1.250,50 / 450 / leeg", P.leesBedragInvoer("1.250,50") === 1250.5 && P.leesBedragInvoer("€ 450") === 450 && P.leesBedragInvoer("") === null);
test("bedrag-invoer: 1.500 en 12.000 zijn duizendtallen, 12.5 blijft decimaal", P.leesBedragInvoer("1.500") === 1500 && P.leesBedragInvoer("12.000") === 12000 && P.leesBedragInvoer("12.5") === 12.5 && P.leesBedragInvoer("1.234.567") === 1234567);
const crewItem = { onderdeelId: "crew", substappen: [{ id: "s1", tekst: "Camera", rolId: "crew-camera", afgevinkt: false }, { id: "s2", tekst: "Gripper", rolId: "crew-gripper", afgevinkt: true }, { id: "s3", tekst: "Eigen stap", afgevinkt: false }],
  bezetting: [
    { id: "b1", onderdeelId: "crew-camera", naam: "Sanne", status: "bevestigd", bedrag: 450, eenheid: "dag" },
    { id: "b2", onderdeelId: "crew-camera", naam: "Joris", status: "optie", bedrag: 400, eenheid: "dag" },
  ] };
const sync1 = P.synchroniseerCrewStappen(crewItem);
test("crew-rol niet klaar zolang niet iedereen bevestigd is", sync1.substappen[0].afgevinkt === false);
test("rol zonder namen houdt handmatig vinkje", sync1.substappen[1].afgevinkt === true);
const sync2 = P.synchroniseerCrewStappen({ ...crewItem, bezetting: crewItem.bezetting.map(b => ({ ...b, status: "bevestigd" })) });
test("iedereen bevestigd → rol automatisch afgevinkt", sync2.substappen[0].afgevinkt === true && sync2.substappen[2].afgevinkt === false);
const sam = P.bezettingSamenvatting([crewItem, { bezetting: [{ naam: "Hotel Ibis", status: "bevestigd", bedrag: 320, eenheid: "totaal" }, { naam: "", bedrag: 99 }] }]);
test("samenvatting: aantal, bevestigd, bedragen per eenheid (lege regels tellen niet)", sam.aantal === 3 && sam.bevestigd === 2 && sam.perEenheid.dag === 850 && sam.perEenheid.totaal === 320);
test("prijstekst", P.prijsTekst(450, "dag") === "€ 450 per dag" && P.prijsTekst(1250.5, "totaal") === "€ 1.250,50");

sectie("Contactenboek — namen en prijzen onthouden");
let boek = [];
let r1 = P.onthoudContact(boek, { onderdeelId: "crew-camera", naam: "Sanne de Vries", bedrag: 450, eenheid: "dag", notitie: "06-12345678" }, { projectId: "p1", projectNaam: "Häcker", datum: "2026-11-22", nieuwId });
boek = r1.contacten;
test("nieuwe naam wordt contact met rol, project en prijs", boek.length === 1 && boek[0].rollen.join() === "crew-camera" && boek[0].prijzen["crew-camera"].bedrag === 450 && boek[0].notitie === "06-12345678" && r1.contactId === boek[0].id);
boek = P.onthoudContact(boek, { onderdeelId: "crew-camera", naam: "sanne de vries ", bedrag: 500, eenheid: "dag" }, { projectId: "p2", projectNaam: "Bakkerij", datum: "2027-02-01", nieuwId }).contacten;
test("zelfde naam (andere schrijfwijze) → zelfde contact, nieuwe prijs, oude in historie", boek.length === 1 && boek[0].prijzen["crew-camera"].bedrag === 500 && boek[0].prijzen["crew-camera"].historie[0].bedrag === 450 && boek[0].projecten.length === 2);
boek = P.onthoudContact(boek, { onderdeelId: "crew-belichter", naam: "Sanne de Vries", bedrag: null }, { projectId: "p2", datum: "2027-02-01", nieuwId }).contacten;
test("tweede rol erbij, zonder prijs → prijzen blijven", boek[0].rollen.join() === "crew-camera,crew-belichter" && boek[0].prijzen["crew-camera"].bedrag === 500 && boek[0].projecten.length === 2);
boek = P.onthoudContact(boek, { onderdeelId: "loc-interieur", naam: "Studio Noord", bedrag: 900, eenheid: "dag" }, { projectId: "p3", datum: "2027-03-01", nieuwId }).contacten;
const sug = P.contactSuggesties(boek, "crew-camera", "");
test("suggesties: eerst wie deze rol eerder deed, met laatste prijs", sug[0].naam === "Sanne de Vries" && sug[0].zelfdeRol && sug[0].laatstePrijs.bedrag === 500);
test("suggesties filteren op getypte tekst", P.contactSuggesties(boek, "crew-camera", "noord").map(c => c.naam).join() === "Studio Noord");
test("telefoon en adres worden onthouden (voor de callsheet)", (() => { const b = P.onthoudContact(boek, { onderdeelId: "loc-interieur", naam: "Studio Noord", telefoon: "013-1234567", adres: "Noordweg 1, Tilburg" }, { datum: "2027-03-02", nieuwId }).contacten; const c = b.find(x => x.naam === "Studio Noord"); return c.telefoon === "013-1234567" && c.adres === "Noordweg 1, Tilburg" && c.prijzen["loc-interieur"].bedrag === 900; })());
test("lege naam wordt niet onthouden", P.onthoudContact(boek, { naam: "  " }, { nieuwId }).contacten.length === boek.length);

sectie("Postproductie-onderdelen");
const postP = P.pasOnderdelenToe(P.maakProjectUitSjabloon(klein, { naam: "Post", draaidag: "2027-01-20", opleverdatum: "2027-02-10", vandaag: "2026-11-22", nieuwId }),
  ["edit-v1", "edit-v2", "kleurcorrectie", "afmixen", "animatie", "muziek-componeren"], { draaidag: "2027-01-20", vandaag: "2026-11-22", nieuwId });
const po = (id) => postP.items.filter(i => i.onderdeelId === id);
test("edit v1 koppelt aan 'Eerste montage'", po("edit-v1")[0].sjabloonStapId === "k-montage");
test("edit v2 koppelt aan 'Feedback verwerken', NIET aan 'V1 doorsturen … voor feedback'", po("edit-v2")[0].sjabloonStapId === "k-feedback");
test("kleurcorrectie koppelt aan bestaande stap", po("kleurcorrectie")[0].sjabloonStapId === "k-kleur");
test("animatie: nieuwe post-taak, deadline t.o.v. oplevering", po("animatie")[0].category === "post" && po("animatie")[0].anker === "oplever" && po("animatie")[0].dueDate === "2027-02-04");
test("muziek componeren 14 dagen vóór oplevering", po("muziek-componeren")[0].dueDate === "2027-01-27");
test("afmixen wordt eigen taak (klein sjabloon combineerde het met kleur)", po("afmixen").length === 1 && !po("afmixen")[0].sjabloonStapId);
test("oplevering verschuiven schuift post-onderdelen mee", P.verschuifProject(postP, { opleverdatum: "2027-02-17" }).items.find(i => i.onderdeelId === "animatie").dueDate === "2027-02-11");
test("groot: edit lock en grading koppelen aan sjabloon", (() => { const g = P.pasOnderdelenToe(basisP, ["edit-lock", "grading", "muziek-stock", "edit-v2"], ctxO); const f = (id) => g.items.find(i => i.onderdeelId === id)?.sjabloonStapId; return f("edit-lock") === "g-lock" && f("grading") === "g-grading" && f("muziek-stock") === "g-muziek" && f("edit-v2") === "g-feedback2"; })());

sectie("Deliverables — door het hele proces");
const del = { tvc: ["16x9"], online: ["9x16", "16x9", "rommel"], "online-paid": [], fotografie: true };
test("normaliseren: volgorde formaten, ongeldige en lege weg", JSON.stringify(P.normaliseerDeliverables(del)) === JSON.stringify({ fotografie: true, tvc: ["16x9"], online: ["16x9", "9x16"] }));
test("regels per kanaal × formaat + fotografie", P.deliverableRegels(del).map(r => r.tekst).join("|") === "TVC — 16x9|Online — 16x9|Online — 9x16|Fotografie — selectie + retouche");
test("korte tekst voor de projectkop", P.deliverablesTekst(del) === "TVC 16x9 · Online 16x9/9x16 · Fotografie");
const metDel = P.pasOnderdelenToe(P.maakProjectUitSjabloon(klein, { naam: "D", draaidag: "2027-01-20", opleverdatum: "2027-02-10", vandaag: "2026-11-22", nieuwId }), [], { vandaag: "2026-11-22", deliverables: del, nieuwId });
const opl = metDel.items.find(i => i.onderdeelId === "deliverables");
test("opleverstap uit het sjabloon wordt de deliverables-checklist", opl.sjabloonStapId === "k-oplever" && opl.substappen.filter(s => s.delivId).length === 4);
test("deliverables bij het project bewaard", metDel.project.deliverables.tvc[0] === "16x9");
const opl2 = P.pasOnderdelenToe({ ...metDel, items: metDel.items.map(i => (i.onderdeelId === "deliverables" ? { ...i, substappen: i.substappen.map(s => (s.delivId === "tvc-16x9" ? { ...s, afgevinkt: true } : s)) } : i)) },
  [], { vandaag: "2026-11-22", deliverables: { tvc: ["16x9"], "online-paid": ["4x5"] }, nieuwId }).items.find(i => i.onderdeelId === "deliverables");
test("deliverables wijzigen: vinkje blijft, weggehaald formaat weg, nieuw formaat erbij", opl2.substappen.filter(s => s.delivId).map(s => `${s.delivId}:${s.afgevinkt}`).join() === "tvc-16x9:true,online-paid-4x5:false");
test("zonder opleverstap in sjabloon: nieuwe taak op de opleverdag", (() => { const t = P.pasOnderdelenToe({ items: [], project: { draaidag: "2027-01-20", opleverdatum: "2027-02-10" } }, [], { vandaag: "2026-11-22", deliverables: { online: ["1x1"] }, nieuwId }).items[0]; return t.name === "Deliverables opleveren" && t.dueDate === "2027-02-10" && t.category === "post"; })());
test("PPM-document noemt deliverables en buy-outs", P.onderdeelVan("ppm-document").stappen.some(s => /deliverables/i.test(s)));

sectie("Buy-outs — cast en fotograaf");
test("buy-out geldt voor cast en fotograaf, niet voor bv. camera", P.buyoutSoort("figuranten") === "cast" && P.buyoutSoort("crew-fotografie") === "fotografie" && P.buyoutSoort("crew-camera") === null);
test("standaard buy-outs volgen de deliverables (TVC → TV)", P.standaardBuyouts(del, "acteurs").map(b => b.medium).join() === "tv,online");
test("fotograaf: geen TV-buy-out", P.standaardBuyouts({ tvc: ["16x9"], "online-paid": ["4x5"] }, "crew-fotografie").map(b => b.medium).join() === "online-paid");
test("einddatum buy-out: 1 jaar vanaf 10 feb → 9 feb", P.buyoutEinde("2027-02-10", "1j") === "2028-02-09");
test("einddatum 6 maanden vanaf 31 aug → 27 feb (geen doorrollen)", P.buyoutEinde("2026-08-31", "6m") === "2027-02-27");
test("onbeperkt → geen einddatum", P.buyoutEinde("2027-02-10", "onbeperkt") === null);
const sb = P.bezettingSamenvatting([{ bezetting: [{ naam: "Eva", status: "bevestigd", bedrag: 600, eenheid: "dag", buyouts: [{ medium: "tv", duur: "1j", bedrag: 1500 }, { medium: "online", duur: "1j", bedrag: 750 }] }] }]);
test("buy-outbedragen apart opgeteld", sb.perEenheid.dag === 600 && sb.perEenheid.buyout === 2250 && P.prijsTekst(2250, "buyout") === "€ 2.250 buy-outs");
const bk = P.onthoudContact([], { onderdeelId: "acteurs", naam: "Eva", bedrag: 600, eenheid: "dag", buyouts: [{ medium: "tv", duur: "1j", bedrag: 1500 }, { medium: "online", duur: null, bedrag: null }] }, { projectId: "p", projectNaam: "P", datum: "2026-11-22", nieuwId }).contacten;
test("buy-outafspraak onthouden bij het contact (lege regels niet)", bk[0].prijzen.acteurs.buyouts.length === 1 && bk[0].prijzen.acteurs.buyouts[0].bedrag === 1500 && bk[0].prijzen.acteurs.bedrag === 600);

sectie("Eigen planning — zelf afspraken toevoegen");
const epBasis = P.maakProjectUitSjabloon(klein, { naam: "EP", draaidag: "2027-01-20", opleverdatum: "2027-02-10", vandaag: "2026-11-22", nieuwId });
const ep = [
  { id: "e1", naam: "Moodboardpresentatie", datum: "2026-12-15", tijd: "14:00" },
  { id: "e2", naam: "Extra draaidag", datum: "2027-01-20", tijd: "08:00" },
  { id: "e3", naam: "Review met klant", datum: "2027-02-01", tijd: "11:30" },
  { id: "e4", naam: "  ", datum: "2027-02-02" },
];
const epP = P.pasOnderdelenToe(epBasis, [], { vandaag: "2026-11-22", eigenPlanning: ep, nieuwId });
const epi = (id) => epP.items.filter(i => i.eigenPlanningId === id);
test("elke afspraak wordt één taak met herinnering een uur vooraf", epi("e1").length === 1 && epi("e1")[0].dueDate === "2026-12-15" && epi("e1")[0].herinnering === "2026-12-15T13:00" && epi("e1")[0].note === "Om 14:00");
test("fase volgt de datum: vóór / op / na de draaidag", epi("e1")[0].category === "pre" && epi("e2")[0].category === "productie" && epi("e3")[0].category === "post");
test("afspraak zonder naam wordt genegeerd", !epi("e4").length && epP.project.eigenPlanning.length === 3);
const epGewijzigd = P.pasOnderdelenToe(epP, [], { vandaag: "2026-11-22", eigenPlanning: [{ ...ep[0], datum: "2026-12-16" }, ep[2]], nieuwId });
test("verzetten werkt de taak bij (geen dubbele)", epGewijzigd.items.filter(i => i.eigenPlanningId === "e1").length === 1 && epGewijzigd.items.find(i => i.eigenPlanningId === "e1").dueDate === "2026-12-16");
test("weggehaalde afspraak verdwijnt", !epGewijzigd.items.some(i => i.eigenPlanningId === "e2"));
test("zonder eigenPlanning-parameter blijft alles staan", P.pasOnderdelenToe(epP, [], { vandaag: "2026-11-22", nieuwId }).items.filter(i => i.eigenPlanningId).length === 3);
const verzetInTaak = { ...epP, items: epP.items.map(i => (i.eigenPlanningId === "e1" ? { ...i, dueDate: "2026-12-18", note: "Om 09:30" } : i)) };
const gelezen = P.leesPlanningUitTaken(verzetInTaak);
test("planning wordt uit de taken gelezen (in de taak verzet → gaat mee)", gelezen.eigenPlanning.find(e => e.id === "e1").datum === "2026-12-18" && gelezen.eigenPlanning.find(e => e.id === "e1").tijd === "09:30");
test("eigen planning wordt niet als sjabloonstap voorgesteld", !P.berekenLeerVoorstellen(klein, epP).some(v => v.type === "toevoegen"));
test("eigen planning telt niet als 'verdwijnende' onderdeeltaak", P.telVerdwijnendeTaken(epP, []) === P.telVerdwijnendeTaken(epBasis, []));
let tk = P.onthoudPlanningNamen(klein, ep);
tk = P.onthoudPlanningNamen(tk, [{ naam: "Moodboardpresentatie" }]);
test("namen onthouden per sjabloon, vaakst gebruikt eerst", P.planningSuggesties(tk).join("|") === "Moodboardpresentatie|Extra draaidag|Review met klant");
test("al gekozen namen niet nogmaals voorstellen", !P.planningSuggesties(tk, [{ naam: "moodboardpresentatie" }]).includes("Moodboardpresentatie"));

sectie("Buy-out loopt af — herinnering een maand van tevoren");
const boLijst = { id: "L", items: [{ id: "a", onderdeelId: "acteurs", bezetting: [
  { id: "b1", naam: "Eva Jansen", buyouts: [{ medium: "tv", duur: "1j" }, { medium: "online", duur: "onbeperkt" }, { medium: "online-paid", duur: null }] },
  { id: "b2", naam: "", buyouts: [{ medium: "tv", duur: "1j" }] },
] }], project: { opleverdatum: "2027-02-10", klantId: "k1" } };
const bo1 = P.synchroniseerBuyoutHerinneringen(boLijst, { nieuwId });
const boTaken = bo1.items.filter(i => i.buyoutKey);
test("alleen buy-outs met een looptijd (niet onbeperkt, niet leeg, niet zonder naam)", boTaken.length === 1);
test("einde 1 jaar na oplevering (9 feb 2028) → herinnering 9 jan 2028 om 10:00", boTaken[0].dueDate === "2028-01-09" && boTaken[0].herinnering === "2028-01-09T10:00");
test("duidelijke naam en notitie, belangrijk, postproductie, klant", /Eva Jansen — TV/.test(boTaken[0].name) && /09-02-2028/.test(boTaken[0].note) && boTaken[0].belangrijk && boTaken[0].category === "post" && boTaken[0].klantId === "k1");
test("opnieuw synchroniseren zonder wijziging → zelfde object (niets opslaan)", P.synchroniseerBuyoutHerinneringen(bo1, { nieuwId }) === bo1);
const live = P.synchroniseerBuyoutHerinneringen({ ...bo1, project: { ...bo1.project, liveDatum: "2027-03-01" } }, { nieuwId });
test("campagne live later → einddatum en herinnering schuiven mee (geen dubbele taak)", live.items.filter(i => i.buyoutKey).length === 1 && live.items.find(i => i.buyoutKey).dueDate === "2028-01-29");
const korter = P.synchroniseerBuyoutHerinneringen({ ...bo1, items: bo1.items.map(i => (i.id === "a" ? { ...i, bezetting: [{ ...i.bezetting[0], buyouts: [{ medium: "tv", duur: "6m" }] }] } : i)) }, { nieuwId });
test("looptijd korter → herinnering eerder", korter.items.find(i => i.buyoutKey).dueDate === "2027-07-09");
const weg = P.synchroniseerBuyoutHerinneringen({ ...bo1, items: bo1.items.map(i => (i.id === "a" ? { ...i, bezetting: [] } : i)) }, { nieuwId });
test("buy-out of naam weg → open herinnering weg", !weg.items.some(i => i.buyoutKey));
const afgevinkt = { ...bo1, items: bo1.items.map(i => (i.buyoutKey ? { ...i, checked: true } : i.id === "a" ? { ...i, bezetting: [] } : i)) };
test("afgevinkte herinnering blijft staan", P.synchroniseerBuyoutHerinneringen(afgevinkt, { nieuwId }).items.some(i => i.buyoutKey));
test("zonder oplever- of livedatum: geen herinnering", !P.synchroniseerBuyoutHerinneringen({ ...boLijst, project: {} }, { nieuwId }).items.some(i => i.buyoutKey));
test("buy-outherinnering wordt niet als sjabloonstap voorgesteld", !P.berekenLeerVoorstellen(klein, { ...bo1, project: { ...bo1.project, stapIds: [] }, items: bo1.items.map(i => (i.buyoutKey ? { ...i, category: "post" } : i)) }).some(v => v.type === "toevoegen"));

sectie("Meerdere draaidagen");
const mdBasis = P.maakProjectUitSjabloon(groot, { naam: "MD", draaidag: "2027-01-20", opleverdatum: "2027-02-17", vandaag: "2026-11-22", nieuwId });
test("oud project zonder lijst draaidagen: één dag uit project.draaidag", P.draaidagenVan(mdBasis.project).length === 1 && P.draaidagenVan(mdBasis.project)[0].datum === "2027-01-20");
const md = P.zetDraaidagen(mdBasis, [{ datum: "2027-01-21" }, { datum: "2027-01-20" }, { datum: "2027-01-22" }, { datum: "2027-01-21" }], { nieuwId });
const dd = md.items.filter(i => i.draaidagId);
test("dagen gesorteerd, dubbele weg, eerste = project.draaidag", md.project.draaidagen.map(d => d.datum).join() === "2027-01-20,2027-01-21,2027-01-22" && md.project.draaidag === "2027-01-20");
test("sjabloonstap 'Draaidagen' wordt dag 1, plus taken voor dag 2 en 3", dd.length === 3 && dd[0].sjabloonStapId === "g-draai" && dd.map(i => i.name).join() === "Draaidag 1,Draaidag 2,Draaidag 3");
test("draaidagtaken in productie, met offset t.o.v. dag 1", dd.every(i => i.category === "productie") && dd.map(i => i.offset).join() === "0,1,2");
const mdVerschoven = P.verschuifProject(md, { draaidag: "2027-01-27" });
test("planning verschuiven: alle draaidagen schuiven als blok mee", mdVerschoven.project.draaidagen.map(d => d.datum).join() === "2027-01-27,2027-01-28,2027-01-29" && mdVerschoven.items.filter(i => i.draaidagId).map(i => i.dueDate).join() === "2027-01-27,2027-01-28,2027-01-29");
const md2 = P.zetDraaidagen(md, md.project.draaidagen.filter(d => d.datum !== "2027-01-21"), { nieuwId });
test("dag verwijderen: open taak weg, nummering opnieuw", md2.items.filter(i => i.draaidagId).map(i => i.name).join() === "Draaidag 1,Draaidag 2" && md2.items.filter(i => i.draaidagId)[1].dueDate === "2027-01-22");
const md1 = P.zetDraaidagen(md2, [md2.project.draaidagen[0]], { nieuwId });
test("terug naar één dag: één draaidagtaak", md1.items.filter(i => i.draaidagId).length === 1);
test("zonder dagen: niets veranderen", P.zetDraaidagen(md, [], { nieuwId }) === md);

sectie("Begroting — offerte tegenover kosten");
test("dagprijs zonder aantal = aantal draaidagen", P.bezettingKosten({ bedrag: 450, eenheid: "dag" }, 3).totaal === 1350);
test("eigen aantal gaat voor", P.bezettingKosten({ bedrag: 450, eenheid: "dag", aantal: 2 }, 3).totaal === 900);
test("totaalprijs: altijd 1×", P.bezettingKosten({ bedrag: 900, eenheid: "totaal", aantal: 5 }, 3).totaal === 900);
test("uurprijs × uren", P.bezettingKosten({ bedrag: 60, eenheid: "uur", aantal: 7.5 }, 1).totaal === 450);
test("buy-outs tellen mee", P.bezettingKosten({ bedrag: 650, eenheid: "dag", buyouts: [{ bedrag: 1500 }, { bedrag: null }] }, 2).totaal === 2800);
const bg = P.projectBegroting({ items: [
  { name: "Crew", bezetting: [{ naam: "Sanne", status: "bevestigd", bedrag: 450, eenheid: "dag" }, { naam: "Joris", status: "optie", bedrag: 400, eenheid: "dag" }, { naam: "", bedrag: 999 }] },
  { name: "Cast", bezetting: [{ naam: "Eva", status: "bevestigd", bedrag: 650, eenheid: "dag", buyouts: [{ medium: "tv", bedrag: 1500 }] }, { naam: "Piet", status: "optie" }] },
], project: { draaidagen: [{ id: "a", datum: "2027-01-20" }, { id: "b", datum: "2027-01-21" }], offerte: { bedrag: 6000 }, kostenposten: [{ id: "k", omschrijving: "Reiskosten", bedrag: 300 }] } });
test("bevestigde kosten (2 draaidagen) + overige posten", bg.bevestigd === 900 + 2800 + 300);
test("incl. opties", bg.inclOpties === 900 + 800 + 2800 + 300);
test("marge en percentage t.o.v. offerte", bg.offerte === 6000 && bg.marge === 6000 - 4800 && bg.margePct === 20 && !bg.overschreden);
test("namen zonder prijs worden geteld", bg.zonderPrijs === 1);
test("buy-outs apart zichtbaar", bg.buyouts === 1500);
test("over het budget → waarschuwing", P.projectBegroting({ items: [{ bezetting: [{ naam: "X", bedrag: 7000, eenheid: "totaal" }] }], project: { budget: 5000 } }).overschreden === true);
test("zonder offerte/budget: geen marge", P.projectBegroting({ items: [], project: {} }).marge === null);

sectie("Los project & offerte niet door mij");
{
  const los = P.maakLosProject({ naam: " Fabrieksfilm ", klantId: "k1", opdrachtVia: "Bureau Blauw", budget: "8500", vandaag: "2026-11-24", wie: "Pepijn", nieuwId, nu: 5 });
  test("los project: naam, klant, icoon, lopend", los.name === "Fabrieksfilm" && los.project.klantId === "k1" && los.icon === "📂" && P.projectStatus(los) === "lopend");
  test("los project: geen taken, wel fases", los.items.length === 0 && los.categories.length === P.FASES.length);
  test("los project: geen datums nodig", los.project.draaidag === null && los.project.opleverdatum === null);
  test("los project: opdracht via + budget", los.project.opdrachtVia === "Bureau Blauw" && los.project.budget === 8500 && los.project.offerteNietDoorMij === true && los.project.los === true);
  const leeg = P.maakLosProject({ naam: "", budget: "abc", vandaag: "2026-11-24", nieuwId });
  test("los project: lege naam en ongeldig budget", leeg.name === "Nieuw project" && leeg.project.budget === undefined && leeg.project.opdrachtVia === undefined && leeg.project.klantId === null);
  const fout = P.maakLosProject({ naam: "x", draaidag: "2026-12-10", opleverdatum: "2026-12-01", vandaag: "2026-11-24", nieuwId });
  test("los project: oplevering vóór draaidag wordt genegeerd", fout.project.draaidag === "2026-12-10" && fout.project.opleverdatum === null);
  test("los project telt mee in voortgang (0 taken)", P.projectVoortgang(los).every(f => f.totaal === 0));
  const zelf = P.maakProjectUitSjabloon(klein, { naam: "A", draaidag: "2026-12-10", vandaag: "2026-11-24", nieuwId });
  const ander = P.maakProjectUitSjabloon(klein, { naam: "B", draaidag: "2026-12-10", vandaag: "2026-11-24", offerteAlGedaan: true, opdrachtVia: "Productiehuis X", nieuwId });
  const offerteIds = klein.stappen.filter(P.isOfferteStap).map(st => st.id);
  test("sjabloon zonder vlag: offertestappen open", zelf.items.filter(i => offerteIds.includes(i.sjabloonStapId)).every(i => !i.checked));
  test("offerte niet door mij: offerte-/akkoordstappen al klaar", offerteIds.length > 0 && ander.items.filter(i => offerteIds.includes(i.sjabloonStapId)).every(i => i.checked && i.voltooidOp));
  test("offerte niet door mij: overige stappen open", ander.items.filter(i => !offerteIds.includes(i.sjabloonStapId)).every(i => !i.checked));
  test("opdracht via + vlag bewaard", ander.project.opdrachtVia === "Productiehuis X" && ander.project.offerteNietDoorMij === true && !zelf.project.offerteNietDoorMij);
}


sectie("Weekend & aangepaste planning");
{
  test("isWeekend", P.isWeekend("2026-11-28") && P.isWeekend("2026-11-29") && !P.isWeekend("2026-11-27") && !P.isWeekend(null));
  test("naarWerkdag: vóór anker → vrijdag, ná anker → maandag", P.naarWerkdag("2026-11-29", -1) === "2026-11-27" && P.naarWerkdag("2026-11-29", 1) === "2026-11-30" && P.naarWerkdag("2026-11-26", -1) === "2026-11-26");
  test("werkdagVanaf: nooit vóór vandaag", P.werkdagVanaf("2026-11-29", "2026-11-28", -1) === "2026-11-30" && P.werkdagVanaf("2026-11-22", "2026-11-27", -1) === "2026-11-27");
  const pr = P.maakProjectUitSjabloon(klein, { naam: "W", draaidag: "2026-12-16", vandaag: "2026-11-20", nieuwId });
  const open = pr.items.filter(i => i.dueDate && i.offset);
  test("geen enkele sjabloondeadline in het weekend", open.length > 3 && open.every(i => !P.isWeekend(i.dueDate)));
  test("draaidag zelf mag in het weekend", P.stapDatum({ anker: "draai", offset: 0 }, { draaidag: "2026-12-19" }) === "2026-12-19");
  const eerste = klein.stappen[1], tweede = klein.stappen[2];
  const aangepast = P.maakProjectUitSjabloon(klein, { naam: "A", draaidag: "2026-12-16", vandaag: "2026-11-20", nieuwId, planAanpassing: { [eerste.id]: { datum: "2026-12-01" }, [tweede.id]: { weg: true } } });
  const a1 = aangepast.items.find(i => i.sjabloonStapId === eerste.id);
  test("eigen datum uit de planning wordt gebruikt", a1.dueDate === "2026-12-01" && a1.datumHandmatig === true);
  test("overgeslagen stap wordt geen taak", !aangepast.items.some(i => i.sjabloonStapId === tweede.id) && aangepast.items.length === klein.stappen.length - 1);
  const vs = P.verschuifProject(aangepast, { draaidag: "2026-12-23" });
  test("bij verschuiven: zelf gekozen datum schuift evenveel mee", vs.items.find(i => i.sjabloonStapId === eerste.id).dueDate === "2026-12-08");
  test("bij verschuiven: berekende datums opnieuw berekend, ook buiten het weekend", vs.items.filter(i => i.offset && !i.datumHandmatig && i.anker === "draai").every(i => i.dueDate === P.stapDatum(i, { draaidag: "2026-12-23" }) || i.dueDate === "2026-11-20"));
  test("eerste navraag niet in het weekend", P.eersteNavraagDatum("2026-11-21", "2026-11-21") === "2026-11-30");
}


sectie("Dynamische planning (schuifPlanning)");
{
  test("werkdagenTussen telt za/zo niet", P.werkdagenTussen("2026-11-27", "2026-11-30") === 1 && P.werkdagenTussen("2026-11-30", "2026-11-27") === -1 && P.werkdagenTussen("2026-11-23", "2026-11-30") === 5);
  test("plusWerkdagen slaat weekend over", P.plusWerkdagen("2026-11-27", 1) === "2026-11-30" && P.plusWerkdagen("2026-11-30", -1) === "2026-11-27" && P.plusWerkdagen("2026-11-25", 3) === "2026-11-30");
  const t = (id, d, extra = {}) => ({ id, name: id, dueDate: d, ...extra });
  const l = { id: "p", project: { draaidag: "2026-12-10", opleverdatum: "2026-12-18" }, items: [
    t("a", "2026-11-30"), t("b", "2026-12-02"), t("c", "2026-12-04", { herinnering: "2026-12-04T09:30" }), t("d", "2026-12-08"),
    t("ppm", "2026-12-03", { onderdeelId: "ppm" }), t("klaar", "2026-12-03", { checked: true }), t("draai", "2026-12-10", { draaidagId: "dag1" }),
    t("e", "2026-12-14"), t("f", "2026-12-16"), t("eerder", "2026-11-27"),
  ] };
  const get = (r, id) => r.lijst.items.find(i => i.id === id);
  const r = P.schuifPlanning(l, "b", "2026-12-03");
  test("verzette taak krijgt nieuwe datum + handmatig", get(r, "b").dueDate === "2026-12-03" && get(r, "b").datumHandmatig);
  test("volgende taken +1 werkdag (vr → ma)", get(r, "c").dueDate === "2026-12-07" && get(r, "d").dueDate === "2026-12-09");
  test("herinnering schuift mee met tijd", get(r, "c").herinnering === "2026-12-07T09:30");
  test("eerdere taak blijft staan", get(r, "a").dueDate === "2026-11-30" && get(r, "eerder").dueDate === "2026-11-27");
  test("PPM, afgevinkt en draaidag blijven staan", get(r, "ppm").dueDate === "2026-12-03" && get(r, "klaar").dueDate === "2026-12-03" && get(r, "draai").dueDate === "2026-12-10");
  test("taken na de draaidag schuiven niet mee vanuit pre-productie", get(r, "e").dueDate === "2026-12-14" && get(r, "f").dueDate === "2026-12-16");
  test("meegeschoven-lijst + werkdagen", r.meegeschoven.sort().join() === "c,d" && r.werkdagen === 1);
  const terug = P.schuifPlanning(l, "b", "2026-11-30");
  test("naar voren schuiven werkt ook", get(terug, "c").dueDate === "2026-12-02" && get(terug, "d").dueDate === "2026-12-04");
  const los = P.schuifPlanning(l, "b", "2026-12-03", { meeschuiven: false });
  test("zonder meeschuiven: alleen die ene taak", get(los, "c").dueDate === "2026-12-04" && los.meegeschoven.length === 0);
  const post = P.schuifPlanning(l, "e", "2026-12-15");
  test("na draaidag: schuift mee tot oplevering", get(post, "f").dueDate === "2026-12-17" && get(post, "d").dueDate === "2026-12-08");
  const vast = P.schuifPlanning({ ...l, items: l.items.map(i => (i.id === "d" ? { ...i, vast: true } : i)) }, "b", "2026-12-03");
  test("taak op 'vast' schuift niet mee", get(vast, "d").dueDate === "2026-12-08" && get(vast, "c").dueDate === "2026-12-07");
}


sectie("Afhankelijkheden (keten)");
{
  const t = (id, d, extra = {}) => ({ id, name: id, category: "pre", dueDate: d, ...extra });
  const basis = { id: "p", project: { draaidag: "2026-12-10", opleverdatum: "2026-12-18" }, items: [
    t("regie", "2026-11-30"), t("crew", "2026-12-02"), t("cast", "2026-12-02"), t("callsheet", "2026-12-08"),
    t("verzekering", "2026-12-04"), t("ppm", "2026-12-03", { onderdeelId: "ppm" }), t("draai", "2026-12-10", { draaidagId: "dag1" }),
    t("edit", "2026-12-14", { category: "post" }), t("kleur", "2026-12-16", { category: "post" }), t("klaar", "2026-12-01", { checked: true }),
  ] };
  const g = (l, id) => l.items.find(i => i.id === id);
  const vg = (l, id) => P.voorgangersVan(g(l, id));
  const af = P.leidAfhankelijkhedenAf(basis);
  test("voorstel: taken op volgorde per fase gekoppeld", vg(af.lijst, "crew")[0].id === "regie" && vg(af.lijst, "verzekering")[0].id === "cast" && vg(af.lijst, "callsheet")[0].id === "verzekering");
  test("voorstel: zelfde dag = parallel (zelfde voorganger)", vg(af.lijst, "cast")[0].id === "regie");
  test("voorstel: wachttijd in werkdagen", vg(af.lijst, "crew")[0].dagen === 2 && vg(af.lijst, "callsheet")[0].dagen === 2);
  test("voorstel: vaste momenten, afgevinkt en eerste taak niet gekoppeld", !vg(af.lijst, "ppm").length && !vg(af.lijst, "draai").length && !vg(af.lijst, "klaar").length && !vg(af.lijst, "regie").length);
  test("voorstel: post apart gekoppeld", vg(af.lijst, "kleur")[0].id === "edit" && !vg(af.lijst, "edit").length);
  test("oude opslag (naId/naDagen) wordt gelezen", P.voorgangersVan({ naId: "x", naDagen: 3 })[0].dagen === 3);
  test("voorstel: bestaande koppeling blijft (zonder overschrijf)", vg(P.leidAfhankelijkhedenAf({ ...basis, items: basis.items.map(i => (i.id === "callsheet" ? { ...i, naId: "regie", naDagen: 5 } : i)) }).lijst, "callsheet")[0].id === "regie");

  const r = P.schuifKeten(af.lijst, "regie", "2026-12-01");
  test("keten: opvolgers schuiven mee met hun wachttijd", g(r.lijst, "crew").dueDate === "2026-12-03" && g(r.lijst, "cast").dueDate === "2026-12-03" && g(r.lijst, "verzekering").dueDate === "2026-12-07" && g(r.lijst, "callsheet").dueDate === "2026-12-09");
  test("keten: niet-gekoppelde taken (post) blijven staan", g(r.lijst, "edit").dueDate === "2026-12-14");
  test("keten: meegeschoven-lijst", r.meegeschoven.sort().join() === "callsheet,cast,crew,verzekering");
  const terug = P.schuifKeten(af.lijst, "regie", "2026-11-27");
  test("keten: naar voren trekt opvolgers mee", g(terug.lijst, "crew").dueDate === "2026-12-01");
  const midden = P.schuifKeten(af.lijst, "crew", "2026-12-03");
  test("keten: eigen wachttijd past zich aan; voorganger blijft", vg(midden.lijst, "crew")[0].dagen === 3 && g(midden.lijst, "regie").dueDate === "2026-11-30" && g(midden.lijst, "cast").dueDate === "2026-12-02");

  const k = P.zetAfhankelijkheid(af.lijst, "regie", "callsheet");
  test("kring wordt geweigerd", !!k.fout && !vg(k.lijst, "regie").length);
  const z = P.zetAfhankelijkheid(af.lijst, "edit", "callsheet");
  test("koppeling instellen: wachttijd uit datums", vg(z.lijst, "edit")[0].id === "callsheet" && vg(z.lijst, "edit")[0].dagen === 4);
  const v = P.zetAfhankelijkheid(af.lijst, "regie", null);
  test("koppeling weghalen", !vg(v.lijst, "regie").length && !("naId" in g(v.lijst, "regie")));
  const voor = P.zetAfhankelijkheid({ ...basis, items: basis.items.map(i => (i.id === "edit" ? { ...i, dueDate: "2026-12-01" } : i)) }, "edit", "callsheet");
  test("taak vóór nieuwe voorganger → komt de werkdag erna", g(voor.lijst, "edit").dueDate === "2026-12-09");
  const w = P.zetWachtDagen(af.lijst, "callsheet", 4);
  test("wachttijd aanpassen verzet de taak", g(w.lijst, "callsheet").dueDate === "2026-12-10" && vg(w.lijst, "callsheet")[0].dagen === 4);

  const vastL = { ...af.lijst, items: af.lijst.items.map(i => (i.id === "callsheet" ? { ...i, vast: true } : i)) };
  const c = P.schuifKeten(vastL, "verzekering", "2026-12-09");
  test("vaste opvolger beweegt niet maar geeft conflict", g(c.lijst, "callsheet").dueDate === "2026-12-08" && c.conflicten.includes("callsheet"));
}

sectie("Meerdere voorgangers & duur");
{
  const t = (id, d, extra = {}) => ({ id, name: id, category: "pre", dueDate: d, ...extra });
  const g = (l, id) => l.items.find(i => i.id === id);
  let l = { id: "p", project: { draaidag: "2026-12-14", opleverdatum: "2026-12-23" }, items: [
    t("crew", "2026-12-02"), t("locatie", "2026-12-04"), t("cast", "2026-12-03"), t("callsheet", "2026-12-08"),
    t("montage", "2026-12-18", { category: "post" }), t("grading", "2026-12-21", { category: "post" }),
  ] };
  l = P.voegVoorgangerToe(l, "callsheet", "crew").lijst;
  l = P.voegVoorgangerToe(l, "callsheet", "locatie").lijst;
  l = P.voegVoorgangerToe(l, "callsheet", "cast").lijst;
  test("callsheet wacht op drie taken", P.voorgangersVan(g(l, "callsheet")).map(v => v.id).sort().join() === "cast,crew,locatie");
  test("wachttijd per voorganger uit datums", P.voorgangersVan(g(l, "callsheet")).find(v => v.id === "locatie").dagen === 2);
  const r = P.schuifKeten(l, "locatie", "2026-12-08");
  test("laatste voorganger later → opvolger schuift (start = laatste + wachttijd)", g(r.lijst, "callsheet").dueDate === "2026-12-10");
  const r2 = P.schuifKeten(l, "crew", "2026-12-03");
  test("niet-bepalende voorganger iets later → schuift zolang hij niet de laatste wordt", g(r2.lijst, "callsheet").dueDate === "2026-12-09");
  test("dubbele voorganger wordt niet twee keer toegevoegd", P.voorgangersVan(g(P.voegVoorgangerToe(l, "callsheet", "crew").lijst, "callsheet")).length === 3);
  const weg = P.verwijderVoorganger(l, "callsheet", "cast").lijst;
  test("voorganger verwijderen", P.voorgangersVan(g(weg, "callsheet")).map(v => v.id).sort().join() === "crew,locatie");

  // Duur
  let d = P.voegVoorgangerToe(l, "grading", "montage").lijst;
  test("grading wacht op montage (1 wd)", P.voorgangersVan(g(d, "grading"))[0].dagen === 1);
  d = P.zetDuur(d, "montage", 5).lijst;
  test("duur zonder voorganger: deadline blijft, start eerder", g(d, "montage").dueDate === "2026-12-18" && P.startVan(g(d, "montage")) === "2026-12-14" && P.duurVan(g(d, "montage")) === 5);
  const gr = P.zetDuur(d, "grading", 2).lijst;
  test("duur mét voorganger: deadline schuift (start blijft na montage)", P.startVan(g(gr, "grading")) === "2026-12-21" && g(gr, "grading").dueDate === "2026-12-22");
  const mv = P.schuifKeten(gr, "montage", "2026-12-21");
  test("montage later → grading (2 wd) schuift mee", g(mv.lijst, "grading").dueDate === "2026-12-23");
  test("duur 1 haalt het veld weg", !("duur" in g(P.zetDuur(d, "montage", 1).lijst, "montage")));
}

sectie("Speling & kritiek pad");
{
  const t = (id, d, extra = {}) => ({ id, name: id, category: "pre", dueDate: d, ...extra });
  let l = { id: "p", project: { draaidag: "2026-12-10", opleverdatum: "2026-12-18" }, items: [
    t("a", "2026-12-01"), t("b", "2026-12-04"), t("c", "2026-12-09"), t("los", "2026-12-02"),
    t("edit", "2026-12-15", { category: "post", duur: 3 }), t("ppm", "2026-12-08", { onderdeelId: "ppm" }),
  ] };
  l = P.zetAfhankelijkheid(l, "b", "a").lijst; // b wacht op a (nu 3 wd ertussen)
  l = P.zetAfhankelijkheid(l, "c", "b").lijst; // c wacht op b (nu 3 wd ertussen)
  const sp = (x, id) => P.spelingVan(x, x.items.find(i => i.id === id));
  test("voorgestelde koppeling: ruimte ertussen ís speling", sp(l, "c") === 0 && sp(l, "b") === 3 && sp(l, "a") === 6);
  test("losse taak: speling tot de draaidag", sp(l, "los") === 5);
  const strak = P.zetWachtDagen(P.zetWachtDagen(l, "b", 3).lijst, "c", 3).lijst; // bewust: minimaal 3 wd
  test("bewuste wachttijden → hele keten kritiek", sp(strak, "a") === 0 && sp(strak, "b") === 0 && ["a", "b", "c"].every(id => P.isKritiek(strak, strak.items.find(i => i.id === id))) && !P.isKritiek(strak, strak.items.find(i => i.id === "los")));
  const ruimer = P.zetWachtDagen(strak, "c", 1).lijst;
  test("kortere wachttijd → c schuift naar voren en de hele keten krijgt speling", sp(ruimer, "a") === 2 && sp(ruimer, "b") === 2 && sp(ruimer, "c") === 2 && P.voorgangersVan(ruimer.items.find(i => i.id === "c"))[0].min === 1);
  test("post met duur: speling tot en met de oplevering", P.spelingVan(l, l.items.find(i => i.id === "edit")) === 3);
  test("te laat → negatief", P.spelingVan({ ...l, items: [...l.items, t("laat", "2026-12-11")] }, t("laat", "2026-12-11")) === -2);
  test("vaste momenten hebben geen speling", P.spelingVan(l, l.items.find(i => i.id === "ppm")) === null);
}

sectie("Feestdagen");
{
  test("Pasen 2027 = 28 maart → 2e Paasdag 29 maart", P.feestdagNaam("2027-03-29") === "2e Paasdag");
  test("Koningsdag 2027 (di 27 april), 2026 op zondag niet → zaterdag 26 april? nee: 2026-04-27 is ma", P.feestdagNaam("2027-04-27") === "Koningsdag" && P.feestdagNaam("2026-04-27") === "Koningsdag");
  test("Koningsdag op zondag → zaterdag ervoor (2025)", P.feestdagNaam("2025-04-26") === "Koningsdag");
  test("Hemelvaart 2027 = 6 mei, 2e Pinksterdag 17 mei", P.feestdagNaam("2027-05-06") === "Hemelvaart" && P.feestdagNaam("2027-05-17") === "2e Pinksterdag");
  test("Bevrijdingsdag alleen in lustrumjaren", P.feestdagNaam("2030-05-05") === "Bevrijdingsdag" && P.feestdagNaam("2027-05-05") === null);
  test("kerst en nieuwjaar overgeslagen bij werkdagen", P.naarWerkdag("2026-12-25", -1) === "2026-12-24" && P.plusWerkdagen("2026-12-24", 1) === "2026-12-28" && P.plusWerkdagen("2026-12-31", 1) === "2027-01-04");
  test("werkdagenTussen telt feestdagen niet", P.werkdagenTussen("2026-12-24", "2026-12-28") === 1);
  test("taak op de draaidag (sjabloon) is vast", P.isVastePlanning({ anker: "draai", offset: 0, category: "productie" }) && !P.isVastePlanning({ anker: "draai", offset: -3, category: "pre" }));
}

sectie("Cast en locatie: regelen wij of niet");
{
  const g = P.maakProjectUitSjabloon(groot, { naam: "Groot", draaidag: "2026-12-14", opleverdatum: "2027-01-08", vandaag: "2026-11-22", nieuwId });
  const heeft = (l, re) => l.items.some(i => !i.checked && re.test(i.name));
  test("sjabloon heeft casting- en locatietaak", heeft(g, /casting/i) && heeft(g, /^locatie/i));
  const zonder = P.pasOpzetToe(g, { castDoorOns: false, locatieDoorOns: false }, { vandaag: "2026-11-22", nieuwId });
  test("cast uit → castingtaak weg", !heeft(zonder, /casting/i));
  test("locatie uit → locatietaak weg", !heeft(zonder, /^locatie/i));
  test("callsheet 'naar crew, cast en klant' blijft staan", heeft(zonder, /callsheets doorsturen/i));
  test("opzet onthoudt de keuze", zonder.project.opzet.castDoorOns === false && zonder.project.opzet.locatieDoorOns === false);
  const terug = P.pasOpzetToe(zonder, { castDoorOns: true }, { vandaag: "2026-11-22", nieuwId });
  test("cast weer aan → castingtaak terug, locatie nog weg", heeft(terug, /casting/i) && !heeft(terug, /^locatie/i));
  test("teruggezette taak niet meer bij uitgezette stappen", !terug.project.uitgezetteStapIds.includes("g-casting"));
  test("regelZelfIds geeft de onderdelen die uit moeten", P.regelZelfIds({ castDoorOns: false }).join() === "acteurs,edelfiguranten,figuranten");
  const metOnderdeel = { ...g, items: [...g.items, { id: "x1", name: "Locatie exterieur regelen", onderdeelId: "loc-exterieur", checked: false }, { id: "x2", name: "Locatie al geregeld", onderdeelId: "loc-interieur", checked: true }] };
  const z2 = P.pasOpzetToe(metOnderdeel, { locatieDoorOns: false }, { vandaag: "2026-11-22", nieuwId });
  test("open onderdeel-taak gaat weg, afgevinkte blijft", !z2.items.some(i => i.id === "x1") && z2.items.some(i => i.id === "x2"));
}

sectie("Oplevering nog onbekend");
{
  const p0 = P.maakProjectUitSjabloon(klein, { naam: "X", draaidag: "2026-12-10", opleverdatum: "2026-12-24", vandaag: "2026-11-22", nieuwId });
  const p = { ...p0, project: { ...p0.project, opleverOnbekend: true } };
  const post = (l) => l.items.find(i => i.anker === "oplever" && !i.checked);
  const a = P.verschuifProject(p, { draaidag: "2026-12-17" });
  test("draaidag een week later → voorlopige oplevering schuift mee", a.project.opleverdatum === "2026-12-31");
  test("blijft voorlopig", a.project.opleverOnbekend === true);
  test("posttaak schuift mee", post(a).dueDate > post(p).dueDate);
  const b = P.verschuifProject(p, { opleverdatum: "2027-01-15" });
  test("echte datum kiezen → niet meer onbekend", b.project.opleverdatum === "2027-01-15" && b.project.opleverOnbekend === false);
  const c = P.verschuifProject(p, { opleverdatum: "2026-12-24" });
  test("ook de voorlopige datum bevestigen maakt hem bekend", c.project.opleverOnbekend === false);
  const d = P.verschuifProject(p0, { draaidag: "2026-12-17" });
  test("bekende oplevering schuift niet mee met de draaidag", d.project.opleverdatum === "2026-12-24");
}

sectie("Planningsvoorbeeld volgt de opzet");
{
  const st = (tekst, fase = "pre") => ({ tekst, fase });
  test("casting valt weg bij cast niet door ons", !P.stapVoorOpzet(st("Casting organiseren en cast boeken"), { castDoorOns: false }));
  test("locatiescout valt weg bij locatie niet door ons", !P.stapVoorOpzet(st("Locatiescout + locatiecontract"), { locatieDoorOns: false }));
  test("crew boeken blijft", P.stapVoorOpzet(st("Crew boeken (gaffer, geluid, styling, MUA, runner)"), { castDoorOns: false, locatieDoorOns: false }));
  test("casting blijft als wij cast regelen", P.stapVoorOpzet(st("Casting organiseren en cast boeken"), { castDoorOns: true }));
  test("montage valt weg bij post door een ander", !P.stapVoorOpzet(st("Eerste montage", "post"), { postDoorOns: false }));
  test("factuur blijft bij post door een ander", P.stapVoorOpzet(st("Factuur sturen", "post"), { postDoorOns: false }));
  const g = P.STANDAARD_SJABLONEN.find(x => x.id === "commercial-groot");
  const over = g.stappen.filter(x => P.stapVoorOpzet(x, { castDoorOns: false, locatieDoorOns: false }));
  test("groot sjabloon: precies casting en locatie eruit", g.stappen.length - over.length === 2 && !over.some(x => /casting|^locatie/i.test(x.tekst)));
}

sectie("Extra's: verzekering, geluidsstudio, grader, draaivergunning");
{
  const g = P.STANDAARD_SJABLONEN.find(x => x.id === "commercial-groot");
  const st = (tekst, fase = "pre") => ({ tekst, fase });
  const uit = P.EXTRA_STANDAARD_UIT;
  test("standaard uit: verzekering", !P.stapVoorOpzet(st("Productieverzekering regelen"), uit));
  test("standaard uit: geluidsstudio", !P.stapVoorOpzet(st("Geluidsstudio en mixer reserveren"), uit));
  test("standaard uit: AAF naar geluidsstudio", !P.stapVoorOpzet(st("AAF + referentie naar geluidsstudio sturen", "post"), uit));
  test("standaard uit: grading", !P.stapVoorOpzet(st("Grading", "post"), uit));
  test("standaard uit: grading bij externe partij", !P.stapVoorOpzet(st("Grading bij externe partij", "post"), uit));
  test("standaard uit: draaivergunning", !P.stapVoorOpzet(st("Draaivergunning / toestemming gemeente aanvragen"), uit));
  test("kleurcorrectie zelf blijft", P.stapVoorOpzet(st("Kleurcorrectie en geluid afmixen", "post"), uit));
  test("crew boeken blijft", P.stapVoorOpzet(st("Crew boeken (gaffer, geluid, styling, MUA, runner)"), uit));
  test("verzekering-onderdeel valt uit de keuze", P.regelZelfIds(uit).includes("verzekering") && P.regelZelfIds(uit).includes("grading"));
  test("oudere projecten: extra's gelden als aan", P.standaardOpzet({ opzet: {} }).verzekeringNodig === true);

  const proj = P.maakProjectUitSjabloon(g, { naam: "G", draaidag: "2026-12-14", opleverdatum: "2027-01-08", vandaag: "2026-11-22", nieuwId });
  const heeft = (l, re) => l.items.some(i => !i.checked && re.test(i.name));
  const start = P.pasOpzetToe(proj, { ...uit }, { vandaag: "2026-11-22", nieuwId });
  test("bij start weg: verzekering, studio, grading, vergunning",
    !heeft(start, /verzekering/i) && !heeft(start, /geluidsstudio/i) && !heeft(start, /^Grading$/) && !heeft(start, /vergunning/i));
  const aan = P.pasOpzetToe(start, { verzekeringNodig: true }, { vandaag: "2026-11-22", nieuwId });
  test("verzekering aanzetten → taak terug", heeft(aan, /Productieverzekering regelen/));
  test("en maar één keer", aan.items.filter(i => /Productieverzekering/.test(i.name)).length === 1);
  // Project gestart zonder ze ooit te hebben (niets bewaard) → verse taak
  const kaal = { ...proj, items: proj.items.filter(i => !/vergunning/i.test(i.name)), project: { ...proj.project, opzet: { ...uit } } };
  const verg = P.pasOpzetToe(kaal, { vergunningNodig: true }, { vandaag: "2026-11-22", nieuwId });
  const vt = verg.items.find(i => /Draaivergunning/.test(i.name));
  test("vergunning aan zonder bewaarde taak → nieuwe taak 21 dagen voor draaidag", vt && vt.extraTaak === "vergunning" && vt.dueDate && vt.dueDate < "2026-12-14");
  const weer = P.pasOpzetToe(verg, { vergunningNodig: false }, { vandaag: "2026-11-22", nieuwId });
  test("en weer uit → weg", !heeft(weer, /Draaivergunning/));
}

sectie("Grading (extern) en onderdelen in de pas");
{
  test("grading-onderdeel heet Grading (extern)", P.ONDERDELEN.flatMap(g => g.items).find(i => i.id === "grading").label === "Grading (extern)");
  const o1 = P.extrasUitOnderdelen({ ...P.EXTRA_STANDAARD_UIT }, ["kleurcorrectie", "grading"]);
  test("grading aangevinkt → extra aan", o1.graderNodig === true);
  test("verzekering niet aangevinkt → blijft uit", o1.verzekeringNodig === false);
  test("vergunning (geen onderdeel) blijft wat hij was", o1.vergunningNodig === false);
  const o2 = P.extrasUitOnderdelen({ graderNodig: true, verzekeringNodig: true }, ["verzekering"]);
  test("grading uitgevinkt → extra uit", o2.graderNodig === false && o2.verzekeringNodig === true);
  const g = P.STANDAARD_SJABLONEN.find(x => x.id === "commercial-groot");
  const proj = P.maakProjectUitSjabloon(g, { naam: "G", draaidag: "2026-12-14", opleverdatum: "2027-01-08", vandaag: "2026-11-22", nieuwId });
  const kaal = { ...proj, items: proj.items.filter(i => !/grading/i.test(i.name)), project: { ...proj.project, opzet: { ...P.EXTRA_STANDAARD_UIT } } };
  const aan = P.pasOpzetToe(kaal, { graderNodig: true }, { vandaag: "2026-11-22", nieuwId });
  const t = aan.items.find(i => i.extraTaak === "grading");
  test("grading aanzetten → 'Grading bij externe partij' met stappen", t && t.name === "Grading bij externe partij" && t.substappen.length === 4 && t.category === "post");
}

sectie("Sjabloonstap Grading wordt Grading bij externe partij");
{
  const g = P.STANDAARD_SJABLONEN.find(x => x.id === "commercial-groot");
  const proj = P.maakProjectUitSjabloon(g, { naam: "G", draaidag: "2026-12-14", opleverdatum: "2027-01-08", vandaag: "2026-11-22", nieuwId });
  const na = P.pasOnderdelenToe(proj, ["grading", "kleurcorrectie"], { draaidag: "2026-12-14", vandaag: "2026-11-22", nieuwId });
  const gr = na.items.filter(i => i.onderdeelId === "grading");
  test("één gradingtaak, hernoemd", gr.length === 1 && gr[0].name === "Grading bij externe partij");
  test("met de stappen voor de externe grader", gr[0].substappen.length === 4);
}

sectie("Vervallen stap 'Footage inladen' opruimen");
{
  test("niet meer in de standaardsjablonen", !P.STANDAARD_SJABLONEN.some(t => t.stappen.some(st => /inladen/i.test(st.tekst))));
  const sjabloon = { id: "eigen", naam: "Eigen", stappen: [
    { id: "g-draai", tekst: "Draaidagen" },
    { id: "g-inladen", tekst: "Footage inladen, syncen en ordenen", na: [{ stapId: "g-draai", dagen: 2 }] },
    { id: "g-offline", tekst: "Offline montage", na: [{ stapId: "g-inladen", dagen: 1 }] }] };
  const lijst = { id: "L", items: [
    { id: "d", name: "Draaidagen", sjabloonStapId: "g-draai", checked: false },
    { id: "i", name: "Footage inladen, syncen en ordenen", sjabloonStapId: "g-inladen", checked: false, voorgangers: [{ id: "d", dagen: 2 }] },
    { id: "o", name: "Offline montage", sjabloonStapId: "g-offline", checked: false, voorgangers: [{ id: "i", dagen: 1 }] }] };
  const klaar = { id: "K", items: [{ id: "x", name: "Footage inladen en ordenen", sjabloonStapId: "k-inladen", checked: true }] };
  const { data, gewijzigd } = P.ruimVervallenStappenOp({ sjablonen: [sjabloon], lists: [lijst, klaar] });
  test("gewijzigd gemeld", gewijzigd === true);
  test("stap uit opgeslagen sjabloon", !data.sjablonen[0].stappen.some(st => st.id === "g-inladen"));
  test("sjabloon-keten overbrugd (montage wacht op draaidag, 3 dagen)", JSON.stringify(data.sjablonen[0].stappen.find(st => st.id === "g-offline").na) === JSON.stringify([{ stapId: "g-draai", dagen: 3 }]));
  test("open taak weg uit project", !data.lists[0].items.some(i => i.id === "i"));
  test("taak-keten overbrugd", JSON.stringify(data.lists[0].items.find(i => i.id === "o").voorgangers) === JSON.stringify([{ id: "d", dagen: 3 }]));
  test("afgevinkte blijft als geschiedenis", data.lists[1].items.length === 1);
  const tweede = P.ruimVervallenStappenOp(data);
  test("tweede keer: niets meer te doen", tweede.gewijzigd === false && tweede.data === data);
}

samenvatting();
