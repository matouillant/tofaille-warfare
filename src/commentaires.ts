/**
 * The voice off: comments on what has just been done, and keeps count of the two things
 * that make one want to go on: knocking rivals out in quick succession, and doing so
 * without being touched.
 */
export type Annonce = { titre: string; texte: string; fort: boolean };
export type Fait = { tete?: boolean; boss?: boolean; pv: number };
/** Seconds between two rivals for them to count together. */
export const ENCHAINEMENT = 4.5;
/** A reward every so many rivals without being touched. */
export const PALIER = 5;

export const repliques = {
  premiere: [
    "Et la fête commence.",
    "Un de moins pour l'apéro.",
    "Le premier est offert par la maison.",
    "Voilà, la glace est brisée. Lui aussi.",
  ],
  quintuple: [
    "Les Hautes-Vosges passent en vigilance patate.",
    "Purée. Littéralement.",
    "L'office du tourisme voudrait te parler.",
    "Cinq ! On entend les cloches jusqu'à Gérardmer.",
  ],
  carnage: [
    "On manque de brancards, là.",
    "C'est une raclette générale.",
    "Quelqu'un a compté ? Moi, j'ai arrêté.",
    "Le sanglier demande sa mutation en Alsace.",
    "Y a plus personne pour débarrasser les tables.",
  ],
  tete: [
    "En plein dans le béret, avec ou sans béret.",
    "Ça, c'est une patate chaude.",
    "Rien de cassé, y avait rien dedans.",
    "Il l'a vue venir. De très près.",
    "Coiffure offerte.",
  ],
  boss: [
    "Le chef est servi.",
    "Gros titre, grosse claque.",
    "Il va falloir réimprimer l'organigramme.",
    "Le trône est libre. Il est un peu écrasé.",
  ],
  rescape: [
    "Tu tiens avec du scotch et du munster.",
    "À ce niveau, c'est plus de la santé, c'est un souvenir.",
    "Le médecin a dit : une tarte, vite.",
  ],
  serie5: ["Pas une égratignure. Tu triches ?", "Ils tirent à côté, ou tu danses ?"],
  serie10: ["Intouchable. Même la pluie t'évite.", "Dix ! On te réserve un coin dans la vitrine de la mairie."],
  serie20: ["Légende locale. La fanfare est en route.", "On va donner ton nom à un sentier.", "Le ballon d'Alsace demande un autographe."],
  percute: [
    "Le vélo a la priorité. C'est lui qui le dit.",
    "Livré en main propre, avec le guidon.",
    "Il n'avait pas de freins. Toi non plus.",
    "Le casque était pour lui, pas pour toi.",
    "Sentier partagé, douleur partagée.",
  ],
  esquive: [
    "Olé !",
    "Lui, il va descendre à l'hôpital par la piste noire.",
    "Encore un qui a confondu frein et sonnette.",
    "Le sapin te remercie, il s'ennuyait.",
    "Belle trajectoire. Mauvaise destination.",
  ],
  defaite: [
    "La tofaille a gagné. Comme d'habitude.",
    "Tu seras servi avec une salade verte.",
    "On dira à la mémé que c'était serré.",
    "Même le munster a fait une minute de silence.",
    "Tu voulais voir la forêt. Tu l'as vue de près.",
    "Chute technique. Très technique.",
    "Le refuge garde ta place au chaud.",
  ],
};
type Theme = keyof typeof repliques;

export class Commentateur {
  /** Rivals in quick succession, and without being touched. */
  enchaine = 0;
  serie = 0;
  private dernier = -99;
  private dit = -99;
  private debut = true;
  private rescape = false;
  private sacs = new Map<Theme, string[]>();
  constructor(private hasard: () => number = Math.random) {}
  recommencer() {
    this.enchaine = this.serie = 0;
    this.dernier = this.dit = -99;
    this.debut = true;
    this.rescape = false;
  }
  /** Each line of a theme is heard once before any comes back. */
  phrase(theme: Theme) {
    let sac = this.sacs.get(theme);
    if (!sac?.length) this.sacs.set(theme, (sac = [...repliques[theme]]));
    return sac.splice(Math.floor(this.hasard() * sac.length), 1)[0];
  }
  touche() {
    this.serie = 0;
  }
  /** What deserves to be said about the rival just knocked out at `t` seconds, if anything. */
  elimination(t: number, { tete, boss, pv }: Fait): Annonce | undefined {
    this.enchaine = t - this.dernier <= ENCHAINEMENT ? this.enchaine + 1 : 1;
    this.dernier = t;
    this.serie++;
    const dire = (titre: string, theme: Theme, fort = false) => {
      this.dit = t;
      return { titre, texte: this.phrase(theme), fort };
    };
    const premier = this.debut;
    this.debut = false;
    if (boss) return dire("BOSS À TERRE", "boss", true);
    // Rare enough to be a pleasure: nothing under five, then every five.
    const n = this.enchaine;
    if (n === 5) return dire("QUINTUPLÉ", "quintuple", true);
    if (n > 5 && n % 5 === 0) return dire("CARNAGE ×" + n, "carnage", true);
    if (this.serie === 5 || (this.serie && this.serie % 10 === 0))
      return dire("SÉRIE DE " + this.serie, ("serie" + Math.min(20, this.serie)) as Theme, true);
    if (premier) return dire("PREMIÈRE PATATE", "premiere");
    if (pv > 40) this.rescape = false;
    if (pv <= 20 && !this.rescape) {
      this.rescape = true;
      return dire("MIRACULÉ", "rescape");
    }
    if (tete && t - this.dit > 30) return dire("EN PLEINE TÊTE", "tete");
  }
}
