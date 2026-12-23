import { test, expect } from "@playwright/test";

test("Zones d’impact, points, difficulté, record et boss", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?libre&carte=ferme");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
  await expect(page.locator("#niveaux button")).toHaveCount(3);
  await page.locator("#niveaux button", { hasText: "Difficile" }).click();
  await expect(page.locator('[data-id="difficile"]')).toHaveAttribute("aria-checked", "true");
  await page.locator("#quality").selectOption("low", { force: true });
  await page.locator("#start").click();
  const r = await page.evaluate(() => {
    const g = (window as any).__game;
    const v = (x: number, y: number, z: number) => g.position.set(x, y, z);
    const out: any = {
      niveau: g.niveau.id,
      attente: g.restants,
      d: { ...g.niveau },
      fiche: { pv: g.fiches[0].pv, gain: g.fiches[0].gain },
    };
    g.vague([]);
    // Same throw at three heights on a man, then a boar's head and flank.
    const e = g.convoquer(0, 0, 0);
    e.root.rotation.y = Math.PI;
    out.pv = e.hp;
    out.zones = [1.8, 1.66, 1.5, 1.2, 0.4].map(
      (y) => g.percuter(v(0, y, -4), v(0, y, 4), e, 0.1).partie,
    );
    out.rate = g.percuter(v(0.8, 1.2, -4), v(0.8, 1.2, 4), e, 0.1).t === Infinity;
    const s = g.convoquer(10, 5, 0);
    s.root.rotation.y = Math.PI;
    out.sanglier = [
      g.percuter(v(5, 0.7, -4), v(5, 0.7, 4), s, 0.1).partie,
      g.percuter(v(1, 0.8, 0.2), v(9, 0.8, 0.2), s, 0.1).partie,
    ];
    e.hp = 100;
    const avant = g.points;
    g.damageEnemy(e, 34, "tete");
    out.tete = 100 - e.hp;
    out.points = g.points - avant;
    g.damageEnemy(e, 34, "membres");
    const kill = g.points;
    out.reste = e.hp;
    g.damageEnemy(e, 34, "corps");
    out.bonus = g.points - kill;
    // The boss waves are announced, and the boss has its own bar.
    const b = g.convoquer(10, 12, 10, true);
    g.pas(0.016);
    out.boss = [b.hp > 1000, (document.querySelector("#boss") as HTMLElement).hidden];
    g.vague([0]);
    g.damagePlayer(1000);
    out.record = g.record();
    return out;
  });
  const d = r.d;
  expect(r.niveau).toBe("difficile");
  expect(r.attente).toBe(Math.round(7 * d.nombre));
  expect(r.pv).toBe(Math.round((r.fiche.pv + r.fiche.gain) * d.pv));
  expect(r.zones).toEqual(["tete", "tete", "corps", "corps", "membres"]);
  expect(r.rate).toBe(true);
  expect(r.sanglier).toEqual(["tete", "corps"]);
  expect(r.tete).toBe(75);
  expect(r.points).toBe(Math.round(75 * d.points));
  expect(r.reste).toBe(1);
  expect(r.bonus).toBe(Math.round(1 * d.points) + 100 * d.points);
  expect(r.boss).toEqual([true, false]);
  expect(r.record.points).toBeGreaterThan(0);
  expect(r.record.niveau).toBe("difficile");
  await expect(page.locator("#description")).toContainText("Nouveau record");
  await page.reload();
  await expect(page.locator('#maps [data-id="ferme"] small')).toContainText("Record");
  await expect(page.locator('#maps [data-id="cretes"] small')).toBeEmpty();
  await expect(page.locator('[data-id="difficile"]')).toHaveAttribute("aria-checked", "true");
  expect(errors).toEqual([]);
});

for (const id of ["ferme", "scierie", "cretes"])
  test("Vagues variées et arrivées lointaines : " + id, async ({ page }) => {
    await page.goto("/?libre&carte=" + id);
    await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
    const r = await page.evaluate(() => {
      const g = (window as any).__game;
      g.engine.stopRenderLoop();
      (document.querySelector("#quality") as HTMLSelectElement).value = "low";
      (document.querySelector("#start") as HTMLElement).click();
      const c = g.position;
      const loin: number[] = [];
      const vagues = Array.from({ length: 14 }, (_, i) =>
        [...new Set(g.composer(i + 1, 7 + 2 * i))].sort().join(),
      );
      // Nobody is there at once; they come in, and all of them reach the player.
      const debut = g.enemies;
      const venus = new Set(),
        vus = new Set();
      for (let i = 0; i < 1100 && venus.size < 7; i++) {
        g.damagePlayer(g.hp - 100);
        g.pas(0.05);
        const p = g.position;
        for (const e of g.enemyList)
          if (!vus.has(e)) {
            vus.add(e);
            loin.push(Math.hypot(e.root.position.x - c.x, e.root.position.z - c.z));
          }
        for (const e of g.enemyList)
          if (Math.hypot(e.root.position.x - p.x, e.root.position.z - p.z) < 5)
            venus.add(e);
      }
      return { loin: Math.min(...loin), vagues, debut, venus: venus.size, n: g.population.length };
    });
    expect(r.loin).toBeGreaterThan(17);
    expect(r.debut).toBe(0);
    expect(r.venus).toBe(6);
    for (const [i, w] of r.vagues.entries()) {
      const sortes = w.split(",").length;
      expect(sortes).toBeGreaterThan(1);
      expect(sortes).toBeLessThan(r.n);
      if (i) expect(w).not.toBe(r.vagues[i - 1]);
    }
  });

test("Boutons tactiles : aucun texte sélectionnable, pas de menu", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  await page.goto("http://127.0.0.1:4173/?libre&carte=ferme");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
  await page.locator("#start").tap();
  const r = await page.evaluate(() => {
    const zones = [...document.querySelectorAll("#hud *")];
    const annule = (t: string) => {
      const e = new Event(t, { bubbles: true, cancelable: true });
      document.querySelector("#fire")!.dispatchEvent(e);
      return e.defaultPrevented;
    };
    return {
      selectionnables: zones.filter((e) => getComputedStyle(e).userSelect !== "none").length,
      menu: annule("contextmenu"),
      selection: annule("selectstart"),
      appui: annule("touchstart"),
      boutons: ["fire", "jump", "run", "pause"].every((i) => {
        const b = document.getElementById(i)!;
        return b.tagName === "BUTTON" && !b.textContent!.trim() && !!b.querySelector("svg");
      }),
      copie: getComputedStyle(document.querySelector("#token")!).userSelect,
    };
  });
  expect(r).toEqual({
    selectionnables: 0,
    menu: true,
    selection: true,
    appui: true,
    boutons: true,
    copie: "text",
  });
  await page.locator("#pause").tap();
  await expect(page.locator("#overlay")).toBeVisible();
  await page.close();
});
