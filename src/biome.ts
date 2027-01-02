import { essouffle, souffler } from "./souffle";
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
import { heure, passage } from "./nuages";
import type { Peuplement } from "./peuplement";
import { batie, trail, terrain, mountain, meadow, mill } from "./maps";
const assets = import.meta.env.BASE_URL + "assets/";

// Blend by world position so texture scale stays independent of terrain LOD.
export class GroundCover extends MaterialPluginBase {
  grass: Texture;
  stone: Texture;
  constructor(material: PBRMaterial, private leger = false) {
    super(material, "Chaumes", 150, {}, true, true);
    this.grass = new Texture(
      assets + "grass_ground_diff.jpg",
      material.getScene(),
    );
    this.stone = new Texture(
      assets + (mill ? "eau/galets.webp" : "mossy_rock_diff.jpg"),
      material.getScene(),
    );
    this.grass.anisotropicFilteringLevel = this.stone.anisotropicFilteringLevel = leger ? 2 : 8;
  }
  isCompatible() {
    return true;
  }
  getSamplers(s: string[]) {
    s.push("sod", "granite");
  }
  getUniforms() {
    return { ubo: [{ name: "heure", size: 1, type: "float" }], fragment: "uniform float heure;" };
  }
  bindForSubMesh(b: UniformBuffer) {
    b.updateFloat("heure", heure());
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
    // High quality uses the existing scanned stone and turf samplers at two scales.
    // The gradients stay outside conditional branches on both graphics APIs.
    const relief = this.leger ? "" : `
      vec3 axe = abs(normalW);
      vec3 rocheX = ${sample("granite","vPositionW.zy*.355")};
      vec3 rocheZ = ${sample("granite","vPositionW.xy*.355")};
      vec3 roche = mix(rocheZ,rocheX,axe.x/max(.001,axe.x+axe.z));
      float escarpe = smoothstep(.16,.47,1.0-axe.y)*(.63+.37*verge);
      surfaceAlbedo = mix(surfaceAlbedo,roche*roche*vec3(.86,.87,.82),escarpe);
      vec3 fin = ${sample("sod","(loc.yx+loc*.38)*.81")};
      float presSol = 1.0-smoothstep(5.0,28.0,length(vEyePosition.xyz-vPositionW));
      surfaceAlbedo=surfaceAlbedo*(1.0+presSol*verge*(fin.g-.39)*.47);
      float creux = abs(abs(loc.x-(${line}))-.68+.075*sin(loc.y*1.1));
      float terre = (1.0-smoothstep(.04,.19,creux+edge*.11))*(.5+.5*fin.g);
      float mouille = ${mill ? "1.0-smoothstep(3.2,6.6,abs(loc.y-4.0)+edge)" : ".0"};
      surfaceAlbedo=surfaceAlbedo*(1.0-.29*terre-.18*mouille);
      normalW=normalize(normalW+vec3((fin.r-fin.g)*.19,0.0,(fin.b-fin.g)*.14)*presSol*verge);
    `;
    const body = `
    vec2 loc = vPositionW.xz;
    vec3 sodRGB = ${sample("sod", "loc*0.23")};
    vec3 rockRGB = ${sample("granite", mill ? "loc*0.36" : "loc*0.145")};
    float edge = sin(loc.y*2.7+loc.x)*0.12 + (rockRGB.g-0.42)*2.1;
    float verge = smoothstep(0.65,2.4,abs(loc.x-(${line}))+edge);
    float broad = sin(loc.x*0.32+sin(loc.y*0.36)*2.0)*sin(0.21*loc.y+0.38*loc.x);
    float crag = ${mountain ? "smoothstep(48.0,84.0,length(loc)+broad*7.0)" : mill ? "1.0-smoothstep(3.0,6.1,abs(loc.y-4.0)+edge)" : "0.0"};
    vec3 field = sodRGB*sodRGB*vec3(0.78,1.03,0.63)*(0.94+broad*0.24);
    surfaceAlbedo = mix(mix(surfaceAlbedo,field,verge*0.91),rockRGB*rockRGB*${mill ? "vec3(0.95,0.90,0.78)" : "vec3(0.62,0.68,0.71)"},crag);${mill ? "\n    float trempe = 1.0-smoothstep(4.25,4.75,abs(loc.y-4.0)+edge*0.35);\n    surfaceAlbedo = surfaceAlbedo*(1.0-0.52*trempe);" : ""}
    float humus = smoothstep(13.0,36.0,length(loc)+broad*6.0)*verge;
    surfaceAlbedo = surfaceAlbedo*(0.90+0.22*broad+0.16*edge)*mix(vec3(1.0),vec3(.75,.63,.54),humus);
    // Shallow parallel ruts. Reuse the scanned moss for wet patches, no fourth sampler.
    float traverse = loc.x-(${line})+edge*.18;
    float orniere = 1.0-smoothstep(.04,.31,abs(abs(traverse)-.69)+sodRGB.g*.1);
    float boue = smoothstep(.02,.71,broad+edge*.4)*(1.0-verge);
    float pres = 1.0-smoothstep(12.0,41.0,length(loc));
    surfaceAlbedo=surfaceAlbedo*mix(vec3(1.0),vec3(.68,.56,.47),pres*(.64*orniere+.35*boue));
    normalW=normalize(normalW+vec3(.115*pres*orniere*sign(traverse)*sign(abs(traverse)-.69),0.0,0.0));
    ${relief}
    `;
    const ciel = passage(gpu ? "fragmentInputs.vPositionW" : "vPositionW", gpu ? "uniforms.heure" : "heure", gpu) + "\n    surfaceAlbedo = surfaceAlbedo*nuage;\n";
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: gpu
        ? "var sodSampler: sampler; var sod: texture_2d<f32>; var graniteSampler: sampler; var granite: texture_2d<f32>;"
        : "uniform sampler2D sod; uniform sampler2D granite;",
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: gpu
        ? body
            .replace(/(vec[23]|float) (\w+) =/g, "let $2 =")
            .replaceAll("vec3(", "vec3f(")
            .replaceAll("vPositionW", "fragmentInputs.vPositionW").replaceAll("vEyePosition","scene.vEyePosition") + ciel
        : body + ciel,
    };
  }
}

