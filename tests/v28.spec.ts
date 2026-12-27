import { test, expect, type Page } from "@playwright/test";

const pret = (p: Page) => expect(p.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });

test("FPS : masqués par défaut, affichés à la demande, choix retenu", async ({ page }) => {
  test.setTimeout(300000); // Three cold loads on the software renderer.
  await page.goto("/?libre");
  await pret(page);
  await page.getByText("Réglages et aide").click();
  await expect(page.locator("#voir-fps")).not.toBeChecked();
  await page.locator("#start").click();
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#fps")).toBeHidden();
  await page.reload();
  await pret(page);
  await page.getByText("Réglages et aide").click();
  await page.getByLabel("Afficher les FPS").check();
  await page.reload();
  await pret(page);
  await expect(page.locator("#voir-fps")).toBeChecked();
  await page.locator("#start").click();
  await expect(page.locator("#fps")).toHaveText(/^\d+ FPS$/, { timeout: 20000 });
  // The figure is the real one.
  const [lu, vrai] = await page.evaluate(async () => {
    const g = (window as any).__game,
      n = g.scene.getFrameId(),
      t = performance.now(),
      l: number[] = [];
    while (performance.now() - t < 4000) {
      await new Promise((r) => setTimeout(r, 250));
      l.push(parseInt(document.querySelector("#fps")!.textContent!));
    }
    return [l.reduce((a, b) => a + b) / l.length, ((g.scene.getFrameId() - n) * 1000) / (performance.now() - t)];
  });
  expect(Math.abs(lu - vrai)).toBeLessThan(Math.max(2, vrai * 0.35));
});

for (const [nom, width, height] of [
  ["paysage", 844, 390],
  ["portrait", 390, 844],
] as const)
  test("FPS : rien dessous sur mobile, " + nom, async ({ browser }) => {
    const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
    await p.addInitScript(() => localStorage.setItem("tofaille.fps", "true"));
    await p.goto("/?libre");
    await pret(p);
    await p.locator("#start").tap();
    await expect(p.locator("#fps")).toHaveText(/FPS/, { timeout: 20000 });
    await p.evaluate(() => {
      const g = (window as any).__game;
      g.vague([]);
      g.convoquer(1, 0, 4, true);
    });
    await expect(p.locator("#boss")).toBeVisible();
    const f = (await p.locator("#fps").boundingBox())!;
    for (const s of ["#carte", ".mission", "#pause", "#boss"]) {
      const b = (await p.locator(s).boundingBox())!;
      const libre = f.x + f.width <= b.x || b.x + b.width <= f.x || f.y + f.height <= b.y || b.y + b.height <= f.y;
      expect(libre, s).toBe(true);
    }
  });
