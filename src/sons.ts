import reperes from "./reperes.json";
import repliques from "./repliques.json";
import { paroles, type Role, type Situation, type Replique } from "./paroles";
import volumes from "./volumes.json";
import { actif } from "./cave";
import { choisir } from "./tirage";
import type { Vector3 } from "@babylonjs/core";
// Types only: the home page uses this file before the 3D engine is there.
const ecart = (a: Vector3, b: { x: number; y: number; z: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const dossier = import.meta.env.BASE_URL + "assets/sons/";
let ctx: AudioContext | undefined,
  sortie: GainNode,
  /** Everything but the voices: it steps back a little while somebody speaks. */
  fond: GainNode,
  sec: GainNode;
/** Brings a sound to the level of its family (scripts/vivants/volumes.py). */
const niveler = (nom: string) => (volumes as Record<string, number>)[nom] ?? 1;
const tampons = new Map<string, Promise<AudioBuffer | undefined>>();
const joues = new Map<string, number>();
let voix = 0;
const oreille = { p: { x: 0, y: 0, z: 0 }, yaw: 0 };
const mobile = matchMedia("(pointer:coarse)").matches;

/** Browsers only start audio after a gesture: call this from one. */
export function reveiller() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const c = ctx.createDynamicsCompressor();
      c.threshold.value = -14;
      c.ratio.value = 5;
      c.attack.value = 0.003;
      sortie = ctx.createGain();
      sortie.gain.value = 0.9;
      fond = ctx.createGain();
      fond.connect(sortie);
      sec = ctx.createGain();
      sec.connect(fond);
      sortie.connect(c);
      c.connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume();
  } catch {}
}
export function silence(oui: boolean) {
  if (!ctx) return;
  if (oui) void ctx.suspend();
  else void ctx.resume();
}
function tampon(nom: string) {
  let t = tampons.get(nom);
  if (!t) {
    t = fetch(actif(dossier + nom + ".mp3"))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((b) => ctx!.decodeAudioData(b))
      .catch(() => {
        tampons.delete(nom);
        return undefined;
      });
    tampons.set(nom, t);
  }
  return t;
}
export function prechauffer(noms: string[]) {
  if (ctx) noms.forEach(tampon);
}
export function ecouter(p: Vector3, yaw: number) {
  oreille.p.x = p.x;
  oreille.p.y = p.y;
  oreille.p.z = p.z;
  if (enCours?.position && enCours.pan) placer(enCours.pan, enCours.position);
  oreille.yaw = yaw;
  if (!ctx) return;
  const l = ctx.listener,
    fx = Math.sin(yaw),
    fz = -Math.cos(yaw);
  // Web Audio is right-handed: mirror the depth axis.
  if (l.positionX) {
    l.positionX.value = p.x;
    l.positionY.value = p.y;
    l.positionZ.value = -p.z;
    l.forwardX.value = fx;
    l.forwardY.value = 0;
    l.forwardZ.value = fz;
    l.upX.value = l.upZ.value = 0;
    l.upY.value = 1;
  } else {
    l.setPosition(p.x, p.y, -p.z);
    l.setOrientation(fx, 0, fz, 0, 1, 0);
  }
}
type Reglage = {
  p?: Vector3;
  volume?: number;
  rythme?: number;
  delai?: number;
  /** Same sound at most once per this many seconds. */
  repos?: number;
  portee?: number;
  boucle?: boolean;
};
/** Play one of these sounds, placed in the world when `p` is given. */
export function son(noms: string | string[], r: Reglage = {}) {
  if (!ctx || ctx.state !== "running") return;
  const nom = Array.isArray(noms)
    ? noms[Math.floor(Math.random() * noms.length)]
    : noms;
  const loin = r.p ? ecart(r.p, oreille.p) : 0;
  if (loin > (r.portee ?? 75)) return;
  const t = ctx.currentTime,
    cle = nom.replace(/\d+$/, "");
  if (t - (joues.get(cle) ?? -9) < (r.repos ?? 0.03)) return;
  if (voix > (mobile ? 18 : 36) && loin > 12) return;
  joues.set(cle, t);
  void tampon(nom).then((b) => {
    if (!b || !ctx || ctx.currentTime - t > 0.6) return;
    const s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = b;
    s.playbackRate.value = (r.rythme ?? 1) * (0.96 + Math.random() * 0.08);
    g.gain.value = (r.volume ?? 1) * niveler(nom);
    s.connect(g);
    if (r.p) {
      const p = ctx.createPanner();
      p.panningModel = mobile || voix > 16 ? "equalpower" : "HRTF";
      p.distanceModel = "inverse";
      p.refDistance = 4.5;
      p.rolloffFactor = 1.15;
      p.positionX.value = r.p.x;
      p.positionY.value = r.p.y;
      p.positionZ.value = -r.p.z;
      // The air dulls what is far away.
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = Math.max(900, 19000 * Math.exp(-loin / 26));
      g.connect(f);
      f.connect(p);
      p.connect(fond);
    } else g.connect(sec);
    voix++;
    s.onended = () => {
      voix--;
      g.disconnect();
    };
    s.start(t + (r.delai ?? 0) < ctx.currentTime ? 0 : t + (r.delai ?? 0));
  });
}
const nappes = new Map<string, { g: GainNode }>();
/** Looping ambience, faded to the requested level. */
export function nappe(nom: string, volume: number) {
  if (!ctx) return;
  const n = nappes.get(nom);
  if (n) {
    n.g.gain.setTargetAtTime(volume, ctx.currentTime, 0.5);
    return;
  }
  const g = ctx.createGain();
  g.gain.value = 0;
  g.connect(sec);
  nappes.set(nom, { g });
  void tampon(nom).then((b) => {
    if (!b || !ctx) return;
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.loop = true;
    s.loopStart = 0.06;
    s.loopEnd = b.duration - 0.06;
    s.connect(g);
    s.start();
    g.gain.setTargetAtTime(volume, ctx.currentTime, 1.2);
  });
}

