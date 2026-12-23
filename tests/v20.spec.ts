import { test, expect } from "@playwright/test";
const monde = "body[data-monde=pret]";

test("Menu : un onglet par mode, dans les deux sens", async ({ page }) => {
  test.setTimeout(240000);
  await page.goto("/?local=1");
  const cartes = () => page.locator("#maps a:visible").evaluateAll((l) => l.map((a) => (a as HTMLElement).dataset.id));
  const ici = page.locator("#maps [aria-current]"),
    solo = page.locator("#ongletSolo"),
    multi = page.locator("#ongletMulti");
  expect(await cartes()).toEqual(["cour", "bief", "col"]);
  await expect(solo).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#modes")).toBeHidden();
  await page.locator('#maps [data-id="col"]').click();
  await expect(page).toHaveURL(/carte=col/);
  // Several players: the large maps, the same landscape first. And back, at will.
  for (let i = 0; i < 2; i++) {
    await multi.click();
    expect(await cartes()).toEqual(["ferme", "scierie", "cretes"]);
    await expect(ici).toHaveAttribute("data-id", "cretes");
    await expect(page.locator("#start")).toBeHidden();
    await expect(page.locator("#niveaux")).toBeHidden();
    await solo.click();
    expect(await cartes()).toEqual(["cour", "bief", "col"]);
    await expect(page.locator("#start")).toBeVisible();
    await expect(page.locator("#creer")).toBeHidden();
  }
  // The room opens on the large map, once; the name survives the trip.
  await multi.click();
  await page.locator("#pseudo").fill("Mémé");
  await page.locator("#creer").click();
  await expect(page.locator("#token")).toHaveText(/^C[A-Z2-9]{4}$/, { timeout: 60000 });
  await expect(page.locator("#salle")).toContainText("Mémé", { timeout: 30000 });
  expect(page.url()).toMatch(/carte=cretes/);
  expect(page.url()).not.toContain("creer");
  await expect(page.locator("#onglets")).toBeHidden();
  // Leaving it: the tabs are back, and lead to the small maps.
  await page.locator("#leave").click();
  await expect(page.locator("#creer")).toBeVisible();
  await expect(multi).toHaveAttribute("aria-selected", "true");
  await solo.click();
  await expect(page).toHaveURL(/carte=col/);
  await expect(solo).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#start")).toBeVisible();
  // In the middle of a game too.
  await expect(page.locator(monde)).toBeAttached({ timeout: 90000 });
  await page.locator("#start").click();
  await expect(page.locator("#hud")).toBeVisible();
  await page.keyboard.press("Escape");
  await multi.click();
  await expect(page.locator("#restart")).toBeHidden();
  await solo.click();
  await expect(page.locator("#start")).toHaveText("REPRENDRE");
  await expect(page.locator("#restart")).toBeVisible();
});

for (const carte of ["cour", "bief", "col"])
  test("Carte solo : enclos étanche, tout le monde y entre : " + carte, async ({ page }) => {
    test.setTimeout(240000);
    await page.goto("/?carte=" + carte);
    await expect(page.locator(monde)).toBeAttached({ timeout: 90000 });
    const r = await page.evaluate(() => {
      const g = (window as any).__game;
      g.engine.stopRenderLoop();
      (document.querySelector("#start") as HTMLElement).click();
      const { x, z, r } = g.level.enclos,
        c = g.scene.activeCamera.position;
      // Running straight ahead, all round the clock, never leads out nor gets stuck.
      g.vague([]);
      let loin = 0,
        coince = 0;
      const touche = (type: string) => document.dispatchEvent(new KeyboardEvent(type, { key: "z" }));
      for (let i = 0; i < 16; i++) {
        c.set(x, g.walk(x, z) + 1.68, z);
        if (g.bloque(x, z)) c.x += 3;
        g.viser((i / 16) * 2 * Math.PI, 0);
        touche("keydown");
        for (let k = 0; k < 160; k++) g.pas(0.05);
        touche("keyup");
        loin = Math.max(loin, Math.hypot(c.x - x, c.z - z) / r);
        if (g.bloque(c.x, c.z)) coince++;
      }
      // Weapons and pies are all within reach.
      // The edge waves by up to 7.5 %, and nothing lies within 2.2 m of it.
      const dehors = g.supplies.filter((s: any) => Math.hypot(s.home.x - x, s.home.z - z) > r * 1.075 - 2.1).length;
      // Rivals placed all round, outside: they find the way in.
      c.set(0, g.walk(0, -7) + 1.68, -7);
      const lents: string[] = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 2 * Math.PI,
          kind = g.population[i % g.population.length];
        g.vague([]);
        const e = g.convoquer(kind, x + Math.sin(a) * (r + 7), z + Math.cos(a) * (r + 7)),
          p = e.root.position;
        let t = 0;
        while (t < 30 && g.enemyList.includes(e) && Math.hypot(p.x - c.x, p.z - c.z) > 4) {
          g.hp = 1e6;
          e.attack = 9;
          g.pas(1 / 15);
          t += 1 / 15;
        }
        if (t >= 30) lents.push(kind + " " + i);
      }
      return { loin, coince, dehors, lents };
    });
    expect(r.loin).toBeLessThan(1.08);
    expect(r.loin).toBeGreaterThan(0.85);
    expect(r.coince).toBe(0);
    expect(r.dehors).toBe(0);
    expect(r.lents).toEqual([]);
  });

