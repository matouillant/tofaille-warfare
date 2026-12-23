import { test, expect } from "@playwright/test";
import { choisir, derive, ecart, forte, frein, plier, type Cible } from "../src/visee";

const homme = (x: number, z: number, vx = 0, vz = 0): Cible => ({ x, y: 0, z, vx, vz, haut: 1.99, large: 0.27 });
const oeil = { x: 0, y: 1.68, z: 0 };
const deg = Math.PI / 180;

test("Aide à la visée : légère, jamais un verrouillage", () => {
  // Already on the body, or on the head: nothing is touched.
  expect(ecart(oeil, 0, 0, homme(0, 12), 30)!.angle).toBeLessThan(1e-9);
  expect(ecart(oeil, 0, 0.2 * deg, homme(0.1, 12), 30)!.angle).toBeLessThan(1e-9);
  // Just beside: the shot is brought back onto the body.
  const e = ecart(oeil, 3 * deg, 0, homme(0, 12), 30)!,
    p = plier(e);
  expect(p.cap).toBeLessThan(0);
  expect(ecart(oeil, 3 * deg + p.cap, p.hauteur, homme(0, 12), 30)!.angle).toBeLessThan(1e-6);
  // Clearly beside: it stays a miss, bent by two and a half degrees at most.
  const loin = plier(ecart(oeil, 6 * deg, 0, homme(0, 12), 30)!);
  expect(Math.hypot(loin.cap, loin.hauteur)).toBeLessThan(2.6 * deg);
  // Nobody at ten degrees, behind a wall, or too far away.
  const voir = () => true;
  expect(choisir(oeil, 10 * deg, 0, [homme(0, 12)], 30, voir)).toBeUndefined();
  expect(choisir(oeil, 0, 0, [homme(0, 12)], 30, () => false)).toBeUndefined();
  expect(choisir(oeil, 0, 0, [homme(0, 60)], 30, voir)).toBeUndefined();
  // Somebody who runs is aimed at ahead of him.
  expect(ecart(oeil, 0, 0, homme(0, 15, 4, 0), 30)!.cap).toBeGreaterThan(0.05);
  // The look is only slowed down, and drifts slower than a thumb.
  expect(frein(ecart(oeil, 0, 0, homme(0, 12), 30))).toBeCloseTo(0.58);
  expect(frein(undefined)).toBe(1);
  expect(Math.abs(derive(e, 1 / 60).cap) * 60).toBeLessThan(0.31);
  // The strong one goes further, and still misses what is clearly beside.
  expect(choisir(oeil, 10 * deg, 0, [homme(0, 12)], 30, voir, 1, forte)).toBeDefined();
  const plus = plier(ecart(oeil, 9 * deg, 0, homme(0, 12), 30)!, 1, forte);
  expect(Math.hypot(plus.cap, plus.hauteur)).toBeGreaterThan(4 * deg);
  expect(Math.hypot(plus.cap, plus.hauteur)).toBeLessThan(4.6 * deg);
});

for (const aide of [true, false])
  test("Aide à la visée dans le jeu, " + (aide ? "activée" : "coupée"), async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
    await page.addInitScript((a) => {
      localStorage.setItem("tofaille.pleinEcran", "false");
      localStorage.setItem("tofaille.tirAuto", "false");
      // The former switch wrote "false": it still means none.
      localStorage.setItem("tofaille.aideVisee", a ? "2" : "false");
    }, aide);
    await page.goto("/?libre&carte=ferme");
    await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
    await page.locator("#start").tap();
    const r = await page.evaluate(() => {
      const g = (window as any).__game;
      g.engine.stopRenderLoop();
      const tirer = (beside: number) => {
        g.vague([]);
        const e = g.convoquer(0, 0, -21),
          p = g.position;
        e.attack = 99;
        e.slow = 0;
        // Straight behind the starting point, in the open.
        const cap = Math.atan2(e.root.position.x - p.x, e.root.position.z - p.z);
        g.viser(cap + beside, 0.02);
        const avant = e.hp;
        for (let i = 0; i < 4; i++) g.pas(1 / 60);
        g.fire();
        for (let i = 0; i < 50 && e.hp === avant; i++) {
          // Held in place: only the aim is at stake.
          e.root.position.set(0, g.walk(0, -21), -21);
          g.pas(1 / 60);
        }
        return e.hp < avant;
      };
      return { droit: tirer(0), cote: tirer(0.05), loin: tirer(0.2) };
    });
    expect(r).toEqual({ droit: true, cote: aide, loin: false });
    await page.close();
  });

test("Souris : aucune aide", async ({ page }) => {
  await page.goto("/?libre&carte=ferme");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
  await expect(page.locator("#aide-visee")).toBeHidden();
  const proie = await page.evaluate(() => {
    const g = (window as any).__game;
    g.engine.stopRenderLoop();
    (document.querySelector("#start") as HTMLElement).click();
    g.vague([]);
    g.convoquer(0, 0, -21);
    g.viser(Math.PI, 0);
    for (let i = 0; i < 5; i++) g.pas(1 / 60);
    return g.proie === undefined;
  });
  expect(proie).toBe(true);
});
