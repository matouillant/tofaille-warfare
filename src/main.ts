import { Abattage, Refuge, defis, programme, type Defi } from "./defis";
import { costumer } from "./costumes";
import { paysage, sculpture } from "./paysage";
import { Cuisine, cartes, recettes, talents } from "./recettes";
import { paroles } from "./paroles";
import { sousBois } from "./sousbois";
import { banc, Parcours } from "./benchmark";
import {
  Vivant,
  chargerVivants,
  doigts,
  tenir,
  vivre,
  type Espece,
} from "./vivants";
import {
  MEMES,
  MIGNON,
  composer,
  effet,
  fiches,
  niveaux,
  oublier,
  patron,
  patrons,
  population,
  type Boite,
  type Niveau,
  type Partie,
  type Patron,
} from "./bestiaire";
import { Champ, RAYON, cartographier, direct, praticable } from "./navigation";
import { Coiffes } from "./coiffes";
import { Effets, type Matiere } from "./effets";
import { Parois } from "./parois";
import { Peuplement } from "./peuplement";
import { Candidats } from "./candidats";
import { eclaircir, pret, silhouette, version } from "./alleger";
import { etendre } from "./sol";
import { pollen, rais, nappes } from "./ambiance";
import {
  crier,
  couperVoix,
  ecouter,
  nappe,
  prechauffer,
  preparerCri,
  reveiller,
  silence,
  son,
} from "./sons";
import { inscrire, nombre, record } from "./records";
import {
  afficherRecords,
  avancement,
  imposerNiveau,
  mondePret,
  niveau,
  start,
  surNiveau,
  surPleinEcranQuitte,
} from "./accueil";
import { actif } from "./cave";
import { allegeDemande, demanderAllege, modeste } from "./appareil";
import { Regulateur, SOMMET, SOMMET_MOBILE, ULTRA, cranDe, echelle, etalonner, images, vegetationDe, verts, type Detail, type Vert } from "./detail";
import {
  aideVisee,
  compterImage,
  ecran,
  ecrire,
  oublierImages,
  resterAllume,
  sensibilite,
  surDepart,
  tactile,
  tirAuto,
  vibrer,
} from "./ecran";
import { Alertes, type Menace } from "./alertes";
import { Commentateur, ENCHAINEMENT, PALIER, type Annonce, type Fait } from "./commentaires";
import { dessiner, peindre, type Point } from "./minicarte";
import { choisir, derive, forte, frein, legere, plier, type Cible, type Ecart } from "./visee";
import { compter, essouffle, souffler, suivreProgression, abandonne, toutArreter } from "./souffle";
import { GroundCover, meadowGrass, contact } from "./biome";
import { planter } from "./foret";
import { matiere, batir, semer } from "./batiments";
import { torrent, type Remous } from "./eau";
import { Ombres } from "./ombres";
import {
  online,
  guest,
  versus,
  moi,
  format,
  manche,
  membres,
  camps,
  send,
  sendTo,
  suspend,
  brancher,
} from "./room";
import { CREDIT, Horloge, Piste, recul } from "./reseau";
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
  portes,
  ponts,
  bouts,
  bridge,
  batie,
  grande,
  dedans,
  ramener,
  lisiere,
  cloture,
  provisions,
} from "./maps";
import { entry, body, floorHit, type Bounds as Volume } from "./contacts";
import {
  HDRCubeTexture,
  Vector4,
  PhotoDome,
  DynamicTexture,
  ImageProcessingConfiguration,
  SSAO2RenderingPipeline,
  PointLight,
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
  TransformNode,
  VertexData,
  Matrix,
  SceneLoader,
  PhysicsAggregate,
  PhysicsShapeType,
  HavokPlugin,
  AbstractMesh,
  Quaternion,
  Tools,
  ColorCurves,
  InstancedMesh,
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
// ?rendu=complet: every effect, even without a graphics card (captures).
const carteGraphique: string = (() => {
  const gl = document.createElement("canvas").getContext("webgl2", { powerPreference: "high-performance" }),
    nom =
      gl?.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
      ) || "";
  // Its only use: a phone does not keep many of them.
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return nom;
})();
const software = !/rendu=complet/.test(location.search) && /SwiftShader|llvmpipe/i.test(carteGraphique);
// ?rendu=relief: the light world, but with every step of the graphics (tests).
/** Phones, and computers without a real graphics card: a smaller cast, a barer undergrowth. */
const sobre = mobile || (!software && (modeste(carteGraphique) || allegeDemande()));
/** The same, and pictures drawn without a graphics card: simplified models. */
const leger = software || sobre;
const simple = software && !/rendu=relief/.test(location.search);
const assets = import.meta.env.BASE_URL + "assets/";
let engine: Engine | WebGPUEngine,
  scene: Scene,
  cam: UniversalCamera,
  sun: DirectionalLight,
  shadow: Ombres,
  peuplement: Peuplement,
  candidats: Candidats,
  pipeline: DefaultRenderingPipeline;
type Bounds = Volume & { m?: Matiere };
let effets: Effets;
let coiffes: Coiffes;
let points = 0;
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
    damage: 27,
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
type Obstacle = { x: number; z: number; rx: number; rz: number; /** part of the fence */ bord?: boolean };
const obstacles: Obstacle[] = [];
type Enemy = {
  protection?: Mesh;
  cycle?: number;
  repos?: number;
  net?: number;
  root: TransformNode;
  corps: Vivant;
  parts: AbstractMesh[];
  hp: number;
  attack: number;
  slow: number;
  boss?: Patron;
  mini: boolean; // of a boss's guard
  pvMax: number;
  cap: number; // heading of a rush or of the bike
  passe: number; // seconds left before turning back
  elance: number; // rider: seconds since he let go of the brakes, 0 before that
  cri: number;
  odeur?: "lard" | "munster";
  pousse: Vector3;
  vol?: Vector3; // landing spot while airborne
  alt: number;
  bond?: { t: number; de: Vector3; a: Vector3; mur?: boolean };
  choc: number;
  soin?: number;
  contamine?: number;
  renfort: number; // calls to the guard so far
  pas: number;
  // Progress towards the target: last checked place, time without any, detour left.
  jalon: Vector3;
  /** Where it has been: what a guest shows, and what the host judges his shots on. */
  piste?: Piste;
  /** Guest: when a hit of ours was last shown, that the host has not confirmed yet. */
  promis?: number;
  sur: number;
  bloque: number;
  // Shortest way left so far, and time since it last got shorter.
  record: number;
  traine: number;
  // Number of blows started, and the last one: 1 = strike, 2 = throw, 3 = leap.
  coups: number;
  geste: number;
  arme: boolean;
  kind: number;
  exposure: number;
  charge: number;
};
const enemies: Enemy[] = [];
type Projectile = {
  tireur: number; // seat of the thrower
  tagged?: boolean;
  mesh: Mesh;
  agg?: PhysicsAggregate;
  vel: Vector3;
  w: number;
  t: number;
  last: Vector3;
  returning?: boolean;
  bis?: boolean;
  ricochet?: boolean;
  /** Already counted as a hit. */
  compte?: boolean;
  hit: Set<Enemy | Supply>;
  from: Vector3;
  hostile: boolean;
  /** Number of the throw, for its thrower. */
  n: number;
  /** Host: how far back the thrower was seeing the others, in seconds. */
  recul: number;
  /** Guest: shown at once, without waiting for the host, who alone decides on damage. */
  fictif: boolean;
};
const projectiles: Projectile[] = [];
type Zone = {
  tireur: number;
  n: number;
  /** Guest: shown before the host has said so; until when without his word. */
  attendue?: number;
  root: TransformNode;
  mesh: Mesh;
  time: number;
  radius: number;
  kind: number;
  pos: Vector3;
  piege?: boolean;
  scent?: ReturnType<typeof scentField>;
};
const zones: Zone[] = [];
const mats: Record<string, StandardMaterial | PBRMaterial> = {};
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
/** Collisions of the sawmill and of the ridge; their models come later, see decor(). */
const rondins = level.piles ?? [],
  planchiers = level.planches ?? [],
  rocs = level.rocs ?? [];
const cairns: [number, number][] = [
  [14, 12],
  [-18, -14],
  [4, 27],
  [-7, 21],
  [9, -1],
  [-5, -21],
];
/** Wood stacks and boulders to take cover behind. */
function abris() {
  if (meadow) {
    plein(-10.45,0,9.12,-7.26,1.43,10.88,"terre");
    plein(-9.57,1.43,9.22,-8.22,2.77,10.9,"terre",false);
    plein(7.14,0,11.14,8.86,1.44,12.86,"terre");
  }
  for (const [x, z] of rondins) {
    const h = terrain(x, z);
    plein(x - 2.24, h, z - 1.02, x + 2.24, h + 0.75, z + 1.02);
    plein(x - 2.24, h + 0.75, z - 0.65, x + 2.24, h + 1.5, z + 0.65, "bois", false);
  }
  for (const [x, z, a] of planchiers) {
    const [u, v] = a > 1 ? [0.7, 2] : [2.05, 1.05],
      h = terrain(x, z);
    plein(x - u, h, z - v, x + u, h + 0.75, z + v);
  }
  for (const [x, z, k] of rocs) {
    const h = terrain(x, z);
    plein(x - k * 0.72, h - 0.5, z - k * 0.72, x + k * 0.72, h + k * 0.62, z + k * 0.72, "pierre");
  }
}
/** Boulders on the ridge, a rail fence elsewhere: the edge of a map for one. */
const murger = mountain
  ? cloture.flatMap(([ax, az, bx, bz], i) =>
      [0.25, 0.75].map((u, j): [number, number, number, number] => {
        const n = i * 2 + j;
        return [ax + (bx - ax) * u, az + (bz - az) * u, 0.62 + 0.3 * Math.abs(Math.sin(n * 2.3)), n * 1.7];
      }),
    )
  : [];
function clore() {
  for (const [x, z, k] of murger) {
    const h = terrain(x, z);
    solids.push({ min: V(x - k * 0.7, h - 0.5, z - k * 0.7), max: V(x + k * 0.7, h + k * 0.5, z + k * 0.7), m: "pierre" });
  }
  for (const [ax, az, bx, bz] of cloture)
    for (let u = 0; u <= 1; u += 0.2)
      obstacles.push({ x: ax + (bx - ax) * u, z: az + (bz - az) * u, rx: 0.24, rz: 0.24, bord: true });
}
/** Posts and two rails, all in one mesh. */
function barriere(leger: boolean) {
  const pieces: Mesh[] = [];
  const poutre = (l: number, h: number, e: number, x: number, y: number, z: number, cap: number, pente: number) => {
    // Texture laid at the scale of the wood, whatever the length of the piece.
    const m = MeshBuilder.CreateBox(
      "Barrière",
      { width: l, height: h, depth: e, faceUV: Array.from({ length: 6 }, () => new Vector4(0, 0, Math.max(l, h) / 2.4, 0.16)) },
      scene,
    );
    m.rotation.set(0, cap, pente);
    m.position.set(x, y, z);
    pieces.push(m);
  };
  const vus = new Set<string>();
  cloture.forEach(([ax, az, bx, bz], i) => {
    for (const [x, z] of [
      [ax, az],
      [bx, bz],
    ]) {
      const cle = x.toFixed(2) + z.toFixed(2);
      if (vus.has(cle)) continue;
      vus.add(cle);
      poutre(0.15, 1.6, 0.15, x, terrain(x, z) + 0.44, z, i * 1.3, 0.05 * Math.sin(i * 2.1));
    }
    const ya = terrain(ax, az),
      yb = terrain(bx, bz),
      l = Math.hypot(bx - ax, bz - az);
    for (const h of [0.48, 0.98])
      poutre(
        Math.hypot(l, yb - ya) + 0.3, 0.13, 0.06,
        (ax + bx) / 2, (ya + yb) / 2 + h + 0.03 * Math.sin(i * 3.7 + h), (az + bz) / 2,
        -Math.atan2(bz - az, bx - ax), Math.atan2(yb - ya, l) + 0.012 * Math.sin(i * 5 + h),
      );
  });
  const m = Mesh.MergeMeshes(pieces, true, true);
  if (!m) return;
  m.name = "Barrière";
  m.material = matiere("bois_gris", scene, leger);
  // The scans of the buildings expect half-scale vertex colours.
  m.setVerticesData("color", new Float32Array(m.getTotalVertices() * 4).fill(0.5));
  m.hasVertexAlpha = false;
  m.receiveShadows = true;
  m.isPickable = false;
  m.freezeWorldMatrix();
  shadow.addShadowCaster(m);
}
const balises = Array.from({ length: 22 }, (_, k) => {
  const z = (k - 9) * 6 + 2;
  return [trail(z) + (k % 2 ? 2.45 : -2.45), z] as [number, number];
});
const panneaux: [number, number, number][] = [
  [trail(21) + 2.7, 21, 0.2],
  [trail(-2) - 2.9, -2, -0.35],
];
function landmarks() {
  if (mountain) {
    const y = terrain(0, 27);
    plein(-0.65, y - 0.2, 26.35, 0.65, y + 0.6, 27.65, "pierre");
    plein(-0.14, y, 26.86, 0.14, y + 4.4, 27.14, "bois", false);
    plein(-1.15, y + 3.3, 26.86, 1.15, y + 3.6, 27.14, "bois", false);
    for (const [x, z] of cairns) {
      const h = terrain(x, z);
      plein(x - 0.6, h - 0.1, z - 0.6, x + 0.6, h + 0.75, z + 0.6, "pierre");
      plein(x - 0.32, h + 0.7, z - 0.32, x + 0.32, h + 1.3, z + 0.32, "pierre", false);
    }
    for (const [x, z] of balises) {
      const h = terrain(x, z);
      plein(x - 0.07, h - 0.2, z - 0.07, x + 0.07, h + 1.45, z + 0.07);
    }
    for (const [x, z] of panneaux) {
      const h = terrain(x, z);
      plein(x - 0.08, h - 0.2, z - 0.08, x + 0.08, h + 2.7, z + 0.08);
    }
    return;
  }
  for (const x of ponts) {
    plein(x - 1.8, -0.1, -1.33, x + 1.8, 0.12, 9.33, "bois", false);
    for (const s of [-1, 1]) plein(x + s * 1.78 - 0.09, -0.3, -1.1, x + s * 1.78 + 0.09, 1.25, 9.1);
  }
  for (const x of [5, 13])
    for (const z of [9.5, 13.5, 17.5]) plein(x - 0.21, 0, z - 0.21, x + 0.21, 4.4, z + 0.21);
  plein(4.9, 0, 17.32, 13.1, 4.4, 17.72);
  plein(13, 0, 10.1, 13.28, 2.7, 17.5);
  plein(4.72, 0, 12.4, 5, 2.7, 17.5);
  plein(10.3, 0, 10.45, 11.65, 1.25, 15.3); // carriage and its log
  plein(9.95, 1.25, 13.2, 11.95, 3.9, 13.6, "bois", false);
  plein(6.25, 0, 10.75, 7.75, 2.4, 11.4);
  for (let i = -20; i <= 20; i++) {
    const h = 5.98 - Math.abs(i * 0.24) * 0.388;
    solids.push({ min: V(9 + i * 0.24 - 0.12, h - 0.16, 8.15), max: V(9 + i * 0.24 + 0.12, h + 0.1, 18.85), m: "bois" });
  }
  obstacle(7, 7.3, 2.13, 0.69);
  solids.push({ min: V(4.98, -0.38, 6.65), max: V(9.02, 3.69, 7.96) });
}
/** Boulders: [x, z, size]. Drawn from the same seed as before, so that known spots stay. */
const blocs: [number, number, number, number][] = [];
function eparpiller() {
  const rand = seeded(6104);
  const count = mountain ? 320 : mill ? 190 : 110;
  for (let i = 0; i < count; i++) {
    let x = rand(-31, 31),
      z = rand(-26, 30),
      size = rand(0.046, 0.22);
    if (mill) {
      x = rand(-46, 46);
      z = 4 + (i % 2 ? 1 : -1) * (i % 5 === 0 ? rand(0.4, 2.6) : rand(2.6, 4.5));
      if (ponts.some((q) => Math.abs(x - q) < 2.3) || (x > 4 && x < 10.5 && z > 5.6)) continue;
      size = i % 5 === 0 ? rand(0.75, 1.3) : rand(0.12, 0.6);
    } else if (mountain) {
      z = rand(-30, 43);
      x = trail(z) + (i % 2 ? 1 : -1) * rand(1.89, 17);
      size = rand(0.088, 0.46);
      if (i < 110) {
        if (!grande) continue;
        x = rand(-69, -33);
        z = rand(8, 78);
        size = rand(2, 8);
      }
    } else if (Math.abs(x) < 6.6 && z > 4) continue;
    blocs.push([x, z, size, rand(0, 6.28)]);
  }
}
/** Loads the models of the place and puts them where the collisions already are. */
async function decor() {
  const ombre = (m: AbstractMesh) => shadow.addShadowCaster(m),
    lots: Promise<unknown>[] = [];
  const [px, pz] = portes[0];
  lots.push(
    semer(scene, "remise", [{ x: px, y: terrain(px, pz), z: pz, ry: px < 0 ? 0 : Math.PI }], leger, ombre),
  );
  const pose = ([x, z, s, a]: [number, number, number, number]) => ({
    x,
    y: terrain(x, z) - s * (s > 1.5 ? 0.12 : 0.2),
    z,
    ry: a,
    k: s,
  });
  const petits = blocs.filter((b) => b[2] < 1.5),
    grands = blocs.filter((b) => b[2] >= 1.5),
    pierres = [...petits, ...murger, ...rocs.map(([x, z, k]): [number, number, number, number] => [x, z, k, x * 2])];
  for (let i = 0; i < 3; i++)
    lots.push(semer(scene, "rocher" + (i + 1), pierres.filter((_, j) => j % 3 === i).map(pose), leger, undefined, peuplement));
  if (cloture.length && !mountain) barriere(leger);
  const tas = (n: number) => rondins.filter((_, i) => i % 2 === n).map(([x, z]) => ({ x, y: terrain(x, z), z, ry: n * Math.PI }));
  if (rondins.length)
    lots.push(semer(scene, "pile1", tas(0), leger, ombre), semer(scene, "pile2", tas(1), leger, ombre));
  if (planchiers.length)
    lots.push(semer(scene, "planchier", planchiers.map(([x, z, ry]) => ({ x, y: terrain(x, z), z, ry })), leger, ombre));
  if (grands.length)
    for (let i = 0; i < 2; i++)
      lots.push(semer(scene, "falaise" + (i + 1), grands.filter((_, j) => j % 2 === i).map(pose), leger, undefined, peuplement));
  lots.push(
    batir(scene, "caisse", leger).then(({ pieces }) => {
      const volume = silhouette("Caisse", pieces, 0.1, scene);
      volume.name = "Silhouette";
      caisse = [...pieces, volume];
      for (const m of caisse) m.isVisible = false;
    }),
    batir(scene, "tarte", leger).then(({ pieces }) => {
      tarte = pieces;
      for (const m of caisse) m.isVisible = false;
    }),
  );
  if (meadow)
    lots.push(
      batir(scene, "ferme", leger, ombre).then(({ pieces }) => {
        // Firelight stays inside: a point light ignores walls.
        const feu = new PointLight("Âtre", V(0, 0.9, 13.6), scene);
        feu.diffuse = new Color3(1, 0.5, 0.19);
        feu.range = 9;
        feu.includedOnlyMeshes = pieces.filter((m) => /(table|parquet|uni|bardage)$/.test(m.name));
        scene.onBeforeRenderObservable.add(() => {
          feu.intensity = 9 + 1.6 * Math.sin(elapsed * 11) + Math.sin(elapsed * 27 + 1);
        });
      }),
    );
  if (mountain) {
    const sol = ([x, z, ry = 0]: number[]) => ({ x, y: terrain(x, z), z, ry });
    lots.push(
      semer(scene, "croix", [sol([0, 27])], leger, ombre),
      semer(scene, "panneau", panneaux.map(sol), leger, ombre),
      semer(scene, "balise", balises.map(([x, z], i) => sol([x, z, 0.12 * Math.sin(i * 2.3)])), leger, ombre, peuplement),
      semer(scene, "cairn1", cairns.filter((_, i) => i % 2 === 0).map(([x, z]) => sol([x, z, x])), leger, ombre),
      semer(scene, "cairn2", cairns.filter((_, i) => i % 2).map(([x, z]) => sol([x, z, z])), leger, ombre),
    );
  }
  if (mill) {
    const remous: Remous[] = petits
      .filter(([, z]) => Math.abs(z - 4) < 4.1)
      .map(([x, z, s]) => ({ x, z, r: s * 0.95, force: s > 0.7 ? 1.5 : 0.3 + s * 0.6 }));
    for (const x of ponts)
      for (const z of [-0.6, 8.6]) remous.push({ x, z, r: 1.1, force: 0.35 });
    for (let i = 0; i < 6; i++) remous.push({ x: 7.2 + i * 0.75, z: 7.1 - i * 0.14, r: 1.05, force: 1.1 - i * 0.12 });
    riviere = torrent(scene, remous, leger);
    lots.push(
      batir(scene, "scierie", leger, ombre),
      semer(scene, "pont", ponts.map((x) => ({ x, y: 0, z: 4 })), leger, ombre),
      batir(scene, "roue", leger, ombre).then(({ racine }) => {
        racine.position.set(7, 1.66, 7.3);
        scene.onBeforeRenderObservable.add(() => {
          racine.rotation.z += Math.min(0.1, engine.getDeltaTime() * 0.001) * 0.42;
        });
      }),
    );
  }
  await Promise.all(lots);
  paysage(scene, seeded(847), leger);
  if (meadow) {
    let prochaine = 0;
    scene.onBeforeRenderObservable.add(() => {
      const t = performance.now();
      if (t > prochaine && (detail?.vert ?? 0) >= 2) {
        prochaine = t + (leger ? 210 : 120);
        effets.cheminee();
      }
    });
  }
}
let riviere: ReturnType<typeof torrent> | undefined;
/** Parts of the provision crate, copied under each supply. */
let caisse: Mesh[] = [],
  tarte: Mesh[] = [];
async function groundMesh() {
  const m = textured(
    "ground",
    meadow ? "grass_path_2" : mill ? "brown_mud_rocks_01" : "rocky_trail",
  );
  if (leger) {
    m.bumpTexture!.level = mountain ? .88 : .74;
    m.roughness = mill ? .76 : .94;
    m.albedoTexture!.anisotropicFilteringLevel = 4;
  }
  if(!leger && m instanceof PBRMaterial) {
    m.bumpTexture!.level=mountain ? 1.08 : .88;
    m.roughness=mill?.72:.94;
    m.albedoTexture!.anisotropicFilteringLevel=8;
  }
  new GroundCover(m as PBRMaterial, leger);
  m.backFaceCulling = false;
  await etendre(
    scene,
    terrain,
    (x, z) => {
      if (mountain && Math.hypot(x, z) > 58) {
        const l = clamp(0.65 + terrain(x, z) * 0.013 + Math.sin(z * 1.6 + x) * 0.06, 0.5, 1.52);
        return [l * 0.73, l * 0.87, l];
      }
      const path = clamp((Math.abs(x - trail(z)) - (mountain ? 1.95 : 1.3)) * 0.65, 0, 1),
        shade = 0.69 + 0.13 * Math.cos(x * 1.1 + z * 0.3) + 0.15 * Math.sin(z * 0.9 + x * 0.48);
      return [1 - path * (1 - shade * 0.78), 1 - path * (1 - shade * 1.18), 1 - path * (1 - shade * 0.55)];
    },
    m,
    leger
      ? (d) => (d < 10 ? 1 : d < 60 ? 2 : 8)
      : (d) => (d < 60 ? 1 : 2),
  );
}
const obstacle = (x: number, z: number, rx: number, rz = rx) =>
  obstacles.push({ x, z, rx, rz });
// Obstacles sorted by 4 m squares once everything is in place.
const CARRE = 4,
  MARGE = 1.5;
let rangement: Map<number, Obstacle[]> | undefined;
const carre = (x: number, z: number) =>
  (Math.floor(x / CARRE) + 512) * 1024 + Math.floor(z / CARRE) + 512;
