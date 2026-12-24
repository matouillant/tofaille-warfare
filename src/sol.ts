import { type Material, Mesh, type Scene, VertexData } from "@babylonjs/core";
import { essouffle, souffler } from "./souffle";

const COTE = 512, // metres
  BLOC = 128;
type Teinte = (x: number, z: number) => [number, number, number];
/**
 * The ground, in slabs: those behind the player are not drawn, and the far ones have
 * large triangles. A skirt hides the seam between two sizes.
 */
export async function etendre(
  scene: Scene,
  hauteur: (x: number, z: number) => number,
  teinte: Teinte,
  matiere: Material,
  /** Metres between two points, from the distance of the slab to the centre. */
  pas: (d: number) => number,
) {
  const dalles: Mesh[] = [],
    demi = COTE / 2;
  const carres: [number, number, number][] = [];
  for (let u = -demi; u < demi; u += BLOC)
    for (let v = -demi; v < demi; v += BLOC)
      // Small slabs where one walks, large ones on the horizon.
      if (Math.max(Math.abs(u + BLOC / 2), Math.abs(v + BLOC / 2)) < BLOC)
        for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) carres.push([u + (a * BLOC) / 2, v + (b * BLOC) / 2, BLOC / 2]);
      else carres.push([u, v, BLOC]);
  for (const [u, v, DALLE] of carres) {
      const cx = u + DALLE / 2,
        cz = v + DALLE / 2,
        s = pas(Math.hypot(cx, cz) - DALLE * 0.71),
        n = DALLE / s,
        l = n + 1,
        p: number[] = [],
        nr: number[] = [],
        uv: number[] = [],
        co: number[] = [],
        ix: number[] = [];
      const point = (x: number, z: number, bas = 0) => {
        const y = hauteur(x, z),
          e = Math.max(0.5, s * 0.5),
          gx = hauteur(x - e, z) - hauteur(x + e, z),
          gz = hauteur(x, z - e) - hauteur(x, z + e),
          g = Math.hypot(gx, 2 * e, gz);
        p.push(x, y - bas, z);
        nr.push(gx / g, (2 * e) / g, gz / g);
        uv.push(((x + 250) / 500) * 95, ((z + 250) / 500) * 95);
        co.push(...teinte(x, z), 1);
      };
      for (let i = 0; i <= n; i++) {
        if (essouffle()) await souffler();
        for (let j = 0; j <= n; j++) point(u + j * s, v + i * s);
      }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const a = i * l + j;
          ix.push(a, a + 1, a + l, a + 1, a + l + 1, a + l);
        }
      const bord = [
        ...Array.from({ length: l }, (_, j) => j),
        ...Array.from({ length: n }, (_, i) => (i + 1) * l + n),
        ...Array.from({ length: n }, (_, j) => n * l + n - 1 - j),
        ...Array.from({ length: n }, (_, i) => (n - 1 - i) * l),
      ];
      const jupe = p.length / 3;
      for (const a of bord) point(p[a * 3], p[a * 3 + 2], 0.12 * s + 0.25);
      for (let k = 0; k + 1 < bord.length; k++)
        ix.push(bord[k], jupe + k, bord[k + 1], bord[k + 1], jupe + k, jupe + k + 1);
      const m = new Mesh("Terrain des Hautes-Vosges", scene),
        d = new VertexData();
      Object.assign(d, { positions: p, normals: nr, uvs: uv, colors: co, indices: ix });
      d.applyToMesh(m);
      m.material = matiere;
      m.receiveShadows = true;
      m.isPickable = false;
      m.freezeWorldMatrix();
      dalles.push(m);
    }
  return dalles;
}
