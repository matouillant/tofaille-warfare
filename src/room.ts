import type { DataConnection, Peer } from "peerjs";
import { maps, level } from "./maps";
const ui = (id: string) => document.getElementById(id) as HTMLButtonElement;
const field = document.getElementById("roomCode") as HTMLInputElement;
const status = (text: string) => (ui("roomStatus").textContent = text);
const modeName = () =>
  duel
    ? timed
      ? "Duel · 3 minutes"
      : "Duel · 10 éliminations"
    : "Coop · Survie à deux";
export let guest = false,
  online = false,
  duel = false,
  timed = false,
  linked = false;
let peer: Peer | undefined,
  link: DataConnection | undefined,
  room = "",
  invite = "",
  ready = false,
  other = false,
  closed = false,
  last = 0;
let timeout = 0;
const heartbeatNow = performance.now.bind(performance);
export function send(msg: object) {
  if (link?.open) link.send(msg);
}
export function localReady() {
  if (!linked || closed) return;
  ready = true;
  send({ t: "ready" });
  ui("start").disabled = true;
  ui("start").textContent = "EN ATTENTE DE L’AUTRE JOUEUR";
  launch();
}
let play: () => void, stop: () => void, receive: (m: any) => void;
function launch() {
  if (ready && other) {
    ready = other = false;
    ui("start").disabled = false;
    play();
  }
}
export function suspend() {
  ready = other = false;
  ui("start").disabled = false;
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
  ui("sharing").hidden = true;
  ui("loadstatus").textContent = "SALON FERMÉ";
  status(msg);
}
function attach(c: DataConnection) {
  if (link || closed) {
    c.close();
    return;
  }
  if (!guest)
    timeout = window.setTimeout(
      () => fail("Connexion interrompue. Recrée le salon."),
      32000,
    );
  link = c;
  c.on("open", () => {
    clearTimeout(timeout);
    linked = true;
    last = heartbeatNow();
    ui("sharing").hidden = true;
    ui("start").hidden = false;
    ui("start").disabled = false;
    ui("start").textContent = "JE SUIS PRÊT";
    status(modeName() + " · 2/2 · " + (guest ? "Joueur 2" : "Joueur 1"));
    send({ t: "hello" });
  });
  c.on("data", (raw) => {
    const m = raw as any;
    if (!linked || !m || typeof m.t !== "string") return;
    last = heartbeatNow();
    if (m.t === "ready") {
      other = true;
      status(modeName() + " · Partenaire prêt");
      launch();
    } else if (m.t === "bye") fail("L’autre joueur a quitté le salon.");
    else if (m.t !== "ping") receive(m);
  });
  c.on("close", () => fail("Connexion interrompue. Crée un nouveau salon."));
  c.on("error", () =>
    fail("Connexion directe impossible. Essaie un autre réseau."),
  );
}
async function connect(code: string, joining: boolean) {
  online = true;
  guest = joining;
  room = code;
  timed = code[0] === "T";
  duel = timed || code[0] === "D";
  ui("modes").hidden =
    ui("start").hidden =
    ui("maps").hidden =
    ui("manual").hidden =
      true;
  ui("room").hidden = false;
  ui("description").textContent = duel
    ? (timed
        ? "Meilleur score après 3 minutes. Égalité possible."
        : "Le premier à 10 éliminations gagne.") +
      " Retour après 3 s avec 100 PV et ton équipement."
    : "Survivez ensemble. Retour en 10 s si ton allié tient bon. Deux K.-O. simultanés et c’est fini.";
  ui("loadstatus").textContent = modeName() + " · " + level.name;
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
    const id = "tofaille8-" + room;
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
      if (guest || link) {
        c.on("open", () => c.close());
        return;
      }
      attach(c);
    });
    peer.on("open", () => {
      if (joining) {
        attach(peer!.connect(id, { reliable: true, serialization: "json" }));
        return;
      }
      clearTimeout(timeout);
      const url = new URL(location.href);
      url.searchParams.set("carte", level.id);
      url.hash = room;
      invite = url.href;
      ui("sharing").hidden = false;
      ui("token").textContent = room;
      status("1/2 · Envoie ce code ou le lien à ton partenaire.");
    });
  } catch {
    fail("WebRTC indisponible sur ce navigateur.");
  }
}
export function initRoom(
  begin: () => void,
  end: () => void,
  handle: (m: any) => void,
) {
  play = begin;
  stop = end;
  receive = handle;
  const create = (mode: string) => {
    const code = Array.from(
      crypto.getRandomValues(new Uint8Array(8)),
      (v) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[v % 32],
    ).join("");
    connect(mode + maps.indexOf(level) + "-" + code, false);
  };
  ui("coop").onclick = () => create("C");
  ui("duel").onclick = () => {
    const el = ui("formats");
    el.hidden = !el.hidden;
    ui("duel").setAttribute("aria-expanded", String(!el.hidden));
  };
  ui("timed").onclick = () => create("T");
  ui("race").onclick = () => create("D");
  ui("join").onclick = () => {
    const code = field.value.trim().split("#").pop()!.toUpperCase();
    if (!/^[CDT][012]-[A-Z2-9]{8}$/.test(code)) {
      field.setCustomValidity("Code attendu : C0-ABCDEFGH");
      field.reportValidity();
      return;
    }
    if (maps[Number(code[1])] !== level) {
      const u = new URL(location.href);
      u.searchParams.set("carte", maps[Number(code[1])].id);
      u.hash = code;
      location.assign(u.href);
      return;
    }
    connect(code, true);
  };
  field.oninput = () => field.setCustomValidity("");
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
    history.replaceState(null, "", location.href.split("#")[0]);
    location.reload();
  };
  window.addEventListener("pagehide", () => {
    send({ t: "bye" });
    peer?.destroy();
  });
  window.setInterval(() => {
    if (linked) {
      if (heartbeatNow() - last > 20000)
        fail("L’autre joueur ne répond plus.");
      else send({ t: "ping" });
    }
  }, 2500);
  window.addEventListener("hashchange", () => {
    if (!online && location.hash.length > 1) {
      field.value = location.hash.slice(1);
      ui("join").click();
    }
  });
  ui("modes").hidden = false;
  if (location.hash.length > 1) {
    field.value = location.hash.slice(1);
    ui("join").click();
  }
}
