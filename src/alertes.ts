/**
 * Where danger comes from: chevrons around the reticle for the rivals close by but out
 * of sight, and a red arc towards whoever has just struck. No Babylon here.
 */
export type Menace = { x: number; z: number; /** about to strike, or rushing */ urgent?: boolean; boss?: boolean };
export type Regard = { x: number; z: number; cap: number };
const tour = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Angle to turn to face a place: 0 in front, positive on the right, ±π behind. */
export const relatif = (o: Regard, x: number, z: number) => tour(Math.atan2(x - o.x, z - o.z) - o.cap);

export type Signal = { angle: number; loin: number; urgent: boolean };
export const PROCHE = 17;
/** The closest threats out of sight, one per direction, three at most. */
export function horsChamp(o: Regard, menaces: Menace[], demi: number): Signal[] {
  const vus: Signal[] = [];
  const tous = menaces
    .map((m) => ({
      angle: relatif(o, m.x, m.z),
      loin: Math.hypot(m.x - o.x, m.z - o.z),
      urgent: !!m.urgent,
      portee: m.boss ? PROCHE * 1.6 : PROCHE,
    }))
    .filter((s) => s.loin < s.portee && Math.abs(s.angle) > demi)
    .sort((a, b) => a.loin - b.loin);
  for (const { angle, loin, urgent } of tous) {
    const voisin = vus.find((s) => Math.abs(tour(s.angle - angle)) < 0.55);
    if (voisin) voisin.urgent ||= urgent;
    else if (vus.length < 3) vus.push({ angle, loin, urgent });
  }
  return vus;
}

const DUREE = 1.5;
export class Alertes {
  private tactile = matchMedia("(pointer:coarse)").matches;
  private fleches: HTMLElement[];
  private arcs: { el: HTMLElement; x: number; z: number; fin: number }[];
  /** The most pressing threat out of sight, for the about-turn. */
  pire?: Signal;
  constructor(cadre: HTMLElement) {
    const creer = (classe: string, html: string) => {
      const el = document.createElement("div");
      el.className = classe;
      el.innerHTML = html;
      el.hidden = true;
      cadre.append(el);
      return el;
    };
    this.arcs = [0, 1, 2].map(() => ({
      el: creer(
        "coup",
        '<svg viewBox="-100 -100 200 200"><path d="M-52-71A88 88 0 0 1 52-71L42-68A80 80 0 0 0-42-68Z"/><path d="M-11-86L0-99L11-86Z"/></svg>',
      ),
      x: 0,
      z: 0,
      fin: -1,
    }));
    this.fleches = [0, 1, 2].map(() =>
      creer("menace", '<svg viewBox="0 0 40 24"><path d="M20 1L39 21L20 14L1 21Z"/></svg><b></b>'),
    );
  }
  /** Struck from there. */
  coup(x: number, z: number, t: number) {
    const a = this.arcs.reduce((p, q) => (q.fin < p.fin ? q : p));
    // The same rival striking again renews its own arc.
    const b = this.arcs.find((q) => q.fin > t && Math.hypot(q.x - x, q.z - z) < 1.5) ?? a;
    Object.assign(b, { x, z, fin: t + DUREE });
  }
  vider() {
    for (const a of this.arcs) a.fin = -1;
    for (const el of [...this.fleches, ...this.arcs.map((a) => a.el)]) el.hidden = true;
    this.pire = undefined;
  }
  tick(t: number, o: Regard, menaces: Menace[], demi: number, w: number, h: number) {
    for (const a of this.arcs) {
      const reste = a.fin - t;
      a.el.hidden = reste <= 0;
      if (reste <= 0) continue;
      // It keeps pointing at the place while the player turns round.
      a.el.style.rotate = relatif(o, a.x, a.z) + "rad";
      a.el.style.opacity = String(Math.min(1, reste / 0.5));
    }
    const signaux = horsChamp(o, menaces, demi);
    this.pire = signaux.find((s) => s.urgent) ?? signaux[0];
    if (this.pire && this.tactile) signaux.splice(0, signaux.length, this.pire);
    const rx = Math.min(w * 0.27, h * 0.45, 250),
      ry = Math.min(h * 0.24, w * 0.25, 215);
    this.fleches.forEach((el, i) => {
      const s = signaux[i];
      el.hidden = !s;
      if (!s) return;
      el.style.translate = Math.sin(s.angle) * rx + "px " + -Math.cos(s.angle) * ry + "px";
      (el.firstElementChild as SVGElement).style.rotate = s.angle + "rad";
      el.classList.toggle("urgent", s.urgent || s.loin < 5);
      el.lastElementChild!.textContent =
        (Math.abs(s.angle) > 2.3 ? "DERRIÈRE · " : "") + Math.round(s.loin) + " m";
    });
  }
}
