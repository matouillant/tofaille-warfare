import {
  BoundingInfo,
  Color3,
  Mesh,
  MorphTarget,
  MorphTargetManager,
  PBRMaterial,
  Vector3,
  VertexData,
  type AbstractMesh,
} from "@babylonjs/core";
import { articulation } from "./sons";

// Bind pose of each rig, in the coordinates of the quantized GLB. The nose is
// the vertical reference, with a different scale on the cyclist's smaller head.
const nez: Record<string, number> = {
  marcaire: 0.836,
  lanceur: 0.817,
  bucheron: 0.784,
  traileur: 0.826,
  dossard24: 0.827,
  vtt: 0.828,
};
const gauss = (u: number) => Math.exp(-u * u);
const borne = (x: number) => Math.max(0, Math.min(1, x));

/** Sculpt the original once, before Babylon creates the skeleton instances. */
export function sculpter(m: Mesh, role: string) {
  const mat = m.material;
  if (!(mat instanceof PBRMaterial)) return;
  if (mat.name === "feutre") {
    // Broad, turned brim, narrower crown and a shallow pinch in the felt.
    const v = Float32Array.from(m.getVerticesData("position")!);
    for (let i = 0; i < v.length; i += 3) {
      const x = v[i],
        y = v[i + 1],
        z = v[i + 2];
      const bord = borne((Math.hypot(x, z * 0.84) - 0.108) / 0.078);
      v[i] *= 1 + 0.14 * bord;
      v[i + 1] +=
        bord * (0.013 * Math.sin(13 * x) - (0.011 * z) / 0.2) -
        0.018 * gauss(x / 0.045) * borne((y - 1.024) / 0.046);
    }
    m.setVerticesData("position", v);
    mat.roughness = 0.97;
  }
  if (!mat.name.endsWith(" head") || !nez[role]) return;
  mat.specularIntensity = 0.56;
  mat.directIntensity = 1.02;
  if (role !== "marcaire") return;
  const v = Float32Array.from(m.getVerticesData("position")!);
  for (let i = 0; i < v.length; i += 3) {
    const x = Math.abs(v[i]),
      y = v[i + 1],
      front = borne((v[i + 2] - 0.067) / 0.04);
    // Fuller nose, smile at the corners, raised cheeks and a softer jaw.
    const nez = front * gauss((y - 0.835) / 0.021) * gauss(x / 0.023);
    v[i + 2] += 0.009 * nez + 0.003 * front * gauss((x - 0.043) / 0.024) * gauss((y - 0.843) / 0.031);
    v[i] += 0.002 * Math.sign(v[i]) * nez;
    v[i + 1] += front * (0.009 * gauss((x - 0.033) / 0.016) * gauss((y - 0.794) / 0.02) - 0.003 * nez);
    v[i] *= 1 - 0.065 * gauss((y - 0.764) / 0.037);
  }
  m.setVerticesData("position", v);
}

/** Swept tapered locks following the curve of the lip, in the head's bind space.
 * All strands share one draw, skeleton and material. */
