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
/** 0 = free, 1 = obstacle, 2 = slow ground. */
export function cartographier(etat: (x: number, z: number) => number) {
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) murs[j * N + i] = etat(i - M + 0.5, j - M + 0.5);
}
export const praticable = (x: number, z: number) => {
  const k = id(x, z);
  return k >= 0 && murs[k] !== 1;
};
/** Can one walk straight from a to b? */
export function direct(ax: number, az: number, bx: number, bz: number) {
  const d = Math.hypot(bx - ax, bz - az),
    n = Math.ceil(d / 0.6);
  for (let i = 1; i < n; i++)
    if (!praticable(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n))
      return false;
  return true;
}
export class Champ {
  private pret = new Int32Array(N * N).fill(-1);
  private cours = new Int32Array(N * N).fill(-1);
  private seaux: number[][] = [];
  private rang = 0;
  private reste = 0;
  private actif = false;
  private age = 9;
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
      const c = id(x, z);
      if (c < 0) {
        this.actif = false;
        return;
      }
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
      for (const [pas, cout] of voisins) {
        const v = k + pas;
        const i = v % N;
        if (v < N || v >= N * N - N || i === 0 || i === N - 1) continue;
        if (murs[v] === 1) continue;
        // Never cut the corner of an obstacle.
        if (cout === 14) {
          const dx = ((v % N) - (k % N)) as number;
          if (murs[k + dx] === 1 || murs[v - dx] === 1) continue;
        }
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
  /** A point three steps further along the shortest way, or undefined off the map. */
  suivre(x: number, z: number): [number, number] | undefined {
    let k = id(x, z);
    if (k < 0) return;
    for (let n = 0; n < 3; n++) {
      let mieux = -1,
        d = this.pret[k] < 0 ? Infinity : this.pret[k];
      for (const [pas] of voisins) {
        const v = this.pret[k + pas];
        if (v >= 0 && v < d) {
          d = v;
          mieux = k + pas;
        }
      }
      if (mieux < 0) break;
      k = mieux;
    }
    return [(k % N) - M + 0.5, Math.floor(k / N) - M + 0.5];
  }
  distance(x: number, z: number) {
    const k = id(x, z);
    return k < 0 || this.pret[k] < 0 ? Infinity : this.pret[k] / 10;
  }
}
