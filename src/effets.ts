import {
  type AbstractMesh,
  Color3,
  Color4,
  DynamicTexture,
  InstancedMesh,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  PBRMaterial,
  PointLight,
  Quaternion,
  Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
export type Matiere = "terre" | "bois" | "pierre" | "eau" | "corps";
const rng = (a: number, b: number) => a + Math.random() * (b - a);
const teinte = (r: number, g: number, b: number, a = 1) => new Color4(r, g, b, a);

/** Soft, billowing sprites painted once from layered noise. */
function sprite(
  scene: Scene,
  nom: string,
  taille: number,
  peindre: (c: CanvasRenderingContext2D, n: number) => void,
) {
  const t = new DynamicTexture(nom, taille, scene, true);
  peindre(t.getContext() as unknown as CanvasRenderingContext2D, taille);
  t.hasAlpha = true;
  t.update(false);
  return t;
}
const bouffee = (dur: number, grain: number) => (
  c: CanvasRenderingContext2D,
  n: number,
) => {
  const im = c.createImageData(n, n),
    s = Math.random() * 90;
  // Value noise with five octaves, eroded towards the rim.
  const h = (x: number, y: number) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + s) * 43758.5453;
    return v - Math.floor(v);
  };
  const lisse = (x: number, y: number) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    let u = x - i,
      v = y - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    return (
      (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) +
      (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
    );
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / n) * 2 - 1,
        v = (y / n) * 2 - 1,
        r = Math.hypot(u, v);
      let f = 0,
        a = 0.5,
        k = grain;
      for (let o = 0; o < 5; o++) {
        f += a * lisse(u * k + 7, v * k + 3);
        a *= 0.52;
        k *= 2.1;
      }
      const m = Math.max(0, Math.min(1, (1 - r - (1 - f) * dur + 0.12) * 2.6));
      const jour = 150 + 105 * Math.max(0, Math.min(1, f * 1.25 - v * 0.28));
      const i = (y * n + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = jour;
      im.data[i + 3] = 255 * m * m * (3 - 2 * m);
    }
  c.putImageData(im, 0, 0);
};
/** Colour of each food once squashed: heart, edge, bits. The green sweet only burns. */
type Sauce = [string, string, string];
const SAUCES: (Sauce | null)[] = [
  ["#ecd694", "#c9a75a", "#8a5c33"],
  ["#e2ae4c", "#b5782a", "#7c4a1c"],
  ["#b9564a", "#8a332c", "#ead9c8"],
  ["#f3dfa6", "#d98f3a", "#c4662a"],
  ["#5a2a7c", "#2e1450", "#241238"],
  ["#dba79a", "#b8766a", "#f3e2d8"],
  null,
  ["#f0b732", "#c98216", "#8f5510"],
];
/** How wide, in metres. */
const TAILLES = [0.78, 0.85, 0.34, 1.05, 0.3, 0.6, 0, 0.4];
/**
 * A squashed handful: a thick heart, fingers thrown outwards, drops, and runs downwards.
 * Painted as a height first; colour, thickness and light all come from it.
 */
