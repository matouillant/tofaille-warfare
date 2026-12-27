const sacs = new Map<string, { libre: number[][]; dernier?: number }>();

/** One bag per character and action. Even across refills, avoid immediate repeats. */
export function choisir(cle: string, prises: number[][]) {
  const sac = sacs.get(cle) ?? { libre: [] as number[][] };
  sacs.set(cle, sac);
  if (!sac.libre.length) sac.libre.push(...prises);
  const i = Math.floor(Math.random() * sac.libre.length);
  const index = sac.libre[i][0] === sac.dernier ? (i + 1) % sac.libre.length : i;
  const [prise] = sac.libre.splice(index, 1);
  sac.dernier = prise[0];
  return prise;
}
