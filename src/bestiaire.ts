import { level, mill } from "./maps";
import type { Espece } from "./vivants";

/** Hit zones, in metres, facing +Z: zone, then the two corners of a box. */
export type Partie = "tete" | "corps" | "membres";
export type Boite = [Partie, number, number, number, number, number, number];
export const effet: Record<Partie, number> = {
  tete: 2.2,
  corps: 1,
  membres: 0.7,
};
type Entree = "lisiere" | "sentier" | "porte" | "ciel";
export type Fiche = {
  espece: Espece;
  nom: string;
  pv: number;
  gain: number; // extra life per wave
  vitesse: number; // in the fight
  course: number; // flat out, to get there
  degats: number;
  points: number;
  elan: number; // seconds between the wind-up and the blow
  recharge: number;
  portee: number;
  charge?: number; // speed of its rush
  foule: number; // most of them in one wave
  par: Entree[];
  ombre: [number, number];
  boites: Boite[];
};
const homme: Boite[] = [
  ["tete", -0.14, 1.6, -0.16, 0.14, 1.99, 0.2],
  ["corps", -0.27, 0.92, -0.2, 0.27, 1.6, 0.2],
  ["membres", -0.24, 0, -0.22, 0.24, 0.92, 0.22],
];
const humain = { ombre: [0.95, 0.85] as [number, number], boites: homme };
/** Indexed by kind. Kind 4 is the other player. */
export const fiches: Fiche[] = [
  // Health follows build: grouse < chamois < trail runner < rider < lynx < farmhand
  // < thrower < logger < boar < stag. So does pace, the other way round for men.
  {
    espece: "marcaire",
    nom: "Marcaire",
    pv: 64,
    gain: 6,
    vitesse: 2.55,
    course: 5.6,
    degats: 8,
    points: 100,
    elan: 0.52,
    recharge: 1.2,
    portee: 2.8,
    foule: 9,
    par: ["porte", "sentier", "lisiere"],
    ...humain,
  },
  {
    espece: "lanceur",
    nom: mill ? "Sagard" : "Lanceur",
    pv: 76,
    gain: 7,
    vitesse: 1.95,
    course: 5.2,
    degats: 10,
    points: 140,
    elan: 0.52,
    recharge: 1.2,
    portee: 2.8,
    foule: 5,
    par: ["porte", "sentier", "lisiere"],
    ...humain,
  },
  {
    espece: "bucheron",
    nom: "Bûcheron",
    pv: 120,
    gain: 11,
    vitesse: 2.0,
    course: 4.7,
    charge: 6.8,
    degats: 19,
    points: 200,
    elan: 0.71,
    recharge: 1.85,
    portee: 2.8,
    foule: 5,
    par: ["porte", "lisiere"],
    ...humain,
  },
  {
    espece: "chamois",
    nom: "Chamois",
    pv: 42,
    gain: 4,
    vitesse: 3.4,
    course: 8.2,
    degats: 9,
    points: 150,
    elan: 0.5,
    recharge: 1.2,
    portee: 2.6,
    charge: 8,
    foule: 5,
    par: ["lisiere"],
    ombre: [1.35, 1.03],
    boites: [
      ["tete", -0.15, 0.98, 0.5, 0.15, 1.5, 1.02],
      ["corps", -0.14, 0.72, 0.3, 0.14, 1.22, 0.66],
      ["corps", -0.22, 0.45, -0.6, 0.22, 0.98, 0.45],
      ["membres", -0.2, 0, -0.62, 0.2, 0.45, 0.45],
    ],
  },
  {
    espece: "allie",
    nom: "Allié",
    pv: 100,
    gain: 0,
    vitesse: 0,
    course: 0,
    degats: 0,
    points: 0,
    elan: 0,
    recharge: 0,
    portee: 0,
    foule: 0,
    par: [],
    ...humain,
  },
  {
    espece: "traileur",
    nom: "Traileur",
    pv: 50,
    gain: 5,
    vitesse: 4.8,
    course: 8,
    degats: 11,
    points: 150,
    elan: 0.5,
    recharge: 1.1,
    portee: 2.7,
    foule: 5,
    par: ["sentier"],
    ...humain,
  },
  {
    espece: "vtt",
    nom: "Vététiste",
    pv: 58,
    gain: 5,
    vitesse: 6.6,
    course: 8.6,
    degats: 24,
    points: 180,
    elan: 0.36,
    recharge: 1.9,
    portee: 2.2,
    foule: 4,
    par: ["sentier"],
    ombre: [1.9, 0.75],
    boites: [
      ["tete", -0.15, 1.42, -0.06, 0.15, 1.86, 0.42],
      ["corps", -0.25, 0.86, -0.52, 0.25, 1.46, 0.3],
      ["membres", -0.16, 0, -0.98, 0.16, 0.88, 1.02],
    ],
  },
  {
    espece: "tetras",
    nom: "Grand tétras",
    pv: 24,
    gain: 2,
    vitesse: 2.5,
    course: 5.4,
    degats: 6,
    points: 90,
    elan: 0.4,
    recharge: 1,
    portee: 1.9,
    foule: 6,
    par: ["ciel"],
    ombre: [0.75, 0.6],
    boites: [
      ["tete", -0.09, 0.58, 0.08, 0.09, 0.9, 0.38],
      ["corps", -0.2, 0.2, -0.3, 0.2, 0.62, 0.26],
      ["membres", -0.12, 0, -0.12, 0.12, 0.2, 0.12],
    ],
  },
  {
    espece: "cerf",
    nom: "Cerf",
    pv: 200,
    gain: 17,
    vitesse: 3.3,
    course: 7.4,
    degats: 21,
    points: 260,
    elan: 0.53,
    recharge: 1.7,
    portee: 3,
    charge: 8.6,
    foule: 3,
    par: ["lisiere"],
    ombre: [2, 1.2],
    boites: [
      ["tete", -0.17, 1.42, 0.74, 0.17, 1.98, 1.5],
      ["corps", -0.18, 1, 0.4, 0.18, 1.66, 0.98],
      ["corps", -0.28, 0.72, -0.82, 0.28, 1.4, 0.56],
      ["membres", -0.25, 0, -0.84, 0.25, 0.72, 0.56],
    ],
  },
  {
    espece: "lynx",
    nom: "Lynx",
    pv: 60,
    gain: 6,
    vitesse: 4.4,
    course: 8.2,
    degats: 14,
    points: 200,
    elan: 0.42,
    recharge: 1.3,
    portee: 2.1,
    foule: 4,
    par: ["lisiere"],
    ombre: [1.25, 0.8],
    boites: [
      ["tete", -0.13, 0.62, 0.36, 0.13, 0.97, 0.72],
      ["corps", -0.17, 0.32, -0.4, 0.17, 0.72, 0.42],
      ["membres", -0.16, 0, -0.45, 0.16, 0.32, 0.42],
    ],
  },
  {
    espece: "sanglier",
    nom: "Sanglier",
    pv: 155,
    gain: 14,
    vitesse: 3.1,
    course: 6.4,
    degats: 18,
    points: 230,
    elan: 0.43,
    recharge: 1.6,
    portee: 2.6,
    charge: 8.3,
    foule: 4,
    par: ["lisiere"],
    ombre: [1.8, 1.1],
    boites: [
      ["tete", -0.19, 0.38, 0.52, 0.19, 0.96, 1.2],
      ["corps", -0.3, 0.32, -0.76, 0.3, 1.14, 0.56],
      ["membres", -0.25, 0, -0.74, 0.25, 0.32, 0.5],
    ],
  },
  {
    espece: "lanceur", nom: "Mamie vosgienne", pv: 72, gain: 5, vitesse: 1.9, course: 4.4,
    degats: 6, points: 210, elan: .52, recharge: 1.6, portee: 2.6, foule: 1,
    par: ["porte","sentier"], ...humain,
  },
];

