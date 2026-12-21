import { buildChamois } from "./chamois";
import { GroundCover, meadowGrass, distantForest, contact } from "./biome";
import {
  online,
  guest,
  duel,
  timed,
  send,
  localReady,
  suspend,
  initRoom,
} from "./room";
import {
  maps,
  level,
  mountain,
  mill,
  meadow,
  terrain,
  floor as walk,
  clear,
  trail,
  bridge,
} from "./maps";
import { entry, body, floorHit, type Bounds } from "./contacts";
import "./style.css";
import {
  HDRCubeTexture,
  PhotoDome,
  DynamicTexture,
  ImageProcessingConfiguration,
  SSAO2RenderingPipeline,
  PointLight,
  AssetContainer,
  InstantiatedEntries,
  Engine,
  WebGPUEngine,
  Scene,
  UniversalCamera,
  Vector3,
  Color3,
  Color4,
  MeshBuilder,
  Mesh,
  StandardMaterial,
  PBRMaterial,
  Texture,
  HemisphericLight,
  DirectionalLight,
  ShadowGenerator,
  TransformNode,
  VertexData,
  Matrix,
  SceneLoader,
  PhysicsAggregate,
  PhysicsShapeType,
  HavokPlugin,
  AbstractMesh,
  Quaternion,
  DefaultRenderingPipeline,
  Ray,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import Havok from "@babylonjs/havok";
import havokWasm from "@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("world");
const mobile = matchMedia("(pointer:coarse)").matches;
const software = /SwiftShader|llvmpipe/i.test(
  (() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    return (
      gl?.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ??
          gl.RENDERER,
      ) || ""
    );
  })(),
);
const assets = import.meta.env.BASE_URL + "assets/";
let engine: Engine | WebGPUEngine,
  scene: Scene,
  cam: UniversalCamera,
  sun: DirectionalLight,
  shadow: ShadowGenerator,
  pipeline: DefaultRenderingPipeline;
let physics = false,
  active = false,
  started = false,
  gameover = false,
  hp = 100,
  stamina = 100,
  wave = 0,
  total = 0,
  kills = 0,
  nextWave = 0,
  weapon = 0,
  cool = 0,
  toastTime = 0,
  hitTime = 0,
  damageTime = 0,
  elapsed = 0;
let yaw = 0,
  pitch = 0,
  vertical = 0,
  grounded = true,
  fireHeld = false,
  runHeld = false;
const keys = new Set<string>();
let joyX = 0,
  joyY = 0;
function seeded(seed: number) {
  return (a: number, b: number) =>
    a +
    (b - a) *
      ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
const rng = (a: number, b: number) => a + Math.random() * (b - a);
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const data = [
  {
    name: "Lance-patates",
    short: "Patate",
    icon: "🥔",
    type: "PROJECTILE DIRECT",
    count: Infinity,
    delay: 0.32,
    damage: 34,
    speed: 30,
    radius: 0,
    color: "#b99353",
    effect: "Impact rapide",
  },
  {
    name: "Poêlée de tofailles",
    short: "Tofailles",
    icon: "🍲",
    type: "ZONE GLISSANTE",
    count: 8,
    delay: 1.2,
    damage: 65,
    speed: 17,
    radius: 5,
    color: "#e2b761",
    effect: "Zone glissante",
  },
  {
    name: "Saucisson boomerang",
    short: "Saucisson",
    icon: "🌭",
    type: "BOOMERANG",
    count: Infinity,
    delay: 0.85,
    damage: 44,
    speed: 22,
    radius: 0,
    color: "#8b443b",
    effect: "Revient vers toi",
  },
  {
    name: "Bombe au munster",
    short: "Munster",
    icon: "🧀",
    type: "NUAGE ODORANT",
    count: 6,
    delay: 1.5,
    damage: 24,
    speed: 18,
    radius: 6,
    color: "#e2ab47",
    effect: "Ralentit les rivaux",
  },
  {
    name: "Rafale de brimbelles",
    short: "Brimbelles",
    icon: "🫐",
    type: "TIR RAPIDE",
    count: 90,
    delay: 0.095,
    damage: 12,
    speed: 38,
    radius: 0,
    color: "#5a4789",
    effect: "Cadence élevée",
  },
  {
    name: "Lard appât",
    short: "Lard",
    icon: "🥓",
    type: "APPÂT FUMIGÈNE",
    count: 5,
    delay: 1.4,
    damage: 15,
    speed: 16,
    radius: 7,
    color: "#bda193",
    effect: "Attire les rivaux",
  },
  {
    name: "Pastille explosive du sapin",
    short: "Pastille",
    icon: "🍬",
    type: "GRENADE",
    count: 4,
    delay: 1.35,
    damage: 135,
    speed: 19,
    radius: 5.5,
    color: "#22be89",
    effect: "Explosion retardée",
  },
  {
    name: "Mirabelle longue portée",
    short: "Mirabelle",
    icon: "🎯",
    type: "PRÉCISION",
    count: 10,
    delay: 1.25,
    damage: 175,
    speed: 215,
    radius: 0,
    color: "#ffac29",
    effect: "Lunette ×4",
  },
];
let ammo = data.map((_, i) => (i ? 0 : Infinity));
let held: TransformNode,
  potatoSource: AbstractMesh[] = [];
type Obstacle = { x: number; z: number; rx: number; rz: number };
const obstacles: Obstacle[] = [];
type Enemy = {
  net?: number;
  root: TransformNode;
  parts: AbstractMesh[];
  hp: number;
  attack: number;
  phase: number;
  slow: number;
  legs: Mesh[];
  kind: number;
  exposure: number;
  charge: number;
};
const enemies: Enemy[] = [];
type Projectile = {
  byGuest?: boolean;
  tagged?: boolean;
  mesh: Mesh;
  agg?: PhysicsAggregate;
  vel: Vector3;
  w: number;
  t: number;
  last: Vector3;
  returning?: boolean;
  hit: Set<Enemy | Supply>;
  from: Vector3;
  hostile: boolean;
};
const projectiles: Projectile[] = [];
type Zone = {
  byGuest?: boolean;
  root: TransformNode;
  mesh: Mesh;
  time: number;
  radius: number;
  kind: number;
  pos: Vector3;
  scent?: ReturnType<typeof scentField>;
};
const zones: Zone[] = [];
const mats: Record<string, StandardMaterial | PBRMaterial> = {};
let audio: AudioContext | undefined;
function sound(
  freq: number,
  dur = 0.1,
  type: OscillatorType = "sine",
  volume = 0.07,
) {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, audio.currentTime);
    o.frequency.exponentialRampToValueAtTime(
      freq * 0.45,
      audio.currentTime + dur,
    );
    g.gain.setValueAtTime(volume, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + dur);
  } catch {}
}
function material(name: string, hex: string) {
  if (mats[name]) return mats[name] as StandardMaterial;
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.specularColor = new Color3(0.055, 0.055, 0.055);
  return (mats[name] = m);
}
function textured(name: string, asset: string, repeat = 1) {
  const m = new PBRMaterial(name, scene);
  m.albedoTexture = new Texture(assets + asset + "_diff.jpg", scene);
  (m.albedoTexture as Texture).uScale = repeat;
  (m.albedoTexture as Texture).vScale = repeat;
  m.bumpTexture = new Texture(assets + asset + "_normal.jpg", scene);
  (m.bumpTexture as Texture).uScale = repeat;
  (m.bumpTexture as Texture).vScale = repeat;
  (m.bumpTexture as Texture).level = 0.6;
  m.roughness = 1;
  if (
    ![
      "pine_bark",
      "grass_path_2",
      "rocky_trail",
      "brown_mud_rocks_01",
    ].includes(asset)
  ) {
    const rough = new Texture(assets + asset + "_rough.jpg", scene);
    rough.uScale = rough.vScale = repeat;
    rough.gammaSpace = false;
    m.metallicTexture = rough;
    m.useRoughnessFromMetallicTextureAlpha = false;
    m.useRoughnessFromMetallicTextureGreen = true;
    m.useMetallnessFromMetallicTextureBlue = false;
  }
  m.albedoTexture.anisotropicFilteringLevel = 8;
  m.bumpTexture.anisotropicFilteringLevel = 8;
  m.metallic = 0;
  return (mats[name] = m);
}
function box(
  name: string,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  m: StandardMaterial | PBRMaterial,
  parent?: TransformNode,
) {
  const q = MeshBuilder.CreateBox(
    name,
    { width: w, height: h, depth: d },
    scene,
  );
  q.parent = parent ?? null;
  q.position.set(x, y, z);
  q.material = m;
  q.receiveShadows = true;
  return q;
}
function ball(
  name: string,
  diam: number,
  xyz: Vector3,
  scale: Vector3,
  m: StandardMaterial | PBRMaterial,
  parent?: TransformNode,
) {
  const q = MeshBuilder.CreateSphere(
    name,
    { diameter: diam, segments: 12 },
    scene,
  );
  q.parent = parent ?? null;
  q.position = xyz;
  q.scaling = scale;
  q.material = m;
  return q;
}
function cyl(
  name: string,
  h: number,
  top: number,
  bottom: number,
  pos: Vector3,
  m: StandardMaterial | PBRMaterial,
  parent?: TransformNode,
  tess = 10,
) {
  const q = MeshBuilder.CreateCylinder(
    name,
    { height: h, diameterTop: top, diameterBottom: bottom, tessellation: tess },
    scene,
  );
  q.parent = parent ?? null;
  q.position = pos;
  q.material = m;
  return q;
}
function landmarks() {
  const wood = textured("wood", "weathered_planks", 2),
    trim = material("poutre", "#4c3226"),
    stone = textured("stone", "rustic_stone_wall", 2);
  function beam(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: StandardMaterial | PBRMaterial = wood,
    solid = false,
  ) {
    const b = box("Décor", w, h, d, x, y, z, m);
    shadow.addShadowCaster(b);
    if (solid) obstacle(x, z, w / 2, d / 2);
    return b;
  }
  function logs(x: number, z: number) {
    obstacle(x, z, 2.24, 1.02);
    for (let row = 0; row < 4; row++)
      for (let j = 0; j < 5 - row; j++) {
        const b = cyl(
          "Rondin",
          4.4,
          0.405,
          0.42,
          V(x, 0.21 + row * 0.36, z + (j - (4 - row) / 2) * 0.416),
          trim,
          undefined,
          14,
        );
        b.rotation.z = Math.PI / 2;
        shadow.addShadowCaster(b);
        for (const s of [-1, 1]) {
          const cut = cyl(
            "Coupe",
            0.02,
            0.35,
            0.35,
            V(x + 2.2 * s, b.position.y, b.position.z),
            material("coupe", "#bd8956"),
          );
          cut.rotation.z = Math.PI / 2;
        }
      }
  }
  if (mountain) {
    const y = terrain(0, 27);
    beam(0, y + 2, 27, 0.37, 4.6, 0.38, trim, true);
    beam(0, y + 3.1, 27, 2.48, 0.29, 0.28, wood);
    for (const [x, z] of [
      [14, 12],
      [-18, -14],
      [4, 27],
      [-7, 21],
      [9, -1],
      [-5, -21],
    ]) {
      const y = terrain(x, z);
      obstacle(x, z, 0.63);
      for (let i = 0; i < 5; i++) {
        const rock = MeshBuilder.CreateIcoSphere(
          "Cairn",
          { radius: 1, subdivisions: 2 },
          scene,
        );
        rock.scaling.set(0.72 - i * 0.105, 0.25 - i * 0.024, 0.55 - i * 0.08);
        rock.position.set(x, y + 0.04 + i * 0.4 - i * i * 0.021, z);
        rock.rotation.y = i * 1.72;
        rock.material = stone;
        rock.receiveShadows = true;
        shadow.addShadowCaster(rock);
      }
    }
    for (let i = -6; i < 11; i++) {
      const z = i * 6 + 2,
        x = trail(z) + (i % 2 === 0 ? 2.45 : -2.45),
        y = terrain(x, z);
      beam(x, y + 0.59, z, 0.13, 1.4, 0.13, wood, true);
      beam(x, y + 1.12, z, 0.18, 0.18, 0.18, material("balisage", "#ba2817"));
    }
    return;
  }
  const water = MeshBuilder.CreateGround(
    "Torrent",
    { width: 500, height: 10 },
    scene,
  );
  water.position.set(0, -0.24, 4);
  const glass = material("Eau", "#152923");
  glass.alpha = 0.84;
  glass.emissiveColor = new Color3(0.022, 0.038, 0.049);
  glass.specularColor = new Color3(0.21, 0.26, 0.26);
  const tex = new Texture(assets + "forest_ground_04_normal.jpg", scene);
  tex.uScale = 92;
  tex.vScale = 4;
  tex.level = 0.57;
  glass.bumpTexture = tex;
  water.material = glass;
  const foam = material("Écume", "#d2eef0");
  foam.alpha = 0.13;
  const waves = Array.from({ length: 105 }, () => {
    const f = box(
      "Reflet",
      rng(0.32, 1.9),
      0.012,
      rng(0.015, 0.065),
      rng(-52, 52),
      -0.228,
      rng(0.95, 7.05),
      foam,
    );
    return f;
  });
  for (const x of [0, -14]) {
    for (let i = 0; i < 26; i++)
      beam(x, 0.02, 4 + (i - 12.5) * 0.41, 3.54, 0.2, 0.39, wood);
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 4; i++)
        beam(x + 1.76 * s, 0.43, -1 + i * 2.5, 0.16, 1.42, 0.16, trim, true);
      beam(x + 1.76 * s, 0.94, 4, 0.13, 0.15, 10.4, wood, true);
    }
  }
  for (const x of [5, 13])
    for (const z of [9.5, 13.5, 17.5])
      beam(x, 2.22, z, 0.42, 4.44, 0.42, trim, true);
  beam(9, 1.98, 17.5, 8, 4, 0.37, wood, true);
  for (const s of [-1, 1]) {
    const roof = beam(
      9 + 2.33 * s,
      5.04,
      13.5,
      5.18,
      0.27,
      10.5,
      mats.roof ?? textured("roof", "roof_tiles_14", 2),
    );
    roof.rotation.z = -s * 0.37;
  }
  for (const z of [9.5, 13.5, 17.5]) beam(9, 4.14, z, 9.3, 0.29, 0.31, trim);
  beam(9, 3.36, 9.5, 7.8, 1.22, 0.16, wood);
  for (const [x, z] of [
    [-8, -4],
    [13, -4],
    [-6, 13],
    [19, 12],
    [-22, 0],
  ])
    logs(x, z);
  const wheel = new TransformNode("Roue à aubes", scene);
  wheel.position.set(7, 1.66, 7.3);
  obstacle(7, 7.3, 2.13, 0.69);
  for (const s of [-1, 1]) {
    const ring = MeshBuilder.CreateTorus(
      "Jante",
      { diameter: 3.64, thickness: 0.19, tessellation: 48 },
      scene,
    );
    ring.material = trim;
    ring.parent = wheel;
    ring.position.z = 0.53 * s;
    ring.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    if (i < 6)
      box("Rayon", 0.14, 3.6, 0.21, 0, 0, 0, trim, wheel).rotation.z =
        (i * Math.PI) / 6;
    box(
      "Aube",
      0.32,
      0.16,
      1.34,
      Math.cos(a) * 1.84,
      Math.sin(a) * 1.84,
      0,
      wood,
      wheel,
    ).rotation.z = a;
  }
  cyl("Axe", 2.2, 0.51, 0.51, V(0, 0, 0.19), wood, wheel, 24).rotation.x =
    Math.PI / 2;
  solids.push({ min: V(4.98, -0.38, 6.65), max: V(9.02, 3.69, 7.96) });
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.1, engine.getDeltaTime() * 0.001);
    wheel.rotation.z += dt * 0.32;
    tex.uOffset -= dt * 0.15;
    for (const f of waves) {
      f.position.x += dt * 1.33;
      if (f.position.x > 52) f.position.x = -52;
    }
  });
}
function groundMesh() {
  const groundColor: number[] = [];
  const n = software ? 250 : 500,
    s = 500,
    p: number[] = [],
    idx: number[] = [],
    uv: number[] = [],
    norm: number[] = [];
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n; j++) {
      const x = (j / n) * s - s / 2,
        z = (i / n) * s - s / 2;
      p.push(x, terrain(x, z), z);
      uv.push((j / n) * 95, (i / n) * 95);
      const path = clamp(
          (Math.abs(x - trail(z)) - (mountain ? 1.95 : 1.3)) * 0.65,
          0,
          1,
        ),
        shade =
          0.69 +
          0.13 * Math.cos(x * 1.1 + z * 0.3) +
          0.15 * Math.sin(z * 0.9 + x * 0.48);
      if (mountain && Math.hypot(x, z) > 58) {
        const light = clamp(
          0.65 + terrain(x, z) * 0.013 + Math.sin(z * 1.6 + x) * 0.06,
          0.5,
          1.52,
        );
        groundColor.push(light * 0.73, light * 0.87, light, 1);
      } else
        groundColor.push(
          1 - path * (1 - shade * 0.78),
          1 - path * (1 - shade * 1.18),
          1 - path * (1 - shade * 0.55),
          1,
        );
    }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const a = i * (n + 1) + j;
      idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
    }
  VertexData.ComputeNormals(p, idx, norm);
  const mesh = new Mesh("Terrain des Hautes-Vosges", scene);
  const vd = new VertexData();
  vd.positions = p;
  vd.indices = idx;
  vd.normals = norm;
  vd.uvs = uv;
  vd.colors = groundColor;
  vd.applyToMesh(mesh);
  mesh.material = textured(
    "ground",
    meadow ? "grass_path_2" : mill ? "brown_mud_rocks_01" : "rocky_trail",
  );
  new GroundCover(mesh.material as PBRMaterial);
  mesh.material.backFaceCulling = false;
  mesh.receiveShadows = true;
  return mesh;
}
const obstacle = (x: number, z: number, rx: number, rz = rx) =>
  obstacles.push({ x, z, rx, rz });
