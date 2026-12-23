import { test, expect, type Page } from "@playwright/test";
import communes from "../src/communes.json" with { type: "json" };
import reperes from "../src/reperes.json" with { type: "json" };

const pret = (p: Page) => expect(p.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });

test("Grandes cartes : des armes partout, bien réparties", async ({ page }) => {
  test.setTimeout(240000);
  for (const carte of ["ferme", "scierie", "cretes"]) {
    await page.goto("/?libre&carte=" + carte);
    await pret(page);
    const r = await page.evaluate(() => {
      const g = (window as any).__game,
        loins: number[] = [];
      let coins = 9,
        proches = 0;
      for (let i = 0; i < 4; i++) {
        g.reset();
        const q = g.supplies.filter((s: any) => s.w !== 8).map((s: any) => s.home);
        loins.push(...q.map((p: any) => Math.hypot(p.x, p.z + 7)));
        // Each quarter of the map has its share.
        coins = Math.min(
          coins,
          ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => q.filter((p: any) => p.x * a > 0 && p.z * b > 0).length),
        );
        proches += q.filter((p: any) => q.some((o: any) => o !== p && Math.hypot(o.x - p.x, o.z - p.z) < 5)).length;
      }
      return { loins, coins, proches };
    });
    expect(r.loins.filter((d) => d > 40).length / r.loins.length).toBeGreaterThan(0.5);
    expect(Math.max(...r.loins)).toBeGreaterThan(60);
    expect(r.coins).toBeGreaterThan(0);
    expect(r.proches).toBeLessThan(4);
  }
});

test("PC : l’arme ramassée va dans le sac, sa touche la prend en main", async ({ page }) => {
  await page.goto("/");
  await pret(page);
  await page.locator("#start").click();
  await expect(page.locator("#hud")).toBeVisible();
  await page.evaluate(() => (window as any).__game.ramasser(1));
  await expect(page.locator("#weaponName")).toHaveText("Lance-patates");
  await expect(page.locator("#toast")).toContainText("Touche 2 pour l’équiper");
  const slot = page.locator(".slot").nth(1);
  await expect(slot).toHaveClass(/nouvelle/);
  // The key, and how many are left, cannot be mistaken for each other.
  await expect(slot.locator("i")).toHaveText("2");
  await expect(slot.locator("u")).toHaveText(/^×\d+$/);
  await expect(page.locator(".slot.locked u").first()).toHaveText("");
  await page.keyboard.press("2");
  await expect(page.locator("#weaponName")).toContainText("tofailles");
});

test("Répliques : les vrais enregistrements ressortent autant que les autres", async ({ page }) => {
  await page.goto("/");
  const bucheron = reperes.bucheron,
    vraies = [bucheron.repos.at(-1)!, bucheron.mal.at(-1)!];
  /** Loudest 0.4 s of each line once its gain is applied, in decibels. */
  const niveaux = (banque: string, prises: number[][]) =>
    page.evaluate(
      async ([banque, prises]) => {
        const c = new OfflineAudioContext(1, 1, 24000),
          b = await c.decodeAudioData(await (await fetch("./assets/sons/" + banque + ".mp3")).arrayBuffer()),
          x = b.getChannelData(0);
        return prises.map(([d, l, gain]) => {
          let fort = 0;
          for (let t = d; t < d + l; t += 50) {
            let s = 0;
            for (let k = t * 24; k < (t + 400) * 24; k++) s += (x[k] ?? 0) ** 2;
            fort = Math.max(fort, s / 9600);
          }
          return 10 * Math.log10(fort) + 20 * Math.log10(gain);
        });
      },
      [banque, prises] as const,
    );
  const autres = await niveaux("voix14_bucheron", Object.values(bucheron).flatMap((q) => q.filter((p) => !vraies.some((v) => v[0] === p[0])))),
    reelles = [...(await niveaux("voix14_bucheron", vraies)), ...(await niveaux("voix21_communes", Object.values(communes)))],
    moyenne = (q: number[]) => q.reduce((a, b) => a + b) / q.length;
  expect(Math.max(...autres) - Math.min(...autres)).toBeLessThan(7);
  for (const n of reelles) expect(n).toBeGreaterThan(moyenne(autres));
});