export type Niveau = {
  id: "facile" | "moyen" | "difficile";
  nom: string;
  detail: string;
  pv: number;
  degats: number;
  vitesse: number;
  nombre: number;
  points: number;
  boss: number; // a boss comes every n waves
};
export const niveaux: Niveau[] = [
  {
    id: "facile",
    nom: "Facile",
    detail: "Peu de rivaux, fragiles · points ×0,7",
    pv: 0.6,
    degats: 0.4,
    vitesse: 0.8,
    nombre: 0.6,
    points: 0.7,
    boss: 6,
  },
  {
    id: "moyen",
    nom: "Moyen",
    detail: "Rivaux équilibrés · points ×1",
    pv: 0.8,
    degats: 0.7,
    vitesse: 0.92,
    nombre: 0.8,
    points: 1,
    boss: 5,
  },
  {
    id: "difficile",
    nom: "Difficile",
    detail: "Nombreux et coriaces · points ×1,5",
    pv: 1.1,
    degats: 1.1,
    vitesse: 1.02,
    nombre: 1.1,
    points: 1.5,
    boss: 4,
  },
];

/** Who lives on each map, and from which wave. No map has them all. */
const milieux: Record<string, [kind: number, vague: number][]> = {
  ferme: [
    [0, 1],
    [1, 1],
    [7, 1],
    [5, 2],
    [10, 3],
    [6, 4],
    [9, 6],
  ],
  scierie: [
    [2, 1],
    [1, 1],
    [10, 1],
    [6, 2],
    [8, 3],
    [9, 5],
  ],
  cretes: [
    [3, 1],
    [5, 1],
    [7, 1],
    [6, 2],
    [0, 3],
    [8, 4],
    [9, 5],
  ],
};
export const population = milieux[level.base];
if (level.enclos && level.base !== "cretes") population.push([11,4]);
let precedente = "";
export function oublier() {
  precedente = "";
}
/** Never more than this many of one species around the same player. */
export const MEMES = 3;
/** Three to six species per wave, never the same cast twice running. */
export function composer(
  vague: number,
  nombre: number,
  hasard = Math.random,
): number[] {
  const connus = population.filter(([, v]) => v <= vague).map(([k]) => k);
  const nouveaux = population.filter(([, v]) => v === vague).map(([k]) => k);
  // Everyone the map knows, less one: the absentee changes from wave to wave.
  const sortes = Math.min(
    connus.length - Number(!nouveaux.length),
    population.length - 1,
  );
  let choix: number[] = [];
  for (let essai = 0; essai < 12; essai++) {
    const sac = [...connus].sort(() => hasard() - 0.5);
    // Whoever has just arrived on the map gets introduced.
    choix = [
      ...(vague > 1 ? nouveaux.slice(0, 1) : []),
      ...sac.filter((k) => vague === 1 || k !== nouveaux[0]),
    ].slice(0, sortes);
    if ([...choix].sort().join() !== precedente) break;
  }
  precedente = [...choix].sort().join();
  const compte = new Map(choix.map((k) => [k, 0]));
  const liste: number[] = [];
  for (let i = 0; liste.length < nombre; i++) {
    const libres = choix.filter(
      (k) => compte.get(k)! < fiches[k].foule + (k === 11 ? 0 : Math.floor(vague / 4)),
    );
    const k = (libres.length ? libres : choix)[i % (libres.length || sortes)];
    compte.set(k, compte.get(k)! + 1);
    liste.push(k);
  }
  return liste;
}