function sauce(scene: Scene, [coeur, bord, grumeau]: Sauce, graine: number, leger: boolean) {
  const n = leger ? 128 : 256,
    h = new Float32Array(n * n),
    alea = ((g: number) => () => (g = (g * 16807) % 2147483647) / 2147483647)(graine * 7919 + coeur.charCodeAt(1) * 31 + 11),
    entre = (a: number, b: number) => a + alea() * (b - a);
  const goutte = (x: number, y: number, r: number, e = 1) => {
    const x0 = Math.max(0, Math.floor((x - r) * n)), x1 = Math.min(n - 1, Math.ceil((x + r) * n)),
      y0 = Math.max(0, Math.floor((y - r) * n)), y1 = Math.min(n - 1, Math.ceil((y + r) * n));
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const d = Math.hypot(i / n - x, j / n - y) / r;
        if (d < 1) h[j * n + i] += e * (1 - d * d) ** 2;
      }
  };
  goutte(0.5, 0.44, 0.24, 1.5);
  for (let i = 0; i < 9; i++) {
    const a = entre(0, 6.283);
    goutte(0.5 + Math.cos(a) * 0.12, 0.44 + Math.sin(a) * 0.12, entre(0.07, 0.15), entre(0.5, 1));
  }
  // Fingers: smaller and smaller, with a drop at the end.
  const doigts = 11;
  for (let i = 0; i < doigts; i++) {
    const a = (i / doigts) * 6.283 + entre(-0.25, 0.25),
      l = entre(0.2, 0.4);
    for (let u = 0.3; u < 1; u += 0.045)
      goutte(0.5 + Math.cos(a) * l * u, 0.44 + Math.sin(a) * l * u, 0.042 * (1.15 - u), 0.75);
    goutte(0.5 + Math.cos(a) * l, 0.44 + Math.sin(a) * l, entre(0.016, 0.034), 1);
  }
  for (let i = 0; i < 16; i++) {
    const a = entre(0, 6.283),
      l = entre(0.28, 0.45);
    goutte(0.5 + Math.cos(a) * l, 0.45 + Math.sin(a) * l, entre(0.006, 0.02), 1);
  }
  for (let i = 0; i < 4; i++) {
    const x = entre(0.36, 0.64),
      y1 = entre(0.7, 0.96);
    for (let y = 0.5; y < y1; y += 0.012) goutte(x + Math.sin(y * 20 + i) * 0.004, y, 0.019, 0.42);
    goutte(x, y1, 0.026, 0.9);
  }
  // Lumps.
  const bosses = new Float32Array(n * n),
    pente = (i: number, j: number) => {
      const k = Math.max(0, Math.min(n - 1, j)) * n + Math.max(0, Math.min(n - 1, i));
      return Math.min(1.5, h[k]) + bosses[k];
    };
  for (let k = 0; k < 26; k++) {
    const x = entre(0.32, 0.68), y = entre(0.28, 0.62), r = entre(0.012, 0.034);
    for (let j = Math.floor((y - r) * n); j < (y + r) * n; j++)
      for (let i = Math.floor((x - r) * n); i < (x + r) * n; i++) {
        const d = Math.hypot(i / n - x, j / n - y) / r;
        if (d < 1) bosses[j * n + i] = Math.max(bosses[j * n + i], 0.5 * Math.sqrt(1 - d * d));
      }
  }
  const c = [coeur, bord, grumeau].map((x) => Color3.FromHexString(x)),
    peindre = (nom: string, pixel: (i: number, j: number) => number[]) =>
      sprite(scene, nom, n, (g) => {
        const im = g.createImageData(n, n);
        // Upside down: a texture starts at the bottom, and the runs have to go downwards.
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) im.data.set(pixel(i, j), ((n - 1 - j) * n + i) * 4);
        g.putImageData(im, 0, 0);
      });
  const m = new PBRMaterial("Tache " + coeur + graine, scene);
  m.albedoTexture = peindre("Tache", (i, j) => {
    const v = h[j * n + i],
      e = Math.min(1, Math.max(0, (v - 0.18) / 0.75)),
      b = bosses[j * n + i] * 1.5,
      t = 0.88 + 0.12 * alea();
    return [
      ...(["r", "g", "b"] as const).map((k) => 255 * t * ((c[1][k] * (1 - e) + c[0][k] * e) * (1 - b * 0.75) + c[2][k] * b * 0.75)),
      255 * Math.min(1, Math.max(0, (v - 0.1) / 0.12)),
    ];
  });
  if (!leger)
    m.bumpTexture = peindre("Relief", (i, j) => {
      const q = new Vector3(pente(i - 1, j) - pente(i + 1, j), pente(i, j + 1) - pente(i, j - 1), 0.42).normalize();
      return [128 + 127 * q.x, 128 + 127 * q.y, 128 + 127 * q.z, 255];
    });
  m.useAlphaFromAlbedoTexture = true;
  m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
  m.metallic = 0;
  m.roughness = 0.5;
  // Full sun would burn the pale sauces out.
  m.directIntensity = 0.72;
  m.zOffset = -2;
  m.disableDepthWrite = true;
  m.backFaceCulling = false;
  m.twoSidedLighting = true;
  return m;
}
type Salve = {
  p: Vector3;
  n: number;
  c1: Color4;
  c2: Color4;
  fin?: Color4;
  d1: Vector3;
  d2: Vector3;
  force: [number, number];
  taille: [number, number];
  vie: [number, number];
  etendue?: number;
  dessous?: number;
};
/** One long-lived particle system per kind of matter; bursts wait their turn. */
class Jet {
  private file: Salve[] = [];
  readonly ps: ParticleSystem;
  constructor(
    nom: string,
    scene: Scene,
    texture: DynamicTexture,
    capacite: number,
    additif: boolean,
    gravite: number,
    croissance: [number, number],
    freine = 0,
  ) {
    const p = (this.ps = new ParticleSystem(nom, capacite, scene));
    p.particleTexture = texture;
    p.blendMode = additif
      ? ParticleSystem.BLENDMODE_ADD
      : ParticleSystem.BLENDMODE_STANDARD;
    p.gravity = new Vector3(0, gravite, 0);
    p.minAngularSpeed = -0.9;
    p.maxAngularSpeed = 0.9;
    p.minInitialRotation = 0;
    p.maxInitialRotation = 6.28;
    p.addSizeGradient(0, croissance[0]);
    p.addSizeGradient(1, croissance[1]);
    if (freine) {
      p.addLimitVelocityGradient(0, 40);
      p.addLimitVelocityGradient(0.12, 2.2);
      p.addLimitVelocityGradient(1, 0.35);
      p.limitVelocityDamping = freine;
    }
    p.emitRate = 0;
    p.manualEmitCount = 0;
    p.updateSpeed = 1 / 60;
    p.start();
  }
  lancer(s: Salve) {
    if (this.file.length < 24) this.file.push(s);
  }
  tick() {
    const s = this.file.shift();
    if (!s) return;
    const p = this.ps,
      e = s.etendue ?? 0.05;
    p.emitter = s.p;
    p.minEmitBox.set(-e, s.dessous ?? -e, -e);
    p.maxEmitBox.set(e, e, e);
    p.color1 = s.c1;
    p.color2 = s.c2;
    p.colorDead = s.fin ?? new Color4(s.c2.r, s.c2.g, s.c2.b, 0);
    p.direction1 = s.d1;
    p.direction2 = s.d2;
    [p.minEmitPower, p.maxEmitPower] = s.force;
    [p.minSize, p.maxSize] = [1, 1];
    [p.minScaleX, p.maxScaleX] = s.taille;
    p.minScaleY = s.taille[0];
    p.maxScaleY = s.taille[1];
    [p.minLifeTime, p.maxLifeTime] = s.vie;
    p.manualEmitCount = s.n;
  }
}
type Eclat = {
  m: InstancedMesh;
  v: Vector3;
  w: Vector3;
  t: number;
  taille: number;
};
type Marque = { m: Mesh | InstancedMesh; t: number };

