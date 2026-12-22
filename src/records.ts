import { niveaux, type Niveau } from "./bestiaire";
import { level } from "./maps";
type Record_ = { points: number; vague: number; niveau: Niveau["id"] };
const cle = "tofaille.records.v1",
  cleNiveau = "tofaille.niveau";
function lire(): Record<string, Record_> {
  try {
    const v = JSON.parse(localStorage.getItem(cle) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}
// Storage can be unavailable (private browsing); the session then keeps its own copy.
let memoire = lire();
export const nombre = (n: number) => Math.round(n).toLocaleString("fr-FR");
export function record(carte = level.id): Record_ | undefined {
  const r = memoire[carte];
  return r && Number.isFinite(r.points) ? r : undefined;
}
/** True when the score beats the best one known on this map. */
export function inscrire(points: number, vague: number, niveau: Niveau["id"]) {
  memoire = { ...memoire, ...lire() };
  if (points <= (record()?.points ?? 0)) return false;
  memoire[level.id] = { points: Math.round(points), vague, niveau };
  try {
    localStorage.setItem(cle, JSON.stringify(memoire));
  } catch {}
  return true;
}
export function niveauChoisi(): Niveau {
  let id: string | null = null;
  try {
    id = localStorage.getItem(cleNiveau);
  } catch {}
  return niveaux.find((n) => n.id === id) ?? niveaux[1];
}
export function retenir(n: Niveau) {
  try {
    localStorage.setItem(cleNiveau, n.id);
  } catch {}
}
