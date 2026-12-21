import { Vector3 as V } from "@babylonjs/core";
export type Bounds = { min: V; max: V };
// Return the entry fraction on a finite segment. Parallel and inside starts included.
export function entry(a: V, b: V, { min, max }: Bounds, r: number) {
  let near = 0,
    far = 1;
  for (const k of ["x", "y", "z"] as const) {
    const d = b[k] - a[k],
      lo = min[k] - r - a[k],
      hi = max[k] + r - a[k];
    if (Math.abs(d) < 1e-8) {
      if (lo > 0 || hi < 0) return Infinity;
      continue;
    }
    const x = lo / d,
      y = hi / d;
    near = Math.max(near, Math.min(x, y));
    far = Math.min(far, Math.max(x, y));
    if (near > far) return Infinity;
  }
  return near;
}
export function body(a: V, b: V, o: V, r: number, top = 2) {
  const part = (width: number, low: number, high: number) =>
    entry(
      a,
      b,
      {
        min: new V(o.x - width, o.y + low, o.z - width),
        max: new V(o.x + width, o.y + high, o.z + width),
      },
      r,
    );
  return Math.min(part(0.255, 0, top * 0.75), part(0.18, top * 0.75, top));
}
export function floorHit(
  a: V,
  b: V,
  r: number,
  height: (x: number, z: number) => number,
) {
  const clearance = (t: number) => {
    const p = V.Lerp(a, b, t);
    return p.y - height(p.x, p.z) - r;
  };
  if (clearance(0) <= 0) return 0;
  const steps = Math.max(1, Math.ceil(V.Distance(a, b) / 0.5));
  for (let i = 1; i <= steps; i++)
    if (clearance(i / steps) <= 0) {
      let lo = (i - 1) / steps,
        hi = i / steps;
      for (let j = 0; j < 9; j++) {
        const m = (lo + hi) / 2;
        if (clearance(m) > 0) lo = m;
        else hi = m;
      }
      return hi;
    }
  return Infinity;
}
