import { test, expect, type Page } from "@playwright/test";

const pret = (p: Page) => expect(p.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
const jouer = async (p: Page, url = "/?libre&carte=ferme") => {
  await p.goto(url);
  await pret(p);
  await p.locator("#start").click();
  await p.evaluate(() => {
    const g = (window as any).__game,
      V = g.position.constructor;
    g.vague([]);
    (window as any).tirer = (w: number, de: number[], vers: number[]) => {
      const f = new V(...de);
      g.createProjectile(w, f, new V(...vers).subtract(f).normalize());
      const s = g.shots.at(-1);
      for (let i = 0; i < 300 && g.shots.includes(s); i++) g.advance(s, 1 / 120);
    };
    /** Farthest corner of the last stain from its own middle, and how flat it is. */
    (window as any).derniere = () => {
      const m = g.scene.meshes.filter((q: any) => q.name === "Tache").at(-1);
      if (!m) return null;
      m.computeWorldMatrix(true);
      const b = m.getBoundingInfo().boundingBox;
      return { c: b.centerWorld.asArray(), t: b.extendSizeWorld.scale(2).asArray() };
    };
  });
};

test("Taches : sur la façade, un tronc et le sol, là où ça touche", async ({ page }) => {
  test.setTimeout(200000);
  await jouer(page);
  // Trees are only there for those who come near.
  await page.evaluate(() => {
    const g = (window as any).__game,
      s = g.solides.find((s: any) => Math.hypot(s.min.x, s.min.z) < 60 && s.max.y - s.min.y > 5 && s.max.x - s.min.x < 1.4);
    g.scene.activeCamera.position.set(s.max.x + 2, s.min.y + 1.9, s.max.z + 2);
  });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const g = (window as any).__game,
      { tirer, derniere } = window as any,
      y = (x: number, z: number) => g.walk(x, z);
    const mesurer = (f: () => void) => {
      g.effets.vider();
      f();
      return { n: g.effets.bilan.taches, eclats: g.effets.bilan.eclats, ...(derniere() as { c: number[]; t: number[] }) };
    };
    const mur = mesurer(() => tirer(0, [-3.6, y(0, 2) + 1.7, 2], [-3.6, y(0, 2) + 1.75, 7])),
      // An animal may be standing there and take it: then a few steps away.
      sol = [-14, -11, -8, 9]
        .map((x) => ({ ...mesurer(() => tirer(0, [x, y(x, 2) + 1.7, 2], [x + 1, y(x + 1, 3) - 0.2, 3])), bas: y(x + 1, 3) }))
        .find((q) => q.n === 1);
    const pres = (s: any) => Math.hypot(s.min.x, s.min.z) < 60,
      milieu = (s: any) => [(s.min.x + s.max.x) / 2, s.min.y, (s.min.z + s.max.z) / 2],
      fut = g.solides.find((s: any) => pres(s) && s.max.y - s.min.y > 5 && s.max.x - s.min.x < 1.4);
    const [x, h, z] = milieu(fut),
      tronc = mesurer(() => tirer(4, [x + 2, h + 1.6, z], [x, h + 1.6, z])),
      // Barely touched: the bark is marked all the same.
      rase = mesurer(() => tirer(4, [x + 1.8, h + 1.7, z + 1.8], [x - 0.2, h + 1.5, z + 0.2]));
    return { mur, sol, tronc, rase, fut: [x, z, fut.max.x - fut.min.x] };
  });
  expect(r.mur.n).toBe(1);
  expect(r.mur.eclats).toBeGreaterThan(4);
  expect(Math.abs(r.mur.c[0] + 3.6)).toBeLessThan(0.4);
  expect(r.mur.t[1]).toBeGreaterThan(0.2);
  expect(r.sol?.n).toBe(1);
  expect(Math.abs(r.sol!.c[1] - r.sol!.bas)).toBeLessThan(0.3);
  expect([r.tronc.n, r.rase.n]).toEqual([1, 1]);
  // On the side it was thrown at, on the bark.
  const [x, z, l] = r.fut;
  expect(r.tronc.c[0]).toBeGreaterThan(x);
  expect(Math.hypot(r.tronc.c[0] - x, r.tronc.c[2] - z)).toBeLessThan(l / 2 + 0.1);
});

test("Taches : un nombre limité, et plus rien à la partie suivante", async ({ page }) => {
  test.setTimeout(200000);
  await jouer(page);
  const r = await page.evaluate(() => {
    const g = (window as any).__game,
      { tirer } = window as any,
      y = g.walk(0, 2);
    for (let i = 0; i < 90; i++) tirer(i % 5, [-3.6, y + 1.7, 2], [-5 + (i % 10) * 0.3, y + 1.2 + (i % 7) * 0.2, 7]);
    const plein = g.effets.bilan.taches;
    g.effets.vider();
    return { plein, vide: g.effets.bilan.taches, restes: g.scene.meshes.filter((m: any) => m.name === "Tache").length };
  });
  expect(r.plein).toBeGreaterThan(20);
  expect(r.plein).toBeLessThanOrEqual(66);
  expect([r.vide, r.restes]).toEqual([0, 0]);
});