// ---- Who says what -------------------------------------------------------
type Cri = { repos: string[]; mal: string[]; fin: string[]; attaque: string[] };
const serie = (nom: string, n: number) =>
  Array.from({ length: n }, (_, i) => nom + (i + 1));
const porc: Cri = {
  repos: serie("porc_grogne", 4),
  attaque: serie("porc_grogne", 4),
  mal: serie("porc_cri", 3),
  fin: ["porc_cri1", "porc_cri2"],
};
export const cris: Record<string, Cri> = {
  porc,
  chamois: {
    repos: serie("chamois_bele", 2),
    attaque: serie("chamois_siffle", 2),
    mal: serie("chamois_bele", 2),
    fin: ["chamois_bele2"],
  },
  cerf: {
    repos: serie("cerf_brame", 3),
    attaque: ["cerf_souffle", "cerf_brame1"],
    mal: ["cerf_souffle"],
    fin: ["cerf_brame3"],
  },
  lynx: {
    repos: serie("lynx_feule", 3),
    attaque: ["lynx_cri1", "lynx_feule1"],
    mal: serie("lynx_feule", 2),
    fin: ["lynx_cri1"],
  },
  tetras: {
    repos: ["tetras_chant", "tetras_cri1"],
    attaque: serie("tetras_cri", 3),
    mal: serie("tetras_cri", 3),
    fin: ["tetras_cri2"],
  },
  sanglier: {
    repos: serie("sanglier_grogne", 3),
    attaque: serie("sanglier_grogne", 3),
    mal: ["sanglier_cri1"],
    fin: ["sanglier_cri1"],
  },
};
type Dialogue = {
  origine: number;
  source: AudioBufferSourceNode;
  gain: GainNode;
  position?: Vector3;
  pan?: PannerNode;
};

const distribution = (qui: string): qui is Role => Object.hasOwn(reperes, qui);
let enCours: Dialogue | undefined;
let demande = 0,
  libre = 0,
  niveau = 0.85;
let bus: GainNode | undefined;

const priorite = { repos: 0, lard: 1, munster: 1, attaque: 2, mal: 3, fin: 4 };
let reservation: { position: Vector3; situation: Situation; debut: number } | undefined;

