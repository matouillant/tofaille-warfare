export const maps = [
  {
    id: "ferme",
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
      [4, 7, -11],
      [4, -11, 2],
      [5, 4, 0],
      [5, -7, -9],
      [1, 0, 13],
      [2, -9, 4],
      [3, 7, 9],
    ],
  },
  {
    id: "scierie",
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
      [4, 4, 10],
      [4, 13, -8],
      [5, 5, -4],
      [5, -8, 11],
      [1, 9, 12],
      [2, -14, 10],
      [3, 17, -2],
    ],
  },
  {
    id: "cretes",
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
      [4, 6, 9],
      [4, -9, -14],
      [5, 5, -9],
      [5, -8, 7],
      [1, 2, 27],
      [2, -18, -12],
      [3, 14, 12],
    ],
  },
];
const query = new URLSearchParams(location.search);
export const level = maps.find((m) => m.id === query.get("carte")) ?? maps[0];
export const mountain = level.id === "cretes",
  mill = level.id === "scierie",
  meadow = level.id === "ferme";
const sq = (x: number) => x * x;
const bell = (x: number, z: number) => Math.exp(-sq(x) - sq(z));
export function trail(z: number) {
  return mountain
    ? 3.7 * Math.sin((z + 7) * 0.146)
    : meadow
      ? 0.9 * Math.sin(z * 0.32)
      : 0;
}
export function terrain(x: number, z: number) {
  const r = Math.hypot(x, z),
    far = Math.max(0, Math.min(1, (r - 33) / 100));
  if (mountain) {
    const hills =
      10 * Math.sin((z + 7) * 0.041) * Math.cos(0.029 * x) +
      6 * Math.sin(x * 0.065) * Math.cos(0.046 * z);
    const crest =
      8 * bell((x - 8) / 21, (z - 25) / 18) -
      7 * bell((x + 22) / 18, (z + 12) / 17);
    const ridges = Math.max(0, Math.min(1, (r - 45) / 95));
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
export function bridge(x: number, z: number) {
  return (
    mill &&
    Math.abs(z - 4) <= 5.3 &&
    (Math.abs(x) < 1.76 || Math.abs(x + 14) < 1.76)
  );
}
export function floor(x: number, z: number) {
  return bridge(x, z) ? 0.12 : terrain(x, z);
}
export function clear(x: number, z: number) {
  return (
    (mill &&
      (Math.abs(z - 4) < 5.5 ||
        (Math.abs(x - 9) < 7 && Math.abs(z - 13) < 6))) ||
    (mountain &&
      (Math.abs(x - trail(z)) < 3 ||
        (x > -48 && x < 14 && z > 0 && z < 95) ||
        Math.hypot(x, z) > 102)) ||
    level.loot.some(([, a, b]) => Math.hypot(x - a, z - b) < 2.4)
  );
}
