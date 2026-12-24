import { test, expect } from "@playwright/test";
const lieux: Record<string, string[]> = {
  ferme: ["ferme · tuiles", "ferme · enseigne", "ferme · vitre", "remise · bardage"],
  scierie: ["scierie · planches", "roue · poutre", "pont · planches", "Torrent", "pile1 · ecorce"],
  cretes: ["balise · peint_rouge", "panneau · panneau", "croix · poutre", "cairn1 · roche", "remise · bardage"],
  cour: ["ferme · tuiles", "Barrière", "pile1 · ecorce", "remise · bardage"],
  bief: ["scierie · planches", "Barrière", "pont · planches", "Torrent"],
  col: ["croix · poutre", "rocher1 · roche", "remise · bardage"],
};
for (const [id, attendus] of Object.entries(lieux))
  test("Décors en place : " + id, async ({ page }) => {
    const manquants: string[] = [],
      errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400 && /assets|meshopt/.test(r.url())) manquants.push(r.url());
    });
    await page.goto("/?libre&carte=" + id);
    await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
    const r = await page.evaluate((noms) => {
      const g = (window as any).__game,
        s = g.scene;
      g.engine.stopRenderLoop();
      s.render();
      // The ground as it is drawn: the nearest of its points.
      const dalles = s.meshes
        .filter((m: any) => /^Terrain/.test(m.name))
        .map((m: any) => ({ P: m.getVerticesData("position"), b: m.getBoundingInfo().boundingBox }));
      const hauteur = (x: number, z: number) => {
        let h = NaN,
          d = Infinity;
        for (const { P, b } of dalles) {
          if (x < b.minimumWorld.x || x > b.maximumWorld.x || z < b.minimumWorld.z || z > b.maximumWorld.z) continue;
          for (let i = 0; i < P.length; i += 3) {
            const q = (P[i] - x) ** 2 + (P[i + 2] - z) ** 2;
            if (q < d) {
              d = q;
              h = P[i + 1];
            }
          }
        }
        return h;
      };
      // Nothing may hang in the air, as scanned boulders once did.
      const lieux = ["Rocher", "Épicéa", "Semis", "rocher1 · roche", "falaise1 · roche"].flatMap((n) => g.peuplement.lieux(n)),
        enLAir = lieux.filter(([x, y, z]: number[]) => Math.hypot(x, z) < 150 && y - hauteur(x, z) > 2.6).length;
      // Each model stands on its own origin, or its copies would lie beside their places.
      const decentres = s.meshes
        .filter((m: any) => /^(Rocher|Épicéa|Semis)$/.test(m.name) && m.getTotalVertices())
        .filter((m: any) => {
          const P = m.getVerticesData("position");
          let [x, z, n] = [0, 0, 0];
          for (let i = 0; i < P.length; i += 3) {
            x += P[i];
            z += P[i + 2];
            n++;
          }
          return Math.hypot(x / n, z / n) > 0.8;
        }).length;
      const roue = s.transformNodes.find((t: any) => t.name === "roue"),
        angle = roue?.rotation.z;
      s.render();
      s.render();
      return {
        absents: noms.filter((k: string) => !s.meshes.some((m: any) => m.name === k && m.isVisible)),
        opaques: s.meshes.filter((m: any) => / · (crepi|gres|bardage)$/.test(m.name) && m.hasVertexAlpha).length,
        arbres: g.peuplement.compter("Épicéa").n,
        enLAir,
        decentres,
        tourne: !roue || roue.rotation.z > angle,
      };
    }, attendus);
    expect(manquants).toEqual([]);
    expect(r.absents).toEqual([]);
    expect(r.opaques).toBe(0);
    expect([r.enLAir, r.decentres]).toEqual([0, 0]);
    expect(r.arbres).toBeGreaterThan(80);
    expect(r.tourne).toBe(true);
    expect(errors).toEqual([]);
  });
