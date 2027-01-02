export const defis = {
  marmite: ["Sauvez la tartiflette", "Défends la marmite au centre"],
  convoi: ["Transhumance", "Protège les deux cochons au collier bleu"],
  reserve: ["Pénurie de patates", "Six patates, puis utilise les trouvailles"],
  fumee: ["Écran de fumée", "Repère les rivaux à la mini-carte"],
  ruee: ["Ruée des chamois", "Décale-toi dès qu’ils baissent la tête"],
  revanche: ["Revanche des bûcherons", "Vise la tête des bûcherons renforcés"],
} as const;
export type Defi = keyof typeof defis;
/** The rotation advances on ordinary waves only. No weather or random draw. */
export function programme(base:string, vague:number, cadence:number): Defi | undefined {
  if (vague < 2 || vague % cadence === 0) return;
  const local = base === "ferme" ? "marmite" : base === "scierie" ? "revanche" : "ruee";
  const cycle: Defi[] = [local, "reserve", "convoi", "fumee"];
  if (local !== "marmite") cycle.push("marmite");
  return cycle[(vague - 2 - Math.floor(vague / cadence)) % cycle.length];
}
