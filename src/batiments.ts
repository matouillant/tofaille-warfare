import { actif } from "./cave";
import { silhouette, simplifier, version } from "./alleger";
import type { Peuplement } from "./peuplement";
import { compter, essouffle, souffler } from "./souffle";
import {
  Color3,
  Material,
  Mesh,
  MeshoptCompression,
  PBRMaterial,
  Scene,
  SceneLoader,
  Texture,
  TransformNode,
  AbstractMesh,
} from "@babylonjs/core";
const base = import.meta.env.BASE_URL,
  assets = base + "assets/";
MeshoptCompression.Configuration.decoder.url = actif(base + "meshopt_decoder.js");

type Fiche = {
  image?: string;
  relief?: string; // normal map
  force?: number;
  arm?: string; // occlusion, roughness, metalness
  ton?: [number, number, number];
  rugosite?: number;
  metal?: number;
  eclat?: [number, number, number]; // emissive
  alpha?: number;
  ambiance?: number;
};
/** Materials by the name they carry in the models. Vertex colours hold tint and contact shading. */
const fiches: Record<string, Fiche> = {
  crepi: { image: "crepi", relief: "crepi_normal", force: 0.9, rugosite: 0.95 },
  gres: { image: "gres", relief: "gres_normal", force: 1, rugosite: 0.9 },
  bardage: { image: "bardage", relief: "bardage_normal", force: 0.9, arm: "bardage_arm" },
  poutre: { image: "bardage", relief: "bardage_normal", force: 0.9, ton: [0.72, 0.66, 0.6], rugosite: 0.86 },
  planches: { image: "planches", relief: "planches_normal", force: 0.8, rugosite: 0.88 },
  porte: { image: "planches", relief: "planches_normal", force: 0.8, ton: [0.5, 0.36, 0.24], rugosite: 0.7 },
  bois_gris: { image: "planches", relief: "planches_normal", force: 1, ton: [0.62, 0.6, 0.57], rugosite: 0.93 },
  volet: { image: "peint", relief: "planches_normal", force: 0.45, ton: [0.105, 0.2, 0.15], rugosite: 0.62 },
  menuiserie: { image: "peint", ton: [0.68, 0.63, 0.53], rugosite: 0.55 },
  bout: { image: "bout", rugosite: 0.9 },
  table: { image: "table", ton: [1.5, 1.4, 1.25], rugosite: 0.55 },
  parquet: { image: "parquet", rugosite: 0.6 },
  tuiles: { image: "../roof_tiles_14_diff", relief: "../roof_tiles_14_normal", force: 0.9, ton: [1.15, 1.02, 0.95], rugosite: 0.88 },
  paves: { image: "paves", relief: "paves_normal", force: 1, rugosite: 0.85 },
  ecorce: { image: "../foret/ecorce", relief: "../foret/ecorce_normal", force: 1, rugosite: 0.96 },
  enseigne: { image: "enseigne", rugosite: 0.6 },
  plante: { rugosite: 0.65, ambiance: 0.7 },
  uni: { rugosite: 0.55, ton: [0.5, 0.48, 0.44] },
  croute: { rugosite: 0.62 },
  pate: { ton: [0.78, 0.5, 0.21], rugosite: 0.55 },
  fruit: { rugosite: 0.28 },
  ombre: { ton: [0.012, 0.01, 0.008], rugosite: 1, ambiance: 0.2 },
  fer: { ton: [0.04, 0.036, 0.032], rugosite: 0.62, metal: 0.4 },
  acier: { ton: [0.33, 0.31, 0.29], rugosite: 0.46, metal: 0.9 },
  zinc: { ton: [0.33, 0.35, 0.36], rugosite: 0.45, metal: 0.75 },
  roche: { image: "../mossy_rock_diff", relief: "../mossy_rock_normal", force: 1, ton: [1.35, 1.3, 1.2], rugosite: 0.9 },
  panneau: { image: "panneau", rugosite: 0.7 },
  peint_blanc: { image: "peint", ton: [0.74, 0.72, 0.66], rugosite: 0.75 },
  peint_rouge: { image: "peint", ton: [0.5, 0.03, 0.022], rugosite: 0.7 },
  vitre: { ton: [0.02, 0.025, 0.028], rugosite: 0.06, alpha: 0.42, ambiance: 1.5 },
  lumiere: { ton: [0.9, 0.6, 0.3], eclat: [2.6, 1.35, 0.42], rugosite: 1 },
  braise: { ton: [0.12, 0.04, 0.02], eclat: [1.7, 0.36, 0.05], rugosite: 1 },
};
const matieres = new Map<string, PBRMaterial>();
/** Compass of texture formats: the older scans are JPEG files. */
const fichier = (n: string) =>
  assets + "batiments/" + n + (/^\.\.\/[^/]+$/.test(n) ? ".jpg" : ".webp");

