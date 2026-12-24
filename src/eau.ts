import {
  Color3,
  DynamicTexture,
  MaterialPluginBase,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  ReflectionProbe,
  Scene,
  ShaderLanguage,
  Texture,
  UniformBuffer,
  Vector3,
} from "@babylonjs/core";
import { NIVEAU } from "./maps";
const assets = import.meta.env.BASE_URL + "assets/eau/";
/** Stretch of the stream covered by the foam mask, in metres. */
const X0 = -48,
  LX = 96,
  Z0 = -1,
  LZ = 10;

/** The same shader lines for WebGL and WebGPU. */
function traduire(code: string) {
  return code
    .replace(/\b(vec[234]|float) (\w+) =/g, (_, t, n) => `var ${n}: ${t === "float" ? "f32" : t + "f"} =`)
    .replace(/\bvec([234])\(/g, "vec$1f(")
    .replace(/texture2D\((\w+),/g, "textureSample($1, $1Sampler,")
    .replace(/\bvPositionW\b/g, "fragmentInputs.vPositionW")
    .replace(/\bcours\b/g, "uniforms.cours");
}

class Torrent extends MaterialPluginBase {
  rides: Texture;
  temps = 0;
  constructor(
    material: PBRMaterial,
    private masque: DynamicTexture,
  ) {
    super(material, "Torrent", 170, {}, true, true);
    this.rides = new Texture(assets + "eau.webp", material.getScene(), false, false);
    this.rides.gammaSpace = false;
    this.rides.anisotropicFilteringLevel = 8;
    const debut = performance.now();
    material.getScene().onBeforeRenderObservable.add(() => {
      this.temps = ((performance.now() - debut) / 1000) % 2000;
    });
  }
  isCompatible() {
    return true;
  }
  getSamplers(s: string[]) {
    s.push("rides", "ecumes");
  }
  getUniforms() {
    return {
      ubo: [{ name: "cours", size: 1, type: "float" }],
      fragment: "uniform float cours;",
    };
  }
  bindForSubMesh(b: UniformBuffer) {
    b.updateFloat("cours", this.temps);
    b.setTexture("rides", this.rides);
    b.setTexture("ecumes", this.masque);
  }
  getCustomCode(stage: string, lang?: ShaderLanguage): Record<string, string> | null {
    if (stage !== "fragment") return null;
    const gpu = lang === ShaderLanguage.WGSL;
    const corps = `
      vec2 lieu = vPositionW.xz;
      float bord = abs(lieu.y - 4.0);
      float fond = max(0.0, 0.89*clamp((5.0 - bord)/2.7, 0.0, 1.0) + ${NIVEAU.toFixed(3)});
      vec4 marque = texture2D(ecumes, vec2((lieu.x - ${X0.toFixed(1)})/${LX.toFixed(1)}, 1.0 - (lieu.y - ${Z0.toFixed(1)})/${LZ.toFixed(1)}));
      float allure = 0.35 + 0.95*smoothstep(0.02, 0.55, fond) + marque.g*0.8;
      float phaseA = fract(cours*0.42);
      float phaseB = fract(cours*0.42 + 0.5);
      float melange = abs(1.0 - 2.0*phaseA);
      vec2 serpente = vec2(0.0, 0.16*sin(lieu.x*0.35 + sin(lieu.y*0.7)*0.8));
      vec2 glisse = vec2(allure*2.0, 0.0);
      vec2 pa = lieu + serpente - glisse*phaseA;
      vec2 pb = lieu + serpente - glisse*phaseB + vec2(3.7, 1.9);
      vec3 ra = texture2D(rides, pa*0.21).rgb;
      vec3 rb = texture2D(rides, pb*0.21).rgb;
      vec3 fa = texture2D(rides, pa*0.63 + vec2(0.31, 0.17)).rgb;
      vec3 fb = texture2D(rides, pb*0.63 + vec2(0.11, 0.57)).rgb;
      vec3 large = mix(ra, rb, melange);
      vec3 fine = mix(fa, fb, melange);
      vec2 pente = (large.xy - 0.5)*1.15 + (fine.xy - 0.5)*0.85;
      float remous = 0.15 + 0.24*smoothstep(0.0, 0.5, fond) + marque.g*0.7;
      normalW = normalize(vec3(pente.x*remous, 1.0, pente.y*remous));
      float bulles = 0.62*large.z + 0.5*fine.z;
      float rive = 1.0 - smoothstep(0.015, 0.10, fond);
      float voile = clamp(marque.r + rive*(0.24 + 0.12*sin(cours*0.9 + lieu.x*1.7)), 0.0, 1.0);
      float ecume = smoothstep(0.94 - voile*0.95, 1.26 - voile*0.62, bulles)*smoothstep(0.03, 0.30, voile);
      ecume = clamp(ecume*0.92, 0.0, 0.92);
      vec3 corpsEau = mix(vec3(0.046, 0.050, 0.026), vec3(0.013, 0.027, 0.019), clamp(fond*1.9, 0.0, 1.0));
      surfaceAlbedo = mix(corpsEau, vec3(0.74, 0.79, 0.80), ecume);
      alpha = clamp(0.10 + 1.0 - exp(-fond*2.05), 0.0, 0.94)*smoothstep(0.0, 0.03, fond);
      alpha = max(alpha, ecume*0.86);
    `;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: gpu
        ? "var ridesSampler: sampler; var rides: texture_2d<f32>; var ecumesSampler: sampler; var ecumes: texture_2d<f32>;"
        : "uniform sampler2D rides; uniform sampler2D ecumes;",
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: gpu ? traduire(corps) : corps,
    };
  }
}

export type Remous = { x: number; z: number; r: number; force?: number };
/** The stream: clear over the banks, darker with depth, white where something breaks the current. */
export function torrent(scene: Scene, remous: Remous[], leger: boolean) {
  const eau = MeshBuilder.CreateGround(
    "Torrent",
    { width: 480, height: 8.9, subdivisions: 1 },
    scene,
  );
  eau.position.set(0, NIVEAU, 4);
  eau.isPickable = false;
  const m = new PBRMaterial("Eau", scene);
  m.metallic = 0;
  m.roughness = 0.07;
  m.indexOfRefraction = 1.33;
  m.albedoColor = Color3.White();
  m.alpha = 0.99; // blended: the shader sets the real value
  m.backFaceCulling = true;
  m.useRadianceOverAlpha = true;
  m.useSpecularOverAlpha = true;
  m.environmentIntensity = 2.1;
  m.specularIntensity = 0.9;
  // Red: foam. Green: turbulence.
  const w = 1536,
    h = 160,
    masque = new DynamicTexture("Remous", { width: w, height: h }, scene, true),
    c = masque.getContext() as CanvasRenderingContext2D;
  c.fillStyle = "#000";
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "lighter";
  const px = w / LX,
    pz = h / LZ;
  for (const { x, z, r, force = 1 } of remous) {
    if (x < X0 || x > X0 + LX) continue;
    const u = (x - X0) * px,
      v = (z - Z0) * pz;
    // A collar upstream, a fading wake downstream.
    for (let i = 0; i < 9; i++) {
      const t = i / 8,
        a = force * 0.115 * (1 - t) ** 1.4,
        e = r * (1.25 + t * 0.9),
        ox = u + t * r * 5.2 * px;
      c.save();
      c.translate(ox, v);
      c.scale(px * e * (1 + t * 0.7), pz * e * 0.95);
      const g = c.createRadialGradient(0, 0, 0.35, 0, 0, 1);
      g.addColorStop(0, `rgba(${Math.round(255 * a)},${Math.round(170 * a)},0,1)`);
      g.addColorStop(1, "rgba(0,0,0,1)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, 1, 0, 7);
      c.fill();
      c.restore();
    }
  }
  masque.update();
  masque.wrapU = masque.wrapV = Texture.CLAMP_ADDRESSMODE;
  masque.gammaSpace = false;
  new Torrent(m, masque);
  eau.material = m;
  /** Photographs the finished banks once, for the reflections. */
  const refleter = (
    decor: (Mesh | import("@babylonjs/core").AbstractMesh)[],
    /** Shows the whole forest around while the picture is taken. */
    montrer: (oui: boolean) => void,
  ) => {
    const sonde = new ReflectionProbe("Reflets", leger ? 128 : 512, scene, true, true, true);
    sonde.position = new Vector3(3, 0.55, 3.6);
    sonde.renderList!.push(...decor);
    sonde.refreshRate = 0;
    const image = sonde.cubeTexture;
    let faces = 0;
    image.onBeforeBindObservable.addOnce(() => montrer(true));
    image.onAfterRenderObservable.add(() => {
      if (++faces === 6) setTimeout(() => montrer(false));
    });
    const t = sonde.cubeTexture;
    t.boundingBoxSize = new Vector3(70, 60, 30);
    m.reflectionTexture = t;
  };
  return { eau, refleter };
}