export function preparerCri(qui: string) {
  if (!niveau || !ctx || !distribution(qui)) return;
  void tampon("voix35_" + qui);
  if (paroles.frequence !== "jamais") void tampon("voix36_" + qui);
}

function placer(pan: PannerNode, p: Vector3) {
  pan.positionX.value = p.x;
  pan.positionY.value = p.y + 1.55;
  pan.positionZ.value = -p.z;
}

export function couperVoix() {
  demande++;
  libre = 0;
  reservation = undefined;
  if (!ctx || !enCours) return;
  const t = ctx.currentTime;
  fond.gain.cancelScheduledValues(t);
  fond.gain.setTargetAtTime(1, t, 0.08);
  enCours.gain.gain.cancelScheduledValues(t);
  enCours.gain.gain.setTargetAtTime(0, t, 0.008);
  enCours.source.stop(t + 0.04);
  enCours = undefined;
}

async function parler(
  role: Role,
  situation: Situation,
  position?: Vector3,
  volume = 1,
  extrait?: Replique,
) {
  const audio = ctx;
  if (!audio || !niveau) return false;
  const debut = audio.currentTime;
  const distance = position ? ecart(position, oreille.p) : 0;
  if (position) {
    if (distance > (situation === "repos" ? 27 : 42)) return false;
    // A hit can break a charge, even while its clip is still loading.
    // Avoid chopping up overlapping shouts in a crowd.
    const avant = reservation;
    if (debut < libre && avant) {
      const meme = avant.position === position;
      const urgent = priorite[situation] > priorite[avant.situation];
      const proche = distance < 14 && debut - avant.debut > 0.23;
      if (!urgent || !(meme || (proche && priorite[avant.situation] < 2))) return false;
      couperVoix();
    }
    reservation = { position, situation, debut };
    libre = debut + 0.55;
  } else couperVoix();
  const id = ++demande;
  let phrase = position ? paroles.proposer(role, situation, debut, distance) : extrait;
  let b = await tampon((phrase ? "voix36_" : "voix35_") + role);
  if (position && phrase && (!b || paroles.frequence === "jamais") && demande === id) {
    phrase = undefined;
    b = await tampon("voix35_" + role);
  }
  if (demande !== id || !niveau) return false;
  if (!b || (position && (audio.state !== "running" || audio.currentTime - debut > 0.55))) {
    reservation = undefined;
    libre = 0;
    return false;
  }
  const [offset, duree, juste = 1] = phrase?.prise ?? choisir(role + situation, reperes[role][situation]);
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  if (!bus) {
    bus = audio.createGain();
    bus.gain.value = niveau;
    bus.connect(sortie);
  }
  source.buffer = b;
  volume *= juste;
  const t = audio.currentTime;
  const fin = t + duree / 1000;
  fond.gain.cancelScheduledValues(t);
  fond.gain.setTargetAtTime(phrase ? 0.65 : 0.8, t, 0.035);
  fond.gain.setTargetAtTime(1, fin, 0.25);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.008);
  gain.gain.setValueAtTime(volume, fin - 0.027);
  gain.gain.linearRampToValueAtTime(0, fin);
  source.connect(gain);
  let pan: PannerNode | undefined;
  if (position) {
    pan = audio.createPanner();
    pan.panningModel = mobile ? "equalpower" : "HRTF";
    pan.refDistance = 8;
    pan.rolloffFactor = 1;
    placer(pan, position);
    gain.connect(pan);
    pan.connect(bus);
  } else gain.connect(bus);
  enCours = { source, gain, position, pan, origine:t-offset/1000 };
  libre = fin + (situation === "repos" ? 1 : 0.26);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
    pan?.disconnect();
    if (enCours?.source === source) enCours = undefined;
  };
  source.start(t, offset / 1000, duree / 1000);
  if (position && phrase) paroles.jouee(phrase, fin);
  return true;
}

export function crier(
  qui: string,
  quoi: Situation,
  p: Vector3,
  volume = 1,
  rythme = 1,
) {
  if (!ctx || ctx.state !== "running") return;
  if (distribution(qui)) {
    void parler(qui, quoi, p, volume * 1.15);
  } else if (cris[qui] && quoi !== "lard" && quoi !== "munster") {
    son(cris[qui][quoi], {
      p,
      volume: volume * 1.15,
      rythme,
      repos: 0.5,
      portee: 60,
    });
  }
}

