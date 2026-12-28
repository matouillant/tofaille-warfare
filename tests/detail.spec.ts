import { test, expect } from "@playwright/test";
import {
  PROMESSE,
  Regulateur,
  SOMMET,
  SOMMET_MOBILE,
  ULTRA,
  cranDe,
  echelle,
  etalonner,
  images,
  verts,
  vegetationDe,
} from "../src/detail";
import { modeste } from "../src/appareil";

/** Share of the time of the full picture that a rung takes, as measured on the farm. */
function cout(cran: number, mobile = false) {
  const d = cranDe(cran, mobile),
    i = images[mobile ? "mobile" : "bureau"][d.image],
    g = vegetationDe(d, mobile),
    // Shadows and near firs dominate, then the plants on the ground.
    touffu = 0.5 * Math.min(1, g.ombre / 55) + 0.25 * g.plantes + 0.1 * g.herbe + 0.15 * g.finesse,
    nets = mobile ? (0.6 / i.echelle) ** 2 : 1 / i.echelle ** 2,
    image = (0.6 + 0.15 * i.relief + 0.1 * Number(i.fin) + (0.15 * i.ombre) / 4096) * nets;
  return 0.6 * touffu * (0.4 + 0.6 * nets) + 0.4 * image;
}
/**
 * A machine that needs `ms` for the full picture, behind a screen of `hz`: chosen during
 * the loading, then played for a while. One fight out of two costs a third more.
 */
async function jouer({ ms, hz = 60, fixe = 0, mobile = false }: { ms: number; hz?: number; fixe?: number; mobile?: boolean }, secondes = 300, depart?: number) {
  const sommet = mobile ? SOMMET_MOBILE : SOMMET,
    choisi = depart ?? (await etalonner(mobile ? 5 : ULTRA, sommet, async (c) => Math.max(fixe, ms * cout(c, mobile)))),
    r = new Regulateur(choisi, () => {}, undefined, sommet);
  let t = 0,
    dernier = 0,
    dessin = 0,
    seconde = 0,
    vues = 0,
    pire = 1e9,
    n = 0;
  while (t < secondes) {
    const combat = Math.floor(t / 20) % 2 === 1,
      brut = Math.max(fixe, ms * cout(r.cran, mobile) * (combat ? 1.35 : 1)) * (1 + 0.05 * Math.sin(t * 0.9)),
      // Frames are shown at the next refresh, but the following one is already under way.
      fini = Math.max(dessin + brut / 1000, t + 1e-4),
      dt = Math.ceil(fini * hz - 1e-6) / hz - t,
      avant = r.changements;
    dessin = Math.max(fini, t);
    if (dt > 0) {
      r.mesurer(dt, !combat);
      n++;
      vues++;
    }
    t += dt;
    if (r.changements !== avant) dernier = t;
    if (t - seconde >= 2) {
      pire = Math.min(pire, vues / (t - seconde));
      seconde = t;
      vues = 0;
    }
  }
  return { r, choisi, cran: r.cran, ...cranDe(r.cran, mobile), dernier, fps: n / t, pire };
}

test("Chaque machine a sa plus belle image, et jamais moins de 40", async () => {
  // From the best cards to modest ones: the milliseconds of the full picture.
  let avant = SOMMET;
  for (const ms of [4, 7, 11, 16, 24, 34, 50, 75]) {
    const m = await jouer({ ms }, 600);
    expect(m.pire, ms + " ms").toBeGreaterThanOrEqual(PROMESSE);
    // The faster, the more beautiful.
    expect(m.cran, ms + " ms").toBeLessThanOrEqual(avant);
    avant = m.cran;
    // No to and fro.
    expect(m.r.changements, ms + " ms").toBeLessThan(9);
    if (ms <= 11) expect(m.image, ms + " ms").toBeGreaterThanOrEqual(6);
    if (ms <= 7) expect(m.cran).toBe(SOMMET);
  }
  expect(avant).toBeGreaterThan(0);
  // Beyond any help: straight to the bottom, and it is known.
  const perdue = await jouer({ ms: 2500 }, 120);
  expect(perdue.cran).toBe(0);
  expect(perdue.r.epuise).toBe(true);
});

