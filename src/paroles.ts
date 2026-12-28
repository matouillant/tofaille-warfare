import repliques from "./repliques.json" with { type: "json" };
import type reperes from "./reperes.json";

export type Role = keyof typeof repliques;
export type Situation = keyof (typeof reperes)[Role];
export type Replique = (typeof repliques)[Role][number];
export type Frequence = "jamais" | "parfois" | "souvent";

/** One shared interval, even when a whole wave is within earshot.
 * A cancelled load or a preview must never consume the next line. */
export class Paroles {
  frequence: Frequence = "parfois";
  private prochaine = 0;
  private dernieres = new Map<string, number>();
  private derniere?: Replique;

  proposer(role: Role, scene: Situation, t: number, distance: number, hasard = Math.random) {
    if (this.frequence === "jamais" || t < this.prochaine || distance > 22) return;
    const prises = repliques[role].filter(r =>
      r.scene === scene && r !== this.derniere && (this.dernieres.get(r.texte) ?? 0) <= t
    );
    if (!prises.length) return;
    // Let the first nearby adversary speak. Afterwards, keep cries in the mix.
    if (this.derniere && hasard() > (this.frequence === "souvent" ? 0.75 : 0.35)) return;
    return prises[Math.floor(hasard() * prises.length)];
  }

  jouee(phrase: Replique, fin: number) {
    this.derniere = phrase;
    this.prochaine = fin + (this.frequence === "souvent" ? 3 : 8);
    this.dernieres.set(phrase.texte, fin + 30);
  }

  recommencer() {
    this.prochaine = 0;
    this.derniere = undefined;
    this.dernieres.clear();
  }
}

export const paroles = new Paroles();
