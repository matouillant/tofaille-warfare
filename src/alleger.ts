import { Mesh, StandardMaterial, VertexBuffer, VertexData, type Scene } from "@babylonjs/core";
import { MeshoptSimplifier as S } from "meshoptimizer/simplifier";

/** Fewer triangles for the same shape. Everything here runs once, while the world is built. */
export const pret = S.ready;
const SORTES = [
  VertexBuffer.PositionKind,
  VertexBuffer.NormalKind,
  VertexBuffer.TangentKind,
  VertexBuffer.UVKind,
  VertexBuffer.UV2Kind,
  VertexBuffer.ColorKind,
];
type Matiere = { sommets: Map<string, { d: Float32Array; pas: number }>; ix: Uint32Array; n: number };
function lire(m: Mesh): Matiere {
  const n = m.getTotalVertices(),
    sommets = new Map<string, { d: Float32Array; pas: number }>();
  for (const k of SORTES) {
    const d = m.getVerticesData(k);
    if (d) sommets.set(k, { d: Float32Array.from(d), pas: d.length / n });
  }
  return { sommets, ix: Uint32Array.from(m.getIndices()!), n };
}
/** Only keeps the vertices in use: they are what a graphics card has to move. */
function ecrire({ sommets, n }: Matiere, ix: Uint32Array, cible: Mesh) {
  const neuf = new Int32Array(n).fill(-1);
  let k = 0;
  const j = new Uint32Array(ix.length);
  for (let i = 0; i < ix.length; i++) j[i] = neuf[ix[i]] < 0 ? (neuf[ix[i]] = k++) : neuf[ix[i]];
  const v = new VertexData();
  for (const [nom, { d, pas }] of sommets) {
    const q = new Float32Array(k * pas);
    for (let a = 0; a < n; a++)
      if (neuf[a] >= 0) for (let b = 0; b < pas; b++) q[neuf[a] * pas + b] = d[a * pas + b];
    v.set(q, nom);
  }
  v.indices = k < 65536 ? Uint16Array.from(j) : j;
  const alpha = cible.hasVertexAlpha;
  v.applyToMesh(cible);
  cible.hasVertexAlpha = alpha;
  // The box tells whether a model is in sight: a wrong one, and a whole farm vanishes.
  cible.refreshBoundingInfo();
  cible.computeWorldMatrix(true);
}
/**
 * `part`: share of the triangles to keep. `ecart`: how far the surface may move, as a share
 * of its size. When neat work cannot go that far (roofs made of loose tiles), and `brut` is
 * set, the shape alone is kept.
 */
export function simplifier(m: Mesh, part: number, ecart = 0.02, brut = false, cible = m) {
  const a = lire(m),
    p = a.sommets.get(VertexBuffer.PositionKind)!,
    nr = a.sommets.get(VertexBuffer.NormalKind),
    uv = a.sommets.get(VertexBuffer.UVKind),
    // Tints and baked shade live in the vertices: they count as much as the shape.
    co = a.sommets.get(VertexBuffer.ColorKind),
    but = Math.max(3, Math.floor((a.ix.length / 3) * part) * 3),
    pas = (nr ? 3 : 0) + (uv ? 2 : 0) + (co ? 3 : 0),
    at = new Float32Array(a.n * Math.max(1, pas));
  for (let i = 0; i < a.n; i++) {
    let k = i * pas;
    if (nr) for (let b = 0; b < 3; b++) at[k++] = nr.d[i * 3 + b];
    if (uv) for (let b = 0; b < 2; b++) at[k++] = uv.d[i * uv.pas + b];
    if (co) for (let b = 0; b < 3; b++) at[k++] = co.d[i * co.pas + b];
  }
  let ix = pas
    ? S.simplifyWithAttributes(
        a.ix, p.d, p.pas, at, pas,
        [...(nr ? [0.35, 0.35, 0.35] : []), ...(uv ? [0.12, 0.12] : []), ...(co ? [0.6, 0.6, 0.6] : [])],
        null, but, ecart, ["Prune"],
      )[0]
    : S.simplify(a.ix, p.d, p.pas, but, ecart, ["Prune"])[0];
  if (brut && ix.length > but * 1.6) ix = S.simplifySloppy(a.ix, p.d, p.pas, null, but, ecart * 4)[0];
  if (!ix.length) ix = a.ix;
  ecrire(a, ix, cible);
  return cible;
}
/** The same, as a new model; the first one stays whole. */
export function version(m: Mesh, part: number, ecart = 0.03, brut = false) {
  const q = jumeau(m);
  return part >= 1 ? copier(m, q) : simplifier(m, part, ecart, brut, q);
}
function jumeau(m: Mesh) {
  const q = new Mesh(m.name, m.getScene());
  q.material = m.material;
  q.receiveShadows = m.receiveShadows;
  q.hasVertexAlpha = m.hasVertexAlpha;
  q.sideOrientation = m.sideOrientation;
  q.isPickable = false;
  return q;
}
function copier(m: Mesh, q: Mesh) {
  const a = lire(m);
  ecrire(a, a.ix, q);
  return q;
}
/**
 * Leaves, blades and needles are loose pieces: a share of them goes, the others grow to
 * fill the gap. Seen from afar, the plant is the same.
 */