function ranger() {
  rangement = new Map();
  for (const o of obstacles)
    for (let x = Math.floor((o.x - o.rx - MARGE) / CARRE); x * CARRE <= o.x + o.rx + MARGE; x++)
      for (let z = Math.floor((o.z - o.rz - MARGE) / CARRE); z * CARRE <= o.z + o.rz + MARGE; z++) {
        const c = carre(x * CARRE, z * CARRE);
        rangement.set(c, [...(rangement.get(c) ?? []), o]);
      }
}
function blocked(x: number, z: number, r = 0.38) {
  const proches =
    rangement && r <= MARGE ? rangement.get(carre(x, z)) : obstacles;
  return !!proches?.some(
    (o) => Math.abs(x - o.x) < o.rx + r && Math.abs(z - o.z) < o.rz + r,
  );
}
/** Height to keep above whatever stands there, for a bird coming from `y`. */
function survol(x: number, z: number, y: number) {
  let h = -Infinity;
  for (const { min, max } of solids)
    // Trees have room between their branches.
    if (max.y - min.y < 7 && x > min.x - 0.5 && x < max.x + 0.5 && z > min.z - 0.5 && z < max.z + 0.5 && max.y < y + 1.5)
      h = Math.max(h, max.y + 0.25);
  return h;
}
/** How deep a body of radius r has sunk into something; 0 when it stands free. */
function enfonce(x: number, z: number, r: number) {
  let pire = 0;
  for (const o of (rangement && r <= MARGE ? rangement.get(carre(x, z)) : obstacles) ?? [])
    pire = Math.max(pire, Math.min(o.rx + r - Math.abs(x - o.x), o.rz + r - Math.abs(z - o.z)));
  return pire;
}
/** What stops a throw stops a walker too: cairns, posts and boulders were only half there. */
function combler() {
  for (const { min, max } of solids) {
    const x = (min.x + max.x) / 2,
      z = (min.z + max.z) / 2,
      l = (max.x - min.x) / 2,
      p = (max.z - min.z) / 2,
      // The deck of a bridge is ground to walk on.
      y = walk(x, z);
    // Neither roofs nor what one steps over.
    if (min.y > y + 1.2 || max.y < y + 0.55 || Math.max(l, p) > 4) continue;
    let libres = 0;
    for (let i = 0; i < 9; i++)
      if (!blocked(x + (((i % 3) - 1) * l) / 1.5, z + ((Math.floor(i / 3) - 1) * p) / 1.5, 0.2)) libres++;
    if (libres > 5) obstacle(x, z, l * 0.92, p * 0.92);
  }
}
/** Solid volumes of a building, for walking and for what is thrown at it. */
function plein(
  x0: number, y0: number, z0: number,
  x1: number, y1: number, z1: number,
  m: Matiere = "bois",
  marche = y0 < 1.5,
) {
  solids.push({ min: V(x0, y0, z0), max: V(x1, y1, z1), m });
  if (marche) obstacle((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2);
}
function farm() {
  const h = 3.7;
  plein(-5.73, 0, 14.77, 5.73, h, 15.23, "pierre");
  for (const s of [-1, 1]) {
    plein(Math.min(s * 5.27, s * 5.73), 0, 6.77, Math.max(s * 5.27, s * 5.73), h, 15.23, "pierre");
    plein(Math.min(s * 1.3, s * 5.73), 0, 6.73, Math.max(s * 1.3, s * 5.73), h, 7.23, "pierre");
    for (let i = 0; i < 3; i++)
      plein(s * 3.4 - 1, 0, 9.43 + i * 1.5, s * 3.4 + 1, 0.8, 10.57 + i * 1.5);
    plein(Math.min(s * 8, s * 19.2), 0, 5.92, Math.max(s * 8, s * 19.2), 1, 6.08);
  }
  plein(-1.3, 2.42, 6.73, 1.3, h, 7.23, "pierre");
  plein(-1.2, 0, 14.05, 1.2, h, 14.8, "pierre");
  plein(-5.1, 0, 14.25, -3.3, 2.3, 14.8);
  plein(3.8, 0, 14.05, 5.1, 1.55, 14.8);
  plein(5.68, 0, 6.08, 6.22, 0.8, 6.62);
  plein(-7.19, 0, 12.1, -6.15, 1.45, 13.9);
  plein(2.5, 5, 11.5, 3.5, 7.3, 12.5, "pierre");
}
/** Barn, loggers' cabin or refuge: some rivals come out of its open door. */
function batiment() {
  const [x, z] = portes[0],
    vers = x < 0 ? 1 : -1,
    y = terrain(x, z),
    w = 4.2,
    d = 3.6;
  const mur = (x0: number, z0: number, x1: number, z1: number, y0 = -0.3, y1 = 3) =>
    plein(
      x + Math.min(x0 * vers, x1 * vers), y + y0, z + Math.min(z0, z1),
      x + Math.max(x0 * vers, x1 * vers), y + y1, z + Math.max(z0, z1),
      "bois", y0 < 1,
    );
  mur(-w - 0.15, -d - 0.15, w + 0.15, -d + 0.15);
  mur(-w - 0.15, d - 0.15, w + 0.15, d + 0.15);
  mur(-w - 0.15, -d, -w + 0.15, d);
  for (const s of [-1, 1]) mur(w - 0.15, s * 1.24, w + 0.15, s * d);
  mur(w - 0.15, -1.24, w + 0.15, 1.24, 2.4);
  mur(-3, -vers * (d + 0.24), 0.4, -vers * (d + 0.86), 0, 1.3);
  for (let i = -8; i <= 8; i++) {
    const v = i * 0.5,
      h = y + 3.02 + Math.max(-0.3, d - Math.abs(v)) * 0.573;
    solids.push({ min: V(x - w - 0.6, h - 0.2, z + v - 0.25), max: V(x + w + 0.6, h + 0.12, z + v + 0.25), m: "bois" });
  }
}
/** Turns that bring the photographed sun over the light of the scene. */
const CIEL = { dome: 2.73, reflets: -1.334 };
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
  // One sun in the sky, in the reflections and on the ground.
  sky.rotationY = CIEL.reflets;
  scene.environmentTexture = sky;
  for (const name of ["window"]) {
    const mat = mats[name] as StandardMaterial;
    if (mat) {
      const reflect = sky.clone()!;
      reflect.rotationY = CIEL.reflets;
      reflect.level = name === "window" ? 0.25 : 0.22;
      mat.reflectionTexture = reflect;
      mat.specularPower = 72;
    }
  }
  scene.environmentIntensity = mill?.59:.56;
  // Keep the 4K panorama separate from the lower-resolution HDR light probe.
  const dome = new PhotoDome(
    "Ciel des crêtes",
    assets + "ciel.jpg",
    { resolution: leger ? 20 : 48, size: 622, generateMipMaps: true, faceForward: false },
    scene,
  );
  dome.mesh.applyFog = false;
  dome.mesh.infiniteDistance = true;
  dome.mesh.isPickable = false;
  dome.rotation.y = CIEL.dome;

  const f = await SceneLoader.ImportMeshAsync("", assets, "fern.glb", scene);
  for (const src of f.meshes) {
    if (!(src instanceof Mesh) || !src.getTotalVertices()) continue;
    if (leger && /_[ad]$/.test(src.name)) {
      src.setEnabled(false);
      continue;
    }
    src.bakeCurrentTransformIntoVertices();
    src.parent = null;
    src.isVisible = false;
    src.receiveShadows = true;
    src.refreshBoundingInfo();
    src.setEnabled(false);
    const radius = src.getBoundingInfo().boundingSphere.radius || 1,
      planter = peuplement.espece({
        nom: "Fougère",
        souple: "plantes",
        maille: 9,
        etages: leger
          ? [
              { jusque: 9, pieces: [version(src, 0.45, 0.05)] },
              { jusque: 40, pieces: [eclaircir(version(src, 0.3, 0.1), 0.6)] },
            ]
          : [
              { jusque: 22, pieces: [version(src, 1)] },
              { jusque: 70, pieces: [version(src, 0.35, 0.06)] },
            ],
      });
    for (let i = 0; i < (software ? 48 : sobre ? 260 : 620); i++) {
      if (essouffle()) await souffler();
      const x = rng(-46, 46),
        z = rng(-46, 46);
      if (
        clear(x, z) ||
        Math.abs(x) < 3 ||
        (Math.abs(x) < 7 && z > 4 && z < 16)
      )
        continue;
      planter(x, terrain(x, z), z, rng(0.27, 0.75) / radius, rng(0, 6.28));
    }
  }
}
async function loadAsset(folder: string) {
  try {
    const url = assets + folder + "/";
    const result = await compter(
      SceneLoader.ImportMeshAsync("", url, folder + "_1k.gltf", scene),
    );
    return result.meshes;
  } catch (e) {
    console.warn("Asset non disponible", folder, e);
    return [];
  }
}
async function forest() {
  const rng = seeded(535);
  await planter(scene, peuplement, {
    tirage: seeded,
    libre: (x, z, m) => !clear(x, z) && !blocked(x, z, m),
    tronc: (x, z, r, y, h) => {
      const k = Math.max(0.12, r);
      obstacle(x, z, k);
      if (Math.hypot(x, z) < 90)
        solids.push({ min: V(x - k, y, z - k), max: V(x + k, y + h * 0.9, z + k), m: "bois" });
      if (h > 9 && Math.hypot(x, z) > 16 && Math.hypot(x, z) < 90) troncs.push([x, z]);
    },
    leger,
    logiciel: software,
  });
  await meadowGrass(scene, peuplement, seeded(757), leger, software);
  if(!software) sousBois(scene,peuplement,seeded(826),troncs,leger);
  if (!software) nappes(scene,cam,terrain,mill ? .29 : mountain ? .22 : .14);
  if (!leger) {
    rais(scene, seeded(91), sun.direction, troncs.filter(([x, z]) => Math.hypot(x, z) > 20 && Math.hypot(x, z) < 62), terrain);
    pollen(scene, cam);
  }
  // Scanned boulders, each brought back to its own origin: the set is a display row.
  const rocks = (await loadAsset("rock_moss_set_01")).filter(
    (m) => m instanceof Mesh && m.getTotalVertices() > 0,
  ) as Mesh[];
  for (const m of rocks) {
    await souffler();
    m.computeWorldMatrix(true);
    m.bakeCurrentTransformIntoVertices();
    m.parent = null;
    m.position.setAll(0);
    m.rotationQuaternion = null;
    m.rotation.setAll(0);
    m.scaling.setAll(1);
    m.computeWorldMatrix(true);
    // Read again: the box still speaks of the place in the row.
    m.refreshBoundingInfo();
    const { center, minimum } = m.getBoundingInfo().boundingBox;
    m.bakeTransformIntoVertices(Matrix.Translation(-center.x, -minimum.y, -center.z));
    m.refreshBoundingInfo();
    m.setEnabled(false);
    m.receiveShadows = true;
  }
  // A scan has an uneven underside: how deep to sink it until every side touches.
  const assises = rocks.map((m) => {
    const P = m.getVerticesData("position")!,
      { maximum: hi } = m.getBoundingInfo().boundingBox,
      bas = Array(8).fill(Infinity);
    for (let i = 0; i < P.length; i += 3)
      if (Math.hypot(P[i] / hi.x, P[i + 2] / hi.z) > 0.55) {
        const k = Math.floor((Math.atan2(P[i], P[i + 2]) / Math.PI + 1) * 3.999);
        bas[k] = Math.min(bas[k], P[i + 1]);
      }
    return Math.min(hi.y * 0.55, Math.max(...bas.filter(Number.isFinite)));
  });
  const poser = rocks.map((m) =>
    peuplement.espece({
      nom: "Rocher",
      dur: true,
      maille: 1, // each on its own: few, large and costly
      etages: leger
        ? [
            { jusque: 14, pieces: [version(m, 0.12, 0.05)] },
            { jusque: 95, pieces: [version(m, 0.03, 0.2, true)] },
          ]
        : [
            { jusque: 16, pieces: [version(m, 1)] },
            { jusque: 40, pieces: [version(m, 0.25, 0.03)] },
            { jusque: 200, pieces: [version(m, 0.06, 0.1)] },
          ],
      ombre: [silhouette("Rocher", [m], 0.04, scene)],
    }),
  );
  for (let i = 0; i < 64; i++) {
    const x = rng(-84, 84),
      z = rng(-84, 84);
    if (clear(x, z) || Math.hypot(x, z) < 17 || !rocks.length) continue;
    const s = rng(0.5, 1.8),
      cap = rng(0, 6.28),
      k = i % rocks.length,
      // On a slope, the lowest side decides.
      y = Math.min(...[0, 1, 2, 3, 4].map((q) => terrain(x + (q % 2 ? q - 2 : 0) * s * 0.8, z + (q && q % 2 === 0 ? q - 3 : 0) * s * 0.8))) - (0.06 + assises[k]) * s,
      { minimum: lo, maximum: hi } = rocks[k].getBoundingInfo().boundingBox;
    poser[k](x, y, z, s, cap);
    // Room it takes once turned.
    const c = Math.abs(Math.cos(cap)),
      q = Math.abs(Math.sin(cap)),
      ex = ((hi.x - lo.x) / 2) * s,
      ez = ((hi.z - lo.z) / 2) * s,
      // Its corners are round.
      [rx, rz] = [0.88 * (ex * c + ez * q), 0.88 * (ex * q + ez * c)];
    solids.push({ min: V(x - rx, y + lo.y * s, z - rz), max: V(x + rx, y + hi.y * s, z + rz), m: "pierre" });
    // Long ones too, from end to end.
    obstacle(x, z, rx, rz);
  }
  potatoSource = await loadAsset("sweet_potato");
  for (const m of potatoSource) {
    m.setEnabled(false);
    if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
    // The scan is in metres. Bake clumps of earth and sprout placement into the mesh once.
    const v = m.getVerticesData("position")!, colours:number[] = [];
    let haut = 0;
    for (let i=0;i<v.length;i+=3) {
      const x=v[i], y=v[i+1], z=v[i+2];
      if(y>v[haut+1]) haut=i;
      const terre=clamp(.65*Math.sin(256*x+95*z)*Math.cos(117*y-82*z)+.27*Math.sin(521*z+411*x)-.23,0,.62);
      colours.push(1-terre,1-.87*terre,1-.76*terre,1);
    }
    m.setVerticesData("color",colours);
    const {piece,finir}=sculpture(scene,"Germes");
    piece("#bba376",0,.0013,0,.004,.006,.003);
    piece("#dac790",.001,.004,0,.002,.006,.002,0,-.4);
    piece("#ab874a",-.001,.003,.001,.002,.005,.002,.5,.5);
    const pousse=finir();
    pousse.parent=m;
    pousse.position.copyFromFloats(v[haut],v[haut+1]-.001,v[haut+2]);
  }
}
let food: TransformNode,
  throwing = 0,
  duration = 0,
  pending = -1,
  voulue = -1;
// Size of what is carried, brought back to the scale of a real hand.
// The hand is shaped on these sizes: same list in scripts/vivants/bras.py.
const portions = [0.33, 0.42, 0.37, 0.4, 0.36, 0.42, 0.34, 0.8];
function grip(w: number) {
  tenir(held);
  doigts(0, w);
}
// ---- Aim assist (thumbs only) -----------------------------------------------------
let proie: Ecart | undefined;
const loupe = () => (zoomed ? 4 : 1);
const force = () => (aideVisee > 1 ? forte : legere);
let surCible = 0; // seconds spent on a rival, for the automatic fire
/** Speeds are read from the places: a guest only knows those. */
const allures = new WeakMap<Enemy, { x: number; z: number; vx: number; vz: number }>();
function assister(dt: number) {
  proie = undefined;
  if ((aideVisee || tirAuto) && hp && dt > 0) {
    const cibles = enemies.map((e): Cible => {
      const p = e.root.position,
        k = taille(e),
        a = allures.get(e) ?? { x: p.x, z: p.z, vx: 0, vz: 0 },
        q = Math.min(1, dt * 7);
      // A rival brought closer by a jump has not run there.
      const vx = (p.x - a.x) / dt,
        vz = (p.z - a.z) / dt;
      if (Math.hypot(vx, vz) < 14) {
        a.vx += (vx - a.vx) * q;
        a.vz += (vz - a.vz) * q;
      }
      a.x = p.x;
      a.z = p.z;
      allures.set(e, a);
      let haut = 0,
        large = 0;
      for (const [zone, x0, , , x1, y1] of fiches[e.kind].boites) {
        haut = Math.max(haut, y1 * k);
        if (zone === "corps") large = Math.max(large, ((x1 - x0) / 2) * k);
      }
      return { x: p.x, y: p.y, z: p.z, vx: a.vx, vz: a.vz, haut, large };
    });
    const o = cam.position,
      d = data[weapon];
    proie = choisir(
      o,
      yaw,
      pitch,
      cibles,
      d.speed,
      (c) => wallHit(o, V(c.x, c.y + c.haut * 0.6, c.z)) === Infinity,
      loupe(),
      force(),
    );
    // What is lobbed is aimed at the ground: only straight shots are helped along.
    if (proie && aideVisee && (fireHeld || tirAuto) && !d.radius) {
      const { cap, hauteur } = derive(proie, dt, force());
      yaw += cap;
      pitch = clamp(pitch + hauteur, -1.32, 1.32);
    }
  }
  $("reticle").classList.toggle("cible", !!proie && proie.angle < 0.02 / loupe());
  // Automatic fire: straight weapons only, what is lobbed is too precious to be wasted.
  const d = data[weapon],
    portee = d.speed > 100 ? 42 : weapon === 2 ? 20 : 27,
    pret =
      tirAuto &&
      !!proie &&
      !d.radius &&
      proie.loin < portee &&
      proie.angle < (aideVisee ? force().pli * 0.8 : 0.012) / loupe();
  surCible = pret ? surCible + dt : 0;
  if (surCible > 0.12 && pending < 0) fire();
}
/** The direction a shot really takes. */
function trajectoire(w: number) {
  const droit = cam.getForwardRay().direction;
  if (!proie || !aideVisee || data[w].radius || !proie.angle) return droit;
  const { cap, hauteur } = plier(proie, loupe(), force()),
    a = yaw + cap,
    b = pitch + hauteur;
  return V(Math.sin(a) * Math.cos(b), -Math.sin(b), Math.cos(a) * Math.cos(b));
}
// Mass, lateral sweep and wrist roll. Release stays on the projectile frame.
const prises = [
  [1,.95,.8],[1.22,.72,.44],[.79,1.52,1.27],[1.08,.87,.94],
  [.21,.27,.25],[.85,1.13,1.22],[.93,.89,.55],[1,1,1],
];
let inertieX=0,inertieY=0,capMain=0,hausseMain=0;
let reposMain = 0, inspection = 0;
function gesture(dt: number, bob: number) {
  const progress = duration ? 1 - throwing / duration : 1;
  const wind = Math.sin(Math.PI * Math.min(1, progress / 0.32)),
    swing = Math.sin(Math.PI * clamp((progress - 0.25) / 0.55, 0, 1)),
    recover = Math.sin(Math.PI * clamp((progress - 0.48) / 0.52, 0, 1));
  const [masse,side,roulis]=prises[weapon];
  const dx=yaw-capMain, lissage=1-Math.exp(-dt*13);
  inertieX+=(clamp(-Math.atan2(Math.sin(dx),Math.cos(dx))*.016/Math.max(.001,dt),-.034,.034)-inertieX)*lissage;
  inertieY+=(clamp((pitch-hausseMain)*.014/Math.max(.001,dt),-.027,.027)-inertieY)*lissage;
  capMain=yaw; hausseMain=pitch;
  const tranquille = active && !throwing && !zoomed && !fireHeld && !keys.size && !joyX && !joyY &&
    Math.abs(dx)<.0008 && Math.abs(inertieY)<.003 && !enemies.some(e=>Vector3.DistanceSquared(e.root.position,cam.position)<100);
  reposMain = tranquille ? reposMain + dt : 0;
  const phase = clamp((reposMain%12-3.8)/2.9,0,1);
  inspection += (Math.sin(phase*Math.PI)**2-inspection)*(1-Math.exp(-dt*12));
  const poids=masse*(wind*.039-swing*.041+recover*.029);
  const retour=clamp((progress-.7)/.3,0,1);
  const rebond=Math.sin(retour*Math.PI*2)*Math.sin(retour*Math.PI)*.013*masse;
  held.position.set(
    (mobile && ecran.l < ecran.h ? 0.09 : 0.225) +
      side * (wind * 0.084 - swing * 0.14)+inertieX+.42*bob,
    -0.166 + bob + wind * 0.05 + swing * 0.078 - recover * 0.14 - poids + inertieY + rebond,
    0.445 - wind * .088 * masse + swing * .215,
  );
  held.rotation.set(
    0.09 - wind * 0.54 * masse + swing * 0.72 * masse + rebond*5,
    -0.31 + side * (wind * 0.43 - swing * 0.4),
    -.10 + roulis * (wind * 0.55 - swing * 0.62) + inertieX*1.6,
  );
  held.position.addInPlaceFromFloats(-.026-.066*inspection,.035+.066*inspection,-.027*inspection);
  held.rotation.z += .19*inspection;
  held.rotation.y -= inspection*(.38+.52*Math.sin(phase*Math.PI*2));
  held.rotation.x += .25*inspection;
  const open =
    clamp((progress - 0.25) * 8, 0, 1) * clamp((0.98 - progress) * 5, 0, 1);
  if(weapon!==7) doigts(open*open*(3-2*open), weapon);
  if (pending >= 0 && progress >= 0.33) {
    const w = pending;
    pending = -1;
    const forward = trajectoire(w);
    const from = cam.position.clone();
    lancers++;
    effets.secousse = Math.max(effets.secousse, [.12,.22,.16,.19,.055,.17,.21,.34][w]);
    if (guest) {
      // Off at once here; the host hears of it, and of what we could see at that time.
      send({ t: "shoot", ...pose(), dir: forward.asArray(), w, vu: horloge.connue ? horloge.montre(ici()) : null });
      createProjectile(w, from, forward, false, moi, { n: lancers, fictif: true });
    } else {
      createProjectile(w, from, forward);
      if (talent("double") && !data[w].radius) {
        const second = forward.add(V(Math.cos(yaw)*.025,0,-Math.sin(yaw)*.025)).normalize();
        createProjectile(w, from, second);
      }
    }
    if (w === 7) {
      son("tir");
      son("verrou", { delai: 0.42, volume: 0.8 });
      effets.coup(
        from.add(forward.scale(1.15)).addInPlaceFromFloats(0, -0.13, 0),
        forward,
      );
      effets.secousse = Math.max(effets.secousse, 0.34);
    } else son(["lancer1", "lancer2"], { volume: w === 4 ? 0.35 : 0.7 });
  }
  if (voulue >= 0 && pending < 0) {
    selectWeapon(voulue);
    return;
  }
  food.setEnabled(weapon===7 || progress < 0.33 || progress > 0.84);
  const taille = portions[weapon];
  food.scaling.setAll(
    taille * (progress > 0.84 ? clamp((progress - 0.84) / 0.16, 0.01, 1) : 1),
  );
  if (weapon === 7) {
    held.position.set(
      mobile && ecran.l < ecran.h ? 0.115 : 0.225,
      -0.35 + bob + inertieY*.58 - recover*.019,
      0.708 - 0.066 * swing,
    );
    held.rotation.set(0.078 - 0.098 * swing, -0.126 + inertieX, -.075 * recover);
    held.rotation.z += .23*inspection;
    held.position.x -= .08*inspection;
    doigts(0, 7);
    food.setEnabled(true);
    food.scaling.setAll(taille);
  }
  throwing = Math.max(0, throwing - dt);
}
function heldObject(w: number) {
  tenir(null);
  held?.dispose();
  held = new TransformNode("Objet en main", scene);
  held.parent = cam;
  held.position.set(0.37, -0.33, 0.7);
  held.rotation.set(0.16, -0.35, 0.03);
  grip(w);
  food = new TransformNode("Aliment", scene);
  food.parent = held;
  food.scaling.setAll(portions[w]);
  const m = material("food" + w, data[w].color);
  if (w) vivre(w, food).rotation.z = w === 2 ? 0.75 : 0;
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
}

let zoomed = false;
function scope(on: boolean) {
  zoomed = on && weapon === 7 && active;
  cam.fov = zoomed ? 2 * Math.atan(Math.tan(0.52) / 4) : 1.04;
  $("scope").hidden = !zoomed;
  $("zoom").hidden = weapon !== 7;
  $("zoomTexte").textContent = zoomed ? "×1" : "×4";
  held.setEnabled(!zoomed);
}
/** Picked up while another weapon was in hand: it blinks until it is taken. */
let nouvelle = -1;
const conseils = [
  "Vise la tête pour doubler les dégâts.",
  "Ralentis un groupe avant de viser à la Mirabelle.",
  "Aligne les rivaux pour les toucher au retour.",
  "Sors du nuage puis tire des brimbelles dedans.",
  "Une cible dans le munster peut contaminer ses voisins.",
  "Lance une Pastille au milieu du groupe.",
  "Un saucisson peut accélérer l’explosion.",
  "Ralentis tes cibles avec les tofailles.",
];
const decouverts = new Set<number>();
let ficheFin = 0, vibrationApres = 0;
function montrerArme(w: number) {
  const el = $("ficheArme");
  el.querySelector("strong")!.textContent = data[w].name + (isFinite(ammo[w]) ? " ×" + ammo[w] : " · ∞");
  el.querySelector("span")!.textContent = caracteristiques(w);
  el.querySelector("em")!.textContent = (tactile ? "" : "Touche " + (w+1) + " · ") +
    (online ? data[w].effect : conseils[w]);
  el.hidden = false;
  ficheFin = elapsed + 4.5;
}
function updateInventory() {
  const el = $("inventory");
  el.innerHTML = "";
  data.forEach((v, i) => {
    const b = document.createElement("button");
    b.className =
      "slot" +
      (i === weapon ? " active" : !ammo[i] ? " locked" : i === nouvelle ? " nouvelle" : "");
    b.title = v.name + " — " + caracteristiques(i) + " · " + clues[i];
    b.setAttribute(
      "aria-label",
      v.name + ", touche " + (i + 1) + (ammo[i] ? "" : ", à trouver sur la carte"),
    );
    b.innerHTML =
      "<i>" +
      (i + 1) +
      "</i><u>" +
      (!ammo[i] ? "" : isFinite(ammo[i]) ? "×" + ammo[i] : "∞") +
      '</u><span class="vivre" style="background-image:url(' +
      actif(assets + "vivres/" + i + ".webp") +
      ")\"></span><b>" +
      v.short +
      "</b>";
    b.type = "button";
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (e.pointerType !== "touch") return selectWeapon(i);
      // A pickup may replace the slot during this press. Track the pointer until release.
      let held = false;
      const timer = setTimeout(() => {
        held = true;
        if (active) montrerArme(i);
      }, 420);
      const end = (up: PointerEvent) => {
        if (up.pointerId !== e.pointerId) return;
        clearTimeout(timer);
        window.removeEventListener("pointerup", end);
        window.removeEventListener("pointercancel", end);
        if (!held && active && up.type === "pointerup") selectWeapon(i);
      };
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
    });
    b.onclick = (e) => {
      if (!e.detail) selectWeapon(i);
    };
    el.appendChild(b);
  });
  $("weaponName").textContent = data[weapon].name;
  $("armeVue").style.backgroundImage = "url(" + actif(assets + "vivres/" + weapon + ".webp") + ")";
  $("weaponType").textContent = caracteristiques(weapon);
  $("ammoCount").textContent = isFinite(ammo[weapon])
    ? String(ammo[weapon])
    : "∞";
  $("ammoInfo").textContent = isFinite(ammo[weapon])
    ? " en réserve"
    : " illimité";
}
/**
 * Walking over a weapon never changes the one in hand. It blinks in the bar, and a phone
 * offers it next to the thumb for a while.
 */
function equiper(w: number) {
  if (!decouverts.has(w)) {
    decouverts.add(w);
    montrerArme(w);
  }
  if (w !== weapon) proposer(w);
  updateInventory();
}
/** What has just been picked up, and how to take it in hand. */
const ramassage = (w: number) =>
  data[w].short +
  (isFinite(ammo[w]) ? " ×" + ammo[w] : "") +
  (tactile || w === weapon ? "" : " · Touche " + (w + 1) + " pour l’équiper");
let offreFin = 0;
function proposer(w: number) {
  nouvelle = w;
  const b = $("equiper");
  b.hidden = w < 0;
  if (w < 0) return;
  offreFin = elapsed + 12;
  b.querySelector("i")!.style.backgroundImage = "url(" + actif(assets + "vivres/" + w + ".webp") + ")";
  b.querySelector("span")!.textContent = data[w].short;
  b.setAttribute("aria-label", "Équiper : " + data[w].name);
}
function selectWeapon(i: number) {
  // The throw under way ends first; the choice is not lost.
  if (pending >= 0) {
    voulue = i;
    return;
  }
  voulue = -1;
  if (!ammo[i]) {
    track(i);
    return;
  }
  throwing = duration = surCible = 0;
  weapon = i;
  if (nouvelle === i) proposer(-1);
  heldObject(weapon);
  scope(false);
  updateInventory();
  son("declic", { volume: 0.5 });
}
/** The King's regalia: a gold crown set with potatoes, and a red cape. */
let regalia: { or: PBRMaterial; pourpre: PBRMaterial; patate: PBRMaterial } | undefined;
function couronner(corps: Vivant, cape = true) {
  if (!regalia) {
    const m = (nom: string, c: Color3, metal: number, rugosite: number) => {
      const r = new PBRMaterial(nom, scene);
      r.albedoColor = c;
      r.metallic = metal;
      r.roughness = rugosite;
      r.backFaceCulling = false;
      r.twoSidedLighting = true;
      return r;
    };
    regalia = {
      or: m("Or", new Color3(1, 0.62, 0.16), 0.9, 0.3),
      pourpre: m("Pourpre", new Color3(0.17, 0.004, 0.012), 0, 0.85),
      patate: m("Patate royale", new Color3(0.55, 0.33, 0.13), 0, 0.7),
    };
  }
  const { or, pourpre, patate } = regalia,
    r = 0.118,
    n = 8;
  // Placed in the character's own space, then handed over to the joint.
  const poser = (m: Mesh, os: string) => {
    m.isPickable = false;
    m.receiveShadows = true;
    m.setParent(corps.os(os));
    corps.meshes.push(m);
  };
  const tas = new Map<NonNullable<Mesh["material"]>, Mesh[]>(),
    sertir = (m: Mesh) => tas.set(m.material!, [...(tas.get(m.material!) ?? []), m]);
  const base = corps.root.getChildTransformNodes(true).find((q) => q.name === "Corps")!;
  corps.root.computeWorldMatrix(true);
  for (const q of corps.root.getDescendants()) (q as TransformNode).computeWorldMatrix?.(true);
  const tete = corps.os("Bip01 Head").getAbsolutePosition();
  const crane = Vector3.TransformCoordinates(tete, Matrix.Invert(base.getWorldMatrix()));
  const place = (m: Mesh, x: number, y: number, z: number) => {
    m.parent = base;
    m.position.set(x, y, z);
    m.computeWorldMatrix(true);
  };
  const cercle = MeshBuilder.CreateCylinder("Couronne", { diameter: r * 2, height: 0.055, tessellation: 32, cap: Mesh.NO_CAP }, scene);
  cercle.material = or;
  place(cercle, crane.x, crane.y + 0.15, crane.z + 0.02);
  sertir(cercle);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      pointe = MeshBuilder.CreateCylinder("Couronne", { diameterTop: 0, diameterBottom: 0.07, height: 0.085, tessellation: 4 }, scene),
      x = crane.x + Math.sin(a) * r,
      z = crane.z + 0.02 + Math.cos(a) * r;
    pointe.material = or;
    pointe.scaling.z = 0.22;
    pointe.rotation.y = a;
    place(pointe, x, crane.y + 0.215, z);
    sertir(pointe);
    const bout = MeshBuilder.CreateSphere("Couronne", { diameter: 0.036, segments: 6 }, scene);
    bout.material = patate;
    bout.scaling.y = 1.35;
    place(bout, x, crane.y + 0.265, z);
    sertir(bout);
  }
  for (const [matiere, l] of tas) {
    const m = Mesh.MergeMeshes(l, true, true)!;
    m.name = "Couronne";
    m.material = matiere;
    poser(m, "Bip01 Head");
  }
  if (!cape) return;
  // The cape: folds hanging from the shoulders, wider at the hem.
  const plis: Vector3[][] = [];
  for (let j = 0; j <= 10; j++) {
    const v = j / 10,
      rang: Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const u = i / 32 - 0.5,
        a = u * 2.7,
        R = 0.2 + 0.17 * v + 0.022 * v * Math.cos(u * 44);
      rang.push(V(Math.sin(a) * R * (1.08 - 0.05 * v), -1.12 * v, -Math.cos(a) * R * (0.72 + 0.3 * v)));
    }
    plis.push(rang);
  }
  const manteau = MeshBuilder.CreateRibbon("Cape", { pathArray: plis, sideOrientation: Mesh.DOUBLESIDE }, scene);
  manteau.material = pourpre;
  place(manteau, crane.x, crane.y - 0.14, crane.z - 0.01);
  poser(manteau, "Bip01 Spine2");
}
function acteur(kind: number, root: TransformNode, boss?: Patron, dossard = false, mini = false): Enemy {
  const f = fiches[kind];
  preparerCri(roleAdverse(kind, boss));
  const corps = new Vivant(dossard ? "dossard24" : f.espece, root, scene, boss?.echelle ?? (mini ? MIGNON.echelle : 1));
  // The King's guard wears the crown too: he is the only boss of that species.
  if (boss?.couronne || (mini && kind === 1)) couronner(corps, !mini);
  if (kind === 11 || kind === 2) costumer(corps,scene,kind);
  if (mini) corps.enfler(MIGNON.tete);
  for (const m of corps.ombres) shadow.addShadowCaster(m);
  const hp = Math.round(
    (f.pv + f.gain * wave) * niveau.pv * (boss?.pv ?? (mini ? MIGNON.pv : 1)),
  );
  return {
    root,
    corps,
    parts: corps.meshes,
    hp,
    pvMax: hp,
    boss,
    mini,
    exposure: 0,
    charge: rng(0, 1.5),
    attack: rng(0.7, 2),
    slow: 0,
    coups: 0,
    geste: 0,
    arme: false,
    cap: 0,
    passe: 0,
    elance: 0,
    cri: rng(0.3, 7),
    pousse: V(),
    alt: 0,
    choc: 4,
    renfort: 0,
    pas: 0,
    jalon: root.position.clone(),
    sur: 0,
    bloque: 0,
    record: Infinity,
    traine: 0,
    kind,
  };
}
const taille = (e: Enemy) => e.boss?.echelle ?? (e.mini ? MIGNON.echelle : 1);
const roleAdverse = (kind: number, boss?: Patron) =>
  boss && (kind === 1 || kind === 2) ? "patron" : fiches[kind].espece;