test("Vététiste kamikaze, allures et résistances", async ({ page }) => {
  await page.goto("/?libre&carte=ferme");
  await expect(page.locator(monde)).toBeAttached({ timeout: 90000 });
  const r = await page.evaluate(() => {
    const g = (window as any).__game;
    g.engine.stopRenderLoop();
    (document.querySelector("#start") as HTMLElement).click();
    const c = g.scene.activeCamera.position,
      titre = () => document.querySelector("#medaille b")?.textContent;
    /** A rider launched from `z`; `f` is called at each step. */
    const lancer = (f: (d: number) => void) => {
      g.vague([]);
      c.set(0, 1.68, -7);
      g.hp = 60;
      const e = g.convoquer(6, 0, -30),
        points = g.points;
      let max = 0,
        x = 0,
        z = -30;
      for (let i = 0; i < 400 && g.enemyList.includes(e); i++) {
        g.pas(1 / 60);
        const p = e.root.position;
        max = Math.max(max, Math.hypot(p.x - x, p.z - z) * 60);
        x = p.x;
        z = p.z;
        f(Math.hypot(p.x - c.x, p.z - c.z));
      }
      return { hors: !g.enemyList.includes(e), pv: g.hp, max, mort: e.corps.mort, titre: titre(), points: g.points - points, x, z, e };
    };
    const choc = lancer(() => {});
    // He keeps sliding on the ground after the fall.
    const zc = choc.e.root.position.z;
    for (let i = 0; i < 60; i++) g.pas(1 / 60);
    const glisse = choc.e.root.position.z - zc;
    // One step aside at the last moment.
    const esquive = lancer((d) => {
      if (d < 5) c.x = Math.min(2.6, c.x + 5 / 60);
    });
    // Pace from afar, then in the fight.
    const allure = (kind: number, z: number) => {
      g.vague([]);
      c.set(0, 1.68, -7);
      const e = g.convoquer(kind, 0, z),
        p = e.root.position,
        d0 = Math.hypot(p.x, p.z + 7);
      e.charge = e.attack = 9;
      for (let i = 0; i < 45; i++) g.pas(1 / 60);
      return (d0 - Math.hypot(p.x, p.z + 7)) / 0.75;
    };
    return {
      choc: [choc.hors, choc.mort, choc.titre, choc.pv < 50, choc.points, choc.max > 9],
      glisse,
      esquive: [esquive.hors, esquive.mort, esquive.titre, esquive.pv, esquive.points > 0],
      loin: [5, 0].map((k) => allure(k, -40)),
      pres: [5, 0].map((k) => allure(k, -14)),
      bucheron: [g.fiches[2].vitesse / g.fiches[5].vitesse, g.fiches[2].course / g.fiches[5].course],
      pv: [7, 3, 5, 6, 9, 0, 1, 2, 10, 8].map((k) => g.fiches[k].pv),
    };
  });
  expect(r.choc).toEqual([true, true, "PERCUTÉ", true, 0, true]);
  expect(r.glisse).toBeGreaterThan(1);
  expect(r.esquive).toEqual([true, true, "ESQUIVE", 60, true]);
  expect(r.loin[0]).toBeGreaterThan(r.loin[1] * 1.25);
  expect(r.pres[0]).toBeGreaterThan(r.pres[1] * 1.25);
  // A logger is slower still.
  for (const q of r.bucheron) expect(q).toBeLessThan(0.65);
  // Grouse, chamois, trail runner, rider, lynx, farmhand, thrower, logger, boar, stag.
  expect(r.pv).toEqual([...r.pv].sort((a, b) => a - b));
  expect(new Set(r.pv).size).toBe(r.pv.length);
});