export function matiere(nom: string, scene: Scene, leger: boolean) {
  const deja = matieres.get(nom);
  if (deja) return deja;
  const f = fiches[nom] ?? {},
    m = new PBRMaterial(nom, scene);
  const image = (n: string, couleur: boolean) => {
    const t = new Texture(fichier(n), scene, false, false);
    t.gammaSpace = couleur;
    t.anisotropicFilteringLevel = leger ? 2 : 8;
    return t;
  };
  if (f.image) m.albedoTexture = image(f.image, true);
  if (f.relief && (!leger || /^(bardage|planches|poutre|porte)$/.test(nom))) {
    m.bumpTexture = image(f.relief, false);
    m.bumpTexture.level = f.force ?? 1;
  }
  m.metallic = f.metal ?? 0;
  m.roughness = f.rugosite ?? 0.9;
  if (f.arm && !leger) {
    m.metallicTexture = image(f.arm, false);
    m.useRoughnessFromMetallicTextureAlpha = false;
    m.useRoughnessFromMetallicTextureGreen = true;
    m.useMetallnessFromMetallicTextureBlue = false;
    m.roughness = 1;
  }
  // Vertex colours are stored at half scale so that boards can also be lighter than the scan.
  const [r, v, b] = f.ton ?? [1, 1, 1];
  m.albedoColor = new Color3(r * 2, v * 2, b * 2);
  m.environmentIntensity = f.ambiance ?? 1;
  if (f.eclat) m.emissiveColor = new Color3(...f.eclat);
  if (f.alpha) {
    m.alpha = f.alpha;
    m.backFaceCulling = false;
    m.useRadianceOverAlpha = true;
  }
  matieres.set(nom, m);
  return m;
}

const opaque = (m: Mesh) => !/ (vitre|lumiere|braise|enseigne|paves|parquet)$/.test(m.name);
/** On a phone, what small things may keep of their triangles. */
const part = (type: string, n: number) =>
  n < 150 ? 1 : ({ tuiles: 0.2, fruit: 0.1, plante: 0.35, gres: 0.3, fer: 0.35, roche: 0.4 } as Record<string, number>)[type] ?? 0.45;
/** Loads one model; its meshes are named after their materials. */
export async function batir(
  scene: Scene,
  nom: string,
  leger: boolean,
  ombre?: (m: Mesh) => void,
) {
  const { meshes } = await compter(
    SceneLoader.ImportMeshAsync("", assets + "batiments/", nom + ".glb", scene),
  );
  const racine = new TransformNode(nom, scene),
    pieces: Mesh[] = [];
  for (const m of meshes) {
    if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
    await souffler();
    m.computeWorldMatrix(true);
    m.bakeCurrentTransformIntoVertices();
    m.flipFaces(false);
    m.sideOrientation = Material.CounterClockWiseSideOrientation;
    m.refreshBoundingInfo(); // quantized models start with a unit box
    m.hasVertexAlpha = false; // four-channel colours, but opaque
    m.parent = racine;
    m.position.setAll(0);
    m.rotationQuaternion = null;
    m.rotation.setAll(0);
    m.scaling.setAll(1);
    const type = m.name.replace(/[_.]?\d+$/, "");
    m.material?.dispose();
    m.material = matiere(type, scene, leger);
    m.name = nom + " · " + type;
    m.isPickable = false;
    m.receiveShadows = true;
    if (leger) simplifier(m, part(type, m.getTotalIndices() / 3), 0.012, type === "tuiles");
    pieces.push(m);
  }
  meshes[0].dispose(true);
  if (ombre) {
    // One volume for the sun, instead of a dozen pieces.
    await souffler();
    const v = silhouette(nom, pieces.filter(opaque), leger ? 0.3 : 1, scene);
    v.name = "Silhouette";
    v.parent = racine;
    v.layerMask = 0;
    ombre(v);
  }
  return { racine, pieces };
}

export type Pose = { x: number; y: number; z: number; ry?: number; k?: number };
/** Many copies of one model. */
export async function semer(
  scene: Scene,
  nom: string,
  poses: Pose[],
  leger: boolean,
  ombre?: (m: AbstractMesh) => void,
  /** Stones: scattered in numbers, they are drawn together. */
  foule?: Peuplement,
) {
  const { racine, pieces } = await batir(scene, nom, leger);
  if (foule && poses.length > 5) {
    const planter = foule.espece({
      nom: pieces[0].name,
      nommee: true,
      dur: true,
      maille: 10,
      etages: [
        { jusque: leger ? 12 : 30, pieces },
        { jusque: 400, pieces: pieces.map((m) => version(m, 0.3, 0.1)) },
      ],
      ombre: ombre && [silhouette(nom, pieces, 0.3, scene)],
    });
    for (const { x, y, z, ry = 0, k = 1 } of poses) planter(x, y, z, k, ry);
    return;
  }
  const volume = ombre && silhouette(nom, pieces.filter(opaque), leger ? 0.3 : 1, scene);
  if (volume) volume.name = "Silhouette";
  for (const source of volume ? [...pieces, volume] : pieces) {
    source.isVisible = false;
    for (const { x, y, z, ry = 0, k = 1 } of poses) {
      if (essouffle()) await souffler();
      const m = source.createInstance(source.name);
      m.isVisible = true;
      m.isPickable = false;
      m.position.set(x, y, z);
      m.rotation.y = ry;
      m.scaling.setAll(k);
      m.freezeWorldMatrix();
      if (source === volume) {
        m.layerMask = 0;
        ombre!(m);
      }
    }
  }
  racine.setEnabled(true);
}