function blocked(x: number, z: number, r = 0.38) {
  return obstacles.some(
    (o) => Math.abs(x - o.x) < o.rx + r && Math.abs(z - o.z) < o.rz + r,
  );
}
function farm() {
  const stone = textured("stone", "rustic_stone_wall", 2),
    wood = textured("wood", "weathered_planks", 2),
    trim = material("trim", "#38291f"),
    roof = textured("roof", "roof_tiles_14", 3),
    window = material("window", "#17212a"),
    light = material("light", "#fdc770");
  light.emissiveColor = new Color3(0.35, 0.19, 0.04);
  const x = 0,
    z = 11,
    w = 11,
    d = 8,
    h = 3.7;
  const wall = (
    name: string,
    ww: number,
    hh: number,
    dd: number,
    xx: number,
    yy: number,
    zz: number,
    m: StandardMaterial | PBRMaterial,
  ) => {
    const a = box(name, ww, hh, dd, xx, yy, zz, m);
    shadow.addShadowCaster(a);
    return a;
  };
  wall("Grès arrière", w, h, 0.45, x, h / 2, z + d / 2, stone);
  obstacle(x, z + d / 2, w / 2, 0.27);
  for (const s of [-1, 1]) {
    wall("Mur latéral", 0.45, h, d, x + (s * w) / 2, h / 2, z, stone);
    obstacle(x + (s * w) / 2, z, 0.27, d / 2);
  }
  for (const s of [-1, 1]) {
    wall("Façade", 4.2, h, 0.45, x + s * 3.4, h / 2, z - d / 2, stone);
    obstacle(x + s * 3.4, z - d / 2, 2.1, 0.27);
  }
  wall("Linteau", 2.6, 1.3, 0.45, x, 3.05, z - d / 2, stone);
  wall("Sol intérieur", w, 0.09, d, x, 0.04, z, wood);
  for (const s of [-1, 1]) {
    const r = wall("Toit en pente", 6.9, 0.28, 9.3, x + s * 2.85, 4.9, z, roof);
    r.rotation.z = -s * 0.43;
    for (let i = 0; i < 14; i++) {
      const a = box(
        "Ligne de tuiles",
        0.058,
        0.09,
        9.35,
        x + s * (0.2 + i * 0.42),
        6.2 - i * 0.19,
        z,
        trim,
      );
      a.rotation.z = -s * 0.43;
    }
  }
  wall("Cheminée", 0.8, 2, 0.8, 3, 6, z + 1, stone);
  for (const s of [-1, 1]) {
    for (const px of [2.4, 4.3]) {
      wall(
        "Cadre fenêtre",
        1.25,
        1.45,
        0.12,
        s * px,
        1.9,
        z - d / 2 - 0.26,
        trim,
      );
      wall("Fenêtre", 1.05, 1.23, 0.14, s * px, 1.9, z - d / 2 - 0.33, window);
      wall(
        "Croisillon vertical",
        0.07,
        1.3,
        0.18,
        s * px,
        1.9,
        z - d / 2 - 0.43,
        wood,
      );
      wall(
        "Croisillon horizontal",
        1.12,
        0.07,
        0.18,
        s * px,
        1.9,
        z - d / 2 - 0.43,
        wood,
      );
    }
  }
  const sign = box("Enseigne", 4.4, 0.75, 0.16, 0, 3.15, 6.25, wood);
  const dt = document.createElement("canvas");
  dt.width = 1024;
  dt.height = 192;
  const ctx = dt.getContext("2d")!;
  ctx.fillStyle = "#59422c";
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = "#e7d2a2";
  ctx.lineWidth = 7;
  ctx.strokeRect(12, 12, 1000, 168);
  ctx.fillStyle = "#f8e6bf";
  ctx.font = "bold 69px Georgia";
  ctx.textAlign = "center";
  ctx.fillText("FERME DES TOFAILLES", 512, 116);
  const sm = material("sign", "#ffffff");
  sm.diffuseTexture = new Texture(dt.toDataURL(), scene);
  sign.material = sm;
  for (const s of [-1, 1]) {
    const lantern = box(
      "Lanterne",
      0.28,
      0.45,
      0.28,
      s * 1.65,
      2.6,
      6.55,
      light,
    );
    shadow.addShadowCaster(lantern);
    for (let i = 0; i < 3; i++) {
      const table = box(
        "Table en bois",
        2,
        0.11,
        1.1,
        s * 3.4,
        0.8,
        10 + i * 1.5,
        wood,
      );
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          box(
            "Pied table",
            0.12,
            0.8,
            0.12,
            table.position.x + a * 0.8,
            0.4,
            table.position.z + b * 0.42,
            trim,
          );
      obstacle(table.position.x, table.position.z, 1, 0.55);
    }
  }
  obstacle(-6.67, 13, 0.52, 0.85);
  for (const s of [-1, 1]) obstacle(s * 13.6, 6, 5.67, 0.08);
  for (let i = 0; i < 13; i++) {
    const l = cyl(
      "Bûches",
      1.7,
      0.32,
      0.38,
      V(-7 + (i % 3) * 0.33, 0.22 + Math.floor(i / 3) * 0.31, 13),
      wood,
    );
    l.rotation.x = Math.PI / 2;
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const xx = s * (8 + i * 1.4);
      wall("Piquet", 0.15, 1.2, 0.15, xx, 0.6, 6, wood);
      if (i < 8) wall("Clôture", 1.4, 0.13, 0.11, xx + s * 0.7, 0.86, 6, wood);
    }
}
// Merge small static details by material to avoid a draw per nail or board.
function architecture() {
  const start = scene.meshes.length,
    rand = seeded(6104);
  const oak = textured("chêne", "weathered_planks", 1);
  oak.albedoColor.set(0.51, 0.39, 0.29);
  const iron = material("Fonte vieillie", "#302e2a");
  const granite = textured("granit", "mossy_rock", 1);
  const beam = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
    m: StandardMaterial | PBRMaterial = oak,
  ) => {
    const b = box("Menuiserie", w, h, d, x, y, z, m);
    b.rotation.z = angle;
    return b;
  };
  if (meadow) {
    const glass = material("verre du grenier", "#1d2626");
    const frame = material("cadre en mélèze", "#996a41");
    for (const z of [6.45, 15.46]) {
      for (let i = -25; i <= 25; i++) {
        const x = i * 0.213,
          h = 2.49 - 0.452 * Math.abs(x);
        beam(
          x,
          3.675 + h / 2,
          z,
          0.206,
          h,
          0.115,
          0,
          i % 5 === 0 ? oak : mats.wood,
        );
      }
      for (const side of [-1, 1]) {
        beam(2.93 * side, 4.87, z - 0.18, 6.52, 0.23, 0.22, -side * 0.43);
        beam(2.42 * side, 4.31, z - 0.11, 0.19, 1.35, 0.2);
        beam(1.69 * side, 4.34, z - 0.125, 1.83, 0.13, 0.14, side * 0.73);
        for (let j = 0; j < 7; j++) {
          const x = side * (0.56 + 0.795 * j);
          beam(x, 6.01 - 0.457 * Math.abs(x), z - 0.1, 0.146, 0.22, 0.52);
        }
        for (const y of [4.12, 4.58])
          for (const dir of [-1, 1])
            beam(dir * 0.204, y, z - 0.19, 0.357, 0.413, 0.085, 0, glass);
        beam(side * 0.437, 4.36, z - 0.23, 0.074, 1.06, 0.12, 0, frame);
        beam(0, 4.36 + side * 0.517, z - 0.23, 1.15, 0.095, 0.15, 0, frame);
        beam(
          0.74 * side,
          4.35,
          z - 0.13,
          0.45,
          1.08,
          0.12,
          0,
          mats["Vert sapin"],
        );
      }
      beam(0, 4.34, z - 0.12, 0.94, 1.08, 0.104);
      beam(0, 5.48, z - 0.12, 0.19, 1.1, 0.19);
      beam(0, 3.7, z - 0.13, 11.86, 0.19, 0.23);
    }
    for (const sign of [-1, 1]) {
      for (const k of [1.32, 3.35, 5.4]) {
        beam(sign * k, 1.79, 6.48, 0.15, 3.62, 0.17);
        for (const y of [0.31, 1.08, 2.77, 3.48])
          beam(sign * k, y, 6.38, 0.054, 0.054, 0.035, 0, iron);
      }
      for (let j = 0; j < 13; j++) {
        const x = sign * (1.495 + j * 0.335);
        beam(x, 0.24, 6.615, 0.324, 0.46, 0.32, 0, granite);
      }
      for (const x of [2.4, 4.3]) {
        const u = sign * x;
        beam(u, 0.978, 6.32, 1.17, 0.264, 0.378, 0, oak);
        for (let j = 0; j < 3; j++)
          beam(u, 0.889 + j * 0.089, 6.117, 1.24, 0.019, 0.024, 0, frame);
        for (let j = 0; j < 32; j++) {
          const xx = u + rand(-0.54, 0.54),
            y = rand(1.095, 1.22),
            z = rand(6.09, 6.35);
          ball(
            "Feuille",
            0.125,
            V(xx, y, z),
            V(1, 0.75, 1.3),
            material("Géraniums", "#324522"),
          ).rotation.z = rand(-1, 1);
          if (j % 2)
            ball(
              "Fleur",
              0.078,
              V(xx, y + 0.074, z),
              V(1, 0.92, 1),
              material("Pétales", "#a51f18"),
            );
        }
      }
      for (const side of [-1, 1]) {
        beam(sign * 1.65 + 0.137 * side, 2.6, 6.39, 0.025, 0.5, 0.036, 0, iron);
        beam(sign * 1.65, 2.6 + side * 0.23, 6.55, 0.37, 0.056, 0.39, 0, iron);
      }
      beam(sign * 6.02, 3.48, 11, 0.16, 0.15, 9.45, 0, iron);
      beam(sign * 5.79, 1.74, 7, 0.13, 3.48, 0.14, 0, iron);
      for (let j = 0; j < 9; j++)
        beam(
          sign * (8.66 + j * 1.4),
          0.46,
          6,
          1.42,
          0.09,
          0.08,
          rand(-0.065, 0.065),
        );
    }
    beam(3, 7, 12, 1.05, 0.17, 1.05, 0, granite);
    beam(3, 7.23, 12, 0.44, 0.33, 0.41, 0, iron);
    beam(0, 6.4, 11, 0.29, 0.12, 9.47, 0, oak);
    beam(0, 0.098, 6.62, 2.58, 0.13, 0.8, 0, granite);
    for (const side of [-1, 1]) {
      beam(side * 1.23, 1.22, 6.59, 0.144, 2.48, 0.33);
      beam(side * 1.22, 2.489, 6.51, 0.29, 0.14, 0.41);
      for (let j = 0; j < 10; j++)
        beam(side * 5.3, 1.06, 7.51 + j * 0.78, 0.15, 2.1, 0.76, 0, oak);
    }
    beam(0, 2.48, 6.53, 2.38, 0.18, 0.27);
    for (let j = 0; j < 9; j++) beam(0, 3.58, 7.3 + j * 0.9, 10.94, 0.34, 0.19);
    for (let j = 0; j < 35; j++)
      beam(-5.17 + 0.304 * j, 1.45, 14.67, 0.297, 2.94, 0.11, 0, oak);
  } else if (mill) {
    for (const x of [-14, 0]) {
      for (let i = 0; i < 26; i++) {
        const z = 4 + (i - 12.5) * 0.41;
        for (const side of [-1, 1])
          beam(
            x + side * 1.36,
            0.129,
            z,
            0.062,
            0.015,
            0.062,
            rand(-1, 1),
            iron,
          );
      }
      for (const side of [-1, 1]) {
        beam(x + 1.76 * side, 0.5, 4, 0.09, 0.095, 10.42);
        for (let i = 0; i < 5; i++) {
          beam(
            x + 1.76 * side,
            1.113,
            -1 + i * 2.5,
            0.202,
            0.084,
            0.2,
            0,
            iron,
          );
          beam(
            x + 1.76 * side,
            0.87,
            -1 + i * 2.5,
            0.187,
            0.088,
            0.19,
            0,
            iron,
          );
        }
      }
    }
    for (let j = 0; j < 29; j++) {
      const x = 4.94 + j * 0.29,
        h = 1.75 - Math.abs(9 - x) * 0.39;
      beam(x, 4.15 + h / 2, 9.34, 0.274, h, 0.14);
    }
    for (const sign of [-1, 1]) {
      beam(9 + 2.35 * sign, 5.04, 8.25, 5.14, 0.24, 0.25, -sign * 0.37);
      for (const z of [9.5, 13.5, 17.5])
        beam(9 + 3.26 * sign, 3.49, z - 0.25, 2.04, 0.21, 0.23, sign * 0.77);
      for (let k = 0; k < 8; k++)
        beam(9 + 4 * sign, 1.27, 10 + k, 0.22, 2.5, 0.944, 0, mats.wood);
    }
    beam(9, 4.23, 9.14, 8.45, 0.175, 0.21);
    for (let j = 0; j < 13; j++)
      beam(9, 5.99, 8.31 + 0.8 * j, 0.26, 0.12, 0.87);
    for (const b of scene.meshes)
      if (b.name === "Rondin")
        b.material =
          mats["pine bark"] ??
          mats["rondins"] ??
          textured("rondins", "pine_bark", 2);
  } else {
    const y = terrain(0, 27);
    for (const side of [-1, 1]) {
      beam(0.47 * side, y + 2.59, 26.83, 1.43, 0.123, 0.16, side * 0.8);
      beam(0.42 * side, y + 0.42, 27, 0.56, 0.89, 0.92, 0.19 * side, granite);
    }
    for (let j = 0; j < 8; j++)
      beam(0, y + 0.68 + j * 0.46, 26.78, 0.09, 0.095, 0.07, 0, iron);
  }
  const count = mountain ? 320 : mill ? 165 : 125;
  for (let i = 0; i < count; i++) {
    let x = rand(-31, 31),
      z = rand(-26, 30),
      size = rand(0.046, 0.22);
    if (mill) {
      z = 4 + (i % 2 ? 1 : -1) * rand(2.35, 4.29);
      if (Math.abs(x) < 2.06 || Math.abs(x + 14) < 2.05) continue;
      size = rand(0.13, 0.74);
    } else if (mountain) {
      z = rand(-30, 43);
      x = trail(z) + (i % 2 ? 1 : -1) * rand(1.89, 17);
      size = rand(0.088, 0.46);
      if (i < 110) {
        x = rand(-69, -33);
        z = rand(8, 78);
        size = rand(2, 8);
      }
    } else if (Math.abs(x) < 6 && z > 6) continue;
    const r = MeshBuilder.CreateIcoSphere(
      "Grès vosgien",
      { subdivisions: 2, radius: 1, flat: false },
      scene,
    );
    const v = r.getVerticesData("position")!;
    for (let j = 0; j < v.length; j += 3) {
      const k =
        1 + 0.14 * Math.sin(6 * v[j] + 2 * v[j + 2]) * Math.cos(5 * v[j + 1]);
      v[j] *= k;
      v[j + 1] *= k;
      v[j + 2] *= k;
    }
    r.setVerticesData("position", v);
    r.position.set(x, mill ? -0.36 : terrain(x, z) - size * 0.14, z);
    r.scaling.set(size * rand(0.86, 1.53), size * rand(0.52, 1.08), size);
    r.rotation.set(rand(-0.32, 0.32), rand(0, 6), rand(-0.31, 0.31));
    r.material = granite;
  }
  const groups = new Map<unknown, Mesh[]>();
  for (const m of scene.meshes.slice(start)) {
    if (!(m instanceof Mesh)) continue;
    const list = groups.get(m.material) ?? [];
    list.push(m);
    groups.set(m.material, list);
  }
  for (const list of groups.values()) {
    const merged = Mesh.MergeMeshes(list, true, true);
    if (!merged) continue;
    merged.receiveShadows = true;
    merged.freezeWorldMatrix();
    if (merged.material !== granite) shadow.addShadowCaster(merged);
  }
}

function fallbackTree(x: number, z: number, h: number) {
  const trunk = cyl(
    "Sapin tronc",
    h,
    0.17,
    0.42,
    V(x, terrain(x, z) + h / 2, z),
    material("bark", "#584b39"),
  );
  for (let a = 0; a < 5; a++) {
    const q = cyl(
      "Aiguilles",
      h * 0.37,
      0,
      h * (0.42 - a * 0.044),
      V(x, terrain(x, z) + h * (0.35 + a * 0.145), z),
      material(
        "pine" + a,
        ["#263d2c", "#2d4934", "#34533a", "#38583e", "#46694a"][a],
      ),
      undefined,
      9,
    );
    if (Math.hypot(x, z) < 28) shadow.addShadowCaster(q);
  }
  if (Math.hypot(x, z) < 28) shadow.addShadowCaster(trunk);
}

function addForestBackdrop() {
  const rng = seeded(757);
  const bark = textured("pine bark", "pine_bark", 1);
  (bark.albedoTexture as Texture).vScale = (
    bark.bumpTexture as Texture
  ).vScale = 8;
  bark.albedoColor.set(0.47, 0.44, 0.38);
  const leaves = material("Aiguilles", "#96ac7c");
  leaves.diffuseTexture = new Texture(assets + "branch.webp", scene);
  leaves.diffuseTexture.hasAlpha = true;
  leaves.useAlphaFromDiffuseTexture = true;
  leaves.transparencyMode = 1;
  leaves.alphaCutOff = 0.36;
  leaves.backFaceCulling = false;
  leaves.twoSidedLighting = true;
  leaves.specularColor = Color3.Black();
  leaves.emissiveColor = new Color3(0.102, 0.143, 0.067);
  for (let variant = 0; variant < 5; variant++) {
    const trunk = cyl("Épicéa", 1, 0.002, 0.033, V(), bark, undefined, 12);
    trunk.isVisible = false;
    const p: number[] = [],
      uv: number[] = [],
      idx: number[] = [],
      norm: number[] = [],
      colors: number[] = [];
    for (let i = 0; i < (software ? 55 : 132); i++) {
      const y = 0.148 + i / (software ? 65 : 156),
        a = i * 2.39996 + rng(-0.24, 0.24),
        l = (0.018 + 0.19 * Math.pow(1 - y, 0.74)) * rng(0.69, 1.2),
        w = l * 0.87,
        c = Math.cos(a),
        s = Math.sin(a),
        sag = l * rng(0.04, 0.44),
        lum = 0.54 + y * 0.44 + rng(-0.08, 0.12);
      for (const tilt of [-0.67, 0.67]) {
        const k = p.length / 3;
        for (let j = 0; j <= 3; j++) {
          const f = j / 3;
          for (const sign of [-1, 1]) {
            const r = sign * w * (0.64 + 0.4 * f);
            p.push(
              c * f * l - s * r,
              y - sag * f + 0.018 * f * f + tilt * r,
              s * f * l + c * r,
            );
            uv.push(sign < 0 ? 0.627 : 0.965, 0.17 + 0.408 * f);
            colors.push(lum, lum, lum, 1);
          }
          if (j) {
            const b = k + j * 2;
            idx.push(b - 2, b, b + 1, b - 2, b + 1, b - 1);
          }
        }
      }
    }
    VertexData.ComputeNormals(p, idx, norm);
    const mesh = new Mesh("Branches", scene),
      vd = new VertexData();
    vd.positions = p;
    vd.indices = idx;
    vd.normals = norm;
    vd.uvs = uv;
    vd.colors = colors;
    vd.applyToMesh(mesh);
    mesh.material = leaves;
    mesh.isVisible = false;
    const layout = seeded(833 + variant * 1547);
    for (let i = 0; i < 53; i++) {
      const a = layout(0, 6.283),
        r = i < 40 ? layout(21, 70) : layout(54, 225),
        x = Math.sin(a) * r,
        z = Math.cos(a) * r;
      if (
        clear(x, z) ||
        blocked(x, z, 0.9) ||
        (Math.abs(x) < 4 && z < 4 && z > -40)
      )
        continue;
      const h = layout(11, 24),
        base = terrain(x, z) - 0.23,
        rot = layout(0, 6.28);
      for (const src of [mesh, trunk]) {
        const t = src.createInstance("Sapin");
        t.position.set(x, base + (src === trunk ? h * 0.5 : 0), z);
        t.scaling.setAll(h);
        t.rotation.y = rot;
        t.isVisible = true;
        t.freezeWorldMatrix();
        if (r < 32) shadow.addShadowCaster(t);
      }
      obstacle(x, z, 0.015 * h);
    }
  }
  meadowGrass(scene, rng, software || mobile);
  distantForest(scene, rng, software || mobile);
}
async function details() {
  const sky = new HDRCubeTexture(
    assets + "sky.hdr",
    scene,
    software ? 96 : 256,
    false,
    true,
    false,
    !software,
  );
  scene.environmentTexture = sky;
  for (const name of ["window", "Eau"]) {
    const mat = mats[name] as StandardMaterial;
    if (mat) {
      const reflect = sky.clone()!;
      reflect.level = name === "window" ? 0.25 : 0.22;
      mat.reflectionTexture = reflect;
      mat.specularPower = 72;
    }
  }
  scene.environmentIntensity = 0.57;
  // Keep the 4K panorama separate from the lower-resolution HDR light probe.
  const dome = new PhotoDome(
    "Ciel des crêtes",
    assets + "ciel.jpg",
    { resolution: 64, size: 622, generateMipMaps: true, faceForward: false },
    scene,
  );
  dome.mesh.applyFog = false;
  dome.mesh.infiniteDistance = true;
  dome.mesh.isPickable = false;
  dome.rotation.y = 1.1;

  const f = await SceneLoader.ImportMeshAsync("", assets, "fern.glb", scene);
  for (const src of f.meshes) {
    if (!(src instanceof Mesh) || !src.getTotalVertices()) continue;
    src.bakeCurrentTransformIntoVertices();
    src.parent = null;
    src.isVisible = false;
    src.receiveShadows = true;
    const radius = src.getBoundingInfo().boundingSphere.radius || 1;
    for (let i = 0; i < (software ? 24 : mobile ? 100 : 370); i++) {
      const x = rng(-32, 32),
        z = rng(-32, 32);
      if (
        clear(x, z) ||
        Math.abs(x) < 3 ||
        (Math.abs(x) < 7 && z > 4 && z < 16)
      )
        continue;
      const t = src.createInstance("Fougère");
      t.position.set(x, terrain(x, z), z);
      t.scaling.setAll(rng(0.27, 0.75) / radius);
      t.rotation.y = rng(0, 6.28);
      t.isVisible = true;
      t.freezeWorldMatrix();
    }
  }
  if (!meadow) return;
  const wood = mats.wood,
    trim = mats.trim;
  for (const side of [-1, 1]) {
    for (const x of [1.32, 3.35, 5.41])
      box("Poutre", 0.15, 3.75, 0.2, side * x, 1.88, 6.61, wood);
    for (const x of [2.4, 4.3]) {
      box("Appui", 1.45, 0.12, 0.38, side * x, 1.15, 6.51, wood);
      for (const d of [-1, 1]) {
        const xx = side * x + d * 0.76;
        box(
          "Volet",
          0.26,
          1.44,
          0.09,
          xx,
          1.9,
          6.55,
          material("Vert sapin", "#345047"),
        );
        for (let j = 0; j < 9; j++)
          box("Lame", 0.25, 0.025, 0.055, xx, 1.36 + j * 0.133, 6.49, trim);
      }
    }
  }
  box("Traverse", 11.3, 0.19, 0.2, 0, 3.67, 6.51, trim);
  const fire = new PointLight("Lumière intérieure", V(0, 2.7, 9), scene);
  fire.diffuse = new Color3(1, 0.53, 0.2);
  fire.intensity = 14;
  fire.range = 9;
}
async function loadAsset(folder: string) {
  try {
    const url = assets + folder + "/";
    const response = await fetch(url + folder + "_1k.gltf", { method: "HEAD" });
    if (!response.ok) throw Error("missing");
    const result = await SceneLoader.ImportMeshAsync(
      "",
      url,
      folder + "_1k.gltf",
      scene,
    );
    return result.meshes;
  } catch (e) {
    console.warn("Asset non disponible", folder, e);
    return [];
  }
}
async function forest() {
  const rng = seeded(535);
  const source = (
    await SceneLoader.ImportMeshAsync(
      "",
      assets,
      "forest-small.glb",
      scene,
    ).catch(() => ({ meshes: [] }))
  ).meshes;
  let meshes = source.filter(
    (m) => m instanceof Mesh && m.getTotalVertices() > 0,
  ) as Mesh[];
  if (meshes.length) {
    for (const m of meshes) {
      m.receiveShadows = true;
      m.computeWorldMatrix(true);
      m.bakeCurrentTransformIntoVertices();
      m.parent = null;
      m.position.setAll(0);
      m.rotation.setAll(0);
      m.rotationQuaternion = null;
      m.scaling.setAll(1);
    }
    const min = meshes.reduce(
      (v, m) => Math.min(v, m.getBoundingInfo().boundingBox.minimumWorld.y),
      Infinity,
    );
    const max = meshes.reduce(
      (v, m) => Math.max(v, m.getBoundingInfo().boundingBox.maximumWorld.y),
      -Infinity,
    );
    const ht = max - min || 1;
    for (let i = 0; i < 64; i++) {
      let x = rng(-220, 220),
        z = rng(-220, 220);
      if (i < 105) {
        const a = rng(0, 6.283),
          r = rng(20, 66);
        x = Math.sin(a) * r;
        z = Math.cos(a) * r;
      }
      if (
        clear(x, z) ||
        Math.hypot(x, z) < 17 ||
        (Math.abs(x) < 4 && z < 4 && z > -45)
      )
        continue;
      const height = rng(3, 8),
        s = height / ht;
      const y = terrain(x, z) - min * s,
        rot = rng(0, 6.28);
      for (const m of meshes) {
        const inst = m.createInstance("Sapin");
        inst.position.set(x, y, z);
        inst.scaling.setAll(s);
        inst.rotation.y = rot;
        if (Math.hypot(x, z) < 35) shadow.addShadowCaster(inst);
      }
      if (Math.hypot(x, z) < 90) obstacle(x, z, 0.35);
    }
    for (const m of meshes) m.isVisible = false;
  } else
    for (let i = 0; i < 110; i++) {
      let x = rng(-70, 70),
        z = rng(-70, 70);
      if (Math.hypot(x, z) < 16) continue;
      fallbackTree(x, z, rng(6, 13));
      obstacle(x, z, 0.35);
    }
  addForestBackdrop();
  const rock = await loadAsset("rock_moss_set_01");
  const rocks = rock.filter(
    (m) => m instanceof Mesh && m.getTotalVertices() > 0,
  ) as Mesh[];
  for (let i = 0; i < 48; i++) {
    const x = rng(-72, 72),
      z = rng(-72, 72);
    if (clear(x, z) || Math.hypot(x, z) < 17) continue;
    const s = rng(0.5, 1.8);
    if (rocks.length) {
      const part = rocks[i % rocks.length];
      const r = part.clone("Rocher", null)!;
      r.position.set(x, terrain(x, z), z);
      r.scaling.scaleInPlace(s);
      r.rotation.y = rng(0, 6.28);
      r.receiveShadows = true;
      r.setEnabled(true);
    } else {
      const r = MeshBuilder.CreateIcoSphere(
        "Rocher",
        { radius: s, subdivisions: 2 },
        scene,
      );
      r.position.set(x, terrain(x, z) + s * 0.35, z);
      r.scaling.y = 0.65;
      r.material = material("rock", "#777d71");
      r.receiveShadows = true;
    }
    obstacle(x, z, s * 0.6);
  }
  for (const r of rock) r.setEnabled(false);
  potatoSource = await loadAsset("sweet_potato");
  for (const m of potatoSource) m.setEnabled(false);
}
let food: TransformNode,
  fingers: Array<(open: number) => void> = [],
  throwing = 0,
  duration = 0,
  pending = -1;