type Random = (a: number, b: number) => number;
/** Grass bends in long waves, and no two square metres have the same green. */
class Brise extends MaterialPluginBase {
  private t = 0;
  constructor(m: StandardMaterial) {
    super(m, "Brise", 160, {}, true, true);
    m.getScene().onBeforeRenderObservable.add(() => {
      this.t = heure();
    });
  }
  isCompatible() {
    return true;
  }
  getUniforms() {
    return { ubo: [{ name: "brise", size: 1, type: "float" }], vertex: "uniform float brise;" };
  }
  bindForSubMesh(b: UniformBuffer) {
    b.updateFloat("brise", this.t);
  }
  getCustomCode(stage: string, lang?: ShaderLanguage): Record<string, string> | null {
    if (stage !== "vertex") return null;
    const gpu = lang === ShaderLanguage.WGSL,
      t = gpu ? "uniforms.brise" : "brise",
      h = gpu ? "vertexInputs.position.y" : "position.y",
      c = gpu ? "vertexOutputs.vColor" : "vColor",
      f = gpu ? "let" : "float",
      v4 = gpu ? "vec4f" : "vec4";
    return {
      CUSTOM_VERTEX_UPDATE_WORLDPOS: `
        ${f} rafale = sin(${t}*1.25 - worldPos.x*0.21 - worldPos.z*0.15) * sin(${t}*0.43 + worldPos.z*0.09);
        ${f} frisson = sin(${t}*5.1 + worldPos.x*2.7 + worldPos.z*3.1);
        ${f} souple = ${h}*${h};
        worldPos.x += souple*(${mountain ? "0.216" : "0.115"}*rafale + 0.022*frisson + 0.03);
        worldPos.z += souple*(0.075*rafale + 0.018*frisson);
        worldPos.y -= souple*0.03*abs(rafale);
      `,
      CUSTOM_VERTEX_MAIN_END: `${passage("worldPos", t, gpu)}
        ${f} large = sin(worldPos.x*0.31 + sin(worldPos.z*0.27)*1.7)*0.5 + 0.5;
        ${f} brulee = smoothstep(0.55, 1.0, sin(worldPos.x*0.83 + worldPos.z*0.52)*0.5 + 0.5);
        ${c} = ${c} * ${v4}(0.84 + 0.22*large + 0.22*brulee, 0.90 + 0.18*large + 0.06*brulee, 0.78 + 0.22*large, 1.0) * ${v4}(nuage, nuage, nuage, 1.0);
      `,
    };
  }
}
/** A tuft: curved, tapering blades with dark roots. `segments`: how smoothly they curve. */
function touffe(scene: Scene, rng: Random, brins: number, segments: number, largeur: number, etale: number) {
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = [],
    normals: number[] = [];
  for (let j = 0; j < brins; j++) {
    const a = rng(-3.14, 3.14),
      c = Math.cos(a),
      s = Math.sin(a),
      e = etale * Math.sqrt(rng(0, 1)),
      b = rng(-3.14, 3.14),
      x = e * Math.cos(b),
      z = e * Math.sin(b),
      ht = rng(0.55, 1.25),
      w = rng(0.7, 1.4) * largeur,
      pli = rng(0.25, 0.75),
      seche = rng(0, 1) < 0.1,
      lum = rng(0.8, 1.12);
    for (let i = 0; i <= segments; i++) {
      const f = i / segments,
        k = positions.length / 3,
        l = lum * (0.5 + 0.55 * f);
      for (const d of i < segments ? [-1, 1] : [0]) {
        positions.push(x + f * f * ht * pli * c + d * s * w * (1 - f * 0.75), f * ht * (1 - 0.18 * f * pli), z + f * f * ht * pli * s - d * c * w * (1 - f * 0.75));
        normals.push(0.35 * c, 0.93, 0.35 * s);
        colors.push((seche ? 0.84 : 0.6) * l, (seche ? 0.74 : 0.69) * l, (seche ? 0.44 : 0.33) * l, 1);
      }
      if (i < segments - 1) indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      else if (i < segments) indices.push(k, k + 1, k + 2);
    }
  }
  const m = new Mesh("Touffe", scene),
    d = new VertexData();
  Object.assign(d, { positions, indices, colors, normals });
  d.applyToMesh(m);
  return m;
}
/** Mountain flowers, a few heads on thin stems. */
function bouquet(scene: Scene, rng: Random, [r, v, b]: number[], coeur: number[], tetes: number, petales: number) {
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = [],
    normals: number[] = [];
  const point = (x: number, y: number, z: number, c: number[], k = 1) => {
    positions.push(x, y, z);
    normals.push(0, 1, 0);
    colors.push(c[0] * k, c[1] * k, c[2] * k, 1);
    return positions.length / 3 - 1;
  };
  for (let i = 0; i < tetes; i++) {
    const a = rng(0, 6.28),
      e = rng(0.05, 0.42),
      x = Math.cos(a) * e,
      z = Math.sin(a) * e,
      h = rng(0.65, 1.15),
      g = rng(0.07, 0.115),
      vert = [0.34, 0.46, 0.17];
    const p = point(x - 0.008, 0, z, vert, 0.6),
      q = point(x + 0.008, 0, z, vert, 0.6),
      s = point(x, h, z, vert);
    indices.push(p, q, s);
    const [tx, tz] = [rng(-0.45, 0.45), rng(-0.45, 0.45)],
      o = point(x, h + 0.006, z, coeur);
    for (let j = 0; j < petales; j++) {
      const w = (j / petales) * 6.283,
        l = 6.283 / petales / 2.3,
        bord = (d: number) => {
          const cx = Math.cos(w + d) * g,
            cz = Math.sin(w + d) * g;
          return point(x + cx, h + cx * tx + cz * tz + 0.012, z + cz, [r * 1.5, v * 1.5, b * 1.5], rng(0.85, 1.1));
        };
      indices.push(o, bord(-l), bord(l));
    }
  }
  const m = new Mesh("Fleurs", scene),
    d = new VertexData();
  Object.assign(d, { positions, indices, colors, normals });
  d.applyToMesh(m);
  return m;
}
/** The meadow: thousands of tufts, drawn only where one looks. */
export async function meadowGrass(scene: Scene, foule: Peuplement, rng: Random, small: boolean, logiciel: boolean) {
  const m = new StandardMaterial("Fétuque", scene);
  m.backFaceCulling = false;
  m.specularColor = Color3.Black();
  // Blades let the light through: never black in the shade.
  m.ambientColor = new Color3(0.85, 0.9, 0.7);
  if (!logiciel) new Brise(m);
  const sortes = small ? 3 : 5,
    etage = (brins: number, segments: number, largeur: number, jusque: number, part = 1) => ({
      jusque,
      part,
      fait: () => {
        const t = touffe(scene, rng, brins, segments, largeur, small ? 0.42 : 0.36);
        t.material = m;
        t.receiveShadows = true;
        return t;
      },
    });
  const etages = small
    ? [etage(8, 2, 0.05, 11), etage(6, 1, 0.075, 26, 0.75)]
    : [etage(13, 3, 0.036, 13), etage(11, 2, 0.048, 27), etage(8, 1, 0.085, 58, 0.7)];
  const planter = Array.from({ length: sortes }, () =>
    foule.espece({
      nom: "Prairie",
      souple: "herbe",
      maille: small ? 6 : 5,
      etages: etages.map(({ jusque, part, fait }) => ({ jusque, part, pieces: [fait()] })),
    }),
  );
  const total = logiciel ? 5200 : small ? 10000 : 64000;
  for (let i = 0; i < total; i++) {
    if (!(i & 63) && essouffle()) await souffler();
    const a = rng(-3.142, 3.142),
      r = Math.sqrt(rng(0, 1)) * (i % 4 === 0 ? 17 : 54);
    const x = r * Math.cos(a),
      z = r * Math.sin(a) - 4;
    if (
      Math.abs(x - trail(z)) < rng(0.95, 1.79) ||
      (mill && Math.abs(z - 4) < 4.8) ||
      batie(x, z)
    )
      continue;
    const h = rng(0.13, 0.4) * (0.79 + 0.37 * Math.sin(x * 1.1 + Math.sin(z * 1.6)));
    planter[i % sortes](x, terrain(x, z) - 0.02, z, rng(0.24, 0.42), rng(0, 6.283), Math.max(0.08, h));
  }
  if (logiciel) return;
  // Arnica, bellflowers, daisies and wild pansies, each in its own patches.
  const fleurs = [
    [[1, 0.72, 0.06], [0.8, 0.42, 0.02]],
    [[0.5, 0.42, 0.95], [0.85, 0.8, 0.9]],
    [[1, 1, 0.96], [0.95, 0.74, 0.1]],
    [[0.86, 0.32, 0.62], [0.98, 0.85, 0.3]],
  ].map(([c, coeur], k) => {
    const fait = (tetes: number, petales: number) => {
      const t = bouquet(scene, rng, c, coeur, tetes, petales);
      t.material = m;
      t.receiveShadows = true;
      return t;
    };
    return {
      k,
      planter: foule.espece({
        nom: "Fleurs",
        souple: "plantes",
        maille: 8,
        etages: small
          ? [{ jusque: 20, pieces: [fait(4, 4)] }]
          : [{ jusque: 18, pieces: [fait(7, 7)] }, { jusque: 48, pieces: [fait(6, 4)] }],
      }),
    };
  });
  for (let i = 0; i < (small ? 1500 : 9000); i++) {
    const x = rng(-46, 46),
      z = rng(-50, 42),
      f = fleurs[i % fleurs.length];
    if (Math.sin(x * 0.19 + f.k * 1.9) * Math.cos(z * 0.23 - f.k * 2.3) < 0.3) continue;
    if (Math.abs(x - trail(z)) < 1.7 || (mill && Math.abs(z - 4) < 5) || batie(x, z)) continue;
    f.planter(x, terrain(x, z) - 0.01, z, rng(0.5, 0.8), rng(0, 6.283), rng(0.27, 0.44));
  }
}

// Contact shadows remain present on devices without shadow maps.
export function contact(scene: Scene) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!,
    gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(9,8,4,.85)");
  gradient.addColorStop(0.44, "rgba(12,9,4,.42)");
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
