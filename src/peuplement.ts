import { type Camera, Matrix, type Mesh, Quaternion, type Scene, Vector3 } from "@babylonjs/core";

/** One degree of detail: `jusque` how many metres, and which share of the plants. */
export type Etage = { pieces: Mesh[]; jusque: number; part?: number };
export type Espece = {
  nom: string;
  etages: Etage[];
  /** What the sun sees of it: a plain volume. */
  ombre?: Mesh[];
  /** Can be thinned out by the level of detail. */
  souple?: "plantes" | "herbe" | "sapins";
  /** Keeps the mark of what is thrown at it. */
  dur?: boolean;
  /** Its pieces keep their own names. */
  nommee?: boolean;
  /** Side of the squares it is sorted in, in metres. */
  maille?: number;
};
export type Reglage = {
  /** Shares of what is `souple`. */
  plantes: number;
  herbe: number;
  /** Share of the distances of detail. */
  finesse: number;
  /** Beyond this many metres, no more firs. */
  sapins: number;
  /** Nor any shadow of what is green. */
  ombre: number;
};
/** `e`: how far apart its plants stand; `r`: with their width; `s`: sphere around it all, from `y`. */
type Case = { x: number; y: number; z: number; e: number; r: number; s: number; debut: number; n: number };
type Bornes = { bas: number; haut: number; large: number };
type Rendu = { pieces: Mesh[]; bornes: Bornes[]; tampon: Float32Array; n: number };

function borner(p: Mesh): Bornes {
  const { minimum: a, maximum: b } = p.getBoundingInfo().boundingBox;
  return { bas: a.y, haut: b.y, large: Math.hypot(Math.max(-a.x, b.x), Math.max(-a.z, b.z)) };
}
class Colonie {
  private brut: number[] = [];
  private bornes: Bornes;
  m = new Float32Array(0);
  cases: Case[] = [];
  rendus: Rendu[] = [];
  ombre?: Rendu;
  constructor(readonly e: Espece) {
    const b = e.etages[0].pieces.map(borner);
    this.bornes = {
      bas: Math.min(...b.map((q) => q.bas)),
      haut: Math.max(...b.map((q) => q.haut)),
      large: Math.max(...b.map((q) => q.large)),
    };
  }
  get nombre() {
    return this.brut.length / 16 || this.m.length / 16;
  }
  poser(w: Matrix) {
    for (let i = 0; i < 16; i++) this.brut.push(w.m[i]);
  }
  /** Sorted by square, once everyone is planted. */
  tasser() {
    const n = this.brut.length / 16,
      c = this.e.maille ?? 12,
      par = new Map<string, number[]>();
    for (let i = 0; i < n; i++) {
      const k = Math.floor(this.brut[i * 16 + 12] / c) + "," + Math.floor(this.brut[i * 16 + 14] / c),
        l = par.get(k);
      if (l) l.push(i);
      else par.set(k, [i]);
    }
    this.m = new Float32Array(n * 16);
    let o = 0;
    for (const l of par.values()) {
      const lo = [Infinity, Infinity, Infinity],
        hi = [-Infinity, -Infinity, -Infinity],
        debut = o;
      let g = 0;
      for (const i of l) {
        for (let j = 0; j < 16; j++) this.m[o * 16 + j] = this.brut[i * 16 + j];
        for (let j = 0; j < 3; j++) {
          lo[j] = Math.min(lo[j], this.m[o * 16 + 12 + j]);
          hi[j] = Math.max(hi[j], this.m[o * 16 + 12 + j]);
        }
        g = Math.max(g, Math.hypot(this.m[o * 16], this.m[o * 16 + 1], this.m[o * 16 + 2]));
        o++;
      }
      const ecart = Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2,
        bas = lo[1] + this.bornes.bas * g,
        haut = hi[1] + this.bornes.haut * g,
        r = ecart + this.bornes.large * g;
      this.cases.push({
        x: (lo[0] + hi[0]) / 2,
        y: (bas + haut) / 2,
        z: (lo[2] + hi[2]) / 2,
        e: ecart,
        r,
        s: Math.hypot(r, (haut - bas) / 2),
        debut,
        n: l.length,
      });
    }
    this.brut = [];
    const rendu = (pieces: Mesh[], ombre = false): Rendu => {
      const tampon = new Float32Array(Math.max(1, n) * 16),
        bornes = pieces.map(borner);
      for (const p of pieces) {
        if (ombre) p.name = "Silhouette";
        else if (!this.e.nommee) p.name = this.e.nom;
        p.parent = null;
        p.isVisible = true;
        p.isPickable = false;
        // Sorted here, square by square: nothing left to work out for Babylon.
        p.alwaysSelectAsActiveMesh = p.doNotSyncBoundingInfo = true;
        p.thinInstanceSetBuffer("matrix", tampon, 16, false);
        p.thinInstanceCount = 0;
        p.freezeWorldMatrix();
        p.setEnabled(false);
        if (ombre) p.layerMask = 0;
      }
      return { pieces, bornes, tampon, n: 0 };
    };
    this.rendus = this.e.etages.map((g) => rendu(g.pieces));
    if (this.e.ombre) this.ombre = rendu(this.e.ombre, true);
  }
  ajouter(r: Rendu, c: Case, part: number) {
    // Squares with a single plant take turns: otherwise thinning would spare them all.
    const n = Math.min(c.n, Math.floor(c.n * part + ((c.debut * 0.618034) % 1)));
    if (!n) return;
    r.tampon.set(this.m.subarray(c.debut * 16, (c.debut + n) * 16), r.n * 16);
    r.n += n;
  }
  envoyer(r: Rendu) {
    for (const p of r.pieces) {
      if (r.n) p.thinInstancePartialBufferUpdate("matrix", r.tampon.subarray(0, r.n * 16), 0);
      p.thinInstanceCount = r.n;
      if (p.isEnabled() !== r.n > 0) p.setEnabled(r.n > 0);
    }
  }
}
/** A model, and where one of its copies stands. */
export type Support = { forme: Mesh; w: Matrix };
const q = new Quaternion(),
  ech = new Vector3(),
  lieu = new Vector3(),
  w = new Matrix();

