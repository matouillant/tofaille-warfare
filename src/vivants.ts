import { clonerTeinte, habiller } from "./matieres";
import { portrait, sculpter } from "./portraits";
import { simplifier } from "./alleger";
import { compter } from "./souffle";
import {
  AbstractMesh,
  AnimationGroup,
  AssetContainer,
  Color3,
  Mesh,
  PBRMaterial,
  Quaternion,
  Scene,
  SceneLoader,
  TransformNode,
  Vector3,
} from "@babylonjs/core";

export type Espece =
  | "marcaire"
  | "lanceur"
  | "bucheron"
  | "chamois"
  | "allie"
  | "porc"
  | "traileur"
  | "dossard24"
  | "vtt"
  | "tetras"
  | "cerf"
  | "lynx"
  | "sanglier";
type Allure = { clip: string; vitesse: number; jusque: number };
// Ground speed of each recorded gait, in metres per second at scale 1.
// `assise`: half the distance between the front and rear supports. Whoever has one
// tilts with the slope; those who stand on two legs stay upright.
const fiches: Record<
  Espece,
  { taille: number; repos: string; allures: Allure[]; buste: string; assise?: number }
> = {
  marcaire: {
    taille: 1.08,
    repos: "attente",
    buste: "Bip01 Spine1",
    allures: [
      { clip: "marche", vitesse: 1.012, jusque: 1.9 },
      { clip: "course", vitesse: 2.88, jusque: Infinity },
    ],
  },
  lanceur: {
    taille: 1.07,
    repos: "attente",
    buste: "Bip01 Spine1",
    allures: [
      { clip: "marche", vitesse: 1.348, jusque: 2.15 },
      { clip: "course", vitesse: 2.411, jusque: Infinity },
    ],
  },
  bucheron: {
    taille: 1.1,
    repos: "attente",
    buste: "Bip01 Spine1",
    allures: [
      { clip: "marche", vitesse: 1.012, jusque: 1.9 },
      { clip: "course", vitesse: 2.411, jusque: Infinity },
    ],
  },
  allie: {
    taille: 1.06,
    repos: "attente",
    buste: "Bip01 Spine1",
    allures: [
      { clip: "marche", vitesse: 1.012, jusque: 1.9 },
      { clip: "course", vitesse: 2.88, jusque: Infinity },
    ],
  },
  chamois: {
    assise: 0.36,
    taille: 1.25,
    repos: "attente",
    buste: "goat Spine2",
    allures: [
      { clip: "marche", vitesse: 0.73, jusque: 1.5 },
      { clip: "trot", vitesse: 2.32, jusque: 4.9 },
      { clip: "charge", vitesse: 5.13, jusque: Infinity },
    ],
  },
  traileur: {
    taille: 1.06,
    repos: "attente",
    buste: "Bip01 Spine1",
    allures: [
      { clip: "marche", vitesse: 1.348, jusque: 2.1 },
      { clip: "course", vitesse: 2.88, jusque: Infinity },
    ],
  },
  // Same skeleton and gaits, one particular runner: beard, cap and bib 24.
  dossard24: {
    taille: 1.06,
    repos: "attente",
    buste: "Bip01 Spine1",
    allures: [
      { clip: "marche", vitesse: 1.348, jusque: 2.1 },
      { clip: "course", vitesse: 2.88, jusque: Infinity },
    ],
  },
  vtt: {
    assise: 0.59,
    taille: 1.06,
    repos: "attente",
    buste: "Bip01 Spine1",
    allures: [
      { clip: "marche", vitesse: 2.31, jusque: 4.2 },
      { clip: "course", vitesse: 7.7, jusque: Infinity },
    ],
  },
  tetras: {
    assise: 0.14,
    taille: 1.6,
    repos: "attente",
    buste: "rooster Neck",
    allures: [
      { clip: "marche", vitesse: 0.57, jusque: 1.5 },
      { clip: "course", vitesse: 1.55, jusque: Infinity },
    ],
  },
  cerf: {
    assise: 0.4,
    taille: 1.6,
    repos: "attente",
    buste: "roe_deer Spine2",
    allures: [
      { clip: "marche", vitesse: 0.77, jusque: 2 },
      { clip: "trot", vitesse: 2.38, jusque: 5.6 },
      { clip: "charge", vitesse: 5.71, jusque: Infinity },
    ],
  },
  lynx: {
    assise: 0.32,
    taille: 1.05,
    repos: "attente",
    buste: "dog Spine2",
    allures: [
      { clip: "marche", vitesse: 0.645, jusque: 1.2 },
      { clip: "trot", vitesse: 1.93, jusque: 3 },
      { clip: "charge", vitesse: 5.05, jusque: Infinity },
    ],
  },
  sanglier: {
    assise: 0.36,
    taille: 1.35,
    repos: "attente",
    buste: "pig Spine2",
    allures: [
      { clip: "marche", vitesse: 0.61, jusque: 1.5 },
      { clip: "trot", vitesse: 2.24, jusque: 4.6 },
      { clip: "charge", vitesse: 5, jusque: Infinity },
    ],
  },
  porc: {
    assise: 0.34,
    taille: 1.2,
    repos: "fouille",
    buste: "pig Spine2",
    allures: [
      { clip: "marche", vitesse: 0.53, jusque: 1.25 },
      { clip: "course", vitesse: 2.31, jusque: Infinity },
    ],
  },
};
// Cloth and coat shades, so that no two neighbours look alike.
const nuances = [
  [1, 1, 1],
  [0.74, 0.77, 0.84],
  [0.93, 0.8, 0.66],
];
const couleurs = [
  [1, 1, 1],
  [0.42, 0.035, 0.03],
  [0.05, 0.16, 0.34],
];
const sources = new Map<Espece, AssetContainer>();
let teintes: Map<string, PBRMaterial>;
let simple=false;
let bras: Mesh, poignet: TransformNode;
const vivres = new Map<number, Mesh[]>();