const voixDe = (e: Enemy) => roleAdverse(e.kind, e.boss);
const grave = (e: Enemy) => (e.mini ? 1.32 : e.boss ? (voixDe(e) === "patron" ? 1 : 0.8) : 1);
// Emit a single reaction on entry, including on the other players' machines.
function sentir(e: Enemy, odeur: Enemy["odeur"]) {
  if (odeur && odeur !== e.odeur) crier(voixDe(e), odeur, e.root.position);
  e.odeur = odeur;
}
function frapper(e: Enemy, geste: number) {
  e.coups++;
  e.geste = geste;
  e.corps.agir(
    geste === 2 ? "lancer" : geste === 3 ? "bond" : "attaque",
    geste === 3 ? 1.25 : 1,
  );
  const p = e.root.position;
  if (e.kind === 2) son("hache", { p, delai: 0.42, volume: 0.9 });
  else if (geste === 2) son("lancer2", { p, delai: 0.4 });
  if (Math.random() < 0.45) crier(voixDe(e), "attaque", p, 1, grave(e));
}
// The fallen stay on the ground for a while, then sink out of sight.
const chutes: { e: Enemy; t: number; v: number }[] = [];
function abattre(e: Enemy) {
  const p = e.root.position;
  if (e.alt > 0.2 || p.y > walk(p.x, p.z) + 0.2) e.alt = 0.01;
  e.corps.tomber(walk);
  if (e.boss || Math.random() < 0.6) decoiffer(e);
  crier(voixDe(e), "fin", p, 1, grave(e));
  son(["corps1", "corps2"], { p, delai: 0.62, volume: 0.8 });
  // A bike does not stop with its rider.
  chutes.push({ e, t: 6.5, v: e.kind === 6 ? 6.5 : 0 });
  if (chutes.length > (software ? 3 : sobre ? 6 : 14)) enterrer(chutes.shift()!);
}
function enterrer({ e }: { e: Enemy }) {
  e.corps.ombres.forEach((p) => shadow.removeShadowCaster(p));
  retire(e);
}
/** Follows a track exactly, and absorbs the corrections instead of jumping. */
function glisser(root: TransformNode, q: { x: number; y: number; z: number; cap: number }, dt: number) {
  const p = root.position,
    d = Math.hypot(q.x - p.x, q.z - p.z),
    k = d > 4 || d < 0.3 + 14 * dt ? 1 : 1 - Math.exp(-dt * 18),
    c = q.cap - root.rotation.y;
  p.x += (q.x - p.x) * k;
  p.y += (q.y - p.y) * k;
  p.z += (q.z - p.z) * k;
  root.rotation.y += Math.atan2(Math.sin(c), Math.cos(c)) * k;
}
/**
 * Everything that may show up goes on stage once, behind the menu, so that no shader is
 * compiled in mid-fight: a first rival or a first throw used to stop the game.
 */
async function repeter() {
  // With its list still empty, the sun would seem to cast no shadow at all.
  shadow.suivre(cam, 9);
  peuplement.suivre(cam);
  // A program goes away with the last thing that used it: these ones have to stay.
  const compiles = (engine as any)._compiledEffects as Record<string, { _refCount: number }>,
    gardes = new Set<string>(),
    garder = () => {
      let n = 0;
      for (const k in compiles)
        if (!gardes.has(k)) {
          gardes.add(k);
          compiles[k]._refCount++;
          n++;
        }
      return n;
    };
  const vus = new Set<AbstractMesh>();
  const preparer = async () => {
    for (const m of [...scene.meshes]) {
      if (vus.has(m) || !m.subMeshes || m instanceof InstancedMesh) continue;
      vus.add(m);
      if (m.layerMask) m instanceof Mesh ? m.isReady(true, m.instances.length > 0) : m.isReady(true);
      else for (const s of m.subMeshes) shadow.generateur.isReady(s, m.hasThinInstances || (m as Mesh).instances?.length > 0, false);
      await souffler(garder() > 0);
    }
  };
  await preparer();
  for (const espece of especes()) {
    const n = new TransformNode("Répétition", scene),
      v = new Vivant(espece, n, scene);
    if (espece === fiches[1].espece) {
      couronner(v);
      if (level.enclos && !mountain) costumer(v,scene,11);
    }
    if (espece === "bucheron") costumer(v,scene,2);
    await preparer();
    coiffes.envoler(v);
    await preparer();
    coiffes.vider();
    v.dispose();
    n.dispose();
  }
  const la = V(0, walk(0, -4) + 0.5, -4);
  for (let w = 0; w < data.length; w++) {
    heldObject(w);
    for (const m of ["pierre", "bois", "terre", "corps"] as Matiere[]) effets.impact(la, Vector3.Up(), m, w, w === 7);
    effets.tacher(la, Vector3.Up(), w);
    await preparer();
    effets.vider();
  }
  heldObject(0);
  gesture(0, 0);
}
/** All the creatures of this map. */
const especes = () =>
  [
    ...new Set([...population.map(([k]) => k), ...patrons.map((b) => b.kind)].map((k) => fiches[k].espece)),
    ...(population.some(([k]) => k === 5) ? ["dossard24"] : []),
    "allie",
    "porc",
  ] as Espece[];
/** Tells what may be in front of the camera, with some room to spare. */
function champ(marge = 0.1) {
  const { x, z } = cam.position,
    cap = cam.rotation.y,
    demi =
      Math.abs(cam.rotation.x) > 0.6
        ? 4
        : Math.atan(Math.tan(cam.fov / 2) * (ecran.l / ecran.h)) / Math.cos(cam.rotation.x) + marge;
  return (p: Vector3, r: number) => {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < r + 1.5) return true;
    const a = Math.atan2(p.x - x, p.z - z) - cap;
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < demi + Math.asin(r / d);
  };
}
function animerVivants(dt: number) {
  if (guest) {
    const t = horloge.montre(ici());
    for (const { root, piste } of enemies) {
      const q = piste?.lire(t);
      if (q) glisser(root, q, dt);
    }
    for (const { mesh, piste } of ghosts.values()) {
      const q = piste.lire(t);
      if (q) mesh.position.set(q.x, q.y, q.z);
    }
  }
  const vu = champ(0.25);
  for (const e of enemies) {
    e.corps.dormir(!vu(e.root.position, 3));
    e.corps.animer(dt, walk);
    e.cri -= dt;
    if (e.cri <= 0) {
      e.cri = rng(6, 16);
      if (!e.odeur) crier(voixDe(e), "repos", e.root.position, e.boss ? 1.4 : 1, grave(e));
    }
  }
  for (const s of supplies) if (s.corps) {
    s.corps.dormir(!vu(s.root.position,2));
    s.corps.animer(dt,walk);
  }
  for (const c of [...chutes]) {
    c.t -= dt;
    c.e.corps.animer(dt);
    // What is shot in flight drops to the ground.
    const q = c.e.root.position;
    if (c.v > 0.2) {
      const x = q.x + Math.sin(c.e.root.rotation.y) * c.v * dt,
        z = q.z + Math.cos(c.e.root.rotation.y) * c.v * dt;
      if (blocked(x, z, 0.3)) c.v = 0;
      else {
        q.set(x, walk(x, z), z);
        c.v *= Math.exp(-dt * 3.2);
      }
    }
    const sol = walk(q.x, q.z);
    if (c.t >= 1.2 && q.y > sol) {
      c.e.alt += dt * 9.8;
      q.y = Math.max(sol, q.y - c.e.alt * dt);
    }
    if (c.t < 1.2) c.e.root.position.y -= dt * 0.36;
    if (c.t <= 0) {
      chutes.splice(chutes.indexOf(c), 1);
      enterrer(c);
    }
  }
}
// ---- Arrivals --------------------------------------------------------------
// Nobody appears out of thin air: rivals walk out of the forest, up the trail,
// through a barn door, or glide down from the treetops, in small parties.
// The place is chosen at the last moment, from where the player then stands.
type Lieu = { x: number; z: number; ciel?: boolean };
type Groupe = { lieu?: Lieu; vers?: Joueur; t?: number };
type Arrivee = { kind: number; t: number; groupe: Groupe; boss?: Patron; mini?: boolean };
type Venu = Lieu & { kind: number; boss?: Patron; dossard?: boolean; mini?: boolean };
// Bib 24 runs once per wave, among the other trail runners.
let dossardParti = false;
const file: Arrivee[] = [];
const troncs: [number, number][] = [];
const loinDe = (x: number, z: number) =>
  Math.min(
    ...joueurs
      .filter((j) => j.hp || j === soi)
      .map((j) => Math.hypot(x - j.pos.x, z - j.pos.z)),
  );
/** Could anybody see someone appear there? */
function expose(x: number, z: number) {
  const q = V(x, walk(x, z) + 1, z);
  return joueurs.some((j) => {
    if (!j.hp && j !== soi) return false;
    const dx = x - j.pos.x,
      dz = z - j.pos.z,
      d = Math.hypot(dx, dz) || 1,
      cap = j === soi ? yaw : j.yaw;
    return (
      d < 60 &&
      (dx * Math.sin(cap) + dz * Math.cos(cap)) / d > 0.35 &&
      wallHit(j.pos, q) === Infinity
    );
  });
}
/** Walking distance at which rivals come in: seconds away, never on top of the player. */
const ABORD = 34;
let dernierCap = 0;
/**
 * A place to come from: out of sight, close enough to be there at once, and not on
 * the side the previous party came from.
 */
function cachette(j: Joueur): [number, number] {
  const but = j.pos,
    champ = champs[j.place];
  let mieux: [number, number] | undefined,
    note = -Infinity;
  const essayer = (x: number, z: number, prime: number) => {
    const d = loinDe(x, z);
    if (d < 19 || blocked(x, z, 0.5) || !praticable(x, z)) return;
    // Alone, they come from the other side of the fence.
    if (!grande && (dedans(x, z, -1.5) || !dedans(x, z, -18))) return;
    const chemin = champ.distance(x, z);
    if (!Number.isFinite(chemin)) return;
    const cap = Math.atan2(x - but.x, z - but.z);
    // From the front when something hides them: one should see them come.
    const vu = expose(x, z),
      face = Math.cos(cap - (j === soi ? yaw : j.yaw));
    const n =
      prime +
      // On a phone, turning round is slow: fewer of them come from behind.
      (vu ? 0 : (mobile ? 22 : 9) * face) -
      Math.abs(chemin - ABORD) * (chemin > ABORD ? 1.6 : 1) -
      // Further away, a figure stepping out between two trees goes unnoticed.
      (vu ? (d > 38 ? 12 : 60) : 0) -
      6 * Math.cos(cap - dernierCap) +
      rng(0, 12);
    if (n > note) {
      note = n;
      mieux = [x, z];
    }
  };
  const proches = troncs.filter(([x, z]) => Math.abs(Math.hypot(x - but.x, z - but.z) - ABORD) < 11);
  for (let i = 0; i < 14 && proches.length; i++) {
    // Behind a trunk, on the side away from the player.
    const [tx, tz] = proches[Math.floor(Math.random() * proches.length)],
      a = Math.atan2(tx - but.x, tz - but.z);
    essayer(tx + Math.sin(a) * 1.5, tz + Math.cos(a) * 1.5, 14);
  }
  for (let i = 0; i < 30; i++) {
    const a = rng(0, Math.PI * 2),
      r = rng(25, 40);
    essayer(but.x + Math.sin(a) * r, but.z + Math.cos(a) * r, 0);
  }
  if (!mieux) {
    // Beyond the known paths: straight from the side of the clearing.
    const cap = Math.atan2(-but.x, -but.z);
    mieux = [but.x + Math.sin(cap) * 34, but.z + Math.cos(cap) * 34];
    if (level.enclos) {
      const { x, z } = level.enclos;
      mieux = ramener(x * 2 - but.x + Math.sin(cap) * 60, z * 2 - but.z + Math.cos(cap) * 60, -3);
    }
  }
  dernierCap = Math.atan2(mieux[0] - but.x, mieux[1] - but.z);
  return mieux;
}
function entree(kind: number, j: Joueur): Lieu {
  const { x: X, z: Z } = j.pos;
  const par = fiches[kind].par[Math.floor(Math.random() * fiches[kind].par.length)];
  if (par === "ciel") {
    const a = rng(0, Math.PI * 2),
      r = rng(30, 38);
    return { x: X + Math.sin(a) * r, z: Z + Math.cos(a) * r, ciel: true };
  }
  // The barn door or the trail, as long as they are not at the other end of the map.
  const choix = (par === "porte" ? portes : par === "sentier" ? bouts : []).filter(
    ([x, z]) =>
      loinDe(x, z) > 15 &&
      champs[j.place].distance(x, z) < (grande ? 42 : 50) &&
      // The end of the trail is close to a map for one: nobody may see them appear.
      (grande || par !== "sentier" || !expose(x, z)),
  );
  const [x, z] = choix.length
    ? choix[Math.floor(Math.random() * choix.length)]
    : cachette(j);
  return { x, z };
}
function installer(a: Venu, vers = soi.pos) {
  let { x, z } = a;
  for (let i = 0; i < 40; i++) {
    const u = a.x + rng(-1, 1) * Math.min(6, i * 0.35),
      v = a.z + rng(-1, 1) * Math.min(6, i * 0.35);
    if (
      !blocked(u, v, 0.45) &&
      !enemies.some((e) => Math.hypot(e.root.position.x - u, e.root.position.z - v) < 1.1)
    ) {
      x = u;
      z = v;
      break;
    }
  }
  const f = fiches[a.kind],
    k = a.boss?.echelle ?? (a.mini ? MIGNON.echelle : 1);
  const root = new TransformNode(f.nom, scene);
  root.position.set(x, walk(x, z), z);
  root.rotation.y = Math.atan2(vers.x - x, vers.z - z);
  shade(root, f.ombre[0] * k, f.ombre[1] * k);
  const dossard = a.kind === 5 && !a.boss && !a.mini && (a.dossard ?? !dossardParti);
  if (dossard) dossardParti = true;
  const e = acteur(a.kind, root, a.boss, dossard, a.mini);
  if (defi === "revanche" && e.kind === 2)
    e.hp = e.pvMax = Math.round(e.hp * (niveau.id==="facile" ? 1.12 : 1.24));
  if (soloDefi() && e.boss) {
    // The guard is already part of this fight. Reduce the early damage sponge.
    e.hp = e.pvMax = Math.round(e.hp * (niveau.id==="facile" ? .70 : niveau.id==="moyen" ? .83 : .97));
  }
  if (soloDefi() && e.boss && e.kind === 1) {
    const planche = MeshBuilder.CreateBox("Planche à découper",{width:1.32,height:1.44,depth:.11},scene);
    planche.material = matiere("planches",scene,leger);
    planche.receiveShadows=true;
    const poignee = MeshBuilder.CreateBox("Manche",{width:.27,height:.31,depth:.11},scene);
    poignee.parent=planche;
    poignee.position.set(0,.82,0);
    poignee.material=planche.material;
    poignee.isPickable=false;
    const cerclage = [-1,1].map(sens=>{
      const fer=MeshBuilder.CreateBox("Ferrure",{width:1.34,height:.075,depth:.14},scene);
      fer.position.y=sens*.57;
      return fer;
    });
    const fer=Mesh.MergeMeshes(cerclage,true)!;
    fer.material=matiere("fer",scene,leger);
    fer.parent=planche;
    fer.isPickable=false;
    planche.parent = root;
    planche.position.set(0,1.61,.69);
    planche.isPickable = false;
    planche.setEnabled(false);
    e.protection = planche;
  }
  e.cap = root.rotation.y;
  if (a.ciel) {
    e.alt = rng(9, 12);
    e.corps.enVol = true;
    const t = rng(0, 6.28);
    const [u, v] = ramener(vers.x + Math.sin(t) * 7, vers.z + Math.cos(t) * 7, 1.5);
    e.vol = V(u, 0, v);
    root.position.y += e.alt;
    son("tetras_vol", { p: root.position, repos: 0.6 });
  } else if (f.par.includes("lisiere") && Math.hypot(x, z) > 30)
    effets.feuillage(root.position);
  if (a.boss) {
    son("boss");
    effets.secousse = 0.5;
    notify("☠ " + a.boss.nom + " ET SES " + a.boss.mignons);
    crier(voixDe(e), "repos", root.position, 1.3, grave(e));
  }
  enemies.push(e);
  return e;
}
const affluence = software ? 14 : sobre ? 15 : 24;
const debout = () => joueurs.filter((j) => j.hp > 0);
/** How many of that species are already around that player? */
const pareils = (kind: number, p: Vector3) =>
  enemies.filter(
    (e) => e.kind === kind && !e.boss && Math.hypot(e.root.position.x - p.x, e.root.position.z - p.z) < 60,
  ).length;
/** The player with the fewest rivals around, among those this species may still join. */
function destinataire(kind: number, boss: boolean): Joueur | undefined {
  const poids = (j: Joueur) =>
    enemies.filter((e) => Vector3.DistanceSquared(e.root.position, j.pos) < 900).length + Math.random();
  return debout()
    .filter((j) => boss || pareils(kind, j.pos) < MEMES)
    .map((j) => ({ j, n: poids(j) }))
    .sort((a, b) => a.n - b.n)[0]?.j;
}
function arriver(dt: number) {
  // Nobody at hand: the next ones hurry. Surrounded: they give some respite.
  if (!file.length) return;
  let contact = Infinity;
  for (const j of joueurs) if (j.hp>0) {
    let pres=0;
    for (const e of enemies) if (Vector3.DistanceSquared(e.root.position,j.pos)<484) pres++;
    contact = Math.min(contact,pres);
  }
  if (introduction) {
    const avant = tempsIntro;
    tempsIntro += dt;
    if (avant < 11 && tempsIntro >= 11 && !ammo.slice(1).some(Boolean)) {
      ammo[1] = data[1].count;
      notify(tactile ? "Tofailles en réserve · Touche Équiper" : "Tofailles en réserve · Touche 2");
      equiper(1);
      son("ramasse");
    }
  }
  const hate = introduction ? 1 : contact < 2 ? 3 : contact < 4 ? 1.5 : contact > 6 ? 0.5 : 1;
  // The full wave still has to be beaten. Stagger arrivals during busy solo fights.
  const limite = soloDefi() ? Math.min(affluence, (niveau.id==="facile"?7:niveau.id==="moyen"?9:11)
    + Math.min(3,Math.floor(wave/5))) : affluence;
  for (const a of file) a.t -= dt * hate;
  for (let i = 0; i < file.length && file[i].t <= 0 && enemies.length < limite; ) {
    const a = file[i],
      g = a.groupe;
    // A species already well represented waits for its turn; the others go past it.
    if (!g.vers || !g.vers.hp || (!a.boss && pareils(a.kind, g.vers.pos) >= MEMES)) {
      g.vers = destinataire(a.kind, !!a.boss);
      g.lieu = undefined;
    }
    if (!g.vers) {
      i++;
      continue;
    }
    if (!g.lieu || elapsed - g.t! > 2.5) {
      g.lieu = (introduction && file.length === total ? devant() : undefined) ?? entree(a.kind, g.vers);
      if (a.boss || a.mini) g.lieu.ciel = false;
      g.t = elapsed;
    }
    file.splice(i, 1);
    const { x, z } = g.lieu;
    if (portes.some(([u, v]) => u === x && v === z))
      son("porte", { p: V(x, 1, z), volume: 0.7, repos: 5 });
    installer({ kind: a.kind, boss: a.boss, mini: a.mini, ...g.lieu }, g.vers.pos);
  }
  reserve = file.length;
}
/** Two to four miniatures of the boss, depending on the level. */
function escorter(chef: Patron, t: number, groupe: Groupe = {}) {
  const n = clamp(Math.round(3 * niveau.nombre), 2, 4);
  for (let i = 0; i < n; i++) file.push({ kind: chef.kind, t: t + i * 0.45, mini: true, groupe });
  return n;
}
function convier(distribution: number[], premier = 0.2) {
  // By ones and twos, each party from its own side, never the same species twice running.
  let t = premier,
    avant = -1;
  const compte = new Map<number, number>();
  for (const k of distribution) compte.set(k, (compte.get(k) ?? 0) + 1);
  while (compte.size) {
    const noms = [...compte.keys()].filter((k) => k !== avant || compte.size === 1),
      // The most numerous first, more or less, so that the end of a wave stays varied.
      kind = noms
        .map((k) => ({ k, n: compte.get(k)! + rng(0, 1.6) }))
        .sort((a, b) => b.n - a.n)[0].k,
      n = Math.min(compte.get(kind)!, Math.random() < 0.45 ? 2 : 1),
      groupe: Groupe = {};
    for (let i = 0; i < n; i++) {
      file.push({ kind, t, groupe });
      t += rng(0.3, 0.7);
    }
    if (compte.get(kind)! > n) compte.set(kind, compte.get(kind)! - n);
    else compte.delete(kind);
    avant = kind;
    t += rng(0.6, 1.5);
  }
}
const champs = [0, 1, 2, 3].map(() => new Champ());
/** Where one can walk to from the start, worked out once. */
const acces = new Champ();
let accesPret = false;
function retire(e: Enemy) {
  e.corps.dispose();
  e.root.dispose();
}
function notify(text: string) {
  ecrire("toast").texte = text;
  toastTime = 2.7;
}
let distribution: number[] = [];
const cuisine = new Cuisine();
const talent = (t: keyof typeof talents) => !online && !banc && cuisine.acquis.has(t);
const pvMax = () => online ? 100 : cuisine.max;
function forcePatate() {
  return data[0].damage * (talent("patate") ? 1.3 : 1) + (online ? 0 : 3 * cuisine.extras.grenaille);
}
function recette(i:number) {
  if (cuisine.apprendre(i)) {
    cuisine.carnet();
    ligne("Recette · " + recettes[i][0], true);
  }
}
function choisirBonus() {
  const choix = cuisine.choix();
  active = fireHeld = runHeld = false;
  keys.clear();
  joyX = joyY = 0;
  scope(false);
  silence(true);
  document.exitPointerLock?.();
  const menu = $("talents"), nav = menu.querySelector("nav")!;
  $("hud").hidden = true;
  menu.hidden = false;
  menu.querySelector("small")!.textContent = "VAGUE " + wave + " REPOUSSÉE";
  nav.replaceChildren();
  for (const id of choix) {
    const [w, titre, detail] = cartes[id], btn = document.createElement("button");
    const src = actif(assets + (w === 8 ? "icone-192.png" : "vivres/" + w + ".webp"));
    btn.innerHTML = '<img alt="" src="' + src + '"><b>' + titre + '</b><span>' + detail + '</span>';
    btn.dataset.talent = id;
    btn.onclick = () => {
      if (menu.hidden) return;
      menu.hidden = true;
      const avant = pvMax();
      cuisine.prendre(id);
      hp += pvMax() - avant;
      // A specialised choice is usable immediately, even after an unlucky start.
      if (w > 0 && w < 8 && !ammo[w]) { ammo[w] = data[w].count; proposer(w); }
      cuisine.carnet();
      guide();
      newWave();
      begin();
      notify(defi ? defis[defi][1] : titre + " · Vague " + wave);
    };
    nav.append(btn);
  }
  nav.querySelector("button")?.focus({preventScroll:true});
}
let introduction = false, tempsIntro = 0;
function devant() {
  const p = cam.position;
  for (const r of [12,10,8,6,4,3]) for (const angle of [0,.16,-.16,.32,-.32,.52,-.52]) {
    const x = p.x + Math.sin(yaw + angle)*r, z = p.z + Math.cos(yaw + angle)*r;
    const haut = V(x, walk(x,z)+1.2,z);
    if (dedans(x,z,.8) && !blocked(x,z,.55) && direct(p.x,p.z,x,z) &&
        wallHit(p,haut) === Infinity && floorHit(p,haut,.05,terrain) === Infinity) return { x,z };
  }
  return undefined;
}
let defi: Defi | undefined, refuge: Refuge | undefined, chute: Abattage | undefined;
let brumeAvant: number | undefined, secours = 0, perdu = false, impactRefuge = 0;
const soloDefi = () => !online && !grande && !banc;
function rangerDefi() {
  refuge?.finir();
  refuge = undefined;
  chute?.racine.dispose();
  chute = undefined;
  if (brumeAvant !== undefined) scene.fogDensity = brumeAvant;
  brumeAvant = undefined;
  if (defi === "reserve") ammo[0] = Infinity;
  defi = undefined;
  perdu = false;
  secours = impactRefuge = 0;
}
function ouvrirDefi() {
  rangerDefi();
  if (!soloDefi()) return;
  defi = programme(level.base, wave, niveau.boss);
  if (defi === "convoi" || defi === "marmite")
    refuge = new Refuge(scene,defi === "convoi",material,walk,leger);
  if (defi === "reserve") {
    ammo[0] = 6;
    if (!ammo.slice(1).some(Boolean)) { ammo[4] = 30; proposer(4); }
  }
  if (defi === "fumee") {
    brumeAvant = scene.fogDensity;
    scene.fogDensity = .058;
  }
}
function suivreDefi(dt:number) {
  if (nextWave > 0) return;
  if (refuge && !perdu) refuge.avancer(dt,walk);
  if (defi === "reserve" && !ammo[0]) {
    // Always leave a way out, even with no ammo and every supply on cooldown.
    secours += dt;
    if (secours >= 6) {
      secours = 0;
      ammo[0] = 2;
      updateInventory();
      notify("Fond du sac · 2 patates");
    }
  }
  if (chute) {
    if (chute.avancer(dt,cam.position)) hurt(soi,Math.round(20*niveau.degats),-1,chute.racine.position);
    if (chute.temps > 2.45) {
      chute.racine.dispose();
      chute = undefined;
    }
  }
}
function newWave() {
  wave++;
  rafaleFin = degatsRecus = 0;
  ouvrirDefi();
  dossardParti = false;
  const effectif = Math.max(
    3,
    // The third and fourth players bring company.
    Math.round((5 + wave * 2) * niveau.nombre * (1 + 0.4 * Math.max(0, joueurs.length - 2))),
  );
  const chef = patron(wave, niveau);
  for (const j of joueurs) champs[j.place].tout(j.pos.x, j.pos.z);
  distribution = composer(wave, chef ? Math.ceil(effectif * 0.6) : effectif);
  if (chef) {
    // The ordinary cast leaves his species to the boss and his guard.
    const autres = [...new Set(distribution)].filter((k) => k !== chef.kind);
    distribution = distribution.map((k, i) => (k === chef.kind ? autres[i % autres.length] : k));
  }
  if (defi === "ruee" || defi === "revanche") {
    const special = defi === "ruee" ? 3 : 2;
    // Keep at least two other species and the same total wave size.
    const autres = distribution.filter(k=>k!==special);
    const n = Math.min(effectif-2, Math.ceil(effectif*.48));
    distribution = Array(n).fill(special).concat(Array.from({length:effectif-n},(_,i)=>autres[i%autres.length]));
  }
  convier(distribution);
  introduction = wave === 1 && !online && !grande && !banc;
  if (introduction) {
    tempsIntro = 0;
    const premier = file.findIndex(a => a.kind === (mountain ? 5 : mill ? 2 : 0));
    if (premier > 0) file.unshift(...file.splice(premier,1));
    file[0].groupe = {};
    file.forEach((a,i) => a.t = i ? 20 + (i-1)*1.8 : 5);
  }
  if (chef) {
    // He walks in with his guard, from the same place.
    const t = file.at(-1)!.t * 0.3 + 1,
      groupe: Groupe = {};
    file.push({ kind: chef.kind, t, boss: chef, groupe });
    escorter(chef, t + 0.5, groupe);
  }
  file.sort((a, b) => a.t - b.t);
  total = file.length;
  reserve = file.length;
  if (wave > 1) {
    for (const j of joueurs) if (j.hp) j.hp = Math.min(pvMax(), j.hp + 20 + (online ? 0 : cuisine.extras.bouillon * 5));
    updateInventory();
  }
  if (wave > 1) gagner(100 * (wave - 1), "Vague repoussée");
  const noms = [...new Set(distribution)].map((k) => fiches[k].nom.toLowerCase());
  notify(
    "VAGUE " +
      String(wave).padStart(2, "0") +
      (chef ? " — UN BOSS ET SES MIGNONS APPROCHENT" : " — " + noms.join(", ")),
  );
  if (defi) notify(defis[defi][1]);
  if (wave > 1 && soloDefi()) guide();
  son("vague", { volume: 0.55 });
  nextWave = 0;
}
/** Points go to the team, whoever fires. */
function gagner(n: number, motif: string, fort = false) {
  n = Math.round(n * niveau.points);
  points += n;
  annoncer(n, motif, fort);
  if (online && !guest) send({ t: "gain", n, motif, fort });
}
function annoncer(n: number, motif: string, fort: boolean) {
  ligne("+" + nombre(n) + " · " + motif, fort);
}
// ---- Voice off and rewards ---------------------------------------------------------
const commentateur = new Commentateur();
let medailleFin = 0,
  serieVue = -1;
function commenter(f: Fait) {
  const a = commentateur.elimination(elapsed, f);
  if (a) medailler(a);
}
function medailler(a: Annonce) {
  const m = $("medaille");
  m.replaceChildren();
  for (const [balise, texte] of [["b", a.titre], ["span", a.texte]]) {
    const el = document.createElement(balise);
    el.textContent = texte;
    m.append(el);
  }
  m.classList.toggle("fort", a.fort);
  // Restart the animation, even when a medal follows another.
  m.hidden = true;
  void m.offsetWidth;
  m.hidden = false;
  medailleFin = elapsed + (a.fort ? 3.2 : 2.5);
}
/** One more in the series, or the first of a new one if the last fall is too old. */
function enchainer(j: Joueur) {
  // Between players, nobody falls that fast.
  const delai = ENCHAINEMENT * (versus ? 3 : 1);
  j.suite = elapsed - (j.chute ?? -99) <= delai ? (j.suite ?? 0) + 1 : 1;
  j.chute = elapsed;
  j.bilan.serie = Math.max(j.bilan.serie, j.suite);
}
/** Every fifth rival in quick succession: something to keep going. */
function recompenser(j: Joueur) {
  const plein = (j.suite ?? 0) % (PALIER * 2) === 0;
  j.hp = Math.min(pvMax(), j.hp + 25);
  if (j === soi) toucherPrime(plein);
  else {
    if (plein) j.stock = j.stock.map((n, i) => (n > 0 ? data[i].count : n));
    sendTo(j.place, { t: "prime", plein });
  }
}
function toucherPrime(plein: boolean) {
  if (plein) {
    ammo = ammo.map((n, i) => (i && n > 0 ? data[i].count : n));
    updateInventory();
  }
  ligne(plein ? "Prime · +25 PV et armes rechargées" : "Prime · +25 PV", true);
  son("record", { volume: 0.35, repos: 2 });
}
function afficherSerie() {
  const n = versus ? 0 : commentateur.serie(elapsed),
    el = $("serie");
  if (n === serieVue) return;
  serieVue = n;
  el.hidden = n < 2;
  const u = n % PALIER || PALIER;
  el.innerHTML = "<b>SÉRIE " + n + "</b>" + Array.from({ length: PALIER }, (_, i) => (i < u ? "<i class=on></i>" : "<i></i>")).join("") + "<s style=animation-duration:" + ENCHAINEMENT + "s></s>";
}