function bacchantes(head: Mesh, leger: boolean) {
  const scene = head.getScene(),
    m = new Mesh("Moustache du marcaire", scene);
  m.parent = head;
  m.skeleton = head.skeleton;
  const os = head.skeleton!.bones.find((b) => b.name === "Bip01 Head")?.getIndex() ?? 11;
  const p: number[] = [],
    n: number[] = [],
    co: number[] = [],
    ix: number[] = [],
    j: number[] = [],
    w: number[] = [];
  const pas = leger ? 7 : 16,
    cotes = leger ? 4 : 6;
  for (const s of [-1, 1])
    for (let k = 0; k < (leger ? 1 : 24); k++) {
      const a = 2.4 * k,
        r = k ? 0.003 + 0.0038 * ((k % 5) / 4) : 0;
      const couleur = k ? 0.29 + 0.23 * Math.sin(k * 17) ** 2 : 0.23;
      const centre = (u: number) => {
        const t = u * (1 - 0.12 * Math.sin(k * 19) ** 2),
          courbe = t * t;
        return new Vector3(
          s * (0.0003 + 0.07 * t - 0.014 * t ** 6),
          0.815 - 0.012 * Math.sin(Math.PI * t * 0.94) + 0.024 * t ** 5 + r * Math.cos(a + t) * (1 - 0.68 * t),
          0.122 + 0.009 * Math.sin(t * 4.5) - 0.021 * courbe + r * Math.sin(a + t) * (1 - 0.62 * t),
        );
      };
      for (let l = 0; l <= pas; l++) {
        const t = l / pas,
          c = centre(t),
          dir = centre(t + 0.001)
            .subtract(centre(t - 0.001))
            .normalize();
        const h = Vector3.Cross(dir, Vector3.Forward()).normalize(),
          v = Vector3.Cross(dir, h);
        const ep = (k ? 0.00115 : 0.009) * (1 - 0.97 * t ** 1.5);
        for (let f = 0; f < cotes; f++) {
          const angle = (2 * Math.PI * f) / cotes,
            normale = h.scale(Math.cos(angle)).add(v.scale(Math.sin(angle)));
          const point = c.add(normale.scale(ep)),
            id = p.length / 3;
          p.push(point.x, point.y, point.z);
          n.push(normale.x, normale.y, normale.z);
          co.push(couleur * 1.12, couleur * 0.88, couleur * 0.66, 1);
          j.push(os, 0, 0, 0);
          w.push(1, 0, 0, 0);
          const next = id + 1 - (f === cotes - 1 ? cotes : 0);
          if (l) ix.push(id - cotes, id, next, next, next - cotes, id - cotes);
        }
      }
    }
  const d = new VertexData();
  d.positions = p;
  d.indices = ix;
  d.normals = n;
  d.colors = co;
  d.matricesIndices = j;
  d.matricesWeights = w;
  d.applyToMesh(m);
  // Skinning lifts the bind pose by about a metre. Cover the full motion, including falls.
  m.setBoundingInfo(new BoundingInfo(new Vector3(-1.9, -0.35, -1.9), new Vector3(1.9, 2.4, 1.9)));
  const fibre = new PBRMaterial("Poils poivre et sel", scene);
  fibre.metallic = 0;
  fibre.roughness = 0.87;
  fibre.backFaceCulling = false;
  fibre.albedoColor = Color3.White();
  m.material = fibre;
  m.receiveShadows = true;
  m.isPickable = false;
  return () => {
    m.dispose();
    fibre.dispose();
  };
}

type Formes = { levres: Float32Array; yeux: Float32Array; sourcils: Float32Array };
const cache = new WeakMap<object, Formes>();
function modeler(m: Mesh, hauteur: number) {
  const cle = m.geometry!,
    deja = cache.get(cle);
  if (deja) return deja;
  const base = m.getVerticesData("position")!;
  const levres = Float32Array.from(base),
    yeux = levres.slice(),
    sourcils = levres.slice();
  for (let i = 0; i < base.length; i += 3) {
    const x = Math.abs(base[i]),
      y = base[i + 1] - hauteur,
      z = base[i + 2];
    const face = borne((z - 0.024) / 0.044);
    if (!face) continue;
    const machoire = face * gauss(x / 0.059) * borne((-y - 0.034) / 0.014) * borne((y + 0.165) / 0.065);
    levres[i + 1] -= machoire * 0.015;
    levres[i + 2] -= machoire * 0.004;
    const dy = y - 0.038;
    yeux[i + 1] -= face * gauss((x - 0.034) / 0.021) * gauss(dy / 0.014) * dy * 1.35;
    sourcils[i + 1] += face * gauss((y - 0.057) / 0.013) * gauss((x - 0.022) / 0.026) * -0.007;
  }
  const f = { levres, yeux, sourcils };
  cache.set(cle, f);
  return f;
}
export function portrait(parts: AbstractMesh[], role: string, leger: boolean) {
  if (!nez[role]) return;
  const m = parts.find((m) => m.material?.name.endsWith(" head"));
  if (!(m instanceof Mesh)) return;
  const retirer = role === "marcaire" ? bacchantes(m, leger) : undefined;
  if (leger) return { dispose: retirer };
  const scene = m.getScene(),
    manager = new MorphTargetManager(scene);
  manager.optimizeInfluencers = false;
  const formes = modeler(m, nez[role]);
  const cibles = Object.entries(formes).map(([nom, data]) => {
    const t = new MorphTarget(nom, 0, scene);
    t.setPositions(data);
    manager.addTarget(t);
    return t;
  });
  m.morphTargetManager = manager;
  const periode = 2.8 + Math.random() * 1.9;
  let temps = Math.random() * periode;
  return {
    animer(dt: number, place: Vector3, choc: number, attaque: boolean, mort: boolean) {
      temps += dt;
      if (Vector3.DistanceSquared(scene.activeCamera!.position, place) > 18 ** 2) return;
      const cligne = Math.max(0, 1 - Math.abs((temps % periode) - 0.09) / 0.09);
      cibles[0].influence = mort ? 0.2 : Math.max(articulation(place), Math.min(1, choc) * 0.52);
      cibles[1].influence = mort ? 1 : Math.max(cligne, Math.min(1, choc * 0.6));
      cibles[2].influence = mort ? 0 : Math.min(1, choc + (attaque ? 0.88 : 0.12));
    },
    dispose() {
      retirer?.();
      m.morphTargetManager = null;
      manager.dispose();
    },
  };
}
