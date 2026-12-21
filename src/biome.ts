import {
  MaterialPluginBase,
  PBRMaterial,
  ShaderLanguage,
  Texture,
  UniformBuffer,
  Scene,
  Mesh,
  StandardMaterial,
  VertexData,
  Color3,
  TransformNode,
  MeshBuilder,
} from "@babylonjs/core";
import { trail, terrain, mountain, meadow, mill } from "./maps";
const assets = import.meta.env.BASE_URL + "assets/";

// Blend by world position so texture scale stays independent of terrain LOD.
export class GroundCover extends MaterialPluginBase {
  grass: Texture;
  stone: Texture;
  constructor(material: PBRMaterial) {
    super(material, "Chaumes", 150, {}, true, true);
    this.grass = new Texture(
      assets + "grass_ground_diff.jpg",
      material.getScene(),
    );
    this.stone = new Texture(
      assets + "mossy_rock_diff.jpg",
      material.getScene(),
    );
  }
  isCompatible() {
    return true;
  }
  getSamplers(s: string[]) {
    s.push("sod", "granite");
  }
  bindForSubMesh(b: UniformBuffer) {
    b.setTexture("sod", this.grass);
    b.setTexture("granite", this.stone);
  }
  getCustomCode(stage: string, lang?: ShaderLanguage) {
    if (stage !== "fragment") return null;
    const gpu = lang === ShaderLanguage.WGSL;
    const sample = (name: string, uv: string) =>
      gpu
        ? "textureSample(" + name + "," + name + "Sampler," + uv + ").rgb"
        : "texture2D(" + name + "," + uv + ").rgb";
    const line = mountain
      ? "3.7*sin((loc.y+7.0)*0.146)"
      : meadow
        ? "0.9*sin(loc.y*0.32)"
        : "0.0";
    const body = `
    vec2 loc = vPositionW.xz;
    vec3 sodRGB = ${sample("sod", "loc*0.23")};
    vec3 rockRGB = ${sample("granite", "loc*0.145")};
    float edge = sin(loc.y*2.7+loc.x)*0.12 + (rockRGB.g-0.42)*2.1;
    float verge = smoothstep(0.65,2.4,abs(loc.x-(${line}))+edge);
    float broad = sin(loc.x*0.32+sin(loc.y*0.36)*2.0)*sin(0.21*loc.y+0.38*loc.x);
    float crag = ${mountain ? "smoothstep(32.0,65.0,length(loc)+broad*7.0)" : mill ? "1.0-smoothstep(3.0,6.1,abs(loc.y-4.0)+edge)" : "0.0"};
    vec3 field = sodRGB*sodRGB*vec3(0.78,1.03,0.63)*(0.94+broad*0.24);
    surfaceAlbedo = mix(mix(surfaceAlbedo,field,verge*0.91),rockRGB*rockRGB*vec3(0.62,0.68,0.71),crag);
    surfaceAlbedo = surfaceAlbedo*(0.91+0.28*broad+0.18*edge);
    `;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: gpu
        ? "var sodSampler: sampler; var sod: texture_2d<f32>; var graniteSampler: sampler; var granite: texture_2d<f32>;"
        : "uniform sampler2D sod; uniform sampler2D granite;",
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: gpu
        ? body
            .replace(/(vec[23]|float) (\w+) =/g, "let $2 =")
            .replaceAll("vec3(", "vec3f(")
            .replace("vPositionW", "fragmentInputs.vPositionW")
        : body,
    };
  }
}

