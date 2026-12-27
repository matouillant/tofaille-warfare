import { expect, test } from "@playwright/test";
import { bilanImages, Chrono } from "../src/mesures";

test("Le bilan écarte la chauffe et le temps de l’onglet masqué", () => {
  const c = new Chrono(100, 1000);
  [0, 100, 125, 150].forEach((t) => c.noter(t, false));
  c.noter(170, true);
  for (let i = 0; i <= 38; i++) c.noter(5000 + i * 25, false);
  expect(c.fini).toBe(true);
  expect(bilanImages(c.intervalles, 40)).toEqual({ images: 40, fps: 40, bas: 40, p95: 25, retard: 0 });
  expect(bilanImages([...Array(99).fill(10), 100], 60).bas).toBe(10);
});
test("La marche conserve sa vitesse à 60, 90 et 120 Hz", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  await page.goto("/?libre&carte=cour");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
  await page.locator("#start").click();
  const mesures = await page.evaluate(() => {
    const g = (window as any).__game,
      e = g.engine;
    g.vague([]);
    g.viser(0, 0);
    let r = 0,
      now = performance.now() + 500;
    g.scene.render = () => r++;
    performance.now = () => now;
    const out = [60, 90, 120].map((hz) => {
      now += 200;
      e._processFrame(now);
      const z = g.position.z;
      r = 0;
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "w" }));
      for (let i = 0; i < hz / 2; i++) {
        now += 1000 / hz;
        e._processFrame(now);
      }
      document.dispatchEvent(new KeyboardEvent("keyup", { key: "w" }));
      return { hz, images: r, distance: g.position.z - z };
    });
    e.stopRenderLoop();
    return out;
  });
  for (const m of mesures) {
    expect(Math.abs(m.distance - 2.35), String(m.hz)).toBeLessThan(0.11);
    expect(m.images).toBeLessThanOrEqual(32);
  }
  await page.close();
});
test("Banc d’essai autonome, résultats et export", async ({ page }) => {
  test.setTimeout(180000);
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  await page.goto("/?libre&banc&carte=cour&profil=low");
  await expect(page.locator("#resultat")).toBeVisible({ timeout: 155000 });
  await expect(page.locator("tbody tr").last()).toContainText("La cour");
  expect(await page.evaluate(() => (window as any).__game.enemies)).toBe(15);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator("#exporter")).toBeInViewport({ ratio: 1 });
  const fichier = page.waitForEvent("download");
  await page.locator("#exporter").click();
  expect((await fichier).suggestedFilename()).toContain("benchmark");
  expect(erreurs).toEqual([]);
});
