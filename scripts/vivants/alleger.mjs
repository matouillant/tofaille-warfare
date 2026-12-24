/**
 * Second life of the creatures, once built: one skeleton each, plain equipment in a single
 * piece, a volume for the sun ("Ombre"), and a lighter set for phones.
 *   node alleger.mjs <source> <full> <light>
 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, quantize, simplify, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import fs from "fs";
import path from "path";

const [, , source, plein, leger] = process.argv;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const mul = (a, b) => {
  const r = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) r[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k];
  return r;
};
function inv(m) {
  const a = [0, 1, 2, 3].map((l) => [0, 1, 2, 3].map((c) => m[c * 4 + l]).concat([0, 1, 2, 3].map((c) => +(c === l))));
  for (let i = 0; i < 4; i++) {
    let p = i;
    for (let l = i; l < 4; l++) if (Math.abs(a[l][i]) > Math.abs(a[p][i])) p = l;
    [a[i], a[p]] = [a[p], a[i]];
    const d = a[i][i];
    a[i] = a[i].map((x) => x / d);
    for (let l = 0; l < 4; l++) if (l !== i) { const f = a[l][i]; a[l] = a[l].map((x, k) => x - f * a[i][k]); }
  }
  return [0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((l) => a[l][4 + c]));
}
const pt = (m, [x, y, z], w = 1) => [0, 1, 2].map((l) => m[l] * x + m[4 + l] * y + m[8 + l] * z + m[12 + l] * w);
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const COIFFE = /^(Chapeau|Casque|Visière|Casquette)/, TEINTES = /casque|gilet|cadre/;

async function refaire(f) {
  const doc = await io.read(path.join(source, f)), root = doc.getRoot(), buffer = root.listBuffers()[0];
  const taille = (n) => (n.getMesh()?.listPrimitives() ?? []).reduce((a, p) => a + p.getIndices().getCount(), 0);
  const noeuds = root.listNodes().filter((n) => n.getMesh()), corps = noeuds.filter((n) => n.getSkin()).sort((a, b) => taille(b) - taille(a))[0];
  if (!corps) return;
  const peau = corps.getSkin(), os = peau.listJoints(), mat = (s, j) => Array.from(s.getInverseBindMatrices().getElement(j, []));
  // Everything is brought back to real floats in the frame of the first joint set.
  const base = mat(peau, 0);
  const lire = (n) => {
    const s = n.getSkin();
    let M, rigide = -1;
    if (s) {
      M = mul(inv(base), mat(s, 0));
      for (let j = 1; j < os.length; j++) {
        const q = mul(inv(mat(peau, j)), mat(s, j));
        if (q.some((x, i) => Math.abs(x - M[i]) > 2e-3 * (1 + Math.abs(M[i])))) throw new Error(f + " " + n.getName() + " os " + j);
      }
    } else {
      rigide = os.indexOf(n.getParentNode());
      if (rigide < 0) return null;
      M = mul(inv(mat(peau, rigide)), n.getMatrix());
    }
    return n.getMesh().listPrimitives().map((p) => {
      const P = p.getAttribute("POSITION"), N = p.getAttribute("NORMAL"), T = p.getAttribute("TANGENT"), J = p.getAttribute("JOINTS_0"), W = p.getAttribute("WEIGHTS_0"), U = p.getAttribute("TEXCOORD_0"), C = p.getAttribute("COLOR_0");
      const o = { m: p.getMaterial(), nom: n.getName(), P: [], N: [], T: T ? [] : null, J: [], W: [], U: U ? [] : null, C: C ? [] : null, I: Array.from(p.getIndices().getArray()) };
      for (let i = 0; i < P.getCount(); i++) {
        o.P.push(...pt(M, P.getElement(i, [])));
        o.N.push(...unit(pt(M, N.getElement(i, []), 0)));
        if (T) { const t = T.getElement(i, []); o.T.push(...unit(pt(M, t, 0)), t[3]); }
        o.J.push(...(rigide < 0 ? J.getElement(i, []) : [rigide, 0, 0, 0]));
        o.W.push(...(rigide < 0 ? W.getElement(i, []) : [1, 0, 0, 0]));
        if (U) o.U.push(...U.getElement(i, []));
        if (C) o.C.push(...C.getElement(i, []).slice(0, 3), 1);
      }
      // A mirrored frame turns the faces round.
      const det = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]);
      if (det < 0) for (let i = 0; i < o.I.length; i += 3) [o.I[i + 1], o.I[i + 2]] = [o.I[i + 2], o.I[i + 1]];
      return o;
    });
  };
  const lots = [], uni = [], vides = [];
  for (const n of noeuds) {
    const l = lire(n);
    if (!l) { console.log("  laissé tel quel :", f, n.getName()); continue; }
    vides.push(n);
    for (const o of l) (o.m.getBaseColorTexture() || COIFFE.test(o.nom) || TEINTES.test(o.m.getName()) ? lots : uni).push(o);
  }
  const acc = (type, a, K) => doc.createAccessor().setType(type).setArray(new K(a)).setBuffer(buffer);
  const prim = (o, m) => {
    const p = doc.createPrimitive().setAttribute("POSITION", acc("VEC3", o.P, Float32Array)).setAttribute("JOINTS_0", acc("VEC4", o.J, Uint8Array)).setAttribute("WEIGHTS_0", acc("VEC4", o.W, Float32Array)).setIndices(acc("SCALAR", o.I, Uint32Array));
    if (o.N) p.setAttribute("NORMAL", acc("VEC3", o.N, Float32Array));
    if (o.T) p.setAttribute("TANGENT", acc("VEC4", o.T, Float32Array));
    if (o.U) p.setAttribute("TEXCOORD_0", acc("VEC2", o.U, Float32Array));
    if (o.C) p.setAttribute("COLOR_0", acc("VEC4", o.C, Float32Array));
    return p.setMaterial(m);
  };
  const joindre = (l, couleur) => {
    const o = { P: [], N: couleur ? [] : null, J: [], W: [], C: couleur ? [] : null, I: [] };
    for (const q of l) {
      const d = o.P.length / 3, c = q.m.getBaseColorFactor();
      for (const x of q.P) o.P.push(x);
      for (const x of q.J) o.J.push(x);
      for (const x of q.W) o.W.push(x);
      if (couleur) { for (const x of q.N) o.N.push(x); for (let i = 0; i < q.P.length / 3; i++) o.C.push(c[0], c[1], c[2], 1); }
      for (const i of q.I) o.I.push(i + d);
    }
    return o;
  };
  const scene = root.listScenes()[0], racine = corps.getParentNode();
  const ajouter = (nom, ps) => {
    const m = doc.createMesh(nom); ps.forEach((p) => m.addPrimitive(p));
    const n = doc.createNode(nom).setMesh(m).setSkin(peau); (racine ?? scene).addChild(n);
  };
  const ombre = joindre(lots.concat(uni).filter((o) => !/opacity|opacit/.test(o.m.getName())), false);
  const parNom = new Map();
  for (const o of lots) parNom.set(o.nom, [...(parNom.get(o.nom) ?? []), o]);
  // Pieces cut from the same cloth travel together.
  for (const [nom, l] of parNom) {
    if (COIFFE.test(nom)) continue;
    for (const [autre, k] of parNom) {
      if (autre === nom || COIFFE.test(autre)) continue;
      for (const o of [...k]) {
        const d = l.find((q) => q.m === o.m && !q.T === !o.T && !q.U === !o.U && !q.C === !o.C);
        if (!d) continue;
        const v = d.P.length / 3;
        for (const c of ["P", "N", "T", "J", "W", "U", "C"]) if (d[c]) for (const x of o[c]) d[c].push(x);
        for (const i of o.I) d.I.push(i + v);
        k.splice(k.indexOf(o), 1);
      }
    }
  }
  for (const [nom, l] of parNom) if (l.length) ajouter(nom, l.map((o) => prim(o, o.m)));
  if (uni.length) ajouter("Équipement", [prim(joindre(uni, true), doc.createMaterial(f.replace(".glb", "") + " équipement").setRoughnessFactor(0.6).setMetallicFactor(0.05).setDoubleSided(true))]);
  const mo = doc.createMaterial("Ombre");
  ajouter("Ombre", [prim(ombre, mo)]);
  for (const n of vides) n.dispose();
  await doc.transform(prune({ keepAttributes: true }), weld());
  // The volume for the sun only keeps its outline.
  const po = root.listMeshes().find((m) => m.getName() === "Ombre").listPrimitives()[0];
  {
    const P = po.getAttribute("POSITION").getArray(), I = Uint32Array.from(po.getIndices().getArray());
    let [r] = MeshoptSimplifier.simplify(I, P, 3, 1100 * 3, 0.03, ["Prune"]);
    if (r.length > 1700 * 3) [r] = MeshoptSimplifier.simplifySloppy(I, P, 3, null, 1300 * 3, 0.05);
    const u = new Map(), J = po.getAttribute("JOINTS_0"), W = po.getAttribute("WEIGHTS_0"), q = { P: [], J: [], W: [], I: [] };
    for (const i of r) {
      if (!u.has(i)) { u.set(i, u.size); q.P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); q.J.push(...J.getElement(i, [])); q.W.push(...W.getElement(i, [])); }
      q.I.push(u.get(i));
    }
    const m = root.listMeshes().find((x) => x.getName() === "Ombre"); po.dispose(); m.addPrimitive(prim(q, mo));
  }
  const compte = () => root.listMeshes().map((m) => m.getName() + ":" + m.listPrimitives().map((p) => p.getIndices().getCount() / 3)).join(" ");
  const serrer = [dedup(), prune({ keepAttributes: true }), quantize({ pattern: /^(TEXCOORD_0|NORMAL|TANGENT|WEIGHTS_0|COLOR_0)$/ })];
  const copie = await io.readBinary(await io.writeBinary(doc));
  await doc.transform(...serrer);
  await io.write(path.join(plein, f), doc);
  console.log(f, "squelettes", root.listSkins().length, compte());
  // Phones: a third of the triangles, smaller pictures.
  const total = copie.getRoot().listMeshes().filter((m) => m.getName() !== "Ombre").reduce((a, m) => a + m.listPrimitives().reduce((b, p) => b + p.getIndices().getCount() / 3, 0), 0);
  for (const m of copie.getRoot().listMeshes()) {
    if (m.getName() === "Ombre") continue;
    for (const p of m.listPrimitives()) {
      const n = p.getIndices().getCount() / 3, tete = /head/.test(p.getMaterial().getName());
      const but = Math.min(n, Math.max(60, Math.round(n * Math.min(1, (3600 / total) * (tete ? 1.25 : 1)))));
      const P = Float32Array.from(p.getAttribute("POSITION").getArray()), N = p.getAttribute("NORMAL"), at = new Float32Array(P.length);
      for (let i = 0; i < P.length / 3; i++) at.set(N.getElement(i, []), i * 3);
      const [r] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(p.getIndices().getArray()), P, 3, at, 3, [0.4, 0.4, 0.4], null, but * 3, 0.03, ["Prune"]);
      p.setIndices(copie.createAccessor().setType("SCALAR").setArray(r).setBuffer(copie.getRoot().listBuffers()[0]));
      // Bump maps are not used on phones.
      p.setAttribute("TANGENT", null);
    }
  }
  for (const m of copie.getRoot().listMaterials()) {
    m.setOcclusionTexture(null);
    if (!m.getMetallicRoughnessTexture() || /helmet|casque/.test(m.getName())) continue;
    // Without its picture, the factor would turn cloth into metal.
    m.setMetallicRoughnessTexture(null).setMetallicFactor(0).setRoughnessFactor(/head/.test(m.getName()) ? 0.62 : 0.85);
  }
  await copie.transform(...serrer.slice(0, 2), weld({ overwrite: true }), textureCompress({ encoder: sharp, targetFormat: "webp", resize: [512, 512], quality: 82 }), quantize({ pattern: /^(TEXCOORD_0|NORMAL|WEIGHTS_0|COLOR_0)$/ }));
  // Vertices left aside by the simplification.
  for (const p of copie.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
    const I = p.getIndices().getArray(), u = new Map(), K = p.listSemantics();
    const ix = Array.from(I, (i) => { if (!u.has(i)) u.set(i, u.size); return u.get(i); });
    for (const k of K) {
      const a = p.getAttribute(k), T = a.getArray().constructor, e = a.getElementSize(), d = new T(u.size * e), s = a.getArray();
      for (const [i, j] of u) for (let c = 0; c < e; c++) d[j * e + c] = s[i * e + c];
      p.setAttribute(k, a.clone().setArray(d));
    }
    p.setIndices(p.getIndices().clone().setArray(Uint16Array.from(ix)));
  }
  await copie.transform(prune({ keepAttributes: true }));
  await io.write(path.join(leger, f), copie);
  const ko = (d) => Math.round(fs.statSync(path.join(d, f)).size / 1024);
  console.log("   octets", ko(source), "→", ko(plein), "/", ko(leger), "ko ; téléphone", copie.getRoot().listMeshes().reduce((a, m) => a + (m.getName() === "Ombre" ? 0 : m.listPrimitives().reduce((b, p) => b + p.getIndices().getCount() / 3, 0)), 0));
}
for (const d of [plein, leger]) fs.mkdirSync(d, { recursive: true });
for (const f of fs.readdirSync(source).filter((x) => /\.glb$/.test(x) && !/bras|vivres/.test(x)).sort()) await refaire(f);
