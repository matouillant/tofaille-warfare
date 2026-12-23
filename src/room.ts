import { allerA } from "./ecran";
import type { DataConnection, Peer } from "peerjs";
import { grande, level, libre, maps } from "./maps";

/** Two to four players. The host is the hub: everyone talks to it alone. */
export type Format = {
  sorte: "coop" | "duel" | "equipes" | "libre";
  places: number;
  /** Seconds of a timed game, 0 for a race to `objectif`. */
  duree: number;
  objectif: number;
  titre: string;
};
const coop = (places: number): Format => ({
  sorte: "coop",
  places,
  duree: 0,
  objectif: 0,
  titre: "Coop · Survie à " + ["deux", "trois", "quatre"][places - 2],
});
const versusDe = (
  sorte: Format["sorte"],
  places: number,
  nom: string,
  duree: number,
  objectif: number,
): Format => ({
  sorte,
  places,
  duree,
  objectif,
  titre:
    nom + " · " + (duree ? duree / 60 + " minutes" : objectif + " éliminations"),
});
/** First letter of the room code. */
export const formats: Record<string, Format> = {
  C: coop(2),
  K: coop(3),
  Q: coop(4),
  T: versusDe("duel", 2, "Duel", 180, 0),
  D: versusDe("duel", 2, "Duel", 0, 10),
  G: versusDe("equipes", 4, "2 vs 2", 300, 0),
  E: versusDe("equipes", 4, "2 vs 2", 0, 20),
  M: versusDe("libre", 4, "Chacun pour soi", 300, 0),
  L: versusDe("libre", 4, "Chacun pour soi", 0, 10),
};
export type Membre = { place: number; camp: number; nom: string; pret: boolean };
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
export let guest = false,
  online = false,
  versus = false,
  linked = false,
  /** Our own seat; 0 is the host. */
  moi = 0,
  format: Format = formats.C,
  membres: Membre[] = [];
type Lien = { c: DataConnection; vu: number };
const liens = new Map<number, Lien>();
let peer: Peer | undefined,
  room = "",
  invite = "",
  closed = false,
  enCours = false;
let timeout = 0;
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
  partir = (_place: number) => {};
let charge = false,
  /** "Ready" was pressed while the world was still loading. */
  impatient = false;
const PATIENCE = "PRÊT DÈS QUE LE MONDE EST CHARGÉ";

