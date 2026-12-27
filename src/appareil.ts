/**
 * What the game knows of the machine before loading anything. The rest is measured: a name
 * says little, but a computer without a real graphics card must not load the full landscape.
 */
const cle = "tofaille.allege";
const SEMAINE = 7 * 864e5;
/** Graphics built into the processor, or older than ten years. */
export const modeste = (carte: string) =>
  /Intel(?!.*\bArc\b)|Radeon(\(TM\))? (Graphics|Vega \d\b|R\d Graphics)|Radeon (HD|R[2-5])\b|GeForce (GT|MX\d*|\d{3}M|9\d\dM)\b|Microsoft Basic/i.test(carte) &&
  !/\bRTX\b|\bGTX\b|Radeon(\(TM\))? (RX|Pro)/i.test(carte);
/** This machine could not hold the full landscape, even stripped of everything. */
export function demanderAllege() {
  try {
    localStorage.setItem(cle, String(Date.now()));
  } catch {}
}
/** Kept for a week only: the computer may just have been busy. */
export function allegeDemande() {
  try {
    return Date.now() - Number(localStorage.getItem(cle) ?? 0) < SEMAINE;
  } catch {
    return false;
  }
}