function regler(m: PBRMaterial, leger = false) {
  if(!leger || /^(bras|marcaire body|lanceur body|bucheron body|chamois pelage)$/.test(m.name)) habiller(m);
  m.environmentIntensity = 0.82;
  m.directIntensity = 1.12;
  m.specularIntensity = 0.72;
  m.useRadianceOverAlpha = m.useSpecularOverAlpha = false;
  for (const t of [m.albedoTexture, m.bumpTexture])
    if (t) t.anisotropicFilteringLevel = leger ? 2 : 8;
  if (/opacity/.test(m.name)) {
    // Hair cards, eyelashes and the steel mesh of the visor.
    m.transparencyMode = /bucheron/.test(m.name)
      ? PBRMaterial.PBRMATERIAL_ALPHABLEND
      : PBRMaterial.PBRMATERIAL_ALPHATEST;
    m.alphaCutOff = 0.38;
    m.backFaceCulling = false;
    m.twoSidedLighting = true;
  } else {
    m.transparencyMode = PBRMaterial.PBRMATERIAL_OPAQUE;
    m.backFaceCulling = !/plumes|équipement|gilet/.test(m.name);
    m.twoSidedLighting = !m.backFaceCulling;
  }
}
/** Only the species that live on this map are downloaded. */
export async function chargerVivants(
  scene: Scene,
  dossier: string,
  liste: Espece[],
  /** Phones get lighter ones. */
  leger: boolean,
) {
  teintes = new Map();
  simple=leger;
  await Promise.all([
    ...liste.map(async (nom) => {
      const c = await compter(
        SceneLoader.LoadAssetContainerAsync(dossier + (leger ? "leger/" : ""), nom + ".glb", scene),
      );
      for (const m of c.materials) if (m instanceof PBRMaterial) regler(m, leger);
      for(const m of c.meshes) if(m instanceof Mesh && m.getTotalVertices()) sculpter(m,nom);
      sources.set(nom, c);
    }),
    SceneLoader.ImportMeshAsync("", dossier, "bras.glb", scene).then((r) => {
      bras = r.meshes.find((m): m is Mesh => m.getTotalVertices() > 0) as Mesh;
      const m = bras.material as PBRMaterial;
      regler(m, leger);
      m.environmentIntensity = 1.03;
      m.directIntensity = 1.02;
      m.specularIntensity = .62;
      if (m.bumpTexture) m.bumpTexture.level = leger ? .95 : 1.32;
      // Convert the glTF hand to the game's left-handed axes once and for all.
      poignet = new TransformNode("Poignet du joueur", scene);
      bras.setParent(null);
      bras.setParent(poignet);
      r.meshes[0].dispose();
      bras.name = "Bras du joueur";
      bras.receiveShadows = true;
      bras.alwaysSelectAsActiveMesh = true;
      bras.isPickable = false;
      bras.setEnabled(false);
    }),
    SceneLoader.ImportMeshAsync("", dossier, "vivres.glb", scene).then((r) => {
      for (const m of r.meshes) {
        const w = Number(/^vivre(\d)/.exec(m.name)?.[1]);
        if (!w || !(m instanceof Mesh) || !m.getTotalVertices()) continue;
        regler(m.material as PBRMaterial);
        m.setParent(null);
        if (leger && m.getTotalIndices() > 1800) simplifier(m, w === 3 || w === 5 ? .68 : .38, 0.02);
        m.isVisible = false;
        m.isPickable = false;
        m.receiveShadows = true;
        vivres.set(w, [...(vivres.get(w) ?? []), m]);
      }
      r.meshes[0].dispose();
    }),
  ]);
}
/** A provision or the rifle, in game units, ready to be held or set down. */
export function vivre(w: number, parent: TransformNode, pose = false) {
  const lot = new TransformNode("Vivre", parent.getScene());
  lot.parent = parent;
  for (const source of vivres.get(w)!) {
    // Those laid on the crates are drawn together.
    const m = pose ? source.createInstance(source.name) : source.clone(source.name, lot)!;
    m.parent = lot;
    m.isVisible = true;
    if (!pose) m.receiveShadows = true;
  }
  return lot;
}
/** Hold the arm under the camera; it survives weapon changes. */
export function tenir(parent: TransformNode | null) {
  poignet.parent = parent;
  poignet.position.setAll(0);
  bras.setEnabled(!!parent);
  return poignet;
}
/** Fingers closed on object `w`, or let go of it when `ouvert` goes up to 1. */
export function doigts(ouvert: number, w: number) {
  const mt = bras.morphTargetManager;
  if (!mt) return;
  // One shape per object, modelled on it; the potato's is the mesh itself.
  const relache = w === 2 ? "ouvert2" : "ouvert";
  for (let i = 0; i < mt.numTargets; i++) {
    const t = mt.getTarget(i),
      v = t.name === relache ? ouvert : t.name === "prise" + w ? 1 - ouvert : 0;
    if (t.influence !== v) t.influence = v;
  }
}

