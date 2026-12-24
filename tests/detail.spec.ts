import { test, expect } from "@playwright/test";
import { PLANCHER, Regulateur, SOMMET, SOMMET_MOBILE, cranDe, images, verts } from "../src/detail";

/**
 * A simulated machine: `ms` per frame in Ultra, three quarters of it for the firs and
 * the vegetation as measured on the farm, behind a screen of `hz`.
 */
function jouer(
  { ms, hz, vert = 0.75, fixe = 0 }: { ms: number; hz: number; vert?: number; fixe?: number },
  secondes: number,
  depart = SOMMET,
) {
  const r = new Regulateur(depart, () => {}),
    suite: number[] = [];
  let t = 0,
    dernier = 0,
    dessin = 0;
  while (t < secondes) {
    const d = cranDe(r.cran),
      i = images.bureau[d.image],
      g = verts[d.vert],
      // Shadows and near firs dominate, then the plants on the ground.
      touffu = 0.5 * Math.min(1, g.ombre / 55) + 0.25 * g.plantes + 0.1 * g.herbe + 0.15 * g.finesse,
      image = (0.6 + 0.15 * i.relief + 0.1 * Number(i.fin) + (0.15 * i.ombre) / 4096) / i.echelle ** 2,
      // Fighting makes some seconds heavier than others.
      bruit = 1 + 0.06 * Math.sin(t * 0.9) + 0.03 * Math.sin(t * 7),
      brut = Math.max(fixe, ms * (vert * touffu * (0.4 + 0.6 / i.echelle ** 2) + (1 - vert) * image)) * bruit,
      // Frames are shown at the next refresh, but the following one is already under way.
      fini = Math.max(dessin + brut / 1000, t + 1e-4),
      dt = Math.ceil(fini * hz - 1e-6) / hz - t,
      avant = r.changements;
    dessin = Math.max(fini, t);
    if (dt > 0) r.mesurer(dt);
    t += dt;
    if (r.changements !== avant) dernier = t;
    if (t > secondes - 60) suite.push(dt);
  }
  return { r, ...cranDe(r.cran), dernier, fps: suite.length / suite.reduce((a, b) => a + b, 0) };
}
const ULTRA = images.bureau.length - 1;

test("Détail automatique : seule la végétation cède, l’image reste en Ultra", () => {
  // 46 pictures a second are enough: up to there, everything stays, everywhere.
  for (const hz of [60, 144])
    for (const ms of [6, 12, 16, 19]) {
      const m = jouer({ ms, hz }, 300);
      expect(m.r.cran).toBe(SOMMET);
      expect(m.r.changements).toBe(0);
    }
  // Slower and slower machines: greener ones never get less than leaner ones.
  let avant = verts.length;
  for (const ms of [24, 29, 36, 46]) {
    const m = jouer({ ms, hz: 60 }, 300);
    expect(m.image).toBe(ULTRA);
    expect(m.fps).toBeGreaterThan(41);
    expect(m.vert).toBeLessThanOrEqual(avant);
    avant = m.vert;
  }
  expect(avant).toBeLessThan(verts.length - 3);
  // Last resort only: nothing green left to spare, and still not playable.
  const lente = jouer({ ms: 260, hz: 60 }, 200);
  expect(lente.vert).toBe(0);
  expect(lente.image).toBeLessThan(ULTRA);
  expect(lente.fps).toBeGreaterThan(23);
  const perdue = jouer({ ms: 2500, hz: 60 }, 200);
  expect(perdue.r.cran).toBe(0);
  expect(perdue.dernier).toBeLessThan(90);
});

test("Détail automatique : appareil bridé, rien n’est sacrifié pour rien", () => {
  // Held at 30 pictures a second by a battery saver, or by something else than drawing.
  for (const m of [jouer({ ms: 8, hz: 30 }, 300), jouer({ ms: 8, hz: 60, fixe: 34 }, 300)]) {
    expect(m.image).toBe(ULTRA);
    expect(m.vert).toBeGreaterThan(verts.length - 3);
  }
});

test("Détail automatique : pas de va-et-vient", () => {
  // Just between two steps, for ten minutes: attempts must grow rare.
  for (const ms of [22, 25, 27, 31, 37, 44]) {
    const m = jouer({ ms, hz: 60 }, 600);
    expect(m.fps).toBeGreaterThan(39);
    expect(m.r.changements).toBeLessThan(24);
  }
  // One long frame (a tab coming back, a loading) changes nothing.
  const r = new Regulateur(SOMMET, () => {});
  for (let i = 0; i < 300; i++) r.mesurer(i % 90 === 50 ? 0.6 : 1 / 60);
  expect(r.cran).toBe(SOMMET);
});