const net = (s: unknown) =>
  String(s ?? "")
    .replace(/[^\p{L}\p{N} ._'’-]/gu, "")
    .trim()
    .slice(0, 12);
const attente = () =>
  format.places > 2 ? "EN ATTENTE DES AUTRES JOUEURS" : "EN ATTENTE DE L’AUTRE JOUEUR";
export function localReady() {
  if (!linked || closed) return;
  if (!charge) {
    impatient = true;
    afficher();
    return;
  }
  ui("start").disabled = true;
  ui("start").textContent = attente();
  if (guest) send({ t: "ready" });
  else {
    membres[0].pret = true;
    diffuser();
    launch();
  }
}
/** Every camp must have somebody, and full teams must be two against two. */
function equilibre() {
  if (format.sorte !== "equipes") return membres.length > 1;
  const bleus = membres.filter((m) => !m.camp).length,
    rouges = membres.length - bleus;
  return !!bleus && !!rouges && Math.abs(bleus - rouges) < 2;
}
function launch(force = false) {
  if (guest || !membres.every((m) => m.pret) || !equilibre()) return;
  if (!enCours && !force && membres.length < format.places) return;
  for (const m of membres) m.pret = false;
  enCours = true;
  diffuser();
  send({ t: "partie" });
  ui("start").disabled = false;
  play();
}
/** Pause, or end of the game when `fini`: everyone has to be ready again. */
export function suspend(fini = false) {
  ui("start").disabled = false;
  if (fini) enCours = false;
  if (guest) return;
  for (const m of membres) m.pret = false;
  diffuser();
}
function fail(msg: string) {
  if (closed) return;
  closed = true;
  clearTimeout(timeout);
  stop();
  linked = false;
  peer?.destroy();
  ui("overlay").hidden = false;
  ui("start").hidden = true;
  ui("restart").hidden = true;
  ui("room").hidden = false;
  ui("sharing").hidden = ui("camp").hidden = ui("force").hidden = true;
  ui("salle").replaceChildren();
  ui("loadstatus").textContent = "SALON FERMÉ";
  status(msg);
}
/** Host: tell everyone who is there, then refresh our own list. */
function diffuser() {
  if (guest) return;
  for (const place of liens.keys())
    sendTo(place, { t: "salon", toi: place, membres, enCours });
  afficher();
}
function afficher() {
  if (closed) return;
  const seul = membres.length < 2;
  const complet = membres.length === format.places;
  ui("sharing").hidden = guest || complet || enCours;
  if (!seul) {
    linked = true;
    ui("start").hidden = false;
    const pret = !!membres.find((m) => m.place === moi)?.pret,
      b = ui("start");
    b.disabled = pret || impatient;
    if (impatient) b.textContent = PATIENCE;
    else if (pret) b.textContent = attente();
    else if (b.textContent === attente() || (!enCours && b.textContent !== "REVANCHE"))
      b.textContent = enCours ? "REPRENDRE" : "JE SUIS PRÊT";
  } else if (!guest) {
    linked = false;
    ui("start").hidden = true;
    ui("start").disabled = false;
  }
  ui("camp").hidden = format.sorte !== "equipes" || enCours || seul;
  ui("force").hidden =
    guest || complet || enCours || seul || !equilibre() || !membres.every((m) => m.pret);
  ui("force").textContent = "Commencer à " + membres.length;
  ui("salle").replaceChildren(
    ...membres.map((m) => {
      const li = document.createElement("li"),
        nom = document.createElement("b"),
        etat = document.createElement("span");
      li.style.setProperty("--camp", camps[m.camp].couleur);
      nom.textContent = m.nom + (m.place === moi ? " (toi)" : "");
      etat.textContent =
        (format.sorte === "equipes" ? camps[m.camp].equipe + " · " : "") +
        (m.pret ? "Prêt" : enCours ? "En jeu" : "Pas prêt");
      li.append(nom, etat);
      return li;
    }),
  );
  status(
    membres.length +
      "/" +
      format.places +
      (seul
        ? " · Envoie ce code ou le lien."
        : !enCours && !equilibre()
          ? " · Les équipes doivent être équilibrées."
          : !complet && !enCours
            ? " · Il manque " + (format.places - membres.length) + " joueur" + (format.places - membres.length > 1 ? "s" : "")
            : ""),
  );
}
function retirer(place: number) {
  const l = liens.get(place);
  if (!l || closed) return;
  liens.delete(place);
  l.c.close();
  membres = membres.filter((m) => m.place !== place);
  const reste = new Set(membres.map((m) => m.camp)).size;
  if (membres.length < 2) impatient = false;
  if (membres.length < 2 && (enCours || format.places === 2)) {
    fail("L’autre joueur a quitté le salon.");
    return;
  }
  if (enCours && versus && reste < 2) {
    fail("Il ne reste plus d’adversaire dans le salon.");
    return;
  }
  if (enCours) partir(place);
  diffuser();
  launch();
}
function basculer(place: number) {
  const m = membres.find((q) => q.place === place);
  if (!m || enCours || format.sorte !== "equipes") return;
  m.camp = 1 - m.camp;
  // The line-up has changed: everybody confirms again.
  for (const q of membres) q.pret = false;
  impatient = false;
  ui("start").disabled = false;
  diffuser();
}
/** Host: seat a newcomer. */
function accueillir(c: DataConnection) {
  const refus = (raison: string) => {
    c.send({ t: "refus", raison });
    window.setTimeout(() => c.close(), 400);
  };
  c.on("open", () => {
    const libre = Array.from({ length: format.places }, (_, i) => i).find(
      (i) => !membres.some((m) => m.place === i),
    );
    if (closed) return c.close();
    if (enCours) return refus("La partie a déjà commencé.");
    if (libre === undefined) return refus("Le salon est complet.");
    const place = libre;
    liens.set(place, { c, vu: heartbeatNow() });
    const bleus = membres.filter((m) => !m.camp).length;
    membres = [
      ...membres,
      {
        place,
        camp:
          format.sorte === "coop"
            ? 0
            : format.sorte === "equipes"
              ? Number(bleus > membres.length - bleus)
              : place,
        nom: "Joueur " + (place + 1),
        pret: false,
      },
    ].sort((a, b) => a.place - b.place);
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
    // Somebody may already have pressed "ready" alone in a larger room.
    diffuser();
  });
}
/** Guest: the only link is the one with the host. */
function rejoindre(c: DataConnection) {
  c.on("open", () => {
    liens.set(0, { c, vu: heartbeatNow() });
    send({ t: "hello", nom: net(pseudo.value) });
  });
  c.on("data", (raw) => {
    const m = raw as any;
    if (closed || !m || typeof m.t !== "string") return;
    const l = liens.get(0);
    if (l) l.vu = heartbeatNow();
    if (m.t === "salon") {
      clearTimeout(timeout);
      if (!Array.isArray(m.membres)) return;
      const partis = membres.filter(
        (a) => !m.membres.some((b: Membre) => b.place === a.place),
      );
      moi = m.toi;
      membres = m.membres;
      if (enCours && m.enCours) for (const p of partis) partir(p.place);
      enCours = !!m.enCours;
      afficher();
    } else if (m.t === "partie") {
      enCours = true;
      ui("start").disabled = false;
      play();
    } else if (m.t === "refus") fail(String(m.raison ?? "Salon indisponible.").slice(0, 80));
    else if (m.t === "bye") fail("L’hôte a quitté le salon.");
    else if (m.t !== "ping") receive(m, 0);
  });
  c.on("close", () => fail("Connexion interrompue. Crée un nouveau salon."));
  c.on("error", () => fail("Connexion directe impossible. Essaie un autre réseau."));
}
const regles = () =>
  format.sorte === "coop"
    ? "K.-O. ? Retour en 10 s tant qu’un allié tient bon."
    : "Retour 3 s après chaque K.-O." +
      (format.sorte === "equipes" ? " Pas de tir entre alliés." : "");
async function connect(code: string, joining: boolean) {
  online = true;
  guest = joining;
  room = code;
  format = formats[code[0]];
  versus = format.sorte !== "coop";
  try {
    localStorage.setItem("tofaille.pseudo", net(pseudo.value));
  } catch {}
  ui("modes").hidden =
    ui("plusieurs").hidden =
    ui("start").hidden =
    ui("maps").hidden =
    ui("niveaux").hidden =
    ui("manual").hidden =
      true;
  ui("room").hidden = false;
  ui("description").textContent = regles();
  ui("overlay").classList.add("partie");
  ui("loadstatus").textContent = format.titre;
  status("Connexion au salon…");
  timeout = window.setTimeout(
    () => fail("Connexion expirée. Vérifie le salon et ton réseau."),
    30000,
  );
  try {
    const { Peer } = await import("peerjs");
    const local =
      location.hostname === "127.0.0.1" &&
      new URLSearchParams(location.search).has("local");
    // The prefix changes with the protocol: older versions cannot join by mistake.
    const id = "tofaille15-" + room;
    peer = new Peer(
      joining ? "tw-" + crypto.randomUUID() : id,
      local
        ? {
            host: "127.0.0.1",
            port: 9000,
            path: "/",
            secure: false,
            config: {
              iceServers: [
                {
                  urls: "turn:127.0.0.1:3478",
                  username: "local",
                  credential: "local",
                },
              ],
            },
          }
        : {},
    );
    peer.on("error", (e) => {
      if (!linked)
        fail(
          e.type === "peer-unavailable"
            ? "Salon introuvable. Vérifie le code."
            : "Connexion impossible. Vérifie le réseau ou recrée le salon.",
        );
    });
    peer.on("connection", (c) => {
      if (guest) c.on("open", () => c.close());
      else accueillir(c);
    });
    // The matchmaking server may drop us: a room still short of players needs it.
    peer.on("disconnected", () => {
      if (!closed && !guest && !peer!.destroyed) peer!.reconnect();
    });
    let ouvert = false;
    peer.on("open", () => {
      if (ouvert) return;
      ouvert = true;
      if (joining) {
        rejoindre(peer!.connect(id, { reliable: true, serialization: "json" }));
        return;
      }
      clearTimeout(timeout);
      const url = new URL(location.href);
      url.searchParams.set("carte", level.id);
      url.hash = room;
      invite = url.href;
      ui("token").textContent = room;
      moi = 0;
      membres = [
        { place: 0, camp: 0, nom: net(pseudo.value) || "Joueur 1", pret: false },
      ];
      afficher();
    });
  } catch {
    fail("WebRTC indisponible sur ce navigateur.");
  }
}
const motif = new RegExp("^[" + Object.keys(formats).join("") + "][012]-[A-Z2-9]{8}$");
export function brancher(
  begin: typeof play,
  end: typeof stop,
  handle: typeof receive,
  leave: typeof partir,
) {
  play = begin;
  stop = end;
  receive = handle;
  partir = leave;
}
/** The world is loaded: who was waiting for it is now ready. */
export function salonPret() {
  charge = true;
  if (!impatient) return;
  impatient = false;
  localReady();
}
let volet = (_plusieurs: boolean) => {};
/** Called when the menu goes from one player to several, and back. */
export function surVolet(f: typeof volet) {
  volet = f;
}
export function initRoom() {
  try {
    pseudo.value = net(localStorage.getItem("tofaille.pseudo"));
  } catch {}
  const create = (mode: string) => {
    if (!grande) {
      // The maps for one are too small: the room opens by itself on the large one.
      const u = new URL(location.href);
      u.hash = "";
      u.searchParams.set("carte", level.soeur);
      u.searchParams.set("creer", mode);
      memoriser();
      allerA(u.href);
      return;
    }
    const code = Array.from(
      crypto.getRandomValues(new Uint8Array(8)),
      (v) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[v % 32],
    ).join("");
    connect(mode + maps.indexOf(level) + "-" + code, false);
  };
  // Two folding panels, one open at a time.
  const volets = [
    ["coop", "tailles"],
    ["duel", "formats"],
  ];
  for (const [bouton, volet] of volets)
    ui(bouton).onclick = () => {
      const ouvrir = ui(volet).hidden;
      for (const [b, v] of volets) {
        ui(v).hidden = !(ouvrir && v === volet);
        ui(b).setAttribute("aria-expanded", String(!ui(v).hidden));
      }
    };
  const memoriser = () => {
    try {
      localStorage.setItem("tofaille.pseudo", net(pseudo.value));
    } catch {}
  };
  for (const b of ui("modes").querySelectorAll<HTMLButtonElement>("[data-mode]"))
    b.onclick = () => create(b.dataset.mode!);
  ui("join").onclick = () => {
    const code = field.value.trim().split("#").pop()!.toUpperCase();
    if (!motif.test(code)) {
      field.setCustomValidity("Code attendu : C0-ABCDEFGH");
      field.reportValidity();
      return;
    }
    if (maps[Number(code[1])] !== level) {
      const u = new URL(location.href);
      u.searchParams.set("carte", maps[Number(code[1])].id);
      u.hash = code;
      memoriser();
      allerA(u.href);
      return;
    }
    connect(code, true);
  };
  field.oninput = () => field.setCustomValidity("");
  ui("camp").onclick = () => (guest ? send({ t: "camp" }) : basculer(0));
  ui("force").onclick = () => launch(true);
  ui("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(invite);
      ui("copy").textContent = "Lien copié ✓";
    } catch {
      window.prompt("Copie ce lien", invite);
    }
  };
  ui("leave").onclick = () => {
    send({ t: "bye" });
    closed = true;
    // Let the goodbye leave before the line is cut.
    window.setTimeout(() => {
      peer?.destroy();
      history.replaceState(null, "", location.href.split("#")[0]);
      allerA(location.href);
    }, 60);
  };
  window.addEventListener("pagehide", () => {
    send({ t: "bye" });
    peer?.destroy();
  });
  window.setInterval(() => {
    if (closed) return;
    for (const [place, l] of [...liens])
      if (heartbeatNow() - l.vu > 20000) {
        if (guest) fail("L’hôte ne répond plus.");
        else retirer(place);
      }
    send({ t: "ping" });
  }, 2500);
  window.addEventListener("hashchange", () => {
    if (!online && location.hash.length > 1) {
      field.value = location.hash.slice(1);
      ui("join").click();
    }
  });
  const plusieurs = (ouvrir: boolean) => {
    ui("modes").hidden = !ouvrir;
    ui("start").hidden = ui("plusieurs").hidden = ouvrir;
    volet(ouvrir);
  };
  ui("plusieurs").onclick = () => plusieurs(true);
  ui("retour").onclick = () => {
    if (!grande || libre) {
      plusieurs(false);
      return;
    }
    // Back to the maps for one.
    const u = new URL(location.href);
    u.hash = "";
    u.searchParams.set("carte", level.soeur);
    allerA(u.href);
  };
  ui("plusieurs").hidden = false;
  if (grande && !libre) plusieurs(true);
  const demande = new URLSearchParams(location.search).get("creer");
  if (demande) {
    // Once only: neither the invitation nor a reload may open another room.
    const u = new URL(location.href);
    u.searchParams.delete("creer");
    history.replaceState(null, "", u.href);
    if (formats[demande] && location.hash.length < 2) create(demande);
  }
  if (location.hash.length > 1) {
    field.value = location.hash.slice(1);
    ui("join").click();
  }
}
