import reperes from "./reperes.json" with { type: "json" };

/** The two real recordings of the bûcheron: "Ferme ta gueule !" and "Putain de merde !". */
const vedettes = new Set([
  reperes.bucheron.repos.at(-1)![0],
  reperes.bucheron.mal.at(-1)![0],
]);
/** How many times each of them goes in the bag, where any other line goes once. */
const FOIS = 2;
const sacs = new Map<string, { libre: number[][]; dernier?: number }>();
/**
 * Each bag of takes is emptied before it is filled again, and the same line never comes
 * twice in a row.
 */
export function choisir(cle: string, prises: number[][]) {
  const sac = sacs.get(cle) ?? { libre: [] as number[][] };
  sacs.set(cle, sac);
  const autres = () => sac.libre.filter((q) => q[0] !== sac.dernier);
  if (!autres().length)
    sac.libre.push(...prises.flatMap((q) => Array(vedettes.has(q[0]) ? FOIS : 1).fill(q)));
  const choix = autres().length ? autres() : sac.libre,
    prise = choix[Math.floor(Math.random() * choix.length)];
  sac.libre.splice(sac.libre.indexOf(prise), 1);
  sac.dernier = prise[0];
  return prise;
}
/** Share of the attacks shouted with a line that all human rivals have in common. */
export const partCommune = (role: string) => (role === "bucheron" ? 0.4 : 0.6);
