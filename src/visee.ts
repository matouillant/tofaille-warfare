/**
 * Aim assist for thumbs. Never a lock: the look slows down on a rival, drifts towards it
 * while firing, and a direct shot that just misses is bent by a few degrees at most. No Babylon here: the geometry is tested on its own.
 */
export type Cible = {
  x: number; // feet
  y: number;
  z: number;
  vx: number; // speed on the ground, metres per second
  vz: number;
  haut: number; // height of the body
  large: number; // half its width
};
type Oeil = { x: number; y: number; z: number };
export type Ecart = {
  /** What to add to the look to be on the body. Zero when already on it. */
  cap: number;
  hauteur: number; // positive: downwards, like the pitch of the camera
  angle: number;
  /** Metres to the target. */
  loin: number;
};
export const PORTEE = 42;
export type Force = {
  cone: number; // how close to a rival the look has to be
  pli: number; // largest correction of a shot
  suivi: number; // share of the gap closed in a second, and its speed limit
  vite: number;
  frein: number; // speed of the look left when on a rival
};
/** Six degrees of attention, two and a half of correction. */
export const legere: Force = { cone: 0.105, pli: 0.044, suivi: 2.2, vite: 0.3, frein: 0.58 };
/** Eleven degrees, and four and a half. */
export const forte: Force = { cone: 0.19, pli: 0.079, suivi: 4.5, vite: 0.8, frein: 0.42 };
const tour = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** From the look to the nearest point of the body, where it will be when the shot lands. */
export function ecart(o: Oeil, cap: number, hauteur: number, c: Cible, vitesse: number): Ecart | undefined {
  const d0 = Math.hypot(c.x - o.x, c.z - o.z);
  if (d0 > PORTEE || d0 < 1.2) return;
  const t = d0 / vitesse,
    x = c.x + c.vx * t - o.x,
    z = c.z + c.vz * t - o.z,
    d = Math.hypot(x, z) || 1;
  // Sideways: nothing to correct as long as the shot goes through the body.
  let cote = tour(Math.atan2(x, z) - cap);
  if (Math.abs(cote) > 0.6) return;
  const demi = Math.atan((c.large * 0.6) / d);
  cote = Math.sign(cote) * Math.max(0, Math.abs(cote) - demi);
  // In height: from the hips to the head. Who aims at the head keeps the head.
  const vise = o.y - Math.tan(hauteur) * d,
    y = Math.max(c.y + c.haut * 0.35, Math.min(c.y + c.haut * 0.93, vise)),
    bas = Math.atan((o.y - y) / d) - hauteur;
  return { cap: cote, hauteur: bas, angle: Math.hypot(cote * Math.cos(hauteur), bas), loin: d0 };
}
/** The body closest to the look, if it is close enough and in sight. */
export function choisir(
  o: Oeil,
  cap: number,
  hauteur: number,
  cibles: Cible[],
  vitesse: number,
  visible: (c: Cible) => boolean,
  loupe = 1,
  f = legere,
): Ecart | undefined {
  return cibles
    .map((c) => ({ c, e: ecart(o, cap, hauteur, c, vitesse) }))
    .filter((q): q is { c: Cible; e: Ecart } => !!q.e && q.e.angle < f.cone / loupe)
    .sort((a, b) => a.e.angle - b.e.angle)
    .find((q) => visible(q.c))?.e;
}
/** Slower on a rival, so that the thumb does not overshoot. */
export const frein = (e: Ecart | undefined, loupe = 1, f = legere) =>
  e ? f.frein + (1 - f.frein) * Math.min(1, (e.angle * loupe) / f.cone) : 1;
/** Drift of the look during `dt`: a fraction of the gap, never faster than a slow pan. */
export function derive(e: Ecart, dt: number, f = legere) {
  const k = Math.min(1, dt * f.suivi),
    max = f.vite * dt,
    borne = (a: number) => Math.max(-max, Math.min(max, a * k));
  return { cap: borne(e.cap), hauteur: borne(e.hauteur) * 0.6 };
}
/** Correction of a direct shot: only up to the limit, so that a bad shot stays a miss. */
export function plier(e: Ecart, loupe = 1, f = legere) {
  const k = e.angle ? Math.min(1, f.pli / loupe / e.angle) : 0;
  return { cap: e.cap * k, hauteur: e.hauteur * k };
}