export type Patron = {
  kind: number;
  nom: string;
  echelle: number;
  pv: number;
  degats: number;
  vitesse: number;
  /** His guard: the same creature in miniature. */
  mignons: string;
  /** Potatoes thrown at once. */
  salve?: number;
  couronne?: boolean;
};
/**
 * What a miniature keeps of the full-size creature. With the same proportions it would
 * look like an ordinary rival at the wrong size, or further away: a big head on a small
 * body leaves no doubt.
 */
export const MIGNON = { echelle: 0.68, tete: 1.5, pv: 0.4, degats: 0.5, vitesse: 1.2, points: 0.5 };
/** He reigns over the three maps, and comes first. */
const roi: Patron = {
  kind: 1,
  nom: level.enclos ? "LE ROI DES MARCAIRES" : "LE ROI DE LA PATATE",
  echelle: 1.55,
  pv: 11,
  degats: 1.3,
  vitesse: 1.15,
  mignons: "MINI-LANCEURS",
  salve: 5,
  couronne: true,
};
export const patrons: Patron[] = [
  roi,
  ...(
    {
      ferme: [
        { kind: 10, nom: "LE SOLITAIRE", echelle: 1.6, pv: 6, degats: 1.4, vitesse: 1, mignons: "MARCASSINS" },
        { kind: 0, nom: "LE PÈRE MARCAIRE", echelle: 1.35, pv: 13, degats: 2, vitesse: 1.1, mignons: "MINI-MARCAIRES" },
      ],
      scierie: [
        { kind: 2, nom: level.enclos ? "LE GRAND BÛCHERON" : "LE PATRON", echelle: 1.38, pv: 8, degats: 1.4, vitesse: 1.15, mignons: "MINI-BÛCHERONS" },
        { kind: 8, nom: "LE DIX-CORS", echelle: 1.3, pv: 6, degats: 1.4, vitesse: 1, mignons: "MINI-CERFS" },
      ],
      cretes: [
        { kind: 3, nom: level.enclos ? "LE CHAMOIS LÉGENDAIRE" : "LE ROI DES CRÊTES", echelle: 1.75, pv: 21, degats: 2.2, vitesse: 1, mignons: "CABRIS" },
        { kind: 9, nom: "LE GRIPPEMINAUD", echelle: 1.8, pv: 17, degats: 1.6, vitesse: 0.95, mignons: "MINI-LYNX" },
      ],
    } as Record<string, Patron[]>
  )[level.base],
];
export function patron(vague: number, niveau: Niveau): Patron | undefined {
  if (vague % niveau.boss) return;
  return patrons[(vague / niveau.boss - 1) % patrons.length];
}
