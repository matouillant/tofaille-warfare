import {
  type AbstractMesh,
  Mesh,
  type PBRMaterial,
  Quaternion,
  type Scene,
  TransformNode,
  Vector3,
  VertexData,
} from "@babylonjs/core";
import type { Vivant } from "./vivants";

/** Everything worn on a head that can come off it. */
const COIFFE = /^(Chapeau|Casque|Visière|Casquette|Couronne)/;
const VISIERE = /^bucheron (helmet|opacity)/;
const rng = (a: number, b: number) => a + Math.random() * (b - a);
type Envol = {
  noeud: TransformNode;
  pieces: Mesh[];
  v: Vector3;
  axe: Vector3;
  tour: number;
  bas: number;
  leger: boolean;
  pose: boolean;
  t: number;
};
/** Hats, helmets and crowns: knocked off, they tumble, land and stay there a while. */
export class Coiffes {
  private envols: Envol[] = [];
  constructor(
    private scene: Scene,
    private sol: (x: number, z: number) => number,
    private mobile: boolean,
    private ombre: (m: Mesh) => void,
  ) {}
  /** `elan`: where the shot was going. Without one, the hat only slips off as he falls. */
  envoler(corps: Vivant, elan?: Vector3) {
    const pris = corps.meshes.filter(
      (m) => m.isVisible && (COIFFE.test(m.name) || VISIERE.test(m.material?.name ?? "")),
    );
    if (!pris.length) return false;
    const pieces: { m: AbstractMesh; p: number[]; n: number[] }[] = [];
    const min = new Vector3(1e9, 1e9, 1e9),
      max = min.scale(-1),
      q = new Vector3();
    for (const m of pris) {
      m.isVisible = false;
      m.computeWorldMatrix(true);
      // Where it is at this very moment, bones included.
      const w = m.getWorldMatrix(),
        p = [...m.getPositionData(true, false)!],
        n = [...(m.getNormalsData(true, false) ?? [])];
      for (let i = 0; i < p.length; i += 3) {
        Vector3.TransformCoordinatesFromFloatsToRef(p[i], p[i + 1], p[i + 2], w, q);
        min.minimizeInPlace(q);
        max.maximizeInPlace(q);
        q.toArray(p, i);
        if (!n.length) continue;
        Vector3.TransformNormalFromFloatsToRef(n[i], n[i + 1], n[i + 2], w, q);
        q.normalize().toArray(n, i);
      }
      pieces.push({ m, p, n });
    }
    const c = min.add(max).scaleInPlace(0.5),
      noeud = new TransformNode("Coiffe", this.scene);
    noeud.position.copyFrom(c);
    noeud.rotationQuaternion = Quaternion.Identity();
    const faits = pieces.map(({ m, p, n }) => {
      for (let i = 0; i < p.length; i += 3) {
        p[i] -= c.x;
        p[i + 1] -= c.y;
        p[i + 2] -= c.z;
      }
      const d = new VertexData(),
        indices = [...m.getIndices()!];
      // The models come mirrored: the faces have to be turned round with them.
      if (m.getWorldMatrix().determinant() < 0)
        for (let i = 0; i < indices.length; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
      d.positions = p;
      if (n.length) d.normals = n;
      const uvs = m.getVerticesData("uv");
      if (uvs) d.uvs = uvs;
      d.indices = indices;
      const f = new Mesh("Envolé", this.scene);
      d.applyToMesh(f);
      f.material = this.doubler(m.material as PBRMaterial);
      f.parent = noeud;
      f.isPickable = false;
      f.receiveShadows = true;
      if (!this.mobile) this.ombre(f);
      return f;
    });
    const leger = pris.some((m) => /^(Chapeau|Casquette)/.test(m.name)),
      plat = elan ? new Vector3(elan.x, 0, elan.z).normalize() : new Vector3(rng(-1, 1), 0, rng(-1, 1));
    this.envols.push({
      noeud,
      pieces: faits,
      v: plat
        .scale(elan ? rng(2, 3.4) : 0.8)
        .addInPlaceFromFloats(rng(-0.7, 0.7), elan ? rng(3.6, 5) : rng(1, 1.8), rng(-0.7, 0.7)),
      // Backwards, over the head, with a twist.
      axe: new Vector3(plat.z, rng(-0.7, 0.7), -plat.x).normalize(),
      tour: elan ? rng(8, 14) : rng(2, 4),
      bas: (max.y - min.y) / 2,
      leger,
      pose: false,
      t: rng(11, 15),
    });
    if (this.envols.length > (this.mobile ? 4 : 10)) this.retirer(this.envols[0]);
    return true;
  }
  /** On a head nobody sees the lining: in the air it has to be there. */
  private doublures = new Map<PBRMaterial, PBRMaterial>();
  private doubler(m: PBRMaterial) {
    if (!m.backFaceCulling) return m;
    let d = this.doublures.get(m);
    if (!d) {
      d = m.clone(m.name + " doublé")!;
      d.backFaceCulling = false;
      d.twoSidedLighting = true;
      this.doublures.set(m, d);
    }
    return d;
  }
  get nombre() {
    return this.envols.length;
  }
  private retirer(e: Envol) {
    for (const m of e.pieces) m.dispose();
    e.noeud.dispose();
    this.envols.splice(this.envols.indexOf(e), 1);
  }
  tick(dt: number) {
    for (const e of [...this.envols]) {
      e.t -= dt;
      const p = e.noeud.position,
        r = e.noeud.rotationQuaternion!;
      if (!e.pose) {
        e.v.y -= 9.8 * dt;
        // Felt and cloth float down; helmets and gold do not.
        if (e.leger && e.v.y < -2.6) e.v.y = -2.6;
        const f = Math.exp(-dt * (e.leger ? 0.9 : 0.25));
        e.v.x *= f;
        e.v.z *= f;
        p.addInPlaceFromFloats(e.v.x * dt, e.v.y * dt, e.v.z * dt);
        Quaternion.RotationAxis(e.axe, e.tour * dt).multiplyToRef(r, r);
        const y = this.sol(p.x, p.z) + e.bas;
        if (p.y < y) {
          p.y = y;
          e.v.x *= 0.5;
          e.v.z *= 0.5;
          e.tour *= 0.35;
          if (e.v.y < -1.6) e.v.y *= e.leger ? -0.2 : -0.42;
          else e.pose = true;
        }
      } else {
        // Settles the right way up, still turned the way it fell.
        const cap = r.toEulerAngles().y;
        Quaternion.SlerpToRef(r, Quaternion.RotationYawPitchRoll(cap, 0, 0), 1 - Math.exp(-dt * 9), r);
        p.y += (this.sol(p.x, p.z) + e.bas - p.y) * Math.min(1, dt * 9);
      }
      if (e.t < 0.5) e.noeud.scaling.setAll(Math.max(0.01, e.t / 0.5));
      if (e.t <= 0) this.retirer(e);
    }
  }
  vider() {
    for (const e of [...this.envols]) this.retirer(e);
  }
}