/** Height of the ground at a point. */
export type Sol = (x: number, z: number) => number;
/** Pitch and roll that lay a body, turned by `cap`, on the ground around it. */
export function assiette(sol: Sol, x: number, z: number, cap: number, d: number) {
  const ax = Math.sin(cap) * d,
    az = Math.cos(cap) * d;
  // Kerbs and the edge of a bridge are steps, not slopes.
  const pente = (dx: number, dz: number) =>
    Math.max(-1, Math.min(1, (sol(x + dx, z + dz) - sol(x - dx, z - dz)) / (2 * d)));
  const tangage = -Math.atan(pente(ax, az));
  return [tangage, Math.atan(pente(az, -ax) * Math.cos(tangage))];
}
type Lecture = { groupe: AnimationGroup; poids: number; boucle: boolean };

/** One skinned creature: gaits chosen from its real speed, blended actions, hit reactions. */
export class Vivant {
  readonly meshes: AbstractMesh[];
  /** One plain volume, for the sun only. */
  readonly ombres: AbstractMesh[];
  private groupes = new Map<string, AnimationGroup>();
  private pile: Lecture[] = [];
  private liberer: () => void;
  private visage?: ReturnType<typeof portrait>;
  private inclinaison=0;
  private buste?: TransformNode;
  private ombre?: AbstractMesh;
  private tete?: TransformNode;
  private avant = new Vector3();
  private vu = false;
  private allure = 0;
  private action = "";
  private reste = 0;
  private choc = 0;
  private sens = 1;
  mort = false;
  accroupi = false;
  /** Airborne: wings beat whatever the ground speed. */
  enVol = false;