function grip(w: number) {
  fingers = [];
  const leather = mats.leather ?? textured("leather", "brown_leather", 1.4),
    seam = material("couture", "#ab8255"),
    cloth = (mats.manche ??
      textured("manche", "poly_wool_herringbone", 2)) as PBRMaterial;
  cloth.albedoColor.set(0.155, 0.225, 0.19);
  const arm = cyl(
    "Manche",
    0.54,
    0.19,
    0.24,
    V(0.146, -0.205, -0.298),
    cloth,
    held,
    24,
  );
  arm.rotation.set(1.74, -0.33, 0.07);
  for (let i = 0; i < 5; i++) {
    const cuff = cyl(
      "Poignet",
      0.022,
      0.19,
      0.19,
      V(0.04 + i * 0.007, -0.151 - i * 0.004, -0.073 - i * 0.02),
      i === 2 ? seam : leather,
      held,
      32,
    );
    cuff.rotation.copyFrom(arm.rotation);
  }
  ball(
    "Gant",
    0.22,
    V(0.012, -0.119, 0.043),
    V(1.05, 0.6, 1.37),
    leather,
    held,
  );
  // Continuous leather shells. Bend each digit along its own variable-radius arc.
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4,
      side = thumb ? -1 : 1;
    const digit = new TransformNode("Articulation", scene);
    digit.parent = held;
    digit.position.set(
      thumb ? -0.052 : 0.071,
      -0.116,
      thumb ? -0.035 : -0.012 + i * 0.048,
    );
    digit.rotation.x = thumb ? 0.15 : (1.5 - i) * 0.063;
    const length = thumb ? 0.184 : 0.19 - 0.004 * i - 0.017 * (i === 3 ? 1 : 0);
    const girth = thumb ? 0.033 : 0.0265 - i * 0.001;
    const rings = 29,
      segments = 22;
    const idx: number[] = [],
      uv: number[] = [],
      colors: number[] = [];
    const coords = new Float32Array((rings + 1) * (segments + 1) * 3),
      norms = coords.slice();
    const mesh = new Mesh("Gant cousu", scene);
    mesh.parent = digit;
    mesh.material = leather;
    mesh.alwaysSelectAsActiveMesh = true;
    for (let k = 0; k <= rings; k++)
      for (let j = 0; j <= segments; j++) {
        const n = k * (segments + 1) + j;
        if (k < rings && j < segments)
          idx.push(
            n,
            n + 1,
            n + segments + 1,
            n + 1,
            n + segments + 2,
            n + segments + 1,
          );
        const t = k / rings;
        uv.push((j / segments) * 0.52, t * 0.62);
        const stitch = (j === 5 || j === 16) && k % 3 !== 0,
          fold = k === 10 || k === 18;
        const v = stitch ? 1.67 : fold ? 0.55 : 0.76 + 0.25 * t;
        colors.push(v, v, v, 1);
      }
    const sculpt = (open: number) => {
      let x = 0,
        y = -0.012;
      for (let k = 0; k <= rings; k++) {
        const t = k / rings;
        const bend =
          side *
          (0.85 +
            open * 0.52 -
            (1 - open) *
              ((w === 3 ? 1.97 : 1.75) * t + Math.sin(t * 6.28) * -0.082));
        x += (Math.sin(bend) * length) / rings;
        y += (Math.cos(bend) * length) / rings;
        const r =
          girth *
          (1.07 - 0.22 * t + 0.053 * Math.cos(6 * Math.PI * t)) *
          Math.sqrt(Math.max(0.0001, 1 - Math.max(0, (t - 0.82) / 0.18) ** 2));
        for (let j = 0; j <= segments; j++) {
          const a = (j * 2 * Math.PI) / segments,
            ridge = j === 5 || j === 16 ? 1.052 : 1;
          const n = (k * (segments + 1) + j) * 3;
          coords[n] = x + r * Math.cos(a) * Math.cos(bend) * ridge;
          coords[n + 1] = y - r * Math.cos(a) * Math.sin(bend) * ridge;
          coords[n + 2] = r * Math.sin(a) * ridge;
        }
      }
      VertexData.ComputeNormals(coords, idx, norms);
    };
    sculpt(0);
    const vd = new VertexData();
    vd.positions = coords;
    vd.normals = norms;
    vd.indices = idx;
    vd.uvs = uv;
    vd.colors = colors;
    vd.applyToMesh(mesh, true);
    let last = 0;
    fingers.push((open) => {
      if (open === last) return;
      last = open;
      sculpt(open);
      mesh.updateVerticesData("position", coords);
      mesh.updateVerticesData("normal", norms);
    });
  }
}
function gesture(dt: number, bob: number) {
  const progress = duration ? 1 - throwing / duration : 1;
  const wind = Math.sin(Math.PI * Math.min(1, progress / 0.32)),
    swing = Math.sin(Math.PI * clamp((progress - 0.25) / 0.55, 0, 1)),
    recover = Math.sin(Math.PI * clamp((progress - 0.48) / 0.52, 0, 1));
  const side = weapon === 2 ? 1.7 : weapon === 4 ? 0.22 : 1;
  held.position.set(
    (mobile && innerWidth < innerHeight ? 0.115 : 0.286) +
      side * (wind * 0.084 - swing * 0.14),
    -0.208 + bob + wind * 0.047 + swing * 0.106 - recover * 0.17,
    0.62 - wind * 0.14 + swing * 0.24,
  );
  held.rotation.set(
    0.09 - wind * 0.57 + swing * 0.74,
    -0.31 + side * (wind * 0.43 - swing * 0.4),
    -0.14 + side * (wind * 0.58 - swing * 0.55),
  );
  const open =
    clamp((progress - 0.26) * 7, 0, 1) * clamp((0.94 - progress) * 6, 0, 1);
  fingers.forEach((f) => f(open));
  if (pending >= 0 && progress >= 0.33) {
    const w = pending;
    pending = -1;
    const forward = cam.getForwardRay().direction;
    const from = cam.position.clone();
    if (guest) send({ t: "shoot", ...pose(), dir: forward.asArray(), w });
    else createProjectile(w, from, forward);
    if (w === 7) sound(79, 0.23, "sawtooth", 0.13);
    sound(w === 4 ? 470 : 180, 0.12, "triangle", 0.07);
  }
  food.setEnabled(progress < 0.33 || progress > 0.84);
  food.scaling.setAll(
    progress > 0.84 ? clamp((progress - 0.84) / 0.16, 0.01, 1) : 1,
  );
  if (weapon === 7) {
    held.position.set(
      mobile && innerWidth < innerHeight ? 0.115 : 0.225,
      -0.35 + bob,
      0.708 - 0.066 * swing,
    );
    held.rotation.set(0.078 - 0.06 * swing, -0.126, 0);
    food.setEnabled(true);
    food.scaling.setAll(1);
  }
  throwing = Math.max(0, throwing - dt);
}
function heldObject(w: number) {
  held?.dispose();
  held = new TransformNode("Objet en main", scene);
  held.parent = cam;
  held.position.set(0.37, -0.33, 0.7);
  held.rotation.set(0.16, -0.35, 0.03);
  grip(w);
  food = new TransformNode("Aliment", scene);
  food.parent = held;
  const m = material("food" + w, data[w].color);
  if (w === 6) candy(food);
  if (w === 7) rifle(food);
  if (w === 0) {
    const originals = potatoSource.filter(
      (m) => m instanceof Mesh && m.getTotalVertices() > 0,
    );
    if (originals.length) {
      for (const original of originals) {
        const copy = original.clone("Patate scannée", food)!;
        copy.setEnabled(true);
        copy.position.set(0, 0.004, 0.04);
        copy.rotationQuaternion = null;
        copy.rotation.set(0.34, 0.16, -0.68);
        const extent = copy.getBoundingInfo().boundingBox.extendSize;
        copy.scaling.setAll(0.158 / Math.max(extent.x, extent.y, extent.z));
      }
    } else
      ball(
        "Pomme de terre",
        0.32,
        V(0, 0.004, 0.04),
        V(0.85, 0.76, 1.34),
        m,
        food,
      );
    if (!originals.length)
      for (let i = 0; i < 15; i++)
        ball(
          "Œil",
          0.024,
          V(rng(-0.1, 0.1), rng(0.08, 0.13), rng(-0.13, 0.14)),
          V(1, 0.4, 1),
          material("eye", "#6d503a"),
          food,
        );
  }
  if (w === 1) {
    const pot = cyl(
      "Cocotte",
      0.18,
      0.36,
      0.28,
      V(0, 0, 0.03),
      material("cast", "#242a26"),
      food,
    );
    pot.rotation.z = 0.2;
    for (let i = 0; i < 14; i++)
      box(
        "Tofaille",
        0.07,
        0.05,
        0.08,
        rng(-0.12, 0.12),
        rng(0.075, 0.12),
        rng(-0.11, 0.16),
        m,
        food,
      );
  }
  if (w === 2) {
    const sa = cyl("Saucisson", 0.44, 0.13, 0.14, V(0, 0.04, 0.05), m, food);
    sa.rotation.z = 0.95;
    for (const s of [-1, 1])
      ball(
        "Ficelle",
        0.06,
        V(s * 0.18, 0.04 - s * 0.12, 0.05),
        V(0.6, 1, 0.8),
        material("twine", "#dac2a0"),
        food,
      );
  }
  if (w === 3) {
    cyl("Munster", 0.12, 0.32, 0.32, V(0, 0.04, 0.03), m, food);
    for (let i = 0; i < 8; i++)
      ball(
        "Croûte",
        0.028,
        V(rng(-0.12, 0.12), 0.1, rng(-0.1, 0.15)),
        V(1, 0.2, 1),
        material("rind", "#db8436"),
        food,
      );
  }
  if (w === 4) {
    for (let i = 0; i < 18; i++)
      ball(
        "Brimbelle",
        0.083,
        V(rng(-0.11, 0.11), rng(-0.015, 0.09), rng(-0.09, 0.16)),
        V(1, 1, 1),
        m,
        food,
      );
  }
  if (w === 5) {
    for (let i = 0; i < 4; i++) {
      const b = box(
        "Lard",
        0.28,
        0.047,
        0.18,
        0,
        i * 0.045 - 0.025,
        0.05,
        i % 2 ? m : material("fat", "#e5c4a4"),
        food,
      );
      b.rotation.z = 0.08 * i;
    }
  }
}

let zoomed = false;
function scope(on: boolean) {
  zoomed = on && weapon === 7 && active;
  cam.fov = zoomed ? 2 * Math.atan(Math.tan(0.52) / 4) : 1.04;
  $("scope").hidden = !zoomed;
  $("zoom").hidden = weapon !== 7;
  $("zoom").textContent = zoomed ? "×1" : "×4";
  held.setEnabled(!zoomed);
}
function candy(parent: TransformNode) {
  const sugar = material("Bourgeons", "#1d9866"),
    foil = material("Papier", "#b6ffc9");
  ball("Bonbon au sapin", 0.22, V(), V(1.35, 1, 1), sugar, parent);
  for (const i of [-1, 1]) {
    const twist = cyl(
      "Papillote",
      0.085,
      0.15,
      0.035,
      V(i * 0.18, 0, 0),
      foil,
      parent,
      7,
    );
    twist.rotation.z = (-i * Math.PI) / 2;
  }
  cyl(
    "Bague dorée",
    0.064,
    0.23,
    0.23,
    V(),
    material("Miel", "#ffd66d"),
    parent,
    24,
  ).rotation.z = Math.PI / 2;
}
function rifle(parent: TransformNode) {
  const steel = material("Acier bruni", "#263234"),
    brass = material("Laiton", "#dc9c45"),
    wood = material("Noyer", "#773d25");
  box("Crosse en noyer", 0.097, 0.125, 0.68, 0, 0.033, 0.05, wood, parent);
  box("Culasse", 0.09, 0.084, 0.36, 0, 0.12, 0.02, steel, parent);
  for (const [z, y, length, d, m] of [
    [0.5, 0.117, 0.75, 0.054, steel],
    [0.87, 0.117, 0.068, 0.071, brass],
    [0, 0.237, 0.34, 0.087, steel],
    [-0.17, 0.237, 0.07, 0.111, brass],
    [0.18, 0.237, 0.12, 0.135, steel],
    [-0.21, 0.237, 0.012, 0.09, material("Verre", "#123533")],
  ] as const)
    cyl(
      "Lunette et canon",
      length,
      d,
      d,
      V(0, y, z),
      m,
      parent,
      24,
    ).rotation.x = Math.PI / 2;
  for (const i of [-1, 1])
    box("Monture", 0.06, 0.08, 0.046, 0, 0.18, i * 0.1, steel, parent);
  ball(
    "Mirabelle",
    0.093,
    V(0.067, 0.147, -0.093),
    V(1, 1.08, 1),
    brass,
    parent,
  );
}
function updateInventory() {
  const el = $("inventory");
  el.innerHTML = "";
  data.forEach((v, i) => {
    const b = document.createElement("button");
    b.className =
      "slot" + (i === weapon ? " active" : !ammo[i] ? " locked" : "");
    b.title = v.name + " — " + specs[i] + " · " + clues[i];
    b.setAttribute("aria-label", v.name);
    b.innerHTML =
      "<i>" +
      (i + 1) +
      "</i><u>" +
      (!ammo[i] ? "◇" : isFinite(ammo[i]) ? ammo[i] : "∞") +
      "</u><span>" +
      v.icon +
      "</span><b>" +
      v.short +
      "</b>";
    b.onclick = () => selectWeapon(i);
    el.appendChild(b);
  });
  $("weaponName").textContent = data[weapon].name;
  $("weaponType").textContent = specs[weapon];
  $("ammoCount").textContent = isFinite(ammo[weapon])
    ? String(ammo[weapon])
    : "∞";
  $("ammoInfo").textContent = isFinite(ammo[weapon])
    ? " en réserve"
    : " illimité";
}
function selectWeapon(i: number) {
  if (pending >= 0) return;
  if (!ammo[i]) {
    track(i);
    return;
  }
  throwing = duration = 0;
  weapon = i;
  heldObject(weapon);
  scope(false);
  updateInventory();
  sound(230, 0.06, "triangle", 0.025);
}
let cast: AssetContainer;
const anim = new Map<TransformNode, InstantiatedEntries>();
const heads: Mesh[] = [];
function portrait(parent: TransformNode, kind: number) {
  let headSource = heads[kind];
  if (!headSource) {
    const m = material("Carnation", "#fffbf5");
    m.diffuseTexture ??= new Texture(assets + "visages-fictifs.webp", scene);
    m.emissiveColor.set(0.2, 0.17, 0.15);
    m.specularColor = new Color3(0.024, 0.018, 0.012);
    m.backFaceCulling = false;
    const p: number[] = [],
      uv: number[] = [],
      indices: number[] = [],
      normals: number[] = [];
    // Cross sections in portrait coordinates: height, half-width, depth and sagittal offset.
    const profile = [
      [4, 7, 5, 14],
      [18, 62, 69, 13],
      [48, 102, 107, 14],
      [88, 132, 135, 13],
      [135, 143, 147, 10],
      [170, 139, 145, 7],
      [222, 134, 144, 5],
      [269, 126, 126, -6],
      [300, 121, 112, -11],
      [336, 104, 89, -22],
      [364, 72, 61, -42],
      [382, 39, 33, -65],
      [388, 1, 1, -73],
    ];
    const count = 72,
      steps = 64;
    for (let j = 0; j <= steps; j++) {
      const y = 4 + (j / steps) * 384;
      const k = Math.max(
        1,
        profile.findIndex((row) => row[0] >= y),
      );
      const a = profile[k - 1],
        b = profile[k],
        f = (y - a[0]) / (b[0] - a[0]);
      const at = (n: number) => a[n] + (b[n] - a[n]) * f;
      for (let i = 0; i <= count; i++) {
        const angle = Math.PI * 2 * (i / count - 0.5),
          front = Math.cos(angle),
          x = at(1) * Math.sin(angle);
        const bump = (u: number, v: number, s: number, t: number) =>
          Math.exp(-(((Math.abs(x) - u) / s) ** 2 + ((y - v) / t) ** 2));
        const relief =
          32 * bump(0, 222, 25, 22) +
          21 * bump(0, 193, 18, 51) +
          13 * bump(33, 231, 20, 14) +
          15 * bump(70, 212, 37, 32) -
          12 * bump(56, 167, 30, 18) +
          8 * bump(58, 136, 35, 18) +
          20 * bump(0, 277, 75, 35) +
          23 * bump(0, 335, 54, 30);
        const z = at(3) - at(2) * front - relief * Math.max(0, front);
        p.push(
          (kind === 1 ? 0.00093 : 0.00102) * x,
          (188 - y) * 0.00099,
          z * 0.00105,
        );
        const u =
          front >= 0
            ? x
            : Math.sign(x) * at(1) * (0.98 + 0.014 * Math.sin(angle * 29));
        const stretch = kind === 1 ? 0.766 : 0.846;
        const atlasY = clamp(
          0.356 + (y - 167) * (y < 167 ? 0.0024 : 0.00279),
          0.023,
          0.963,
        );
        const sampleX =
          165 + u * stretch * (y > 327 ? 1 - (y - 327) * 0.003 : 1);
        uv.push(
          ((kind % 2) + sampleX / 330) * 0.5,
          1 - (Math.floor(kind / 2) + atlasY) * 0.5,
        );
        if (i < count && j < steps) {
          const n = j * (count + 1) + i;
          indices.push(
            n,
            n + count + 1,
            n + 1,
            n + 1,
            n + count + 1,
            n + count + 2,
          );
        }
      }
    }
    VertexData.ComputeNormals(p, indices, normals);
    const vd = new VertexData();
    vd.positions = p;
    vd.normals = normals;
    vd.uvs = uv;
    vd.indices = indices;
    headSource = new Mesh("Portrait", scene);
    vd.applyToMesh(headSource);
    heads[kind] = headSource;
    headSource.material = m;
    headSource.receiveShadows = true;
    headSource.isVisible = false;
  }
  const face = headSource.createInstance("Visage sculpté");
  face.parent = parent;
  face.isVisible = true;

  return face;
}

