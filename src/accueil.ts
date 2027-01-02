import { preparerBanc } from "./benchmark";
/**
 * The home page. It is tiny and answers at once; the 3D engine and the world are
 * fetched behind it. Nothing here may import Babylon.
 */
import "./style.css";
import { grande, level, libre, maps, solos } from "./maps";
import { niveaux, type Niveau } from "./bestiaire";
import { niveauChoisi, nombre, record, retenir } from "./records";
import { annoncerNiveau, changerCarte, initRoom, localReady, online, salonPret, surVue, vue } from "./room";
import { reglerVoix, reveiller } from "./sons";
import { allerA, initEcran, pleinEcranVoulu, reglerVisee, surDepart } from "./ecran";
import { ouvrirCave, remplirCave } from "./cave";
import { abandonne, toutArreter } from "./souffle";

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const SOLO = "JOUER";

export let niveau = niveauChoisi();
/** The host's level, on a guest's machine: not kept as a choice. */
export function imposerNiveau(id: string) {
  niveau = niveaux.find((n) => n.id === id) ?? niveau;
}
let changer = (_n: Niveau) => {};
/** What to do when the level changes in the middle of a game. */
export function surNiveau(f: typeof changer) {
  changer = f;
}
function choisirNiveau(n: Niveau) {
  const change = n !== niveau;
  niveau = n;
  retenir(n);
  for (const b of $("niveaux").querySelectorAll("button"))
    b.setAttribute("aria-checked", String(b.dataset.id === n.id));
  $("missionCarte").querySelector("strong")!.textContent = level.goal + " · Survis aux vagues";
  $("missionCarte").querySelector("span")!.textContent = n.detail;
  annoncerNiveau(n.nom);
  if (change) changer(n);
}
export function afficherRecords() {
  for (const a of $("maps").querySelectorAll("a")) {
    const r = record(a.dataset.id);
    a.querySelector("small")!.textContent = r
      ? "Record " + nombre(r.points)
      : "";
  }
}

// ---- Loading -----------------------------------------------------------------
let jouer: (() => void) | undefined,
  impatient = false,
  part = 0;
function afficher() {
  $("chargement").hidden = !!jouer;
  $("chargement").style.setProperty("--part", String(part));
  $("etape").textContent = impatient
    ? "La partie démarre toute seule dès que le monde est prêt"
    : "Le monde se prépare";
  $("pourcent").textContent = Math.round(part * 100) + " %";
  if (jouer || online) return;
  $("start").textContent = impatient ? "DÉPART AUTOMATIQUE" : SOLO;
  $("start").setAttribute("aria-pressed", String(impatient));
}
/** 0 to 1. Never goes back. */
export function avancement(p: number) {
  part = Math.max(part, Math.min(1, p));
  afficher();
}
export function start() {
  // From the tap itself: a browser only allows it then.
  pleinEcranVoulu();
  if (online) localReady();
  else if (jouer) jouer();
  else {
    // Too early: the game will start by itself. A second click changes one's mind.
    impatient = !impatient;
    if (impatient) reveiller();
    afficher();
  }
}
/** The world is there: from now on `start` plays at once. */
export function mondePret(begin: () => void) {
  part = 1;
  jouer = begin;
  const partir = impatient && !online && vue === "solo";
  impatient = false;
  afficher();
  $("start").removeAttribute("aria-pressed");
  if (!online) $("start").textContent = SOLO;
  document.body.dataset.monde = "pret";
  salonPret();
  remplirCave();
  // Never start behind the player's back, in a tab that is not being looked at.
  if (partir && document.visibilityState === "visible") begin();
}
function echec(e: unknown) {
  // Another map was chosen: what this one left half-done does not matter.
  if (abandonne()) return;
  console.error(e);
  impatient = false;
  $("chargement").hidden = true;
  $("loadstatus").textContent = "Impossible de lancer le moteur 3D : " + String(e);
  $("start").textContent = "RÉESSAYER";
  $("start").onclick = () => location.reload();
}

// ---- Choices -------------------------------------------------------------------
document.querySelector(".brand small")!.textContent = level.name;
document.querySelector("#objective b")!.textContent = level.goal;
for (const map of [...solos, ...maps]) {
  const a = document.createElement("a");
  const url = new URL(location.href);
  url.hash = "";
  url.searchParams.set("carte", map.id);
  a.href = url.href;
  const paysage = document.createElement("i");
  paysage.style.backgroundPositionX = { ferme: "0%", scierie: "50%", cretes: "100%" }[map.base];
  if (map === level) document.body.style.setProperty("--paysage",paysage.style.backgroundPositionX);
  const nom = document.createElement("b"), terrain = document.createElement("span");
  nom.textContent = map.short;
  terrain.textContent = { ferme: "Proximité · Facile", scierie: "Ponts · Tactique", cretes: "Pentes · Expert" }[map.base];
  a.append(paysage, nom, terrain, document.createElement("small"));
  a.dataset.id = map.id;
  a.title = map.name + " · " + map.detail;
  if (map === level) a.onclick = (e) => e.preventDefault();
  else
    a.onclick = (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return; // another tab, as usual
      e.preventDefault();
      if (!online) allerA(a.href);
      else changerCarte(map);
    };
  $("maps").append(a);
}
/** Alone or with others: each has its own maps. */
function montrerCartes(plusieurs: boolean) {
  const liste = plusieurs || (grande && libre) ? maps : solos;
  // The same landscape stands for the map that is loaded.
  const ici = liste.includes(level) ? level.id : level.soeur;
  for (const a of $("maps").querySelectorAll("a")) {
    a.hidden = !liste.some((m) => m.id === a.dataset.id);
    if (a.dataset.id === ici) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}
surVue((v) => {
  montrerCartes(v !== "solo");
  $("titreCarte").textContent = v === "multi" ? "Ou créer un salon" : "Carte";
  if (v === "solo") return;
  // Whoever goes to the other players no longer wants to start alone.
  impatient = false;
  if (!jouer) afficher();
});
for (const n of niveaux) {
  const b = document.createElement("button");
  b.type = "button";
  b.role = "radio";
  b.dataset.id = n.id;
  b.textContent = n.nom;
  b.title = n.detail;
  b.onclick = () => choisirNiveau(n);
  $("niveaux").append(b);
}
choisirNiveau(niveau);
afficherRecords();
reglerVoix();
reglerVisee();
let quitterEcran = () => {};
/** The full screen was left by a gesture of the system. */
export function surPleinEcranQuitte(f: () => void) {
  quitterEcran = f;
}
initEcran(() => quitterEcran());

preparerBanc();
$("start").onclick = start;
initRoom();
afficher();
ouvrirCave();

surDepart(toutArreter);
// Let the page be drawn before anything heavy starts.
requestAnimationFrame(() =>
  setTimeout(() => {
    import("./main").then((m) => (abandonne() ? undefined : m.init())).catch(echec);
  }),
);
