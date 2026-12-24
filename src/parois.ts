import { type AbstractMesh, Matrix, Mesh, type Scene, Vector3, VertexData } from "@babylonjs/core";
import type { Support } from "./peuplement";

type Forme = { p: ArrayLike<number>; n: ArrayLike<number>; ix: ArrayLike<number> };

/**
 * Walls, rocks, trunks: everything that keeps the mark of a throw. Only the few meshes around
 * the impact are looked at, each in its own frame, so that nothing has to be copied.
 */
export class Parois {
  private formes = new Map<unknown, Forme>();
  private support: Mesh;
  constructor(
    private scene: Scene,
    private meshes: AbstractMesh[],
    /** Boulders and trunks, which are not meshes of the scene. */
    private semes: (p: Vector3, r: number) => Support[],
  ) {
    this.support = new Mesh("Support", scene);
    this.support.isVisible = false;
    this.support.isPickable = false;
  }
  /** The same boulder stands in many places: read once for all of them. */
  private forme(q: AbstractMesh) {
    // Far trees are drawn from a coarser model: the mark goes on the one that shows.
    const m = q.getLOD(this.scene.activeCamera!) ?? q,
      c = (m as Mesh).geometry ?? m;
    let f = this.formes.get(c);
    if (!f) {
      f = {
        p: m.getVerticesData("position") ?? [],
        n: m.getVerticesData("normal") ?? [],
        ix: m.getIndices() ?? [],
      };
      this.formes.set(c, f);
    }
    return f;
  }
  private autour(q: Vector3, r: number): { m: AbstractMesh; w: Matrix }[] {
    const l = this.meshes.filter((m) => {
      if (m.isDisposed() || !m.isEnabled()) return false;
      const { minimumWorld: u, maximumWorld: v } = m.getBoundingInfo().boundingBox;
      return q.x > u.x - r && q.x < v.x + r && q.y > u.y - r && q.y < v.y + r && q.z > u.z - r && q.z < v.z + r;
    });
    return [
      ...l.map((m) => ({ m, w: m.computeWorldMatrix(true) })),
      ...this.semes(q, r).map(({ forme, w }) => ({ m: forme, w })),
    ];
  }
  /** First surface met from `a` along the unit vector `dir`, no further than `l`. */
  toucher(a: Vector3, dir: Vector3, l: number) {
    let loin = l,
      n: Vector3 | undefined;
    for (const { m, w } of this.autour(a.add(dir.scale(l / 2)), l / 2)) {
      const { p, ix } = this.forme(m),
        inv = Matrix.Invert(w),
        o = Vector3.TransformCoordinates(a, inv),
        // Not normalized: distances along it stay in metres.
        d = Vector3.TransformNormal(dir, inv);
      for (let t = 0; t < ix.length; t += 3) {
        const i = ix[t] * 3, j = ix[t + 1] * 3, k = ix[t + 2] * 3,
          e1x = p[j] - p[i], e1y = p[j + 1] - p[i + 1], e1z = p[j + 2] - p[i + 2],
          e2x = p[k] - p[i], e2y = p[k + 1] - p[i + 1], e2z = p[k + 2] - p[i + 2],
          hx = d.y * e2z - d.z * e2y, hy = d.z * e2x - d.x * e2z, hz = d.x * e2y - d.y * e2x,
          det = e1x * hx + e1y * hy + e1z * hz;
        if (det === 0) continue;
        const sx = o.x - p[i], sy = o.y - p[i + 1], sz = o.z - p[i + 2],
          u = (sx * hx + sy * hy + sz * hz) / det;
        if (!(u >= 0 && u <= 1)) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x,
          v = (d.x * qx + d.y * qy + d.z * qz) / det;
        if (v < 0 || u + v > 1) continue;
        const c = (e2x * qx + e2y * qy + e2z * qz) / det;
        if (c < 0 || c >= loin) continue;
        loin = c;
        n = Vector3.Cross(
          Vector3.TransformNormalFromFloatsToRef(e1x, e1y, e1z, w, new Vector3()),
          Vector3.TransformNormalFromFloatsToRef(e2x, e2y, e2z, w, new Vector3()),
        ).normalize();
      }
    }
    if (!n) return;
    if (Vector3.Dot(n, dir) > 0) n.scaleInPlace(-1);
    return { p: a.add(dir.scale(loin)), n };
  }
  /** What surrounds a point, facing `n`, as one small mesh. Good until the next call. */
  decouper(q: Vector3, n: Vector3, r: number) {
    const ps: number[] = [],
      ns: number[] = [],
      v = new Vector3(),
      s = new Vector3();
    for (const { m, w } of this.autour(q, r)) {
      const { p, n: np, ix } = this.forme(m),
        inv = Matrix.Invert(w),
        o = Vector3.TransformCoordinates(q, inv);
      w.decompose(s);
      const k = r / Math.min(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z)),
        x0 = o.x - k, x1 = o.x + k, y0 = o.y - k, y1 = o.y + k, z0 = o.z - k, z1 = o.z + k;
      for (let t = 0; t < ix.length; t += 3) {
        const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
        if (
          (p[a] < x0 && p[b] < x0 && p[c] < x0) || (p[a] > x1 && p[b] > x1 && p[c] > x1) ||
          (p[a + 1] < y0 && p[b + 1] < y0 && p[c + 1] < y0) || (p[a + 1] > y1 && p[b + 1] > y1 && p[c + 1] > y1) ||
          (p[a + 2] < z0 && p[b + 2] < z0 && p[c + 2] < z0) || (p[a + 2] > z1 && p[b + 2] > z1 && p[c + 2] > z1)
        )
          continue;
        const debut = ps.length;
        let face = 0;
        for (const i of [a, b, c]) {
          Vector3.TransformCoordinatesFromFloatsToRef(p[i], p[i + 1], p[i + 2], w, v);
          ps.push(v.x, v.y, v.z);
          Vector3.TransformNormalFromFloatsToRef(np[i], np[i + 1], np[i + 2], w, v);
          v.normalize();
          ns.push(v.x, v.y, v.z);
          face += Vector3.Dot(v, n);
        }
        // Not on the back of a plank or of a trunk.
        if (face < 0) ps.length = ns.length = debut;
      }
    }
    if (!ps.length) return;
    const d = new VertexData();
    d.positions = ps;
    d.normals = ns;
    d.indices = Array.from({ length: ps.length / 3 }, (_, i) => i);
    d.applyToMesh(this.support, true);
    return this.support;
  }
}