test("Téléphones : 40 au moins, l’image et la végétation ensemble", async () => {
  for (let c = 0; c < SOMMET_MOBILE; c++) {
    const a = cranDe(c, true),
      b = cranDe(c + 1, true);
    expect(b.image >= a.image && b.vert >= a.vert && b.image + b.vert > a.image + a.vert).toBe(true);
  }
  let avant = SOMMET_MOBILE;
  for (const ms of [8, 14, 22, 32, 45, 70]) {
    const m = await jouer({ ms, mobile: true }, 600);
    expect(m.pire, ms + " ms").toBeGreaterThanOrEqual(PROMESSE);
    expect(m.cran, ms + " ms").toBeLessThanOrEqual(avant);
    avant = m.cran;
  }
  expect(avant).toBeGreaterThan(0);
});

test("Mauvais départ : corrigé en quelques secondes", async () => {
  // The level remembered comes from better days: the machine heats up.
  for (const ms of [40, 60, 90]) {
    const m = await jouer({ ms }, 15, SOMMET);
    const suite = await jouer({ ms }, 300, m.cran);
    expect(suite.pire, ms + " ms").toBeGreaterThanOrEqual(PROMESSE);
  }
  // Remembered from worse days: it climbs back.
  expect((await jouer({ ms: 9 }, 600, 2)).cran).toBeGreaterThanOrEqual(ULTRA);
});

test("Appareil bridé : rien n’est sacrifié pour rien", async () => {
  // Held at 30 pictures a second by a battery saver, or by something else than drawing.
  for (const m of [await jouer({ ms: 8, hz: 30 }), await jouer({ ms: 8, fixe: 34 }, 300, ULTRA)]) {
    expect(m.image).toBeGreaterThanOrEqual(6);
    expect(m.vert).toBeGreaterThan(verts.length - 3);
  }
  // One long frame (a tab coming back, a loading) changes nothing.
  const r = new Regulateur(ULTRA, () => {});
  for (let i = 0; i < 300; i++) r.mesurer(i % 90 === 50 ? 0.6 : 1 / 60);
  expect(r.cran).toBe(ULTRA);
});

test("Ce qui recompile attend une accalmie", () => {
  const relief = (c: number) => !images.bureau[cranDe(c).image].relief,
    r = new Regulateur(3, () => {}, (a, b) => relief(a) !== relief(b));
  for (let t = 0; t < 120; t += 1 / 60) r.mesurer(1 / 60, false);
  expect(relief(r.cran) && !relief(r.cran + 1)).toBe(true);
  for (let t = 0; t < 120; t += 1 / 60) r.mesurer(1 / 60, true);
  expect(relief(r.cran)).toBe(false);
});

test("Grands écrans : le nombre de pixels est plafonné", () => {
  const pixels = (image: number, l: number, h: number, dpr = 1, mobile = false) =>
    (l * h) / echelle(images[mobile ? "mobile" : "bureau"][image], l * h, dpr, mobile) ** 2;
  expect(pixels(6, 1920, 1080)).toBeCloseTo(1920 * 1080, -2);
  expect(pixels(7, 1920, 1080)).toBeGreaterThan(1.5 * 1920 * 1080);
  expect(pixels(6, 3840, 2160)).toBeLessThan(4.3e6);
  expect(pixels(7, 3840, 2160)).toBeCloseTo(3840 * 2160, -5);
  // A Galaxy A55, then a tablet.
  expect(pixels(7, 915, 412, 2.6, true)).toBeGreaterThan(1e6);
  expect(pixels(7, 1280, 800, 2, true)).toBeLessThan(1.8e6);
});

test("Cartes graphiques reconnues", () => {
  const angle = (n: string) => "ANGLE (" + n + " Direct3D11 vs_5_0 ps_5_0, D3D11)";
  for (const n of [
    "NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504)",
    "NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU",
    "NVIDIA, NVIDIA GeForce GTX 1060 6GB",
    "AMD, AMD Radeon RX 6600 XT",
    "Intel, Intel(R) Arc(TM) A750 Graphics",
    "Apple, ANGLE Metal Renderer: Apple M2",
  ])
    expect(modeste(angle(n)), n).toBe(false);
  for (const n of [
    "Intel, Intel(R) UHD Graphics 620",
    "Intel, Intel(R) Iris(R) Xe Graphics",
    "AMD, AMD Radeon(TM) Graphics",
    "NVIDIA, NVIDIA GeForce MX150",
  ])
    expect(modeste(angle(n)), n).toBe(true);
});

