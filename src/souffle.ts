/**
 * The world is built in short slices, so that the home page keeps answering.
 * A message is used rather than a timer: timers are slowed down in a hidden tab.
 */
const TRANCHE = 9; // ms
let debut = performance.now();
const canal = new MessageChannel();
const attente: (() => void)[] = [];
canal.port1.onmessage = () => attente.shift()?.();
const ceder = () =>
  new Promise<void>((r) => {
    attente.push(r);
    canal.port2.postMessage(0);
  });
let arrete = false;
/** This world will never be shown: whatever is being built stops at its next pause. */
export function toutArreter() {
  arrete = true;
}
export const abandonne = () => arrete;
/** Call it inside long loops: gives the hand back once the slice is used up. */
export async function souffler(force = false) {
  if (arrete) return new Promise<void>(() => {});
  if (!force && performance.now() - debut < TRANCHE) return;
  await ceder();
  debut = performance.now();
}
/** True when it is time to pause: spares an `await` on every turn of a tight loop. */
export const essouffle = () => arrete || performance.now() - debut >= TRANCHE;

let prevus = 0,
  finis = 0,
  prevenir = (_part: number) => {};
export function suivreProgression(f: (part: number) => void) {
  prevenir = f;
}
/** Counts a download in the progress of the loading. */
export function compter<T>(p: Promise<T>): Promise<T> {
  prevus++;
  return p.finally(() => prevenir(++finis / prevus));
}
