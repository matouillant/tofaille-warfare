import type { Scene } from "@babylonjs/core";
/**
 * Shade of the clouds, drifting over the valley. The same formula goes into the ground,
 * the grass and the firs, so that the edge of a shadow runs across all of them.
 */
export const passage = (lieu: string, t: string, gpu: boolean) => {
  const f = gpu ? "let" : "float";
  return `
    ${f} nua = sin(${lieu}.x*0.027 + ${t}*0.055 + sin(${lieu}.z*0.021 + ${t}*0.013)*1.4);
    ${f} nub = sin(${lieu}.z*0.033 - ${t}*0.034 + sin(${lieu}.x*0.019)*1.7);
    ${f} nuage = 1.0 - 0.3*smoothstep(0.12, 0.62, nua*nub + 0.10*sin(${lieu}.x*0.17 + ${lieu}.z*0.13));`;
};
let debut = 0;
/** Seconds since the start, the same for every material. */
export function heure(_scene?: Scene) {
  debut ||= performance.now();
  return ((performance.now() - debut) / 1000) % 3000;
}