let outfits: DynamicTexture;
async function clothTextures() {
  const load = async (name: string) => {
    const image = new Image();
    image.src = assets + name;
    await image.decode();
    return image;
  };
  const [jackets, wool, leather] = await Promise.all(
    [
      "tenues.webp",
      "poly_wool_herringbone_diff.jpg",
      "brown_leather_diff.jpg",
    ].map(load),
  );
  outfits = new DynamicTexture(
    "Atelier",
    { width: 2048, height: 2048 },
    scene,
    true,
  );
  const c = outfits.getContext();
  c.drawImage(jackets, 0, 0, 2048, 1360);
  c.drawImage(wool, 0, 1360, 1024, 688);
  c.drawImage(leather, 1024, 1360, 1024, 688);
  outfits.update();
}
function tailor(kind: number) {
  const m = material("habit" + kind, "#ffffff");
  m.diffuseTexture = outfits;
  m.emissiveColor.set(0.14, 0.125, 0.11);
  return m;
}
function dress(part: Mesh, kind: number) {
  // Split the UVs along garment boundaries while preserving the skin weights.
  part.convertToUnIndexedMesh();
  const pos = part.getVerticesData("position", true, true)!;
  const uv: number[] = [],
    colors: number[] = [];
  for (let i = 0; i < pos.length; i += 9) {
    const center = (j: number) =>
      (pos[i + j] + pos[i + j + 3] + pos[i + j + 6]) / 3;
    const side = Math.abs(center(1)),
      h = center(2),
      front = center(0) > -0.01;
    const jacket = h > 0.708 && h < 1.17 && side < 0.146;
    const glove = side > 0.463,
      boot = h < 0.14;
    for (let j = i; j < i + 9; j += 3) {
      const x = pos[j],
        y = pos[j + 1],
        z = pos[j + 2];
      const fold =
        0.006 * Math.sin(91 * z + 19 * y) * Math.cos(22 * x - 12 * y);
      if (Math.abs(y) > 0.449) {
        pos[j] = 0.067 + (x - 0.067) * 0.53;
        pos[j + 1] = Math.sign(y) * (0.449 + (Math.abs(y) - 0.449) * 0.15);
        pos[j + 2] = 0.875 + (z - 0.875) * 0.51;
      } else if (z > 1.16) {
        pos[j] *= 0.23;
        pos[j + 1] *= 0.23;
        pos[j + 2] = 1.16 + (z - 1.16) * 0.42;
      } else {
        pos[j] += (x > 0 ? 1 : -1) * (0.008 + fold);
        if (z > 0.7 && Math.abs(y) < 0.26)
          pos[j + 1] *=
            1 + (0.19 + fold) * clamp((0.26 - Math.abs(y)) / 0.115, 0, 1);
        if (z > 0.78 && Math.abs(y) > 0.13 && Math.abs(y) < 0.47) {
          const bone = 1.112 - 0.43 * Math.abs(y);
          pos[j + 2] += (z - bone) * 0.16 + fold * 0.36;
        }
        if (z < 0.7) pos[j + 1] += Math.sign(y) * (0.011 + fold);
      }
      if (kind === 2 && !glove && side > 0.146 && h > 0.72) {
        const edge = clamp(0.073 + 0.52 * x, 0.013, 0.135);
        uv.push(
          (2 + edge) / 3,
          1 - 0.313 * clamp((Math.abs(y) - 0.14) * 3.1, 0.02, 0.87),
        );
        colors.push(0.98, 0.98, 0.98, 1);
      } else if (jacket) {
        uv.push(
          (kind + clamp(0.5 + y * 3.23, 0.022, 0.978)) / 3,
          1 -
            (((front ? 0 : 1) + clamp((1.13 - z) / 0.41, 0.016, 0.978)) * 680) /
              2048,
        );
        const ao = clamp(
          0.93 - 1.6 * Math.max(0, z - 1.03) + fold * 12,
          0.54,
          1,
        );
        colors.push(ao, ao, ao, 1);
      } else {
        const u = (boot || glove ? 0.5 : 0) + 0.25 + 0.36 * y + 0.2 * x;
        uv.push(u, 0.017 + z * 0.246);
        const tint =
          boot || glove
            ? [0.34, 0.27, 0.25]
            : h < 0.71
              ? [0.14, 0.18, 0.21]
              : kind === 2
                ? [0.55, 0.085, 0.047]
                : kind === 1
                  ? [0.14, 0.21, 0.17]
                  : [1.13, 1.09, 1.01];
        const stripe =
          kind === 2 &&
          !glove &&
          h > 0.72 &&
          (Math.floor(y * 36) + Math.floor(z * 36)) % 2 === 0
            ? 0.45
            : 1;
        colors.push(...tint.map((t) => t * stripe), 1);
      }
    }
  }
  part.setVerticesData("position", pos);
  part.setVerticesData("uv", uv);
  part.setVerticesData("color", colors);
}

// The original skinned model tapers to a point below each wrist. Fit a separate
// leather glove here, then place the tool in the palm in character space.
function workGlove(sign: number, grip: boolean) {
  const hide = mats.leather ?? textured("leather", "brown_leather", 1.4);
  const shapes = [
    cyl("Revers", 0.073, 0.142, 0.115, V(0, 0.006, 0), hide, undefined, 20),
    ball("Paume", 0.112, V(0, -0.055, 0), V(0.83, 1.18, 1.07), hide),
    ball(
      "Pouce",
      0.047,
      V(-sign * 0.038, -0.055, 0.046),
      V(0.86, 1.45, 0.9),
      hide,
    ),
  ];
  for (let i = 0; i < 4; i++) {
    const finger = ball(
      "Doigt",
      0.032,
      V(
        -sign * (grip ? 0.024 : 0.008),
        -0.106 + (i === 3 ? 0.014 : 0),
        0.044 - i * 0.029,
      ),
      V(1, grip ? 1.54 : 2.17 - i * 0.11, 1),
      hide,
    );
    finger.rotation.z = -sign * (grip ? 0.78 : 0.27);
    shapes.push(finger);
  }
  const glove = Mesh.MergeMeshes(shapes, true)!;
  glove.name = "Gant de travail";
  glove.receiveShadows = true;
  return glove;
}

function woodAxe(glove: Mesh) {
  const handle = cyl(
    "Manche de hache",
    0.84,
    0.041,
    0.048,
    V(-0.037, -0.07, 0.028),
    mats.wood,
    glove,
    20,
  );
  // Pivot at the closed hand, keeping the longer end towards the blade.
  handle.bakeTransformIntoVertices(Matrix.Translation(0, 0.255, 0));
  handle.rotation.set(0.37, 0.42, -0.34);
  handle.scaling.z = 1.21;
  const steel = material("Acier forgé", "#595d5f");
  steel.specularColor.set(0.46, 0.45, 0.43);
  const bevel = material("Biseau", "#b5b4aa");
  bevel.specularColor.set(0.87, 0.86, 0.81);
  // Cross sections across the poll, eye, cheek and curved cutting edge.
  const sections = [
    [-0.073, 0.028, 0.525, 0.628],
    [-0.059, 0.032, 0.52, 0.634],
    [0, 0.038, 0.516, 0.634],
    [0.048, 0.025, 0.525, 0.63],
    [0.09, 0.017, 0.508, 0.633],
    [0.14, 0.011, 0.467, 0.642],
    [0.166, 0.006, 0.452, 0.647],
    [0.185, 0.001, 0.441, 0.651],
  ].map(([z, w, b, t], index) =>
    Array.from({ length: 24 }, (_, i) => {
      const a = (2 * Math.PI * i) / 24;
      const side = Math.sin(a),
        h = Math.cos(a);
      return V(
        w * Math.sign(side) * Math.abs(side) ** 0.43,
        (b + t) * 0.5 + (t - b) * 0.5 * Math.sign(h) * Math.abs(h) ** 0.57,
        z + (index > 4 ? ((0.014 * (index - 4)) / 3) * (1 - h * h) : 0),
      );
    }),
  );
  for (const [rings, mat] of [
    [sections.slice(0, 7), steel],
    [sections.slice(6), bevel],
  ] as const) {
    const blade = MeshBuilder.CreateRibbon(
      "Fer de hache",
      {
        pathArray: rings,
        closePath: true,
        sideOrientation: Mesh.DOUBLESIDE,
      },
      scene,
    );
    blade.material = mat;
    blade.parent = handle;
    blade.receiveShadows = true;
  }
  box("Talon", 0.055, 0.099, 0.009, 0, 0.576, -0.072, steel, handle);
}

function chamois(root: TransformNode) {
  root.name = "Chamois";
  const legs = buildChamois(scene, root);
  const parts = root.getChildMeshes();
  parts.forEach((p) => shadow.addShadowCaster(p));
  enemies.push({
    root,
    parts,
    hp: 44 + wave * 6,
    attack: 1,
    phase: 0,
    slow: 0,
    legs,
    kind: 3,
    charge: 0,
    exposure: 0,
  });
}
function spawnEnemy(forced?: number) {
  let x = 0,
    z = 0;
  for (let i = 0; i < 40; i++) {
    const theta = rng(0, Math.PI * 2),
      dist = rng(14, 32);
    x = cam.position.x + Math.sin(theta + yaw) * dist;
    z = cam.position.z + Math.cos(theta + yaw) * dist;
    if (
      !blocked(x, z, 0.6) &&
      Math.max(Math.abs(x), Math.abs(z)) < 246 &&
      !enemies.some(
        (e) => Math.hypot(e.root.position.x - x, e.root.position.z - z) < 3,
      ) &&
      !supplies.some((s) => Math.hypot(s.home.x - x, s.home.z - z) < 2.4)
    )
      break;
  }
  const root = new TransformNode("Brigade", scene);
  root.position.set(x, walk(x, z), z);
  const kind =
    forced ??
    (enemies.length === 23 ? total - reserve - 1 : enemies.length) % 4;
  shade(root, 1.35, 1.03);
  if (kind === 3) {
    chamois(root);
    return;
  }
  root.name = ["Marcaire", "Lanceur", "Bûcheron"][kind];
  const model = cast.instantiateModelsToScene(undefined, false, {
    doNotInstantiate: true,
  });
  anim.set(root, model);
  for (const n of model.rootNodes) {
    n.parent = root;
    (n as TransformNode).scaling.scaleInPlace(1.24);
  }
  const parts = root
    .getChildMeshes()
    .filter((m) => m.name !== "Contact" && m.getTotalVertices() > 0);
  for (const part of parts) {
    part.receiveShadows = true;

    const m = tailor(kind);
    m.specularColor = new Color3(0.022, 0.022, 0.022);
    part.material = m;
    if (part instanceof Mesh) part.makeGeometryUnique();
    if (part instanceof Mesh) dress(part, kind);
  }
  for (const a of model.animationGroups) a.start(true, kind ? 1.1 : 1.55);
  const neck = root
    .getDescendants()
    .find((n) => n.name.endsWith("neck_joint_2")) as TransformNode;
  const hands = [-1, 1].map((sign) => {
    const joint = sign === 1 ? "arm_joint_R__3_" : "arm_joint_L__2_";
    const wrist = root
      .getDescendants()
      .find((n) => n.name.endsWith(joint)) as TransformNode;
    const glove = workGlove(sign, kind === 2 && sign === 1);
    glove.parent = root;
    parts.push(glove);
    if (kind === 2 && sign === 1) woodAxe(glove);
    return { wrist, glove, sign };
  });
  const inverse = Matrix.Identity();
  const head = new TransformNode("Visage", scene);
  head.parent = root;
  head.rotation.y = Math.PI;
  const observer = scene.onBeforeRenderObservable.add(() => {
    root.computeWorldMatrix(true).invertToRef(inverse);
    for (const { wrist, glove, sign } of hands) {
      Vector3.TransformCoordinatesToRef(
        wrist.computeWorldMatrix(true).getTranslation(),
        inverse,
        glove.position,
      );
      glove.rotation.z = sign * 0.15;
      glove.rotation.x = clamp(-glove.position.z * 1.1, -0.38, 0.36);
    }
    Vector3.TransformCoordinatesToRef(
      neck.computeWorldMatrix(true).getTranslation(),
      inverse,
      head.position,
    );
    head.position.y += 0.144;
    head.position.z -= 0.024;
  });
  root.onDisposeObservable.addOnce(() =>
    scene.onBeforeRenderObservable.remove(observer),
  );
  head.scaling.setAll(kind === 2 ? 0.75 : 0.727);
  const hat = mats.feutre ?? textured("feutre", "poly_wool_herringbone", 2);
  (hat as PBRMaterial).albedoColor.set(0.055, 0.05, 0.044);
  parts.push(portrait(head, kind));
  if (kind === 2) {
    const orange = material("Casque", "#ba571e");
    ball(
      "Casque forestier",
      0.364,
      V(0, 0.115, 0),
      V(1, 0.69, 1),
      orange,
      head,
    );
    box("Visière", 0.345, 0.026, 0.23, 0, 0.088, -0.106, orange, head);
    for (const side of [-1, 1]) {
      ball(
        "Casque antibruit",
        0.121,
        V(0.155 * side, -0.012, 0.025),
        V(0.63, 1.33, 0.95),
        material("Caoutchouc", "#242221"),
        head,
      );
      ball(
        "Coque",
        0.109,
        V(0.175 * side, -0.01, 0.021),
        V(0.61, 1.21, 0.86),
        orange,
        head,
      );
      box(
        "Fixation",
        0.023,
        0.095,
        0.044,
        0.154 * side,
        0.089,
        0.036,
        material("Fer mat", "#393635"),
        head,
      );
    }
  }
  parts.push(
    ball(
      "Cou",
      0.165,
      V(0, -0.203, 0.022),
      V(0.91, 1.85, 0.9),
      material("peau", "#c78160"),
      head,
    ),
  );
  for (const sign of [-1, 1]) {
    parts.push(
      ball(
        "Oreille",
        0.065,
        V(sign * (kind === 1 ? 0.121 : 0.131), -0.007, -0.008),
        V(0.63, 1.56, 0.54),
        material("peau", "#c78160"),
        head,
      ),
    );
  }
  const scarf = material("Foulard" + kind, kind === 1 ? "#852e21" : "#533524");
  scarf.diffuseTexture ??= new Texture(
    assets + "poly_wool_herringbone_diff.jpg",
    scene,
  );
  for (let i = 0; i < 3; i++) {
    const fold = cyl(
      "Col",
      0.049,
      0.227 + i * 0.027,
      0.249 + i * 0.027,
      V(0, -0.202 - i * 0.033, 0.011),
      scarf,
      head,
      24,
    );
    fold.rotation.z = 0.14 * Math.sin(i * 3.5 + 1);
    parts.push(fold);
  }
  const felt = new TransformNode("Chapeau vosgien", scene);
  felt.parent = head;
  felt.rotation.z = kind ? 0.095 : -0.055;
  felt.position.y = 0.117;
  const brim = MeshBuilder.CreateRibbon(
    "Bord relevé",
    {
      pathArray: [0.15, 0.202, 0.274, 0.32, 0.322, 0.277, 0.2, 0.15].map(
        (r, k) =>
          Array.from({ length: 48 }, (_, i) => {
            const a = (i * Math.PI) / 24,
              f = (r - 0.15) / 0.17;
            return V(
              r * Math.cos(a),
              f * f * (0.085 * Math.cos(a) ** 2 - 0.032) +
                0.017 * f * Math.sin(2 * a) -
                (k > 3 ? 0.014 : 0),
              r * 0.93 * Math.sin(a),
            );
          }),
      ),
      closePath: true,
      closeArray: true,
      sideOrientation: Mesh.DOUBLESIDE,
    },
    scene,
  );
  brim.parent = felt;
  brim.material = hat;
  const crown = cyl(
    "Feutre noir",
    0.163,
    0.28,
    0.35,
    V(0, 0.078, 0),
    hat,
    felt,
    40,
  );
  const ribbon = cyl(
    "Ruban",
    0.048,
    0.334,
    0.354,
    V(0, 0.028, 0),
    material("Gros grain", "#333237"),
    felt,
    40,
  );
  if (kind === 2) felt.dispose();
  else parts.push(brim, crown, ribbon);
  if (kind === 2) {
    parts.splice(0, parts.length, ...root.getChildMeshes());
  }
  for (const b of parts) if (b.name !== "Contact") shadow.addShadowCaster(b);
  enemies.push({
    root,
    parts,
    hp: kind === 2 ? 128 + wave * 12 : kind ? 86 + wave * 8 : 62 + wave * 5,
    exposure: 0,
    charge: 0,
    attack: rng(0.7, 2),
    phase: rng(0, 6),
    slow: 0,
    legs: [],
    kind,
  });
}
function retire(e: Enemy) {
  anim.get(e.root)?.dispose();
  anim.delete(e.root);
  e.root.dispose();
}
function notify(text: string) {
  $("toast").textContent = text;
  toastTime = 2.7;
}
function newWave() {
  wave++;
  total = 5 + wave * 2;
  reserve = Math.max(0, total - 24);
  for (let i = 0; i < total - reserve; i++) spawnEnemy();
  if (wave > 1) {
    if (hp) hp = Math.min(100, hp + 20);
    if (online && otherHP) otherHP = Math.min(100, otherHP + 20);
    updateInventory();
  }
  notify("VAGUE " + String(wave).padStart(2, "0") + " — À TABLE !");
  sound(250, 0.3, "triangle");
  nextWave = 0;
}
function damageEnemy(e: Enemy, amount: number) {
  if (e.hp <= 0) return;
  e.hp -= amount;
  feedback(e.root, e.hp, amount);
  if (e.hp <= 0) {
    kills++;
    e.parts.forEach((p) => shadow.removeShadowCaster(p));
    retire(e);
    enemies.splice(enemies.indexOf(e), 1);
    if (reserve > 0) {
      reserve--;
      spawnEnemy();
    } else if (enemies.length === 0) {
      nextWave = 5;
      notify("Vague repoussée ! Prochaine vague dans 5 s.");
    }
  }
}
function createProjectile(
  w: number,
  from: Vector3,
  dir: Vector3,
  hostile = false,
  byGuest = false,
) {
  const d = data[w];
  const m = MeshBuilder.CreateSphere(
    "Projectile",
    {
      diameter: w === 7 ? 0.058 : w === 4 ? 0.11 : w === 2 ? 0.27 : 0.22,
      segments: 8,
    },
    scene,
  );
  m.material = material("food" + w, d.color);
  m.position.copyFrom(from);
  if (!hostile && !byGuest && weapon === w && w !== 4 && w !== 7) {
    const copy = food.clone("En vol", m);
    copy?.setEnabled(true);
    m.isVisible = false;
  }
  if (w === 2) m.scaling.set(2, 0.55, 0.55);
  if (w === 5) m.scaling.set(1.4, 0.5, 0.75);
  if (w === 0) m.scaling.set(0.9, 0.8, 1.3);
  if (!m.isVisible) m.scaling.setAll(1);
  if (!hostile && d.radius)
    m.getChildMeshes().forEach((x) => (x.isVisible = false));
  const vel = dir.scale(hostile ? 11 : d.speed);
  if (d.radius) vel.y += 3;
  let agg: PhysicsAggregate | undefined;
  if (physics && d.radius && !hostile) {
    try {
      agg = new PhysicsAggregate(
        m,
        PhysicsShapeType.SPHERE,
        { mass: 0.2, restitution: 0.15 },
        scene,
      );
      agg.shape.isTrigger = true;
      agg.body.setLinearVelocity(vel);
      agg.body.setAngularVelocity(V(6, 2, 3));
    } catch {}
  }
  projectiles.push({
    mesh: m,
    agg,
    vel,
    w,
    t: 0,
    last: from.clone(),
    hit: new Set(),
    from: from.clone(),
    hostile,
    byGuest,
  });
}
function fire() {
  if (!hp || !active || cool > 0 || pending >= 0) return;
  if (ammo[weapon] <= 0) {
    track(weapon);
    selectWeapon(0);
    cool = 0.25;
    return;
  }
  const w = weapon;
  cool = data[w].delay;
  if (isFinite(ammo[w])) ammo[w]--;
  duration = throwing = [0.31, 0.76, 0.62, 0.69, 0.095, 0.64, 0.62, 0.2][w];
  pending = w;
  updateInventory();
}

