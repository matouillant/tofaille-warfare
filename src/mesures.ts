/** Wall-clock intervals between presented frames, never simulation deltas. */
export function bilanImages(ms: number[], cible: number) {
  const d = [...ms].sort((a, b) => a - b);
  if (!d.length || d[0] <= 0) throw new RangeError("Mesures insuffisantes");
  const moyenne = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const arr = (v: number) => Math.round(v * 10) / 10;
  return {
    images: d.length,
    fps: arr(1000 / moyenne(d)),
    bas: arr(1000 / moyenne(d.slice(-Math.ceil(d.length / 100)))),
    p95: arr(d[Math.ceil(0.95 * d.length) - 1]),
    retard: arr((100 * d.filter((x) => x > 1000 / cible + 0.5).length) / d.length),
  };
}
/** A hidden tab neither adds a long frame nor advances the test. */
export class Chrono {
  precedent?: number;
  temps = 0;
  intervalles: number[] = [];
  constructor(
    readonly chauffe = 5000,
    readonly duree = 30000,
  ) {}
  noter(now: number, cache: boolean) {
    if (cache) {
      this.precedent = undefined;
      return;
    }
    const dt = now - (this.precedent ?? now);
    this.precedent = now;
    if (dt <= 0) return;
    if (this.temps >= this.chauffe) this.intervalles.push(dt);
    this.temps += dt;
  }
  get fini() {
    return this.temps >= this.chauffe + this.duree && this.intervalles.length > 0;
  }
}

/** Count presentations in complete one-second windows (0,1000], (1000,2000]…
 * Include empty seconds during a stall. Never mix in a partial final second. */
export function secondes(ms: number[], cible: number) {
  let total=0, fin=1000, n=0, minimum=Infinity, creux=0, duree=0;
  const fermer = () => {
    minimum=Math.min(minimum,n);
    if (n<cible) creux++;
    duree++;
    n=0;
    fin+=1000;
  };
  for (const delta of ms) {
    if (!Number.isFinite(delta) || delta<=0) throw new RangeError("Durée d’image invalide");
    total+=delta;
    while(total>fin+.0001) fermer();
    n++;
    if(total>=fin-.0001) fermer();
  }
  return {minimum:duree ? minimum : null,creux,duree};
}
