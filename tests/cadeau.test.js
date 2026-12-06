const fs = require("fs");
const path = require("path");
const { sectie, test } = require("./testhulp.js");
const lees = (f) => fs.readFileSync(path.join(__dirname, "../lib", f), "utf8").replace(/^import [\s\S]*?;$/gm, "").replace(/^export /gm, "");
const bron = ["cadeau-logica.js"].map(lees).join("\n");
const namen = [...new Set([...bron.matchAll(/^(?:function|const) ([A-Za-z_]\w*)/gm)].map(m => m[1]))];
const L = new Function(`${bron}\nreturn { ${namen.join(", ")} };`)();

sectie("Cadeaulijst — prioriteit");
const items = [
  { id: "a", name: "Boek", category: "tessa", addedAt: 1 },
  { id: "b", name: "Trui", category: "tessa", addedAt: 2 },
  { id: "c", name: "Lego", category: "jimmy", addedAt: 3 },
  { id: "d", name: "Parfum", category: "tessa", addedAt: 4 },
];
const volg = (arr, cat) => L.sorteerOpPrio(arr.filter(i => i.category === cat)).map(i => i.id).join();
test("zonder prio: volgorde van toevoegen", volg(items, "tessa") === "a,b,d");
const top = L.verschuifPrio(items, "d", "top");
test("naar favoriet (top) → eerst, en 1..n genummerd", volg(top, "tessa") === "d,a,b" && top.find(i => i.id === "d").prio === 1 && top.find(i => i.id === "b").prio === 3);
test("andere categorie blijft ongemoeid", top.find(i => i.id === "c").prio === undefined);
const op = L.verschuifPrio(top, "b", "op");
test("één omhoog", volg(op, "tessa") === "d,b,a");
const neer = L.verschuifPrio(op, "d", "neer");
test("één omlaag", volg(neer, "tessa") === "b,d,a");
test("bovenste kan niet hoger (zelfde array terug)", L.verschuifPrio(neer, "b", "op") === neer);
test("onbekend id → ongewijzigd", L.verschuifPrio(items, "x", "op") === items);
test("volgendePrio = aantal in categorie + 1", L.volgendePrio(items, "tessa") === 4 && L.volgendePrio(items, "nieuw") === 1);
test("nieuw item met volgendePrio komt onderaan", volg([...top, { id: "e", category: "tessa", prio: L.volgendePrio(top, "tessa"), addedAt: 0 }], "tessa") === "d,a,b,e");

sectie("Cadeaulijst — links");
test("zonder https → aangevuld", L.normLink("bol.com/p/123") === "https://bol.com/p/123");
test("met https blijft", L.normLink("https://www.coolblue.nl/product/9") === "https://www.coolblue.nl/product/9");
test("leeg → leeg", L.normLink("  ") === "");
test("geen domein → leeg", L.normLink("hallo") === "");
test("label zonder www", L.linkLabel("https://www.coolblue.nl/product/9") === "coolblue.nl");
