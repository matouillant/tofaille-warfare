/** The map in the corner: the player in the middle, always looking up. No Babylon here. */
export type Point = {
  x: number;
  z: number;
  genre: "rival" | "boss" | "allie" | "arme" | "soin";
  couleur?: string;
};
const PORTEE = 38; // metres from the player to the edge
export const ETENDUE = 120; // metres drawn on each side of the centre of the world
const FIN = 3; // pixels of the background per metre
const teintes = { rival: "#ff4b36", boss: "#ff4b36", allie: "#7fd4ff", arme: "#ffd257", soin: "#ff9ccf" };

export type Fond = {
  /** Colour of the ground, as three bytes. */
  sol(x: number, z: number): [number, number, number];
  obstacles: { x: number; z: number; rx: number; rz: number }[];
  /** Edge of the enclosure, when there is one. */
  lisiere: [number, number][];
};
/** Draws the world once and for all, line after line so that the menu stays lively. */
export async function peindre({ sol, obstacles, lisiere }: Fond, souffler: () => Promise<void> | undefined) {
  const n = ETENDUE * 2,
    brut = document.createElement("canvas");
  brut.width = brut.height = n;
  const c = brut.getContext("2d")!,
    image = c.createImageData(n, n);
  for (let j = 0; j < n; j++) {
    await souffler();
    for (let i = 0; i < n; i++) {
      const [r, v, b] = sol(i - ETENDUE + 0.5, ETENDUE - j - 0.5);
      image.data.set([r, v, b, 255], (j * n + i) * 4);
    }
  }
  c.putImageData(image, 0, 0);
  const fond = document.createElement("canvas");
  fond.width = fond.height = n * FIN;
  const f = fond.getContext("2d")!;
  f.scale(FIN, FIN);
  f.drawImage(brut, 0, 0);
  // Trees first: buildings must stand out.
  for (const arbre of [true, false])
    for (const o of obstacles) {
      if (Math.max(o.rx, o.rz) < 0.9 !== arbre || Math.min(o.rx, o.rz) < 0.06) continue;
      if (arbre) {
        f.fillStyle = "#1c3123";
        f.beginPath();
        f.arc(o.x + ETENDUE, ETENDUE - o.z, 0.95, 0, 7);
        f.fill();
      } else {
        f.fillStyle = "#c9c3ae";
        f.fillRect(o.x - o.rx + ETENDUE, ETENDUE - o.z - o.rz, o.rx * 2, o.rz * 2);
      }
    }
  if (lisiere.length) {
    f.strokeStyle = "#e8dfb8";
    f.lineWidth = 0.7;
    f.setLineDash([2.2, 1.1]);
    f.beginPath();
    for (const [x, z] of lisiere) f.lineTo(x + ETENDUE, ETENDUE - z);
    f.stroke();
  }
  return fond;
}
/** Place on the square map, from -1 to 1, and whether it had to be brought back to the edge. */
export function placer(o: { x: number; z: number; cap: number }, x: number, z: number) {
  const dx = x - o.x,
    dz = z - o.z,
    c = Math.cos(o.cap),
    s = Math.sin(o.cap);
  const u = (dx * c - dz * s) / PORTEE,
    v = -(dx * s + dz * c) / PORTEE,
    k = Math.max(Math.abs(u), Math.abs(v)) / 0.92;
  return k > 1 ? { u: u / k, v: v / k, bord: true } : { u, v, bord: false };
}
let tour = 0,
  large = 0;
export function dessiner(
  toile: HTMLCanvasElement,
  fond: HTMLCanvasElement | undefined,
  o: { x: number; z: number; cap: number },
  points: Point[],
) {
  // Sharp on every screen, without redrawing more than needed.
  if (!(tour++ % 40)) large = toile.clientWidth;
  const cote = Math.round(large * Math.min(2, devicePixelRatio || 1));
  if (!cote) return;
  if (toile.width !== cote) toile.width = toile.height = cote;
  const c = toile.getContext("2d")!,
    m = cote / 2,
    e = m / PORTEE,
    t = cote / 100;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = "#24362a";
  c.fillRect(0, 0, cote, cote);
  if (fond) {
    c.translate(m, m);
    c.rotate(-o.cap);
    c.scale(e, e);
    c.drawImage(fond, -ETENDUE - o.x, -ETENDUE + o.z, ETENDUE * 2, ETENDUE * 2);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  // What the player sees.
  const vue = c.createRadialGradient(m, m, 0, m, m, m);
  vue.addColorStop(0, "#ffffff4a");
  vue.addColorStop(1, "#ffffff00");
  c.fillStyle = vue;
  c.beginPath();
  c.moveTo(m, m);
  c.arc(m, m, m, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62);
  c.fill();
  c.lineWidth = Math.max(1, t);
  c.strokeStyle = "#0b140ecc";
  for (const q of points) {
    const { u, v, bord } = placer(o, q.x, q.z);
    // Finds are only shown on the map itself: the edge is kept for people.
    if (bord && (q.genre === "arme" || q.genre === "soin")) continue;
    const x = m + u * m,
      y = m + v * m,
      r = (q.genre === "boss" ? 6 : q.genre === "arme" || q.genre === "soin" ? 2.9 : 3.9) * t * (bord ? 0.75 : 1);
    c.fillStyle = q.couleur ?? teintes[q.genre];
    c.beginPath();
    if (q.genre === "arme") {
      c.moveTo(x, y - r);
      c.lineTo(x + r, y);
      c.lineTo(x, y + r);
      c.lineTo(x - r, y);
      c.closePath();
    } else if (q.genre === "soin") {
      c.rect(x - r, y - r * 0.38, r * 2, r * 0.76);
      c.rect(x - r * 0.38, y - r, r * 0.76, r * 2);
    } else c.arc(x, y, r, 0, 7);
    if (q.genre !== "soin") c.stroke();
    c.fill();
  }
  // The player, and north.
  c.fillStyle = "#fff";
  c.beginPath();
  c.moveTo(m, m - 6 * t);
  c.lineTo(m + 4.4 * t, m + 5 * t);
  c.lineTo(m, m + 2.6 * t);
  c.lineTo(m - 4.4 * t, m + 5 * t);
  c.closePath();
  c.stroke();
  c.fill();
  const n = placer(o, o.x, o.z + 1e4);
  c.font = `800 ${Math.round(8.5 * t)}px system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineWidth = 2.5 * t;
  c.strokeText("N", m + n.u * m * 0.97, m + n.v * m * 0.97);
  c.fillText("N", m + n.u * m * 0.97, m + n.v * m * 0.97);
}
