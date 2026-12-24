/**
 * Keeps the game smooth by thinning out what costs most: the fir trees and the
 * vegetation (three quarters of a frame). The rest stays in Ultra. Only when nothing
 * green is left to spare, and the game is still not playable, does the picture itself
 * give way. No Babylon here: the logic is tested on simulated machines.
 */
export type Vert = {
  /** Share of the ferns, tufts, bushes and seedlings. */
  plantes: number;
  /** Share of the blades of the meadow. */
  herbe: number;
  /** Distance of the finely modelled firs, as a share of the full one. */
  finesse: number;
  /** Beyond this many metres, the painted forest takes over from the firs. */
  sapins: number;
  /** Firs and bushes further than this from the player cast no shadow. */
  ombre: number;
};
const v = (plantes: number, herbe: number, finesse: number, sapins: number, ombre: number): Vert => ({
  plantes,
  herbe,
  finesse,
  sapins,
  ombre,
});
/**
 * From the barest to the lushest. The shadows of the distant firs go first: half of the
 * frame on the farm, and the least noticed. The plants underfoot go last.
 */
export const verts: Vert[] = [
  v(0.07, 0.12, 0.1, 45, 6),
  v(0.2, 0.3, 0.2, 54, 10),
  v(0.36, 0.45, 0.32, 64, 13),
  v(0.52, 0.6, 0.45, 74, 16),
  v(0.68, 0.76, 0.6, 85, 19),
  v(0.82, 0.88, 0.75, 100, 24),
  v(0.92, 1, 0.9, 130, 32),
  v(1, 1, 1, 1000, 45),
  v(1, 1, 1, 1000, 1000),
];

export type Image = {
  /** Pixels of the page per pixel drawn: 1 = sharp, 2 = half. */
  echelle: number;
  ombre: number; // 0: none
  relief: number; // 0: no ambient occlusion
  /** Bloom and multisampling. */
  fin: boolean;
};
const p = (echelle: number, ombre: number, relief = 0, fin = false): Image => ({
  echelle,
  ombre,
  relief,
  fin,
});
export const images = {
  bureau: [
    p(2.2, 0),
    p(1.85, 1024),
    p(1.55, 2048),
    p(1.3, 2048),
    p(1.15, 2048, 0.73),
    p(1, 2048, 1.04),
    p(1, 4096, 1.04, true),
  ],
  // A phone packs two or three dots in each of these pixels: below 1, the picture sharpens.
  // The shadows never change: every shader would have to be compiled again, in mid-fight.
  mobile: [p(1.5, 1024), p(1.25, 1024), p(1.1, 1024), p(0.95, 1024), p(0.82, 1024), p(0.7, 1024), p(0.6, 1024)],
};
export type Detail = { image: number; vert: number };
const HAUT = images.bureau.length - 1;
/** One single ladder: first everything green, then, below this rung, the picture. */
export const PLANCHER = HAUT;
export const SOMMET = PLANCHER + verts.length - 1;
/** On a phone everything counts, and both give way together. */
const pas: [image: number, vert: number][] = [
  [0, 0], [1, 1], [2, 1], [2, 2], [3, 3], [3, 4], [4, 5], [5, 6], [5, 7], [6, 8],
];
export const SOMMET_MOBILE = pas.length - 1;
export const cranDe = (cran: number, mobile = false): Detail =>
  mobile
    ? { image: pas[cran][0], vert: pas[cran][1] }
    : { image: Math.min(HAUT, cran), vert: Math.max(0, cran - PLANCHER) };