  constructor(
    readonly espece: Espece,
    readonly root: TransformNode,
    scene: Scene,
    readonly echelle = 1,
  ) {
    const fiche = fiches[espece];
    const copie = sources
      .get(espece)!
      .instantiateModelsToScene((n) => n, false, { doNotInstantiate: true });
    const corps = new TransformNode("Corps", scene);
    corps.parent = root;
    corps.scaling.setAll(
      fiche.taille * echelle * (echelle > 1 ? 1 : 0.97 + Math.random() * 0.055),
    );
    if (echelle === 1 && /^(marcaire|lanceur|bucheron|traileur)$/.test(espece)) {
      const carrure = .93 + .14*Math.random();
      corps.scaling.x *= carrure;
      corps.scaling.z *= Math.sqrt(carrure);
    }
    for (const n of copie.rootNodes) n.parent = corps;
    this.meshes = root
      .getChildMeshes()
      .filter((m) => !/^(Contact|Ombre)$/.test(m.name) && m.getTotalVertices() > 0);
    this.ombres = root.getChildMeshes().filter((m) => m.name === "Ombre");
    for (const m of this.ombres) {
      m.material!.cullBackFaces = false;
      m.layerMask = 0;
      m.isPickable = false;
    }
    this.ombre = root.getChildMeshes(true).find((m) => m.name === "Contact");
    const nuance = Math.floor(Math.random() * nuances.length);
    for (const m of this.meshes) {
      m.receiveShadows = true;
      m.isPickable = false;
      const mat = m.material as PBRMaterial;
      if (nuance && espece !== "marcaire" && espece !== "allie" && espece !== "dossard24" && /body|pelage|peau|soies|casque|gilet|cadre/.test(mat.name)) {
        const cle = mat.name + nuance;
        let t = teintes.get(cle);
        if (!t) {
          t = clonerTeinte(mat,cle);
          // Plain sports gear changes hue; photographic textures are only shaded.
          t.albedoColor = Color3.FromArray(
            mat.albedoTexture ? nuances[nuance] : couleurs[nuance],
          );
          teintes.set(cle, t);
        }
        m.material = t;
      }
    }
    for (const g of copie.animationGroups) {
      g.stop();
      this.groupes.set(g.name, g);
    }
    const noeuds = root.getDescendants() as TransformNode[];
    this.buste = noeuds.find((n) => n.name === fiche.buste);
    this.tete = noeuds.find((n) => / Head$/.test(n.name));
    this.visage=portrait(this.meshes,espece,simple);
    this.jouer(fiche.repos, true, 0.9 + Math.random() * 0.2, 0, Math.random());
    const observateur = scene.onAfterAnimationsObservable.add(() =>
      this.encaisser(),
    );
    this.liberer = () => {
      scene.onAfterAnimationsObservable.remove(observateur);
      this.visage?.dispose?.();
      copie.dispose();
      corps.dispose();
    };
  }
  /** A bigger head, with whatever is worn on it. */
  enfler(k: number) {
    this.tete?.scaling.scaleInPlace(k);
  }
  /** Joint by its Rocketbox name, for anything carried or worn. */
  os(nom: string) {
    return this.root
      .getDescendants()
      .find((n) => n.name === nom) as TransformNode;
  }
  /** Clip currently leading the blend. */
  get clip() {
    return this.pile.at(-1)?.groupe.name ?? "";
  }
  duree(clip: string) {
    const g = this.groupes.get(clip);
    return g ? (g.to - g.from) / 60 : 0;
  }
  private jouer(
    clip: string,
    boucle: boolean,
    rythme: number,
    fondu = 0.18,
    depart = 0,
  ) {
    const groupe = this.groupes.get(clip);
    if (!groupe) return;
    const tete = this.pile.at(-1);
    if (tete?.groupe === groupe && boucle) {
      groupe.speedRatio = rythme;
      return;
    }
    const ancien = this.pile.findIndex((l) => l.groupe === groupe);
    if (ancien >= 0) this.pile.splice(ancien, 1)[0].groupe.stop();
    groupe.start(boucle, rythme, groupe.from, groupe.to);
    if (depart) groupe.goToFrame(groupe.from + depart * (groupe.to - groupe.from));
    this.pile.push({ groupe, boucle, poids: fondu ? 0 : 1 });
    this.fondu = fondu;
    if (!fondu) this.purger();
    else this.peser();
  }
  private fondu = 0.18;
  private purger() {
    while (this.pile.length > 1) this.pile.shift()!.groupe.stop();
    this.pile[0].poids = 1;
    this.pile[0].groupe.setWeightForAllAnimatables(-1);
  }
  private peser() {
    // The newest clip takes its weight; the others share what is left.
    let libre = 1;
    for (let i = this.pile.length - 1; i >= 0; i--) {
      const l = this.pile[i],
        p = i ? l.poids * libre : libre;
      l.groupe.setWeightForAllAnimatables(p);
      libre -= p;
    }
  }
  /** Attack, throw or collapse. `depart` (0–1) skips a wind-up already in progress. */
  agir(clip: string, rythme = 1, depart = 0) {
    if (this.mort) return;
    const g = this.groupes.get(clip);
    if (!g) return;
    this.jouer(clip, false, rythme, 0.12, depart);
    this.action = clip;
    this.reste = (this.duree(clip) * (1 - depart)) / rythme - 0.16;
  }
  toucher(force: number, sens = 1) {
    this.choc = Math.min(1.3, this.choc + 0.35 + force / 90);
    this.sens = sens;
  }
  /** Fall, following the slope of the ground under the body. */
  tomber(sol: Sol, deja = false) {
    if (this.mort) return;
    const clip =
      this.groupes.has("effondrement") && Math.random() < 0.5
        ? "effondrement"
        : "chute";
    this.agir(clip, 1.12, deja ? 0.985 : 0.04);
    this.mort = true;
    const p = this.root.position;
    this.incline = assiette(sol, p.x, p.z, this.root.rotation.y, 0.7);
  }
  relever() {
    this.mort = false;
    this.incline = [0, 0];
    this.root.rotation.x = this.root.rotation.z = 0;
    this.action = "";
    this.jouer(fiches[this.espece].repos, true, 1, 0);
  }
  private incline = [0, 0];
  /** Four legs or two wheels: every support stays on the slope. */
  private epouser(sol: Sol, dt: number, premier: boolean) {
    const { taille, assise } = fiches[this.espece],
      { position: p, rotation: r } = this.root;
    const pente = assiette(sol, p.x, p.z, r.y, (assise ?? 0.4) * taille * this.echelle);
    if(!assise && this.visage && !this.mort) {
      // Lean from the upper body, keeping the hit volumes anchored at the feet.
      const cible=-pente[0]*Math.min(.36,this.allure*.085);
      this.inclinaison+=(cible-this.inclinaison)*(1-Math.exp(-dt*9));
    }
    if (assise && !this.mort) {
      // Wings level out in flight.
      const [x, z] = this.enVol ? [0, 0] : pente;
      const k = premier ? 1 : 1 - Math.exp(-dt * 11);
      r.x += (x - r.x) * k;
      r.z += (z - r.z) * k;
    }
    // The contact shadow lies on the ground, however the body leans.
    if (this.ombre) this.ombre.rotation.set(pente[0] - r.x, 0, pente[1] - r.z);
  }
  /** Pick the gait from the ground actually covered, on the host as on the guest. */
  animer(dt: number, sol?: Sol) {
    if (dt <= 0) return;
    if(!this.endormi) this.visage?.animer?.(dt,this.root.position,this.choc,!!this.action,this.mort);
    if (sol) this.epouser(sol, dt, !this.vu);
    if (this.pile.length > 1) {
      const l = this.pile.at(-1)!;
      l.poids = Math.min(1, l.poids + dt / this.fondu);
      if (l.poids === 1) this.purger();
      else this.peser();
    }
    this.choc = Math.max(0, this.choc - dt * 3.1);
    const p = this.root.position;
    const v = this.vu
      ? Math.hypot(p.x - this.avant.x, p.z - this.avant.z) / dt
      : 0;
    this.avant.copyFrom(p);
    this.vu = true;
    // Teleports are not sprints.
    if (v < 14) this.allure += (v - this.allure) * Math.min(1, dt * 9);
    if (this.mort) {
      const r = this.root.rotation,
        k = Math.min(1, dt * 5);
      r.x += (this.incline[0] - r.x) * k;
      r.z += (this.incline[1] - r.z) * k;
      return;
    }
    if (this.action) {
      this.reste -= dt;
      if (this.reste > 0) return;
      this.action = "";
    }
    const fiche = fiches[this.espece],
      echelle = fiche.taille * this.echelle;
    if (this.enVol) {
      this.jouer("vol", true, 1.15, 0.12);
      return;
    }
    if (this.accroupi) {
      if (this.allure > 0.25)
        this.jouer("approche", true, clampRythme(this.allure / (1.012 * echelle)));
      else this.jouer("accroupi", true, 1);
      return;
    }
    if (this.allure < 0.17) {
      this.jouer(fiche.repos, true, 1, 0.26);
      return;
    }
    const enCours = this.pile.at(-1)?.groupe.name;
    const a = fiche.allures.find(
      // A little hysteresis avoids flickering between two gaits.
      (g) =>
        this.allure < g.jusque * this.echelle * (g.clip === enCours ? 1.1 : 1),
    )!;
    this.jouer(a.clip, true, clampRythme(this.allure / (a.vitesse * echelle)), 0.22);
  }
  /** Additive recoil of the trunk, so that a hit reads in mid-stride. */
  private encaisser() {
    if (!this.endormi && !this.mort && Math.abs(this.inclinaison)>.001 && this.buste?.rotationQuaternion)
      this.buste.rotationQuaternion.multiplyInPlace(Quaternion.RotationAxis(LATERAL,this.inclinaison));
    if (this.choc <= 0 || this.mort || !this.buste?.rotationQuaternion) return;
    const u = Math.min(1, this.choc),
      onde = Math.sin(u * Math.PI * 0.9) * u;
    const recul = Quaternion.RotationAxis(LATERAL, -0.42 * onde);
    const vrille = Quaternion.RotationAxis(LONG, 0.3 * onde * this.sens);
    this.buste.rotationQuaternion.multiplyInPlace(recul).multiplyInPlace(vrille);
    this.tete?.rotationQuaternion?.multiplyInPlace(
      Quaternion.RotationAxis(LATERAL, 0.36 * onde),
    );
  }
  private endormi = false;
  /** Out of sight, nobody sees it breathe: its joints rest, only its place goes on changing. */
  dormir(oui: boolean) {
    oui &&= !this.mort;
    if (oui === this.endormi && !oui) return;
    this.endormi = oui;
    for (const l of this.pile) {
      if (oui && l.groupe.isPlaying) l.groupe.pause();
      else if (!oui && l.groupe.isStarted && !l.groupe.isPlaying) l.groupe.restart();
    }
  }
  dispose() {
    for (const l of this.pile) l.groupe.stop();
    this.pile.length = 0;
    this.liberer();
  }
}
// 3ds Max Biped bones: Y runs along the bone, Z is the bending axis.
const LATERAL = new Vector3(0, 0, 1),
  LONG = new Vector3(0, 1, 0);
const clampRythme = (r: number) => Math.max(0.55, Math.min(2.1, r));
