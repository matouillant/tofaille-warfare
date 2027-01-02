import { level, maps, solos } from "./maps";
import { PROMESSE } from "./detail";
import { bilanImages, Chrono, secondes } from "./mesures";

const params = new URLSearchParams(location.search);
const parcours = [...solos, ...maps];
export const banc = params.has("banc") && params.has("libre") && !location.hash;
const cle = "tofaille.mesures44";
const cible = PROMESSE;
const lien = (id: string, suite: boolean) =>
  "?libre&banc&carte=" +
  id +
  (suite ? "&suite" : "") +
  (params.has("webgl") ? "&webgl" : "");
type Ligne = ReturnType<typeof bilanImages> & ReturnType<typeof secondes> & {
  carte: string;
  resolution: string;
  moteur: string;
  /** Level of detail reached at the end, on the scale of this machine. */
  detail: string;
};
let tableau: Ligne[] = [];
export function preparerBanc() {
  const bouton = document.querySelector<HTMLButtonElement>("#lancer-banc")!;
  bouton.onclick = () => {
    try {
      sessionStorage.removeItem(cle);
    } catch {}
    location.assign(lien(parcours[0].id, true));
  };
  if (!banc) return;
  if (params.has("suite") && level !== parcours[0]) {
    try {
      tableau = JSON.parse(sessionStorage.getItem(cle) || "[]");
    } catch {}
  }
  document.body.classList.add("mesure");
  document.getElementById("banc")!.hidden = false;
  document.getElementById("phase")!.textContent = level.name + " · Préparation";
}
export class Parcours {
  chrono = new Chrono();
  private precedent = -1;
  private dernier = "";
  private fini = false;
  constructor() {
    document.addEventListener("visibilitychange", () => {
      this.chrono.precedent = undefined;
    });
  }
  image(now: number, moteur: string, resolution: string, detail: string, action: (t: number, explosion: boolean) => void) {
    if (this.fini) return;
    const c = this.chrono;
    c.noter(now, document.hidden);
    if (document.hidden) return;
    const t = c.temps / 1000,
      tour = Math.floor(t / 2.5);
    action(t, tour !== this.precedent);
    this.precedent = tour;
    const texte =
      level.short +
      " · " +
      (t < 5 ? "Échauffement" : "15 rivaux · " + Math.ceil(Math.max(0, 35 - t)) + " s") +
      " · " +
      resolution +
      (c.intervalles.length > 5
        ? " · " + Math.round((c.intervalles.length * 1000) / (c.temps - c.chauffe)) + " FPS"
        : "");
    if (texte !== this.dernier) document.getElementById("phase")!.textContent = this.dernier = texte;
    if (!c.fini) return;
    this.fini = true;
    tableau = tableau.filter((r) => r.carte !== level.short);
    tableau.push({
      ...bilanImages(c.intervalles, cible),
      ...secondes(c.intervalles,cible),
      carte: level.short,
      resolution,
      moteur,
      detail,
    });
    const suivant = parcours[parcours.indexOf(level) + 1];
    try {
      sessionStorage.setItem(cle, JSON.stringify(tableau));
      if (params.has("suite") && suivant) {
        location.replace(lien(suivant.id, true));
        return;
      }
    } catch {
      /* Storage denied: always show the current result. */
    }
    const box = document.getElementById("banc")!;
    box.classList.add("termine");
    document.getElementById("phase")!.textContent = "Résultats · objectif " + cible + " FPS";
    const resultat = document.getElementById("resultat")!;
    resultat.hidden = false;
    const table = resultat.querySelector("tbody")!;
    for (const l of tableau) {
      const row = table.insertRow();
      for (const v of [l.carte, l.resolution, l.detail, l.fps, l.minimum ?? "—", l.bas, l.p95, l.retard + " %"])
        row.insertCell().textContent = String(v);
      row.cells[4].className = (l.minimum ?? 0) >= cible ? "tenu" : "lent";
      row.cells[3].className = l.fps >= cible ? "tenu" : "lent";
    }
    const duree = tableau.reduce((n,r)=>n+r.duree,0), creux=tableau.reduce((n,r)=>n+r.creux,0);
    resultat.querySelector("strong")!.textContent = moteur + " · " +
      (duree ? (duree-creux) + "/" + duree + " s à " + cible + " FPS ou plus" : "Mesure trop courte");
    document.getElementById("exporter")!.onclick = () => {
      const a = document.createElement("a");
      a.download = "tofaille-benchmark.json";
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify({ version:"0.44", cible, tableau }, null, 2)], { type: "application/json" }),
      );
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    };
  }
}