test("Chapeaux : un tir à la tête les fait voler, le Roi garde sa couronne jusqu’au bout", async ({ page }) => {
  await jouer(page);
  const r = await page.evaluate(() => {
    const g = (window as any).__game,
      { tirer } = window as any;
    const viser = (e: any, h: number) => {
      const p = e.root.position;
      e.hp = e.pvMax = 9999;
      e.root.rotation.y = Math.PI;
      tirer(0, [p.x, p.y + h, p.z - 3], [p.x, p.y + h, p.z]);
    };
    const m = g.convoquer(0, -3, -5);
    viser(m, 1.1);
    const corps = g.coiffes.nombre;
    viser(m, 1.75);
    const tete = g.coiffes.nombre;
    viser(m, 1.75);
    const encore = g.coiffes.nombre;
    const noeud = g.scene.transformNodes.find((n: any) => n.name === "Coiffe"),
      depart = noeud.position.y;
    let haut = depart;
    for (let i = 0; i < 240; i++) {
      g.coiffes.tick(1 / 60);
      haut = Math.max(haut, noeud.position.y);
    }
    const pose = noeud.position.y - g.walk(noeud.position.x, noeud.position.z);
    for (let i = 0; i < 900; i++) g.coiffes.tick(1 / 60);
    const fin = g.coiffes.nombre;
    const roi = g.convoquer(1, 3, -5, true);
    g.coiffes.vider();
    for (const h of [2.5, 2.7, 2.9]) viser(roi, h);
    const touche = 9999 - roi.hp,
      debout = g.coiffes.nombre;
    g.damageEnemy(roi, 1e6);
    return { corps, tete, encore, monte: haut - depart, pose, fin, touche, debout, tombe: g.coiffes.nombre };
  });
  expect([r.corps, r.tete, r.encore, r.fin]).toEqual([0, 1, 1, 0]);
  expect(r.monte).toBeGreaterThan(0.3);
  expect(r.pose).toBeLessThan(0.35);
  expect(r.touche).toBeGreaterThan(0);
  expect([r.debout, r.tombe]).toEqual([0, 1]);
});

test("À deux : l’invité voit la tache et le chapeau", async ({ browser }) => {
  test.setTimeout(240000);
  const [a, b] = await Promise.all(
    [0, 1].map(async () => {
      const p = await browser.newPage({ viewport: { width: 480, height: 300 } });
      await p.goto("/?local=1&libre&carte=ferme");
      await p.locator("#quality").selectOption("low", { force: true });
      await p.locator("#ongletMulti").click({ timeout: 60000 });
      return p;
    }),
  );
  await a.locator("#creer").click();
  await expect(a.locator("#token")).toBeVisible({ timeout: 15000 });
  await b.locator("#roomCode").fill(await a.locator("#token").innerText());
  await b.locator("#join").click();
  await expect(a.locator("#start")).toHaveText("LANCER À 2", { timeout: 60000 });
  await expect(b.locator("#start")).toHaveText("JE SUIS PRÊT", { timeout: 60000 });
  for (const p of [a, b]) await p.locator("#start").click();
  for (const p of [a, b]) await expect(p.locator("#overlay")).toBeHidden({ timeout: 60000 });
  const compter = () =>
    b.evaluate(() => {
      const g = (window as any).__game;
      return [g.coiffes.nombre, g.effets.bilan.taches];
    });
  // A farmer in the open, once both have him.
  await a.evaluate(() => {
    const g = (window as any).__game;
    g.vague([]);
    const e = ((window as any).cible = g.convoquer(0, -3, -5));
    e.hp = e.pvMax = 9999;
  });
  await expect
    .poll(() => b.evaluate(() => (window as any).__game.enemyList.some((e: any) => e.pvMax === 9999)), { timeout: 30000 })
    .toBe(true);
  const hote = await a.evaluate(() => {
    const g = (window as any).__game,
      V = g.position.constructor,
      tirer = (de: number[], vers: number[]) => {
        const f = new V(...de);
        g.createProjectile(0, f, new V(...vers).subtract(f).normalize());
        const s = g.shots.at(-1);
        for (let i = 0; i < 300 && g.shots.includes(s); i++) g.advance(s, 1 / 120);
      },
      y = g.walk(0, 2);
    tirer([-3.6, y + 1.7, 2], [-3.6, y + 1.75, 7]);
    const p = (window as any).cible.root.position;
    for (const h of [1.6, 1.75, 1.85]) tirer([p.x, p.y + h, p.z - 1.2], [p.x, p.y + h, p.z]);
    return [g.coiffes.nombre, g.effets.bilan.taches];
  });
  expect(hote.map((n: number) => n > 0)).toEqual([true, true]);
  await expect
    .poll(async () => (await compter()).map((n) => n > 0), { timeout: 20000 })
    .toEqual([true, true]);
});
