import { test, expect, type Page } from "@playwright/test";

const pret = (p: Page) => expect(p.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });

test("Escorte : un petit corps, une grosse tête, et les autres à leur taille", async ({ page }) => {
  await page.goto("/");
  await pret(page);
  await page.locator("#start").click();
  const r = await page.evaluate(() => {
    const g = (window as any).__game;
    g.vague([]);
    const [roi, mini, autre, marcaire] = [
      g.convoquer(1, 0, 4, true),
      g.convoquer(1, 3, 4, false, true),
      g.convoquer(1, 6, 4),
      g.convoquer(0, 9, 4),
    ];
    const taille = (e: any) => {
        let bas = 99,
          haut = -99;
        for (const m of e.corps.meshes) {
          if (m.name === "Couronne") continue;
          m.computeWorldMatrix(true);
          m.refreshBoundingInfo({ applySkeleton: true });
          const { minimumWorld, maximumWorld } = m.getBoundingInfo().boundingBox;
          bas = Math.min(bas, minimumWorld.y);
          haut = Math.max(haut, maximumWorld.y);
        }
        return haut - bas;
      },
      couronne = (e: any) => e.corps.meshes.some((m: any) => m.name === "Couronne"),
      p = mini.root.position,
      V = (x: number, y: number, z: number) => g.position.set(x, y, z);
    // The big head can be hit where it is seen: well above the body.
    mini.root.rotation.y = 0;
    const tir = (h: number) => g.percuter(V(p.x, p.y + h, p.z - 3), V(p.x, p.y + h, p.z + 3), mini, 0.05);
    return {
      tailles: [roi, mini, autre, marcaire].map(taille),
      couronnes: [roi, mini, autre, marcaire].map(couronne),
      tete: tir(1.25).partie,
      corps: tir(0.75).partie,
      dessus: tir(1.7).t,
    };
  });
  const [roi, mini, autre, marcaire] = r.tailles;
  expect(roi).toBeGreaterThan(2.8);
  expect(mini).toBeGreaterThan(1.2);
  expect(mini).toBeLessThan(1.55);
  for (const t of [autre, marcaire]) {
    expect(t).toBeGreaterThan(1.8);
    expect(t).toBeLessThan(2.15);
  }
  expect(r.couronnes).toEqual([true, true, false, false]);
  expect([r.tete, r.corps]).toEqual(["tete", "corps"]);
  expect(r.dessus).toBeGreaterThan(1);
});

test("Flèche : l’arme manquante la plus proche, ou celle qu’on a choisie", async ({ page }) => {
  await page.goto("/");
  await pret(page);
  await page.locator("#start").click();
  const r = await page.evaluate(() => {
    const g = (window as any).__game;
    g.vague([]);
    g.engine.stopRenderLoop();
    const c = g.position,
      guide = () => document.querySelector("#guide")!.textContent,
      // Everything far away, except one of each in a known order.
      ranger = (ordre: number[]) => {
        for (const s of g.supplies) s.root.position.set(c.x, 0, c.z + 80);
        ordre.forEach((w, i) => {
          const s = g.supplies.find((s: any) => s.w === w);
          s.root.position.set(c.x, 0, c.z + 8 + i * 8);
        });
        g.gather();
        g.gather();
      };
    ranger([3, 1, 4]);
    const proche = guide();
    // Already in the bag: on to the next.
    g.munitions[3] = 5;
    g.gather();
    g.gather();
    const suivante = guide();
    ranger([6, 1, 4]);
    const autre = guide();
    (document.querySelectorAll(".slot")[4] as HTMLElement).click();
    g.gather();
    return { proche, suivante, autre, choix: guide() };
  });
  expect(r.proche).toContain("Munster · 8 m");
  expect(r.suivante).toContain("Tofailles · 16 m");
  expect(r.autre).toContain("Pastille · 8 m");
  expect(r.choix).toContain("Brimbelles · 24 m");
});

test("PC : la barre s’arrête avant la main, les armes à trouver se lisent", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await pret(page);
  await page.locator("#start").click();
  const b = (await page.locator(".slot").nth(7).boundingBox())!;
  // The hand comes in at two thirds of the screen.
  expect(b.x + b.width).toBeLessThan(1280 * 0.675);
  expect(Number(await page.locator(".slot").nth(7).evaluate((e) => getComputedStyle(e).opacity))).toBe(1);
});

test("Mobile : un tir à la tête, un seul texte, loin des boutons", async ({ browser }) => {
  const p = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  await p.goto("/");
  await pret(p);
  await p.locator("#start").tap();
  await p.evaluate(() => {
    const g = (window as any).__game;
    g.vague([]);
    g.damageEnemy(g.convoquer(1, 0, 4), 1e4, "tete");
  });
  await expect(p.locator("#gains div").first()).toContainText("en pleine tête");
  await expect(p.locator("#result")).toHaveText("");
  const boite = async (s: string) => (await p.locator(s).first().boundingBox())!;
  const gain = await boite("#gains div"),
    medaille = await boite("#medaille"),
    feu = await boite(".touchbuttons");
  expect(gain.x + gain.width).toBeLessThan(422);
  expect(gain.x + gain.width).toBeLessThan(feu.x);
  // Above the rivals, who stand around the middle.
  expect(medaille.y + medaille.height).toBeLessThan(110);
});
