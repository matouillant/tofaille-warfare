/**
 * What hides the distance between two players. Nothing here knows about the 3D scene.
 *
 * - `Horloge` works out what time it is for the other side, and how far in the past it has
 *   to be shown for its messages to arrive in time, however irregular they are.
 * - `Piste` remembers where something was, and tells where it was, or must be, at any time.
 */
const FENETRE = 45; // messages looked at: about two seconds
export class Horloge {
  private ecarts: number[] = [];
  private decalage = 0;
  private dernier = -Infinity;
  /** How far behind the other side is shown, in seconds. */
  delai = 0.1;
  get connue() {
    return this.ecarts.length > 0;
  }
  /** A message written at `la` (their clock) has just come in at `ici` (ours). */
  recu(la: number, ici: number) {
    const ecart = la - ici;
    // After a pause, or a cut line, the past tells nothing any more.
    if (this.connue && (Math.abs(ecart - this.decalage) > 1 || la < this.dernier - 1)) this.ecarts = [];
    this.dernier = la;
    const neuf = !this.connue;
    this.ecarts.push(ecart);
    if (this.ecarts.length > FENETRE) this.ecarts.shift();
    // The quickest messages give the time, the slowest ones the margin to keep.
    const tri = [...this.ecarts].sort((a, b) => b - a),
      vif = tri[0],
      lent = tri[Math.floor((tri.length - 1) * 0.94)],
      delai = Math.min(0.3, Math.max(0.07, 0.055 + vif - lent));
    if (neuf) {
      this.decalage = vif;
      this.delai = Math.max(0.1, delai);
      return;
    }
    // Slowly: time must not be seen speeding up or slowing down. Quicker to be careful.
    this.decalage += (vif - this.decalage) * 0.12;
    this.delai += (delai - this.delai) * (delai > this.delai ? 0.12 : 0.03);
  }
  oublier() {
    this.ecarts = [];
  }
  /** Their time as it has to be shown at `ici`. */
  montre(ici: number) {
    return ici + this.decalage - this.delai;
  }
}

/** Beyond this distance between two points, it has been moved: no gliding across the map. */
const SAUT = 3.5;
/** Without news, it goes on as it was going, but not for long. */
const ELAN = 0.16;
type Point = { t: number; x: number; y: number; z: number; cap: number };
const tour = (d: number) => Math.atan2(Math.sin(d), Math.cos(d));
export class Piste {
  private points: Point[] = [];
  /** `duree`: how many seconds are remembered. */
  constructor(private duree = 1) {}
  noter(t: number, x: number, y: number, z: number, cap = 0) {
    const q = this.points,
      fin = q[q.length - 1];
    if (fin && t <= fin.t) {
      // The same instant again, or a clock put back.
      if (t < fin.t - 1) q.length = 0;
      else return;
    }
    q.push({ t, x, y, z, cap });
    while (q.length > 2 && q[1].t < t - this.duree) q.shift();
  }
  oublier() {
    this.points.length = 0;
  }
  /** Where it was at `t`, between two known places or a little after the last one. */
  lire(t: number): Point | undefined {
    const q = this.points,
      n = q.length;
    if (!n) return;
    if (t <= q[0].t || n === 1) return q[0];
    let i = n - 1;
    while (i > 1 && q[i - 1].t > t) i--;
    const a = q[i - 1],
      b = q[i];
    if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > SAUT) return t < b.t ? a : b;
    const pas = Math.max(0.001, b.t - a.t),
      // Slows down to a stop instead of being pulled up short.
      trop = Math.max(0, t - b.t),
      k = trop ? 1 + (ELAN * (1 - Math.exp(-trop / ELAN))) / Math.max(pas, 0.03) : (t - a.t) / pas;
    return {
      t,
      x: a.x + (b.x - a.x) * k,
      y: a.y + (b.y - a.y) * k,
      z: a.z + (b.z - a.z) * k,
      cap: a.cap + tour(b.cap - a.cap) * Math.min(k, 1.5),
    };
  }
}

/** A shot is judged on what the shooter could see, but no further back than this. */
export const RECUL = 0.45;
export const recul = (maintenant: number, vu: unknown) =>
  typeof vu === "number" && Number.isFinite(vu) ? Math.min(RECUL, Math.max(0, maintenant - vu)) : 0;
/**
 * Rate of fire. Messages come in bunches: what counts is the average, with a little credit
 * for the shots that were held up on the way.
 */
export const CREDIT = 0.6;
