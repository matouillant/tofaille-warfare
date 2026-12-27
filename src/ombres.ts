import {
  AbstractMesh,
  Camera,
  DirectionalLight,
  ShadowGenerator,
  Vector3,
} from "@babylonjs/core";

type Porteur = { m: AbstractMesh; u: number; v: number; r: number };
/**
 * Shadows of the sun. One map follows the player over the whole valley. It moves by
 * whole texels, so that edges do not crawl, and only draws what can reach it.
 * (Cascades would need more shader inputs than WebGPU guarantees.)
 */
export class Ombres {
  readonly generateur: ShadowGenerator;
  private fixes: Porteur[] = [];
  private mobiles = new Set<AbstractMesh>();
  private sens: Vector3;
  private droite: Vector3;
  private haut: Vector3;
  private centre = new Vector3();
  private vu = new Vector3(1e6, 0, 0);
  private change = true;
  private age = 0;
  private tour = 0;
  /** What stands in numbers gives its own shadows, for a given place. */
  semes?: (x: number, z: number, touche: (x: number, y: number, z: number, r: number) => boolean) => AbstractMesh[];
  /** `portee`: half the side of the square covered, in metres. */
  constructor(
    private soleil: DirectionalLight,
    private taille: number,
    private portee: number,
    /** Drawn every so many frames: a phone can do without half of them. */
    private cadence = 1,
  ) {
    this.sens = soleil.direction.normalizeToNew();
    this.droite = Vector3.Cross(Vector3.Up(), this.sens).normalize();
    this.haut = Vector3.Cross(this.sens, this.droite).normalize();
    soleil.autoUpdateExtends = false;
    soleil.autoCalcShadowZBounds = false;
    soleil.shadowFrustumSize = portee * 2;
    soleil.shadowMinZ = 1;
    soleil.shadowMaxZ = 190;
    const g = (this.generateur = new ShadowGenerator(taille, soleil));
    g.usePercentageCloserFiltering = true;
    g.bias = 0.0007;
    g.normalBias = 0.018;
    g.frustumEdgeFalloff = 0.3;
    g.darkness = 0;
    if (cadence > 1) g.getShadowMap()!.refreshRate = 0;
  }
  addShadowCaster(m: AbstractMesh) {
    if (m.isWorldMatrixFrozen) {
      const b = m.getBoundingInfo().boundingSphere;
      this.fixes.push({
        m,
        u: Vector3.Dot(b.centerWorld, this.droite),
        v: Vector3.Dot(b.centerWorld, this.haut),
        r: b.radiusWorld,
      });
    } else this.mobiles.add(m);
    this.change = true;
  }
  removeShadowCaster(m: AbstractMesh) {
    this.mobiles.delete(m);
    this.change = true;
  }
  /** Once a frame, before drawing. */
  suivre(camera: Camera, dt: number) {
    this.age += dt;
    // The light stays where it was, and so do the shadows on the ground.
    if (this.cadence > 1) {
      if (this.tour++ % this.cadence) return;
      this.generateur.getShadowMap()!.resetRefreshCounter();
    }
    // Mostly ahead of the player, a little behind.
    const avant = camera.getForwardRay(1).direction,
      l = Math.hypot(avant.x, avant.z) || 1,
      d = this.portee * 0.6;
    const c = this.centre.copyFrom(camera.globalPosition);
    c.addInPlaceFromFloats((avant.x / l) * d, -1, (avant.z / l) * d);
    const pas = (this.portee * 2) / this.taille,
      u = Vector3.Dot(c, this.droite),
      v = Vector3.Dot(c, this.haut);
    c.addInPlace(this.droite.scale(Math.round(u / pas) * pas - u));
    c.addInPlace(this.haut.scale(Math.round(v / pas) * pas - v));
    this.soleil.position = c.subtract(this.sens.scale(95));
    if (
      (this.change && this.age > 0.1) ||
      this.age > 2 ||
      Vector3.DistanceSquared(c, this.vu) > 9
    ) {
      this.vu.copyFrom(c);
      this.change = false;
      this.age = 0;
      const e = this.portee + 4;
      const { x, z } = camera.globalPosition;
      this.generateur.getShadowMap()!.renderList = [
        ...this.mobiles,
        ...this.fixes
          .filter((f) => Math.abs(f.u - u) < e + f.r && Math.abs(f.v - v) < e + f.r)
          .map((f) => f.m),
        ...(this.semes?.(
          x,
          z,
          (a, b, d, r) =>
            Math.abs(a * this.droite.x + b * this.droite.y + d * this.droite.z - u) < e + r &&
            Math.abs(a * this.haut.x + b * this.haut.y + d * this.haut.z - v) < e + r,
        ) ?? []),
      ];
    }
  }
  rythme(cadence:number) {
    this.cadence=cadence;
    this.tour=0;
  }
  regler(taille: number) {
    if (this.taille === taille) return;
    this.taille = taille;
    this.generateur.mapSize = taille;
    if (this.cadence > 1) this.generateur.getShadowMap()!.refreshRate = 0;
    this.change = true;
    this.age = 9;
  }
  /** The landscape has changed. */
  eclaircir() {
    this.change = true;
    this.age = 9;
  }
}
