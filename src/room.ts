import { allerA, resterAllume, tactile } from "./ecran";
import type { Peer } from "peerjs";
import { accueillirRelais, appelerRelais, type Accueil, type Ligne } from "./relais";
import { carteDe, grande, level, LETTRES, libre, maps, type Carte } from "./maps";

/** Two to four players. The host is the hub: everyone talks to it alone. */
export type Format = {
  sorte: "coop" | "duel" | "equipes" | "libre";
  places: number;
  /** Seconds of a timed game, 0 for a race to `objectif`. */
  duree: number;
  objectif: number;
  titre: string;
};
/** What the host chooses. The number of players is simply how many have come. */
export type Reglages = { jeu: "coop" | "versus"; equipes: boolean; temps: boolean };
export const PLACES = 4;
const LETTRES_CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/** The game that `n` players get out of these settings. */
export function formatDe({ jeu, equipes, temps }: Reglages, n: number): Format {
  const places = Math.max(2, n);
  if (jeu === "coop")
    return {
      sorte: "coop",
      places,
      duree: 0,
      objectif: 0,
      titre: "Coop · Survie à " + ["deux", "trois", "quatre"][places - 2],
    };
  const sorte = places === 2 ? "duel" : places === 4 && equipes ? "equipes" : "libre",
    duree = temps ? (sorte === "duel" ? 180 : 300) : 0,
    objectif = temps ? 0 : sorte === "equipes" ? 20 : 10;
  return {
    sorte,
    places,
    duree,
    objectif,
    titre:
      { duel: "Duel", equipes: "2 contre 2", libre: "Chacun pour soi" }[sorte] +
      " · " +
      (temps ? duree / 60 + " minutes" : objectif + " éliminations"),
  };
}
export type Membre = {
  place: number;
  camp: number;
  nom: string;
  pret: boolean;
  /** Side taken when the game is two against two. */
  equipe: number;
};
/** Colour of a camp: a team, or a single player when each fights alone. */
export const camps = [
  { nom: "Bleu", equipe: "Bleus", couleur: "#58aef5" },
  { nom: "Rouge", equipe: "Rouges", couleur: "#ff7a5e" },
  { nom: "Vert", equipe: "Verts", couleur: "#74dc8f" },
  { nom: "Jaune", equipe: "Jaunes", couleur: "#ffd75a" },
];

const ui = (id: string) => document.getElementById(id) as HTMLButtonElement;
const field = document.getElementById("roomCode") as HTMLInputElement;
const pseudo = document.getElementById("pseudo") as HTMLInputElement;
const status = (text: string) => (ui("roomStatus").textContent = text);
let reglages: Reglages = { jeu: "coop", equipes: false, temps: true };
let nomNiveau = "";
/** Number of the game since the room opened: everybody draws the same starting places. */
export let manche = 0;
export let guest = false,
  online = false,
  versus = false,
  linked = false,
  /** Our own seat; 0 is the host. */
  moi = 0,
  format: Format = formatDe(reglages, 2),
  membres: Membre[] = [];
type Lien = { c: Ligne; vu: number; cle?: string };
const liens = new Map<number, Lien>();
let peer: Peer | undefined,
  relais: Accueil | undefined,
  room = "",
  closed = false,
  enCours = false,
  /** A game has just ended: the next one is a rematch. */
  revanche = false;
const heartbeatNow = performance.now.bind(performance);
/** From the host to everybody, from a guest to the host. */
export function send(msg: object) {
  for (const { c } of liens.values()) if (c.open) c.send(msg);
}
/** Host only: to one player. */
export function sendTo(place: number, msg: object) {
  const c = liens.get(place)?.c;
  if (c?.open) c.send(msg);
}
// The room opens before the world is loaded: the game plugs in later.
let play = () => {},
  stop = () => {},
  receive = (_m: any, _place: number) => {},
  partir = (_place: number) => {},
  clore = () => {};