let reserve = 0,
  exposure = 0;
function poison(dt: number) {
  const clouds = zones.filter((z) => z.kind === 3);
  const inside = (p: Vector3) =>
    clouds.some(
      (z) =>
        Math.hypot(p.x - z.pos.x, p.z - z.pos.z) < 6 &&
        wallHit(z.pos.add(V(0, 0.6, 0)), p) === Infinity,
    );
  const tick = (old: number, now: number) =>
    Math.floor(now) > Math.floor(old) ? Math.floor(now) * 3 + 2 : 0;
  const previous = exposure;
  exposure = inside(cam.position) ? previous + dt : 0;
  const n = tick(previous, exposure);
  if (n) hurt(false, n);
  if (online) {
    const prev = otherExposure;
    otherExposure = inside(remote) ? prev + dt : 0;
    const dmg = tick(prev, otherExposure);
    if (dmg) hurt(true, dmg);
  }
  $("poison").textContent = exposure
    ? "☣ MUNSTER · Sors vite ! −" +
      (5 + 3 * Math.floor(exposure)) +
      " PV à venir"
    : "";
  for (const e of [...enemies]) {
    const old = e.exposure;
    e.exposure = inside(e.root.position.add(V(0, 0.8, 0))) ? old + dt : 0;
    const d = tick(old, e.exposure);
    if (d) damageEnemy(e, d);
  }
}
function detonate(z: Zone) {
  const center = z.pos.add(V(0, 0.52, 0));
  if (guest) {
    splash(center, true, true);
    sound(56, 0.43, "sawtooth", 0.15);
    return;
  }
  remoteFire = !!z.byGuest;
  if (duel) duelBlast(center, 6, remoteFire);
  for (const e of [...enemies]) {
    const p = e.root.position.add(V(0, 0.85, 0));
    if (
      Vector3.Distance(center, p) <= z.radius &&
      wallHit(center, p) === Infinity
    )
      damageEnemy(e, data[6].damage);
  }
  for (const s of supplies)
    if (
      s.hp &&
      Vector3.Distance(center, s.root.position) < z.radius &&
      wallHit(center, s.root.position.add(V(0, 0.4, 0))) === Infinity
    )
      hurtPig(s, 135);
  splash(center, true, true);
  sound(56, 0.43, "sawtooth", 0.15);
  notify("Ça sent le sapin !");
}
function zone(p: Vector3, w: number, byGuest = false) {
  if (online && !guest) send({ t: "zone", p: p.asArray(), w });
  const root = new TransformNode("Effet culinaire", scene);
  root.position.copyFrom(p);
  root.position.y = walk(p.x, p.z) + 0.04;
  const m = material(
    "zone" + w,
    w === 1 ? "#c3ab63" : w === 3 ? "#daca72" : "#b9b9b1",
  );
  const mesh = cyl(
    "Zone",
    0.025,
    data[w].radius * 2,
    data[w].radius * 2,
    V(),
    m,
    root,
    32,
  );
  if (!meadow) {
    const verts = mesh.getVerticesData("position")!;
    for (let i = 0; i < verts.length; i += 3)
      verts[i + 1] += walk(p.x + verts[i], p.z + verts[i + 2]) - walk(p.x, p.z);
    mesh.setVerticesData("position", verts);
  }
  mesh.material = m;
  const zmat = m.clone("zone mat");
  zmat.alpha = w === 1 ? 0.45 : 0.17;
  mesh.material = zmat;
  if (w === 6) {
    zmat.emissiveColor = Color3.FromHexString("#73fbae");
    const sweet = new TransformNode("Pastille", scene);
    sweet.parent = root;
    sweet.position.y = 0.24;
    sweet.scaling.setAll(2);
    candy(sweet);
    zones.push({
      root,
      mesh,
      time: 1.2,
      byGuest,
      radius: data[w].radius,
      kind: w,
      pos: root.position.clone(),
    });
    sound(810, 0.12);
    return;
  }
  for (let i = 0; i < 14; i++) {
    const r = ball(
      "Particule",
      rng(0.35, 1.4),
      V(
        rng(-1, 1) * data[w].radius * 0.65,
        rng(0.1, w === 1 ? 0.2 : 2.5),
        rng(-1, 1) * data[w].radius * 0.65,
      ),
      V(1.4, 0.7, 1.4),
      zmat,
      root,
    );
    r.isPickable = false;
  }
  if (w === 5) {
    for (let i = 0; i < 5; i++)
      box(
        "Appât",
        0.55,
        0.058,
        0.31,
        0,
        0.1 + i * 0.054,
        0,
        i % 2 ? material("gras", "#ffe2bd") : darkMeat(),
        root,
      );
    notify("À table ! Le lard attire les rivaux pendant 8 s");
  }
  zones.push({
    root,
    mesh,
    time: w === 1 ? 6 : 8,
    radius: data[w].radius,
    kind: w,
    pos: root.position.clone(),
    scent: !guest && w === 5 ? scentField(root.position) : undefined,
  });
  if (guest) return;
  if (duel) duelBlast(p, w, byGuest);
  for (const e of [...enemies])
    if (
      Vector3.Distance(e.root.position, p) < data[w].radius &&
      wallHit(p, e.root.position.add(V(0, 1, 0))) === Infinity
    ) {
      damageEnemy(e, data[w].damage);
    }
  for (const pig of supplies)
    if (
      pig.hp &&
      Vector3.Distance(pig.root.position, p) < data[w].radius &&
      wallHit(p, pig.root.position.add(V(0, 0.5, 0))) === Infinity
    )
      hurtPig(pig, data[w].damage);
  sound(75, 0.3, "triangle", 0.13);
}
function removeProjectile(p: Projectile) {
  p.agg?.dispose();
  p.mesh.dispose();
  projectiles.splice(projectiles.indexOf(p), 1);
}
function damagePlayer(n: number) {
  if (gameover) return;
  hp = Math.max(0, hp - n);
  damageTime = 0.24;
  sound(60, 0.12, "sine", 0.09);
  if (hp <= 0) {
    gameover = true;
    scope(false);
    active = false;
    document.exitPointerLock?.();
    showOverlay(
      "TERMINÉ",
      "Tu as repoussé " +
        Math.max(0, wave - 1) +
        " vagues et renvoyé " +
        kills +
        " rivaux en cuisine.",
      "REJOUER",
    );
  }
}
type Supply = {
  w: number;
  root: TransformNode;
  hp: number;
  ready: number;
  label: HTMLElement;
  anchor: Vector3;
  home: Vector3;
};
const supplies: Supply[] = [];
let tracked = 4;
const clues = [
  "Disponible dès le départ",
  ...level.hints,
  "Cueille les buissons bleus dans la clairière",
  "Abats un cochon puis ramasse le lard",
  "Repère les bonbons verts vers le sud-ouest",
  "Rejoins le râtelier à l’est. Clic droit ou V pour zoomer",
];
const specs = [
  "34 dégâts · Tir droit, réserve illimitée",
  "65 dégâts · Rayon 5 m, ralentit 6 s",
  "44 dégâts par passage · Traverse et revient",
  "24 à l’impact · 6 m · Poison croissant pour tous, 8 s",
  "12 dégâts · Maintiens le tir pour la rafale",
  "15 dégâts sur 7 m · Attire à 18 m pendant 8 s",
  "135 dégâts sur 5,5 m · Éclate 1,2 s après impact",
  "175 dégâts · Noyau de précision · Zoom ×4",
];
let pigs: Mesh[] = [];
let bilberry: Mesh[];
function berryPlant() {
  const rand = seeded(71);
  const blade = material("Feuilles de myrtille", "#ffffff");
  blade.backFaceCulling = false;
  blade.twoSidedLighting = true;
  const stalk = material("Rameaux", "#5c552d"),
    fruit = material("Brimbelles mûres", "#353969");
  const twigs: Mesh[] = [],
    berries: Mesh[] = [];
  const leaves = new Mesh("Feuillage", scene);
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [],
    normals: number[] = [];
  for (let i = 0; i < 32; i++) {
    const angle = i * 2.4,
      r = rand(0.09, 0.46),
      h = rand(0.66, 0.93) - 0.65 * r;
    const tip = V(r * Math.sin(angle), h, r * Math.cos(angle)),
      base = V(0.25 * tip.x, 0, 0.25 * tip.z);
    const mid = tip.scale(0.49);
    mid.y -= 0.056;
    const twig = MeshBuilder.CreateTube(
      "Tige",
      {
        path: [base, mid, tip],
        radiusFunction: (n) => 0.008 - 0.0025 * n,
        tessellation: 5,
      },
      scene,
    );
    twig.material = stalk;
    twigs.push(twig);
    for (let n = 0; n < 12; n++) {
      const origin = Vector3.Lerp(mid, tip, n / 11),
        a = n * 2.4 + angle;
      const along = V(Math.cos(a), rand(-0.4, 0.74), Math.sin(a)).scale(
        rand(0.074, 0.131),
      );
      const across = V(-Math.sin(a), 0, Math.cos(a)).scale(0.03);
      const k = positions.length / 3,
        shade = rand(0.45, 1.08);
      for (const [step, side] of [
        [0, 0],
        [0.51, -1],
        [0.51, 0],
        [0.51, 1],
        [1, 0],
      ]) {
        const p = origin.add(along.scale(step)).add(across.scale(side));
        positions.push(
          p.x,
          p.y + (step === 0.51 ? 0.02 - 0.012 * Math.abs(side) : 0),
          p.z,
        );
        const b = shade * (0.55 + step * 0.45);
        colors.push(0.36 * b, 0.56 * b, 0.16 * b, 1);
      }
      indices.push(
        k,
        k + 1,
        k + 2,
        k,
        k + 2,
        k + 3,
        k + 1,
        k + 4,
        k + 2,
        k + 2,
        k + 4,
        k + 3,
      );
    }
    for (let j = 0; j < 3; j++) {
      const berry = MeshBuilder.CreateSphere(
        "Baie",
        { diameter: rand(0.034, 0.051), segments: 4 },
        scene,
      );
      berry.position = Vector3.Lerp(mid, tip, 0.72 + 0.078 * j).add(
        V(0.019 * Math.cos(j * 2.1), -0.012, 0.019 * Math.sin(j * 2.1)),
      );
      berry.material = fruit;
      berries.push(berry);
    }
  }
  VertexData.ComputeNormals(positions, indices, normals);
  const data = new VertexData();
  Object.assign(data, { positions, indices, normals, colors });
  data.applyToMesh(leaves);
  leaves.material = blade;
  // Keep the vertex-coloured leaves separate from the UV-mapped stems and fruit.
  const groups = [
    Mesh.MergeMeshes(twigs, true, true)!,
    Mesh.MergeMeshes(berries, true, true)!,
    leaves,
  ];
  for (const part of groups) {
    part.isVisible = false;
    part.receiveShadows = true;
  }
  return groups;
}
async function vegetation() {
  async function read(name: string) {
    const { meshes } = await SceneLoader.ImportMeshAsync(
      "",
      assets,
      name + ".glb",
      scene,
    );
    return meshes
      .filter((m): m is Mesh => m instanceof Mesh && !!m.getTotalVertices())
      .map((m) => {
        m.computeWorldMatrix(true);
        m.bakeCurrentTransformIntoVertices();
        m.parent = null;
        m.rotationQuaternion = null;
        m.rotation.setAll(0);
        m.scaling.setAll(1);
        m.position.setAll(0);
        m.isVisible = false;
        m.receiveShadows = true;
        const box = m.getBoundingInfo().boundingBox;
        if (
          name === "porc" &&
          m.material instanceof PBRMaterial &&
          m.material.name.includes("Soies")
        ) {
          const v = m.getVerticesData("position")!,
            colors: number[] = [];
          for (let i = 0; i < v.length; i += 3) {
            const x = v[i],
              y = v[i + 1],
              z = v[i + 2];
            const stains =
              Math.sin(9 * z + 4 * Math.cos(x * 7)) +
              Math.sin(17 * y + 8 * x + 7 * z) +
              Math.sin(z * 12 - 8 * y);
            const dark =
              clamp(0.65 - (stains - 1.6) * 2, 0.1, 1) *
              clamp(y * 2 + 0.32, 0.37, 1);
            colors.push(dark * 0.88, dark * 0.93, dark, 1);
          }
          m.setVerticesData("color", colors);
        }
        if (name !== "porc") {
          const c = box.center.clone();
          c.y = box.minimum.y;
          m.bakeTransformIntoVertices(Matrix.Translation(-c.x, -c.y, -c.z));
        }
        m.computeWorldMatrix(true);
        return m;
      });
  }
  const [pig, bush, grass] = await Promise.all(
    ["porc", "wild_rooibos_bush", "grass_medium_01"].map(read),
  );
  pigs = pig;
  bilberry = berryPlant();
  for (const [list, n] of [
    [grass, software ? 180 : mobile ? 420 : 1400],
    [bush, software ? 16 : mobile ? 42 : 115],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const a = rng(0, Math.PI * 2),
        r = rng(4, list === grass ? 33 : 51),
        x = r * Math.sin(a),
        z = r * Math.cos(a) - 3;
      if (
        blocked(x, z, 0.6) ||
        Math.abs(x - trail(z)) < 1.6 ||
        (mill && Math.abs(z - 4) < 4.4) ||
        (meadow && Math.abs(x) < 6 && z > 6 && z < 16) ||
        level.loot.some(([, u, v]) => Math.hypot(x - u, z - v) < 1)
      )
        continue;
      const count = list === grass ? 1 : 3;
      const extent =
        list === grass ? rng(0.11, 0.38) : rng(0.28, mountain ? 0.75 : 1.04);
      for (let j = 0; j < count; j++) {
        const src = list[(count * i + j) % list.length],
          m = src.createInstance(list === grass ? "Herbier" : "Fourré");
        m.isVisible = true;
        m.position.set(x, terrain(x, z) - 0.023, z);
        m.rotation.y = a * 3.1;
        m.scaling.setAll(
          extent / Math.max(0.05, src.getBoundingInfo().boundingBox.maximum.y),
        );
        m.freezeWorldMatrix();
        if (list === bush && r < 22) shadow.addShadowCaster(m);
      }
    }
  }
}
// Pick a valid resource point around a named landmark, including on respawns.
function chooseHome(w: number, anchor: Vector3, self?: Supply) {
  const spread =
    w === 1 && meadow ? 1.75 : w === 1 && mill ? 2.45 : w === 4 ? 5.8 : 4;
  for (let k = 0; k < 100; k++) {
    const angle = rng(0, Math.PI * 2),
      distance = rng(0.55, spread);
    const x = anchor.x + Math.sin(angle) * distance,
      z = anchor.z + Math.cos(angle) * distance;
    if (
      blocked(x, z, w === 5 ? 1.46 : 0.75) ||
      (mill && Math.abs(z - 4) < 5.35) ||
      Math.hypot(x, z + 7) < 3 ||
      (duel && Math.hypot(Math.abs(x) - 8, z + 7) < 3) ||
      (Math.abs(x) < (w === 5 ? 1.6 : 0.9) && z < 8 && z > -8)
    )
      continue;
    if (
      supplies.some(
        (s) => s !== self && Math.hypot(s.home.x - x, s.home.z - z) < 2.7,
      )
    )
      continue;
    if (self && Math.hypot(self.home.x - x, self.home.z - z) < 1) continue;
    return V(x, walk(x, z), z);
  }
  return anchor.clone();
}
// A single flood fill per piece of bacon, shared by every attracted rival.
function scentField(pos: Vector3) {
  const n = 61,
    h = 0.7,
    c = 30,
    origin = c * n + c;
  const cells = new Int16Array(n * n).fill(-1);
  const point = (k: number) =>
    V(pos.x + ((k % n) - c) * h, 0, pos.z + (Math.floor(k / n) - c) * h);
  const queue: number[] = [];
  for (let i = 0; i < cells.length; i++) {
    const p = point(i);
    if (blocked(p.x, p.z, 0.305)) cells[i] = -2;
  }
  for (const i of [
    origin,
    origin - 1,
    origin + 1,
    origin - n,
    origin + n,
    origin + n + 1,
    origin - n - 1,
    origin + n - 1,
    origin - n + 1,
  ]) {
    if (cells[i] === -1) {
      cells[i] = 0;
      queue.push(i);
    }
  }
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i];
    for (const j of [k - 1, k + 1, k - n, k + n]) {
      if (cells[j] !== -1 || Math.abs((j % n) - (k % n)) > 1) continue;
      cells[j] = cells[k] + 1;
      queue.push(j);
    }
  }
  return (from: Vector3) => {
    if (Math.hypot(from.x - pos.x, from.z - pos.z) > 18) return;
    const near =
      Math.round((from.x - pos.x) / h) +
      c +
      n * (Math.round((from.z - pos.z) / h) + c);
    let best = Infinity,
      goal: Vector3 | undefined;
    for (const i of [
      near,
      near - 1,
      near + 1,
      near - n,
      near + n,
      near + n + 1,
      near + n - 1,
      near - n + 1,
      near - n - 1,
    ]) {
      if (cells[i] < 0) continue;
      const target = point(i),
        cost =
          cells[i] + 0.35 * Math.hypot(target.x - from.x, target.z - from.z);
      if (
        cost < best &&
        !blocked((from.x + target.x) / 2, (from.z + target.z) / 2, 0.25)
      ) {
        best = cost;
        goal = target;
      }
    }
    if (goal && Math.hypot(from.x - pos.x, from.z - pos.z) < 1.9) return pos;
    return goal;
  };
}
let shade: ReturnType<typeof contact>;
function model(s: Supply) {
  const { root: t, w } = s;
  for (const node of t.getChildren())
    if (node.name === "Support") node.dispose();
  for (const m of t.getChildMeshes()) {
    shadow.removeShadowCaster(m);
    m.dispose();
  }
  shade(t, w === 5 ? 1.6 : 1.9, 1.3);
  if (w !== 4 && w !== 5) {
    const small = w < 6,
      hw = small ? 0.505 : 0.575,
      hd = small ? 0.424 : 0.315,
      height = small ? 0.678 : 0.608;
    for (const dir of [-1, 1]) {
      for (const row of [0, height - 0.088])
        box(
          "Traverse de caisse",
          2 * hw + 0.02,
          0.088,
          0.05,
          0,
          row + 0.047,
          dir * hd,
          mats["chêne"],
          t,
        );
      for (const side of [-1, 1])
        box(
          "Montant",
          0.082,
          height,
          0.066,
          side * (hw - 0.053),
          height * 0.5,
          dir * hd,
          mats["chêne"],
          t,
        );
      box(
        "Renfort",
        1.58 * hw,
        0.074,
        0.046,
        0,
        height * 0.5,
        dir * hd,
        mats["chêne"],
        t,
      ).rotation.z = dir * 0.44;
    }
  }
  if (w >= 6) {
    box("Caisse", 1.14, 0.6, 0.62, 0, 0.3, 0, mats.wood, t);
    const mount = new TransformNode("Support", scene);
    mount.parent = t;
    mount.position.y = 0.73;
    if (w === 6) {
      candy(mount);
      mount.scaling.setAll(1.65);
    }
    if (w === 7) {
      rifle(mount);
      mount.rotation.y = Math.PI / 2;
      mount.position.x = -0.29;
    }
    if (w === 8) {
      cyl(
        "Tarte aux brimbelles",
        0.14,
        0.56,
        0.47,
        V(),
        material("Pâte", "#de993c"),
        mount,
        24,
      );
      cyl(
        "Confiture",
        0.05,
        0.48,
        0.48,
        V(0, 0.08, 0),
        material("Fruit", "#442759"),
        mount,
        24,
      );
      for (const i of [-1, 1])
        box(
          "Croix",
          i < 0 ? 0.36 : 0.105,
          i > 0 ? 0.36 : 0.105,
          0.06,
          0,
          0.4,
          0,
          material("Soin", "#6eff83"),
          mount,
        );
    }
    return;
  }
  const mat = material("food" + w, data[w].color),
    wood = mats.wood;
  if (w === 5 && s.hp) {
    for (const src of pigs) {
      const body = src.createInstance("Porc vosgien");
      body.parent = t;
      body.isVisible = true;
      shadow.addShadowCaster(body);
    }
  } else if (w === 4) {
    for (const src of bilberry) {
      const plant = src.createInstance("Myrtillier");
      plant.parent = t;
      plant.isVisible = true;
      plant.rotation.y = s.home.x;
      shadow.addShadowCaster(plant);
    }
  } else if (w === 5) {
    for (let i = 0; i < 5; i++)
      box(
        "Lard",
        0.65,
        0.065,
        0.37,
        0,
        0.09 + i * 0.065,
        0,
        i % 2 ? material("gras", "#ffe2bd") : darkMeat(),
        t,
      );
  } else {
    box("Caisse", 1, 0.67, 0.84, 0, 0.34, 0, wood, t);
    if (w === 1) {
      cyl(
        "Marmite",
        0.36,
        0.71,
        0.55,
        V(0, 0.84, 0),
        material("Fonte", "#393636"),
        t,
      );
      cyl("Tofailles", 0.04, 0.64, 0.64, V(0, 1.02, 0), mat, t);
    }
    if (w === 2)
      for (let i = -1; i <= 1; i++)
        cyl(
          "Saucisson",
          0.77,
          0.18,
          0.18,
          V(0, 0.78, i * 0.2),
          mat,
          t,
        ).rotation.z = 1.57;
    if (w === 3) cyl("Munster", 0.25, 0.78, 0.78, V(0, 0.8, 0), mat, t);
  }
}
function darkMeat() {
  return material("viande", "#a3453d");
}
function resetSupplies() {
  for (const s of supplies) {
    s.root.dispose();
    s.label.remove();
  }
  supplies.length = 0;
  for (const l of labels.values()) l.el.remove();
  labels.clear();
  tracked = 4;
  resultUntil = hitTime = damageTime = 0;
  for (const [w, x, z] of [
    ...level.loot,
    [6, -12, -11],
    [7, 13, -5],
    [8, 5, -12],
    [8, -6, -3],
    [8, 0, 19],
  ]) {
    const root = new TransformNode(w === 5 ? "Cochon" : "Récolte", scene),
      label = document.createElement("div");
    label.className = "pin";
    $("hud").append(label);
    const anchor = V(x, walk(x, z), z),
      home = chooseHome(w, anchor);
    root.position.copyFrom(home);
    const s = { root, anchor, label, w, hp: w === 5 ? 60 : 0, ready: 0, home };
    supplies.push(s);
    model(s);
  }
}
function goatHit(a: Vector3, b: Vector3, e: Enemy, r: number) {
  const local = (v: Vector3) =>
    Vector3.TransformCoordinates(
      v.subtract(e.root.position),
      Matrix.RotationY(-e.root.rotation.y),
    );
  const start = local(a),
    end = local(b);
  return Math.min(
    entry(start, end, { min: V(-0.23, 0.04, -0.55), max: V(0.23, 1, 0.54) }, r),
    entry(
      start,
      end,
      { min: V(-0.16, 0.93, 0.32), max: V(0.16, 1.42, 0.82) },
      r,
    ),
  );
}
function pigHit(a: Vector3, b: Vector3, p: Supply, r: number) {
  const o = p.root.position;
  const rot = Matrix.RotationY(-p.root.rotation.y);
  return entry(
    Vector3.TransformCoordinates(a.subtract(o), rot),
    Vector3.TransformCoordinates(b.subtract(o), rot),
    { min: V(-0.3, 0, -0.9), max: V(0.3, 0.835, 0.7) },
    r,
  );
}
function hurtPig(s: Supply, n: number) {
  s.hp = Math.max(0, s.hp - n);
  feedback(s.root, s.hp, n, true);
  if (!s.hp) {
    s.root.rotation.setAll(0);
    model(s);
    tracked = 5;
  }
}
function track(w: number) {
  tracked = w;
  notify(clues[w]);
}
function gather() {
  let pie = Infinity,
    angle = 0;
  const pos = cam.position;
  let nearest: Supply | undefined,
    best = Infinity;
  for (const s of supplies) {
    const { w, label, root } = s;
    label.hidden = true;
    if (guest ? s.ready : s.ready > elapsed) continue;
    if (s.ready) {
      s.ready = 0;
      s.home = chooseHome(w, s.anchor, s);
      root.setEnabled(true);
      root.position.copyFrom(s.home);
      s.hp = w === 5 ? 60 : 0;
      model(s);
    }
    if (s.hp && !guest) {
      const phase = elapsed * 0.58 + s.home.x;
      root.position.x = s.home.x + 0.9 * Math.sin(phase);
      root.rotation.y = Math.atan2(
        -0.9 * Math.cos(phase),
        0.69 * Math.sin(phase),
      );
      root.rotation.x = 0.038 * Math.sin(phase * 9);
      root.position.z = s.home.z + 0.69 * Math.cos(phase);
      root.position.y = walk(root.position.x, root.position.z);
    }
    const p = root.position,
      dist = Math.hypot(pos.x - p.x, pos.z - p.z);
    if (
      !guest &&
      hp > 0 &&
      !s.hp &&
      dist < 1.6 &&
      (w === 8 ? hp < 100 : ammo[w] < data[w].count) &&
      wallHit(pos, p.add(V(0, 0.65, 0))) === Infinity
    ) {
      if (w === 8) {
        const heal = Math.min(35, 100 - hp);
        hp += heal;
        notify("Tarte aux brimbelles · +" + heal + " PV");
        sound(880, 0.3);
        root.setEnabled(false);
        s.ready = elapsed + 30;
        continue;
      }
      ammo[w] = data[w].count;
      root.setEnabled(false);
      s.ready = elapsed + (w === 5 ? 35 : 25);
      if (!fireHeld && pending < 0) selectWeapon(w);
      else updateInventory();
      notify(
        data[w].short +
          " +" +
          (isFinite(ammo[w]) ? ammo[w] : "∞") +
          " · " +
          specs[w],
      );
      sound(690, 0.28);
      if (tracked === w)
        tracked = [4, 5, 1, 2, 3, 6, 7].find((i) => !ammo[i]) ?? 0;
      continue;
    }
    if (
      online &&
      !guest &&
      otherHP &&
      !s.hp &&
      Math.hypot(remote.x - p.x, remote.z - p.z) < 1.6 &&
      (w === 8 ? otherHP < 100 : stock[w] < data[w].count) &&
      wallHit(remote, p.add(V(0, 0.65, 0))) === Infinity
    ) {
      const heal = Math.min(35, 100 - otherHP);
      if (w === 8) otherHP += heal;
      else stock[w] = data[w].count;
      root.setEnabled(false);
      s.ready = elapsed + (w === 8 ? 30 : w === 5 ? 35 : 25);
      send({ t: "take", w, heal });
      continue;
    }
    if (w === 8 && dist < pie) {
      pie = dist;
      angle = Math.atan2(p.x - pos.x, p.z - pos.z) - yaw;
    }
    if (w === tracked && dist + (s.hp ? 15 : 0) < best) {
      nearest = s;
      best = dist + (s.hp ? 15 : 0);
    }
    const top = p.add(V(0, s.hp ? 1.36 : w === 5 ? 0.72 : 1.32, 0));
    if (
      (dist < (mobile ? 8 : 16) || w === tracked) &&
      wallHit(pos, top) === Infinity &&
      project(label, top)
    ) {
      label.textContent =
        (s.hp
          ? "🐖 Cochon"
          : w === 8
            ? "🥧 +35 PV"
            : data[w].icon + " " + data[w].short) +
        " · " +
        Math.ceil(dist) +
        " m";
      label.classList.toggle("tracked", w === tracked);
      if (
        parseFloat(label.style.top) >
          innerHeight - (innerWidth < 600 ? 155 : 110) ||
        parseFloat(label.style.top) < 85 ||
        parseFloat(label.style.left) < 55 ||
        parseFloat(label.style.left) > innerWidth - 55 ||
        (labels.has(root) && labels.get(root)!.until > elapsed)
      )
        label.hidden = true;
    }
  }
  let msg = "";
  if (nearest) {
    const delta = nearest.root.position.subtract(pos),
      a = Math.atan2(delta.x, delta.z) - yaw;
    msg =
      ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
        ((Math.round((a * 4) / Math.PI) % 8) + 8) % 8
      ] +
      " " +
      (nearest.hp ? "Cochon" : data[tracked].short) +
      " · " +
      Math.ceil(best - (nearest.hp ? 15 : 0)) +
      " m";
  } else if (tracked) msg = data[tracked].short + " · repousse en cours";
  $("guide").textContent = msg;
  $("heal").textContent =
    hp < 100
      ? pie === Infinity
        ? "🥧 En cuisson"
        : "🥧 +35 PV " +
          ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
            ((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8
          ] +
          " " +
          Math.ceil(pie) +
          " m"
      : "";
}
function guide() {
  $("book").innerHTML = data
    .map(
      (w, i) =>
        '<button data-w="' +
        i +
        '"><strong>' +
        w.icon +
        " " +
        (i + 1) +
        " · " +
        w.name +
        "</strong><span>" +
        specs[i] +
        " · " +
        w.delay.toLocaleString("fr") +
        " s / tir</span><em>" +
        clues[i] +
        "</em></button>",
    )
    .join("");
  $("book")
    .querySelectorAll("button")
    .forEach(
      (b, i) =>
        (b.onclick = () => {
          if (started && !gameover) {
            start();
            if (ammo[i]) selectWeapon(i);
            else track(i);
          } else {
            start();
            if (i) track(i);
          }
        }),
    );
}
const solids: Bounds[] = [];
function environment() {
  for (const mesh of scene.meshes) {
    if (
      !/^(Décor|Rondin|Cairn|Grès arrière|Mur latéral|Façade|Linteau|Table en bois|Pied table|Piquet|Clôture|Cheminée|Bûches|Poutre|Traverse|Bardage|Enseigne|Rocher|Sapin tronc)$/.test(
        mesh.name,
      ) &&
      !(mesh.name === "Sapin" && mesh.material?.name === "pine bark")
    )
      continue;
    mesh.computeWorldMatrix(true);
    const box = mesh.getBoundingInfo().boundingBox;
    solids.push({
      min: box.minimumWorld.clone(),
      max: box.maximumWorld.clone(),
    });
  }
  if (!meadow) return;
  // A sloping roof cannot be represented by its whole bounding box.
  for (let i = -25; i <= 25; i++) {
    const x = i * 0.25,
      h = 6.2 - Math.abs(x) * 0.455;
    solids.push({
      min: V(x - 0.125, h - 0.19, 6.35),
      max: V(x + 0.125, h + 0.19, 15.65),
    });
  }
}
function wallHit(a: Vector3, b: Vector3, r = 0) {
  let best = Infinity;
  for (const s of solids) {
    if (
      Math.max(a.x, b.x) + r < s.min.x ||
      Math.min(a.x, b.x) - r > s.max.x ||
      Math.max(a.z, b.z) + r < s.min.z ||
      Math.min(a.z, b.z) - r > s.max.z
    )
      continue;
    best = Math.min(best, entry(a, b, s, r));
  }
  return best;
}
function project(el: HTMLElement, v: Vector3) {
  const p = Vector3.Project(
    v,
    Matrix.IdentityReadOnly,
    scene.getTransformMatrix(),
    cam.viewport.toGlobal(innerWidth, innerHeight),
  );
  const show =
    p.z > 0 &&
    p.z < 1 &&
    p.x > 0 &&
    p.x < innerWidth &&
    p.y > 0 &&
    p.y < innerHeight;
  el.hidden = !show;
  if (show) {
    el.style.left = p.x + "px";
    el.style.top = p.y + "px";
  }
  return show;
}
const labels = new Map<
  TransformNode,
  { el: HTMLElement; until: number; max: number }