const FENETRE = 1.2; // seconds of a measure
export class Regulateur {
  /**
   * Beauty first: nothing is given up as long as the game holds this many frames per
   * second. Well above 35, so that a heavy fight never goes under. Lowered when the
   * device itself is capped.
   */
  cible = 46;
  fps = 0;
  changements = 0;
  private temps = 0;
  private duree = 0;
  private n = 0;
  private longs = 0;
  private repos = 1.5;
  private mauvais = 0;
  private stable = 0;
  private vains = 0;
  private origine?: number;
  private essai?: { sens: 1 | -1; avant: number };
  private interdit = 0; // no attempt to climb before this time
  private peine = 20;
  private montee = -1e6; // time of the last climb
  constructor(
    public cran: number,
    private appliquer: (cran: number) => void,
    /** Would this step make the shaders compile again? Then it waits for a quiet moment. */
    private lourd: (a: number, b: number) => boolean = () => false,
    private sommet = SOMMET,
    private plancher = PLANCHER,
  ) {}
  /** The picture gives way much later than the vegetation. */
  private seuil(cran = this.cran) {
    return cran > this.plancher ? this.cible : this.cible * 0.8;
  }
  /** The picture has just been interrupted: the next frames mean nothing. */
  pause(s = 1) {
    this.repos = Math.max(this.repos, s);
    this.duree = this.n = 0;
  }
  /** Once a frame. `calme`: nobody is fighting. */
  mesurer(dt: number, calme = false) {
    this.temps += dt;
    if (this.repos > 0) {
      this.repos -= dt;
      return;
    }
    // A single long frame is an accident; several in a row are a slow machine.
    if (dt > 0.25 && ++this.longs < 4) return;
    if (dt <= 0.25) this.longs = 0;
    this.n++;
    this.duree += dt;
    if (this.duree < FENETRE || (this.n < 10 && this.duree < 3)) return;
    const fps = (this.fps = this.n / this.duree),
      ecoule = this.duree;
    this.duree = this.n = 0;
    this.juger(fps);
    if (this.repos > 0) return;
    if (fps < this.seuil()) {
      this.stable = 0;
      // An explosion or a boss coming in is not a slow machine: it has to last.
      if (++this.mauvais < (fps > this.seuil() * 0.6 ? 4 : 2)) return;
      this.descendre(fps);
      return;
    }
    this.mauvais = this.vains = 0;
    this.origine = undefined;
    this.stable += ecoule;
    // A long quiet spell wipes the slate clean.
    if (this.stable > 300) this.peine = 20;
    const suivant = this.cran + 1;
    if (
      suivant <= this.sommet &&
      this.stable > 6 &&
      this.temps > this.interdit &&
      fps > this.cible * 1.05 &&
      (calme || !this.lourd(this.cran, suivant))
    ) {
      this.essai = { sens: 1, avant: fps };
      this.montee = this.temps;
      this.poser(suivant);
    }
  }
  private juger(fps: number) {
    const e = this.essai;
    this.essai = undefined;
    if (!e) return;
    if (e.sens > 0) {
      if (fps < this.seuil()) {
        this.punir();
        this.poser(this.cran - 1);
      }
      return;
    }
    if (fps > e.avant * 1.06) {
      this.vains = 0;
      return;
    }
    // Lighter three times, yet no faster: something else holds the game back (battery
    // saver, busy computer). No point in stripping the landscape: give it back.
    if (++this.vains < 3 || fps < 24 || this.origine === undefined) return;
    this.cible = Math.min(this.cible, fps * 0.9);
    this.vains = this.mauvais = 0;
    const o = this.origine;
    this.origine = undefined;
    this.poser(o);
  }
  /** Too much: no new attempt for a while, longer each time. */
  private punir() {
    this.interdit = this.temps + this.peine;
    this.peine = Math.min(900, this.peine * 3);
    this.montee = -1e6;
  }
  private descendre(fps: number) {
    if (!this.cran) return;
    this.origine ??= this.cran;
    const part = fps / this.seuil(),
      pas = part < 0.5 ? 3 : part < 0.75 ? 2 : 1;
    // It held for a moment only: that climb was one too many.
    if (this.temps - this.montee < 100) this.punir();
    else this.interdit = Math.max(this.interdit, this.temps + 15);
    this.essai = { sens: -1, avant: fps };
    // Never straight from the vegetation to the picture.
    this.poser(Math.max(this.cran > this.plancher ? this.plancher : 0, this.cran - pas));
  }
  private poser(cran: number) {
    this.cran = cran;
    this.changements++;
    this.mauvais = this.stable = 0;
    this.repos = 0.7;
    this.appliquer(cran);
  }
}