// ---- Danger ------------------------------------------------------------------------
let alertes: Alertes,
  fondCarte: HTMLCanvasElement | undefined,
  carteA = 0,
  pivot = 0; // what is left of an about-turn
/** Somebody has just struck, from there. */
function etreTouche(de?: { x: number; z: number }) {
  if (de) alertes?.coup(de.x, de.z, elapsed);
}
/** Faces the threat that is out of sight, or simply looks behind. */
function demiTour() {
  if (!active || !hp) return;
  pivot = alertes.pire?.angle ?? Math.PI;
}
function surveiller(dt: number) {
  if (pivot) {
    const pas = clamp(pivot, -13 * dt, 13 * dt);
    yaw += pas;
    pivot = Math.abs(pivot - pas) < 1e-4 ? 0 : pivot - pas;
  }
  const o = { x: cam.position.x, z: cam.position.z, cap: yaw },
    l = ecran.l,
    h = ecran.h,
    demi = Math.atan(Math.tan(cam.fov / 2) * (l / h)) * 0.92;
  const menaces: Menace[] = hp
    ? enemies.map((e) => ({
        x: e.root.position.x,
        z: e.root.position.z,
        boss: !!e.boss,
        // Rushing, or winding up.
        urgent:
          (!!fiches[e.kind].charge && e.charge > 2.45) ||
          e.elance > 0 ||
          (e.attack > 0 && e.attack <= fiches[e.kind].elan && e.coups > 0),
      }))
    : [];
  if (versus && hp)
    for (const j of autres())
      if (j.hp && j.camp !== soi.camp && elapsed - (j.bruit ?? -99) < 1.6)
        menaces.push({ x: j.pos.x, z: j.pos.z });
  alertes.tick(elapsed, o, menaces, demi, l, h);
  ecrire("demitour").classe("alerte", !!alertes.pire);
  ecrire("vignette").classe("faible", hp > 0 && hp <= 30);
  if (nouvelle >= 0 && elapsed > offreFin) $("equiper").hidden = true;
  if (medailleFin && elapsed > medailleFin) {
    medailleFin = 0;
    $("medaille").hidden = true;
  }
  if (elapsed < carteA && elapsed > carteA - 1) return;
  carteA = elapsed + (leger ? 0.1 : 0.05);
  afficherSerie();
  const points: Point[] = [];
  if (refuge && !perdu) {
    const {x,z} = refuge.groupe.position;
    points.push({x,z,genre:"allie",couleur:"#56effa"});
  }
  for (const s of supplies)
    if (!s.ready && !s.hp && (s.w === 8 ? hp < pvMax() : ammo[s.w] < data[s.w].count))
      points.push({ x: s.root.position.x, z: s.root.position.z, genre: s.w === 8 ? "soin" : "arme" });
  for (const e of enemies)
    points.push({ x: e.root.position.x, z: e.root.position.z, genre: e.boss ? "boss" : "rival" });
  for (const j of autres()) {
    if (j.tirs !== j.vus) {
      j.vus = j.tirs;
      j.bruit = elapsed;
    }
    // Opponents only give themselves away by throwing.
    if (j.hp && (!versus || j.camp === soi.camp || elapsed - (j.bruit ?? -99) < 1.6))
      points.push({ x: j.pos.x, z: j.pos.z, genre: "allie", couleur: teinteDe(j).couleur });
  }
  dessiner($<HTMLCanvasElement>("carte"), fondCarte, o, points);
}
/** Off the field, whoever or whatever brought him down. */
function eliminer(e: Enemy) {
  e.hp = 0;
  abattre(e);
  enemies.splice(enemies.indexOf(e), 1);
  if (e.boss) {
    // Without him, those who had not come in yet stay at home.
    for (let i = file.length - 1; i >= 0; i--) if (file[i].mini) file.splice(i, 1);
    reserve = file.length;
  }
  if (!enemies.length && !file.length) {
    nextWave = !online && !banc && wave % 2 ? 1.3 : 5;
    if (defi && !perdu) {
      gagner(250 + 25 * Math.min(wave,20), defis[defi][0] + " · Réussi", true);
      hp = Math.min(pvMax(),hp+8);
    }
    notify("Vague repoussée !");
  }
}
function damageEnemy(e: Enemy, base: number, partie: Partie = "corps", reaction = true) {
  if (banc || e.hp <= 0) return;
  if ((e.repos ?? 0) > 0) base *= 1.55;
  const amount = Math.round(
    base * (partie === "tete" && e.boss ? 1.7 : effet[partie]),
  );
  points += Math.round(Math.min(amount, e.hp) * niveau.points);
  e.hp -= amount;
  const p = e.root.position,
    b = joueur(origine)?.bilan;
  if (b) {
    b.degats += Math.min(amount, amount + e.hp);
    if (partie === "tete") b.tetes++;
  }
  feedback(e.root, e.hp, amount, false, partie, e.pvMax, !!e.boss);
  e.corps.toucher(e.boss ? amount * 0.4 : amount, Math.random() < 0.5 ? -1 : 1);
  // The guard is called back at two thirds, then at one third of his strength.
  if (e.boss && e.hp > 0 && e.renfort < 2 && e.hp < (e.pvMax * (2 - e.renfort)) / 3) {
    e.renfort++;
    total += escorter(e.boss, 0.4);
    file.sort((a, b) => a.t - b.t);
    reserve = file.length;
    notify(e.boss.nom + " appelle ses " + e.boss.mignons.toLowerCase() + " !");
    crier(voixDe(e), "attaque", p, 1.3, grave(e));
  }
  if (e.hp <= 0) {
    kills++;
    if (talent("faim") && ++cuisine.repas % 3 === 0 && hp > 0) hp = Math.min(pvMax(),hp+12);
    const auteur = joueur(origine);
    if (auteur) {
      enchainer(auteur);
      auteur.bilan.elims++;
      if (auteur.suite! % PALIER === 0) recompenser(auteur);
    }
    const f = fiches[e.kind];
    gagner(
      (e.boss ? 1500 : f.points * (e.mini ? MIGNON.points : 1)) * (partie === "tete" ? 1.5 : 1),
      e.boss ? e.boss.nom : (e.mini ? "Mignon · " : "") + f.nom + (partie === "tete" ? " · en pleine tête" : ""),
      partie === "tete" || !!e.boss,
    );
    eliminer(e);
  } else if (reaction && Math.random() < 0.6) crier(voixDe(e), "mal", p, 1, grave(e));
}
function createProjectile(
  w: number,
  from: Vector3,
  dir: Vector3,
  hostile = false,
  tireur = moi,
  { n = 0, recul = 0, fictif = false, meule = false } = {},
) {
  const d = data[w];
  const m = meule ? MeshBuilder.CreateCylinder("Meule",{
    diameter:.35, height:.13, tessellation:18,
  },scene) : MeshBuilder.CreateSphere(
    "Projectile",
    {
      diameter: w === 7 ? 0.058 : w === 4 ? 0.11 : w === 2 ? 0.27 : 0.22,
      segments: 8,
    },
    scene,
  );
  m.material = material("food" + w, d.color);
  if (meule) m.material = material("Meule","#f5b039");
  else if (hostile && mill) {
    m.material = material("éclat de sapin","#996440");
    m.scaling.set(.66,2.1,.61);
  }
  m.position.copyFrom(from);
  if (!hostile && tireur === moi && weapon === w && w !== 4 && w !== 7) {
    const copy = food.clone("En vol", m);
    copy?.setEnabled(true);
    m.isVisible = false;
  }
  if (w === 2) m.scaling.set(2, 0.55, 0.55);
  if (w === 5) m.scaling.set(1.4, 0.5, 0.75);
  if (w === 0 && !meule && !(hostile && mill)) m.scaling.set(0.9, 0.8, 1.3);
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
    tireur,
    n,
    recul,
    fictif,
  });
}
function fire() {
  if (!hp || !active || cool > 0 || pending >= 0) return;
  if (ammo[weapon] <= 0 && defi === "reserve" && !ammo[0]) {
    const autre = ammo.findIndex((a,i)=>i>0 && a>0);
    if (autre>0) selectWeapon(autre);
    else notify("Plus de patates · Cherche les points jaunes");
    cool = .3;
    return;
  }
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
  // A burst only changes one number. Preserve every slot and in-flight press.
  if (Number.isFinite(ammo[w])) {
    const b = $("inventory").children[w];
    if (b) {
      b.querySelector("u")!.textContent = "×" + ammo[w];
      $("ammoCount").textContent = String(ammo[w]);
    } else updateInventory();
  }
}

let reserve = 0,
  exposure = 0;
function poison(dt: number) {
  const clouds = zones.filter((z) => z.kind === 3);
  const inside = (p: Vector3) =>
    clouds.find(
      (z) =>
        Math.hypot(p.x - z.pos.x, p.z - z.pos.z) < z.radius &&
        wallHit(z.pos.add(V(0, 0.6, 0)), p) === Infinity,
    );
  const tick = (old: number, now: number) =>
    Math.floor(now) > Math.floor(old) ? Math.floor(now) * 3 + 2 : 0;
  for (const j of [...joueurs]) {
    const avant = j.exposition,
      nuage = j.hp ? inside(j.pos) : undefined;
    j.exposition = nuage ? avant + dt : 0;
    const n = tick(avant, j.exposition);
    if (n) hurt(j, n, nuage!.tireur);
  }
  $("poison").textContent = exposure
    ? "☣ MUNSTER · Sors vite ! −" +
      (5 + 3 * Math.floor(exposure)) +
      " PV à venir"
    : "";
  for (const e of [...enemies]) {
    if (e.contamine && e.contamine > 0) {
      const reste = e.contamine - dt;
      if (Math.ceil(reste) < Math.ceil(e.contamine)) {
        origine = moi;
        damageEnemy(e, 4, "corps", false);
        if (e.hp <= 0) continue;
      }
      e.contamine = reste;
    }
    const old = e.exposure;
    const nuage = inside(e.root.position.add(V(0, 0.8, 0)));
    e.exposure = nuage ? old + dt : 0;
    const d = tick(old, e.exposure);
    // To the credit of whoever threw the cheese.
    if (d) {
      origine = nuage!.tireur;
      damageEnemy(e, d);
    }
  }
  origine = moi;
}
function boum(p: Vector3, r: number) {
  const d = Vector3.Distance(p, cam.position);
  effets.explosion(p, r, d);
  son(["explosion1", "explosion2"], { p, volume: 1.5, portee: 200 });
}
function detonate(z: Zone) {
  const center = z.pos.add(V(0, 0.52, 0));
  const groupe = !online && presDuLard(center);
  if (groupe) recette(0);
  if (guest) {
    boum(center, z.radius);
    return;
  }
  origine = z.tireur;
  const b = joueur(origine)?.bilan,
    avant = b?.degats;
  if (versus) duelBlast(center, 6, origine);
  for (const e of [...enemies]) {
    const p = e.root.position.add(V(0, 0.85, 0));
    if (
      Vector3.Distance(center, p) <= z.radius &&
      wallHit(center, p) === Infinity
    ) {
      // The blast throws back whoever it does not kill.
      const d = p.subtract(center);
      d.y = 0;
      e.pousse.addInPlace(
        d.normalize().scale((e.boss ? 3 : 9) * (1 - d.length() / (z.radius * 2))),
      );
      damageEnemy(e, data[6].damage * (groupe ? 1.35 : 1));
    }
  }
  for (const s of supplies)
    if (
      s.hp &&
      Vector3.Distance(center, s.root.position) < z.radius &&
      wallHit(center, s.root.position.add(V(0, 0.4, 0))) === Infinity
    )
      hurtPig(s, 135);
  if (b && b.degats > avant!) b.touches++;
  boum(center, z.radius);
  notify("Ça sent le sapin !");
}
function presDuLard(p: Vector3) {
  return zones.some(z => z.kind === 5 && Vector3.Distance(p,z.pos) < 5.5 &&
    wallHit(z.pos.add(V(0,.5,0)), p) === Infinity);
}
function zone(p: Vector3, w: number, tireur = moi, n = 0, promise = false) {
  const rayon = data[w].radius * (w === 3 && talent("munster") ? 1.5 : 1);
  if (w !== 6)
    son(w === 1 ? "marmite" : w === 3 ? "munster" : "ecrase1", { p, volume: 1.1 });
  if (online && !guest) send({ t: "zone", p: p.asArray(), w, a: tireur, k: n });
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
    rayon * 2,
    rayon * 2,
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
  zmat.alpha = w === 1 ? 0.3 : w === 6 ? 0.17 : 0.05;
  mesh.material = zmat;
  if (w === 6) {
    zmat.emissiveColor = Color3.FromHexString("#73fbae");
    const sweet = new TransformNode("Pastille", scene);
    sweet.parent = root;
    sweet.position.y = 0.24;
    sweet.scaling.setAll(2);
    vivre(6, sweet);
    zones.push({
      root,
      mesh,
      time: 1.2,
      tireur,
      n,
      attendue: promise ? elapsed + 1.5 : 0,
      radius: rayon,
      kind: w,
      pos: root.position.clone(),
    });
    for (let i = 0; i < 6; i++)
      son("declic", { p: root.position, delai: i * (0.24 - i * 0.017), volume: 1.4, repos: 0 });
    return;
  }
  if (w === 5) {
    const appat = vivre(5, root);
    appat.position.y = 0.1;
    appat.scaling.setAll(1.3);
    notify("À table ! Le lard attire les rivaux pendant 8 s");
  }
  zones.push({
    tireur,
    n,
    attendue: promise ? elapsed + 1.5 : 0,
    root,
    mesh,
    time: w === 1 ? 6 : 8,
    radius: rayon,
    kind: w,
    pos: root.position.clone(),
    scent: !guest && w === 5 ? scentField(root.position) : undefined,
  });
  if (guest) return;
  if (!online && (w === 5 || w === 3)) {
    for (const z of zones) if (z.kind === 3 && !z.piege && presDuLard(z.pos.add(V(0,.5,0)))) {
      z.piege = true;
      z.time += 4;
      recette(1);
    }
  }
  const b = joueur(tireur)?.bilan,
    avant = b?.degats;
  if (versus) duelBlast(p, w, tireur);
  for (const e of [...enemies])
    if (
      Vector3.Distance(e.root.position, p) < rayon &&
      wallHit(p, e.root.position.add(V(0, 1, 0))) === Infinity
    ) {
      // Lard and munster have their own reactions when attraction or exposure begins.
      damageEnemy(e, data[w].damage, "corps", w !== 3 && w !== 5);
    }
  for (const pig of supplies)
    if (
      pig.hp &&
      Vector3.Distance(pig.root.position, p) < rayon &&
      wallHit(p, pig.root.position.add(V(0, 0.5, 0))) === Infinity
    )
      hurtPig(pig, data[w].damage);
  if (b && b.degats > avant!) b.touches++;
}
function removeProjectile(p: Projectile) {
  p.agg?.dispose();
  p.mesh.dispose();
  projectiles.splice(projectiles.indexOf(p), 1);
}
function bilan() {
  const ancien = record()?.points ?? 0,
    neuf = inscrire(points, wave, niveau.id);
  afficherRecords();
  if (neuf) son("record", { volume: 0.7 });
  return (
    "Score : " +
    nombre(points) +
    " points (" +
    niveau.nom.toLowerCase() +
    "). " +
    (neuf
      ? "Nouveau record sur cette carte" + (ancien ? ", l’ancien était de " + nombre(ancien) : "") + " !"
      : "Record de la carte : " + nombre(ancien) + ".")
  );
}
let rafaleFin = 0, degatsRecus = 0;
function damagePlayer(n: number, de?: { x: number; z: number }) {
  if (banc || gameover) return;
  if (soloDefi() && wave>1) {
    // Limit a volley landing in the same instant, without cancelling the next swing.
    if (elapsed>=rafaleFin) { rafaleFin=elapsed+.32; degatsRecus=0; }
    const plafond = niveau.id==="facile" ? 25 : niveau.id==="moyen" ? 38 : 54;
    n = Math.min(n,Math.max(0,plafond-degatsRecus));
    if (!n) return;
    degatsRecus+=n;
  }
  etreTouche(de);
  soi.suite = 0;
  hp = Math.max(0, hp - n);
  damageTime = 0.24;
  vibrer(45);
  son(["corps1", "corps2"], { volume: 0.9 });
  effets.secousse = Math.max(effets.secousse, 0.22);
  if (hp <= 0) {
    gameover = true;
    scope(false);
    active = false;
    document.exitPointerLock?.();
    showOverlay(
      "TERMINÉ",
      bilan() +
        " Tu as repoussé " +
        Math.max(0, wave - 1) +
        " vagues et renvoyé " +
        kills +
        " rivaux. « " +
        commentateur.phrase("defaite") +
        " »",
      "REJOUER",
    );
  }
}
type Supply = {
  w: number;
  corps?: Vivant;
  pas: number;
  vu: number;
  peur: number;
  root: TransformNode;
  hp: number;
  ready: number;
  label: HTMLElement;
  anchor?: Vector3; // pies only
  home: Vector3;
};
const supplies: Supply[] = [];
/** Weapon the arrow leads to: the nearest one missing, unless the player has chosen. */
let tracked = 0,
  choisie = false;
const clues = [
  "Disponible dès le départ",
  "Cherche la marmite : elle change de place à chaque partie",
  "Cherche la caisse de saucissons : elle change de place à chaque partie",
  "Cherche la caisse de munsters : elle change de place à chaque partie",
  "Cueille les buissons bleus",
  "Abats un cochon puis ramasse le lard",
  "Repère les bonbons verts",
  "Trouve le râtelier. Clic droit ou V pour zoomer",
];
const specs = [
  "27 dégâts · Tir droit, réserve illimitée",
  "65 dégâts · Rayon 5 m, ralentit 6 s",
  "44 dégâts par passage · Traverse et revient",
  "24 à l’impact · 6 m · Poison croissant pour tous, 8 s",
  "12 dégâts · Maintiens le tir pour la rafale",
  "15 dégâts sur 7 m · Attire à 18 m pendant 8 s",
  "135 dégâts sur 5,5 m · Éclate 1,2 s après impact",
  "175 dégâts · Noyau de précision · Zoom ×4",
];
function caracteristiques(w:number) {
  if (w===0 && defi==="reserve") return Math.round(forcePatate()) + " dégâts · Stock limité";
  if (w===0 && !online) return Math.round(forcePatate()) + " dégâts · Tir droit, réserve illimitée";
  if (w===3 && talent("munster")) return specs[w].replace("6 m","9 m");
  if (w===5 && talent("lard")) return specs[w].replace("18 m","27 m");
  return specs[w];
}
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
        tessellation: leger ? 3 : 5,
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
      const berry = MeshBuilder.CreateIcoSphere(
        "Baie",
        { radius: rand(0.017, 0.0255), subdivisions: leger ? 1 : 2, flat: false },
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
  // Stems and fruit take their colour with them: the whole plant is one single piece.
  const teindre = (m: Mesh, [r, v, b]: number[]) => {
    const c = new Float32Array(m.getTotalVertices() * 4);
    for (let i = 0; i < c.length; i += 4) c.set([r, v, b, 1], i);
    m.setVerticesData("color", c);
    m.removeVerticesData("uv");
    m.material = blade;
    return m;
  };
  const plante = Mesh.MergeMeshes(
    [
      teindre(Mesh.MergeMeshes(twigs, true, true)!, stalk.diffuseColor.asArray()),
      teindre(Mesh.MergeMeshes(berries, true, true)!, fruit.diffuseColor.asArray()),
      leaves,
    ],
    true,
    true,
  )!;
  plante.name = "Myrtillier";
  plante.isVisible = false;
  plante.receiveShadows = true;
  return [plante];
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
        const c = m.getBoundingInfo().boundingBox.center.clone();
        c.y = m.getBoundingInfo().boundingBox.minimum.y;
        m.bakeTransformIntoVertices(Matrix.Translation(-c.x, -c.y, -c.z));
        m.computeWorldMatrix(true);
        return m;
      });
  }
  const grass = await read("grass_medium_01");
  bilberry = berryPlant();
  const bush = bilberry;
  /** Tufts are scanned leaf by leaf: far away, a few of them are enough. */
  const sortes = leger ? grass.filter((m) => /(large_a|mid_a|mid_c|small_a)/.test(m.name)) : grass;
  const herbes = sortes.map((m) => {
      const t = m.getTotalIndices() / 3,
        cible = (n: number) => Math.min(1, n / t);
      return peuplement.espece({
        nom: "Herbier",
        souple: "plantes",
        maille: 9,
        etages: leger
          ? [
              { jusque: 8, pieces: [eclaircir(m, cible(800), 0.5)] },
              { jusque: 34, pieces: [eclaircir(m, Math.min(0.5, cible(280)), 0.5)] },
            ]
          : [
              { jusque: 12, pieces: [version(m, 1)] },
              { jusque: 30, pieces: [eclaircir(m, cible(2600), 0.6)] },
              { jusque: 80, pieces: [eclaircir(m, Math.min(0.6, cible(700)), 0.6)] },
            ],
      });
    }),
    [plante] = bush,
    fourre = peuplement.espece({
      nom: "Fourré",
      souple: "plantes",
      maille: 9,
      etages: [
        { jusque: leger ? 7 : 16, pieces: [version(plante, 1)] },
        { jusque: leger ? 16 : 40, pieces: [eclaircir(plante, 0.5)] },
        { jusque: leger ? 45 : 90, pieces: [eclaircir(plante, 0.25)] },
      ],
      ombre: [eclaircir(plante, leger ? 0.2 : 0.6)],
    });
  for (const m of grass) m.setEnabled(false);
  for (const [list, n] of [
    [sortes, software ? 180 : sobre ? 520 : 2300],
    [bush, software ? 12 : sobre ? 40 : 130],
  ] as const) {
    for (let i = 0; i < n; i++) {
      if (essouffle()) await souffler();
      const a = rng(0, Math.PI * 2),
        r = rng(4, list === sortes ? 46 : 62),
        x = r * Math.sin(a),
        z = r * Math.cos(a) - 3;
      if (
        blocked(x, z, 0.6) ||
        Math.abs(x - trail(z)) < 1.6 ||
        (mill && Math.abs(z - 4) < 4.4) ||
        (meadow && Math.abs(x) < 6 && z > 6 && z < 16) ||
        batie(x, z) ||
        level.tartes.some(([u, v]) => Math.hypot(x - u, z - v) < 1)
      )
        continue;
      const extent =
        list === sortes ? rng(0.11, 0.38) : rng(0.3, mountain ? 0.55 : 0.8);
      const src = list[i % list.length];
      (list === sortes ? herbes[i % list.length] : fourre)(
        x,
        terrain(x, z) - 0.023,
        z,
        extent / Math.max(0.05, list === sortes ? src.getBoundingInfo().boundingBox.maximum.y : 0.9),
        a * 3.1,
      );
    }
  }
}
/** How far from the centre weapons may be on a map without a fence. */
const ETENDUE = grande ? 72 : 34;
/** Walking distance between two of them, at least. */
const ESPACE = grande ? 11 : 5.5;
/**
 * A place for a weapon, anywhere on the map: nobody knows it in advance. Pies stay around
 * their usual spot (`anchor`), since a wounded player has no time to search.
 */
