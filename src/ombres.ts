import {
  AbstractMesh,
  Camera,
  DirectionalLight,
  ShadowGenerator,
  Vector3,
} from "@babylonjs/core";

type Porteur = { m: AbstractMesh; u: number; v: number; r: number; x: number; z: number; vert: boolean };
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
  /** Firs and bushes cast a shadow up to this distance from the player. */
  private verts = 1000;
  /** `portee`: half the side of the square covered, in metres. */
  constructor(
    private soleil: DirectionalLight,
    private taille: number,
    private portee: number,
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
  }
  addShadowCaster(m: AbstractMesh) {
    if (m.isWorldMatrixFrozen) {
      const b = m.getBoundingInfo().boundingSphere;
      this.fixes.push({
        m,
        u: Vector3.Dot(b.centerWorld, this.droite),
        v: Vector3.Dot(b.centerWorld, this.haut),
        r: b.radiusWorld,
        x: b.centerWorld.x,
        z: b.centerWorld.z,
        vert: /^(Épicéa|Fourré)$/.test(m.name),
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
    this.age += dt;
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
          .filter((f) => !f.vert || Math.hypot(f.x - x, f.z - z) < this.verts)
          .map((f) => f.m),
      ];
    }
  }
  regler(taille: number) {
    if (this.taille === taille) return;
    this.taille = taille;
    this.generateur.mapSize = taille;
    this.change = true;
    this.age = 9;
  }
  eclaircir(distance: number) {
    this.verts = distance;
    this.change = true;
    this.age = 9;
  }
}
