/**
 * Nobody chooses the graphics: every machine gets the best picture it can draw without
 * going under 40 frames per second. The firs and the vegetation cost most and give way
 * first; then the picture and the green go down together, so that neither looks bare.
 * No Babylon here: the logic is tested on simulated machines.
 */
/** What is promised to the player. */
export const PROMESSE = 40;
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
  v(1, 1, 1, 1000, 57),
];

export type Image = {
  /** Pixels of the page per pixel drawn: 1 = sharp, 2 = half. */
  echelle: number;
  ombre: number; // 0: none
  relief: number; // 0: no ambient occlusion
  /** Bloom and multisampling. */
  fin: boolean;
  /** Most pixels ever drawn: a 4K screen has four times those of a common one. */
  pixels: number;
};
const p = (echelle: number, ombre: number, relief = 0, fin = false, pixels = 4.2e6): Image => ({
  echelle,
  ombre,
  relief,
  fin,
  pixels,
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
    // Finer than the screen itself, for the machines that hold 60 anyway.
    p(0.8, 4096, 1.04, true, 8.3e6),
  ],
  // A phone packs two or three dots in each of these pixels: below 1, the picture sharpens.
  // Shadows of 512 are for the lowest ones, and only change outside the fights: every
  // shader would have to be compiled again.
  mobile: [
    p(1.9, 512), p(1.5, 512), p(1.25, 512), p(1.1, 512),
    p(0.95, 1024), p(0.82, 1024), p(0.7, 1024), p(0.6, 1024),
    // Small steps above the former ceiling. A tablet must not jump to a 4K framebuffer.
    p(0.54, 1024, 0, false, 1.85e6),
    p(0.49, 1024, 0, false, 2e6),
    p(0.45, 1024, 0, false, 2.15e6),
  ],
};
/** Engine scale for a page of `css` pixels, on a screen with `dpr` dots in each. */
export function echelle(i: Image, css: number, dpr: number, mobile = false) {
  if (mobile && i.echelle < 0.6) {
    // Limit the extra sharpness to native density, preserving the old supersampling
    // on low-density screens so that going up never makes the image coarser.
    return Math.max(i.echelle, Math.min(0.6, 1 / dpr), Math.sqrt(css / i.pixels));
  }
  if (i.fin) return Math.max(i.echelle / Math.min(1.5, Math.max(1, dpr)), Math.sqrt(css / i.pixels));
  // Big screens and tablets start from fewer pixels, so that a rung costs the same everywhere.
  return i.echelle * Math.max(1, Math.sqrt(css / (mobile ? 0.6e6 : i.pixels)));
}
export type Detail = { image: number; vert: number };
type Pas = [image: number, vert: number];
const paliers: Record<"bureau" | "mobile", Pas[]> = {
  bureau: [
    [0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2], [4, 2], [4, 3],
    [5, 3], [5, 4], [6, 4], [6, 5], [6, 6], [6, 7], [6, 8], [7, 8],
  ],
  mobile: [
    [0, 0], [1, 0], [2, 1], [3, 1], [3, 2], [4, 3], [4, 4], [5, 5], [6, 6], [6, 7], [7, 8],
    [8, 8], [9, 8], [10, 8],
  ],
};
/** Extend the detailed models of nearby firs and ground cover on fast phones.
 * The population and its collision positions stay identical. */
const plus = [1.12, 1.25, 1.4].map(finesse => ({ ...verts[8], finesse }));
export const vegetationDe = (d: Detail, mobile: boolean) =>
  mobile && d.vert === 8 && d.image >= 8 ? plus[d.image - 8] : verts[d.vert];

export const SOMMET = paliers.bureau.length - 1;
export const SOMMET_MOBILE = paliers.mobile.length - 1;
/** The full picture: where a computer is supposed to be. */
export const ULTRA = SOMMET - 1;
export const cranDe = (cran: number, mobile = false): Detail => {
  const [image, vert] = paliers[mobile ? "mobile" : "bureau"][cran];
  return { image, vert };
};

/**
 * Before the first game: finds the best rung from the time real pictures take.
 * `mesure` draws at a rung and gives milliseconds per frame, or undefined if disturbed.
 */
export async function etalonner(
  depart: number,
  sommet: number,
  mesure: (cran: number) => Promise<number | undefined>,
  /** An empty landscape must leave time for the rivals, the smoke and the heat. */
  budget = (1000 / PROMESSE) * 0.55,
) {
  let c = depart,
    bon = -1;
  for (;;) {
    const ms = await mesure(c);
    if (ms === undefined) return bon < 0 ? c : bon;
    // The very best has to leave room for 60.
    const part = ms / (c === sommet ? budget * 0.75 : budget);
    if (part <= 1) {
      bon = c;
      if (c >= sommet || part > 0.9 || c < depart) return c;
      c = Math.min(sommet, c + (part < 0.5 ? 2 : 1));
    } else {
      // The last one that fitted is known.
      if (bon >= 0) return bon;
      if (!c) return 0;
      c = Math.max(0, c - (part > 2.6 ? 5 : part > 1.7 ? 3 : part > 1.25 ? 2 : 1));
    }
  }
}