let charge = false,
  /** "Ready" was pressed while the world was still loading. */
  impatient = false;
const PATIENCE = "PRÊT DÈS QUE LE MONDE EST CHARGÉ";

const net = (s: unknown) =>
  String(s ?? "")
    .replace(/[^\p{L}\p{N} ._'’-]/gu, "")
    .trim()
    .slice(0, 12);

// ---- The three faces of the menu ----------------------------------------------------
export type Vue = "solo" | "multi" | "salon";
export let vue: Vue = "solo";
let auChangement = (_v: Vue) => {};
/** Called at once, then each time the menu changes face. */
export function surVue(f: typeof auChangement) {
  auChangement = f;
  f(vue);
}
function montrer(v: Vue) {
  vue = v;
  document.getElementById("overlay")!.dataset.vue = v;
  ui("onglets").hidden = ui("maps").hidden = v === "salon";
  ui("terminer").hidden = true;
  ui("modes").hidden = ui("creer").hidden = v !== "multi";
  ui("start").hidden = ui("niveaux").hidden = v !== "solo";
  ui("room").hidden = ui("leave").hidden = v !== "salon";
  ui("manual").hidden = v === "salon";
  for (const [id, q] of [["ongletSolo", "solo"], ["ongletMulti", "multi"]])
    ui(id).setAttribute("aria-selected", String(q === v));
  auChangement(v);
}

// ---- In the room ---------------------------------------------------------------------
export function localReady() {
  if (!linked || closed) return;
  if (!charge) {
    impatient = true;
    afficher();
    return;
  }
  ui("start").disabled = true;
  if (guest) {
    // Shown at once: the host's answer may take a moment.
    membres = membres.map((m) => (m.place === moi ? { ...m, pret: true } : m));
    afficher();
    send({ t: "ready" });
  } else {
    membres[0].pret = true;
    diffuser();
    launch();
  }
}
/** Two against two means two on each side. */
function equilibre() {
  if (format.sorte !== "equipes") return true;
  const bleus = membres.filter((m) => !m.camp).length,
    rouges = membres.length - bleus;
  return !!bleus && !!rouges && Math.abs(bleus - rouges) < 2;
}
/** Starts, or goes on, as soon as everyone is ready; the host has the last word. */
function launch() {
  if (guest || membres.length < 2 || !membres.every((m) => m.pret) || !equilibre()) return;
  for (const m of membres) m.pret = false;
  if (!enCours) manche++;
  enCours = true;
  revanche = false;
  diffuser();
  send({ t: "partie", n: manche });
  ui("start").disabled = false;
  play();
}
/** Pause, or end of the game when `fini`: everyone has to be ready again. */
export function suspend(fini = false) {
  ui("start").disabled = false;
  if (fini) {
    enCours = false;
    revanche = true;
  }
  if (guest) {
    membres = membres.map((m) => ({ ...m, pret: false }));
    afficher();
    return;
  }
  for (const m of membres) m.pret = false;
  diffuser();
}
/** The room cannot go on. `encore`: trying again may help. */
function fail(msg: string, encore = false) {
  if (closed) return;
  closed = true;
  clearTimeout(minuteur);
  stop();
  linked = false;
  raccrocher();
  void resterAllume(false);
  montrer("salon");
  ui("overlay").hidden = false;
  ui("overlay").classList.add("partie");
  ui("restart").hidden = ui("start").hidden = true;
  ui("maps").hidden = ui("terminer").hidden = true;
  ui("sharing").hidden = ui("camp").hidden = ui("reglages").hidden = ui("resume").hidden = ui("niveaux").hidden = true;
  ui("salle").replaceChildren();
  ui("reessayer").hidden = !encore;
  ui("leave").textContent = "Retour au menu";
  ui("loadstatus").textContent = "SALON FERMÉ";
  ui("description").textContent = "";
  status(msg);
}
/** Seats, sides and game follow from who is there. Never during a game. */
function composer() {
  if (enCours) return;
  format = formatDe(reglages, membres.length);
  versus = format.sorte !== "coop";
  if (guest) return;
  membres.forEach((m, i) => {
    m.camp =
      format.sorte === "coop" ? 0 : format.sorte === "duel" ? i : format.sorte === "equipes" ? m.equipe : m.place;
  });
}
/** Host: tell everyone who is there, then refresh our own list. */
function diffuser() {
  if (guest) return;
  composer();
  for (const place of liens.keys())
    sendTo(place, { t: "salon", toi: place, membres, enCours, reglages, niveau: nomNiveau });
  afficher();
}
/** The host has picked another level. */
export function annoncerNiveau(nom: string) {
  nomNiveau = nom;
  if (online && !guest && membres.length) diffuser();
}
const segments: [string, () => string, (v: string) => void][] = [
  ["choixJeu", () => reglages.jeu, (v) => (reglages.jeu = v as Reglages["jeu"])],
  ["choixEquipes", () => (reglages.equipes ? "equipes" : "libre"), (v) => (reglages.equipes = v === "equipes")],
  ["choixFin", () => (reglages.temps ? "temps" : "points"), (v) => (reglages.temps = v === "temps")],
];
function afficher() {
  if (closed || !membres.length) return;
  const seul = membres.length < 2,
    hote = !guest,
    lobby = !enCours,
    pret = !!membres.find((m) => m.place === moi)?.pret,
    absents = membres.filter((m) => !m.pret && m.place !== moi).map((m) => m.nom),
    b = ui("start");
  linked = !seul;
  ui("token").textContent = room;
  ui("sharing").hidden = enCours || membres.length === PLACES;
  // The button says what is expected, and from whom.
  b.hidden = seul;
  b.disabled = pret || impatient;
  b.textContent = impatient
    ? PATIENCE
    : pret
      ? absents.length
        ? "EN ATTENTE DE " + (absents.length > 1 ? absents.length + " JOUEURS" : absents[0].toUpperCase())
        : "ÇA PART"
      : enCours
        ? "REPRENDRE"
        : revanche
          ? "REVANCHE"
          : hote
            ? "LANCER À " + membres.length
            : "JE SUIS PRÊT";
  ui("camp").hidden = format.sorte !== "equipes" || enCours;
  // The host chooses the game, the others read what has been chosen.
  ui("maps").hidden = ui("reglages").hidden = !hote || enCours;
  // The way back to the choices, without leaving the room.
  ui("terminer").hidden = !hote || !enCours;
  ui("niveaux").hidden = !hote || enCours || versus;
  ui("resume").hidden = hote || enCours;
  ui("resume").textContent = format.titre + (versus ? "" : " · " + nomNiveau);
  ui("ligneEquipes").hidden = !versus || membres.length < 4;
  ui("ligneFin").hidden = !versus;
  for (const [id, lire] of segments)
    for (const q of ui(id).querySelectorAll("button")) {
      q.setAttribute("aria-checked", String(q.dataset.v === lire()));
      if (id === "choixFin") {
        const f = formatDe({ ...reglages, jeu: "versus", temps: q.dataset.v === "temps" }, membres.length);
        q.textContent = f.duree ? f.duree / 60 + " minutes" : f.objectif + " points";
      }
    }
  ui("salle").replaceChildren(
    ...membres.map((m) => {
      const li = document.createElement("li"),
        nom = document.createElement("b"),
        etat = document.createElement("span");
      li.style.setProperty("--camp", camps[m.camp].couleur);
      nom.textContent = m.nom + (m.place === moi ? " (toi)" : "");
      etat.textContent =
        (format.sorte === "equipes" ? camps[m.camp].equipe + " · " : "") +
        (m.pret ? "Prêt" : enCours ? "En jeu" : m.place ? "Pas prêt" : "Hôte");
      li.append(nom, etat);
      return li;
    }),
  );
  status(
    hote && !directPret && !relaisPret && membres.length < PLACES && lobby
      ? "Reconnexion au service de salons…"
      : seul
        ? "Envoie le code, puis reviens ici : ils te rejoignent quand le jeu est à l’écran."
        : lobby && !equilibre()
          ? "Les équipes doivent être équilibrées."
          : lobby && membres.length < PLACES
            ? membres.length + " joueurs · Encore " + (PLACES - membres.length) + " place" + (PLACES - membres.length > 1 ? "s" : "")
            : membres.length + " joueurs",
  );
}
function retirer(place: number) {
  const l = liens.get(place);
  if (!l || closed) return;
  liens.delete(place);
  l.c.close();
  membres = membres.filter((m) => m.place !== place);
  if (membres.length < 2) impatient = false;
  if (enCours) {
    if (membres.length < 2) return fail("L’autre joueur a quitté le salon.");
    if (versus && new Set(membres.map((m) => m.camp)).size < 2)
      return fail("Il ne reste plus d’adversaire dans le salon.");
    partir(place);
  } else membres[0].pret = false;
  diffuser();
  launch();
}
function basculer(place: number) {
  const m = membres.find((q) => q.place === place);
  if (!m || enCours || format.sorte !== "equipes") return;
  m.equipe = 1 - m.equipe;
  rouvrir();
}
/** Something has changed: everybody confirms again. */
function rouvrir() {
  for (const q of membres) q.pret = false;
  impatient = false;
  diffuser();
}
/** Host: seat a newcomer. */
function accueillir(c: Ligne) {
  const refus = (raison: string) => {
    c.send({ t: "refus", raison });
    window.setTimeout(() => c.close(), 400);
  };
  c.on("open", () => {
    if (closed) return c.close();
    // The same player coming back takes the seat he had lost.
    const cle = (c.metadata as any)?.cle;
    if (!enCours)
      for (const [q, l] of [...liens]) if (cle && l.cle === cle) retirer(q);
    const place = Array.from({ length: PLACES }, (_, i) => i).find(
      (i) => !membres.some((m) => m.place === i),
    );
    if (enCours) return refus("La partie a déjà commencé.");
    if (place === undefined) return refus("Le salon est complet.");
    liens.set(place, { c, vu: heartbeatNow(), cle });
    const bleus = membres.filter((m) => !m.equipe).length;
    membres = [
      ...membres,
      {
        place,
        camp: 0,
        equipe: Number(bleus > membres.length - bleus),
        nom: "Joueur " + (place + 1),
        pret: false,
      },
    ].sort((a, b) => a.place - b.place);
    // One more player may mean another game: the host decides again.
    membres[0].pret = false;
    c.on("data", (raw) => {
      const m = raw as any,
        l = liens.get(place);
      if (l?.c !== c || !m || typeof m.t !== "string") return;
      l.vu = heartbeatNow();
      const membre = membres.find((q) => q.place === place)!;
      if (m.t === "hello") {
        membre.nom = net(m.nom) || membre.nom;
        diffuser();
      } else if (m.t === "ready") {
        membre.pret = true;
        diffuser();
        launch();
      } else if (m.t === "camp") basculer(place);
      else if (m.t === "bye") retirer(place);
      else if (m.t !== "ping") receive(m, place);
    });
    c.on("close", () => {
      if (liens.get(place)?.c === c) retirer(place);
    });
    c.on("error", () => {
      if (liens.get(place)?.c === c) retirer(place);
    });
    diffuser();
  });
}

// ---- Getting there -------------------------------------------------------------------
// Two ways. The relay (relais.ts) goes through every network and comes first. Without it,
// PeerJS introduces the players to each other for a direct line, which some networks
// refuse. A phone cuts either as soon as the game is no longer on screen, to send the code
// for instance: this is ordinary, and must never close a room.
let relaisPret = false,
  directPret = false,
  minuteur = 0;
const sansRelais = new URLSearchParams(location.search).has("sansrelais");
function raccrocher() {
  relais?.fermer();
  peer?.destroy();
}
/** Our own mark, so that the host recognises whoever comes back. */
const cle = crypto.randomUUID();
const prefixe = "tofaille22-";
async function appareiller(id: () => string, surOuvert: () => void, surErreur: (type: string) => boolean) {
  let Classe: typeof Peer;
  try {
    ({ Peer: Classe } = await import("peerjs"));
  } catch {
    return;
  }
  const local =
    location.hostname === "127.0.0.1" && new URLSearchParams(location.search).has("local");
  let essais = 0;
  const ouvrir = () => {
    if (closed) return;
    let ouvert = false;
    const p = (peer = new Classe(
      id(),
      local
        ? {
            host: "127.0.0.1",
            port: 9000,
            path: "/",
            secure: false,
            config: {
              iceServers: [
                { urls: "turn:127.0.0.1:3478", username: "local", credential: "local" },
              ],
            },
          }
        : {
            config: {
              iceServers: [
                { urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] },
                {
                  urls: ["turn:eu-0.turn.peerjs.com:3478", "turn:us-0.turn.peerjs.com:3478"],
                  username: "peerjs",
                  credential: "peerjsp",
                },
              ],
            },
          },
    ));
    p.on("open", () => {
      ouvert = directPret = true;
      essais = 0;
      surOuvert();
    });
    p.on("connection", (c) => {
      if (guest) c.on("open", () => c.close());
      else accueillir(c);
    });
    const encore = (f: () => void) => {
      directPret = false;
      window.setTimeout(f, Math.min(8000, 400 * 2 ** essais++));
      afficher();
    };
    p.on("disconnected", () => {
      // Never opened: "error" takes care of it.
      if (closed || p !== peer || !ouvert) return;
      encore(() => {
        if (!closed && p === peer && p.disconnected && !p.destroyed) p.reconnect();
      });
    });
    p.on("error", (e) => {
      // Once open, "disconnected" follows and takes care of the rest.
      if (closed || p !== peer || surErreur(e.type) || ouvert) return;
      p.destroy();
      encore(ouvrir);
    });
  };
  reveil = () => {
    if (!peer || peer.destroyed) return;
    essais = 0;
    if (!peer.disconnected) peer.disconnect();
    else peer.reconnect();
  };
  ouvrir();
}
let reveil = () => {};
/** Back on screen: the lines may be dead without anybody having said so. */
function veiller() {
  let parti = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      parti = heartbeatNow();
      return;
    }
    // Time spent away is not silence from the others.
    for (const l of liens.values()) l.vu = heartbeatNow();
    if (closed || heartbeatNow() - parti < 3000) return;
    relais?.presser();
    if (!enCours) reveil();
  });
}
function entrer(code: string, invite: boolean) {
  online = true;
  guest = invite;
  room = code;
  memoriser();
  montrer("salon");
  ui("start").hidden = true;
  ui("overlay").classList.add("partie");
  ui("loadstatus").textContent = "";
  ui("description").textContent = "";
  ui("token").textContent = code;
  status("Connexion au salon " + (invite ? code : "") + "…");
  void resterAllume(true);
  veiller();
}
const tirage = (carte: Carte = level) =>
  LETTRES[maps.indexOf(carte)] +
  Array.from(crypto.getRandomValues(new Uint8Array(4)), (v) => LETTRES_CODE[v % 32]).join("");
