import { Vector3 } from "@babylonjs/core";
const dossier = import.meta.env.BASE_URL + "assets/sons/";
let ctx: AudioContext | undefined, sortie: GainNode, sec: GainNode;
const tampons = new Map<string, Promise<AudioBuffer | undefined>>();
const joues = new Map<string, number>();
let voix = 0;
const oreille = { p: new Vector3(), yaw: 0 };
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
      sec = ctx.createGain();
      sec.connect(sortie);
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
    t = fetch(dossier + nom + ".mp3")
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((b) => ctx!.decodeAudioData(b))
      .catch(() => undefined);
    tampons.set(nom, t);
  }
  return t;
}
export function prechauffer(noms: string[]) {
  if (ctx) noms.forEach(tampon);
}
export function ecouter(p: Vector3, yaw: number) {
  oreille.p.copyFrom(p);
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
  const loin = r.p ? Vector3.Distance(r.p, oreille.p) : 0;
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
    g.gain.value = r.volume ?? 1;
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
      p.connect(sortie);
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
const parleur = (nom: string): Cri => ({
  repos: serie(nom + "_dit", 3),
  attaque: serie(nom + "_dit", 3),
  mal: serie(nom + "_mal", 2),
  fin: [nom + "_fin1"],
});
const porc: Cri = {
  repos: serie("porc_grogne", 4),
  attaque: serie("porc_grogne", 4),
  mal: serie("porc_cri", 3),
  fin: ["porc_cri1", "porc_cri2"],
};
export const cris: Record<string, Cri> = {
  marcaire: parleur("marcaire"),
  lanceur: parleur("lanceur"),
  bucheron: parleur("bucheron"),
  traileur: parleur("traileur"),
  vtt: parleur("vtt"),
  patron: {
    repos: serie("patron_dit", 2),
    attaque: serie("patron_dit", 2),
    mal: ["patron_mal1"],
    fin: ["patron_fin1"],
  },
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
const bavards = /marcaire|lanceur|bucheron|traileur|vtt|patron/;
let parole = 0;
/** Voices take turns; animals only avoid talking over themselves. */
export function crier(
  qui: string,
  quoi: keyof Cri,
  p: Vector3,
  volume = 1,
  rythme = 1,
) {
  if (!ctx) return;
  const c = cris[qui];
  if (!c) return;
  if (bavards.test(qui)) {
    const t = ctx.currentTime;
    const attente = quoi === "fin" ? 0.5 : quoi === "mal" ? 1 : 2.6;
    if (t - parole < attente) return;
    parole = t;
  }
  son(c[quoi], { p, volume: volume * 1.15, rythme, repos: 0.5, portee: 60 });
}
