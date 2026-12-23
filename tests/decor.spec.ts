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
      const sol = s.meshes.find((m: any) => /^Terrain/.test(m.name)),
        P = sol.getVerticesData("position"),
        n = Math.round(Math.sqrt(P.length / 3)) - 1;
      const hauteur = (x: number, z: number) =>
        P[(Math.round(((z + 250) / 500) * n) * (n + 1) + Math.round(((x + 250) / 500) * n)) * 3 + 1];
      // Nothing may hang in the air, as scanned boulders once did.
      const enLAir = s.meshes.filter((m: any) => {
        if (!m.isVisible || !/^(Rocher|Épicéa|Semis|rocher|falaise|balise|cairn)/.test(m.name)) return false;
        const p = m.getWorldMatrix().getTranslation();
        return Math.hypot(p.x, p.z) < 200 && p.y - hauteur(p.x, p.z) > 2.6;
      }).length;
      const roue = s.transformNodes.find((t: any) => t.name === "roue"),
        angle = roue?.rotation.z;
      s.render();
      s.render();
      return {
        absents: noms.filter((k: string) => !s.meshes.some((m: any) => m.name === k && m.isVisible)),
        opaques: s.meshes.filter((m: any) => / · (crepi|gres|bardage)$/.test(m.name) && m.hasVertexAlpha).length,
        arbres: s.meshes.filter((m: any) => m.name === "Épicéa").length,
        enLAir,
        tourne: !roue || roue.rotation.z > angle,
      };
    }, attendus);
    expect(manquants).toEqual([]);
    expect(r.absents).toEqual([]);
    expect(r.opaques).toBe(0);
    expect(r.enLAir).toBe(0);
    expect(r.arbres).toBeGreaterThan(80);
    expect(r.tourne).toBe(true);
    expect(errors).toEqual([]);
  });
