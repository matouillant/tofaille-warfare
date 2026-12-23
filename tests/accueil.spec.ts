import { test, expect } from "@playwright/test";

test("Accueil utilisable pendant le chargement, départ automatique", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // The engine is held back: the menu must not need it.
  let liberer = () => {};
  const verrou = new Promise<void>((r) => (liberer = r));
  await page.route(/assets\/main-.*\.js$/, async (r) => {
    await verrou;
    await r.continue();
  });
  await page.goto("/?libre&carte=ferme");
  await expect(page.locator("#chargement")).toBeVisible();
  await expect(page.locator("#maps a:visible")).toHaveCount(3);
  await page.locator('[data-id="difficile"]').click();
  await expect(page.locator('[data-id="difficile"]')).toHaveAttribute("aria-checked", "true");
  await page.locator("#aide > summary").click();
  await page.locator("#quality").selectOption("medium");
  await page.locator("#plusieurs").click();
  await expect(page.locator("#coop")).toBeVisible();
  await page.locator("#retour").click();
  // Another map: the choices are kept.
  await page.locator('#maps [data-id="cretes"]').click();
  await expect(page).toHaveURL(/carte=cretes/);
  await expect(page.locator('[data-id="difficile"]')).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("#quality")).toHaveValue("medium");
  // Play is asked for too early, given up, then asked for again.
  const start = page.locator("#start");
  await expect(start).toHaveText("JEU SOLO");
  await start.click();
  await expect(start).toHaveText("DÉPART AUTOMATIQUE");
  await start.click();
  await expect(start).toHaveText("JEU SOLO");
  await start.click();
  expect(await page.evaluate(() => document.body.dataset.monde)).toBeUndefined();
  liberer();
  await expect(page.locator("#hud")).toBeVisible({ timeout: 90000 });
  await expect(page.locator("#overlay")).toBeHidden();
  const r = await page.evaluate(() => {
    const g = (window as any).__game;
    return [g.active, g.wave, g.niveau.id];
  });
  expect(r).toEqual([true, 1, "difficile"]);
  await expect(page.locator("#quality")).toHaveValue("medium");
  expect(errors).toEqual([]);
});

test("Salon : prêt avant la fin du chargement", async ({ browser }) => {
  test.setTimeout(240000);
  const a = await browser.newPage({ viewport: { width: 640, height: 400 } }),
    b = await browser.newPage({ viewport: { width: 640, height: 400 } });
  let liberer = () => {};
  const verrou = new Promise<void>((r) => (liberer = r));
  await b.route(/assets\/main-.*\.js$/, async (r) => {
    await verrou;
    await r.continue();
  });
  await a.goto("/?local=1&libre&carte=ferme");
  await expect(a.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
  await a.locator("#plusieurs").click();
  await a.locator("#coop").click();
  await a.locator('[data-mode="C"]').click();
  await expect(a.locator("#token")).toBeVisible({ timeout: 15000 });
  await b.goto("/?local=1&carte=ferme#" + (await a.locator("#token").innerText()));
  for (const p of [a, b])
    await expect(p.locator("#start")).toHaveText("JE SUIS PRÊT", { timeout: 30000 });
  await b.locator("#start").click();
  await expect(b.locator("#start")).toHaveText("PRÊT DÈS QUE LE MONDE EST CHARGÉ");
  await a.locator("#start").click();
  // Nobody plays while a world is missing.
  await a.waitForTimeout(1500);
  await expect(a.locator("#overlay")).toBeVisible();
  liberer();
  for (const p of [a, b]) await expect(p.locator("#overlay")).toBeHidden({ timeout: 90000 });
  await expect.poll(() => b.evaluate(() => (window as any).__game.wave), { timeout: 20000 }).toBe(1);
  await a.close();
  await b.close();
});

for (const carte of ["ferme", "scierie", "cretes", "cour", "bief", "col"])
  test("Ennemis variés et vite au contact, sans bouger : " + carte, async ({ page }) => {
    await page.goto("/?libre&carte=" + carte);
    await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
    const r = await page.evaluate(() => {
      const g = (window as any).__game;
      g.engine.stopRenderLoop();
      (document.querySelector("#quality") as HTMLSelectElement).value = "low";
      (document.querySelector("#start") as HTMLElement).click();
      const c = g.position,
        nes = new Map<any, number>(),
        la = new Map<any, number>(),
        delais: number[] = [],
        sortes: Record<number, Set<number>> = {};
      let t = 0,
        memes = 0;
      while (g.wave < 5 && t < 200) {
        g.hp = 100;
        g.pas(0.05);
        t += 0.05;
        const n: Record<number, number> = {};
        for (const e of [...g.enemyList]) {
          const d = Math.hypot(e.root.position.x - c.x, e.root.position.z - c.z);
          if (!nes.has(e)) nes.set(e, t);
          (sortes[g.wave] ??= new Set()).add(e.kind);
          if (!e.boss) memes = Math.max(memes, (n[e.kind] = (n[e.kind] ?? 0) + 1));
          if (d < 12 && !la.has(e)) {
            la.set(e, t);
            delais.push(t - nes.get(e)!);
          }
          // Four seconds to deal with each of them: a crowd has time to build up.
          if (la.has(e) && t - la.get(e)! > 4) g.damageEnemy(e, 1e5);
        }
      }
      delais.sort((a, b) => a - b);
      return {
        vague: g.wave,
        memes,
        median: delais[delais.length >> 1],
        lent: delais[Math.floor(delais.length * 0.95)],
        sortes: Object.values(sortes).slice(0, 4).map((s) => s.size),
      };
    });
    expect(r.vague).toBe(5);
    expect(r.memes).toBeLessThanOrEqual(3);
    expect(r.median).toBeLessThan(6);
    expect(r.lent).toBeLessThan(12);
    for (const n of r.sortes) expect(n).toBeGreaterThanOrEqual(3);
  });