test("Salon : arrêter, changer de jeu, relancer, changer de carte, toujours ensemble", async ({ browser }) => {
  test.setTimeout(300000);
  const pages: Page[] = [];
  for (const nom of ["Ana", "Bob"]) {
    const p = await browser.newPage({ viewport: { width: 640, height: 640 } });
    await p.goto("/?local=1&carte=ferme");
    await pret(p);
    await p.evaluate(() => {
      const g = (window as any).__game;
      g.scene.render = () => g.scene.activeCamera.getViewMatrix(true);
    });
    await p.locator("#pseudo").fill(nom);
    pages.push(p);
  }
  const [a, b] = pages;
  await a.locator("#creer").click();
  await expect(a.locator("#salle li")).toHaveCount(1, { timeout: 20000 });
  await b.locator("#roomCode").fill(await a.locator("#token").innerText());
  await b.locator("#join").click();
  await expect(b.locator("#salle li")).toHaveCount(2, { timeout: 20000 });
  const lancer = async () => {
    for (const p of [b, a]) await p.locator("#start").click();
    for (const p of pages) await expect(p.locator("#overlay")).toBeHidden({ timeout: 20000 });
    await a.waitForTimeout(600);
  };
  const places = (p: Page) =>
    p.evaluate(() => (window as any).__game.net.joueurs.map((j: any) => [Math.round(j.pos.x), Math.round(j.pos.z)]));
  const ecart = ([[x, z], [u, v]]: number[][]) => Math.hypot(x - u, z - v);
  await lancer();
  const ensemble = await places(a);
  expect(await b.evaluate(() => (window as any).__game.net.versus)).toBe(false);
  expect(ecart(ensemble)).toBeGreaterThan(12);
  expect(await places(b)).toEqual(ensemble);
  // The host stops, from the pause: a table, and the choices are back.
  await a.keyboard.press("Escape");
  await expect(b.locator("#terminer")).toBeHidden();
  await a.locator("#terminer").click();
  for (const p of pages) {
    await expect(p.locator("#loadstatus")).toHaveText("PARTIE TERMINÉE", { timeout: 12000 });
    await expect(p.locator("#bilan tr")).toHaveCount(3);
  }
  await a.locator('[data-v="versus"]').click();
  await expect(b.locator("#resume")).toHaveText("Duel · 3 minutes");
  await lancer();
  await expect(a.locator("#bilan")).toBeHidden();
  const face = await places(a);
  expect(await b.evaluate(() => (window as any).__game.net.versus)).toBe(true);
  expect(ecart(face)).toBeGreaterThan(60);
  // Coming back: away from the other one too.
  await a.evaluate(() => {
    const g = (window as any).__game,
      j = g.net.joueurs[1];
    j.hp = 0;
    j.retour = 0.05;
  });
  await expect.poll(async () => (await places(b))[1].join(), { timeout: 12000 }).not.toBe(face[1].join());
  await a.waitForTimeout(800);
  expect(ecart(await places(a))).toBeGreaterThan(30);
  // Another map: everybody follows, with his name.
  await a.keyboard.press("Escape");
  await a.locator("#terminer").click();
  await expect(b.locator("#loadstatus")).toHaveText("ÉGALITÉ", { timeout: 12000 });
  await a.locator('#maps [data-id="cretes"]').click();
  await a.waitForURL(/carte=cretes/, { timeout: 15000 });
  await expect(a.locator("#salle")).toContainText("Bob", { timeout: 60000 });
  expect(await a.locator("#token").innerText()).toMatch(/^C/);
  await expect(b.locator("#resume")).toHaveText("Duel · 3 minutes");
  await expect(b).toHaveURL(/carte=cretes/);
});