type Random = (a: number, b: number) => number;
function batch(scene: Scene, name: string, mat: StandardMaterial) {
  const positions: number[] = [],
    indices: number[] = [],
    uvs: number[] = [],
    colors: number[] = [],
    normals: number[] = [];
  function card(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    angle: number,
    u: number,
    v: number,
    tint: number,
    lean = 0,
  ) {
    const k = positions.length / 3,
      dx = (Math.cos(angle) * w) / 2,
      dz = (Math.sin(angle) * w) / 2;
    for (const [s, t] of [
      [-1, 0],
      [1, 0],
      [-1, 1],
      [1, 1],
    ]) {
      positions.push(x + s * dx + t * lean, y + t * h, z + s * dz);
      uvs.push(s === -1 ? u : v, t);
      const value = tint * (0.68 + 0.32 * t);
      colors.push(value, value, value, 1);
      normals.push(0, 1, 0);
    }
    indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  function finish() {
    const mesh = new Mesh(name, scene),
      data = new VertexData();
    Object.assign(data, { positions, indices, uvs, colors, normals });
    data.applyToMesh(mesh);
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    mesh.receiveShadows = true;
    return mesh;
  }
  return { card, finish };
}

export function distantForest(scene: Scene, rng: Random, small: boolean) {
  const m = new StandardMaterial("Lisière", scene);
  m.diffuseTexture = new Texture(assets + "sapins.webp", scene);
  m.diffuseTexture.hasAlpha = true;
  m.useAlphaFromDiffuseTexture = true;
  m.transparencyMode = 1;
  m.alphaCutOff = 0.39;
  m.backFaceCulling = false;
  m.specularColor = Color3.Black();
  m.disableLighting = true;
  m.emissiveColor = new Color3(0.76, 0.82, 0.85);
  const grove = batch(scene, "Forêt des ballons", m);
  for (let i = 0; i < (small ? 550 : 2300); i++) {
    const a = rng(0, Math.PI * 2),
      r = rng(39, 169),
      x = r * Math.cos(a),
      z = r * Math.sin(a);
    if (mill && Math.abs(z - 4) < 5) continue;
    const height = rng(11, 30) * (mountain ? Math.max(0.32, 1 - r / 245) : 1);
    const id = Math.floor(rng(0, 4)),
      lit = rng(0.65, 1.16);
    if (mountain && r > 60 && Math.sin(x * 0.11) + Math.cos(z * 0.13) > 0.98)
      continue;
    const y = terrain(x, z) - height * 0.12;
    for (let j = 0; j < 2; j++)
      grove.card(
        x,
        y,
        z,
        height * 0.368,
        height,
        a + 1.57 + j * 1.57,
        id / 4 + 0.002,
        (id + 1) / 4 - 0.002,
        lit,
      );
  }
  grove.finish();
}

// Volumetric ground tufts with curved, tapering leaves and dark roots.
export function meadowGrass(scene: Scene, rng: Random, small: boolean) {
  const m = new StandardMaterial("Fétuque", scene);
  m.backFaceCulling = false;
  m.specularColor = Color3.Black();
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = [],
    normals: number[] = [];
  for (let i = 0; i < (small ? 3550 : 21500); i++) {
    const a = rng(-3.142, 3.142),
      r = Math.sqrt(rng(0, 1)) * (i % 3 === 0 ? 12 : 34);
    const x = r * Math.cos(a),
      z = r * Math.sin(a) - 4;
    if (
      Math.abs(x - trail(z)) < rng(0.95, 1.79) ||
      (mill && Math.abs(z - 4) < 4.8) ||
      (meadow && Math.abs(x) < 6 && z > 6 && z < 16)
    )
      continue;
    const h =
        rng(0.08, 0.39) * (0.79 + 0.37 * Math.sin(x * 1.1 + Math.sin(z * 1.6))),
      lum = rng(0.52, 1.05);
    const dry = rng(0, 1) < 0.17;
    for (let j = 0; j < 6; j++) {
      const angle = rng(-3.14, 3.14),
        c = Math.cos(angle),
        s = Math.sin(angle),
        xx = x + c * 0.095,
        zz = z + s * 0.095;
      const y = terrain(xx, zz) - 0.028,
        ht = h * rng(0.7, 1.36),
        w = rng(0.007, 0.021),
        k = positions.length / 3;
      for (const [f, d] of [
        [0, -1],
        [0, 1],
        [0.6, -0.62],
        [0.6, 0.62],
        [1, 0],
      ]) {
        positions.push(
          xx + f * f * ht * c * 0.58 + d * s * w,
          y + f * ht,
          zz + f * f * ht * s * 0.58 - d * c * w,
        );
        normals.push(0.35 * c, 0.93, 0.35 * s);
        const b = lum * (0.23 + f * 0.77);
        colors.push(
          (dry ? 0.85 : 0.57) * b,
          (dry ? 0.71 : 0.68) * b,
          0.32 * b,
          1,
        );
      }
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
    }
  }
  const mesh = new Mesh("Prairie", scene),
    data = new VertexData();
  Object.assign(data, { positions, indices, colors, normals });
  data.applyToMesh(mesh);
  mesh.material = m;
  mesh.receiveShadows = true;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
}

// Contact shadows remain present on devices without shadow maps.
export function contact(scene: Scene) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!,
    gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(9,8,4,.72)");
  gradient.addColorStop(0.44, "rgba(12,9,4,.33)");
  gradient.addColorStop(1, "rgba(12,9,4,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const mat = new StandardMaterial("Pénombre", scene);
  mat.diffuseTexture = new Texture(c.toDataURL(), scene);
  mat.diffuseTexture.hasAlpha = true;
  mat.useAlphaFromDiffuseTexture = true;
  mat.disableLighting = true;
  mat.emissiveColor = Color3.Black();
  mat.disableDepthWrite = true;
  const source = MeshBuilder.CreateGround(
    "Occlusion",
    { width: 1, height: 1 },
    scene,
  );
  source.material = mat;
  source.isVisible = false;
  return (parent: TransformNode, w: number, d: number) => {
    const m = source.createInstance("Contact");
    m.parent = parent;
    m.isVisible = true;
    m.isPickable = false;
    m.position.y = 0.022;
    m.scaling.set(w, 1, d);
    if (mountain) {
      const x = parent.position.x,
        z = parent.position.z;
      m.rotation.z = Math.atan(terrain(x + 0.5, z) - terrain(x - 0.5, z));
      m.rotation.x = -Math.atan(terrain(x, z + 0.5) - terrain(x, z - 0.5));
    }
    return m;
  };
}
