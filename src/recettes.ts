/** State for one solo run. Only recipe discoveries survive the run. */
export const talents = {
  patate: [0, "Patate de compétition", "+30 % de dégâts par patate."],
  lard: [5, "Lard double fumage", "Attire les rivaux à 27 m au lieu de 18 m."],
  sante: [8, "Recette de mamie", "+25 PV maximum et +25 PV maintenant."],
  double: [0, "Double ration", "Deux projectiles directs pour une munition."],
  munster: [3, "Munster au soleil", "Le nuage passe de 6 à 9 m de rayon."],
  rebond: [4, "Brimbelles sauvages", "Un ricochet sur le décor par baie."],
  perce: [7, "Mirabelle artisanale", "Chaque noyau traverse trois rivaux."],
  marche: [8, "Semelles de randonnée", "+15 % de vitesse, même en sprint."],
  faim: [8, "Appétit vosgien", "+12 PV toutes les trois éliminations."],
  retour: [2, "Saucisson interminable", "Un second aller-retour à la réception."],
} as const;
export type Talent = keyof typeof talents;
// Keep three meaningful choices when only one or two unique perks remain.
const extras = {
  gratin: [8, "Gratin montagnard", "+10 PV maximum et +10 PV maintenant."],
  grenaille: [0, "Grenaille rôtie", "+3 dégâts par patate."],
  bouillon: [8, "Bouillon de la ferme", "+5 PV de récupération entre chaque vague."],
} as const;
export const cartes = { ...talents, ...extras };
type Carte = keyof typeof cartes;
export const recettes = [
  ["Lard + Pastille", "Fais exploser une Pastille près du lard. L’explosion inflige 35 % de dégâts en plus."],
  ["Lard + Munster", "Pose le munster sur le lard. Le nuage dure 4 s de plus."],
  ["Tofailles + Mirabelle", "Touche une cible sur les tofailles avec la Mirabelle pour infliger 50 % de dégâts en plus."],
  ["Brimbelles + Munster", "Touche un rival dans le nuage pour propager le poison à ses voisins."],
  ["Saucisson + Pastille", "Fais passer le saucisson au-dessus de la Pastille pour la déclencher."],
];
const key = "tofaille.recettes.1";
export class Cuisine {
  acquis = new Set<Talent>();
  decouvertes = new Set<number>();
  repas = 0;
  constructor() {
    try {
      const ids = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(ids)) for (const id of ids) if (Number.isInteger(id) && recettes[id]) this.decouvertes.add(id);
    } catch {}
  }
  extras = { gratin: 0, grenaille: 0, bouillon: 0 };
  reset() {
    this.acquis.clear();
    this.repas = 0;
    this.extras = { gratin: 0, grenaille: 0, bouillon: 0 };
  }
  prendre(id: Carte) {
    if (id in extras) this.extras[id as keyof typeof extras]++;
    else this.acquis.add(id as Talent);
  }
  get max() { return (this.acquis.has("sante") ? 125 : 100) + this.extras.gratin * 10; }
  choix() {
    const libres = (Object.keys(talents) as Talent[]).filter(t => !this.acquis.has(t));
    const offre: Carte[] = [];
    const suite = Object.keys(extras) as (keyof typeof extras)[];
    while (offre.length < 3 && libres.length)
      offre.push(libres.splice(Math.floor(Math.random()*libres.length),1)[0]);
    while (offre.length < 3)
      offre.push(suite.splice(Math.floor(Math.random()*suite.length),1)[0]);
    return offre;
  }
  apprendre(i: number) {
    if (this.decouvertes.has(i)) return false;
    this.decouvertes.add(i);
    try { localStorage.setItem(key, JSON.stringify([...this.decouvertes])); } catch {}
    return true;
  }
  carnet() {
    const el = document.getElementById("carnet")!;
    const bonus = [...this.acquis].map(t=>String(talents[t][1]));
    for (const id of Object.keys(extras) as (keyof typeof extras)[])
      if (this.extras[id]) bonus.push(extras[id][1] + " ×" + this.extras[id]);
    el.innerHTML = "<summary>Carnet de recettes · " + this.decouvertes.size + "/" + recettes.length + "</summary>" +
      "<p>En solo, combine deux armes pour découvrir une recette. Tes découvertes restent dans ce carnet.</p>" +
      recettes.map(([nom,effet], i) => "<p><b>" + nom + "</b><br>" +
        (this.decouvertes.has(i) ? effet : "À découvrir") + "</p>").join("") +
      (bonus.length ? "<p><b>Cette partie</b><br>" + bonus.join(" · ") + "</p>" : "");
  }
}