/**
 * The host takes everybody to another map. A map is a page of its own: the room opens
 * again there, under a new code that the others already know.
 */
export function changerCarte(carte: Carte) {
  if (!online || guest || enCours || closed || !maps.includes(carte)) return false;
  const code = tirage(carte);
  send({ t: "carte", code });
  closed = true;
  clearTimeout(minuteur);
  status("Direction " + carte.short + "…");
  const u = adresse(carte.id);
  u.searchParams.set("creer", code);
  window.setTimeout(() => {
    raccrocher();
    allerA(u.href);
  }, 250);
  return true;
}
function creer(code = "") {
  entrer(carteDe(code) === level ? code : tirage(), false);
  moi = 0;
  const ouvert = () => {
      if (closed) return;
      if (!membres.length)
        membres = [{ place: 0, camp: 0, equipe: 0, nom: net(pseudo.value) || "Joueur 1", pret: false }];
      diffuser();
    },
    // Somebody already has this code: start again with another one.
    pris = () => {
      if (liens.size) return;
      closed = true;
      raccrocher();
      const u = adresse(level.id);
      u.searchParams.set("creer", "1");
      allerA(u.href);
    };
  if (!sansRelais)
    relais = accueillirRelais(
      room,
      cle,
      accueillir,
      (pret) => {
        relaisPret = pret;
        if (pret) ouvert();
        else afficher();
      },
      pris,
    );
  void appareiller(
    () => prefixe + room,
    ouvert,
    (type) => {
      if (type !== "unavailable-id" || membres.length) return false;
      pris();
      return true;
    },
  );
  minuteur = window.setTimeout(
    () => !membres.length && status("Le service de salons ne répond pas. Vérifie ta connexion, on retente…"),
    12000,
  );
}
/** Guest: keeps knocking until the host answers. */
function rejoindre(code: string) {
  entrer(code, true);
  const debut = heartbeatNow();
  let lien: Ligne | undefined,
    voie: "relais" | "direct" = sansRelais ? "direct" : "relais",
    refuses = 0,
    dernier = debut;
  const plusTard = (ms: number) => {
    clearTimeout(minuteur);
    minuteur = window.setTimeout(frapper, ms);
  };
  /** The two devices know of each other, but no line goes through. */
  const bloque = () => {
    if (closed || linked) return;
    if (++refuses > 2)
      return fail(
        "L’hôte est bien là, mais la connexion ne passe pas. Vérifiez votre accès à Internet, puis réessayez.",
        true,
      );
    status("Connexion à l’hôte, essai " + (refuses + 1) + "…");
    plusTard(300);
  };
  /** Neither way knows that room yet. */
  const introuvable = () => {
    if (closed || linked) return;
    lien = undefined;
    if (!sansRelais) voie = "relais";
    if (heartbeatNow() - dernier > 120000)
      return fail("Salon " + code + " introuvable. Vérifie le code, et que l’hôte a bien le jeu à l’écran.", true);
    status("Salon " + code + " pas encore joignable. L’hôte doit avoir le jeu à l’écran. On retente…");
    plusTard(2000);
  };
  function frapper() {
    if (closed || linked) return;
    const ancien = lien;
    lien = undefined;
    ancien?.close();
    clearTimeout(minuteur);
    let c: Ligne | undefined;
    if (voie === "relais") {
      const appel = appelerRelais(code, cle, () => {
        if (lien !== appel.ligne) return;
        lien = undefined;
        voie = "direct";
        frapper();
      });
      relais = { presser: appel.presser, fermer: () => appel.ligne.close() };
      c = appel.ligne;
    } else {
      if (!peer?.open) return introuvable();
      c = peer.connect(prefixe + code, { reliable: true, serialization: "json", metadata: { cle } }) as Ligne;
      if (!c) return introuvable();
      if (!sansRelais) voie = "relais";
    }
    ecouter(c);
  }
  function ecouter(c: Ligne) {
    lien = c;
    minuteur = window.setTimeout(() => c === lien && !linked && bloque(), 15000);
    c.on("open", () => {
      if (c !== lien) return c.close();
      liens.clear();
      liens.set(0, { c, vu: heartbeatNow() });
      send({ t: "hello", nom: net(pseudo.value) });
    });
    c.on("data", (raw) => {
      const m = raw as any;
      if (closed || c !== lien || !m || typeof m.t !== "string") return;
      const l = liens.get(0);
      if (l) l.vu = heartbeatNow();
      if (m.t === "salon") {
        if (!Array.isArray(m.membres)) return;
        clearTimeout(minuteur);
        refuses = 0;
        const partis = membres.filter((a) => !m.membres.some((b: Membre) => b.place === a.place));
        moi = m.toi;
        membres = m.membres;
        reglages = m.reglages;
        nomNiveau = String(m.niveau ?? "");
        if (enCours && m.enCours) for (const p of partis) partir(p.place);
        // Worked out while the game has not started for us yet, then left alone.
        composer();
        enCours = !!m.enCours;
        afficher();
      } else if (m.t === "partie") {
        enCours = true;
        revanche = false;
        manche = Number(m.n) || 0;
        ui("start").disabled = false;
        play();
      } else if (m.t === "refus") fail(String(m.raison ?? "Salon indisponible.").slice(0, 80), true);
      else if (m.t === "carte") {
        // The host is moving the room to another map: follow him.
        const code = String(m.code),
          carte = carteDe(code);
        if (!carte) return;
        closed = true;
        clearTimeout(minuteur);
        status("Direction " + carte.short + "…");
        allerA(adresse(carte.id, code).href);
      } else if (m.t === "bye") fail("L’hôte a quitté le salon.");
      else if (m.t !== "ping") receive(m, 0);
    });
    const perdu = () => {
      if (closed || c !== lien) return;
      lien = undefined;
      liens.clear();
      if (enCours) return fail("Connexion interrompue avec l’hôte.");
      if (!linked) return bloque();
      // Lost in the lobby: the host may have left the game for a moment.
      linked = impatient = false;
      membres = [];
      ui("salle").replaceChildren();
      ui("start").hidden = ui("resume").hidden = ui("camp").hidden = true;
      dernier = heartbeatNow();
      status("L’hôte ne répond plus, on retente…");
      plusTard(1000);
    };
    c.on("close", perdu);
    c.on("error", perdu);
  }
  void appareiller(
    () => "tw-" + crypto.randomUUID(),
    () => {},
    (type) => {
      if (type !== "peer-unavailable") return false;
      // Unless the relay has found the host in the meantime.
      if (!lien || "peerConnection" in lien) introuvable();
      return true;
    },
  );
  frapper();
}
export function brancher(
  begin: typeof play,
  end: typeof stop,
  handle: typeof receive,
  leave: typeof partir,
  close: typeof clore,
) {
  play = begin;
  stop = end;
  receive = handle;
  partir = leave;
  clore = close;
}
/** The world is loaded: who was waiting for it is now ready. */
export function salonPret() {
  charge = true;
  if (!impatient) return;
  impatient = false;
  localReady();
}
function memoriser() {
  try {
    localStorage.setItem("tofaille.pseudo", net(pseudo.value));
  } catch {}
}
/** This page again, on another map and with nothing left of a former room. */
function adresse(carte: string, code = "") {
  const u = new URL(location.href);
  u.searchParams.set("carte", carte);
  for (const q of ["creer", "essai"]) u.searchParams.delete(q);
  u.hash = code;
  return u;
}
export function initRoom() {
  // For the tests: breaks the direct link, as a change of network does.
  (window as any).salon = { rompre: () => liens.forEach(({ c }) => c.close()) };
  try {
    pseudo.value = net(localStorage.getItem("tofaille.pseudo"));
    const r = JSON.parse(localStorage.getItem("tofaille.salon") || "null");
    if (r)
      reglages = { jeu: r.jeu === "versus" ? "versus" : "coop", equipes: !!r.equipes, temps: r.temps !== false };
  } catch {}
  ui("creer").onclick = () => {
    if (grande) return creer();
    // The maps for one are too small: the room opens by itself on the large one.
    memoriser();
    const u = adresse(level.soeur);
    u.searchParams.set("creer", "1");
    allerA(u.href);
  };
  ui("join").onclick = () => {
    const code = field.value.trim().split("#").pop()!.toUpperCase().replace(/[^A-Z0-9]/g, ""),
      carte = carteDe(code);
    if (!carte) {
      field.setCustomValidity("Un code compte cinq caractères, par exemple F7K2Q");
      field.reportValidity();
      return;
    }
    if (carte !== level) {
      memoriser();
      allerA(adresse(carte.id, code).href);
    } else rejoindre(code);
  };
  field.oninput = () => field.setCustomValidity("");
  // Kept as it is typed: choosing a map starts the page afresh.
  pseudo.oninput = memoriser;
  field.onkeydown = (e) => {
    if (e.key === "Enter") ui("join").click();
  };
  for (const [id, , ecrire] of segments)
    for (const b of ui(id).querySelectorAll("button"))
      b.onclick = () => {
        ecrire(b.dataset.v!);
        try {
          localStorage.setItem("tofaille.salon", JSON.stringify(reglages));
        } catch {}
        rouvrir();
      };
  ui("camp").onclick = () => (guest ? send({ t: "camp" }) : basculer(0));
  ui("copy").onclick = async () => {
    const u = new URL(location.pathname, location.href);
    if (new URLSearchParams(location.search).has("local")) u.searchParams.set("local", "1");
    u.searchParams.set("carte", level.id);
    u.hash = room;
    // The phone's own share sheet: one tap to send it to a friend.
    if (tactile && navigator.share)
      try {
        await navigator.share({ title: "Tofaille Warfare", text: "Rejoins mon salon, code " + room, url: u.href });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    try {
      await navigator.clipboard.writeText(u.href);
      ui("copy").textContent = "Lien copié ✓";
      window.setTimeout(() => (ui("copy").textContent = "Inviter"), 2500);
    } catch {
      window.prompt("Copie ce lien", u.href);
    }
  };
  const quitter = (url: string) => {
    send({ t: "bye" });
    closed = true;
    clearTimeout(minuteur);
    // Let the goodbye leave before the line is cut.
    window.setTimeout(() => {
      raccrocher();
      history.replaceState(null, "", adresse(level.id).href);
      allerA(url);
    }, 60);
  };
  ui("leave").onclick = () => quitter(adresse(level.id).href);
  ui("reessayer").onclick = () => {
    const u = adresse(level.id, guest ? room : "");
    // Never the same address: only the code would change, and the page would stay.
    if (guest) u.searchParams.set("essai", Date.now().toString(36));
    else u.searchParams.set("creer", "1");
    quitter(u.href);
  };
  window.addEventListener("pagehide", () => {
    send({ t: "bye" });
    raccrocher();
  });
  window.setInterval(() => {
    if (closed) return;
    for (const [place, l] of [...liens])
      if (heartbeatNow() - l.vu > (enCours ? 25000 : 45000)) {
        if (!guest) retirer(place);
        else if (enCours) fail("L’hôte ne répond plus.");
        else l.c.close();
      }
    send({ t: "ping" });
  }, 2500);
  window.addEventListener("hashchange", () => {
    if (!online && location.hash.length > 1) {
      field.value = location.hash.slice(1);
      ui("join").click();
    }
  });
  ui("terminer").onclick = () => clore();
  ui("ongletMulti").onclick = () => montrer("multi");
  ui("ongletSolo").onclick = () => {
    if (!grande || libre) return montrer("solo");
    // The large maps are for several: back to the one for a single player.
    allerA(adresse(level.soeur).href);
  };
  montrer(grande && !libre ? "multi" : "solo");
  if (new URLSearchParams(location.search).has("essai"))
    history.replaceState(null, "", adresse(level.id, location.hash.slice(1)).href);
  const voulu = new URLSearchParams(location.search).get("creer");
  if (voulu !== null) {
    // Once only: a reload must not open another room.
    history.replaceState(null, "", adresse(level.id).href);
    creer(voulu);
  } else if (location.hash.length > 1) {
    field.value = location.hash.slice(1);
    if (vue !== "multi") montrer("multi");
    ui("join").click();
  }
}