/**
 * All that grows or lies there in numbers. Drawn species by species, in one go each, and
 * only what stands in front of the player: the scene never hears of single plants.
 */
export class Peuplement {
  private colonies = new Map<string, Colonie>();
  private reglage: Reglage = { plantes: 1, herbe: 1, finesse: 1, sapins: 1e4, ombre: 1e4 };
  private vu = { x: 1e6, z: 1e6, cap: 0, demi: 0 };
  private fini = false;
  /** Everything at once, for a picture taken all around. */
  tout = false;
  constructor(private scene: Scene) {}
  espece(e: Espece) {
    const c = new Colonie(e);
    this.colonies.set(e.nom + "#" + this.colonies.size, c);
    return (x: number, y: number, z: number, k: number, cap: number, haut = k) => {
      Quaternion.RotationYawPitchRollToRef(cap, 0, 0, q);
      Matrix.ComposeToRef(ech.set(k, haut, k), q, lieu.set(x, y, z), w);
      c.poser(w);
    };
  }
  finir() {
    for (const c of this.colonies.values()) c.tasser();
    this.fini = true;
    this.vu.x = 1e6;
  }
  regler(r: Reglage) {
    this.reglage = { ...r };
    this.vu.x = 1e6;
  }
  compter(nom: string) {
    let n = 0,
      montres = 0;
    for (const c of this.colonies.values())
      if (c.e.nom === nom) {
        n += c.nombre;
        for (const r of c.rendus) montres += r.n;
      }
    return { n, montres };
  }
  /** Places of all the plants of that name. */
  lieux(nom: string) {
    const l: number[][] = [];
    for (const { e, m } of this.colonies.values())
      if (e.nom === nom) for (let i = 0; i < m.length; i += 16) l.push([m[i + 12], m[i + 13], m[i + 14]]);
    return l;
  }
  private part(e: Espece) {
    return e.souple === "plantes" ? this.reglage.plantes : e.souple === "herbe" ? this.reglage.herbe : 1;
  }
  /** Once a frame, before drawing. */
  suivre(cam: Camera) {
    if (!this.fini) return;
    const { x, z } = cam.globalPosition,
      f = cam.getForwardRay(1).direction,
      cap = Math.atan2(f.x, f.z),
      // Looking up or down, one sees all around.
      demi =
        this.tout || Math.abs(f.y) > 0.62
          ? 4
          : Math.atan(Math.tan(cam.fov / 2) * this.scene.getEngine().getAspectRatio(cam)) / Math.sqrt(1 - f.y * f.y) + 0.2,
      v = this.vu,
      tourne = Math.abs(Math.atan2(Math.sin(cap - v.cap), Math.cos(cap - v.cap)));
    // The margin in `demi` covers what happens in between.
    if (Math.hypot(x - v.x, z - v.z) < 0.8 && tourne < 0.12 && Math.abs(demi - v.demi) < 0.05) return;
    Object.assign(v, { x, z, cap, demi });
    const { finesse, sapins } = this.reglage;
    for (const c of this.colonies.values()) {
      for (const r of c.rendus) r.n = 0;
      const part = this.part(c.e),
        // What is hidden at full detail is a matter of size, not of finesse.
        dernier = c.e.etages.length - 1,
        fin = this.tout ? 1e6 : Math.min(c.e.etages[dernier].jusque, c.e.souple === "sapins" ? sapins : 1e6);
      for (const k of c.cases) {
        const dx = k.x - x,
          dz = k.z - z,
          d = Math.hypot(dx, dz);
        if (d - k.r > fin) continue;
        if (d > k.r + 2 && demi < 3) {
          const a = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - cap), Math.cos(Math.atan2(dx, dz) - cap)));
          if (a > demi + Math.asin(Math.min(1, k.r / d))) continue;
        }
        const pres = Math.max(0, d - k.e * 0.6);
        let i = 0;
        while (i < dernier && pres > c.e.etages[i].jusque * finesse) i++;
        // Keep the full foreground and every solid. Thin only fine, distant ground cover.
        const finHerbe = c.e.souple === "herbe" || c.e.souple === "plantes";
        const densite = finHerbe && !c.e.dur && !this.tout
          ? 1 - .62 * Math.max(0, Math.min(1, (pres - 14) / 32)) : 1;
        c.ajouter(c.rendus[i], k, part * densite * (c.e.etages[i].part ?? 1));
      }
      for (const r of c.rendus) c.envoyer(r);
    }
  }
  /** Shadows: `touche` tells whether a sphere can reach the map. Returns what to draw in it. */
  ombrer(x: number, z: number, touche: (x: number, y: number, z: number, r: number) => boolean) {
    const l: Mesh[] = [];
    for (const c of this.colonies.values()) {
      if (!c.ombre) continue;
      c.ombre.n = 0;
      for (const k of c.cases)
        if (
          (!c.e.souple || Math.hypot(k.x - x, k.z - z) - k.r < this.reglage.ombre) &&
          touche(k.x, k.y, k.z, k.s)
        )
          c.ajouter(c.ombre, k, this.part(c.e));
      c.envoyer(c.ombre);
      if (c.ombre.n) l.push(...c.ombre.pieces);
    }
    return l;
  }
  /** The hard ones around a point, for what lands on them. */
  autour(p: Vector3, r: number) {
    const l: Support[] = [];
    for (const { e, m, cases, rendus } of this.colonies.values()) {
      if (!e.dur) continue;
      for (const k of cases) {
        if (Math.hypot(k.x - p.x, k.z - p.z) > k.r + r) continue;
        const pres = Math.max(0, Math.hypot(k.x - this.vu.x, k.z - this.vu.z) - k.e * 0.6);
        let i = 0;
        while (i < rendus.length - 1 && pres > e.etages[i].jusque * this.reglage.finesse) i++;
        for (let a = k.debut; a < k.debut + k.n; a++) {
          const [x, y, z] = m.subarray(a * 16 + 12, a * 16 + 15),
            g = Math.hypot(m[a * 16], m[a * 16 + 1], m[a * 16 + 2]);
          rendus[i].pieces.forEach((forme, j) => {
            const b = rendus[i].bornes[j];
            if (Math.hypot(x - p.x, z - p.z) > b.large * g + r) return;
            if (p.y < y + b.bas * g - r || p.y > y + b.haut * g + r) return;
            l.push({ forme, w: Matrix.FromArray(m, a * 16) });
          });
        }
      }
    }
    return l;
  }
}