export function reglerVoix() {
  const curseur = document.querySelector<HTMLInputElement>("#volumeVoix")!;
  const choix = document.querySelector<HTMLSelectElement>("#personnage")!;
  const bouton = document.querySelector<HTMLButtonElement>("#ecouterVoix")!;
  const ecouterPhrase = document.querySelector<HTMLButtonElement>("#ecouterPhrase")!;
  const frequence = document.querySelector<HTMLSelectElement>("#frequenceVoix")!;
  const cleFrequence = "tofaille.frequenceVoix";
  const appliquer = (valeur: string | null) => {
    paroles.frequence = valeur === "souvent" || valeur === "jamais" ? valeur : "parfois";
    frequence.value = paroles.frequence;
  };
  frequence.onchange = () => {
    appliquer(frequence.value);
    try { localStorage.setItem(cleFrequence, frequence.value); } catch {}
  };
  const sortieNiveau =
    document.querySelector<HTMLOutputElement>("#niveauVoix")!;
  const erreur = document.getElementById("erreurVoix")!;
  const cle = "tofaille.volumeVoix";
  try {
    curseur.value = localStorage.getItem(cle) ?? "85";
    appliquer(localStorage.getItem(cleFrequence));
  } catch {}
  const ajuster = () => {
    niveau = curseur.valueAsNumber / 100;
    sortieNiveau.value = curseur.value + " %";
    bouton.disabled = ecouterPhrase.disabled = !niveau;
    if (bus && ctx) bus.gain.setTargetAtTime(niveau, ctx.currentTime, 0.02);
    if (!niveau) couperVoix();
  };
  ajuster();
  curseur.oninput = () => {
    ajuster();
    try {
      localStorage.setItem(cle, curseur.value);
    } catch {}
  };
  const scenes: Situation[] = [
    "attaque",
    "repos",
    "mal",
    "lard",
    "munster",
    "fin",
  ];
  let tour = 0, index = 0, apercu = 0;
  choix.onchange = () => {
    couperVoix();
    apercu++;
    tour = index = 0;
    bouton.disabled = ecouterPhrase.disabled = !niveau;
    erreur.textContent = "";
  };
  const ecouterExtrait = async (parle: boolean) => {
    const role = choix.value;
    if (!distribution(role)) return;
    reveiller();
    const id = ++apercu;
    erreur.textContent = "";
    bouton.disabled = ecouterPhrase.disabled = true;
    const phrases = repliques[role];
    const extrait = parle ? phrases[index++ % phrases.length] : undefined;
    const scene = extrait ? extrait.scene as Situation : scenes[tour++ % scenes.length];
    const ok = await parler(role, scene, undefined, 1, extrait);
    if (id !== apercu) return;
    bouton.disabled = ecouterPhrase.disabled = !niveau;
    const noms = { attaque: "Attaque", repos: "Provocation", mal: "Impact", lard: "Lard", munster: "Munster", fin: "Défaite" };
    if (ok) erreur.textContent = extrait ? noms[scene] + " · « " + extrait.texte + " »" : noms[scene];
    else if (niveau && !document.getElementById("overlay")!.hidden)
      erreur.textContent = "Extrait indisponible. Réessaie dans un instant.";
  };
  bouton.onclick = () => ecouterExtrait(false);
  ecouterPhrase.onclick = () => ecouterExtrait(true);
}

/** Envelope of the actual sample being played by this character. No audio readback. */
export function articulation(position: Vector3) {
  if(!ctx || !enCours || enCours.position!==position || !enCours.source.buffer)return 0;
  const b=enCours.source.buffer, signal=b.getChannelData(0);
  const i=Math.round((ctx.currentTime-enCours.origine)*b.sampleRate);
  let niveau=0;
  for(let k=-24;k<24;k++){
    const a=signal[i+k*32]??0;
    niveau+=a*a;
  }
  return Math.min(1,Math.sqrt(niveau/48)*6);
}
