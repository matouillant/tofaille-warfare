import {
  Color3,
  Color4,
  DynamicTexture,
  InstancedMesh,
  Mesh,
  MeshBuilder,
  ParticleSystem,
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
type Marque = { m: InstancedMesh; t: number };

export class Effets {
  private jets: Record<string, Jet>;
  private eclats: Eclat[] = [];
  private modeles: Record<string, Mesh>;
  private marques: Marque[] = [];
  private taches: Record<string, Mesh>;
  private lampe: PointLight;
  private eclair = 0;
  private ondes: { m: Mesh; t: number; r: number }[] = [];
  private k: number;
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
      const m = new StandardMaterial("éclat " + nom, scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor = new Color3(0.04, 0.04, 0.04);
      return m;
    };
    const modele = (nom: string, hex: string, l: number, h: number, p: number) => {
      const m = MeshBuilder.CreatePolyhedron(
        "Éclat " + nom,
        { type: 1, sizeX: l, sizeY: h, sizeZ: p },
        scene,
      );
      m.material = mat(nom, hex);
      m.isVisible = false;
      m.isPickable = false;
      return m;
    };
    this.modeles = {
      bois: modele("bois", "#8d6a45", 0.016, 0.075, 0.01),
      pierre: modele("pierre", "#77736b", 0.034, 0.026, 0.03),
      terre: modele("terre", "#4a3a28", 0.032, 0.026, 0.034),
      aliment: modele("aliment", "#c79b55", 0.03, 0.022, 0.028),
    };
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
    const eclaboussure = (r: number, g: number, b: number, coulures: number) => (
      c: CanvasRenderingContext2D,
    ) => {
      c.fillStyle = `rgba(${r},${g},${b},.92)`;
      const rond = (x: number, y: number, q: number) => {
        c.beginPath();
        for (let i = 0; i <= 18; i++) {
          const a = (i / 18) * 6.283,
            u = q * (0.78 + 0.34 * Math.abs(Math.sin(a * 2.5 + x)));
          c.lineTo(x + Math.cos(a) * u, y + Math.sin(a) * u);
        }
        c.fill();
      };
      rond(64, 64, 23);
      for (let i = 0; i < coulures; i++) {
        const a = rng(0, 6.283),
          d = rng(20, 56);
        rond(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, rng(1, 8) * (1.2 - d / 70));
      }
    };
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
      puree: tache("Purée", eclaboussure(202, 172, 104, 26)),
      jus: tache("Jus de brimbelle", eclaboussure(52, 24, 74, 34)),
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
  private marquer(nom: string, p: Vector3, n: Vector3, taille: number, vie = 22) {
    const m = this.taches[nom].createInstance("Marque");
    m.isVisible = true;
    m.isPickable = false;
    m.position.copyFrom(p).addInPlace(n.scale(0.016 + Math.random() * 0.006));
    const haut = Math.abs(n.y) > 0.9 ? new Vector3(0, 0, 1) : Vector3.Up();
    m.rotationQuaternion = Quaternion.FromLookDirectionLH(n.scale(-1), haut).multiply(
      Quaternion.RotationAxis(new Vector3(0, 0, 1), rng(0, 6.28)),
    );
    m.scaling.setAll(taille);
    this.marques.push({ m, t: vie });
    if (this.marques.length > 44 * this.k + 6) this.marques.shift()!.m.dispose();
  }
  private projeter(
    nom: string,
    p: Vector3,
    n: Vector3,
    nombre: number,
    force: number,
    taille = 1,
  ) {
    nombre = Math.ceil(nombre * this.k);
    for (let i = 0; i < nombre; i++) {
      const m = this.modeles[nom].createInstance("Débris");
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
        t: rng(1.2, 2.6),
        taille: s,
      });
    }
    while (this.eclats.length > 170 * this.k + 10)
      this.eclats.shift()!.m.dispose();
  }
  /** What a throw does to the surface it meets. `n` points out of that surface. */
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
          n: aliment === 4 ? 9 : 22,
          c1: c,
          c2: teinte(c.r * 0.7, c.g * 0.65, c.b * 0.6),
          d1,
          d2,
          force: [0.8, 3.8],
          taille: [0.012, 0.045],
          vie: [0.35, 0.85],
        });
      if (aliment === 0 || aliment === 2)
        this.projeter("aliment", q, n, 4, 2.4, aliment ? 0.7 : 1);
      if (matiere !== "corps") {
        this.projeter(matiere, q, n, dur ? 9 : 4, dur ? 4.6 : 2.3);
        if (aliment === 7 || dur) this.marquer("trou", p, n, 0.11);
        else if (aliment === 4) this.marquer("jus", p, n, rng(0.12, 0.2));
        else if (aliment < 4) this.marquer("puree", p, n, rng(0.28, 0.44));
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
    this.projeter("terre", p, Vector3.Up(), 34, 7.5, 1.7);
    this.projeter("pierre", p, Vector3.Up(), 12, 8.5, 1);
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
      if (q.t < 1.5) q.m.scaling.scaleInPlace(Math.max(0.01, 1 - dt * 1.4));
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