>();
function feedback(root: TransformNode, life: number, n: number, pig = false) {
  if (online && remoteFire) {
    send({ t: "hit", life, n });
    return;
  }
  const dead = life <= 0;
  hitTime = 0.32;
  const color = dead ? "#ffbf57" : "#edffc3";
  $("hitmarker").style.color = color;
  $("result").textContent = dead
    ? pig
      ? "LARD À RAMASSER"
      : "ÉLIMINÉ"
    : "−" + n + " PV  ·  " + life + " PV restants";
  $("result").style.color = color;
  resultUntil = elapsed + 0.9;
  sound(dead ? 780 : 370, 0.18, "triangle", 0.13);
  let bar = labels.get(root);
  if (!bar) {
    const el = document.createElement("div");
    el.className = "life";
    $("hud").append(el);
    bar = { el, until: 0, max: life + n };
    labels.set(root, bar);
  }
  bar.until = elapsed + 2;
  bar.el.innerHTML =
    "<b>−" +
    n +
    '</b><i style="width:' +
    Math.max(0, (100 * life) / bar.max) +
    '%"></i>';
  if (dead) {
    bar.el.remove();
    labels.delete(root);
  }
}
let resultUntil = 0;
let calculatedAt = -1,
  previousWeapon = -1;
function landing() {
  const el = $("landing"),
    w = data[weapon];
  if (!w.radius || !ammo[weapon]) {
    el.hidden = true;
    return;
  }
  if (elapsed - calculatedAt < 0.04 && previousWeapon === weapon) return;
  previousWeapon = weapon;
  calculatedAt = elapsed;
  const start = cam.position.clone(),
    v = cam.getForwardRay().direction.scale(w.speed);
  v.y += 3;
  let a = start;
  el.hidden = true;
  for (let i = 1; i <= 100; i++) {
    const t = i * 0.05,
      b = start.add(v.scale(t));
    b.y -= 4.905 * t * (t + 1 / 60);
    const f = Math.min(wallHit(a, b, 0.11), floorHit(a, b, 0.11, terrain));
    if (f <= 1) {
      const p = Vector3.Lerp(a, b, f);
      el.textContent = "◎ " + Math.round(Vector3.Distance(start, p)) + " m";
      project(el, p);
      return;
    }
    a = b;
  }
}
function markers() {
  landing();
  if (elapsed > resultUntil) $("result").textContent = "";
  for (const [root, b] of labels) {
    if (root.isDisposed()) {
      b.el.remove();
      labels.delete(root);
      continue;
    }
    b.el.hidden = true;
    const top = root.position.add(
      V(
        0,
        root.name === "Cochon" ? 1.2 : root.name === "Chamois" ? 1.8 : 2.17,
        0,
      ),
    );
    if (b.until > elapsed && wallHit(cam.position, top) === Infinity)
      project(b.el, top);
  }
}
function splash(pos: Vector3, hit: boolean, sugar = false) {
  const m = material(hit ? "éclat" : "poussière", hit ? "#ffb935" : "#eedcbb");
  m.emissiveColor = m.diffuseColor.scale(0.6);
  const pieces = Array.from({ length: sugar ? 42 : hit ? 8 : 4 }, () => ({
    mesh: box(
      "Miette",
      0.046,
      0.06,
      0.044,
      pos.x,
      pos.y,
      pos.z,
      sugar ? material("Sucre", "#9bffcb") : m,
    ),
    dir: sugar
      ? V(rng(-14, 14), rng(1, 6), rng(-14, 14))
      : V(rng(-1.7, 1.7), rng(0.4, 2.4), rng(-1.7, 1.7)),
  }));
  let age = 0;
  const obs = scene.onBeforeRenderObservable.add(() => {
    age += Math.min(0.08, engine.getDeltaTime() / 1000);
    for (const p of pieces) {
      p.mesh.position.copyFrom(pos.add(p.dir.scale(age)));
      p.mesh.position.y -= age * age * 5;
      p.mesh.scaling.setAll(Math.max(0, 1 - age * 3));
      if (age > 0.34) p.mesh.dispose();
    }
    if (age > 0.34) scene.onBeforeRenderObservable.remove(obs);
  });
}
function advance(p: Projectile, dt: number) {
  remoteFire = !!p.byGuest;
  p.t += dt;
  const m = p.mesh,
    d = data[p.w],
    pos = p.byGuest ? remote : cam.position;
  if (p.w === 2 && p.t > 0.6) {
    if (!p.returning) {
      p.returning = true;
      p.hit.clear();
      p.tagged = false;
    }
    p.vel = pos.subtract(m.position).normalize().scale(24);
  }
  if (!p.agg) {
    if (d.radius) p.vel.y -= 9.81 * dt;
    m.position.addInPlace(p.vel.scale(dt));
    m.rotation.z += dt * 6;
  }
  const a = p.last,
    b = m.position.clone(),
    r = p.w === 7 ? 0.029 : p.w === 4 ? 0.055 : p.w === 2 ? 0.14 : 0.11;
  if (d.radius && Vector3.DistanceSquared(p.from, b) > 0.1)
    m.getChildMeshes().forEach((x) => (x.isVisible = true));
  const block = Math.min(floorHit(a, b, r, terrain), wallHit(a, b, r));
  const hits: {
    t: number;
    e?: Enemy;
    pig?: Supply;
    player?: boolean;
    second?: boolean;
    catch?: boolean;
  }[] = [];
  if (!p.tagged && (p.hostile || duel)) {
    for (const second of [false, true]) {
      if (
        (second && !online) ||
        (!p.hostile && second === !!p.byGuest) ||
        !(second ? otherHP : hp)
      )
        continue;
      const q = second ? remote : cam.position,
        low = second ? otherLow : keys.has("control");
      hits.push({
        t: body(
          a,
          b,
          V(q.x, q.y - (low ? 1.05 : 1.68), q.z),
          r,
          low ? 1.25 : 1.9,
        ),
        player: true,
        second,
      });
    }
  }
  if (!p.hostile) {
    if (p.returning)
      hits.push({
        t: body(a, b, pos.subtract(V(0, 0.4, 0)), 0.28, 0.8),
        catch: true,
      });
    for (const e of enemies)
      if (!p.hit.has(e))
        hits.push({
          t:
            e.kind === 3 ? goatHit(a, b, e, r) : body(a, b, e.root.position, r),
          e,
        });
    for (const pig of supplies)
      if (pig.hp > 0 && !p.hit.has(pig))
        hits.push({ t: pigHit(a, b, pig, r), pig });
  }
  for (const hit of hits.filter((h) => h.t < block).sort((a, b) => a.t - b.t)) {
    const at = Vector3.Lerp(a, b, hit.t);
    if (hit.catch) {
      removeProjectile(p);
      return;
    }
    splash(at, true);
    if (online) send({ t: "impact", p: at.asArray(), hit: true });
    if (p.hostile) hurt(!!hit.second, 5 + wave);
    else if (d.radius) zone(at, p.w, p.byGuest);
    else if (hit.player) {
      p.tagged = true;
      duelHit(!!hit.second, d.damage);
    } else if (hit.e) {
      p.hit.add(hit.e);
      damageEnemy(hit.e, d.damage);
    } else if (hit.pig) {
      p.hit.add(hit.pig);
      hurtPig(hit.pig, d.damage);
    }
    if (p.w !== 2) {
      removeProjectile(p);
      return;
    }
  }
  if (block <= 1) {
    const at = Vector3.Lerp(a, b, block);
    splash(at, false);
    if (!p.hostile) {
      sound(92, 0.07, "triangle", 0.045);
      if (online) send({ t: "impact", p: at.asArray(), hit: false });
      if (d.radius) zone(at, p.w, p.byGuest);
    }
    removeProjectile(p);
    return;
  }
  if (p.t > 5) {
    removeProjectile(p);
    return;
  }
  p.last = b;
}
const remote = V();
let avatar: Enemy | undefined,
  otherHP = 100,
  otherLow = false,
  otherYaw = 0,
  respawn = 0,
  otherTimer = 0,
  otherExposure = 0,
  otherCooldown = 0,
  lastSent = -1;