export function eclaircir(m: Mesh, part: number, gonfler = 0.85) {
  const a = lire(m),
    q = jumeau(m),
    p = a.sommets.get(VertexBuffer.PositionKind)!,
    pere = Int32Array.from({ length: a.n }, (_, i) => i),
    chef = (i: number) => {
      while (pere[i] !== i) i = pere[i] = pere[pere[i]];
      return i;
    };
  // Vertices split by their normals or their picture still belong together.
  const lieux = new Map<string, number>();
  for (let i = 0; i < a.n; i++) {
    const c = [0, 1, 2].map((b) => Math.round(p.d[i * p.pas + b] * 2e4)).join();
    const o = lieux.get(c);
    if (o === undefined) lieux.set(c, i);
    else pere[chef(i)] = chef(o);
  }
  for (let t = 0; t < a.ix.length; t += 3) {
    pere[chef(a.ix[t + 1])] = chef(a.ix[t]);
    pere[chef(a.ix[t + 2])] = chef(a.ix[t]);
  }
  const rang = new Map<number, number>(),
    centre = new Map<number, number[]>();
  for (let i = 0; i < a.n; i++) {
    const c = chef(i);
    if (!rang.has(c)) rang.set(c, rang.size);
    const o = centre.get(c) ?? [0, 0, 0, 0];
    for (let b = 0; b < 3; b++) o[b] += p.d[i * p.pas + b];
    o[3]++;
    centre.set(c, o);
  }
  // Golden ratio: what goes is spread over the whole plant.
  const garde = (c: number) => (rang.get(c)! * 0.618034) % 1 < part,
    k = 1 + (Math.sqrt(1 / part) - 1) * gonfler;
  for (let i = 0; i < a.n; i++) {
    const c = chef(i);
    if (!garde(c)) continue;
    const o = centre.get(c)!;
    for (let b = 0; b < 3; b++) {
      const g = o[b] / o[3];
      p.d[i * p.pas + b] = g + (p.d[i * p.pas + b] - g) * k;
    }
  }
  const ix: number[] = [];
  for (let t = 0; t < a.ix.length; t += 3) if (garde(chef(a.ix[t]))) ix.push(a.ix[t], a.ix[t + 1], a.ix[t + 2]);
  if (ix.length) ecrire(a, Uint32Array.from(ix), q);
  else copier(m, q);
  return q;
}
/** Never seen: only its shadow is. */
let mat: StandardMaterial | undefined;
function pleine(scene: Scene) {
  if (mat?.getScene() !== scene) {
    mat = new StandardMaterial("Silhouette", scene);
    // The far side of things casts it: what the sun lights never lies in its own shadow.
    mat.cullBackFaces = false;
    mat.disableLighting = true;
  }
  return mat!;
}
/** One plain volume for the sun: shadows need neither colours nor pictures. */
export function silhouette(nom: string, pieces: Mesh[], part: number, scene: Scene) {
  const p: number[] = [],
    ix: number[] = [];
  for (const m of pieces) {
    const d = m.getVerticesData(VertexBuffer.PositionKind)!,
      o = p.length / 3;
    for (let i = 0; i < d.length; i++) p.push(d[i]);
    for (const i of m.getIndices()!) ix.push(i + o);
  }
  // Without normals or pictures, twin vertices become one again.
  const vus = new Map<string, number>(),
    q: number[] = [],
    j = ix.map((i) => {
      const c = [0, 1, 2].map((b) => Math.round(p[i * 3 + b] * 500)).join();
      let k = vus.get(c);
      if (k === undefined) {
        vus.set(c, (k = q.length / 3));
        q.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      }
      return k;
    });
  const m = new Mesh(nom, scene),
    v = new VertexData();
  m.material = pleine(scene);
  m.sideOrientation = pieces[0].sideOrientation;
  v.positions = q;
  v.indices = j;
  v.applyToMesh(m);
  m.isPickable = false;
  if (part < 1) {
    const a = lire(m),
      but = Math.floor((a.ix.length / 3) * part) * 3;
    let r = S.simplify(a.ix, Float32Array.from(q), 3, but, 0.006, ["Prune"])[0];
    if (r.length > but * 4) r = S.simplifySloppy(a.ix, Float32Array.from(q), 3, null, but * 2, 0.02)[0];
    if (r.length) ecrire(a, r, m);
  }
  return m;
}