function chooseHome(w: number, anchor?: Vector3, self?: Supply) {
  const { x: cx, z: cz, r } = level.enclos ?? { x: 0, z: 0, r: ETENDUE };
  let secours: Vector3 | undefined;
  for (let k = 0; k < 400; k++) {
    const a = rng(0, Math.PI * 2),
      // As many per square metre near the edge as in the middle.
      d = anchor ? rng(0.55, 4) : Math.sqrt(rng(0, 1)) * r,
      x = (anchor?.x ?? cx) + Math.sin(a) * d,
      z = (anchor?.z ?? cz) + Math.cos(a) * d;
    if (
      blocked(x, z, w === 5 ? 1.46 : 0.75) ||
      (accesPret && !Number.isFinite(acces.distance(x, z))) ||
      !dedans(x, z, 2.2) ||
      (mill && Math.abs(z - 4) < 5.35) ||
      Math.hypot(x, z + 7) < (anchor ? 3 : 8) ||
      depart(x, z) ||
      (Math.abs(x) < (w === 5 ? 1.6 : 0.9) && z < 8 && z > -8)
    )
      continue;
    const libre = (ecart: number, lot = (_: Supply) => true) =>
      !supplies.some((s) => s !== self && lot(s) && Math.hypot(s.home.x - x, s.home.z - z) < ecart);
    if (!libre(2.7)) continue;
    const lieu = V(x, walk(x, z), z);
    // Boulders are wider than what stops a walker: nothing may lie inside one.
    if (
      [0, 0.6, -0.6].some((u) =>
        [0, 0.6, -0.6].some((v) => wallHit(lieu.add(V(u, 1.68, v)), lieu.add(V(0, 0.4, 0))) !== Infinity),
      )
    )
      continue;
    if (anchor) return lieu;
    secours ??= lieu;
    if (
      libre(ESPACE) &&
      libre(grande ? 26 : 15, (s) => s.w === w) &&
      // Neither under the low branches of a fir nor under somebody's nose.
      !troncs.some(([u, v]) => Math.hypot(u - x, v - z) < 2.4) &&
      loinDe(x, z) > 9 &&
      (!self || Math.hypot(self.home.x - x, self.home.z - z) > 10)
    )
      return lieu;
  }
  return secours ?? anchor?.clone() ?? V(cx, walk(cx, cz), cz);
}
// A single flood fill per piece of bacon, shared by every attracted rival.
function scentField(pos: Vector3) {
  const portee = talent("lard") ? 27 : 18,
    c = Math.ceil(portee/.7)+4,
    h = 0.7,
    n = 2*c+1,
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
    if (Math.hypot(from.x - pos.x, from.z - pos.z) > portee) return;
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
function libererPorc(s: Supply) {
  if (!s.corps) return;
  for (const m of s.corps.ombres) shadow.removeShadowCaster(m);
  s.corps.dispose();
  s.corps = undefined;
}
function model(s: Supply) {
  const { root: t, w } = s;
  for (const node of t.getChildren())
    if (node.name === "Support") node.dispose();
  // A felled pig stays where it dropped until its bacon is collected.
  if (s.corps && !s.hp && w === 5) {
    s.corps.tomber(walk);
    return;
  }
  libererPorc(s);
  for (const m of t.getChildMeshes()) {
    shadow.removeShadowCaster(m);
    m.dispose();
  }
  shade(t, w === 5 ? 1.6 : 1.9, 1.3);
  if (w !== 4 && w !== 5)
    for (const source of caisse) {
      const m = source.createInstance("Caisse");
      m.parent = t;
      m.isVisible = true;
      m.isPickable = false;
      if (w >= 6) m.scaling.set(1.14, 0.9, 0.74);
      if (source.name === "Silhouette") {
        m.layerMask = 0;
        shadow.addShadowCaster(m);
      }
    }
  if (w >= 6) {
    const mount = new TransformNode("Support", scene);
    mount.parent = t;
    mount.position.y = 0.73;
    if (w === 6) {
      vivre(6, mount, true);
      mount.scaling.setAll(1.65);
    }
    if (w === 7) {
      vivre(7, mount, true);
      mount.rotation.y = Math.PI / 2;
      mount.position.x = -0.29;
    }
    if (w === 8) {
      for (const source of tarte) {
        const m = source.createInstance("Tarte aux brimbelles");
        m.parent = mount;
        m.position.y = -0.12;
        m.isVisible = true;
        m.isPickable = false;
      }
      if (!croix || croix.getScene() !== scene) {
        const vert = material("Soin", "#6eff83");
        croix = Mesh.MergeMeshes([-1, 1].map((i) => box("Croix", i < 0 ? 0.17 : 0.05, i > 0 ? 0.17 : 0.05, 0.024, 0, 0, 0, vert)), true)!;
        croix.name = "Croix";
        croix.isVisible = false;
      }
      const c = croix.createInstance("Croix");
      c.isVisible = true;
      c.parent = mount;
      c.position.y = 0.3;
    }
    figer(s);
    return;
  }
  if (w === 5) {
    t.rotation.x = t.rotation.z = 0;
    s.corps = new Vivant("porc", t, scene);
    for (const m of s.corps.ombres) shadow.addShadowCaster(m);
    if (!s.hp) s.corps.tomber(walk, true);
  } else if (w === 4) {
    for (const src of bilberry) {
      const plant = src.createInstance("Myrtillier");
      plant.parent = t;
      plant.isVisible = true;
      plant.rotation.y = s.home.x;
      shadow.addShadowCaster(plant);
    }
  } else {
    // Set the provisions down on the lid.
    for (const x of w === 2 ? [-0.27, 0, 0.27] : [0]) {
      const pose = vivre(w, t, true);
      pose.position.set(x, [0, 0.81, 0.735, 0.765][w], 0);
      pose.rotation.set(w === 2 ? Math.PI / 2 : 0, 0.3, 0);
      pose.scaling.setAll(w === 2 ? 0.95 : 1.35);
      if (!leger) for (const m of pose.getChildMeshes()) shadow.addShadowCaster(m);
    }
  }
  figer(s);
}
let croix: Mesh | undefined;
/** A crate does not move: its place is worked out once. */
function figer({ root, w }: Supply) {
  if (w === 5) return;
  root.computeWorldMatrix(true);
  for (const n of root.getDescendants()) (n as TransformNode).unfreezeWorldMatrix?.();
  for (const n of root.getDescendants()) (n as TransformNode).computeWorldMatrix?.(true);
  for (const n of root.getDescendants()) (n as TransformNode).freezeWorldMatrix?.();
}
function darkMeat() {
  return material("viande", "#a3453d");
}
function resetSupplies() {
  for (const s of supplies) {
    libererPorc(s);
    s.root.dispose();
    s.label.remove();
  }
  supplies.length = 0;
  for (const l of labels.values()) l.el.remove();
  labels.clear();
  tracked = 0;
  choisie = false;
  resultUntil = hitTime = damageTime = 0;
  for (const [w, x, z] of [...provisions.map((w) => [w]), ...level.tartes.map(([x, z]) => [8, x, z])] as [number, number?, number?][]) {
    const root = new TransformNode(w === 5 ? "Cochon" : "Récolte", scene),
      label = document.createElement("div");
    label.className = "pin";
    $("hud").append(label);
    const anchor = w === 8 && x !== undefined ? V(x, walk(x, z!), z!) : undefined,
      home = chooseHome(w, anchor);
    root.position.copyFrom(home);
    const s: Supply = {
      root,
      anchor,
      label,
      w,
      hp: w === 5 ? 52 : 0,
      ready: 0,
      home,
      pas: rng(0, 6),
      vu: 0,
      peur: 0,
    };
    supplies.push(s);
    model(s);
  }
}
function pigHit(a: Vector3, b: Vector3, p: Supply, r: number) {
  const o = p.root.position;
  const rot = versLui(p.root);
  return entry(
    Vector3.TransformCoordinates(a.subtract(o), rot),
    Vector3.TransformCoordinates(b.subtract(o), rot),
    { min: V(-0.28, 0, -0.68), max: V(0.28, 0.87, 0.9) },
    r,
  );
}
function hurtPig(s: Supply, n: number) {
  s.hp = Math.max(0, s.hp - n);
  feedback(s.root, s.hp, n, true);
  s.corps?.toucher(n);
  crier("porc", s.hp ? "mal" : "fin", s.root.position);
  s.peur = elapsed + 3.2;
  if (!s.hp) {
    model(s);
    tracked = 5;
    choisie = true;
  }
}
function track(w: number) {
  tracked = w;
  choisie = true;
  notify(clues[w]);
}
function gather() {
  const visibles: { x:number; y:number; s:Supply; dist:number }[] = [];
  let pie = Infinity,
    angle = 0;
  const pos = cam.position;
  let nearest: Supply | undefined,
    best = Infinity,
    /** Nearest place of each kind of weapon. */
    pres: number[] = [];
  for (const s of supplies) {
    const { w, label, root } = s;
    if (guest ? s.ready : s.ready > elapsed) {
      cacher(label);
      continue;
    }
    if (s.ready) {
      s.ready = 0;
      s.home = chooseHome(w, s.anchor, s); // never twice in the same place
      root.setEnabled(true);
      root.position.copyFrom(s.home);
      s.hp = w === 5 ? 52 : 0;
      model(s);
    }
    if (s.hp && !guest) {
      // Root about, amble a few steps, and bolt when hit.
      const dt = clamp(elapsed - s.vu, 0, 0.1);
      s.vu = elapsed;
      const flane = clamp(0.62 + 1.5 * Math.sin(elapsed * 0.37 + s.home.x), 0, 1);
      s.pas += dt * (s.peur > elapsed ? 3.1 : 0.72 * flane);
      const dx = 0.9 * Math.cos(s.pas),
        dz = -0.69 * Math.sin(s.pas);
      root.position.x = s.home.x + 0.9 * Math.sin(s.pas);
      root.position.z = s.home.z + 0.69 * Math.cos(s.pas);
      root.rotation.y = Math.atan2(dx, dz);
      root.position.y = walk(root.position.x, root.position.z);
    }
    if (s.hp && Math.random() < 0.0022) crier("porc", "repos", root.position, 0.7);
    const p = root.position,
      dist = Math.hypot(pos.x - p.x, pos.z - p.z);
    if (
      !guest &&
      hp > 0 &&
      !s.hp &&
      dist < 1.6 &&
      (w === 8 ? hp < pvMax() : ammo[w] < data[w].count) &&
      wallHit(pos, p.add(V(0, 0.65, 0))) === Infinity
    ) {
      if (w === 8) {
        const heal = Math.min(35, pvMax() - hp);
        hp += heal;
        notify("Tarte aux brimbelles · +" + heal + " PV");
        son("tarte");
        root.setEnabled(false);
        s.ready = elapsed + 30;
        continue;
      }
      ammo[w] = data[w].count;
      root.setEnabled(false);
      s.ready = elapsed + (w === 5 ? 35 : 25);
      equiper(w);
      notify(ramassage(w));
      son("ramasse");
      if (tracked === w) choisie = false;
      continue;
    }
    if (online && !guest && !s.hp) {
      const j = autres().find(
        (j) =>
          j.hp > 0 &&
          Math.hypot(j.pos.x - p.x, j.pos.z - p.z) < 1.6 &&
          (w === 8 ? j.hp < pvMax() : j.stock[w] < data[w].count) &&
          wallHit(j.pos, p.add(V(0, 0.65, 0))) === Infinity,
      );
      if (j) {
        const heal = Math.min(35, 100 - j.hp);
        if (w === 8) j.hp += heal;
        else j.stock[w] = data[w].count;
        root.setEnabled(false);
        s.ready = elapsed + (w === 8 ? 30 : w === 5 ? 35 : 25);
        sendTo(j.place, { t: "take", w, heal });
        continue;
      }
    }
    if (w === 8 && dist < pie) {
      pie = dist;
      angle = Math.atan2(p.x - pos.x, p.z - pos.z) - yaw;
    }
    if (w !== 8) pres[w] = Math.min(pres[w] ?? Infinity, dist + (s.hp ? 15 : 0));
    if (w === tracked && dist + (s.hp ? 15 : 0) < best) {
      nearest = s;
      best = dist + (s.hp ? 15 : 0);
    }
    if (dist >= (mobile ? 8 : 16) && w !== tracked) {
      cacher(label);
      continue;
    }
    const top = p.add(V(0, s.hp ? 1.36 : w === 5 ? 0.72 : 1.32, 0));
    const ou =
      !(labels.has(root) && labels.get(root)!.until > elapsed) && project(top);
    if (
      !ou ||
      ou.y > ecran.h - (ecran.l < 600 ? 155 : 110) ||
      ou.y < 85 ||
      ou.x < 55 ||
      ou.x > ecran.l - 55 ||
      wallHit(pos, top) !== Infinity
    )
      cacher(label);
    else {
      const nom =
        (s.hp ? "🐖 Cochon" : w === 8 ? "🥧 +35 PV" : data[w].icon + " " + data[w].short) +
        " · " +
        Math.ceil(dist) +
        " m";
      if (label.textContent !== nom) label.textContent = nom;
      if (label.classList.contains("tracked") !== (w === tracked)) label.classList.toggle("tracked");
      placerEn(label, ou);
      visibles.push({ x:ou.x, y:ou.y, s, dist });
    }
  }
  if (!choisie) {
    const but = pres
      .map((d, w) => ({ d, w }))
      .filter(({ w }) => !ammo[w])
      .sort((a, b) => a.d - b.d)[0];
    // A little reluctance, or the arrow would hesitate halfway between two of them.
    if (!but) tracked = 0;
    else if (ammo[tracked] || but.d < (pres[tracked] ?? Infinity) - 3) {
      tracked = but.w;
      if (nearest?.w !== tracked) nearest = undefined;
    }
  }
  // Reserve space for the requested item before filling the field with nearer labels.
  visibles.sort((a,b) => Number(b.s === nearest) - Number(a.s === nearest) || a.dist - b.dist);
  const gardes: typeof visibles = [];
  for (const v of visibles) {
    if ((nearest && v.s !== nearest && v.s.w === nearest.w) ||
        gardes.length >= (tactile ? 1 : 4) || gardes.some(q => q.s.w === v.s.w ||
        (Math.abs(q.x-v.x)<145 && Math.abs(q.y-v.y)<35))) cacher(v.s.label);
    else gardes.push(v);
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
  } else if (choisie) msg = data[tracked].short + " · repousse en cours";
  $("guide").textContent = msg;
  cacher($("guide"), !msg || !!nearest && !nearest.label.hidden ||
    (tactile && !choisie && (best > 16 || gardes.length > 0)));
  cacher($("heal"), gardes.some(v => v.s.w === 8) || (tactile && hp > 60));
  $("heal").textContent =
    hp < pvMax()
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
        caracteristiques(i) +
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
/** The tiles let the light through between them: a sealed ceiling, seen by the sun alone. */
function etancher() {
  const m = new StandardMaterial("Étanchéité", scene);
  m.disableColorWrite = m.disableDepthWrite = true;
  m.backFaceCulling = false;
  const dalles = solids
    .filter((s) => s.min.y > walk((s.min.x + s.max.x) / 2, (s.min.z + s.max.z) / 2) + 2.1 && s.max.y - s.min.y < 0.5)
    .map((s) => {
      const b = MeshBuilder.CreateBox(
        "Étanchéité",
        {
          width: s.max.x - s.min.x + 0.02,
          depth: s.max.z - s.min.z + 0.02,
          height: 0.12,
        },
        scene,
      );
      b.position.set((s.min.x + s.max.x) / 2, s.min.y + 0.06, (s.min.z + s.max.z) / 2);
      return b;
    });
  if (!dalles.length) return;
  const toit = Mesh.MergeMeshes(dalles, true, true)!;
  toit.name = "Étanchéité";
  toit.material = m;
  toit.isPickable = false;
  toit.freezeWorldMatrix();
  shadow.addShadowCaster(toit);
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
/** Written only when it changes: otherwise the page is laid out again at every frame. */
function cacher(el: HTMLElement, oui = true) {
  if (el.hidden !== oui) el.hidden = oui;
}
function placerEn(el: HTMLElement, p: Vector3) {
  // Moved by the graphics card alone, without any layout.
  el.style.translate = p.x.toFixed(1) + "px " + p.y.toFixed(1) + "px";
  cacher(el, false);
}
/** Where a point of the world shows on the page, if it does. */
function project(v: Vector3) {
  const p = Vector3.Project(
    v,
    Matrix.IdentityReadOnly,
    scene.getTransformMatrix(),
    cam.viewport.toGlobal(ecran.l, ecran.h),
  );
  const show =
    p.z > 0 &&
    p.z < 1 &&
    p.x > 0 &&
    p.x < ecran.l &&
    p.y > 0 &&
    p.y < ecran.h;
  return show ? p : undefined;
}
const labels = new Map<
  TransformNode,
  { el: HTMLElement; until: number; max: number }
>();
function feedback(
  root: TransformNode,
  life: number,
  n: number,
  pig = false,
  partie: Partie = "corps",
  max = life + n,
  boss = false,
) {
  if (origine !== moi) {
    sendTo(origine, { t: "hit", life, n, z: partie, ...(pig ? {} : { r: 1, b: boss }) });
    return;
  }
  const dead = life <= 0;
  if (dead && !pig) commenter({ tete: partie === "tete", boss, pv: hp });
  hitTime = 0.32;
  const tete = partie === "tete";
  const color = dead ? "#ff5350" : tete ? "#ffd654" : "#ffffff";
  $("hitmarker").classList.toggle("tete", tete);
  $("hitmarker").style.color = color;
  if (tactile && elapsed >= vibrationApres) {
    vibrer(dead ? 26 : tete ? 18 : 9);
    vibrationApres = elapsed + .14;
  }
  ecrire("result").texte = dead
    ? pig
      ? "LARD À RAMASSER"
      : // The points already say who, and how; one text is enough on a small screen.
        tactile
        ? ""
        : "ÉLIMINÉ"
    : (tete ? "TÊTE ! " : partie === "membres" ? "Jambe · " : "") +
      "−" +
      n +
      " PV  ·  " +
      life +
      " PV restants";
  $("result").style.color = color;
  resultUntil = elapsed + 0.9;
  if (tete) son(["tete1", "tete2"], { volume: 0.9 });
  let bar = labels.get(root);
  if (!bar) {
    const el = document.createElement("div");
    el.className = "life";
    $("hud").append(el);
    bar = { el, until: 0, max };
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
  const delai = mobile && regulateur.cran < 5 ? .065 : .04;
  if (elapsed - calculatedAt < delai && previousWeapon === weapon) return;
  previousWeapon = weapon;
  calculatedAt = elapsed;
  const start = cam.position.clone(),
    v = cam.getForwardRay().direction.scale(w.speed);
  v.y += 3;
  let a = start,
    montrer: Vector3 | undefined;
  for (let i = 1; i <= 100; i++) {
    const t = i * 0.05,
      b = start.add(v.scale(t));
    b.y -= 4.905 * t * (t + 1 / 60);
    const f = Math.min(wallHit(a, b, 0.11), floorHit(a, b, 0.11, terrain));
    if (f <= 1) {
      const p = Vector3.Lerp(a, b, f);
      el.textContent = "◎ " + Math.round(Vector3.Distance(start, p)) + " m";
      montrer = project(p);
      break;
    }
    a = b;
  }
  if (montrer) placerEn(el, montrer);
  else cacher(el);
}
function markers() {
  landing();
  if (elapsed >= ficheFin) cacher($("ficheArme"));
  if (elapsed > resultUntil) ecrire("result").texte = "";
  for (const [root, b] of labels) {
    if (root.isDisposed()) {
      b.el.remove();
      labels.delete(root);
      continue;
    }
    if (b.until <= elapsed) {
      cacher(b.el);
      continue;
    }
    const top = root.position.add(
      V(
        0,
        ({ Cochon: 1.2, Chamois: 1.8, Cerf: 2.4, Lynx: 1.2, Sanglier: 1.4, "Grand tétras": 1.1 } as Record<string, number>)[root.name] ?? 2.17,
        0,
      ),
    );
    const ou = project(top);
    if (ou && wallHit(cam.position, top) === Infinity) placerEn(b.el, ou);
    else cacher(b.el);
  }
}
/** Matter and outward normal where a throw has just been stopped. */
function surface(p: Vector3, solMin: boolean): { n: Vector3; m: Matiere } {
  if (solMin) {
    const e = 0.4,
      n = V(
        terrain(p.x - e, p.z) - terrain(p.x + e, p.z),
        2 * e,
        terrain(p.x, p.z - e) - terrain(p.x, p.z + e),
      ).normalize();
    return {
      n,
      m:
        mill && Math.abs(p.z - 4) < 4.6 && !bridge(p.x, p.z)
          ? "eau"
          : (meadow && Math.abs(p.x) < 5.5 && p.z > 7 && p.z < 15) || bridge(p.x, p.z)
            ? "bois"
            : "terre",
    };
  }
  let n = V(0, 1, 0),
    m: Matiere = "bois",
    d = 0.6;
  for (const s of solids) {
    const g = 0.35;
    if (
      p.x < s.min.x - g || p.x > s.max.x + g ||
      p.y < s.min.y - g || p.y > s.max.y + g ||
      p.z < s.min.z - g || p.z > s.max.z + g
    )
      continue;
    for (const [e, u] of [
      [Math.abs(p.x - s.min.x), V(-1, 0, 0)],
      [Math.abs(p.x - s.max.x), V(1, 0, 0)],
      [Math.abs(p.y - s.max.y), V(0, 1, 0)],
      [Math.abs(p.y - s.min.y), V(0, -1, 0)],
      [Math.abs(p.z - s.min.z), V(0, 0, -1)],
      [Math.abs(p.z - s.max.z), V(0, 0, 1)],
    ] as [number, Vector3][])
      if (e < d) {
        d = e;
        n = u;
        m = s.m ?? "bois";
      }
  }
  return { n, m };
}
/** What does not move, and can be stained. Listed once the world is there. */
let parois: Parois | undefined;
function listerDecor() {
  const mobiles = new Set<unknown>(supplies.map((s) => s.root));
  const bouge = (m: { parent: unknown } | null): boolean =>
    !!m && (mobiles.has(m) || m === cam || (m as TransformNode).name === "Corps" || bouge(m.parent as { parent: unknown } | null));
  return scene.meshes.filter(
    (m) =>
      m.isEnabled() &&
      m.isVisible &&
      !m.skeleton &&
      !m.hasThinInstances &&
      // Plants and boulders answer for themselves, copy by copy.
      !m.doNotSyncBoundingInfo &&
      m.getTotalIndices() > 0 &&
      m.getTotalIndices() < 240000 &&
      !m.infiniteDistance &&
      !/herbe|grass|ciel|sky|eau|feuill|aiguilles|fétuque|brimbelles|sol\b|ground|terrain|tache|marque|débris/i.test(m.name + " " + m.material?.name) &&
      !bouge(m),
  );
}
/** Leaves its mark on whatever stands there. */
function salir(p: Vector3, n: Vector3, m: Matiere, w: number, dir = n.scale(-1)) {
  if (m === "eau" || m === "corps") return;
  if (n.y > 0.85 && p.y < terrain(p.x, p.z) + 0.25) return effets.tacher(p, n, w);
  // The real surface behind the rough boxes that stop a throw.
  parois ??= new Parois(scene, listerDecor(), (p, r) => peuplement.autour(p, r));
  const d = dir.normalizeToNew(),
    // Grazing a round trunk, the throw itself goes past: then straight in.
    s = parois.toucher(p.subtract(d.scale(0.7)), d, 2.4) ?? parois.toucher(p.add(n.scale(0.4)), n.scale(-1), 1.4);
  const support = s && parois.decouper(s.p, s.n, 0.6);
  if (support) effets.tacher(s.p, s.n, w, support);
}
/** A shot to the head takes the hat with it. The King keeps his crown to the end. */
function decoiffer(e: Enemy | undefined, dir?: Vector3) {
  if (!e || (dir && e.boss)) return;
  coiffes.envoler(e.corps, dir);
}
function heurter(p: Vector3, n: Vector3, m: Matiere, w: number, tete = false, dir?: Vector3) {
  effets.impact(p, n, m, w, w === 7);
  salir(p, n, m, w, dir);
  if (m === "eau") son("eau", { p, volume: 1.1 });
  else son([m + "1", m + "2"], { p, volume: w === 7 ? 1.2 : w === 4 ? 0.35 : 0.85 });
  if (w < 2 || w === 3 || w === 4)
    son(["ecrase1", "ecrase2"], { p, volume: w === 4 ? 0.25 : 0.7 });
  if (tete) son(["tete1", "tete2"], { p, volume: 0.6 });
}
/** Rotation from the world to a creature, which may be tilted by the slope. */
const versLui = ({ rotation: r }: { rotation: Vector3 }) =>
  Matrix.RotationYawPitchRoll(r.y, r.x, r.z).transpose();
/** First box met by a segment, in the creature's own axes. */
function percuter(a: Vector3, b: Vector3, e: Enemy, r: number, avant = 0) {
  // `avant`: seconds to go back, to what the thrower was seeing.
  const q = avant ? e.piste?.lire(elapsed - avant) : undefined,
    o = q ? V(q.x, q.y, q.z) : e.root.position,
    k = taille(e),
    rot = versLui(q ? { rotation: V(e.root.rotation.x, q.cap, e.root.rotation.z) } : e.root);
  const de = Vector3.TransformCoordinates(a.subtract(o), rot),
    vers = Vector3.TransformCoordinates(b.subtract(o), rot);
  let t = Infinity,
    partie: Partie = "corps",
    tete = Infinity,
    epaules = 0;
  for (const [z, x0, y0, z0, x1, y1, z1] of fiches[e.kind].boites as Boite[]) {
    // A miniature's big head swells from the neck.
    const g = z === "tete" && e.mini ? MIGNON.tete : 1,
      cz = (z0 + z1) / 2;
    const u = entry(
      de,
      vers,
      {
        min: V(x0 * k * g, y0 * k, (cz + (z0 - cz) * g) * k),
        max: V(x1 * k * g, (y0 + (y1 - y0) * g) * k, (cz + (z1 - cz) * g) * k),
      },
      r * (z === "tete" ? 0.6 : 1),
    );
    if (z === "tete") tete = u;
    if (z === "corps") epaules = y1 * k;
    if (u < t || (u === t && z === "tete" && u < Infinity)) {
      t = u;
      partie = z;
    }
  }
  // The width of the shot must not turn a hit in the face into a body hit.
  if (partie === "corps" && tete <= 1 && de.y + (vers.y - de.y) * t > epaules)
    partie = "tete";
  return { t, partie };
}
/** Guest: hits seen here, whose number is still on its way. */
let pressenties: number[] = [];
/** Guest: the hit is felt at once; the damage comes with the host's answer. */
function pressentir(e?: Enemy, partie: Partie = "corps") {
  pressenties = pressenties.filter((t) => elapsed - t < 1);
  pressenties.push(elapsed);
  hitTime = 0.32;
  const tete = partie === "tete";
  $("hitmarker").classList.toggle("tete", tete);
  $("hitmarker").style.color = tete ? "#ffd654" : "#ffffff";
  if (tete) son(["tete1", "tete2"]);
  if (!e) return;
  e.promis = elapsed;
  e.corps.toucher(12, Math.random() < 0.5 ? -1 : 1);
}
function advance(p: Projectile, dt: number) {
  origine = p.tireur;
  p.t += dt;
  const m = p.mesh,
    d = data[p.w],
    pos = joueur(p.tireur)?.pos ?? p.from;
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
    r = p.w === 7 ? 0.029 : p.w === 4 ? 0.055 : p.w === 2 ? 0.14 : m.name==="Meule" ? .16 : 0.11;
  if (d.radius && Vector3.DistanceSquared(p.from, b) > 0.1)
    m.getChildMeshes().forEach((x) => (x.isVisible = true));
  const auSol = floorHit(a, b, r, terrain),
    auMur = wallHit(a, b, r),
    block = Math.min(auSol, auMur);
  const hits: {
    t: number;
    e?: Enemy;
    partie?: Partie;
    pig?: Supply;
    player?: Joueur;
    catch?: boolean;
  }[] = [];
  if (!online && p.w === 2) for (const z of zones) {
    if (z.kind !== 6 || z.time <= 0) continue;
    const ab = b.subtract(a);
    const t = clamp(Vector3.Dot(z.pos.subtract(a),ab)/Math.max(.0001,ab.lengthSquared()),0,1);
    const q = Vector3.Lerp(a,b,t);
    if (t < block && Vector3.Distance(q,z.pos) < 2 && wallHit(q,z.pos) === Infinity) {
      z.time = 0;
      recette(4);
    }
  }
  if (!p.tagged && (p.hostile || versus))
    for (const j of joueurs) {
      if (!j.hp || (!p.hostile && !adverse(p.tireur, j))) continue;
      hits.push({
        t: body(
          a,
          b,
          p.hostile ? pieds(j) : montre(j, p.recul),
          r,
          j.bas ? 1.25 : 1.9,
        ),
        player: j,
      });
    }
  if (!p.hostile) {
    if (p.returning)
      hits.push({
        t: body(a, b, pos.subtract(V(0, 0.4, 0)), 0.28, 0.8),
        catch: true,
      });
    for (const e of enemies)
      if (!p.hit.has(e))
        hits.push({ ...percuter(a, b, e, r, p.recul), e });
    for (const pig of supplies)
      if (pig.hp > 0 && !p.hit.has(pig))
        hits.push({ t: pigHit(a, b, pig, r), pig });
  }
  for (const hit of hits.filter((h) => h.t < block).sort((a, b) => a.t - b.t)) {
    const at = Vector3.Lerp(a, b, hit.t);
    if (hit.catch) {
      if (!p.bis && talent("retour")) {
        p.bis = true;
        p.t = 0;
        p.returning = false;
        p.hit.clear();
        p.vel = trajectoire(2).scale(22);
        p.last = pos.clone();
        m.position.copyFrom(pos);
        return;
      }
      removeProjectile(p);
      return;
    }
    // One throw, one hit, whatever it goes through.
    if (!p.hostile && !p.fictif && !d.radius && !p.compte) {
      p.compte = true;
      const q = joueur(p.tireur);
      if (q) q.bilan.touches++;
    }
    const n = a.subtract(b).normalize();
    if (hit.player !== soi)
      heurter(at, n, "corps", p.w, hit.partie === "tete");
    if (hit.partie === "tete") decoiffer(hit.e, n.scale(-1));
    if (p.fictif) {
      if (hit.e) p.hit.add(hit.e);
      if (hit.pig) p.hit.add(hit.pig);
      if (hit.player) p.tagged = true;
      if (d.radius) zone(at, p.w, moi, p.n, true);
      else pressentir(hit.e, hit.partie);
      if (p.w === 2) continue;
      removeProjectile(p);
      return;
    }
    if (online)
      send({ t: "impact", p: at.asArray(), n: n.asArray(), m: "corps", w: p.w, a: p.hostile ? -1 : p.tireur, e: hit.partie === "tete" ? hit.e?.root.uniqueId : undefined });
    if (p.hostile)
      hurt(hit.player!, Math.round((5 + wave) * niveau.degats), -1, p.from);
    else if (d.radius) zone(at, p.w, p.tireur, p.n);
    else if (hit.player) {
      p.tagged = true;
      duelHit(hit.player, d.damage, p.tireur);
    } else if (hit.e) {
      p.hit.add(hit.e);
      const cible = hit.e, pos = cible.root.position;
      let force = p.w === 0 ? forcePatate() : d.damage;
      if (!online && (p.w === 7 || p.w === 4)) {
        const zone = zones.find(z => z.kind === (p.w === 7 ? 1 : 3) &&
          Vector3.Distance(z.pos,pos) <= z.radius && wallHit(z.pos.add(V(0,.35,0)),at) === Infinity);
        if (zone && p.w === 7) { force *= 1.5; recette(2); }
        if (zone && p.w === 4) {
          let propage = false;
          for (const autre of [...enemies]) {
            if (autre === cible || Vector3.Distance(pos,autre.root.position)>5 ||
                wallHit(at,autre.root.position.add(V(0,.9,0))) !== Infinity) continue;
            autre.slow = autre.contamine = 2;
            damageEnemy(autre,8,"corps",false);
            propage = true;
          }
          if (propage) recette(3);
        }
      }
      if (cible.protection?.isEnabled() && hit.partie === "corps") {
        const d = p.from.subtract(pos), cap = cible.root.rotation.y;
        if (d.x*Math.sin(cap) + d.z*Math.cos(cap) > 0) {
          force *= .14;
          son("bois1",{p:at,volume:.7,repos:.25});
        }
      }
      damageEnemy(cible, force, hit.partie);
      if (p.w === 7 && talent("perce") && p.hit.size < 3) continue;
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
    const { n, m } = surface(at, auSol <= auMur);
    heurter(at, n, m, p.w, false, b.subtract(a));
    if (online && !guest)
      send({ t: "impact", p: at.asArray(), n: n.asArray(), m, w: p.w, a: p.hostile ? -1 : p.tireur });
    if (p.w === 4 && !p.ricochet && talent("rebond")) {
      p.ricochet = true;
      p.vel.subtractInPlace(n.scale(2*Vector3.Dot(p.vel,n)));
      p.last = at.add(p.vel.clone().normalize().scale(.12));
      p.mesh.position.copyFrom(p.last);
      return;
    }
    if (!p.hostile && d.radius) zone(at, p.w, p.tireur, p.n, p.fictif);
    removeProjectile(p);
    return;
  }
  if (p.t > 5) {
    removeProjectile(p);
    return;
  }
  p.last = b;
}
// ---- Players ---------------------------------------------------------------
/** What each has done, for the table at the end. Kept by the host. */
type Bilan = {
  elims: number;
  morts: number;
  degats: number;
  touches: number;
  tetes: number;
  serie: number;
};
const vierge = (): Bilan => ({ elims: 0, morts: 0, degats: 0, touches: 0, tetes: 0, serie: 0 });
/** One seat in the game. Ours reads and writes the game's own variables. */
type Joueur = {
  place: number;
  camp: number;
  nom: string;
  pos: Vector3; // eyes
  yaw: number;
  bas: boolean;
  tirs: number;
  hp: number;
  retour: number; // seconds before coming back
  exposition: number; // seconds spent in munster
  repos: number; // before the next throw is accepted
  stock: number[];
  vie: number; // a pose sent before the last return is out of date
  agresseur: number;
  quand: number;
  elims: number;
  vus?: number; // throws already seen, and when the last one was
  bruit?: number;
  suite?: number; // rivals knocked out in quick succession
  chute?: number; // when the last of them fell
  bilan: Bilan;
  /** Places received, on the clock of whoever sent them. */
  piste: Piste;
  horloge: Horloge;
  /** Host: where the others have seen him, on our clock. */
  trace: Piste;
  /** Host: their clock in the last message, sent back to them to time the way. */
  echo: number;
  avatar?: Enemy;
  tag?: HTMLElement;
};
let lancers = 0,
  respawn = 0,
  lastSent = -1,
  /** Seat of whoever threw what is being resolved: the feedback is theirs. */
  origine = 0;
const soi: Joueur = {
  place: 0,
  camp: 0,
  nom: "Toi",
  get pos() {
    return cam.position;
  },
  get yaw() {
    return yaw;
  },
  set yaw(v) {
    yaw = v;
  },
  get bas() {
    return keys.has("control");
  },
  get tirs() {
    return lancers;
  },
  get hp() {
    return hp;
  },
  set hp(v) {
    hp = v;
  },
  get retour() {
    return respawn;
  },
  set retour(v) {
    respawn = v;
  },
  get exposition() {
    return exposure;
  },
  set exposition(v) {
    exposure = v;
  },
  repos: 0,
  stock: [],
  vie: 0,
  agresseur: -1,
  quand: -99,
  elims: 0,
  bilan: vierge(),
  piste: new Piste(),
  horloge: new Horloge(),
  trace: new Piste(),
  echo: 0,
};
let joueurs: Joueur[] = [soi];
/** Guest: the host's clock, the way there and back in seconds. */
let horloge = new Horloge(),
  retard = 0;
const ici = () => performance.now() / 1000;
const yeux = (j: Joueur) => (j.bas ? 1.05 : 1.68);
const pieds = (j: Joueur) => V(j.pos.x, j.pos.y - yeux(j), j.pos.z);
/** Where a player is seen standing, `avant` seconds ago. Shots are judged on that. */
function montre(j: Joueur, avant = 0) {
  const q = avant ? j.trace.lire(elapsed - avant) : undefined;
  return q ? V(q.x, q.y, q.z) : j === soi || !j.avatar ? pieds(j) : j.avatar.root.position;
}
const autres = () => joueurs.filter((j) => j !== soi);
const joueur = (place: number) => joueurs.find((j) => j.place === place);
/** May this seat hurt that player? */
const adverse = (place: number, j: Joueur) =>
  versus && place !== j.place && joueur(place)?.camp !== j.camp;
const teinteDe = (j: Joueur) => camps[versus ? j.camp : j.place];
const ghosts = new Map<number, { mesh: Mesh; piste: Piste }>();
/** Boulders are wider than what stops a walker: inside one, no shot could get in or out. */
function enferme(x: number, z: number) {
  const y = walk(x, z);
  return [0.35, 1, 1.7].some(
    (h) =>
      wallHit(V(x - 0.7, y + h, z), V(x + 0.7, y + h, z)) <= 1 ||
      wallHit(V(x, y + h, z - 0.7), V(x, y + h, z + 0.7)) <= 1,
  );
}
/** Can somebody appear here, and walk to the others? */
const habitable = (x: number, z: number) =>
  !blocked(x, z, 0.75) &&
  !enferme(x, z) &&
  !(mill && terrain(x, z) < -0.3 && !bridge(x, z)) &&
  dedans(x, z, 1.5) &&
  (!accesPret || Number.isFinite(acces.distance(x, z)));
/** Nearest place where somebody can stand. */
function degager(x: number, z: number) {
  for (let r = 0; r < 16; r += 0.8)
    for (let a = 0; a < 6.28; a += 0.5) {
      const u = x + Math.sin(a) * r,
        v = z + Math.cos(a) * r;
      if (habitable(u, v)) return V(u, walk(u, v) + 1.68, v);
    }
  return V(0, walk(0, -7) + 1.68, -7);
}
/** Where each seat starts. The same on every machine, and different at each game. */
const departs = new Map<number, Vector3>();
function preparerDeparts() {
  departs.clear();
  const tour = manche * 2.4 + 0.8;
  membres.forEach((m, i) => {
    let a = tour + (i * 2 * Math.PI) / membres.length,
      r = 42,
      x = 0,
      z = 0,
      cote = 0;
    if (!versus) {
      // Together against the waves, but each with room to breathe.
      r = 11;
      z = -7;
    } else if (format.sorte === "equipes") {
      a = tour + m.camp * Math.PI;
      const rang = membres.filter((q) => q.camp === m.camp && q.place < m.place).length;
      cote = rang ? 7 : -7;
    }
    x += Math.sin(a) * r + Math.cos(a) * cote;
    z += Math.cos(a) * r - Math.sin(a) * cote;
    departs.set(m.place, degager(x, z));
  });
}
const spawnPoint = (j: Joueur) => (departs.get(j.place) ?? degager(0, -7)).clone();
/** No supplies on the starting places. */
const depart = (x: number, z: number) =>
  online && [...departs.values()].some((p) => Math.hypot(x - p.x, z - p.z) < 6);
function clearActor(e: Enemy) {
  e.corps.ombres.forEach((p) => shadow.removeShadowCaster(p));
  retire(e);
}
let score = [0, 0],
  remaining = 180,
  clockBase = 0;
function scoreText() {
  const mien = score[soi.camp];
  if (format.sorte === "duel")
    return "Toi " + mien + " – " + score[1 - soi.camp] + " Rival";
  if (format.sorte === "equipes")
    return (
      camps[soi.camp].equipe + " " + mien + " – " +
      score[1 - soi.camp] + " " + camps[1 - soi.camp].equipe
    );
  const rang = 1 + joueurs.filter((j) => score[j.camp] > mien).length;
  return "Toi " + mien + " · " + rang + (rang === 1 ? "er" : "e");
}
function timeText() {
  const t = Math.ceil(remaining);
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
}
const vestes = new Map<string, PBRMaterial>();
function incarner(j: Joueur) {
  const { couleur } = teinteDe(j);
  const root = new TransformNode(j.nom, scene);
  shade(root, 0.95, 0.85);
  const a = (j.avatar = acteur(4, root));
  // The clothes take the colour of the camp.
  for (const m of a.corps.meshes)
    if (m.material instanceof PBRMaterial && /body/.test(m.material.name)) {
      const cle = m.material.name + couleur;
      if (!vestes.has(cle)) {
        const t = m.material.clone(cle)!;
        t.albedoColor = Color3.Lerp(
          Color3.White(),
          Color3.FromHexString(couleur).toLinearSpace(),
          0.62,
        );
        vestes.set(cle, t);
      }
      m.material = vestes.get(cle)!;
    }
  j.tag = document.createElement("div");
  j.tag.className = "tag";
  j.tag.hidden = true;
  j.tag.style.color = couleur;
  $("tags").append(j.tag);
}
function congedier(j: Joueur) {
  if (j.avatar) clearActor(j.avatar);
  j.avatar = undefined;
  j.tag?.remove();
}
function setupPair() {
  for (const j of autres()) congedier(j);
  ghosts.forEach((g) => g.mesh.dispose());
  horloge = new Horloge();
  retard = 0;
  pressenties = [];
  ghosts.clear();
  score = format.sorte === "libre" ? [0, 0, 0, 0] : [0, 0];
  remaining = format.duree || 180;
  joueurs = membres.map((m) => {
    const j: Joueur =
      m.place === moi
        ? soi
        : {
            pos: V(),
            yaw: 0,
            bas: false,
            tirs: 0,
            hp: 100,
            retour: 0,
            exposition: 0,
          } as Joueur;
    return Object.assign(j, {
      place: m.place,
      camp: m.camp,
      nom: m.nom,
      repos: 0,
      stock: data.map((_, i) => (i ? 0 : Infinity)),
      vie: 0,
      agresseur: -1,
      quand: -99,
      elims: 0,
      bilan: vierge(),
      piste: new Piste(),
      horloge: new Horloge(),
      trace: new Piste(),
      echo: 0,
    });
  });
  for (const j of joueurs) {
    j.pos.copyFrom(spawnPoint(j));
    // Turned towards the middle of the clearing.
    j.yaw = versus ? Math.atan2(-j.pos.x, -j.pos.z) : 0;
    if (j !== soi) incarner(j);
  }
  pitch = 0;
  cam.rotation.set(0, yaw, 0);
  lancers = 0;
  respawn = exposure = 0;
  lastSent = -1;
  document.querySelector("#objective p")!.textContent =
    "Arme grisée = suivre sa piste · Échap pour la pause";
  document.querySelector(".mission small")!.textContent =
    format.titre.toUpperCase();
  document.querySelector("#objective b")!.textContent = versus
    ? format.duree
      ? "Mène au score à la fin du chrono"
      : format.sorte === "equipes"
        ? "Première équipe à " + format.objectif
        : "Atteins " + format.objectif + " éliminations"
    : "Restez en vie ensemble";
  $("poison").textContent = ecrire("bait").texte = "";
}
/** Somebody has left while the others go on. */
function quitter(place: number) {
  const j = joueur(place);
  if (!j || j === soi) return;
  congedier(j);
  joueurs = joueurs.filter((q) => q !== j);
  notify(j.nom + " a quitté la partie");
  if (!guest && !versus && started && !gameover && joueurs.every((q) => !q.hp))
    finish([]);
}
type Ligne = Bilan & { place: number; nom: string; camp: number; tirs: number };
/** The table at the end: who did what, best first, with a word for whoever stands out. */
function dresser(lignes: Ligne[]) {
  const precision = (l: Ligne) => (l.tirs ? Math.min(1, l.touches / l.tirs) : 0),
    tri = [...lignes].sort((a, b) => b.elims - a.elims || a.morts - b.morts || b.degats - a.degats);
  const mentions = new Map<Ligne, string>();
  /** Only for somebody who is alone in the lead, one title each. */
  const primer = (titre: string, note: (l: Ligne) => number, mini: number) => {
    const [un, deux] = [...lignes].sort((a, b) => note(b) - note(a));
    if (un && note(un) >= mini && (!deux || note(un) > note(deux)) && !mentions.has(un)) mentions.set(un, titre);
  };
  primer("Patate d’or", (l) => l.elims, 1);
  primer("Œil de lynx", (l) => (l.tirs > 7 ? precision(l) : 0), 0.3);
  primer("Chasseur de têtes", (l) => l.tetes, 2);
  primer("Force de la nature", (l) => l.degats, 100);
  primer("Arrose les sapins", (l) => l.tirs - l.touches, 15);
  primer("Abonné au sol", (l) => l.morts, 2);
  const table = document.createElement("table");
  const rangee = (balise: "th" | "td", cases: (string | HTMLElement)[]) => {
    const tr = document.createElement("tr");
    for (const c of cases) {
      const e = document.createElement(balise);
      e.append(c);
      tr.append(e);
    }
    table.append(tr);
    return tr;
  };
  rangee("th", ["", "Joueur", "Élim.", "Morts", "Dégâts", "Précision", "Série"]);
  tri.forEach((l, i) => {
    const nom = document.createElement("span"),
      titre = document.createElement("small");
    nom.textContent = l.nom + (l.place === moi ? " (toi)" : "");
    titre.textContent = mentions.get(l) ?? "";
    if (titre.textContent) nom.append(titre);
    const tr = rangee("td", [
      String(i + 1),
      nom,
      String(l.elims),
      String(l.morts),
      nombre(Math.round(l.degats)),
      l.tirs ? Math.round(precision(l) * 100) + " %" : "–",
      String(l.serie),
    ]);
    tr.style.setProperty("--camp", camps[versus ? l.camp : l.place].couleur);
    if (l.place === moi) tr.className = "moi";
  });
  $("bilan").replaceChildren(table);
  $("bilan").hidden = false;
}
/** `gagnants`: the camps in the lead; several of them make a draw. `arret`: cut short by the host. */
function finish(gagnants: number[], arret = false, lignes?: Ligne[]) {
  if (gameover) return;
  lignes ??= joueurs.map((j) => ({ ...j.bilan, place: j.place, nom: j.nom, camp: j.camp, tirs: j.tirs }));
  if (!guest) {
    send({
      t: "end",
      gagnants,
      wave,
      kills,
      score,
      remaining,
      points,
      arret,
      elims: joueurs.map((j) => [j.place, j.elims]),
      bilan: lignes,
    });
  }
  gameover = true;
  active = false;
  fireHeld = runHeld = false;
  keys.clear();
  scope(false);
  document.exitPointerLock?.();
  showOverlay(
    versus
      ? !gagnants.includes(soi.camp)
        ? "DÉFAITE"
        : gagnants.length > 1
          ? "ÉGALITÉ"
          : "VICTOIRE"
      : arret
        ? "PARTIE TERMINÉE"
        : "ÉQUIPE K.-O.",
    versus
      ? scoreText() +
          " · " +
          (arret
            ? "Arrêtée par l’hôte"
            : format.duree
              ? "Temps écoulé"
              : "Objectif de " + format.objectif + " atteint")
      : bilan() +
          " Vague " + wave + " · " + kills + " adversaires repoussés à " +
          ["", "un", "deux", "trois", "quatre"][joueurs.length] + ".",
    "REVANCHE",
  );
  dresser(lignes);
  // Afterwards only: the line-up of the next game may differ from the one just played.
  suspend(true);
}
function ligne(texte: string, fort = false) {
  const el = document.createElement("div");
  el.textContent = texte;
  if (fort) el.className = "fort";
  $("gains").append(el);
  while ($("gains").childElementCount > 4) $("gains").firstElementChild!.remove();
  setTimeout(() => el.remove(), 1900);
}
function faireDePart(victime: number, tueur: number) {
  const v = joueur(victime),
    t = joueur(tueur);
  if (!v || joueurs.length < 3) return;
  const nom = (j: Joueur) => (j === soi ? "Toi" : j.nom);
  ligne(t ? nom(t) + " ▸ " + nom(v) : nom(v) + " · K.-O.", t === soi || v === soi);
}
/** Solo or host only. `tueur`: seat to credit, if it is an opponent. */
function hurt(j: Joueur, n: number, tueur = -1, de?: { x: number; z: number }) {
  if (!online) {
    damagePlayer(n, de);
    return;
  }
  if (gameover || !j.hp) return;
  de ??= tueur === j.place ? undefined : joueur(tueur)?.pos;
  if (j === soi) etreTouche(de);
  else if (de) sendTo(j.place, { t: "coup", x: de.x, z: de.z });
  if (adverse(tueur, j)) {
    j.agresseur = tueur;
    j.quand = elapsed;
  }
  j.hp = Math.max(0, j.hp - n);
  if (j === soi) {
    damageTime = 0.24;
  vibrer(45);
    son(["corps1", "corps2"], { volume: 0.9 });
    effets.secousse = Math.max(effets.secousse, 0.22);
  }
  if (j.hp) return;
  j.bilan.morts++;
  if (versus) {
    // The last opponent to have hit scores, even if the munster finishes the job.
    const a = elapsed - j.quand < 8 ? joueur(j.agresseur) : undefined;
    if (a) {
      score[a.camp]++;
      a.elims++;
      a.bilan.elims++;
      enchainer(a);
    } else if (score.length === 2) score[1 - j.camp]++;
    else score[j.camp] = Math.max(0, score[j.camp] - 1);
    j.quand = -99;
    send({ t: "mort", v: j.place, a: a?.place ?? -1 });
    faireDePart(j.place, a?.place ?? -1);
    const tete = Math.max(...score);
    if (format.objectif && tete >= format.objectif) {
      finish([score.indexOf(tete)]);
      return;
    }
    lastSent = -1;
  } else if (joueurs.every((q) => !q.hp)) {
    finish([]);
    return;
  }
  j.retour = versus ? 3 : 10;
  if (j === soi) {
    fireHeld = false;
    pending = -1;
    scope(false);
  }
}
/** Away from every living opponent, out of the munster. */
function safeReturn(j: Joueur) {
  if (!versus) return spawnPoint(j);
  const rivaux = joueurs.filter((q) => q.camp !== j.camp && (q.hp || format.places === 2));
  let best = spawnPoint(j),
    quality = -Infinity;
  for (let i = 0; i < 60; i++) {
    const a = rng(0, 2 * Math.PI),
      r = 58 * Math.sqrt(rng(0.02, 1)),
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    if (!habitable(x, z)) continue;
    const p = V(x, walk(x, z) + 1.68, z);
    const risk = zones.some(
      (q) =>
        q.kind !== 5 && Math.hypot(x - q.pos.x, z - q.pos.z) < q.radius + 1,
    );
    const rating =
      Math.min(48, ...rivaux.map((r) => Vector3.Distance(p, r.pos))) +
      rng(0, 5) -
      (risk ? 50 : 0) -
      // Not under the eyes of somebody about to fire.
      (rivaux.some((r) => wallHit(r.pos, p) === Infinity) ? 14 : 0);
    if (rating > quality) {
      quality = rating;
      best = p;
    }
  }
  return best;
}
function reviveHere(p: Vector3) {
  hp = versus ? 100 : 70;
  respawn = vertical = exposure = 0;
  cam.position.copyFrom(p);
  if (versus) {
    const [r] = joueurs
      .filter((q) => q.camp !== soi.camp)
      .sort((a, b) => Vector3.Distance(a.pos, p) - Vector3.Distance(b.pos, p));
    if (r) yaw = Math.atan2(r.pos.x - p.x, r.pos.z - p.z);
    pitch = 0;
    cam.rotation.set(pitch, yaw, 0);
  }
}
/** Host: the clock and the returns. */
function tickPair(dt: number) {
  for (const j of joueurs) j.repos = Math.max(0, j.repos - dt);
  if (versus) {
    const now = performance.now();
    dt = Math.max(0, (now - clockBase) / 1000);
    clockBase = now;
    if (format.duree) {
      remaining = Math.max(0, remaining - dt);
      if (!remaining) {
        const presents = new Set(joueurs.map((j) => j.camp));
        const tete = Math.max(...[...presents].map((c) => score[c]));
        finish([...presents].filter((c) => score[c] === tete));
        return;
      }
    }
  }
  for (const j of joueurs) {
    if (j.retour <= 0 || (j.retour -= dt) > 0) continue;
    const p = safeReturn(j);
    if (j === soi) reviveHere(p);
    else {
      j.hp = versus ? 100 : 70;
      j.retour = j.exposition = 0;
      j.pos.copyFrom(p);
      j.piste.oublier();
      j.trace.oublier();
      // Seen there from now on: no gliding from where he fell.
      j.avatar?.root.position.copyFrom(pieds(j));
      j.vie++;
      sendTo(j.place, { t: "revive", p: p.asArray(), vie: j.vie });
    }
  }
}
function displayPair(dt: number) {
  const tableau: HTMLElement[] = [];
  const rang = versus && joueurs.length > 2;
  for (const j of rang ? [...joueurs].sort((a, b) => b.elims - a.elims) : joueurs) {
    if (j === soi && !rang) continue;
    const l = document.createElement("i"),
      nom = document.createElement("span"),
      etat = document.createElement("span");
    l.style.setProperty("--camp", teinteDe(j).couleur);
    if (j === soi) l.className = "moi";
    nom.textContent =
      format.places === 2 ? (versus ? "Rival" : "Allié") : j.nom;
    const vie = j.hp ? j.hp + " PV" : "K.-O. " + Math.ceil(j.retour) + " s";
    etat.textContent = rang
      ? (j.camp === soi.camp || !j.hp ? vie + " · " : "") + j.elims
      : versus
        ? vie
        : j.hp
          ? vie + " · " + Math.round(Vector3.Distance(j.pos, cam.position)) + " m"
          : vie;
    l.append(nom, etat);
    tableau.push(l);
  }
  if (!hp) {
    const l = document.createElement("i");
    l.textContent = "K.-O. · Retour " + Math.ceil(respawn) + " s";
    tableau.unshift(l);
  }
  if (guest && retard > 0.28) {
    const l = document.createElement("i");
    l.className = "lent";
    l.textContent = "Connexion lente · " + Math.round(retard * 100) * 10 + " ms";
    tableau.push(l);
  }
  $("partner").replaceChildren(...tableau);
  for (const j of autres()) {
    const a = j.avatar!.root,
      corps = j.avatar!.corps,
      vu = j.piste.lire((guest ? horloge : j.horloge).montre(ici())),
      feet = pieds(j);
    if (j.hp && corps.mort) corps.relever();
    if (!corps.mort) {
      glisser(a, vu ?? { x: feet.x, y: feet.y, z: feet.z, cap: j.yaw }, dt);
      corps.accroupi = j.bas;
      if (!j.hp) corps.tomber(walk);
      else if (j.tirs !== j.avatar!.coups) {
        j.avatar!.coups = j.tirs;
        corps.agir("lancer", 1.5, 0.3);
      }
    }
    corps.animer(dt, walk);
    const tag = j.tag!,
      allie = !versus || j.camp === soi.camp;
    let ou: Vector3 | undefined;
    // Friends are always marked, opponents only when in sight.
    if (j.hp && (allie || wallHit(cam.position, a.position.add(V(0, yeux(j), 0))) === Infinity)) {
      const nom = format.places === 2 ? (versus ? "RIVAL" : "ALLIÉ") : j.nom;
      if (tag.textContent !== nom) tag.textContent = nom;
      ou = project(a.position.add(V(0, (j.bas ? 1.05 : 1.68) + 0.52, 0)));
    }
    if (ou) placerEn(tag, ou);
    else cacher(tag);
  }
  if (versus) {
    const tete = Math.max(...score);
    ecrire("wave").texte = format.duree ? timeText() : scoreText();
    ecrire("remaining").texte = format.duree
      ? scoreText()
      : "Objectif · " + format.objectif + " éliminations";
    ecrire("progress").largeur = (format.duree ? remaining / format.duree : tete / format.objectif) * 100 + "%";
  }
}
function pose() {
  return {
    vie: soi.vie,
    p: cam.position.asArray(),
    y: yaw,
    c: keys.has("control"),
    n: lancers,
    h: elapsed,
  };
}
function sync() {
  if (!guest)
    for (const j of joueurs) {
      const q = montre(j);
      j.trace.noter(elapsed, q.x, q.y, q.z);
    }
  if (elapsed - lastSent < (guest ? 0.03 : 0.048)) return;
  lastSent = elapsed;
  if (guest) {
    send({ t: "pose", ...pose() });
    return;
  }
  send({
    t: "frame",
    score,
    remaining,
    // The others are sent as they are shown here: already smoothed.
    joueurs: joueurs.map((j) => [
      j.place,
      ...montre(j).asArray(),
      j === soi ? yaw : j.avatar!.root.rotation.y,
      j.bas,
      j.tirs,
      j.hp,
      j.retour,
      j.elims,
      j.exposition,
      j.echo,
    ]),
    wave,
    kills,
    points,
    niveau: niveau.id,
    total,
    reserve,
    elapsed,
    bait: $("bait").textContent,
    foes: enemies.map((e) => [
      e.root.uniqueId,
      e.kind,
      ...e.root.position.asArray(),
      e.root.rotation.y,
      e.hp,
      e.coups,
      e.geste,
      e.pvMax,
      e.boss ? e.boss.nom : 0,
      e.corps.espece === "dossard24",
      e.odeur === "munster" ? 2 : e.odeur ? 1 : 0,
      e.mini,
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
      p.hostile ? -1 : p.tireur,
    ]),
  });
}
const lieu = (p: unknown[]) =>
  p.every(Number.isFinite) &&
  Math.abs(p[0] as number) <= 247 &&
  Math.abs(p[2] as number) <= 247;
function readFrame(m: any) {
  score = m.score;
  remaining = m.remaining;
  const h = Number(m.elapsed) || 0;
  horloge.recu(h, ici());
  for (const [place, x, y, z, cap, bas, tirs, vie, retour, elims, expo, echo] of m.joueurs) {
    const j = joueur(place);
    if (!j || !lieu([x, y, z, cap])) continue;
    j.elims = elims;
    j.retour = retour;
    if (j !== soi) {
      j.bas = !!bas;
      j.pos.set(x, y + yeux(j), z);
      j.yaw = cap;
      j.piste.noter(h, x, y, z, cap);
      j.tirs = Number(tirs) || 0;
      j.hp = vie;
      continue;
    }
    if (echo) retard += (clamp(elapsed - echo, 0, 2) - retard) * (retard ? 0.05 : 1);
    if (vie < hp) {
      etreTouche();
      damageTime = 0.24;
  vibrer(45);
      son(["corps1", "corps2"], { volume: 0.9 });
      effets.secousse = Math.max(effets.secousse, 0.22);
    }
    if (!vie && hp) {
      pending = -1;
      fireHeld = false;
      scope(false);
    }
    hp = vie;
    $("poison").textContent = expo
      ? "☣ MUNSTER · Sors vite ! −" + (5 + 3 * Math.floor(expo)) + " PV à venir"
      : "";
  }
  wave = m.wave;
  kills = m.kills;
  total = m.total;
  reserve = m.reserve;
  points = m.points;
  imposerNiveau(m.niveau);
  ecrire("bait").texte = String(m.bait);
  const seen = new Set<Enemy>();
  for (const [id, k, x, y, z, rot, life, coups, geste, max, nom, dossard, odeur, mini] of m.foes) {
    let e = enemies.find((q) => q.net === id);
    if (!e) {
      const boss = nom ? patrons.find((b) => b.nom === nom) : undefined;
      e = installer({ kind: k, x, z, boss, dossard: !!dossard, mini: !!mini });
      e.pvMax = max;
      e.net = id;
      e.coups = coups;
      e.hp = life;
    }
    seen.add(e);
    (e.piste ??= new Piste()).noter(h, x, y, z, rot);
    if (k === 7) e.corps.enVol = y > walk(x, z) + 0.25;
    sentir(e, odeur === 2 ? "munster" : odeur === 1 ? "lard" : undefined);
    if (life < e.hp) {
      // Already flinching, when the shot was ours.
      if (elapsed - (e.promis ?? -9) < 1) e.promis = undefined;
      else e.corps.toucher(e.hp - life);
      if (!e.odeur && Math.random() < 0.6) crier(voixDe(e), "mal", e.root.position, 1, grave(e));
    }
    e.hp = life;
    if (coups !== e.coups) frapper(e, geste);
    e.coups = coups;
  }
  for (const e of [...enemies])
    if (!seen.has(e)) {
      abattre(e);
      enemies.splice(enemies.indexOf(e), 1);
    }
  supplies.forEach((s, i) => {
    const [x, y, z, rot, life, ready] = m.loot[i];
    const rebuild = !!life !== !!s.hp;
    s.hp = life;
    s.ready = ready;
    s.root.setEnabled(!ready);
    const ailleurs = s.root.position.x !== x || s.root.position.z !== z;
    s.root.position.set(x, y, z);
    s.root.rotation.y = rot;
    if (rebuild) model(s);
    else if (ailleurs) figer(s);
  });
  const ids = new Set<number>();
  for (const [id, w, x, y, z, a] of m.shots) {
    if (a === moi) continue; // ours has long been on its way
    ids.add(id);
    if (!ghosts.has(id))
      ghosts.set(id, {
        mesh: ball(
          "Lancer",
          w === 7 ? 0.06 : 0.22,
          V(x, y, z),
          V(1, 1, 1),
          material("food" + w, data[w].color),
        ),
        piste: new Piste(),
      });
    ghosts.get(id)!.piste.noter(h, x, y, z);
  }
  for (const [id, g] of ghosts)
    if (!ids.has(id)) {
      g.mesh.dispose();
      ghosts.delete(id);
    }
}
function receive(m: any, place: number) {
  if (m.t === "pause") {
    if (active) pause(true);
    return;
  }
  if (guest && m.t === "end") {
    wave = m.wave;
    kills = m.kills;
    points = m.points;
    score = m.score;
    remaining = m.remaining;
    for (const [p, n] of m.elims) {
      const j = joueur(p);
      if (j) j.elims = n;
    }
    finish(m.gagnants, !!m.arret, Array.isArray(m.bilan) ? m.bilan : []);
    return;
  }
  if (!active && (!started || gameover)) return;
  if (!guest) {
    const j = joueur(place);
    if (!j || (m.t !== "pose" && m.t !== "shoot")) return;
    if (!Array.isArray(m.p) || m.p.length !== 3 || !lieu([...m.p, m.y])) return;
    if (m.vie !== j.vie || !j.hp) return;
    j.pos.set(m.p[0], m.p[1], m.p[2]);
    j.bas = !!m.c;
    j.yaw = m.y;
    j.tirs = Number(m.n) || 0;
    if (Number.isFinite(m.h)) {
      j.echo = m.h;
      j.horloge.recu(m.h, ici());
      j.piste.noter(m.h, m.p[0], m.p[1] - yeux(j), m.p[2], m.y);
    }
    if (
      active &&
      m.t === "shoot" &&
      j.repos <= CREDIT &&
      Number.isInteger(m.w) &&
      j.stock[m.w] > 0 &&
      Array.isArray(m.dir) &&
      m.dir.length === 3 &&
      m.dir.every(Number.isFinite)
    ) {
      j.stock[m.w]--;
      j.repos += data[m.w].delay * 0.88;
      createProjectile(
        m.w,
        j.pos.clone(),
        Vector3.FromArray(m.dir).normalize(),
        false,
        place,
        { n: j.tirs, recul: recul(elapsed, m.vu) },
      );
    }
    return;
  }
  if (m.t === "frame") {
    readFrame(m);
    return;
  }
  if (m.t === "revive") {
    soi.vie = m.vie;
    reviveHere(Vector3.FromArray(m.p));
  }
  if (m.t === "take") {
    const w = m.w;
    if (w === 8) notify("Tarte aux brimbelles · +" + m.heal + " PV");
    else {
      ammo[w] = data[w].count;
      equiper(w);
      if (tracked === w) choisie = false;
      notify(ramassage(w));
    }
    son(m.w === 8 ? "tarte" : "ramasse");
  }
  if (m.t === "coup" && Number.isFinite(m.x) && Number.isFinite(m.z)) etreTouche(m);
  if (m.t === "prime") toucherPrime(!!m.plein);
  if (m.t === "velo") raconterVelo(!!m.touche);
  if (m.t === "mort") faireDePart(m.v, m.a);
  if (m.t === "zone") {
    const p = Vector3.FromArray(m.p),
      deja = m.a === moi ? zones.find((z) => z.attendue && z.n === m.k && z.kind === m.w) : undefined;
    if (deja) deja.attendue = 0;
    if (deja && Math.hypot(deja.pos.x - p.x, deja.pos.z - p.z) < 0.8) return;
    if (deja) {
      // It has landed elsewhere: the host is right.
      deja.mesh.material?.dispose();
      deja.root.dispose();
      zones.splice(zones.indexOf(deja), 1);
    }
    zone(p, m.w, m.a, m.k);
  }
  if (m.t === "impact" && m.a !== moi) {
    const n = Vector3.FromArray(m.n);
    heurter(Vector3.FromArray(m.p), n, m.m, m.w);
    if (m.e) decoiffer(enemies.find((e) => e.net === m.e), n.scale(-1));
  }
  if (m.t === "choc") secouer(Vector3.FromArray(m.p));
  if (m.t === "gain") annoncer(m.n, m.motif, m.fort);
  if (m.t === "hit") {
    const senti = pressenties.shift() !== undefined;
    if (!senti) hitTime = 0.32;
    resultUntil = elapsed + 0.9;
    ecrire("result").texte = m.life > 0 ? "−" + m.n + " PV · " + m.life + " PV restants" : tactile && !versus ? "" : "K.-O.";
    if (m.z === "tete" && !senti) son(["tete1", "tete2"]);
    if (m.life <= 0 && m.r) commenter({ tete: m.z === "tete", boss: !!m.b, pv: hp });
  }
}
function duelHit(j: Joueur, amount: number, tueur: number) {
  if (!j.hp) return;
  const b = joueur(tueur)?.bilan;
  if (b) b.degats += Math.min(amount, j.hp);
  hurt(j, amount, tueur);
  if (tueur !== moi) sendTo(tueur, { t: "hit", life: j.hp, n: amount });
  else if (j.avatar) feedback(j.avatar.root, j.hp, amount);
}
function duelBlast(p: Vector3, w: number, tireur: number) {
  for (const j of [...joueurs])
    if (
      adverse(tireur, j) &&
      Vector3.Distance(p, j.pos) < data[w].radius &&
      wallHit(p, j.pos) === Infinity
    )
      duelHit(j, data[w].damage, tireur);
}

/**
 * Rivals always end up reaching the player. One that marks time takes the way cell
 * by cell; one that no longer gets any closer comes out of the woods nearby.
 */
function veiller(e: Enemy, dt: number, j: Joueur, chemin: number) {
  const p = e.root.position;
  e.bloque = Math.max(0, e.bloque - dt);
  if (Math.hypot(p.x - e.jalon.x, p.z - e.jalon.z) > 1.1) {
    e.jalon.copyFrom(p);
    e.sur = 0;
  } else e.sur += dt;
  if (e.sur > 0.9 && !e.bloque) e.bloque = 1.6;
  // Time spent without gaining any ground on the player.
  if (chemin < e.record - 1.5) {
    e.record = chemin;
    e.traine = 0;
  } else e.traine += dt * (chemin > 48 ? 2 : 1);
  if (chemin < 14) {
    e.record = 14;
    e.traine = 0;
    return;
  }
  if (e.traine < 3.5) return;
  e.traine = 2.5; // looked at: try again in a second
  // Never under a player's eyes.
  if (expose(p.x, p.z)) return;
  const [x, z] = cachette(j);
  p.set(x, walk(x, z), z);
  e.jalon.copyFrom(p);
  e.record = Infinity;
  e.traine = e.sur = 0;
  e.root.rotation.y = Math.atan2(j.pos.x - x, j.pos.z - z);
}
/** Top speed of a rider who has let go of the brakes. */
const RUEE = 11.5;
/** The rider goes over the handlebars: he is out, whether he has hit somebody or not. */
function culbuter(e: Enemy, vers: Joueur, touche: boolean) {
  const p = e.root.position;
  effets.foulee(p, 1.8);
  if (banc) {
    // A kamikaze cyclist must not steadily reduce the measured load.
    e.elance = e.passe = 0;
    placerRival(e, enemies.indexOf(e));
    return;
  }
  son("terre1", { p, volume: 1.2 });
  if (!touche) gagner(fiches[6].points / 2, "Vététiste au tapis");
  if (vers === soi) raconterVelo(touche);
  else sendTo(vers.place, { t: "velo", touche });
  eliminer(e);
}
function raconterVelo(touche: boolean) {
  if (touche) {
    effets.secousse = Math.max(effets.secousse, 0.75);
    vibrer(120);
  }
  medailler({
    titre: touche ? "PERCUTÉ" : "ESQUIVE",
    texte: commentateur.phrase(touche ? "percute" : "esquive"),
    fort: false,
  });
}
/** Drive one rival for a frame. True when it follows a bait. */
const NEZ: Partial<Record<Espece, number>> = { chamois: 0.55, cerf: 0.72, sanglier: 0.62, lynx: 0.5, vtt: 0.72 };
function conduire(e: Enemy, dt: number, baits: Zone[]) {
  const f = fiches[e.kind],
    p = e.root.position,
    k = taille(e),
    r = e.boss || f.charge ? 0.32 : 0.25,
    // From the middle of the body to the tip of the muzzle, or of the front wheel.
    nez = (NEZ[f.espece] ?? 0) * k;
  // Always the nearest player still standing.
  let cible = soi,
    pres = Infinity;
  for (const j of joueurs) {
    const d = Vector3.DistanceSquared(j.pos, p);
    if (j.hp > 0 && d < pres) {
      pres = d;
      cible = j;
    }
  }
  const pos = cible.pos;
  const degats = (n: number) =>
    Math.max(1, Math.round((n * (e.boss?.degats ?? (e.mini ? MIGNON.degats : 1)) + (wave - 1) * (e.mini ? 0.5 : 1)) * niveau.degats));
  e.slow = Math.max(0, e.slow - dt);
  if (!banc && e.kind === 11 && (e.soin = (e.soin ?? 2) - dt) <= 0) {
    e.soin = .55;
    const patient = enemies.find(q=>q !== e && q.kind !== 11 && q.hp>0 && q.hp<q.pvMax &&
      Vector3.DistanceSquared(p,q.root.position)<64 && wallHit(p.add(V(0,1,0)),q.root.position.add(V(0,1,0)))===Infinity);
    if (patient) {
      const gain=Math.min(24,patient.pvMax-patient.hp);
      patient.hp+=gain;
      e.soin=5;
      frapper(e,2);
      son("tarte",{p,volume:.55});
      notify("Mamie soigne " + fiches[patient.kind].nom + " · +" + gain + " PV");
    }
  }
  if (e.boss && soloDefi()) {
    if (e.protection) {
      const avant=e.cycle ?? 0;
      e.cycle=(avant+dt)%8;
      if (avant<4.2 && e.cycle>=4.2) {
        e.protection.setEnabled(true);
        son("bois1",{p,volume:.7});
      }
      if (e.cycle < avant) {
        e.protection.setEnabled(false);
        e.repos=2.1;
        decoiffer(e);
        for (const m of e.parts) if (m.name==="Couronne") m.setEnabled(false);
      }
    }
    if ((e.repos ?? 0)>0) {
      e.repos = Math.max(0,e.repos!-dt);
      e.attack=f.recharge;
      return false;
    }
  }
  if (e.kind === 6) son("vtt_roue", { p, volume: 0.5, repos: 1.5, portee: 26 });
  const avancer = (mx: number, mz: number) => {
    // Small steps: at full speed, a bike would jump over a wall between two frames.
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(mx), Math.abs(mz)) / 0.15)),
      sx = Math.sin(e.root.rotation.y) * nez,
      sz = Math.cos(e.root.rotation.y) * nez,
      // Whoever is stuck may move, but only outwards; and a head must not go through either.
      gene = (x: number, z: number) => enfonce(x, z, r) * 4 + (nez ? enfonce(x + sx, z + sz, 0.14) : 0);
    let fait = 0,
      ici = gene(p.x, p.z);
    for (let i = 0; i < n; i++)
      for (const [x, z] of [[mx / n, 0], [0, mz / n]]) {
        if (!x && !z) continue;
        const la = gene(p.x + x, p.z + z);
        if (la > 0 && la >= ici) continue;
        p.x += x;
        p.z += z;
        ici = la;
        fait += Math.abs(x) + Math.abs(z);
      }
    return fait > 0.4 * (Math.abs(mx) + Math.abs(mz));
  };
  // Turning round next to a wall pushes the body back instead of the head through.
  if (nez && !e.vol && !e.bond && enfonce(p.x + Math.sin(e.root.rotation.y) * nez, p.z + Math.cos(e.root.rotation.y) * nez, 0.14))
    avancer(-Math.sin(e.root.rotation.y) * 1.8 * dt, -Math.cos(e.root.rotation.y) * 1.8 * dt);
  if (e.pousse.lengthSquared() > 0.04) {
    avancer(e.pousse.x * dt, e.pousse.z * dt);
    e.pousse.scaleInPlace(Math.exp(-dt * 5));
  }
  const tourner = (but: number, vite: number) => {
    const d = Math.atan2(
      Math.sin(but - e.root.rotation.y),
      Math.cos(but - e.root.rotation.y),
    );
    e.root.rotation.y += clamp(d, -vite * dt, vite * dt);
  };
  // Gliding in from the treetops.
  if (e.vol) {
    const dx = e.vol.x - p.x,
      dz = e.vol.z - p.z,
      d = Math.hypot(dx, dz),
      pas = Math.min(d, 9.5 * dt);
    if (d > 0.01) {
      p.x += (dx / d) * pas;
      p.z += (dz / d) * pas;
      e.root.rotation.y = Math.atan2(dx, dz);
    }
    e.alt = Math.min(e.alt, d * 0.42);
    if (blocked(e.vol.x, e.vol.z, 0.5)) e.vol.x += 0.8;
    // Over the roofs, not through them.
    p.y = Math.max(walk(p.x, p.z) + e.alt, survol(p.x, p.z, p.y));
    son("tetras_vol", { p, volume: 0.8, repos: 1.1 });
    if (d < 0.6) {
      e.vol = undefined;
      e.alt = 0;
      p.y = walk(p.x, p.z);
      e.corps.enVol = false;
      effets.foulee(p, 0.4);
      crier("tetras", "attaque", p);
    }
    return false;
  }
  // The lynx's pounce follows an arc fixed at take-off.
  if (e.bond) {
    const b = e.bond;
    b.t += dt / 0.66;
    const u = clamp((b.t - 0.24) / 0.62, 0, 1);
    const x = b.de.x + (b.a.x - b.de.x) * u,
      z = b.de.z + (b.a.z - b.de.z) * u;
    // Against a wall, it comes down on this side of it.
    if (!b.mur && !blocked(x, z, 0.25) && wallHit(p.add(V(0, 0.5, 0)), V(x, p.y + 0.5, z)) === Infinity) {
      p.x = x;
      p.z = z;
    } else b.mur = true;
    p.y = walk(p.x, p.z) + 1.05 * k * Math.sin(Math.PI * u);
    if (b.t >= 1) {
      e.bond = undefined;
      p.y = walk(p.x, p.z);
      effets.foulee(p, 0.6);
      if (Math.hypot(pos.x - p.x, pos.z - p.z) < 1.75 * k)
        hurt(cible, degats(f.degats), -1, p);
      e.attack = f.recharge;
    }
    return false;
  }
  let bait: Zone | undefined,
    but: Vector3 = pos;
  for (const zone of baits) {
    const goal = zone.scent!(p);
    if (goal) {
      but = goal;
      bait = zone;
      break;
    }
  }
  if (!bait && refuge && !perdu && !e.bond && e.charge <= 2.45 && e.kind !== 6) {
    const cibleDefi=refuge.groupe.position, d=Vector3.Distance(p,cibleDefi);
    if (d < 8 && d < Math.sqrt(pres) + 2 && direct(p.x,p.z,cibleDefi.x,cibleDefi.z) &&
        wallHit(p.add(V(0,.8,0)),cibleDefi.add(V(0,.8,0)))===Infinity) {
      const cap = Math.atan2(cibleDefi.x-p.x,cibleDefi.z-p.z);
      tourner(cap,6);
      if (d>1.8) {
        const v=dt*f.vitesse*(e.slow>0 ? .38 : 1);
        if (avancer(Math.sin(cap)*v,Math.cos(cap)*v)) {
          p.y=walk(p.x,p.z);
          return false;
        }
      } else {
        e.attack -= dt;
        if (e.attack<=0 && elapsed>=impactRefuge) {
          impactRefuge = elapsed + .45;
          e.attack = 1.95;
          frapper(e,1);
          refuge.vie = Math.max(0,refuge.vie - Math.round(7*niveau.degats));
          son("bois1",{p:cibleDefi,volume:.65});
          if (!refuge.vie) {
            perdu=true;
            refuge.finir();
            refuge=undefined;
            notify("Défi perdu · Termine la vague pour survivre");
          }
        }
        return false;
      }
    }
  }
  const dist = Math.hypot(pos.x - p.x, pos.z - p.z);
  const portee = f.portee * (e.boss ? 1 + (k - 1) * 0.6 : 1),
    stop = bait ? (but === bait.pos ? 1.18 : 0.09) : portee * 0.72;
  let dx = but.x - p.x,
    dz = but.z - p.z;
  const reste = Math.hypot(dx, dz);
  const vue = !bait && dist < 26 && direct(p.x, p.z, pos.x, pos.z);
  // Close enough is not enough: a wall may stand between them.
  const arrive = bait
    ? reste <= stop
    : dist <= stop && wallHit(p.add(V(0, 0.9, 0)), pos) === Infinity;
  // Marking time in sight of the player means that the straight line is a trap.
  if (!bait && !arrive && (!vue || e.bloque > 0)) {
    const suite = champs[cible.place].suivre(p.x, p.z, e.bloque > 0 ? 1 : 7);
    if (suite) {
      dx = suite[0] - p.x;
      dz = suite[1] - p.z;
    }
  }
  // What is left to walk, round the obstacles.
  const trajet = champs[cible.place].distance(p.x, p.z),
    chemin = Number.isFinite(trajet) ? Math.max(dist, trajet) : dist;
  if (!bait && !arrive) veiller(e, dt, cible, chemin);
  else e.sur = e.traine = 0;
  const inZone = zones.some(
      (z) =>
        (z.kind === 1 || z.kind === 3) &&
        Vector3.Distance(z.pos, p) < z.radius &&
        wallHit(z.pos.add(V(0, 0.35, 0)), p.add(V(0, 1, 0))) === Infinity,
    ),
    conceal = zones.some(
      (z) => z.kind === 5 && Vector3.Distance(z.pos, pos) < z.radius,
    );
  let vitesse =
    f.vitesse *
    (e.boss?.vitesse ?? (e.mini ? MIGNON.vitesse : 1)) *
    // The same share for everyone: a logger never catches up with a trail runner.
    (1 + Math.min(0.45, wave * 0.03)) *
    niveau.vitesse;
  // Whoever is far runs flat out, each at its own top speed, and slows down for the fight.
  if (!bait) vitesse += Math.max(0, f.course - vitesse) * clamp((chemin - 9) / 7, 0, 1);
  // Rush: straight ahead, so a side step avoids it.
  const bucheron = e.kind === 2 && !e.boss && !e.mini;
  const charge = !!f.charge && (e.kind !== 2 || (bucheron && !(introduction && tempsIntro < 11)));
  const legendaire = e.boss && e.kind===3 && soloDefi();
  const rue = charge && e.charge > 2.45 && e.charge <= 3.75;
  if (charge) {
    if (bait) e.charge = Math.min(e.charge, 1);
    else if (dist < 11 * Math.min(1.3, k) && dist > 3.4 && e.charge <= 0 && vue) {
      if (e.kind === 3 && !legendaire && defi!=="ruee" && dist < 6.5 && dist > 4) {
        e.bond = {t:0,de:p.clone(),a:V(pos.x,0,pos.z)};
        e.charge = 2.4;
        crier("chamois","attaque",p);
        return false;
      }
      e.charge = bucheron || legendaire ? 4.65 : defi==="ruee" && e.kind===3 ? 4.32 : 3.75;
      e.cap = Math.atan2(pos.x - p.x, pos.z - p.z);
      if (bucheron || e.boss || defi==="ruee" || Math.random() < 0.5)
        notify((e.boss?.nom ?? f.nom) + " en charge !");
      crier(voixDe(e), "attaque", p, 1.3, grave(e));
    }
    e.charge = Math.max(0, e.charge - dt);
  }
  if (charge && e.charge > 3.75) {
    e.root.rotation.y = e.cap;
    e.attack = f.recharge;
    return false;
  }
  const frein = e.slow > 0 || inZone ? 0.38 : 1;
  const mesure = Math.hypot(dx, dz) || 1;
  if (rue) {
    const v = f.charge! * niveau.vitesse * frein * dt * (legendaire ? 1.12 + .58*(1-e.hp/e.pvMax) : 1);
    e.root.rotation.y = e.cap;
    if (!avancer(Math.sin(e.cap) * v, Math.cos(e.cap) * v)) {
      e.charge = 2.4;
      if (legendaire) {
        e.repos=3;
        effets.foulee(p,1.8);
        son("pierre1",{p,volume:1.25});
        return false;
      }
    }
    if ((e.pas += dt) > 0.16) {
      e.pas = 0;
      effets.foulee(p, 0.7);
      son(["terre1", "terre2"], { p, volume: 0.45, repos: 0.12 });
    }
    if (dist < 1.75 * Math.max(1, k * 0.85)) {
      frapper(e, 1);
      hurt(cible, degats(f.degats * (e.kind === 3 ? 2 : 1.2)), -1, p);
      e.charge = 2.4;
      e.attack = f.recharge;
    }
  } else if (e.kind === 6) {
    const cap = Math.atan2(pos.x - p.x, pos.z - p.z),
      ecart = Math.abs(Math.atan2(Math.sin(cap - e.root.rotation.y), Math.cos(cap - e.root.rotation.y)));
    e.passe = Math.max(0, e.passe - dt);
    if (bait) e.elance = 0;
    else if (!e.elance && vue && dist < 17 && ecart < 0.45) {
      // No brakes: from here on it ends on the ground, with or without the player.
      e.elance = 0.001;
      son("vtt_sonnette", { p, volume: 1.2, repos: 0.6 });
      crier("vtt", "attaque", p, 1.3);
      if (Math.random() < 0.5) notify("Vététiste kamikaze !");
    }
    if (e.elance) {
      e.elance += dt;
      // The faster he goes, the less he steers: a side step at the last moment avoids him.
      if (ecart < 1.2) tourner(cap, dist > 7 ? 2 : 0.35);
      vitesse = Math.min(RUEE * niveau.vitesse, vitesse + e.elance * 7);
    } else if (!e.passe) tourner(Math.atan2(dx, dz), 2.5);
    const v = vitesse * frein * dt,
      c = e.root.rotation.y,
      passe = avancer(Math.sin(c) * v, Math.cos(c) * v);
    if (e.elance) {
      p.y = walk(p.x, p.z);
      if (Math.hypot(pos.x - p.x, pos.z - p.z) < 1.2) {
        hurt(cible, degats(f.degats), -1, p);
        culbuter(e, cible, true);
        return false;
      }
      if (!passe || (ecart > 1.5 && dist > 2.4) || e.elance > 4.5) {
        culbuter(e, cible, false);
        return false;
      }
    } else if (bait && reste < 1.6) tourner(c + 1, 3);
    else if (!passe) {
      e.passe = 0.45;
      e.root.rotation.y += 5 * dt;
    }
  } else {
    tourner(
      vue && dist < 9 ? Math.atan2(pos.x - p.x, pos.z - p.z) : Math.atan2(dx, dz),
      e.boss ? 4 : 8,
    );
    if (!arrive) {
      const step = vitesse * frein * dt;
      let mx = (dx / mesure) * step,
        mz = (dz / mesure) * step;
      // Trail runners weave between the shots.
      if (e.kind === 5 && vue && dist > 4) {
        const w = Math.sin(elapsed * 3.1 + e.root.uniqueId) * 0.75;
        mx += (-dz / mesure) * step * w;
        mz += (dx / mesure) * step * w;
      }
      for (const other of enemies)
        if (other !== e) {
          const away = p.subtract(other.root.position),
            n = Math.hypot(away.x, away.z);
          if (n < 1.1 * k && n > 0.01) {
            mx += (away.x / n) * step * 0.4;
            mz += (away.z / n) * step * 0.4;
          }
        }
      if (!avancer(mx, mz)) {
        // Slide around the trunk, changing sides if that leads nowhere.
        const cote = Math.sin(elapsed * 0.9 + e.root.uniqueId) > 0 ? 1.2 : -1.2;
        avancer(-mz * cote, mx * cote);
      }
    }
  }
  p.y = walk(p.x, p.z);
  if (bait) {
    e.attack = Math.max(f.elan + 0.05, e.attack);
    e.arme = false;
    return true;
  }
  // The bike is his only weapon.
  if (e.kind === 6) return false;
  if (e.kind === 9 && vue && dist > 3.2 * k && dist < 8 * Math.min(1.25, k) && e.charge <= 0) {
    e.charge = rng(3, 5.5);
    const u = 1 - (0.9 * k) / dist;
    e.bond = {
      t: 0,
      de: p.clone(),
      a: V(p.x + (pos.x - p.x) * u, 0, p.z + (pos.z - p.z) * u),
    };
    e.root.rotation.y = Math.atan2(pos.x - p.x, pos.z - p.z);
    frapper(e, 3);
    return false;
  }
  if (e.kind === 9) e.charge -= dt;
  // Human bosses stamp the ground: jump over the shock wave.
  if (e.boss && !charge && e.kind !== 9) {
    const avant = e.choc;
    e.choc -= dt;
    if (avant > f.elan && e.choc <= f.elan) {
      if (dist < 7.5) {
        frapper(e, 1);
        if (soloDefi() && e.kind===2) notify("Onde de choc · Saute !");
      }
      else e.choc += 1;
    }
    if (e.choc <= 0) {
      e.choc = rng(5, 7);
      const q = p.add(V(Math.sin(e.root.rotation.y) * 1.3, 0.1, Math.cos(e.root.rotation.y) * 1.3));
      secouer(q);
      if (soloDefi() && e.kind===2) {
        e.repos=2.8;
        e.cycle=(e.cycle??0)+1;
        if (e.cycle%2===1 && !chute) {
          chute=new Abattage(scene,material,V(pos.x,walk(pos.x,pos.z),pos.z),e.root.rotation.y,leger);
          notify("Chute de sapin · Sors des lignes orange !");
        }
      }
      if (online) send({ t: "choc", p: q.asArray() });
      for (const j of [...joueurs]) {
        const o = j.pos,
          sol = walk(o.x, o.z) + 1.68;
        if (j.hp && Math.hypot(o.x - q.x, o.z - q.z) < 5 && o.y < sol + 0.35)
          hurt(j, degats(15), -1, p);
      }
      e.attack = f.recharge;
      return false;
    }
  }
  const tir = e.boss?.salve ? 22 : 15,
    avant = e.attack;
  e.attack -= dt;
  // Start the wind-up early, so that the blow lands with its damage.
  if (avant > f.elan && e.attack <= f.elan) {
    e.arme =
      e.kind === 1 && dist >= 2.8 && dist < tir && !conceal && Math.random() < (e.boss ? 0.9 : 0.65);
    if (e.arme) frapper(e, 2);
    else if (dist < portee + 0.6) frapper(e, 1);
  }
  if (e.attack <= 0) {
    if (dist < portee && wallHit(p.add(V(0, 0.9, 0)), pos) === Infinity) {
      hurt(cible, degats(f.degats), -1, p);
      e.attack = f.recharge;
    } else if (e.arme && dist < tir && !conceal) {
      const from = p.add(V(0, 1.62 * k, 0)),
        vers = pos.subtract(from).normalize(),
        n = e.boss?.salve ?? 1;
      // A volley opens like a fan: there is room to slip between two potatoes.
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * 0.15,
          c = Math.cos(a),
          q = Math.sin(a);
        createProjectile(0, from, V(vers.x * c + vers.z * q, vers.y, vers.z * c - vers.x * q),
          true, moi, {meule: !!e.protection});
      }
      e.attack = 2.6;
    } else e.attack = 0.8;
  }
  return false;
}
function secouer(p: Vector3) {
  effets.onde(p, 5);
  effets.foulee(p, 2.4);
  effets.foulee(p.add(V(0.6, 0, 0.5)), 2);
  effets.secousse = Math.max(effets.secousse, 0.6);
  son("terre1", { p, volume: 1.6, rythme: 0.6 });
  son("pierre1", { p, volume: 0.8, rythme: 0.6 });
}
let marche = 0,
  rappel = 0;
function pasDuJoueur(d: number) {
  if (!grounded) return;
  marche += d;
  if (marche < 1.9) return;
  marche = 0;
  const eau =
    mill && terrain(cam.position.x, cam.position.z) < -0.3 && !bridge(cam.position.x, cam.position.z);
  if (eau) son("eau", { volume: 0.28, rythme: 1.3 });
  else son(["pas1", "pas2", "pas3", "pas4"], { volume: 0.32 });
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
    (sprint ? 8 : 4.7) * (talent("marche") ? 1.15 : 1) *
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
  if (!dedans(pos.x, pos.z, 0.7)) {
    // Back along the edge: one slides on it instead of getting stuck.
    const [x, z] = ramener(pos.x, pos.z, 0.7);
    if (!blocked(x, z)) {
      pos.x = x;
      pos.z = z;
    } else {
      pos.x -= dx;
      pos.z -= dz;
    }
    // Where there is no fence, say why.
    if (elapsed > rappel && !cloture.some(([ax, az, bx, bz]) => Math.hypot((ax + bx) / 2 - x, (az + bz) / 2 - z) < 2.4)) {
      rappel = elapsed + 9;
      notify("Reste dans " + (mountain ? "le col" : "l’enclos") + ", ils arrivent par là");
    }
  }
  const floor = walk(pos.x, pos.z) + (keys.has("control") ? 1.05 : 1.68);
  vertical -= 12 * dt;
  pos.y += vertical * dt;
  if (pos.y <= floor || (grounded && pos.y - floor < 1.6)) {
    pos.y = floor;
    vertical = 0;
    grounded = true;
  }
  pasDuJoueur(Math.hypot(dx, dz) * Number(len > 0.1));
  if (!banc) assister(dt);
  const onde = effets.secousse ** 2 * 0.05;
  cam.rotation.set(
    pitch + onde * Math.sin(elapsed * 61),
    yaw + onde * Math.sin(elapsed * 47 + 1),
    onde * 1.4 * Math.sin(elapsed * 53 + 2),
  );
  ecouter(pos, yaw);
  gesture(
    dt,
    Math.sin(elapsed * (sprint ? 13 : 8)) * 0.013 * Math.min(1, len) +
      0.004 * Math.sin(elapsed * 2),
  );
  if (!guest) {
    origine = moi;
    poison(dt);
    if (!active) return;
    const baits = zones.filter((z) => z.scent).reverse();
    let lured = 0;
    if (!versus)
      for (const j of joueurs) champs[j.place].avancer(j.pos.x, j.pos.z, dt);
    arriver(dt);
    if (defi || chute) suivreDefi(dt);
    if (!active) return;
    for (const e of [...enemies]) {
      if (!active) return;
      const attire = conduire(e, dt, baits);
      if (attire) lured++;
      sentir(e, e.exposure > 0 ? "munster" : attire ? "lard" : undefined);
    }
    ecrire("bait").texte = baits.length
      ? "🥓 " +
        lured +
        " attiré" +
        (lured > 1 ? "s" : "") +
        " · " +
        Math.ceil(baits[0].time) +
        " s"
      : "";
    if (online)
      for (const e of enemies) {
        const p = e.root.position;
        (e.piste ??= new Piste()).noter(elapsed, p.x, p.y, p.z, e.root.rotation.y);
      }
    for (const p of [...projectiles]) {
      if (!active) break;
      advance(p, dt);
    }
    origine = moi;
  } else for (const p of [...projectiles]) advance(p, dt);
  if (mountain)
    ecrire("alt").texte = Math.round(1150 + walk(pos.x, pos.z)) + " m · altitude";
  if (!active) return;
  if (!banc) gather();
  markers();
  for (const z of [...zones]) {
    z.time -= dt;
    if (z.attendue && elapsed > z.attendue) z.time = 0;
    if (z.kind !== 6 && z.time > 0.8) effets.nuee(z.pos, z.radius, z.kind, dt);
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
    const bonus = !online && !banc && wave % 2;
    if (nextWave <= 0) {
      if (bonus) return choisirBonus();
      newWave();
    } else ecrire("toast").texte = bonus ? "Vague repoussée · Bonus en vue !" :
      "Vague repoussée ! Prochaine vague dans " + Math.ceil(nextWave) + " s.";
  }
  ecrire("hp").texte = String(hp);
  surveiller(dt);
  ecrire("hpbar").largeur = 100 * hp / pvMax() + "%";
  ecrire("stambar").largeur = stamina + "%";
  ecrire("wave").texte = "VAGUE " + String(wave).padStart(2, "0");
  ecrire("remaining").texte = enemies.length +
    reserve +
    (enemies.length + reserve > 1 ? " rivaux" : " rival");
  ecrire("progress").largeur = ((enemies.length + reserve) / total) * 100 + "%";
  if (online && active) {
    displayPair(dt);
    sync();
  }
  animerVivants(dt);
  effets.tick(dt);
  coiffes.tick(dt);
  tableau();
  ecrire("cooldown").largeur = (1 - cool / data[weapon].delay) * 100 + "%";
  const deg = ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360;
  ecrire("direction").texte = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"][Math.round(deg / 45) % 8] +
    " · " +
    String(deg).padStart(3, "0") +
    "°";
  toastTime -= dt;
  if (toastTime <= 0 && nextWave <= 0) ecrire("toast").texte = "";
  hitTime -= dt;
  ecrire("hitmarker").classe("hit", hitTime > 0);
  damageTime -= dt;
  ecrire("vignette").classe("damage", damageTime > 0);
}
function tableau() {
  if (versus) {
    ecrire("score").texte = "";
    $("boss").hidden = true;
    return;
  }
  ecrire("score").texte = nombre(points) + " pts";
  const b = enemies.find((e) => e.boss);
  $("boss").hidden = !b && !defi;
  ecrire("boss").classe("defi",!!defi && !b);
  if (defi && !b) {
    const etat = perdu ? "Défi perdu" : refuge ? refuge.vie+" PV" :
      defi==="reserve" ? (ammo[0] ? ammo[0]+" patates" : "Dépannage "+Math.ceil(6-secours)+" s") :
      (enemies.length+reserve)+" rivaux";
    ecrire("bossNom").texte=defis[defi][0]+" · "+etat;
    ecrire("bossVie").largeur=(perdu ? 0 : refuge?.vie ?? 100*(enemies.length+reserve)/Math.max(1,total))+"%";
  }
  if (b) {
    const tactique = !soloDefi() ? "" : (b.repos??0)>0 ? "Vulnérable · +55 % dégâts" :
      b.protection?.isEnabled() ? "Bouclier · Vise la tête" :
      b.kind===3 ? (b.charge>3.75 ? "Décale-toi !" : "Attire-le sur un rocher") :
      b.kind===2 ? "Saute à la frappe" : "";
    ecrire("bossNom").texte = tactique || b.boss!.nom;
    ecrire("bossVie").largeur = Math.max(0, (100 * b.hp) / b.pvMax) + "%";
  }
}
// Mid-game, another level means another game.
surPleinEcranQuitte(() => pause());
surNiveau((n) => {
  if (!started || gameover || online) return;
  reset();
  $("loadstatus").textContent = n.nom;
  $("start").textContent = "JOUER";
});
function showOverlay(title: string, desc: string, button: string) {
  void resterAllume(false);
  $("overlay").hidden = false;
  // In a game, the title makes way for what has just happened.
  $("overlay").classList.add("partie");
  $("mapdesc").textContent = online ? "" : "Changer de carte relance la partie";
  $("description").textContent = desc;
  $("loadstatus").textContent = title;
  $("start").textContent = button;
  $("restart").hidden = online || !started || gameover;
}
function pause(fromPeer = false) {
  if (banc) return;
  if (!active) return;
  scope(false);
  if (online) {
    // The host passes the pause on to the others.
    if (!fromPeer || !guest) send({ t: "pause" });
    suspend();
  }
  active = false;
  silence(true);
  runHeld = false;
  fireHeld = false;
  keys.clear();
  joyX = joyY = 0;
  document.exitPointerLock?.();
  showOverlay(
    "PAUSE",
    online
      ? "Tous les joueurs doivent reprendre."
      : "",
    "REPRENDRE",
  );
}
function reset() {
  rangerDefi();
  rafaleFin = degatsRecus = 0;
  cacher($("ficheArme"));
  inspection = reposMain = 0;
  cuisine.reset();
  guide();
  cuisine.carnet();
  $("talents").hidden = true;
  introduction = false;
  paroles.recommencer();
  for (const e of enemies) enterrer({ e });
  for (const c of chutes) enterrer(c);
  chutes.length = 0;
  enemies.length = 0;
  file.length = 0;
  reserve = points = 0;
  oublier();
  effets.vider();
  coiffes.vider();
  $("gains").innerHTML = "";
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
  pending = voulue = -1;
  throwing = duration = cool = 0;
  vertical = 0;
  yaw = 0;
  pitch = mountain ? -0.36 : 0;
  cam.position.set(0, walk(0, -7) + 1.68, -7);
  cam.rotation.set(mountain ? -0.36 : 0, 0, 0);
  if (online) preparerDeparts();
  resetSupplies();
  selectWeapon(0);
  gameover = false;
  nouvelle = -1;
  proposer(-1);
  rappel = 0;
  pivot = surCible = medailleFin = carteA = 0;
  soi.suite = 0;
  soi.chute = undefined;
  commentateur.recommencer();
  alertes.vider();
  $("medaille").hidden = true;
  if (online) setupPair();
  if (banc) {
    wave = 1;
    total = 15;
    for (let i = 0; i < total; i++) installer({ kind: population[i % population.length][0], x: 0, z: 0 });
    placementBanc();
  } else if (!versus && !guest) newWave();
  else total = 1;
}
// Same cast, camera arc and effect schedule on each run. Keep the real AI and animation loop.
const parcours = banc ? new Parcours() : undefined;
function placerRival(e: Enemy, i: number) {
  const a = (i % 5 - 2) * .3, d = 4 + Math.floor(i / 5) * 2.5;
  const x = Math.sin(a) * d, z = -7 + Math.cos(a) * d;
  e.root.position.set(x, walk(x, z), z);
  e.root.rotation.y = Math.PI + a;
  e.attack = 1 + i * .12;
}
function placementBanc() {
  enemies.forEach(placerRival);
}
let cycle = -1;
function sceneBanc(t: number, explosion: boolean) {
  yaw = .68 * Math.sin(t * 1.25);
  pitch = (mountain ? -.36 : 0) + .07 * Math.sin(t * .8);
  const c = Math.floor(t / 5);
  if (c !== cycle) {
    cycle = c;
    placementBanc();
  }
  const x = 2 * Math.sin(t * .7), z = -2, p = V(x, walk(x, z) + .4, z);
  if (explosion) effets.explosion(p, 5.5, 5);
  effets.nuee(p, 6, 3, Math.min(.1, engine.getDeltaTime() / 1000));
}
function jump() {
  if (hp && active && grounded) {
    grounded = false;
    vertical = 5.1;
    son(["pas1", "pas2"], { volume: 0.4 });
  }
}
// ---- Level of detail ------------------------------------------------------------
let ao: SSAO2RenderingPipeline | undefined;
/** Ambient occlusion only costs something while it exists. */
function relief(force: number) {
  if (mobile || simple || !SSAO2RenderingPipeline.IsSupported) return;
  if (!force === !ao) {
    if (ao) ao.totalStrength = force;
    return;
  }
  if (ao) {
    ao.dispose();
    ao = undefined;
    scene.disablePrePassRenderer();
  } else {
    ao = new SSAO2RenderingPipeline("Relief", scene, { ssaoRatio: 0.5, blurRatio: 1 }, [cam]);
    ao.samples = 16;
    ao.radius = 0.56;
    ao.totalStrength = force;
    ao.base = 0.12;
    ao.maxZ = 49;
  }
  // The film comes last, after the relief.
  pipeline.prepare();
}
/** Plants, grass and firs, as far and as many as the machine can take. */
function garnir(g: Vert) {
  peuplement.regler(g);
  shadow.eclaircir();
}
const gamme = images[mobile ? "mobile" : "bureau"];
let detail: Detail | undefined;
let ombreEnAttente = 0;
function appliquerOmbre() {
  if (!ombreEnAttente) return;
  shadow.regler(ombreEnAttente);
  ombreEnAttente = 0;
}
/** Recomputed when the window changes: another size, another number of pixels to draw. */
function cadrer() {
  if (!detail) return;
  const s = echelle(gamme[detail.image], canvas.clientWidth * canvas.clientHeight, devicePixelRatio, mobile);
  engine.setHardwareScalingLevel(simple && mobile && !detail.image ? 2.3 : s);
}
function detailler(d: Detail, tranquille = false) {
  const avant = detail;
  detail = { ...d };
  // Preserve close-range materials and hit feedback. Scale only debris.
  effets?.budget(leger ? (d.image < 3 ? .23 : d.image < 6 ? .32 : .4) : d.image < 3 ? .58 : 1);
  if (avant?.image !== d.image) {
    const i = gamme[d.image];
    cadrer();
    scene.shadowsEnabled = i.ombre > 0 && !(simple && !d.image);
    relief(i.relief);
    pipeline.bloomEnabled = i.fin;
    pipeline.samples = i.fin ? 4 : 1;
    if (!simple && i.ombre) ombreEnAttente = i.ombre;
    if (mobile && !software) shadow.rythme(i.ombre < 1024 ? 3 : 2);
  }
  if (!mobile || tranquille) appliquerOmbre();
  const g = vegetationDe(d, mobile);
  if (!avant || vegetationDe(avant, mobile) !== g) garnir(g);
}
// One memory per map: they do not cost the same. Not the first name used: levels found
// with another promise are forgotten.
const cleDetail = "tofaille.detail40." + level.id + (leger ? ".leger" : "");
const HAUT = mobile ? SOMMET_MOBILE : SOMMET;
function cranConnu() {
  // Where this machine ended up last time.
  try {
    const c = Number(localStorage.getItem(cleDetail) ?? NaN);
    if (Number.isInteger(c) && c >= 0 && c <= HAUT) return c;
  } catch {}
}
function retenir(c: number) {
  try {
    localStorage.setItem(cleDetail, String(c));
  } catch {}
}
const connu = cranConnu();
const regulateur = new Regulateur(
  // Without a memory, a guess: `mesurerMachine` takes over at the end of the loading.
  connu ?? (software ? 0 : mobile ? 5 : sobre ? 6 : ULTRA),
  (c) => {
    detailler(cranDe(c, mobile));
    retenir(c);
  },
  (a, b) => {
    const i = gamme[cranDe(a, mobile).image],
      j = gamme[cranDe(b, mobile).image];
    return !i.ombre !== !j.ombre || !i.relief !== !j.relief || i.fin !== j.fin;
  },
  HAUT,
);
/** Right after the loading: how long does this machine take to draw this very landscape? */
async function mesurerMachine() {
  if (software || document.hidden) return;
  const limite = performance.now() + 6000,
    cap = cam.rotation.y;
  /** Waits until the graphics card is done, not only until it has been told what to do. */
  const fini = async () => {
    if (engine instanceof WebGPUEngine) await (engine as any)._device.queue.onSubmittedWorkDone();
    else await engine.readPixels(0, 0, 1, 1);
  };
  const dessiner = (n: number) => {
    for (let k = 0; k < n; k++) {
      engine.beginFrame();
      scene.render();
      engine.endFrame();
    }
  };
  const chrono = async (n: number) => {
    const t = performance.now();
    dessiner(n);
    await fini();
    const ms = (performance.now() - t) / n;
    await souffler(true);
    return ms;
  };
  const mesure = await etalonner(regulateur.cran, HAUT, async (c) => {
    if (document.hidden || performance.now() > limite) return;
    detailler(cranDe(c, mobile), true);
    let ms = 0;
    // Two sides of the map. A phone does not draw its shadows every time: six pictures.
    for (const cote of [0, 2.1]) {
      cam.rotation.y = cap + cote;
      // The first picture after a change prepares it.
      await chrono(1);
      const vite = await chrono(2);
      // Hopeless at once: no need to insist.
      if (vite > 80) return vite;
      ms = Math.max(ms, await chrono(6));
    }
    return document.hidden ? undefined : ms;
  });
  cam.rotation.y = cap;
  // What was learnt in real fights weighs more than an empty landscape.
  const cran = connu === undefined ? mesure : clamp(mesure, Math.max(0, connu - 2), Math.min(HAUT, connu + 2));
  regulateur.cran = cran;
  retenir(cran);
  // Settled behind the menu, not on the first step.
  detailler(cranDe(cran, mobile), true);
  await chrono(1);
}
function quality() {
  detailler(cranDe(regulateur.cran, mobile), true);
  // The first seconds are spent preparing what has never been drawn yet.
  regulateur.pause(3);
}
let moteur = "";
/** Under the settings: what the machine is doing. */
function etatRendu() {
  const { image, vert } = detail!, fps = regulateur.fps;
  $("renderer").textContent =
    moteur +
    (fps ? " · " + Math.round(fps) + " FPS" : "") +
    " · végétation " +
    Math.round((vert / (verts.length - 1)) * 100) +
    " %" +
    (image < Math.min(6, gamme.length - 1) ? " · image allégée" : "") +
    (mobile ? " · " + engine.getRenderWidth() + "×" + engine.getRenderHeight() +
      " · palier " + regulateur.cran + "/" + HAUT : "");
}
function begin() {
  couperVoix();
  // The game may start by itself, once the world is loaded.
  if (!mobile && !navigator.userActivation.isActive)
    notify("Clique dans le jeu pour activer la souris");
  if (!started || gameover) {
    reset();
    started = true;
  }
  clockBase = performance.now();
  // The clocks have not run together during the pause.
  horloge.oublier();
  for (const j of joueurs) j.horloge.oublier();
  active = true;
  oublierImages();
  $("bilan").hidden = true;
  $<HTMLDetailsElement>("aide").open = $<HTMLDetailsElement>("manual").open = false;
  $("overlay").hidden = true;
  $("hud").hidden = false;
  quality();
  if (!banc && !mobile && navigator.userActivation.isActive)
    void canvas.requestPointerLock?.()?.catch?.(() => {});
  reveiller();
  void resterAllume(true);
  silence(false);
  prechauffer(
    "tir verrou explosion1 explosion2 corps1 corps2 tete1 tete2 terre1 terre2 bois1 bois2 pierre1 ecrase1 ecrase2 lancer1 lancer2 pas1 pas2 pas3 pas4 vague boss".split(" "),
  );
  nappe("ambiance_foret", 0.32);
  if (mill) nappe("ambiance_eau", 0.2);
}
/** Nothing on the playfield can be selected, copied, dragged or long-pressed. */
function empecherSelection() {
  const saisie = (t: EventTarget | null) =>
    t instanceof HTMLElement && !!t.closest("input, #token");
  for (const type of ["contextmenu", "selectstart", "dragstart"] as const)
    document.addEventListener(type, (e) => {
      if (!saisie(e.target)) e.preventDefault();
    });
  // iOS opens its callout from the touch itself: stop it on the playfield.
  $("hud").addEventListener(
    "touchstart",
    (e) => {
      if (e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
  document.addEventListener("dblclick", (e) => {
    if (!saisie(e.target)) e.preventDefault();
  });
}
/** A press that acts on touch, without waiting for a click. Enter still works. */
function appui(id: string, action: () => void) {
  $(id).addEventListener("pointerdown", (e) => {
    e.preventDefault();
    action();
  });
  $(id).addEventListener("click", (e) => {
    if (!e.detail) action();
  });
}
function controls() {
  empecherSelection();
  alertes = new Alertes($("alertes"));
  const look = (dx: number, dy: number, s = 0.0024) => {
    s *= (zoomed ? 0.25 : 1) * sensibilite * (aideVisee ? frein(proie, loupe(), force()) : 1);
    yaw += dx * s;
    pitch = clamp(pitch + dy * s, -1.32, 1.32);
  };
  document.addEventListener("keydown", (e) => {
    if(banc) return;
    const k = e.key.toLowerCase();
    if (!online && k === "g" && active) {
      pause();
      $<HTMLDetailsElement>("aide").open = $<HTMLDetailsElement>("manual").open = true;
      return;
    }
    if (k === "escape") {
      pause();
      return;
    }
    if (!active) return;
    if (k === "v" && !e.repeat && weapon === 7) scope(!zoomed);
    if (k === "x" && !e.repeat) demiTour();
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
  appui("zoom", () => scope(!zoomed));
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
  // A thumb lifted from the stick must not stop the fire of the other one.
  window.addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse") fireHeld = false;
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
  $("restart").onclick = () => {
    reset();
    start();
  };
  appui("pause", () => pause());
  appui("jump", jump);
  $("run").onpointerdown = (e) => {
    e.currentTarget && $("run").setPointerCapture(e.pointerId);
    runHeld = true;
  };
  $("run").onpointerup = $("run").onpointercancel = () => (runHeld = false);
  // The thumb that fires also aims: slide without letting go.
  let vx = 0,
    vy = 0;
  // The second one is for the left index finger, in the "claw" layout.
  for (const id of ["fire", "fire2"]) {
    const b = $(id);
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      vx = e.clientX;
      vy = e.clientY;
      fireHeld = true;
      fire();
    };
    b.onpointermove = (e) => {
      if (id !== "fire" || !b.hasPointerCapture(e.pointerId) || e.pointerType === "mouse") return;
      look(e.clientX - vx, e.clientY - vy, 0.006);
      vx = e.clientX;
      vy = e.clientY;
    };
    b.onpointerup = b.onpointercancel = () => (fireHeld = false);
  }
  appui("demitour", demiTour);
  appui("equiper", () => nouvelle >= 0 && selectWeapon(nouvelle));
  // The stick comes under the thumb, wherever it lands on the left. Pushed right to the
  // edge, forward: running.
  const joystick = $("joystick"),
    zone = $("movezone");
  let jx = 0,
    jy = 0,
    pousse = false;
  function j(e: PointerEvent) {
    const r = joystick.offsetWidth * 0.37;
    let x = (e.clientX - jx) / r,
      y = (e.clientY - jy) / r;
    const n = Math.hypot(x, y);
    if (n > 1) {
      x /= n;
      y /= n;
    }
    joyX = x;
    joyY = y;
    const court = n > 1.35 && y < -0.5;
    if (court !== pousse) {
      pousse = runHeld = court;
      joystick.classList.toggle("court", court);
    }
    $("stick").style.transform = "translate(" + x * r + "px," + y * r + "px)";
  }
  zone.onpointerdown = (e) => {
    zone.setPointerCapture(e.pointerId);
    const b = joystick.getBoundingClientRect(),
      demi = b.width / 2,
      // Close to the drawn stick, it does not move: habits are kept.
      pres = Math.hypot(e.clientX - b.left - demi, e.clientY - b.top - demi) < demi;
    jx = pres ? b.left + demi : Math.max(demi + 6, e.clientX);
    jy = pres ? b.top + demi : Math.min(ecran.h - demi - 6, e.clientY);
    joystick.style.translate = jx - b.left - demi + "px " + (jy - b.top - demi) + "px";
    joystick.classList.add("tenu");
    j(e);
  };
  zone.onpointermove = (e) => {
    if (zone.hasPointerCapture(e.pointerId)) j(e);
  };
  zone.onpointerup = zone.onpointercancel = () => {
    joyX = joyY = 0;
    if (pousse) runHeld = pousse = false;
    joystick.classList.remove("tenu", "court");
    joystick.style.translate = $("stick").style.transform = "none";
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
  window.addEventListener("resize", () => {
    engine.resize();
    cadrer();
  });
}
export async function init() {
  // Another map is chosen: give the graphics card and the sound back at once.
  surDepart(() => {
    toutArreter();
    active = false;
    couperVoix();
    silence(true);
    engine?.stopRenderLoop();
    scene?.dispose();
    engine?.dispose();
  });
  avancement(0.12);
  Tools.PreprocessUrl = actif;
  suivreProgression((p) => avancement(0.25 + 0.6 * p));
  guide();
  try {
    if (!mobile && !new URLSearchParams(location.search).has("webgl") && (await WebGPUEngine.IsSupportedAsync)) {
      const gpu = new WebGPUEngine(canvas, { antialias: true, powerPreference: "high-performance" });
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
  if (abandonne()) {
    engine.dispose();
    return;
  }
  // Pictures are decoded away from the main thread, as WebGPU already does.
  if (!(engine instanceof WebGPUEngine)) {
    const traits = engine._features;
    traits.forceBitmapOverHTMLImageElement = traits.needsInvertingBitmap = true;
  }
  scene = new Scene(engine);
  scene.clearColor = new Color4(0.64, 0.73, 0.75, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor = mountain ? new Color3(.64,.705,.79) : mill ? new Color3(.52,.61,.62) : new Color3(.68,.704,.67);
  scene.fogDensity = mountain ? .0051 : mill ? .009 : .0072;
  scene.ambientColor = new Color3(0.35, 0.38, 0.32);
  cam = new UniversalCamera("FPS", V(0, walk(0, -7) + 1.68, -7), scene);
  cam.minZ = 0.08;
  cam.maxZ = 360;
  cam.fov = 1.04;
  // Otherwise Babylon keeps the tilt of the last shake, and the horizon leans
  // as soon as the player looks round.
  cam.updateUpVectorFromRotation = true;
  cam.rotation.set(mountain ? -0.36 : 0, 0, 0);
  scene.activeCamera = cam;
  const hemi = new HemisphericLight("Ciel", V(0, 1, 0), scene);
  // The sky only fills in: what lights and shines is the sun, which casts shadows.
  hemi.specular = Color3.Black();
  hemi.intensity = mill ? .57 : .43;
  hemi.diffuse.set(0.86, 0.91, 1);
  hemi.groundColor = new Color3(0.48, 0.48, 0.42);
  sun = new DirectionalLight("Soleil", V(-0.96, -0.8, 0.36), scene);
  sun.position = V(54, 45, -20);
  sun.intensity = mountain ? 4.55 : mill ? 3.26 : 4.36;
  sun.diffuse = mill ? new Color3(.94,.97,1) : mountain ? new Color3(1,.866,.724) : new Color3(1,.85,.66);
  shadow = software
    ? new Ombres(sun, 512, 20)
    : mobile
      ? new Ombres(sun, 1024, 20, 2)
      : new Ombres(sun, 4096, 42);
  scene.onBeforeRenderObservable.add(() => {
    shadow.suivre(cam, engine.getDeltaTime() / 1000);
    peuplement.suivre(cam);
    const vu = champ();
    candidats.suivre(
      supplies.map((s) => s.root),
      (n) => vu(n.position, 1.6),
    );
  });
  pipeline = new DefaultRenderingPipeline("Film", true, scene, [cam]);
  pipeline.fxaaEnabled = true;
  pipeline.imageProcessingEnabled = true;
  pipeline.imageProcessing.toneMappingEnabled = true;
  pipeline.imageProcessing.toneMappingType =
    ImageProcessingConfiguration.TONEMAPPING_ACES;
  pipeline.imageProcessing.contrast = mill ? 1.13 : 1.16;
  pipeline.imageProcessing.exposure = mill ? 1.43 : 1.35;
  const teintes = new ColorCurves();
  teintes.globalSaturation = mill ? -8 : mountain ? -3 : 1;
  // Warm where the sun strikes, cool in the shade.
  teintes.highlightsHue = 38;
  teintes.highlightsDensity = 22;
  teintes.shadowsHue = 215;
  teintes.shadowsDensity = mountain ? 29 : mill ? 21 : 18;
  pipeline.imageProcessing.colorCurvesEnabled = true;
  pipeline.imageProcessing.colorCurves = teintes;
  pipeline.bloomEnabled = false;
  pipeline.bloomThreshold = 0.85;
  pipeline.bloomWeight = 0.073;
  peuplement = new Peuplement(scene);
  candidats = new Candidats(scene);
  shadow.semes = (x, z, touche) => peuplement.ombrer(x, z, touche);
  await pret;
  shade = contact(scene);
  effets = new Effets(scene, walk, leger);
  coiffes = new Coiffes(scene, walk, leger, (m) => shadow.addShadowCaster(m));
  await groundMesh();
  await souffler();
  if (meadow) farm();
  else landmarks();
  abris();
  clore();
  batiment();
  eparpiller();
  avancement(0.25);
  await souffler();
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
  await Promise.all([
    chargerVivants(scene, assets + "vivants/", especes(), leger),
    details(),
    decor(),
    forest(),
    vegetation(),
  ]);
  await souffler();
  environment();
  peuplement.finir();
  riviere?.refleter(
    scene.meshes.filter(
      (m) => m !== riviere!.eau && !/^(Occlusion|Contact|Prairie|Herbier|Fourré|Fougère|Semis|Projectile|Silhouette|Support)/.test(m.name),
    ),
    (oui) => {
      peuplement.tout = oui;
      peuplement.regler(verts[verts.length - 1]);
      peuplement.suivre(cam);
      if (!oui && detail) garnir(vegetationDe(detail, mobile));
    },
  );
  await souffler();
  etancher();
  combler();
  ranger();
  avancement(0.88);
  fondCarte = await peindre(
    {
      sol: (x, z) =>
        !dedans(x, z)
          ? [22, 34, 26]
          : mill && Math.abs(z - 4) < 4.4 && !bridge(x, z)
          ? [58, 104, 122]
          : batie(x, z)
            ? [138, 132, 114]
            : Math.abs(x - trail(z)) < 1.7 && Math.abs(z) < 68
              ? [140, 124, 88]
              : ((h) => [48 + h, 72 + h, 52 + h] as [number, number, number])(clamp(terrain(x, z) * 1.4, -14, 34)),
      obstacles: obstacles.filter((o) => !o.bord && dedans(o.x, o.z)),
      lisiere,
    },
    () => (essouffle() ? souffler() : undefined),
  );
  await cartographier(
    (x, z) =>
      blocked(x, z, RAYON)
        ? 1
        : mill && terrain(x, z) < -0.3 && !bridge(x, z)
          ? 2
          : 0,
    blocked,
  );
  acces.tout(0, -7);
  accesPret = true;
  avancement(0.93);
  heldObject(0);
  gesture(0, 0);
  controls();
  quality();
  // Compile the shaders now, in the background, rather than on the first steps.
  // One at a time: all at once, they would freeze the menu.
  await repeter();
  await Promise.race([
    scene.whenReadyAsync(true),
    new Promise((r) => setTimeout(r, 12000)),
  ]);
  avancement(0.98);
  await souffler(true);
  await mesurerMachine();
  let fini = 0,
    cout = 0,
    precedent = 0,
    visible = true,
    affiche = 0;
  // Throttle BEFORE Babylon measures delta time. This also keeps Havok, rig clips
  // and shadow updates on the same clock on 90/120 Hz devices.
  if(mobile) engine.maxFPS = 60;
  engine.runRenderLoop(() => {
    const debut = performance.now();
    if(document.hidden && banc){visible=false; return}
    // Behind the menu, a slow machine draws less often so that the menu stays lively.
    // Save battery behind the lobby. With two tabs on a software GPU,
    // rendering the idle host can otherwise starve the guest's shader compilation.
    if (!active && debut - fini < (online ? 2000 : Math.max(50, Math.min(1000, (cout - 12) * 2)))) {
      precedent = 0;
      return;
    }
    const frameSeconds = visible ? Math.min(engine.getDeltaTime() / 1000, 1) : 0;
    visible = true;
    if(parcours && active){
      parcours.image(debut, moteur, engine.getRenderWidth() + "×" + engine.getRenderHeight(), regulateur.cran + "/" + HAUT, sceneBanc);
      if(parcours.chrono.fini){engine.stopRenderLoop();silence(true);void resterAllume(false);return}
    }
    update(Math.min(frameSeconds, 0.1), frameSeconds);
    scene.physicsEnabled = active;
    scene.animationsEnabled = active;
    scene.render();
    fini = performance.now();
    cout = fini - debut;
    if (active) compterImage(debut);
    if (document.hidden) precedent = 0;
    else {
      if (precedent) {
        if (active) {
          regulateur.mesurer((debut - precedent) / 1000, nextWave > 0);
          // Apply the last requested shadow size once the wave ends.
          if (nextWave > 0 && ombreEnAttente) appliquerOmbre();
          if (regulateur.epuise && !leger) {
            regulateur.epuise = false;
            demanderAllege();
          }
        }
      }
      precedent = debut;
    }
    if (!active && debut - affiche > 1000) {
      affiche = debut;
      etatRendu();
    }
  });
  document.addEventListener("visibilitychange", () => {
    visible=false; precedent=0; regulateur.pause(2);
  });
  moteur =
    (engine instanceof WebGPUEngine
      ? "WebGPU"
      : "WebGL " + (engine as Engine).webGLVersion) +
    " · " +
    (physics ? "Havok" : "balistique");
  etatRendu();
  brancher(
    begin,
    () => {
      active = false;
      document.exitPointerLock?.();
    },
    receive,
    quitter,
    () => {
      // The host stops here: the score stands as it is.
      if (guest || !started || gameover) return;
      const presents = [...new Set(joueurs.map((j) => j.camp))],
        tete = Math.max(...presents.map((c) => score[c]));
      finish(versus ? presents.filter((c) => score[c] === tete) : [], true);
    },
  );
  (window as any).__game = {
    cuisine,
    get mission(){ return {defi,refuge,chute,perdu}; },
    get net() {
      return {
        online,
        guest,
        versus,
        timed: !!format.duree,
        score,
        remaining,
        moi,
        joueurs,
        otherHP: autres()[0]?.hp,
        remote: autres()[0]?.pos,
        respawn,
        gameover,
        retard,
        delai: horloge.delai,
        ghosts: ghosts.size,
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
    set hp(v: number) {
      hp = v;
    },
    get projectiles() {
      return projectiles.length;
    },
    get position() {
      return cam.position.clone();
    },
    fire,
    pas: (dt: number) => update(dt),
    viser(cap: number, hauteur: number) {
      yaw = cap;
      pitch = hauteur;
    },
    /** Place a rival at once, for tests and captures. */
    convoquer(kind: number, x: number, z: number, boss = false, mini = false) {
      return installer({
        kind,
        x,
        z,
        mini,
        boss: boss
          ? patrons.find((b) => b.kind === kind) ??
            { kind, nom: "ESSAI", echelle: 1.5, pv: 8, degats: 1.4, vitesse: 1, mignons: "MIGNONS" }
          : undefined,
      });
    },
    /** Replace the current wave by this exact cast, spread far away. */
    vague(kinds: number[]) {
      rangerDefi();
      for (const e of enemies) enterrer({ e });
      introduction = false;
      enemies.length = file.length = 0;
      reserve = 0;
      nextWave = 0;
      dossardParti = false;
      total = kinds.length;
      kinds.forEach((k, i) => installer({ kind: k, x: 26 + i, z: -12 }));
    },
    file,
    get restants() {
      return enemies.length + reserve;
    },
    population: population.map(([k]) => k),
    fiches,
    percuter,
    bloque: blocked,
    champs,
    direct,
    inscrire,
    record,
    get points() {
      return points;
    },
    get niveau() {
      return niveau;
    },
    regulateur,
    commentateur,
    get alertes() {
      return alertes;
    },
    recompenser: () => recompenser(soi),
    get appuye() {
      return fireHeld;
    },
    /** Puts a weapon at the player's feet, and lets it be picked up. */
    ramasser(w: number) {
      const s = supplies.find((q) => q.w === w)!;
      s.ready = 0;
      s.root.position.copyFrom(soi.pos);
      gather();
      return ammo[w];
    },
    demiTour,
    get instant() {
      return elapsed;
    },
    get munitions() {
      return ammo;
    },
    get proie() {
      return proie;
    },
    verts,
    detailler,
    get detail() {
      return detail;
    },
    composer,
    patrons,
    newWave,
    damageEnemy,
    effets,
    coiffes,
    solides: solids,
    get peuplement() {
      return peuplement;
    },
    salir,
    poison,
    damagePlayer,
    gather,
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
  cuisine.carnet();
  mondePret(begin);
  if(banc){begin();silence(true);}
}
