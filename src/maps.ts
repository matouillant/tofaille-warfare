type Lieu = [x: number, z: number];
export type Carte = {
  id: string;
  /** The landscape it is set in. */
  base: "ferme" | "scierie" | "cretes";
  name: string;
  short: string;
  detail: string;
  goal: string;
  hints: string[];
  loot: number[][];
  /** Rifle, noisette and pies; the usual places when absent. */
  rares?: number[][];
  /** Building with an open door; the usual one when absent. */
  porte?: Lieu;
  piles?: Lieu[];
  planches?: [x: number, z: number, cap: number][];
  /** Boulders to hide behind. */
  rocs?: [x: number, z: number, taille: number][];
  /** Alone, one plays in an enclosure: its centre and its mean radius. */
  enclos?: { x: number; z: number; r: number };
  /** The same landscape for several players, and back. */
  soeur: string;
};
/** The large maps, for several players. Their order is part of the room codes. */
export const maps: Carte[] = [
  {
    id: "ferme",
    base: "ferme",
    soeur: "cour",
    name: "La ferme-auberge",
    short: "Ferme",
    detail: "Prairie · Combat rapproché",
    goal: "Défends la ferme-auberge",
    hints: [
      "Entre dans la ferme, au fond de la salle",
      "Cherche la clôture ouest",
      "Cherche la meule à droite de la ferme",
    ],
    loot: [
      [4, -3, -2],
      [4, 13, -16],
      [4, -17, -6],
      [4, 22, 8],
      [5, 8, 0],
      [5, -11, -13],
      [5, 19, -9],
      [1, 0, 13],
      [2, -18, 4],
      [3, 17, 12],
    ],
  },
  {
    id: "scierie",
    base: "scierie",
    soeur: "bief",
    name: "La scierie du torrent",
    short: "Scierie",
    detail: "Rivière · Deux ponts et un gué",
    goal: "Tiens les deux rives",
    hints: [
      "Rejoins le grand hangar de la scierie",
      "Traverse la passerelle ouest",
      "Va derrière les piles de bois à l’est",
    ],
    loot: [
      [4, -4, -1],
      [4, 4, 13],
      [4, 20, -10],
      [4, -21, -9],
      [5, 8, -7],
      [5, -11, 15],
      [5, 24, 16],
      [1, 9, 12],
      [2, -20, 14],
      [3, 25, -4],
    ],
    piles: [
      [-8, -4],
      [13, -4],
      [-6, 13],
      [19, 12],
      [-22, -5],
      [31, 13],
      [16, 24],
      [-24, 27],
    ],
    planches: [
      [16.2, 18.6, 1.57],
      [-13.5, 22, 0.25],
    ],
  },
  {
    id: "cretes",
    base: "cretes",
    soeur: "col",
    name: "Le sentier des crêtes",
    short: "Crêtes",
    detail: "Montagne · Fort dénivelé",
    goal: "Défends le col",
    hints: [
      "Monte jusqu’à la croix du col",
      "Descends dans le vallon à gauche",
      "Rejoins le cairn sur la pente est",
    ],
    loot: [
      [4, -3, -3],
      [4, 9, 14],
      [4, -13, -20],
      [4, 17, -8],
      [5, 8, -13],
      [5, -12, 9],
      [5, -9, 33],
      [1, 2, 27],
      [2, -22, -14],
      [3, 20, 14],
    ],
  },
];
/** Smaller grounds for a single player: everything happens within sight. */
export const solos: Carte[] = [
  {
    id: "cour",
    base: "ferme",
    soeur: "ferme",
    name: "La cour de la ferme",
    short: "La cour",
    detail: "Pré clos · Combat rapproché",
    goal: "Tiens la cour",
    hints: [
      "Entre dans la ferme, au fond de la salle",
      "Cherche derrière les piles de bois à l’est",
      "Cherche au fond du pré, au sud",
    ],
    loot: [
      [4, -4, -12],
      [4, 14, -15],
      [4, 26, 6],
      [5, 9, 0],
      [5, 13, -21],
      [1, 0, 13],
      [2, 20, -2],
      [3, 4, -24],
    ],
    rares: [
      [6, -12, -5],
      [7, 15, 12],
      [8, 7, -11],
      [8, -9, 1],
    ],
    porte: [25, -14],
    piles: [
      [13, -8],
      [-7, -8],
      [22, 13],
      [17, 1],
    ],
    planches: [
      [6, -19, 0.25],
      [-13, 3, 1.57],
    ],
    enclos: { x: 8, z: -2, r: 28 },
  },
  {
    id: "bief",
    base: "scierie",
    soeur: "scierie",
    name: "Le bief du sagard",
    short: "Le bief",
    detail: "Torrent · Trois ponts à tenir",
    goal: "Tiens les trois ponts",
    hints: [
      "Rejoins le grand hangar de la scierie",
      "Traverse la passerelle ouest",
      "Va derrière les piles de bois à l’est",
    ],
    loot: [
      [4, -4, -9],
      [4, -4, 18],
      [4, 25, -5],
      [5, 9, -8],
      [5, -12, 14],
      [1, 9, 12],
      [2, -16, -5],
      [3, 27, 14],
    ],
    rares: [
      [6, -10, -14],
      [7, 19, 20],
      [8, 6, -14],
      [8, 0, 22],
    ],
    porte: [21, -14],
    piles: [
      [-9, -6],
      [13, -5],
      [-6, 13],
      [19, 13],
      [3, -18],
    ],
    planches: [
      [13, 24, 0.25],
      [-15, 20, 1.57],
    ],
    enclos: { x: 5, z: 3, r: 28 },
  },
  {
    id: "col",
    base: "cretes",
    soeur: "cretes",
    name: "Le col aux myrtilles",
    short: "Le col",
    detail: "Chaume · Rochers et pentes",
    goal: "Tiens le col",
    hints: [
      "Monte jusqu’à la croix du col",
      "Cherche entre les rochers à l’ouest",
      "Rejoins le cairn sur la pente est",
    ],
    loot: [
      [4, -4, -3],
      [4, 11, 15],
      [4, -14, 25],
      [5, 9, 3],
      [5, -9, 12],
      [1, 3, 26],
      [2, -18, 8],
      [3, 20, 20],
    ],
    rares: [
      [6, -10, 0],
      [7, 14, 29],
      [8, 7, -7],
      [8, -4, 18],
    ],
    porte: [22, 0],
    rocs: [
      [10, 8, 1.5],
      [-9, 6, 1.9],
      [-10.6, 7.6, 1.2],
      [-15, 17, 1.8],
      [13, 20, 1.7],
      [14.6, 21.4, 1.1],
      [6.5, 32, 1.6],
      [-9, 30, 1.9],
      [11, -8, 1.3],
      [-7, -8, 1.4],
    ],
    enclos: { x: 2, z: 11, r: 28 },
  },
];
const query = new URLSearchParams(location.search);
/** A room code says which map it is played on. */
const invite = maps[Number(/^#[A-Z]([012])-/i.exec(location.hash)?.[1] ?? NaN)];
export const level =
  [...solos, ...maps].find((m) => m.id === query.get("carte")) ?? invite ?? solos[0];
/** For tests and the curious: the large maps, alone. */
export const libre = query.has("libre");
export const grande = maps.includes(level);
export const mountain = level.base === "cretes",
  mill = level.base === "scierie",
  meadow = level.base === "ferme";
const sq = (x: number) => x * x;
const bell = (x: number, z: number) => Math.exp(-sq(x) - sq(z));
export function trail(z: number) {
  return mountain
    ? 3.7 * Math.sin((z + 7) * 0.146)
    : meadow
      ? 0.9 * Math.sin(z * 0.32)
      : 0;
}
/** The refuge stands on a levelled terrace. */
const terrasse = { x: level.porte?.[0] ?? 27, z: level.porte?.[1] ?? -21, r: 7, h: 0 };
if (mountain) terrasse.h = relief(terrasse.x, terrasse.z);
export function terrain(x: number, z: number) {
  const h = relief(x, z);
  if (!mountain) return h;
  const d = Math.hypot(x - terrasse.x, z - terrasse.z);
  if (d > terrasse.r + 9) return h;
  const u = Math.max(0, Math.min(1, 1 - (d - terrasse.r) / 9));
  return h + (terrasse.h - h) * u * u * (3 - 2 * u);
}
function relief(x: number, z: number) {
  const r = Math.hypot(x, z),
    far = Math.max(0, Math.min(1, (r - 52) / 100));
  if (mountain) {
    const hills =
      10 * Math.sin((z + 7) * 0.041) * Math.cos(0.029 * x) +
      6 * Math.sin(x * 0.065) * Math.cos(0.046 * z);
    const crest =
      8 * bell((x - 8) / 21, (z - 25) / 18) -
      7 * bell((x + 22) / 18, (z + 12) / 17);
    const ridges = Math.max(0, Math.min(1, (r - 64) / 95));
    return (
      hills +
      crest +
      ridges *
        (59 +
          23 * Math.sin(x * 0.043 + z * 0.023) +
          12 * Math.cos(z * 0.077 - x * 0.031) +
          5 * Math.sin(0.133 * x + 0.091 * z) +
          1.4 * Math.cos(x * 0.45 - z * 0.19))
    );
  }
  if (mill)
    return (
      -0.89 * Math.max(0, Math.min(1, (5 - Math.abs(z - 4)) / 2.7)) +
      far * (10 + 8 * Math.sin(0.04 * x)) * Math.min(1, Math.abs(z - 4) / 25)
    );
  return (
    far *
      (7 * Math.sin(x * 0.025) +
        6 * Math.cos(z * 0.036) +
        3 * Math.sin((x + z) * 0.055)) +
    Math.max(0, Math.abs(x) - 100) * 0.018
  );
}
export const ponts = [0, -14, 24];
/** Height of the water in the stream. */
export const NIVEAU = -0.24;
export function bridge(x: number, z: number) {
  return (
    mill &&
    Math.abs(z - 4) <= 5.3 &&
    ponts.some((p) => Math.abs(x - p) < 1.76)
  );
}
export function floor(x: number, z: number) {
  return bridge(x, z) ? 0.12 : terrain(x, z);
}
export function clear(x: number, z: number): boolean {
  return (
    (mill &&
      (Math.abs(z - 4) < 5.5 ||
        (Math.abs(x - 9) < 7 && Math.abs(z - 13) < 6))) ||
    (mountain &&
      (Math.abs(x - trail(z)) < 3 ||
        (!enclos && x > -48 && x < 14 && z > 0 && z < 95) ||
        Math.hypot(x, z) > 118)) ||
    portes.some(([a, b]) => Math.hypot(x - a, z - b) < 8.5) ||
    (!!enclos && dedans(x, z, -1.4) && !dedans(x, z, 1.2)) ||
    bouts.some(([a, b]) => Math.hypot(x - a, z - b) < 6) ||
    (Math.abs(x - trail(z)) < 2.6 && Math.abs(z) < 66 && !(meadow && z > 6 && z < 16)) ||
    level.loot.some(([, a, b]) => Math.hypot(x - a, z - b) < 2.4)
  );
}
/** Doors rivals walk out of, and the ends of the trail. */
export const portes: [number, number][] = [
  level.porte ?? (meadow ? [-31, 13] : mill ? [-30, 21] : [27, -21]),
];
const { enclos } = level;
/** Distance from the centre of the enclosure to its edge: never quite a circle. */
const contour = (a: number) =>
  enclos!.r * (1 + 0.045 * Math.sin(3 * a + enclos!.x) + 0.03 * Math.sin(5 * a + 1));
/** Inside the enclosure, `marge` metres from its edge? Always true on the large maps. */
export function dedans(x: number, z: number, marge = 0) {
  if (!enclos) return true;
  const dx = x - enclos.x,
    dz = z - enclos.z;
  return Math.hypot(dx, dz) < contour(Math.atan2(dx, dz)) - marge;
}
/** The nearest place inside, `marge` metres from the edge. */
export function ramener(x: number, z: number, marge = 0): [number, number] {
  if (dedans(x, z, marge)) return [x, z];
  const a = Math.atan2(x - enclos!.x, z - enclos!.z),
    r = contour(a) - marge;
  return [enclos!.x + Math.sin(a) * r, enclos!.z + Math.cos(a) * r];
}
export const bouts: [number, number][] = [-1, 1].map((s) => {
  const x = (z: number) => (meadow || mountain ? trail(z) : 0.6);
  let z = s < 0 ? -60 : 62;
  if (enclos) for (z = enclos.z; dedans(x(z), z, -8); ) z += s;
  return [x(z), z];
});
/** The edge of the enclosure, as a line and as the pieces of fence that are still standing. */
export const lisiere: [number, number][] = [];
export const cloture: [ax: number, az: number, bx: number, bz: number][] = [];
if (enclos) {
  const n = Math.round((enclos.r * 2 * Math.PI) / 2.4);
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI,
      r = contour(a);
    lisiere.push([enclos.x + Math.sin(a) * r, enclos.z + Math.cos(a) * r]);
  }
  for (let i = 0; i < n; i++) {
    const [ax, az] = lisiere[i],
      [bx, bz] = lisiere[i + 1],
      x = (ax + bx) / 2,
      z = (az + bz) / 2;
    // Rivals come in by the gaps, by the trail and by the stream.
    if (i % 5 === 4 || Math.abs(x - trail(z)) < 2.8 || (mill && Math.abs(z - 4) < 6.4)) continue;
    cloture.push([ax, az, bx, bz]);
  }
}

/** Under a roof or on paving: nothing grows there. */
export function batie(x: number, z: number) {
  const [u, v] = portes[0];
  return (
    (Math.abs(x - u) < 5.4 && Math.abs(z - v) < 4.6) ||
    (meadow && Math.abs(x) < 6.2 && z > 5.3 && z < 15.6) ||
    (mill && Math.abs(x - 9) < 4.6 && z > 9 && z < 18.2)
  );
}
