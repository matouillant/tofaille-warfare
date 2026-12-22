/**
 * A light aim assist for thumbs. Never a lock: the look slows down on a rival, drifts
 * a little towards it while firing, and a direct shot that just misses is bent by two
 * and a half degrees at most. No Babylon here: the geometry is tested on its own.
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
};
export const PORTEE = 42;
const CONE = 0.105; // six degrees
const PLI = 0.044; // two and a half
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
  return { cap: cote, hauteur: bas, angle: Math.hypot(cote * Math.cos(hauteur), bas) };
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
): Ecart | undefined {
  return cibles
    .map((c) => ({ c, e: ecart(o, cap, hauteur, c, vitesse) }))
    .filter((q): q is { c: Cible; e: Ecart } => !!q.e && q.e.angle < CONE / loupe)
    .sort((a, b) => a.e.angle - b.e.angle)
    .find((q) => visible(q.c))?.e;
}
/** Slower on a rival, so that the thumb does not overshoot. */
export const frein = (e: Ecart | undefined, loupe = 1) =>
  e ? 0.58 + 0.42 * Math.min(1, (e.angle * loupe) / CONE) : 1;
/** Drift of the look during `dt`: a fraction of the gap, never faster than a slow pan. */
export function derive(e: Ecart, dt: number) {
  const k = Math.min(1, dt * 2.2),
    max = 0.3 * dt,
    borne = (a: number) => Math.max(-max, Math.min(max, a * k));
  return { cap: borne(e.cap), hauteur: borne(e.hauteur) * 0.6 };
}
/** Correction of a direct shot: only up to the limit, so that a bad shot stays a miss. */
export function plier(e: Ecart, loupe = 1) {
  const k = e.angle ? Math.min(1, PLI / loupe / e.angle) : 0;
  return { cap: e.cap * k, hauteur: e.hauteur * k };
}
