import { test, expect, type Page } from "@playwright/test";

const pret = (p: Page) => expect(p.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 110000 });
/** Counts what is asked of the graphics card, with a dozen rivals in sight. */
const compter = (p: Page, detail: { image: number; vert: number }) =>
  p.evaluate(async (detail) => {
    const g = (window as any).__game,
      gl = (window as any).__gl;
    g.engine.stopRenderLoop();
    g.detailler(detail);
    g.vague(Array.from({ length: 12 }, (_, i) => g.population[i % g.population.length]));
    g.enemyList.forEach((e: any, i: number) => {
      const a = (i - 5.5) * 0.09,
        d = 9 + (i % 4) * 4,
        q = e.root.position;
      q.set(Math.sin(a) * d, 0, -7 + Math.cos(a) * d);
      q.y = g.walk(q.x, q.z);
    });
    // Let cloned materials and skins enter the active mesh list before counting.
    g.pas(1 / 60);
    g.scene.render();
    const prets = () => g.enemyList.every((e: any) => e.parts.every((m: any) => m.isReady(true)));
    for (let i=0; i<80 && !prets(); ++i) {
      await new Promise(resolve => setTimeout(resolve, 100));
      g.scene.render();
    }
    if (!prets()) throw new Error("Un modèle de la vague n’est pas chargé");
    g.scene.render();
    gl.compte = true;
    let pire = 0,
      dessins = 0;
    for (let k = 0; k < 8; k++) {
      g.hp = 1e6;
      g.viser((k * Math.PI) / 4, 0);
      g.pas(1 / 60);
      g.scene.render();
      gl.triangles = gl.dessins = 0;
      // Two frames: a phone draws its shadows every other one.
      for (let j = 0; j < 2; j++) {
        g.pas(1 / 60);
        g.scene.render();
      }
      pire = Math.max(pire, gl.triangles / 2);
      dessins = Math.max(dessins, gl.dessins / 2);
    }
    gl.compte = false;
    return { pire, dessins, objets: g.scene.meshes.length };
  }, detail);

test("Téléphone : le budget de chaque image est tenu, sur les trois cartes", async ({ browser }) => {
  test.setTimeout(400000);
  for (const carte of ["ferme", "scierie", "cretes"]) {
    const p = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
    await p.addInitScript(() => {
      const gl = ((window as any).__gl = { compte: false, triangles: 0, dessins: 0 }),
        P = WebGL2RenderingContext.prototype as any;
      for (const f of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
        const o = P[f];
        P[f] = function (...a: any[]) {
          if (!gl.compte) return o.apply(this, a);
          gl.dessins++;
          gl.triangles += ((f.startsWith("drawElements") ? a[1] : a[2]) / 3) * (f.endsWith("Instanced") ? a.at(-1) : 1);
        };
      }
    });
    await p.goto("/?libre&rendu=complet&carte=" + carte);
    await pret(p);
    await p.locator("#start").click();
    const haut = await compter(p, { image: 7, vert: 8 }),
      bas = await compter(p, { image: 2, vert: 1 });
    // 2.4 million before, and 1.2 at the lowest setting: a Galaxy A55 fell to 15 pictures a second.
    console.log("Budget GPU", carte, {haut,bas});
    expect(haut.pire, carte).toBeLessThan(750000);
    expect(bas.pire, carte).toBeLessThan(480000);
    expect(haut.dessins, carte).toBeLessThan(260);
    expect(haut.objets, carte).toBeLessThan(800);
    await p.close();
  }
});

test("Personnages : un seul squelette, une seule ombre, version légère sur téléphone", async ({ page }) => {
  const charges: string[] = [];
  page.on("request", (r) => {
    if (/vivants/.test(r.url())) charges.push(r.url());
  });
  await page.goto("/?libre&carte=cretes");
  await pret(page);
  expect(charges.filter((u) => /leger/.test(u)).length).toBeGreaterThan(5);
  const r = await page.evaluate(() => {
    const g = (window as any).__game;
    g.vague([]);
    return g.population.map((k: number) => {
      const e = g.convoquer(k, 0, -2),
        m = e.corps.meshes;
      return {
        os: new Set(m.map((q: any) => q.skeleton).filter(Boolean)).size,
        ombres: e.corps.ombres.length,
        visibles: e.corps.ombres.filter((q: any) => q.layerMask).length,
        triangles: m.reduce((a: number, q: any) => a + q.getTotalIndices() / 3, 0),
      };
    });
  });
  for (const e of r) {
    expect([e.os, e.ombres, e.visibles]).toEqual([1, 1, 0]);
    expect(e.triangles).toBeLessThan(5000);
  }
});

test("Plus aucun shader compilé au premier ennemi ni au premier tir", async ({ page }) => {
  await page.goto("/?libre&carte=ferme");
  await pret(page);
  await page.locator("#start").click();
  await page.waitForTimeout(1500);
  const n = await page.evaluate(async () => {
    const g = (window as any).__game,
      compte = () => Object.keys(g.engine._compiledEffects).length,
      attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
    g.vague([]);
    const avant = compte();
    for (const k of g.population) {
      const e = g.convoquer(k, 0, -1);
      e.hp = e.pvMax = 1e6;
      g.hp = 1e6;
      await attendre(900);
      g.vague([]);
    }
    return compte() - avant;
  });
  // There were more than twenty of them.
  expect(n).toBeLessThan(5);
});