test("Détail automatique : ce qui recompile attend une accalmie", () => {
  const relief = (c: number) => !images.bureau[cranDe(c).image].relief,
    r = new Regulateur(2, () => {}, (a, b) => relief(a) !== relief(b));
  for (let t = 0; t < 60; t += 1 / 60) r.mesurer(1 / 60, false);
  expect(r.cran).toBe(3);
  for (let t = 0; t < 120; t += 1 / 60) r.mesurer(1 / 60, true);
  expect(r.cran).toBeGreaterThan(PLANCHER);
});

test("Végétation amincie dans le jeu : le reste demeure, les arbres proches aussi", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?libre&carte=ferme");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
  await expect(page.locator("#quality")).toHaveValue("auto");
  await expect(page.locator("#renderer")).toContainText("végétation");
  const r = await page.evaluate(() => {
    const g = (window as any).__game;
    g.engine.stopRenderLoop();
    const foule = g.peuplement;
    // All around, not only in front.
    const vue = (nom: string) => {
      const c = g.scene.activeCamera;
      let n = 0;
      for (let k = 0; k < 4; k++) {
        c.rotation.set(0, (k * Math.PI) / 2, 0);
        c.computeWorldMatrix(true);
        foule.regler(g.verts[g.detail.vert]);
        foule.suivre(c);
        n += foule.compter(nom).montres;
      }
      c.rotation.set(0, 0, 0);
      return n;
    };
    const mesure = (image: number, vert: number) => {
      g.detailler({ image, vert });
      g.scene.render();
      return {
        herbes: vue("Herbier"),
        brins: vue("Prairie"),
        sapins: vue("Épicéa"),
        echelle: g.engine.getHardwareScalingLevel(),
        ombres: g.scene.shadowsEnabled,
      };
    };
    const haut = mesure(6, 8),
      bas = mesure(6, 0),
      secours = mesure(0, 0),
      retour = mesure(6, 8);
    // A fixed setting is left alone, even on a slow machine.
    const q = document.querySelector("#quality") as HTMLSelectElement;
    q.value = "medium";
    q.dispatchEvent(new Event("change"));
    return { bas, haut, secours, retour, fixe: { ...g.detail } };
  });
  expect(r.bas.herbes).toBeGreaterThan(2);
  expect(r.haut.herbes).toBeGreaterThan(3 * r.bas.herbes);
  expect(r.haut.brins).toBeGreaterThan(4 * r.bas.brins);
  expect(r.haut.sapins).toBeGreaterThan(100);
  expect(r.bas.sapins).toBeLessThan(0.8 * r.haut.sapins);
  // Whoever can be bumped into must be seen.
  expect(r.bas.sapins).toBeGreaterThan(20);
  expect([r.haut.echelle, r.bas.echelle, r.secours.echelle]).toEqual([1, 1, 2.2]);
  expect([r.haut.ombres, r.bas.ombres, r.secours.ombres]).toEqual([true, true, false]);
  expect(r.retour).toEqual(r.haut);
  expect(r.fixe).toEqual({ image: 4, vert: 6 });
  expect(errors).toEqual([]);
});

test("Téléphone : on part du milieu, l’image et la végétation bougent ensemble, jamais les ombres", () => {
  for (let c = 0; c < SOMMET_MOBILE; c++) {
    const a = cranDe(c, true),
      b = cranDe(c + 1, true);
    expect(b.image >= a.image && b.vert >= a.vert && b.image + b.vert > a.image + a.vert).toBe(true);
    // Another size of shadows would compile every shader again, in mid-fight.
    expect(images.mobile[a.image].ombre).toBe(images.mobile[b.image].ombre);
  }
  const jouerMobile = (cout: (c: number) => number) => {
    const r = new Regulateur(5, () => {}, undefined, SOMMET_MOBILE, 0);
    let n = 0,
      t = 0;
    for (let s = 0; s < 240; ) {
      const dt = Math.max(1 / 60, cout(r.cran) / 1000);
      r.mesurer(dt);
      s += dt;
      if (s > 180) {
        n++;
        t += dt;
      }
    }
    return { cran: r.cran, fps: n / t };
  };
  expect(jouerMobile((c) => 6 + c)).toMatchObject({ cran: SOMMET_MOBILE });
  // Too heavy at the start: it gives way until 35 is safe.
  const lent = jouerMobile((c) => 14 + 3 * c);
  expect(lent.fps).toBeGreaterThan(40);
  expect(lent.cran).toBeLessThan(5);
});
