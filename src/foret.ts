import { compter, essouffle, souffler } from "./souffle";
import {
  Color3,
  MaterialPluginBase,
  Mesh,
  PBRMaterial,
  Scene,
  SceneLoader,
  ShaderLanguage,
  Texture,
  UniformBuffer,
  VertexData,
} from "@babylonjs/core";
import { mill, mountain, terrain } from "./maps";
import { eclaircir, silhouette, version } from "./alleger";
import { heure, passage } from "./nuages";
import type { Peuplement } from "./peuplement";
const assets = import.meta.env.BASE_URL + "assets/";
const TAILLE = 2048; // of the foliage sheet, in pixels
/** Direction the sunlight travels; the same as the light of the scene. */
const SOLEIL = [-0.7382, -0.6152, 0.2768];

/** Foliage: keeps its density in the distance, glows against the light, moves with the wind. */
export class Rameaux extends MaterialPluginBase {
  temps = 0;
  constructor(material: PBRMaterial) {
    super(material, "Rameaux", 160, {}, true, true);
    material.getScene().onBeforeRenderObservable.add(() => {
      this.temps = heure();
    });
  }
  isCompatible() {
    return true;
  }
  getUniforms() {
    return {
      ubo: [{ name: "vent", size: 1, type: "float" }],
      vertex: "uniform float vent;",
      fragment: "uniform float vent;",
    };
  }
  bindForSubMesh(b: UniformBuffer) {
    b.updateFloat("vent", this.temps);
  }
  getCustomCode(stage: string, lang?: ShaderLanguage): Record<string, string> | null {
    const gpu = lang === ShaderLanguage.WGSL,
      f = (x: number) => x.toFixed(4);
    if (stage === "vertex") {
      const t = gpu ? "uniforms.vent" : "vent",
        uv = gpu ? "vertexInputs.position" : "position",
        l = gpu ? "let" : "float";
      return {
        CUSTOM_VERTEX_UPDATE_WORLDPOS: `
          ${l} houle = sin(${t}*0.83 + worldPos.x*0.09 + worldPos.z*0.07)*0.6 + 0.4*sin(${t}*2.1 + worldPos.x*0.31);
          ${l} fremit = sin(${t}*4.3 + worldPos.x*1.7 + worldPos.y*2.3 + worldPos.z*1.3);
          ${l} prise = ${uv}.y*${f(0.0062)};
          worldPos.x += (houle*prise + fremit*${f(0.011)});
          worldPos.z += (houle*prise*0.55 + fremit*${f(0.008)});
        `,
      };
    }
    if (stage !== "fragment") return null;
    const uv = gpu ? "fragmentInputs.vMainUV1" : "vMainUV1",
      v3 = gpu ? "vec3f" : "vec3",
      dx = gpu ? "dpdx" : "dFdx",
      dy = gpu ? "dpdy" : "dFdy",
      l = gpu ? "let" : "float",
      lv = gpu ? "let" : "vec2";
    return {
      // Thin needles fade out of the mip levels: give the lost coverage back.
      CUSTOM_FRAGMENT_UPDATE_ALPHA: `
        ${lv} pasx = ${dx}(${uv})*${f(TAILLE)};
        ${lv} pasy = ${dy}(${uv})*${f(TAILLE)};
        ${l} niveau = max(0.0, 0.5*log2(max(dot(pasx,pasx), dot(pasy,pasy))));
        alpha = alpha*(1.0 + niveau*0.115);
        if (alpha < 0.47) { discard; }
        alpha = 1.0;
        // The scanned needles are nearly black up close: keep some green in the shade.
        surfaceAlbedo = max(surfaceAlbedo, ${v3}(0.024, 0.040, 0.013));
      `,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `${passage(gpu ? "fragmentInputs.vPositionW" : "vPositionW", gpu ? "uniforms.vent" : "vent", gpu)}
        ${l} aiguilles = sin(${gpu?"fragmentInputs.vPositionW":"vPositionW"}.x*.295+${gpu?"fragmentInputs.vPositionW":"vPositionW"}.z*.18);
        surfaceAlbedo = surfaceAlbedo*nuage*${v3}(.93+aiguilles*.092,.96+aiguilles*.044,.89-aiguilles*.084);
      `,
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
        ${l} contre = max(0.0, dot(viewDirectionW, ${v3}(${SOLEIL.map(f)})));
        finalEmissive = finalEmissive + surfaceAlbedo*${v3}(1.0,0.93,0.55)*(0.10 + 1.15*contre*contre);
      `,
    };
  }
}

/** The painted firs of the horizon step aside when the player walks up to them. */
class Horizon extends MaterialPluginBase {
  constructor(material: PBRMaterial) {
    super(material, "Horizon", 165, {}, true, true);
  }
  isCompatible() {
    return true;
  }
  getCustomCode(stage: string, lang?: ShaderLanguage): Record<string, string> | null {
    if (stage !== "fragment") return null;
    const gpu = lang === ShaderLanguage.WGSL,
      lieu = gpu ? "fragmentInputs.vPositionW" : "vPositionW",
      oeil = gpu ? "scene.vEyePosition" : "vEyePosition",
      l = gpu ? "let" : "float";
    return {
      CUSTOM_FRAGMENT_UPDATE_ALPHA: `
        ${l} recul = distance(${lieu}.xz, ${oeil}.xz);
        ${l} grain = fract(sin(dot(floor(${lieu}.xy*9.0) + floor(${lieu}.zz*9.0), ${gpu ? "vec2f" : "vec2"}(12.9898, 78.233)))*43758.5453);
        if (recul < 28.0 + 21.0*grain) { discard; }
      `,
    };
  }
}

type Tirage = (a: number, b: number) => number;
export type Plantation = {
  tirage: (graine: number) => Tirage;
  libre: (x: number, z: number, marge: number) => boolean;
  tronc: (x: number, z: number, r: number, y: number, h: number) => void;
  leger: boolean; // software rendering or phone
  logiciel: boolean;
};
const essences = {
  vieux: { h: 20, r: 0.34 },
  foret: { h: 23, r: 0.3 },
  jeune: { h: 6, r: 0.085 },
};
type Essence = keyof typeof essences;

export async function planter(scene: Scene, foule: Peuplement, p: Plantation) {
  const image = (n: string, couleur = true) => {
    const t = new Texture(assets + "foret/" + n, scene, false, false);
    t.gammaSpace = couleur;
    t.anisotropicFilteringLevel = p.leger ? 2 : 8;
    return t;
  };
  const { meshes } = await compter(
    SceneLoader.ImportMeshAsync("", assets + "foret/", "sapins.glb", scene),
  );
  const ecorce = new PBRMaterial("pine bark", scene);
  ecorce.albedoTexture = image("ecorce.webp");
  if (!p.leger) ecorce.bumpTexture = image("ecorce_normal.webp", false);
  ecorce.metallic = 0;
  ecorce.roughness = 0.94;
  ecorce.environmentIntensity = 0.55;
  const feuilles = new PBRMaterial("Aiguilles", scene);
  feuilles.albedoTexture = image("rameaux.webp");
  feuilles.albedoTexture.hasAlpha = true;
  feuilles.useAlphaFromAlbedoTexture = true;
  feuilles.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST;
  feuilles.alphaCutOff = 0.02; // the plugin decides
  if (!p.leger) {
    feuilles.bumpTexture = image("rameaux_normal.webp", false);
    feuilles.bumpTexture.level = 0.75;
  }
  feuilles.albedoColor = new Color3(0.98, 1.0, 0.86);
  feuilles.metallic = 0;
  feuilles.roughness = 0.82;
  feuilles.metallicF0Factor = 0.3;
  feuilles.environmentIntensity = 1.15;
  feuilles.backFaceCulling = false;
  feuilles.twoSidedLighting = false;
  new Rameaux(feuilles);
  const modele = new Map<string, Mesh>();
  for (const m of meshes) {
    if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
    await souffler();
    m.computeWorldMatrix(true);
    m.bakeCurrentTransformIntoVertices();
    m.refreshBoundingInfo();
    m.hasVertexAlpha = false;
    // The shade baked inside the branches comes on top of the real shadows.
    const teintes = m.name.endsWith("feuilles") && m.getVerticesData("color");
    if (teintes)
      m.setVerticesData("color", Array.from(teintes, (c, i) => (i % 4 < 3 ? 0.29 + 0.71 * c : c)));
    m.parent = null;
    m.position.setAll(0);
    m.rotationQuaternion = null;
    m.rotation.setAll(0);
    m.scaling.setAll(1);
    m.material?.dispose();
    m.material = m.name.endsWith("tronc") ? ecorce : feuilles;
    m.setEnabled(false);
    m.isPickable = false;
    m.receiveShadows = true;
    modele.set(m.name, m);
  }
  meshes[0].dispose(true);
  // Three distances for every fir; the sun is content with the plainest.
  const especes = Object.fromEntries(
    (Object.keys(essences) as Essence[]).map((e) => {
      const petit = e === "jeune" ? 0.7 : 1,
        [tronc0, tronc1, bras0, bras1] = ["0_tronc", "1_tronc", "0_feuilles", "1_feuilles"].map((n) => modele.get(e + n)!),
        etage = (d: number, m: Mesh) => ({ jusque: d * petit, pieces: [m] });
      return [
        e,
        [
          foule.espece({
            nom: "Épicéa",
            souple: "sapins",
            dur: true,
            etages: p.leger
              ? [etage(22, version(tronc1, 0.6, 0.02)), etage(1e4, version(tronc1, 0.25, 0.1))]
              : [etage(40, version(tronc0, 1)), etage(1e4, version(tronc1, 1))],
            ombre: [silhouette("Tronc", [tronc1], 0.4, scene)],
          }),
          foule.espece({
            nom: "Branches",
            souple: "sapins",
            etages: p.leger
              ? [
                  etage(9, version(bras0, 1)),
                  etage(30, version(bras1, 1)),
                  etage(1e4, eclaircir(bras1, 0.45, 0.8)),
                ]
              : [etage(46, version(bras0, 1)), etage(1e4, version(bras1, 1))],
            ombre: [eclaircir(bras1, p.leger ? .34 : .67, .81)],
          }),
        ],
      ];
    }),
  ) as Record<Essence, ReturnType<Peuplement["espece"]>[]>;
  const arbre = (e: Essence, x: number, z: number, h: number, rot: number) => {
    const { h: H, r } = essences[e],
      k = h / H,
      y = terrain(x, z) - 0.1 * k;
    for (const planter of especes[e]) planter(x, y, z, k, rot);
    p.tronc(x, z, r * k, y, h);
  };
  // The edge of the clearing, then the forest itself, denser with distance.
  const t = p.tirage(833);
  const poses: [number, number, number][] = [];
  const total = p.leger ? 300 : 460;
  for (let i = 0; i < total; i++) {
    if (essouffle()) await souffler();
    const a = t(0, 6.283),
      r = i < total * 0.72 ? t(29, 92) : t(70, 150),
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      jeune = i % 5 === 0,
      ecart = jeune ? 1.6 : 2.9;
    if (
      !p.libre(x, z, 0.9) ||
      (Math.abs(x) < 4 && z < 4 && z > -40) ||
      poses.some(([u, v, d]) => Math.hypot(u - x, v - z) < Math.min(d, ecart))
    )
      continue;
    poses.push([x, z, ecart]);
    const e: Essence = jeune ? "jeune" : t(0, 1) < (r < 46 ? 0.62 : 0.3) ? "vieux" : "foret";
    const h =
      e === "jeune" ? t(2.4, 8) : t(14, 27) * (mountain ? Math.max(0.5, 1 - r / 190) : 1);
    arbre(e, x, z, h, t(0, 6.283));
  }
  const semis = p.tirage(411),
    petits = foule.espece({
      nom: "Semis",
      souple: "plantes",
      etages: p.leger
        ? [{ jusque: 45, pieces: [eclaircir(modele.get("jeune1_feuilles")!, 0.45, 0.8)] }]
        : [
            { jusque: 25, pieces: [version(modele.get("jeune1_feuilles")!, 1)] },
            { jusque: 90, pieces: [eclaircir(modele.get("jeune1_feuilles")!, 0.5, 0.8)] },
          ],
    });
  for (let i = 0; i < (p.logiciel ? 24 : p.leger ? 60 : 190); i++) {
    if (essouffle()) await souffler();
    const a = semis(0, 6.283),
      r = semis(15, 66),
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      h = semis(0.45, 1.5);
    if (!p.libre(x, z, 0.8)) continue;
    petits(x, terrain(x, z) - 0.04, z, h / essences.jeune.h, a * 5);
  }
  await lointain(scene, p.tirage(757), p.leger, image("lointain.webp"));
}

/** The slopes beyond: the same firs, rendered once under the same sun. */
async function lointain(scene: Scene, t: Tirage, leger: boolean, texture: Texture) {
  // Unlit: the light is already in the picture. Same fog as everything else.
  const m = new PBRMaterial("Lisière", scene);
  texture.hasAlpha = true;
  m.albedoTexture = texture;
  m.useAlphaFromAlbedoTexture = true;
  m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST;
  m.alphaCutOff = 0.36;
  m.backFaceCulling = false;
  m.unlit = true;
  m.albedoColor = new Color3(1.5, 1.5, 1.5);
  new Horizon(m);
  const positions: number[] = [],
    indices: number[] = [],
    uvs: number[] = [],
    colors: number[] = [],
    normals: number[] = [];
  const [sx, sz] = [-SOLEIL[0], -SOLEIL[2]];
  for (let i = 0; i < (leger ? 900 : 3400); i++) {
    if (essouffle()) await souffler();
    const a = t(0, Math.PI * 2),
      r = Math.sqrt(t(0.09, 1)) * 186,
      dx = Math.cos(a),
      dz = Math.sin(a),
      x = r * dx,
      z = r * dz,
      sorte = Math.floor(t(0, 4)),
      ton = t(0.78, 1.2);
    const h = t(14, 28) * (mountain ? Math.max(0.34, 1 - r / 245) : 1);
    if (mill && Math.abs(z - 4) < 6.5) continue;
    if (mountain && r > 76 && Math.sin(x * 0.11) + Math.cos(z * 0.13) > 0.98) continue;
    const contre = dx * sx + dz * sz > 0.12, // sun behind the tree
      droite = sx * dz - sz * dx > 0,
      y = terrain(x, z) - h * 0.02,
      w = h * (448 / 1024),
      v0 = contre ? 0.5 : 0,
      u0 = sorte / 4 + 0.001,
      u1 = (sorte + 1) / 4 - 0.001;
    for (let j = 0; j < 2; j++) {
      const k = positions.length / 3,
        ex = j ? dx : -dz,
        ez = j ? dz : dx;
      for (const [s, q] of [
        [-1, 0],
        [1, 0],
        [-1, 1],
        [1, 1],
      ]) {
        positions.push(x + s * ex * w * 0.5, y + q * h, z + s * ez * w * 0.5);
        const gauche = s < 0 === droite;
        uvs.push(gauche ? u0 : u1, v0 + (q ? 0.0015 : 0.4985));
        const b = ton * (0.57 + 0.43 * q) * (1 + .11 * Math.sin(x*.21+z*.15));
        colors.push(b * 1.02, b, b * 0.96, 1);
        normals.push(0, 1, 0);
      }
      indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }
  const mesh = new Mesh("Forêt des ballons", scene),
    data = new VertexData();
  Object.assign(data, { positions, indices, uvs, colors, normals });
  data.applyToMesh(mesh);
  mesh.material = m;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
}