const FENETRE = 0.8; // seconds of a measure
export class Regulateur {
  /**
   * What the game tries to hold. Above the promise, so that something gives way before a
   * heavy fight goes under it. Lowered when the device itself is capped.
   */
  cible = PROMESSE + 5;
  fps = 0;
  changements = 0;
  /** Nothing left to give, and still too slow: the next loading must be a lighter one. */
  epuise = false;
  private temps = 0;
  private duree = 0;
  private n = 0;
  private pire = 0;
  private longs = 0;
  private repos = 1.5;
  private mauvais = 0;
  private stable = 0;
  private marge = 0;
  private get mobile() { return this.sommet === SOMMET_MOBILE; }
  private vains = 0;
  private fond = 0;
  private origine?: { cran: number; fps: number };
  private essai?: 1 | -1;
  /** This rung and those above were too much: not again before that time. */
  private refus = { cran: Infinity, avant: 0 };
  private peine = 120;
  /** Fights seen at this rung: seconds, and the lowest frames per second. */
  private combat = 0;
  private creux = Infinity;
  constructor(
    public cran: number,
    private appliquer: (cran: number) => void,
    /** Would this step make the shaders compile again? Then it waits for a quiet moment. */
    private lourd: (a: number, b: number) => boolean = () => false,
    private sommet = SOMMET,
  ) {}
  /** What this rung must hold. The very best is only for those who have it to spare. */
  private seuil(cran = this.cran) {
    return cran === this.sommet && !this.mobile ? this.cible * 1.2 : this.cible;
  }
  /** The picture has just been interrupted: the next frames mean nothing. */
  pause(s = 1) {
    this.repos = Math.max(this.repos, s);
    this.marge = 0;
    this.duree = this.n = this.pire = 0;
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
    this.pire = Math.max(this.pire, dt);
    // Two mobile samples fit in about a second even if the first spans a load change.
    const fenetre = this.mobile ? .42 : FENETRE;
    if (this.duree < fenetre || (this.n < 10 && this.duree < 2.5)) return;
    // The longest one is left out: a sound decoded, a cleaning of the memory.
    const seul = this.n > 12 && this.pire > (2 * this.duree) / this.n,
      ecoule = this.duree,
      fps = (this.fps = seul ? (this.n - 1) / (this.duree - this.pire) : this.n / this.duree);
    this.duree = this.n = this.pire = 0;
    if (!calme) {
      this.combat += ecoule;
      // An accident is slowly forgotten.
      this.creux = Math.min(this.creux * 1.004, fps);
    }
    // Only sustained headroom under load qualifies for a faster trial.
    // A single bad sample cannot suppress all further progress for a minute.
    if (this.mobile) {
      if (fps < 53) this.marge = 0;
      else if (!calme) this.marge += ecoule;
    }
    this.juger(fps);
    if (this.repos > 0) return;
    if (fps < this.seuil()) {
      this.stable = 0;
      if (!this.cran && fps < PROMESSE - 2 && ++this.fond > 8) this.epuise = true;
      // Close to the promise, no waiting. Above it, it has to last.
      const urgence = this.mobile ? 1.5 : 3;
      if (++this.mauvais < (fps < this.cible - urgence ? 1 : 3)) return;
      this.descendre(fps);
      return;
    }
    this.mauvais = this.vains = this.fond = 0;
    this.origine = undefined;
    this.stable += ecoule;
    // A long quiet spell wipes the slate clean.
    if (this.stable > 900) this.peine = 120;
    const suivant = this.cran + 1;
    const rapide = this.marge >= 4 && !calme;
    if (
      suivant <= this.sommet &&
      (rapide || this.stable > 6) &&
      (suivant < this.refus.cran || this.temps > this.refus.avant) &&
      // A walk tells nothing: the last fight must have left room for more. Most screens
      // stop at 60.
      (rapide || (this.combat > 8 &&
        Math.min(fps, this.creux) > Math.min(57, this.seuil(suivant) * 1.12))) &&
      (calme || !this.lourd(this.cran, suivant))
    ) {
      this.essai = 1;
      this.poser(suivant);
    }
  }
  private juger(fps: number) {
    const e = this.essai;
    this.essai = undefined;
    if (!e) return;
    if (e > 0) {
      if (fps < this.seuil()) {
        this.punir();
        this.poser(this.cran - 1);
      }
      return;
    }
    const o = this.origine;
    if (!o || fps > o.fps * 1.1) {
      this.vains = 0;
      return;
    }
    // Lighter three times, yet no faster than at first: something else holds the game back
    // (battery saver, busy computer). No point in stripping the landscape: give it back.
    if (++this.vains < 3 || fps < 24) return;
    this.cible = Math.min(this.cible, fps * 0.9);
    this.vains = this.mauvais = 0;
    this.origine = undefined;
    this.refus.avant = 0;
    this.poser(o.cran);
  }
  /** Too much: no new attempt for a while, longer each time. */
  private punir() {
    // A first mobile drop can be just a busy wave. Back off on repeated misses.
    const delai = this.mobile ? Math.min(180, this.peine / 6) : this.peine;
    this.refus = { cran: this.cran, avant: this.temps + delai };
    this.peine = Math.min(1800, this.peine * 3);
  }
  private descendre(fps: number) {
    if (!this.cran) return;
    this.origine ??= { cran: this.cran, fps };
    const part = fps / this.cible,
      pas = part < 0.5 ? 4 : part < 0.68 ? 3 : part < 0.86 ? 2 : 1;
    this.punir();
    this.essai = -1;
    this.poser(Math.max(0, this.cran - pas));
  }
  private poser(cran: number) {
    this.cran = cran;
    this.changements++;
    this.marge = this.mauvais = this.stable = this.combat = 0;
    this.creux = Infinity;
    this.repos = this.mobile && this.essai === -1 ? .32 : .5;
    this.appliquer(cran);
  }
}
