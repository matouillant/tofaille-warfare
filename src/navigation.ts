import { essouffle, souffler } from "./souffle";
// Walking distances from a moving goal, spread over several frames on a 1 m grid.
const N = 208,
  M = N / 2;
const murs = new Uint8Array(N * N);
const id = (x: number, z: number) => {
  const i = Math.floor(x + M),
    j = Math.floor(z + M);
  return i < 1 || j < 1 || i > N - 2 || j > N - 2 ? -1 : j * N + i;
};
const voisins = [
  [1, 10],
  [-1, 10],
  [N, 10],
  [-N, 10],
  [N + 1, 14],
  [N - 1, 14],
  [-N + 1, 14],
  [-N - 1, 14],
] as const;
// One bit per neighbour that can be reached without crossing anything. A fence is
// thinner than a cell: it closes the way between two free cells.
const acces = new Uint8Array(N * N).fill(255);
let gene = (_x: number, _z: number, _r: number): boolean => false;
/** Is the straight segment free for a body of radius r? */
function degage(ax: number, az: number, bx: number, bz: number, r: number, pas = 0.2) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / pas));
  for (let i = 1; i < n; i++)
    if (gene(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, r)) return false;
  return true;
}
/** `etat`: 0 = free, 1 = obstacle, 2 = slow ground. `obstacle`: is this disc blocked? */
export async function cartographier(
  etat: (x: number, z: number) => number,
  obstacle: typeof gene = gene,
) {
  gene = obstacle;
  for (let j = 0; j < N; j++) {
    if (essouffle()) await souffler();
    for (let i = 0; i < N; i++) murs[j * N + i] = etat(i - M + 0.5, j - M + 0.5);
  }
  for (let j = 1; j < N - 1; j++)
    for (let i = 1; i < N - 1; i++) {
      if (!(i & 15) && essouffle()) await souffler();
      const k = j * N + i,
        x = i - M + 0.5,
        z = j - M + 0.5;
      acces[k] = 0;
      if (murs[k] === 1) continue;
      const large = gene(x, z, 1.4);
      voisins.forEach(([pas], b) => {
        const v = k + pas;
        if (murs[v] === 1) return;
        const vx = (v % N) - M + 0.5,
          vz = Math.floor(v / N) - M + 0.5;
        if (!large || degage(x, z, vx, vz, RAYON)) acces[k] |= 1 << b;
      });
    }
}
/** Widest body the paths are drawn for. */
export const RAYON = 0.34;
/** The paths are known up to here; beyond, one walks straight on. */
export const PORTEE = M - 4;
export const praticable = (x: number, z: number) => {
  const k = id(x, z);
  return k >= 0 && murs[k] !== 1;
};
/** Can one walk straight from a to b? */
export function direct(ax: number, az: number, bx: number, bz: number) {
  return degage(ax, az, bx, bz, 0.3, 0.3);
}
export class Champ {
  private pret = new Int32Array(N * N).fill(-1);
  private cours = new Int32Array(N * N).fill(-1);
  private seaux: number[][] = [];
  private rang = 0;
  private reste = 0;
  private actif = false;
  private age = 9;
  private dehors = false;
  /** Call once a frame. A complete map takes a handful of calls. */
  avancer(x: number, z: number, dt: number, budget = 5200) {
    this.age += dt;
    if (!this.actif) {
      if (this.age < 0.35) return;
      this.age = 0;
      this.actif = true;
      this.cours.fill(-1);
      this.seaux = Array.from({ length: 48 }, () => []);
      this.rang = 0;
      this.reste = 0;
      // A player who has left the map is followed to its edge, then straight on.
      this.dehors = Math.max(Math.abs(x), Math.abs(z)) > PORTEE;
      const c = id(
        Math.max(-PORTEE, Math.min(PORTEE, x)),
        Math.max(-PORTEE, Math.min(PORTEE, z)),
      );
      // The goal may stand against a wall: start from the free cells around it.
      for (let r = 0; r < 4 && !this.reste; r++)
        for (let j = -r; j <= r; j++)
          for (let i = -r; i <= r; i++) {
            const k = c + j * N + i;
            if (k > 0 && k < N * N && murs[k] !== 1 && this.cours[k] < 0) {
              this.cours[k] = 0;
              this.seaux[0].push(k);
              this.reste++;
            }
          }
    }
    while (budget > 0 && this.reste > 0) {
      const seau = this.seaux[this.rang % 48];
      const k = seau.pop();
      if (k === undefined) {
        this.rang++;
        continue;
      }
      this.reste--;
      if (this.cours[k] !== this.rang) continue;
      budget--;
      for (let b = 0; b < 8; b++) {
        if (!(acces[k] & (1 << b))) continue;
        const [pas, cout] = voisins[b],
          v = k + pas,
          i = v % N;
        if (v < N || v >= N * N - N || i === 0 || i === N - 1) continue;
        const d = this.rang + cout * (murs[v] === 2 ? 2 : 1);
        if (this.cours[v] < 0 || d < this.cours[v]) {
          this.cours[v] = d;
          this.seaux[d % 48].push(v);
          this.reste++;
        }
      }
    }
    if (this.reste <= 0) {
      this.actif = false;
      [this.pret, this.cours] = [this.cours, this.pret];
    }
  }
  /** Compute the whole field at once (new wave, tests). */
  tout(x: number, z: number) {
    this.actif = false;
    this.age = 9;
    this.avancer(x, z, 0, Infinity);
  }
  /**
   * The furthest point of the shortest way that can be reached in a straight line,
   * at most `loin` steps ahead. Undefined off the map or at the end of the way.
   */
  suivre(x: number, z: number, loin = 7): [number, number] | undefined {
    const c = id(x, z);
    if (c < 0) return;
    const centre = (k: number): [number, number] => [
      (k % N) - M + 0.5,
      Math.floor(k / N) - M + 0.5,
    ];
    let k = c;
    if (this.pret[k] < 0) {
      // Squeezed against a wall: first back to the nearest cell on the way.
      let pres = Infinity;
      for (let j = -3; j <= 3; j++)
        for (let i = -3; i <= 3; i++) {
          const v = c + j * N + i;
          if (v < 0 || v >= N * N || !(this.pret[v] >= 0)) continue;
          const [vx, vz] = centre(v),
            d = Math.hypot(vx - x, vz - z) + (degage(x, z, vx, vz, 0.2) ? 0 : 9);
          if (d < pres) {
            pres = d;
            k = v;
          }
        }
      return pres < Infinity ? centre(k) : undefined;
    }
    if (this.pret[k] < (this.dehors ? 70 : 15)) return;
    let but: [number, number] | undefined;
    for (let n = 0; n < loin; n++) {
      let mieux = -1,
        d = this.pret[k];
      for (let b = 0; b < 8; b++) {
        if (!(acces[k] & (1 << b))) continue;
        const v = this.pret[k + voisins[b][0]];
        if (v >= 0 && v < d) {
          d = v;
          mieux = k + voisins[b][0];
        }
      }
      if (mieux < 0) break;
      k = mieux;
      const p = centre(k);
      if (!but || degage(x, z, p[0], p[1], 0.3, 0.25)) but = p;
    }
    return but;
  }
  distance(x: number, z: number) {
    const k = id(x, z);
    return k < 0 || this.pret[k] < 0 ? Infinity : this.pret[k] / 10;
  }
}