test("Aucun réglage à choisir : le jeu mesure la machine puis se règle seul", async ({ page }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // The measure is skipped without a graphics card, unless the full picture is asked for.
  await page.goto("/?libre&rendu=complet&carte=cour");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 200000 });
  await expect(page.locator("#quality")).toHaveCount(0);
  await expect(page.locator("#aide")).not.toContainText(/qualité/i);
  const r = await page.evaluate(() => ({
    cran: (window as any).__game.regulateur.cran,
    detail: (window as any).__game.detail,
    retenu: Object.entries(localStorage).filter(([k]) => k.includes("detail40")),
  }));
  // Drawn by the processor: the first measure is enough to go down.
  expect(r.cran).toBeLessThan(ULTRA);
  expect(r.retenu).toEqual([["tofaille.detail40.cour", String(r.cran)]]);
  // Already on screen, not only written down.
  expect(r.detail).toEqual(cranDe(r.cran));
  expect(errors).toEqual([]);
});

test("Végétation amincie dans le jeu : le reste demeure, les arbres proches aussi", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?libre&carte=ferme");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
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
    return { haut: mesure(6, 8), bas: mesure(6, 0), secours: mesure(0, 0), retour: mesure(6, 8) };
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
  expect(errors).toEqual([]);
});

test("Mobile à 55–60 FPS : plus de détails en combat, retour rapide sous charge", () => {
  const essais: number[] = [];
  const r = new Regulateur(10, c => essais.push(c), undefined, SOMMET_MOBILE);
  const tenir = (secondes: number, fps: number, calme = false) => {
    for (let i = 0; i < secondes * fps; i++) r.mesurer(1 / fps, calme);
  };
  tenir(20, 60, true);
  expect(essais).toEqual([]);
  tenir(3, 60);
  expect(essais).toEqual([]);
  tenir(2, 55);
  expect(essais).toEqual([11]);
  tenir(11, 55);
  expect(essais).toEqual([11, 12, 13]);
  tenir(5, 48);
  expect(r.cran).toBe(13);
  tenir(1, 39);
  expect(r.cran).toBeLessThan(13);
  const repli = r.cran;
  tenir(15, 60);
  expect(r.cran).toBe(repli);
  tenir(8, 55);
  expect(r.cran).toBe(13);
  tenir(2, 35);
  expect(r.cran).toBeLessThan(13);
  tenir(30, 60);
  expect(r.cran).toBeLessThan(13);
});

test("Mobile : paliers au-delà de l’ancien plafond, y compris sur tablette", () => {
  for (const [css, dpr] of [[915 * 412, 2.6], [1280 * 800, 2], [844 * 390, 1]]) {
    let precedent = 0;
    for (let c = 10; c <= SOMMET_MOBILE; c++) {
      const d = cranDe(c, true);
      const pixels = css / echelle(images.mobile[d.image], css, dpr, true) ** 2;
      expect(pixels).toBeGreaterThanOrEqual(precedent);
      expect(pixels).toBeLessThanOrEqual(2150001);
      if (c === SOMMET_MOBILE && dpr === 2.6) expect(pixels).toBeGreaterThan(1.85e6);
      if (c > 10) expect(vegetationDe(d, true).finesse).toBeGreaterThan(vegetationDe(cranDe(c-1, true), true).finesse);
      precedent = pixels;
    }
  }
  expect(vegetationDe(cranDe(SOMMET), false)).toBe(verts[8]);
});

test("Mobile : le moteur applique les paliers, la résolution et le repli", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.6,
  });
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("tofaille.detail40.cour.leger", "10"));
  await page.goto("/?libre&carte=cour");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
  await expect(page.locator("#renderer")).toContainText("palier 10/13");
  const rendu = await page.evaluate(() => {
    const g = (window as any).__game;
    g.engine.stopRenderLoop();
    const vue = () => [g.regulateur.cran, g.engine.getRenderWidth(), g.engine.getRenderHeight()];
    const avant = vue();
    for (let i = 0; i < 20 * 56; i++) g.regulateur.mesurer(1 / 56);
    const haut = vue();
    g.scene.render();
    for (let i = 0; i < 35 * 2; i++) g.regulateur.mesurer(1 / 35);
    const bas = vue();
    return { avant, haut, bas, retenu: localStorage.getItem("tofaille.detail40.cour.leger") };
  });
  expect(rendu.haut[0]).toBe(SOMMET_MOBILE);
  expect(rendu.haut[1] * rendu.haut[2]).toBeGreaterThan(1.7 * rendu.avant[1] * rendu.avant[2]);
  expect(rendu.bas[1]).toBeLessThan(rendu.haut[1]);
  expect(rendu.retenu).toBe(String(rendu.bas[0]));
  expect(errors).toEqual([]);
  await page.close();
});
