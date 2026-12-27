import { test, expect } from "@playwright/test";
test("Visage du marcaire, réaction à l’impact et libération des mèches", async ({ page }) => {
  test.setTimeout(180000);
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  await page.addInitScript(() => localStorage.setItem("tofaille.detail40.cour", "0"));
  await page.goto("/?libre&rendu=complet&carte=cour");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 145000 });
  const v = await page.evaluate(() => {
    const g = (window as any).__game;
    g.engine.stopRenderLoop();
    g.vague([]);
    const e = g.convoquer(0, 0, -4),
      m = e.parts.find((m: any) => m.material.name.endsWith(" head"));
    const graviers = g.peuplement.compter("Gravier du chemin").n;
    const racines = g.peuplement.compter("Racines").n;
    const brume = !!g.scene.getMeshByName("Combes");
    const poils = g.scene.getMeshByName("Moustache du marcaire");
    e.corps.toucher(42);
    e.corps.animer(0.016);
    const levres = m.morphTargetManager.getTarget(0).influence;
    const rig = poils.skeleton === m.skeleton;
    g.vague([]);
    return { rig, levres, graviers, racines, brume, libre: poils.isDisposed() };
  });
  expect(v.graviers).toBeGreaterThan(100);
  expect(v.racines).toBeGreaterThan(0);
  expect(v.brume).toBe(true);
  expect(v.rig && v.libre).toBe(true);
  expect(v.levres).toBeGreaterThan(0);
  expect(erreurs).toEqual([]);
});