let stock = data.map((d) => 0),
  remoteFire = false;
const ghosts = new Map<number, Mesh>();
function spawnPoint(second: boolean) {
  const x = duel ? (second ? 8 : -8) : second ? 2 : 0;
  return V(x, walk(x, -7) + 1.68, -7);
}
function clearActor(e: Enemy) {
  e.parts.forEach((p) => shadow.removeShadowCaster(p));
  retire(e);
}
let score = [0, 0],
  remaining = 180,
  lifeId = 0,
  clockBase = 0;
function scoreText() {
  return (
    "Toi " + score[Number(guest)] + " – " + score[Number(!guest)] + " Rival"
  );
}
function timeText() {
  const t = Math.ceil(remaining);
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
}
function setupPair() {
  score = [0, 0];
  remaining = 180;
  lifeId = 0;

  if (avatar) clearActor(avatar);
  ghosts.forEach((m) => m.dispose());
  ghosts.clear();
  spawnEnemy(0);
  avatar = enemies.pop()!;
  avatar.root.name = duel ? "Rival" : "Allié";
  const band = cyl(
    "Équipe",
    0.055,
    0.405,
    0.405,
    V(0, 1.86, 0),
    material("team" + duel, duel ? "#ed6244" : "#58e099"),
    avatar.root,
  );
  band.material!.backFaceCulling = false;
  remote.copyFrom(spawnPoint(!guest));
  cam.position.copyFrom(spawnPoint(guest));
  yaw = duel ? ((guest ? -1 : 1) * Math.PI) / 2 : 0;
  otherYaw = -yaw;
  pitch = 0;
  cam.rotation.set(0, yaw, 0);
  otherHP = 100;
  otherLow = false;
  respawn = otherTimer = otherExposure = otherCooldown = 0;
  lastSent = -1;
  stock = data.map((_, i) => (i ? 0 : Infinity));
  document.querySelector("#objective p")!.textContent =
    "Arme grisée = suivre sa piste · Échap pour la pause";
  document.querySelector(".mission small")!.textContent = duel
    ? timed
      ? "DUEL · 3 MIN"
      : "DUEL · PREMIER À 10"
    : "COOP · SURVIE";
  document.querySelector("#objective b")!.textContent = duel
    ? timed
      ? "Mène au score à la fin du chrono"
      : "Atteins 10 éliminations"
    : "Restez en vie ensemble";
  $("tag").textContent = duel ? "RIVAL" : "ALLIÉ";
  $("tag").style.color = duel ? "#ff9b7a" : "#a5ffd1";
  $("poison").textContent = $("bait").textContent = "";
}
function finish(winner: number) {
  if (gameover) return;
  if (!guest) send({ t: "end", winner, wave, kills, score, remaining });
  gameover = true;
  active = false;
  fireHeld = runHeld = false;
  keys.clear();
  scope(false);
  document.exitPointerLock?.();
  suspend();
  showOverlay(
    duel
      ? winner === -1
        ? "ÉGALITÉ"
        : winner === Number(guest)
          ? "VICTOIRE"
          : "DÉFAITE"
      : "ÉQUIPE K.-O.",
    duel
      ? scoreText() +
          " · " +
          (timed ? "Temps écoulé" : "Objectif de 10 atteint")
      : "Vague " + wave + " · " + kills + " adversaires repoussés à deux.",
    "REVANCHE",
  );
  $("roomStatus").textContent = "Rejouez quand vous êtes prêts tous les deux.";
}
function hurt(second: boolean, n: number) {
  if (!online) {
    damagePlayer(n);
    return;
  }
  if (gameover || !(second ? otherHP : hp)) return;
  if (second) otherHP = Math.max(0, otherHP - n);
  else {
    hp = Math.max(0, hp - n);
    damageTime = 0.24;
    sound(60, 0.12);
  }
  if (second ? otherHP : hp) return;
  if (duel) {
    const scorer = second ? 0 : 1;
    score[scorer]++;
    if (!timed && score[scorer] >= 10) {
      finish(scorer);
      return;
    }
    lastSent = -1;
  } else if (!hp && !otherHP) {
    finish(-1);
    return;
  }
  if (second) otherTimer = duel ? 3 : 10;
  else {
    respawn = duel ? 3 : 10;
    fireHeld = false;
    pending = -1;
    scope(false);
  }
}
function safeReturn(second: boolean) {
  if (!duel) return spawnPoint(second);
  const rival = second ? cam.position : remote;
  const candidates = [
    [-10, -9],
    [10, -9],
    [-6, -15],
    [6, -15],
    [-12, -3],
    [12, -3],
    [0, -12],
    [0, 0],
  ];
  let best = spawnPoint(second),
    quality = -Infinity;
  for (const [x, z] of candidates) {
    if (blocked(x, z, 0.8)) continue;
    const p = V(x, walk(x, z) + 1.68, z);
    const risk = zones.some(
      (q) =>
        q.kind !== 5 && Math.hypot(x - q.pos.x, z - q.pos.z) < q.radius + 1,
    );
    const rating =
      Math.min(19, Vector3.Distance(p, rival)) + rng(0, 3) - (risk ? 50 : 0);
    if (rating > quality) {
      quality = rating;
      best = p;
    }
  }
  return best;
}
function reviveHere(p: Vector3) {
  hp = duel ? 100 : 70;
  respawn = vertical = exposure = 0;
  cam.position.copyFrom(p);
  if (duel) {
    yaw = Math.atan2(remote.x - p.x, remote.z - p.z);
    pitch = 0;
    cam.rotation.set(pitch, yaw, 0);
  }
}
function tickPair(dt: number) {
  otherCooldown = Math.max(0, otherCooldown - dt);
  if (duel) {
    const now = performance.now();
    dt = Math.max(0, (now - clockBase) / 1000);
    clockBase = now;
    if (timed) {
      remaining = Math.max(0, remaining - dt);
      if (!remaining) {
        finish(score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1);
        return;
      }
    }
  }
  if (respawn > 0 && (respawn -= dt) <= 0) reviveHere(safeReturn(false));
  if (otherTimer > 0 && (otherTimer -= dt) <= 0) {
    otherHP = duel ? 100 : 70;
    otherTimer = otherExposure = 0;
    remote.copyFrom(safeReturn(true));
    lifeId++;
    send({ t: "revive", p: remote.asArray(), lifeId });
  }
}
function displayPair() {
  if (!avatar) return;
  const a = avatar.root,
    feet = remote.subtract(V(0, otherLow ? 1.05 : 1.68, 0));
  const moving = Vector3.DistanceSquared(a.position, feet) > 0.0001;
  a.position.copyFrom(feet);
  a.rotation.y = otherYaw;
  a.scaling.y = otherLow ? 0.67 : 1;
  for (const g of anim.get(a)?.animationGroups ?? [])
    g.speedRatio = moving ? 1.5 : 0;
  a.setEnabled(otherHP > 0);
  $("tag").hidden = true;
  if (otherHP && wallHit(cam.position, remote) === Infinity)
    project($("tag"), remote.add(V(0, 0.52, 0)));
  $("partner").textContent = !hp
    ? "K.-O. · Retour " + Math.ceil(respawn) + " s"
    : duel
      ? otherHP
        ? "Rival · " + otherHP + " PV"
        : "Rival K.-O. · " + Math.ceil(otherTimer) + " s"
      : otherHP
        ? "Allié · " +
          otherHP +
          " PV · " +
          Math.round(Vector3.Distance(remote, cam.position)) +
          " m"
        : "Allié K.-O. · " + Math.ceil(otherTimer) + " s";
  if (duel) {
    $("wave").textContent = timed ? timeText() : scoreText();
    $("remaining").textContent = timed
      ? scoreText()
      : "Objectif · 10 éliminations";
    $("progress").style.width =
      (timed ? remaining / 180 : Math.max(...score) / 10) * 100 + "%";
  }
}
function pose() {
  return { lifeId, p: cam.position.asArray(), y: yaw, c: keys.has("control") };
}
function sync() {
  if (elapsed - lastSent < 0.048) return;
  lastSent = elapsed;
  if (guest) {
    send({ t: "pose", ...pose() });
    return;
  }
  send({
    t: "frame",
    score,
    remaining,
    ...pose(),
    hp,
    otherHP,
    respawn,
    otherTimer,
    wave,
    kills,
    total,
    reserve,
    elapsed,
    warning: otherExposure,
    bait: $("bait").textContent,
    foes: enemies.map((e) => [
      e.root.uniqueId,
      e.kind,
      ...e.root.position.asArray(),
      e.root.rotation.y,
      e.hp,
      e.phase,
      e.attack,
    ]),
    loot: supplies.map((s) => [
      ...s.root.position.asArray(),
      s.root.rotation.y,
      s.hp,
      s.ready,
    ]),
    shots: projectiles.map((p) => [
      p.mesh.uniqueId,
      p.w,
      ...p.mesh.position.asArray(),
    ]),
  });
}
function readFrame(m: any) {
  score = m.score;
  remaining = m.remaining;
  if (m.otherHP < hp) {
    damageTime = 0.24;
    sound(60, 0.12);
  }
  if (!m.otherHP && hp) {
    pending = -1;
    scope(false);
  }
  hp = m.otherHP;
  otherHP = m.hp;
  respawn = m.otherTimer;
  otherTimer = m.respawn;
  wave = m.wave;
  kills = m.kills;
  total = m.total;
  reserve = m.reserve;
  $("poison").textContent = m.warning
    ? "☣ MUNSTER · Sors vite ! −" +
      (5 + 3 * Math.floor(m.warning)) +
      " PV à venir"
    : "";
  $("bait").textContent = String(m.bait);
  const seen = new Set<Enemy>();
  for (const [id, k, x, y, z, rot, life, phase, attack] of m.foes) {
    let e = enemies.find((q) => q.net === id);
    if (!e) {
      spawnEnemy(k);
      e = enemies.at(-1)!;
      e.net = id;
    }
    seen.add(e);
    e.root.position.set(x, y, z);
    e.root.rotation.y = rot;
    e.hp = life;
    for (const a of anim.get(e.root)?.animationGroups ?? [])
      a.speedRatio = phase === e.phase ? 0 : 1.4;
    e.phase = phase;
    e.legs.forEach(
      (leg, i) =>
        (leg.rotation.x =
          Math.sin(phase * 1.65) * (i === 0 || i === 3 ? 1 : -1) * 0.53),
    );
    if (k === 2)
      e.parts.find((p) => p.name === "Manche de hache")!.rotation.x =
        0.37 + Math.max(0, attack - 1.05) * 1.12;
  }
  for (const e of [...enemies])
    if (!seen.has(e)) {
      clearActor(e);
      enemies.splice(enemies.indexOf(e), 1);
    }
  supplies.forEach((s, i) => {
    const [x, y, z, rot, life, ready] = m.loot[i];
    const rebuild = !!life !== !!s.hp;
    s.hp = life;
    s.ready = ready;
    s.root.setEnabled(!ready);
    s.root.position.set(x, y, z);
    s.root.rotation.y = rot;
    if (rebuild) model(s);
  });
  const ids = new Set<number>();
  for (const [id, w, x, y, z] of m.shots) {
    ids.add(id);
    if (!ghosts.has(id))
      ghosts.set(
        id,
        ball(
          "Lancer",
          w === 7 ? 0.06 : 0.22,
          V(),
          V(1, 1, 1),
          material("food" + w, data[w].color),
        ),
      );
    ghosts.get(id)!.position.set(x, y, z);
  }
  for (const [id, g] of ghosts)
    if (!ids.has(id)) {
      g.dispose();
      ghosts.delete(id);
    }
}
function receive(m: any) {
  if (m.t === "pause") {
    if (active) pause(true);
    return;
  }
  if (guest && m.t === "end") {
    wave = m.wave;
    kills = m.kills;
    score = m.score;
    remaining = m.remaining;
    finish(m.winner);
    return;
  }
  if (!active && (!started || gameover)) return;
  if (
    (guest && m.t === "frame") ||
    (!guest && (m.t === "pose" || m.t === "shoot"))
  ) {
    if (
      !Array.isArray(m.p) ||
      m.p.length !== 3 ||
      !m.p.every(Number.isFinite) ||
      !Number.isFinite(m.y)
    )
      return;
    const [x, y, z] = m.p;
    if (Math.abs(x) > 247 || Math.abs(z) > 247) return;
    if (!guest && m.lifeId !== lifeId) return;
    if (guest || otherHP) {
      remote.set(x, y, z);
      otherLow = !!m.c;
      otherYaw = m.y;
    }
    if (guest) {
      readFrame(m);
      return;
    }
    if (
      active &&
      m.t === "shoot" &&
      otherHP &&
      otherCooldown <= 0.015 &&
      Number.isInteger(m.w) &&
      stock[m.w] > 0 &&
      Array.isArray(m.dir) &&
      m.dir.length === 3 &&
      m.dir.every(Number.isFinite)
    ) {
      stock[m.w]--;
      otherCooldown = data[m.w].delay * 0.88;
      createProjectile(
        m.w,
        remote.clone(),
        Vector3.FromArray(m.dir).normalize(),
        false,
        true,
      );
    }
    return;
  }
  if (!guest) return;

  if (m.t === "revive") {
    lifeId = m.lifeId;
    reviveHere(Vector3.FromArray(m.p));
  }
  if (m.t === "take") {
    const w = m.w;
    if (w === 8) notify("Tarte aux brimbelles · +" + m.heal + " PV");
    else {
      ammo[w] = data[w].count;
      if (!fireHeld && pending < 0) selectWeapon(w);
      else updateInventory();
      if (tracked === w) tracked = 0;
      notify(data[w].name + " · " + specs[w]);
    }
    sound(690, 0.28);
  }
  if (m.t === "zone") zone(Vector3.FromArray(m.p), m.w);
  if (m.t === "impact") splash(Vector3.FromArray(m.p), m.hit);
  if (m.t === "hit") {
    hitTime = 0.32;
    resultUntil = elapsed + 0.9;
    $("result").textContent =
      m.life > 0 ? "−" + m.n + " PV · " + m.life + " PV restants" : "K.-O.";
    sound(470, 0.15);
  }
}
function duelHit(second: boolean, amount: number) {
  if (!(second ? otherHP : hp)) return;
  hurt(second, amount);
  if (second) feedback(avatar!.root, otherHP, amount);
  else send({ t: "hit", life: hp, n: amount });
}
function duelBlast(p: Vector3, w: number, byGuest: boolean) {
  const target = byGuest ? cam.position : remote;
  if (
    Vector3.Distance(p, target) < data[w].radius &&
    wallHit(p, target) === Infinity
  )
    duelHit(!byGuest, data[w].damage);
}