export class Effets {
  private jets: Record<string, Jet>;
  private eclats: Eclat[] = [];
  private modeles: Record<string, Mesh>;
  private marques: Marque[] = [];
  private taches: Record<string, Mesh>;
  /** By food: the pieces it breaks into, and the stains it leaves. */
  private restes: { m: Mesh; n: number }[];
  private empreintes: PBRMaterial[][];
  private lampe: PointLight;
  private eclair = 0;
  private ondes: { m: Mesh; t: number; r: number }[] = [];
  private k: number;
  budget(k:number) { this.k=k; }
  secousse = 0;
  constructor(
    private scene: Scene,
    private sol: (x: number, z: number) => number,
    leger: boolean,
  ) {
    this.k = leger ? 0.4 : 1;
    const fumee = sprite(scene, "Fumée", 128, bouffee(0.95, 2.6)),
      flamme = sprite(scene, "Flamme", 128, bouffee(1.25, 3.4)),
      grain = sprite(scene, "Grain", 32, (c, n) => {
        const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.45, "rgba(255,255,255,.95)");
        g.addColorStop(0.7, "rgba(255,255,255,.35)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g;
        c.fillRect(0, 0, n, n);
      });
    const cap = (n: number) => Math.ceil(n * this.k);
    this.jets = {
      fumee: new Jet("Fumées", scene, fumee, cap(420), false, 0.55, [0.45, 2.3], 0.24),
      poussiere: new Jet("Poussières", scene, fumee, cap(420), false, -0.35, [0.5, 1.9], 0.3),
      feu: new Jet("Boules de feu", scene, flamme, cap(200), true, 1.6, [0.55, 1.75], 0.3),
      braise: new Jet("Braises", scene, grain, cap(420), true, -7.5, [1, 0.35]),
      miette: new Jet("Miettes", scene, grain, cap(520), false, -9.8, [1, 0.8]),
      nuage: new Jet("Nuées", scene, fumee, cap(520), false, 0.05, [0.7, 1.5], 0.2),
    };
    this.lampe = new PointLight("Éclair", Vector3.Zero(), scene);
    this.lampe.diffuse = new Color3(1, 0.68, 0.36);
    this.lampe.range = 26;
    this.lampe.intensity = 0;
    const mat = (nom: string, hex: string) => {
      const m = new PBRMaterial("éclat " + nom, scene);
      m.albedoColor = Color3.FromHexString(hex).toLinearSpace();
      m.metallic = 0;
      m.roughness = 0.9;
      return m;
    };
    const modele = (nom: string, hex: string, l: number, h: number, p: number) => {
      const m = MeshBuilder.CreateIcoSphere(
        "Éclat " + nom,
        { radius: 1, radiusX: l * 0.75, radiusY: h * 0.75, radiusZ: p * 0.75, subdivisions: 1, flat: true, updatable: true },
        scene,
      );
      // Broken, not cut: each corner is pushed its own way.
      const q = m.getVerticesData("position")!;
      for (let i = 0; i < q.length; i += 3) {
        const k = 1 + 0.38 * Math.sin(q[i] * 700 + q[i + 1] * 430 + q[i + 2] * 910);
        for (let j = 0; j < 3; j++) q[i + j] *= k;
      }
      m.updateVerticesData("position", q);
      m.createNormals(true);
      m.material = mat(nom, hex);
      m.isVisible = false;
      m.isPickable = false;
      return m;
    };
    this.modeles = {
      bois: modele("bois", "#8d6a45", 0.016, 0.075, 0.01),
      pierre: modele("pierre", "#77736b", 0.034, 0.026, 0.03),
      terre: modele("terre", "#4a3a28", 0.032, 0.026, 0.034),
    };
    // What is left of each kind of food, with its skin on one side and its flesh on the other.
    const chair = new PBRMaterial("éclat chair", scene);
    chair.metallic = 0;
    chair.roughness = 0.9;
    const morceau = (nom: string, m: Mesh, peau: string, dedans: string, coupe: (p: Vector3) => boolean) => {
      const p = m.getVerticesData("position")!,
        c1 = Color3.FromHexString(peau).toLinearSpace(),
        c2 = Color3.FromHexString(dedans).toLinearSpace(),
        teintes: number[] = [];
      for (let i = 0; i < p.length; i += 3) {
        const c = coupe(Vector3.FromArray(p, i)) ? c2 : c1,
          k = 0.86 + 0.14 * Math.sin(i * 12.9);
        teintes.push(c.r * k, c.g * k, c.b * k, 1);
      }
      m.setVerticesData("color", teintes);
      m.name = "Éclat " + nom;
      m.material = chair;
      m.isVisible = false;
      m.isPickable = false;
      return m;
    };
    /** A lump cut in two: round and rough on one side, flat on the other. */
    const quartier = (nom: string, r: number, peau: string, dedans: string) => {
      const m = MeshBuilder.CreateIcoSphere(nom, { radius: r, subdivisions: 3, flat: false, updatable: true }, scene),
        p = m.getVerticesData("position")!;
      for (let i = 0; i < p.length; i += 3) {
        const bosse = 1 + 0.16 * Math.sin(p[i] * 90 + p[i + 1] * 130) * Math.cos(p[i + 2] * 110);
        p[i + 1] = p[i + 1] < 0 ? p[i + 1] * 0.12 : p[i + 1] * bosse * 0.8;
        p[i] *= bosse * 1.15;
      }
      m.updateVerticesData("position", p);
      m.createNormals(true);
      return morceau(nom, m, peau, dedans, (q) => q.y < r * 0.12);
    };
    const boite = (nom: string, x: number, y: number, z: number, peau: string, dedans: string) =>
      morceau(nom, MeshBuilder.CreateBox(nom, { width: x, height: y, depth: z }, scene), peau, dedans, (q) => q.x > 0);
    this.restes = [
      { m: quartier("patate", 0.046, "#7d5a38", "#e6cf8e"), n: 10 },
      { m: boite("tofaille", 0.05, 0.034, 0.044, "#c98a2e", "#f0cd72"), n: 12 },
      {
        m: morceau(
          "saucisson",
          MeshBuilder.CreateCylinder("saucisson", { diameter: 0.085, height: 0.012, tessellation: 14 }, scene),
          "#e8dccb",
          "#8a2f2a",
          (q) => Math.hypot(q.x, q.z) < 0.04 || Math.abs(q.y) > 0.005,
        ),
        n: 6,
      },
      { m: quartier("munster", 0.05, "#bd7a3a", "#efdcae"), n: 9 },
      { m: quartier("brimbelle", 0.02, "#33235e", "#7d2f7c"), n: 3 },
      { m: boite("lard", 0.1, 0.012, 0.03, "#b5524e", "#f0d9cc"), n: 8 },
      { m: quartier("pastille", 0.03, "#1f9d6c", "#a7f0cf"), n: 8 },
      { m: quartier("mirabelle", 0.026, "#e39a1c", "#f7cf5a"), n: 4 },
    ];
    const tache = (nom: string, dessin: (c: CanvasRenderingContext2D) => void) => {
      const t = sprite(scene, nom, 128, dessin);
      const m = new StandardMaterial(nom, scene);
      m.diffuseTexture = t;
      m.useAlphaFromDiffuseTexture = true;
      m.specularColor = Color3.Black();
      m.zOffset = -3;
      m.disableDepthWrite = true;
      m.backFaceCulling = false;
      const p = MeshBuilder.CreatePlane(nom, { size: 1 }, scene);
      p.material = m;
      p.isVisible = false;
      p.isPickable = false;
      return p;
    };
    this.empreintes = SAUCES.map((c) =>
      c ? Array.from({ length: leger ? 1 : 3 }, (_, i) => sauce(scene, c, i, leger)) : [],
    );
    this.taches = {
      brulure: tache("Brûlure", (c) => {
        bouffee(0.85, 3)(c, 128);
        c.globalCompositeOperation = "source-in";
        const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
        g.addColorStop(0, "rgba(12,10,8,.96)");
        g.addColorStop(0.6, "rgba(28,23,17,.82)");
        g.addColorStop(1, "rgba(52,42,30,.4)");
        c.fillStyle = g;
        c.fillRect(0, 0, 128, 128);
        c.globalCompositeOperation = "source-over";
      }),
      trou: tache("Impact", (c) => {
        const g = c.createRadialGradient(64, 64, 2, 64, 64, 46);
        g.addColorStop(0, "rgba(6,5,4,1)");
        g.addColorStop(0.22, "rgba(14,12,10,.95)");
        g.addColorStop(0.34, "rgba(120,112,100,.6)");
        g.addColorStop(1, "rgba(120,112,100,0)");
        c.fillStyle = g;
        c.fillRect(0, 0, 128, 128);
      }),
    };
  }
  /**
   * The stain left by a throw. On a wall, a rock or a log it follows the shape of what it
   * lands on, and runs down a little; on the ground it is a simple patch.
   */
  tacher(p: Vector3, n: Vector3, aliment: number, support?: AbstractMesh) {
    const choix = this.empreintes[aliment];
    if (!choix?.length) return;
    const m = choix[Math.floor(Math.random() * choix.length)],
      t = TAILLES[aliment] * rng(0.8, 1.2),
      mur = Math.abs(n.y) < 0.6;
    if (support) {
      const d = MeshBuilder.CreateDecal("Tache", support, {
        position: p,
        normal: n,
        size: new Vector3(t, t, Math.min(0.4, t)),
        angle: mur ? rng(-0.25, 0.25) : rng(0, 6.28),
        cullBackFaces: false,
      });
      if (!d.getTotalVertices()) return d.dispose();
      d.material = m;
      d.isPickable = false;
      d.receiveShadows = true;
      this.garder(d, 45);
      return;
    }
    const d = MeshBuilder.CreatePlane("Tache", { size: t }, this.scene);
    d.material = m;
    d.isPickable = false;
    d.receiveShadows = true;
    this.coucher(d, p, n);
    this.garder(d, 30);
  }
  private coucher(m: Mesh | InstancedMesh, p: Vector3, n: Vector3) {
    m.position.copyFrom(p).addInPlace(n.scale(0.016 + Math.random() * 0.006));
    const haut = Math.abs(n.y) > 0.9 ? new Vector3(0, 0, 1) : Vector3.Up();
    m.rotationQuaternion = Quaternion.FromLookDirectionLH(n.scale(-1), haut).multiply(
      Quaternion.RotationAxis(new Vector3(0, 0, 1), rng(0, 6.28)),
    );
  }
  private garder(m: Mesh | InstancedMesh, t: number) {
    this.marques.push({ m, t });
    if (this.marques.length > 60 * this.k + 6) this.marques.shift()!.m.dispose();
  }
  get bilan() {
    return { taches: this.marques.filter((q) => q.m.name === "Tache").length, eclats: this.eclats.length };
  }
  private marquer(nom: string, p: Vector3, n: Vector3, taille: number, vie = 22) {
    const m = this.taches[nom].createInstance("Marque");
    m.isVisible = true;
    m.isPickable = false;
    this.coucher(m, p, n);
    m.scaling.setAll(taille);
    this.garder(m, vie);
  }
  private projeter(
    modele: Mesh,
    p: Vector3,
    n: Vector3,
    nombre: number,
    force: number,
    taille = 1,
    duree = 1.9,
  ) {
    nombre = Math.ceil(nombre * this.k);
    for (let i = 0; i < nombre; i++) {
      const m = modele.createInstance("Débris");
      m.isVisible = true;
      m.position.copyFrom(p);
      m.rotationQuaternion = null;
      m.rotation.set(rng(0, 6), rng(0, 6), rng(0, 6));
      const s = taille * rng(0.45, 1.5);
      m.scaling.setAll(s);
      this.eclats.push({
        m,
        v: new Vector3(rng(-1, 1), rng(-0.5, 1), rng(-1, 1))
          .addInPlace(n.scale(1.1))
          .scaleInPlace(force * rng(0.45, 1.15)),
        w: new Vector3(rng(-14, 14), rng(-14, 14), rng(-14, 14)),
        t: duree * rng(0.65, 1.35),
        taille: s,
      });
    }
    while (this.eclats.length > 240 * this.k + 10)
      this.eclats.shift()!.m.dispose();
  }
  /** What a throw does to the surface it meets. `n` points out of that surface. */
  cheminee() {
    this.jets.fumee.lancer({
      p:new Vector3(3,7.36,12), n:1,
      c1:teinte(.65,.62,.56,.27),c2:teinte(.88,.9,.95,.18),fin:teinte(.8,.82,.84,0),
      d1:new Vector3(.35,.91,.08),d2:new Vector3(.76,1.1,.25),
      force:[.7,1.2], taille:[.68,1.5], vie:[2.2,3.8],
    });
  }
  impact(p: Vector3, n: Vector3, matiere: Matiere, aliment: number, dur = false) {
    const e = 1.1,
      d1 = new Vector3(n.x - e, n.y - e * 0.5, n.z - e),
      d2 = new Vector3(n.x + e, n.y + e, n.z + e);
    const q = p.add(n.scale(0.05));
    const poudre: Record<Matiere, [Color4, Color4]> = {
      terre: [teinte(0.33, 0.27, 0.18, 0.62), teinte(0.24, 0.22, 0.13, 0.5)],
      bois: [teinte(0.6, 0.5, 0.36, 0.4), teinte(0.42, 0.33, 0.22, 0.32)],
      pierre: [teinte(0.62, 0.6, 0.55, 0.62), teinte(0.46, 0.44, 0.4, 0.5)],
      eau: [teinte(0.8, 0.88, 0.9, 0.5), teinte(0.62, 0.72, 0.76, 0.42)],
      corps: [teinte(0.52, 0.47, 0.39, 0.3), teinte(0.38, 0.34, 0.28, 0.24)],
    };
    const [c1, c2] = poudre[matiere];
    this.jets.poussiere.lancer({
      p: q,
      n: dur ? 9 : 6,
      c1,
      c2,
      d1,
      d2,
      force: dur ? [1.2, 4.6] : [0.5, 2.2],
      taille: dur ? [0.16, 0.5] : [0.12, 0.38],
      vie: [0.35, 0.95],
    });
    // Bits of food, coloured like what was thrown.
    const chairs: Color4[] = [
      teinte(0.84, 0.72, 0.42),
      teinte(0.86, 0.62, 0.2),
      teinte(0.45, 0.12, 0.08),
      teinte(0.88, 0.6, 0.18),
      teinte(0.24, 0.11, 0.36),
      teinte(0.8, 0.5, 0.42),
      teinte(0.16, 0.55, 0.3),
      teinte(0.86, 0.55, 0.1),
    ];
    const c = chairs[aliment] ?? chairs[0];
    if (matiere === "eau")
      this.jets.miette.lancer({
        p: q,
        n: 34,
        c1: teinte(0.86, 0.93, 0.95, 0.85),
        c2: teinte(0.66, 0.78, 0.82, 0.7),
        d1: new Vector3(-0.7, 2, -0.7),
        d2: new Vector3(0.7, 4.6, 0.7),
        force: [0.6, 1.3],
        taille: [0.02, 0.06],
        vie: [0.4, 0.9],
      });
    else {
      if (aliment !== 7)
        this.jets.miette.lancer({
          p: q,
          n: [24,32,12,28,9,16,12][aliment] ?? 12,
          c1: c,
          c2: teinte(c.r * 0.7, c.g * 0.65, c.b * 0.6),
          d1,
          d2,
          force: aliment === 4 ? [1.4,5.1] : [.8,4.4],
          taille: aliment === 4 ? [.012,.03] : aliment === 3 ? [.026,.085] : [.018,.07],
          vie: [0.35, 0.95],
        });
      const reste = this.restes[aliment];
      if (reste) this.projeter(reste.m, q, n, reste.n, 3, 1, 4.5);
      if (matiere !== "corps") {
        this.projeter(this.modeles[matiere], q, n, dur ? 9 : 5, dur ? 4.6 : 2.6);
        if (dur) this.marquer("trou", p, n, 0.11);
      }
    }
    if (matiere === "pierre" && dur)
      this.jets.braise.lancer({
        p: q,
        n: 13,
        c1: teinte(1, 0.86, 0.5),
        c2: teinte(1, 0.55, 0.2),
        d1,
        d2,
        force: [2, 7],
        taille: [0.012, 0.03],
        vie: [0.12, 0.35],
      });
  }
  explosion(p: Vector3, r: number, proximite: number) {
    this.lampe.position.copyFrom(p).addInPlaceFromFloats(0, 0.9, 0);
    this.eclair = 1;
    const y = p.y;
    const haut = (a: number, b: number) =>
      [new Vector3(-1, a, -1), new Vector3(1, b, 1)] as const;
    const [f1, f2] = haut(0.05, 1.3);
    this.jets.feu.lancer({
      p: p.clone(),
      n: 34,
      c1: teinte(1, 0.8, 0.42, 1),
      c2: teinte(1, 0.42, 0.12, 0.95),
      fin: teinte(0.32, 0.07, 0.01, 0),
      d1: f1,
      d2: f2,
      force: [r * 0.6, r * 2.4],
      taille: [r * 0.16, r * 0.42],
      vie: [0.16, 0.48],
      etendue: 0.25,
    });
    this.jets.braise.lancer({
      p: p.clone(),
      n: 90,
      c1: teinte(1, 0.85, 0.5),
      c2: teinte(1, 0.42, 0.1),
      d1: f1,
      d2: new Vector3(1, 1.9, 1),
      force: [3, 15],
      taille: [0.018, 0.055],
      vie: [0.4, 1.5],
    });
    const [s1, s2] = haut(0.2, 1.5);
    this.jets.fumee.lancer({
      p: p.clone(),
      n: 36,
      c1: teinte(0.15, 0.13, 0.115, 0.86),
      c2: teinte(0.3, 0.27, 0.235, 0.7),
      fin: teinte(0.42, 0.41, 0.39, 0),
      d1: s1,
      d2: s2,
      force: [r * 0.35, r * 1.5],
      taille: [r * 0.17, r * 0.4],
      vie: [1.3, 3.4],
      etendue: 0.4,
    });
    // Dust driven outwards along the ground by the blast.
    this.jets.poussiere.lancer({
      p: new Vector3(p.x, y + 0.05, p.z),
      n: 56,
      c1: teinte(0.36, 0.3, 0.2, 0.6),
      c2: teinte(0.27, 0.23, 0.15, 0.48),
      d1: new Vector3(-1, 0, -1),
      d2: new Vector3(1, 0.16, 1),
      force: [r * 1.2, r * 4],
      taille: [r * 0.1, r * 0.24],
      vie: [0.7, 1.9],
      etendue: 0.5,
      dessous: 0,
    });
    this.projeter(this.modeles.terre, p, Vector3.Up(), 34, 7.5, 1.7);
    this.projeter(this.modeles.pierre, p, Vector3.Up(), 12, 8.5, 1);
    const g = new Vector3(p.x, this.sol(p.x, p.z) + 0.03, p.z);
    this.marquer("brulure", g, Vector3.Up(), r * 0.95, 40);
    this.onde(p, r);
    this.secousse = Math.max(this.secousse, Math.min(1, 9 / Math.max(3, proximite)));
  }
  /** Refracting-looking pressure ring, thin and brief. */
  onde(p: Vector3, r: number) {
    const m = MeshBuilder.CreateTorus(
      "Onde de choc",
      { diameter: 2, thickness: 0.09, tessellation: 48 },
      this.scene,
    );
    const mat = new StandardMaterial("Souffle", this.scene);
    mat.emissiveColor.set(0.9, 0.86, 0.78);
    mat.disableLighting = true;
    mat.alpha = 0.07;
    mat.alphaMode = 1;
    m.material = mat;
    m.isPickable = false;
    m.position.copyFrom(p);
    m.position.y = this.sol(p.x, p.z) + 0.18;
    this.ondes.push({ m, t: 0, r });
  }
  /** The muzzle: flash, sparks and a wisp of smoke. */
  coup(p: Vector3, d: Vector3) {
    this.lampe.position.copyFrom(p);
    this.eclair = Math.max(this.eclair, 0.42);
    const e = 0.16,
      a = d.add(new Vector3(-e, -e, -e)),
      b = d.add(new Vector3(e, e, e));
    this.jets.feu.lancer({
      p: p.clone(),
      n: 6,
      c1: teinte(1, 0.88, 0.55, 0.9),
      c2: teinte(1, 0.55, 0.2, 0.8),
      d1: a,
      d2: b,
      force: [1, 4],
      taille: [0.06, 0.17],
      vie: [0.03, 0.08],
      etendue: 0.01,
    });
    this.jets.fumee.lancer({
      p: p.clone(),
      n: 5,
      c1: teinte(0.6, 0.59, 0.57, 0.22),
      c2: teinte(0.5, 0.49, 0.47, 0.16),
      d1: a,
      d2: b,
      force: [0.8, 3.2],
      taille: [0.06, 0.18],
      vie: [0.4, 1.1],
      etendue: 0.01,
    });
  }
  /** Keeps a cloud alive: munster (3), smoking bacon (5), greasy steam (1). */
  nuee(p: Vector3, r: number, sorte: number, dt: number) {
    if (Math.random() > dt * (sorte === 1 ? 5 : 15) * (0.5 + this.k / 2)) return;
    const c =
      sorte === 3
        ? [teinte(0.62, 0.58, 0.2, 0.3), teinte(0.46, 0.47, 0.15, 0.24)]
        : sorte === 5
          ? [teinte(0.62, 0.6, 0.57, 0.42), teinte(0.48, 0.47, 0.45, 0.34)]
          : [teinte(0.75, 0.73, 0.66, 0.16), teinte(0.65, 0.62, 0.55, 0.12)];
    this.jets.nuage.lancer({
      p: p.add(new Vector3(0, sorte === 1 ? 0.1 : 0.45, 0)),
      n: sorte === 1 ? 4 : 9,
      c1: c[0],
      c2: c[1],
      d1: new Vector3(-1, -0.05, -1),
      d2: new Vector3(1, 0.5, 1),
      force: [0.2, 0.8],
      taille: sorte === 1 ? [0.5, 1.1] : [r * 0.26, r * 0.5],
      vie: [1.6, 3.4],
      etendue: r * 0.52,
      dessous: 0,
    });
  }
  /** Dirt kicked up by hooves, wheels or a landing. */
  foulee(p: Vector3, force: number, eau = false) {
    this.jets.poussiere.lancer({
      p: p.clone(),
      n: Math.ceil(2 + force * 4),
      c1: eau ? teinte(0.8, 0.87, 0.9, 0.4) : teinte(0.36, 0.31, 0.22, 0.34),
      c2: eau ? teinte(0.7, 0.78, 0.8, 0.3) : teinte(0.27, 0.24, 0.16, 0.26),
      d1: new Vector3(-1, 0.1, -1),
      d2: new Vector3(1, 0.7, 1),
      force: [0.3, 0.9 + force],
      taille: [0.14, 0.34 + force * 0.2],
      vie: [0.4, 1],
      etendue: 0.14,
      dessous: 0,
    });
  }
  /** Leaves shaken loose where someone pushes through the edge of the wood. */
  feuillage(p: Vector3) {
    this.jets.miette.lancer({
      p: p.add(new Vector3(0, 1.3, 0)),
      n: 16,
      c1: teinte(0.13, 0.2, 0.08),
      c2: teinte(0.24, 0.22, 0.1),
      d1: new Vector3(-1, 0.1, -1),
      d2: new Vector3(1, 1.3, 1),
      force: [0.3, 1.5],
      taille: [0.02, 0.055],
      vie: [0.7, 1.6],
      etendue: 0.55,
    });
  }
  tick(dt: number) {
    for (const j of Object.values(this.jets)) j.tick();
    this.eclair = Math.max(0, this.eclair - dt * 6.5);
    this.lampe.intensity = this.eclair ** 2 * 26;
    this.secousse = Math.max(0, this.secousse - dt * 1.9);
    for (const e of [...this.eclats]) {
      e.t -= dt;
      e.v.y -= 9.8 * dt;
      const p = e.m.position;
      p.addInPlaceFromFloats(e.v.x * dt, e.v.y * dt, e.v.z * dt);
      const y = this.sol(p.x, p.z) + 0.015;
      if (p.y < y) {
        p.y = y;
        if (e.v.y < -0.8) {
          e.v.y *= -0.3;
          e.w.scaleInPlace(0.5);
        } else {
          e.v.y = 0;
          e.w.setAll(0);
        }
        e.v.x *= 0.55;
        e.v.z *= 0.55;
      }
      e.m.rotation.addInPlaceFromFloats(e.w.x * dt, e.w.y * dt, e.w.z * dt);
      if (e.t < 0.3) e.m.scaling.setAll(Math.max(0.01, (e.taille * e.t) / 0.3));
      if (e.t <= 0) {
        e.m.dispose();
        this.eclats.splice(this.eclats.indexOf(e), 1);
      }
    }
    for (const q of [...this.marques]) {
      q.t -= dt;
      // A stain that follows a wall cannot shrink: it dries and fades.
      if (q.t < 1.5 && q.m.name === "Tache") q.m.visibility = Math.max(0, q.t / 1.5);
      else if (q.t < 1.5) q.m.scaling.scaleInPlace(Math.max(0.01, 1 - dt * 1.4));
      if (q.t <= 0) {
        q.m.dispose();
        this.marques.splice(this.marques.indexOf(q), 1);
      }
    }
    for (const o of [...this.ondes]) {
      o.t += dt / 0.22;
      const s = o.r * 1.25 * Math.sqrt(Math.min(1, o.t));
      o.m.scaling.set(s, 0.35, s);
      o.m.material!.alpha = 0.07 * (1 - o.t);
      if (o.t >= 1) {
        o.m.material!.dispose();
        o.m.dispose();
        this.ondes.splice(this.ondes.indexOf(o), 1);
      }
    }
  }
  vider() {
    for (const e of this.eclats) e.m.dispose();
    for (const m of this.marques) m.m.dispose();
    this.eclats.length = this.marques.length = 0;
  }
}