function update(dt: number, realDt = dt) {
  if (!active) return;
  elapsed += dt;
  if (online && !guest) tickPair(dt);
  if (!active) return;
  cool = Math.max(0, cool - dt);
  if (fireHeld && pending < 0) fire();
  let f =
    (keys.has("w") || keys.has("z") || keys.has("arrowup") ? 1 : 0) -
    (keys.has("s") || keys.has("arrowdown") ? 1 : 0) -
    joyY;
  let s =
    (keys.has("d") || keys.has("arrowright") ? 1 : 0) -
    (keys.has("a") || keys.has("q") || keys.has("arrowleft") ? 1 : 0) +
    joyX;
  if (!hp) f = s = 0;
  const len = Math.hypot(f, s);
  if (len > 1) {
    f /= len;
    s /= len;
  }
  const sprint = (keys.has("shift") || runHeld) && stamina > 0 && len > 0.15;
  stamina = clamp(stamina + (sprint ? -24 : 16) * dt, 0, 100);
  const speed =
    (sprint ? 8 : 4.7) *
    (mill &&
    terrain(cam.position.x, cam.position.z) < -0.3 &&
    !bridge(cam.position.x, cam.position.z)
      ? 0.57
      : 1);
  const dx = (Math.sin(yaw) * f + Math.cos(yaw) * s) * speed * dt,
    dz = (Math.cos(yaw) * f - Math.sin(yaw) * s) * speed * dt;
  const pos = cam.position;
  if (!blocked(pos.x + dx, pos.z) && Math.abs(pos.x + dx) < 247) pos.x += dx;
  if (!blocked(pos.x, pos.z + dz) && Math.abs(pos.z + dz) < 247) pos.z += dz;
  const floor = walk(pos.x, pos.z) + (keys.has("control") ? 1.05 : 1.68);
  vertical -= 12 * dt;
  pos.y += vertical * dt;
  if (pos.y <= floor || (grounded && pos.y - floor < 1.6)) {
    pos.y = floor;
    vertical = 0;
    grounded = true;
  }
  cam.rotation.set(pitch, yaw, 0);
  gesture(
    dt,
    Math.sin(elapsed * (sprint ? 13 : 8)) * 0.013 * Math.min(1, len) +
      0.004 * Math.sin(elapsed * 2),
  );
  if (!guest) {
    remoteFire = false;
    poison(dt);
    if (!active) return;
    const baits = zones.filter((z) => z.scent).reverse();
    let lured = 0;
    for (const e of [...enemies]) {
      const p = e.root.position;
      const aimGuest =
        online &&
        otherHP > 0 &&
        (!hp ||
          Vector3.DistanceSquared(remote, p) <
            Vector3.DistanceSquared(cam.position, p));
      const pos = aimGuest ? remote : cam.position;
      let target = pos,
        bait: Zone | undefined;
      for (const zone of baits) {
        const goal = zone.scent!(p);
        if (goal) {
          target = goal;
          bait = zone;
          lured++;
          break;
        }
      }
      const stop = bait ? (target === bait.pos ? 1.18 : 0.09) : 2;
      let dx = target.x - p.x,
        dz = target.z - p.z,
        dist = Math.hypot(dx, dz);
      e.root.rotation.y = Math.atan2(dx, dz);
      e.slow = Math.max(0, e.slow - dt);
      const inZone = zones.some(
          (z) =>
            (z.kind === 1 || z.kind === 3) &&
            Vector3.Distance(z.pos, p) < z.radius &&
            wallHit(z.pos.add(V(0, 0.35, 0)), p.add(V(0, 1, 0))) === Infinity,
        ),
        conceal = zones.some(
          (z) => z.kind === 5 && Vector3.Distance(z.pos, pos) < z.radius,
        );
      if (e.kind === 3) {
        if (bait) e.charge = 0;
        else if (
          dist < 10 &&
          dist > 3 &&
          e.charge <= 0 &&
          wallHit(p.add(V(0, 0.85, 0)), pos) === Infinity
        ) {
          e.charge = 3.7;
          notify("Chamois en charge !");
          sound(325, 0.19);
        }
        e.charge = Math.max(0, e.charge - dt);
        e.legs.forEach(
          (leg, i) =>
            (leg.rotation.x =
              dist > stop
                ? Math.sin(e.phase * 1.65) *
                  (i === 0 || i === 3 ? 1 : -1) *
                  0.53
                : 0),
        );
      }
      if (e.kind === 2) {
        const axe = e.parts.find((x) => x.name === "Manche de hache")!;
        axe.rotation.x =
          0.37 + (e.attack > 1.05 ? 1.12 * (e.attack - 1.05) : 0);
      }
      const speed =
        [2.55, 1.65, 2.1, e.charge > 2.65 ? 8 : 3.26][e.kind] +
        Math.min(2.4, wave * 0.12);
      const step = speed * dt * (e.slow > 0 || inZone ? 0.38 : 1);
      if (dist <= stop)
        for (const a of anim.get(e.root)?.animationGroups ?? [])
          a.speedRatio = 0;
      if (dist > stop) {
        let mx = (dx / dist) * step,
          mz = (dz / dist) * step;
        for (const other of enemies)
          if (other !== e) {
            const away = p.subtract(other.root.position),
              n = Math.hypot(away.x, away.z);
            if (n < 1.1 && n > 0.01) {
              mx += (away.x / n) * step * 0.4;
              mz += (away.z / n) * step * 0.4;
            }
          }
        if (
          mill &&
          Math.abs(p.z - 4) < 5.65 &&
          blocked(p.x + mx, p.z, 0.25) &&
          Math.abs(dz) < 6
        ) {
          mz = (p.z < 4 ? -1 : 1) * step;
        } else if (
          blocked(p.x + mx, p.z, 0.25) &&
          blocked(p.x, p.z + mz, 0.25)
        ) {
          mx = (-dz / dist) * step;
          mz = (dx / dist) * step;
        }
        if (!blocked(p.x + mx, p.z, 0.25)) p.x += mx;
        if (!blocked(p.x, p.z + mz, 0.25)) p.z += mz;
        p.y = walk(p.x, p.z);
        e.phase += dt * 8;
        for (const a of anim.get(e.root)?.animationGroups ?? [])
          a.speedRatio = (step / Math.max(0.001, dt)) * 0.56;
      }
      if (bait) {
        e.attack = Math.max(0.48, e.attack);
        continue;
      }
      e.attack -= dt;
      if (e.attack <= 0) {
        if (dist < 2.8 && wallHit(p.add(V(0, 1, 0)), pos) === Infinity) {
          hurt(
            aimGuest,
            [8, 10, 19, e.charge > 2.55 ? 18 : 9][e.kind] + wave - 1,
          );
          e.attack = e.kind === 2 ? 1.85 : 1.2;
        } else if (
          e.kind === 1 &&
          dist < 14 &&
          !conceal &&
          Math.random() < 0.65
        ) {
          const from = p.add(V(0, 1.4, 0));
          createProjectile(0, from, pos.subtract(from).normalize(), true);
          e.attack = 2.6;
        } else e.attack = 0.8;
      }
    }
    $("bait").textContent = baits.length
      ? "🥓 " +
        lured +
        " attiré" +
        (lured > 1 ? "s" : "") +
        " · " +
        Math.ceil(baits[0].time) +
        " s"
      : "";
    for (const p of [...projectiles]) {
      if (!active) break;
      advance(p, dt);
    }
    remoteFire = false;
  }
  if (mountain)
    $("alt").textContent =
      Math.round(1150 + walk(pos.x, pos.z)) + " m · altitude";
  if (!active) return;
  gather();
  markers();
  for (const z of [...zones]) {
    z.time -= dt;
    if (z.kind === 6)
      (z.mesh.material as StandardMaterial).alpha =
        0.24 + 0.21 * Math.sin(z.time * 24);
    if (z.time <= 0) {
      if (z.kind === 6) detonate(z);
      z.mesh.material?.dispose();
      z.root.dispose();
      zones.splice(zones.indexOf(z), 1);
    }
  }
  if (!guest && nextWave > 0) {
    nextWave -= realDt;
    if (nextWave <= 0) newWave();
    else
      $("toast").textContent =
        "Vague repoussée ! Prochaine vague dans " + Math.ceil(nextWave) + " s.";
  }
  $("hp").textContent = String(hp);
  $("hpbar").style.width = hp + "%";
  $("stambar").style.width = stamina + "%";
  $("wave").textContent = "VAGUE " + String(wave).padStart(2, "0");
  $("remaining").textContent = enemies.length + reserve + " rivaux restants";
  $("progress").style.width = ((enemies.length + reserve) / total) * 100 + "%";
  if (online && active) {
    displayPair();
    sync();
  }
  $("cooldown").style.width = (1 - cool / data[weapon].delay) * 100 + "%";
  const deg = ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360;
  $("direction").textContent =
    ["N", "NE", "E", "SE", "S", "SO", "O", "NO"][Math.round(deg / 45) % 8] +
    " · " +
    String(deg).padStart(3, "0") +
    "°";
  toastTime -= dt;
  if (toastTime <= 0 && nextWave <= 0) $("toast").textContent = "";
  hitTime -= dt;
  $("hitmarker").classList.toggle("hit", hitTime > 0);
  damageTime -= dt;
  $("vignette").classList.toggle("damage", damageTime > 0);
}
function showOverlay(title: string, desc: string, button: string) {
  $("overlay").hidden = false;
  $("mapdesc").textContent = online
    ? level.name
    : level.detail + " · Changer de carte relance la partie";
  $("description").textContent = desc;
  $("loadstatus").textContent = title;
  $("start").textContent = button;
  $("restart").hidden = online || !started || gameover;
}
function pause(fromPeer = false) {
  scope(false);
  if (!active) return;
  if (online) {
    $("roomStatus").textContent = "Pause · En attente des deux joueurs";
    if (!fromPeer) send({ t: "pause" });
    suspend();
  }
  active = false;
  runHeld = false;
  fireHeld = false;
  keys.clear();
  joyX = joyY = 0;
  document.exitPointerLock?.();
  showOverlay(
    "PARTIE EN PAUSE",
    online
      ? "Pause commune. Les deux joueurs doivent reprendre."
      : "Reprends la défense de la ferme-auberge.",
    "REPRENDRE",
  );
}
function reset() {
  for (const e of enemies) {
    e.parts.forEach((p) => shadow.removeShadowCaster(p));
    retire(e);
  }
  enemies.length = 0;
  for (const p of [...projectiles]) removeProjectile(p);
  for (const z of zones) {
    z.mesh.material?.dispose();
    z.root.dispose();
  }
  zones.length = 0;
  exposure = 0;
  hp = 100;
  stamina = 100;
  kills = 0;
  wave = 0;
  nextWave = 0;
  ammo = data.map((_, i) => (i ? 0 : Infinity));
  pending = -1;
  throwing = duration = cool = 0;
  vertical = 0;
  yaw = 0;
  pitch = mountain ? -0.36 : 0;
  cam.position.set(0, walk(0, -7) + 1.68, -7);
  cam.rotation.set(mountain ? -0.36 : 0, 0, 0);
  resetSupplies();
  selectWeapon(0);
  gameover = false;
  if (online) setupPair();
  if (!duel && !guest) newWave();
  else total = 1;
}
function jump() {
  if (hp && active && grounded) {
    grounded = false;
    vertical = 5.1;
    sound(100, 0.05, "sine", 0.025);
  }
}
let ao: SSAO2RenderingPipeline | undefined;
function quality() {
  const q = $<HTMLSelectElement>("quality").value;
  engine.setHardwareScalingLevel(
    q === "low" ? 2 : q === "high" ? 1 : mobile ? 1.5 : 1.15,
  );
  shadow.getShadowMap()!.refreshRate = q === "low" ? 3 : 1;
  scene.shadowsEnabled = q !== "low";
  if (ao) ao.totalStrength = q === "high" ? 1.04 : q === "medium" ? 0.73 : 0;
  shadow.usePercentageCloserFiltering = q !== "low";
  shadow.usePoissonSampling = q === "low";
  pipeline.fxaaEnabled = q !== "low";
  pipeline.bloomEnabled = q === "high";
  pipeline.samples = q === "high" ? 2 : 1;
}
function start() {
  if (online) localReady();
  else begin();
}
function begin() {
  $("modes").hidden = true;
  if (online && !mobile && !navigator.userActivation.isActive)
    notify("Clique dans le jeu pour activer la souris");
  if (!started || gameover) {
    reset();
    started = true;
  }
  clockBase = performance.now();
  active = true;
  $<HTMLDetailsElement>("manual").open = false;
  $("overlay").hidden = true;
  $("hud").hidden = false;
  quality();
  if (!mobile && (!online || navigator.userActivation.isActive))
    void canvas.requestPointerLock?.()?.catch?.(() => {});
  sound(220, 0.15, "triangle", 0.03);
}
function controls() {
  const look = (dx: number, dy: number, s = 0.0024) => {
    if (zoomed) s *= 0.25;
    yaw += dx * s;
    pitch = clamp(pitch + dy * s, -1.32, 1.32);
  };
  document.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (!online && k === "g" && active) {
      pause();
      $<HTMLDetailsElement>("manual").open = true;
      return;
    }
    if (k === "escape") {
      pause();
      return;
    }
    if (!active) return;
    if (k === "v" && !e.repeat && weapon === 7) scope(!zoomed);
    keys.add(k);
    if (k === " ") {
      e.preventDefault();
      jump();
    }
    if (/^Digit[1-8]$/.test(e.code)) selectWeapon(Number(e.code.slice(-1)) - 1);
    else if (/^[1-8]$/.test(k)) selectWeapon(Number(k) - 1);
  });
  document.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  document.addEventListener("mousemove", (e) => {
    if (
      active &&
      Math.abs(e.movementX) < 220 &&
      Math.abs(e.movementY) < 220 &&
      (document.pointerLockElement === canvas || e.buttons === 1)
    )
      look(e.movementX, e.movementY);
  });
  document.addEventListener("pointerlockchange", () => {
    if (!mobile && active && document.pointerLockElement !== canvas) pause();
  });
  $("zoom").onclick = () => scope(!zoomed);
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button === 2 && active && weapon === 7) scope(!zoomed);
    if (active && !mobile && e.button === 0) {
      if (document.pointerLockElement !== canvas)
        void canvas.requestPointerLock?.()?.catch?.(() => {});
      fireHeld = true;
      fire();
    }
  });
  window.addEventListener("pointerup", () => {
    fireHeld = false;
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (active)
        for (let k = 1; k <= data.length; k++) {
          const w =
            (weapon + (e.deltaY > 0 ? k : -k) + data.length) % data.length;
          if (ammo[w]) {
            selectWeapon(w);
            break;
          }
        }
      e.preventDefault();
    },
    { passive: false },
  );
  window.addEventListener("blur", () => pause());
  $("start").onclick = start;
  $("restart").onclick = () => {
    reset();
    start();
  };
  $("pause").onclick = () => pause();
  $("jump").onpointerdown = jump;
  $("run").onpointerdown = (e) => {
    e.currentTarget && $("run").setPointerCapture(e.pointerId);
    runHeld = true;
  };
  $("run").onpointerup = $("run").onpointercancel = () => (runHeld = false);
  $("fire").onpointerdown = (e) => {
    $("fire").setPointerCapture(e.pointerId);
    fireHeld = true;
    fire();
  };
  $("fire").onpointerup = $("fire").onpointercancel = () => (fireHeld = false);
  const joystick = $("joystick");
  function j(e: PointerEvent) {
    const r = joystick.getBoundingClientRect();
    joyX = clamp((e.clientX - r.left - r.width / 2) / (r.width * 0.37), -1, 1);
    joyY = clamp((e.clientY - r.top - r.height / 2) / (r.height * 0.37), -1, 1);
    $("stick").style.transform =
      "translate(" + joyX * 29 + "px," + joyY * 29 + "px)";
  }
  joystick.onpointerdown = (e) => {
    joystick.setPointerCapture(e.pointerId);
    j(e);
  };
  joystick.onpointermove = (e) => {
    if (joystick.hasPointerCapture(e.pointerId)) j(e);
  };
  joystick.onpointerup = joystick.onpointercancel = () => {
    joyX = joyY = 0;
    $("stick").style.transform = "none";
  };
  const l = $("lookzone");
  let lx = 0,
    ly = 0;
  l.onpointerdown = (e) => {
    l.setPointerCapture(e.pointerId);
    lx = e.clientX;
    ly = e.clientY;
  };
  l.onpointermove = (e) => {
    if (l.hasPointerCapture(e.pointerId)) {
      look(e.clientX - lx, e.clientY - ly, 0.006);
      lx = e.clientX;
      ly = e.clientY;
    }
  };
  window.addEventListener("resize", () => engine.resize());
  $<HTMLSelectElement>("quality").onchange = quality;
}
async function init() {
  try {
    if (!mobile && (await WebGPUEngine.IsSupportedAsync)) {
      const gpu = new WebGPUEngine(canvas, { antialias: true });
      await gpu.initAsync();
      engine = gpu;
    } else
      engine = new Engine(canvas, true, {
        preserveDrawingBuffer: false,
        stencil: true,
      });
  } catch {
    engine = new Engine(canvas, true, {
      preserveDrawingBuffer: false,
      stencil: true,
    });
  }
  scene = new Scene(engine);
  scene.clearColor = new Color4(0.64, 0.73, 0.75, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor = new Color3(0.55, 0.635, 0.68);
  scene.fogDensity = mountain ? 0.0058 : mill ? 0.011 : 0.009;
  scene.ambientColor = new Color3(0.35, 0.38, 0.32);
  cam = new UniversalCamera("FPS", V(0, walk(0, -7) + 1.68, -7), scene);
  cam.minZ = 0.08;
  cam.maxZ = 360;
  cam.fov = 1.04;
  cam.rotation.set(mountain ? -0.36 : 0, 0, 0);
  scene.activeCamera = cam;
  const hemi = new HemisphericLight("Ciel", V(0, 1, 0), scene);
  hemi.intensity = mountain ? 0.7 : 0.69;
  hemi.diffuse.set(0.86, 0.91, 1);
  hemi.groundColor = new Color3(0.48, 0.48, 0.42);
  sun = new DirectionalLight("Soleil", V(-0.96, -0.8, 0.36), scene);
  sun.position = V(54, 45, -20);
  sun.intensity = mountain ? 1.65 : mill ? 1.4 : 1.53;
  sun.diffuse = new Color3(1, 0.875, 0.72);
  shadow = new ShadowGenerator(software ? 512 : mobile ? 1024 : 4096, sun);
  shadow.usePercentageCloserFiltering = true;
  shadow.bias = 0.00028;
  shadow.normalBias = 0.022;
  shadow.darkness = 0.08;
  sun.shadowMinZ = 2;
  sun.shadowMaxZ = 140;
  sun.autoCalcShadowZBounds = true;
  if (!mobile && !software && SSAO2RenderingPipeline.IsSupported) {
    const occlusion = new SSAO2RenderingPipeline(
      "Relief",
      scene,
      { ssaoRatio: 0.5, blurRatio: 1 },
      [cam],
    );
    occlusion.samples = 16;
    occlusion.radius = 0.56;
    occlusion.totalStrength = 1.04;
    occlusion.base = 0.12;
    occlusion.maxZ = 49;
    ao = occlusion;
  }
  pipeline = new DefaultRenderingPipeline("Film", true, scene, [cam]);
  pipeline.fxaaEnabled = true;
  pipeline.imageProcessingEnabled = true;
  pipeline.imageProcessing.toneMappingEnabled = true;
  pipeline.imageProcessing.toneMappingType =
    ImageProcessingConfiguration.TONEMAPPING_ACES;
  pipeline.imageProcessing.contrast = 1.03;
  pipeline.imageProcessing.exposure = 1.23;
  pipeline.bloomEnabled = false;
  pipeline.bloomThreshold = 0.85;
  pipeline.bloomWeight = 0.073;
  if (!mobile) $<HTMLSelectElement>("quality").value = "high";
  if (software) $<HTMLSelectElement>("quality").value = "low";
  shade = contact(scene);
  groundMesh();
  if (meadow) farm();
  else landmarks();
  architecture();
  try {
    const hk = await Havok({ locateFile: () => havokWasm });
    scene.enablePhysics(V(0, -9.81, 0), new HavokPlugin(true, hk));
    physics = true;
    const g = MeshBuilder.CreateBox(
      "Sol physique",
      { width: 500, depth: 500, height: 0.2 },
      scene,
    );
    g.position.y = meadow ? -0.1 : -120;
    g.isVisible = false;
    new PhysicsAggregate(g, PhysicsShapeType.BOX, { mass: 0 }, scene);
  } catch (e) {
    console.warn("Havok indisponible : balistique de secours", e);
  }
  $("loadstatus").textContent = "Chargement de la forêt et des textures…";
  await clothTextures();
  cast = await SceneLoader.LoadAssetContainerAsync(assets, "runner.glb", scene);
  await Promise.all([details(), forest(), vegetation()]);
  environment();
  guide();
  heldObject(0);
  gesture(0, 0);
  controls();
  quality();
  engine.runRenderLoop(() => {
    const frameSeconds = Math.min(engine.getDeltaTime() / 1000, 1);
    update(Math.min(frameSeconds, 0.1), frameSeconds);
    scene.physicsEnabled = active;
    scene.animationsEnabled = active;
    scene.render();
  });
  $("renderer").textContent =
    (engine instanceof WebGPUEngine
      ? "WebGPU"
      : "WebGL " + (engine as Engine).webGLVersion) +
    " · " +
    (physics ? "Havok" : "balistique");
  $("loadstatus").textContent = "Prêt · Mode survie solo";
  $<HTMLButtonElement>("start").disabled = false;
  $("start").textContent = "JOUER EN SOLO";
  initRoom(
    begin,
    () => {
      active = false;
      document.exitPointerLock?.();
    },
    receive,
  );
  (window as any).__game = {
    get net() {
      return {
        online,
        guest,
        duel,
        timed,
        score,
        remaining,
        otherHP,
        remote,
        respawn,
        gameover,
      };
    },
    scene,
    engine,
    level,
    walk,
    physics,
    get active() {
      return active;
    },
    get wave() {
      return wave;
    },
    get enemies() {
      return enemies.length;
    },
    get weapon() {
      return weapon;
    },
    get hp() {
      return hp;
    },
    get projectiles() {
      return projectiles.length;
    },
    get position() {
      return cam.position.clone();
    },
    fire,
    poison,
    damagePlayer,
    gather,
    damageEnemy,
    reset,
    selectWeapon,
    get enemyList() {
      return enemies;
    },
    supplies,
    get ammo() {
      return ammo;
    },
    wallHit,
    advance,
    createProjectile,
    get shots() {
      return projectiles;
    },
    zone,
    zones,
  };
}
document.querySelector(".brand small")!.textContent = level.name;
document.querySelector("#objective b")!.textContent = level.goal;
document.querySelector(".eyebrow")!.textContent =
  "VOSGES  ·  48° N  ·  " + level.name;
for (const map of maps) {
  const a = document.createElement("a");
  const url = new URL(location.href);
  url.hash = "";
  url.searchParams.set("carte", map.id);
  a.href = url.href;
  a.textContent = map.short;
  a.dataset.id = map.id;
  if (map === level) {
    a.setAttribute("aria-current", "page");
    a.onclick = (e) => e.preventDefault();
  }
  $("maps").append(a);
}
$("mapdesc").textContent = level.detail;
init().catch((e) => {
  console.error(e);
  $("loadstatus").textContent =
    "Impossible de lancer le moteur 3D : " + String(e);
  $("start").textContent = "ERREUR DE CHARGEMENT";
});
