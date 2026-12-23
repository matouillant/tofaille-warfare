import { test, expect, type Page } from "@playwright/test";

/** Four browsers in one room, seated in order. The scene itself is not drawn. */
async function salon(browser: any, mode: string, nombre: number, errors: string[]) {
  const pages: Page[] = [];
  for (let i = 0; i < nombre; i++) {
    const p: Page = await browser.newPage({ viewport: { width: 640, height: 400 } });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("/?local=1&libre&carte=ferme");
    await p.locator("#quality").selectOption("low", { force: true });
    await p.locator("#ongletMulti").click({ timeout: 90000 });
    await expect(p.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
    await p.evaluate(() => {
      const g = (window as any).__game;
      g.scene.render = () => g.scene.activeCamera.getViewMatrix(true);
    });
    await p.locator("#pseudo").fill(["Ana", "Bob", "Cléo", "Dan"][i]);
    pages.push(p);
  }
  const [hote, ...invites] = pages;
  await hote.locator("#creer").click();
  await expect(hote.locator("#token")).toBeVisible({ timeout: 20000 });
  const code = await hote.locator("#token").innerText();
  for (const [i, p] of invites.entries()) {
    await p.locator("#roomCode").fill(code);
    await p.locator("#join").click();
    await expect(hote.locator("#salle li")).toHaveCount(i + 2, { timeout: 30000 });
  }
  for (const p of pages) await expect(p.locator("#salle li")).toHaveCount(nombre, { timeout: 15000 });
  if (mode !== "coop") {
    await hote.locator('[data-v="versus"]').click();
    await hote.locator(`[data-v="${mode}"]`).click();
    await hote.locator(`[data-v="${mode === "equipes" ? "points" : "temps"}"]`).click();
    await expect(invites[0].locator("#resume")).toHaveText(
      mode === "equipes" ? "2 contre 2 · 20 éliminations" : "Chacun pour soi · 5 minutes",
    );
  }
  return { pages, code };
}
const prets = async (pages: Page[]) => {
  for (const p of pages) await p.locator("#start").click();
  for (const p of pages) await expect(p.locator("#overlay")).toBeHidden({ timeout: 20000 });
};
const etat = (p: Page) =>
  p.evaluate(() => {
    const g = (window as any).__game;
    return {
      moi: g.net.moi,
      score: g.net.score,
      hp: g.net.joueurs.map((j: any) => j.hp),
      camps: g.net.joueurs.map((j: any) => j.camp),
      noms: g.net.joueurs.map((j: any) => j.nom),
    };
  });
/** On the host: `de` shoots `vers` at point-blank range, with the rifle. */
const tirer = (hote: Page, de: number, vers: number) =>
  hote.evaluate(
    ([de, vers]) => {
      const g = (window as any).__game,
        q = g.net.joueurs.find((j: any) => j.place === vers).pos,
        V = q.constructor;
      // From above: a miss ends in the ground, not in somebody further away.
      const p = new V(q.x, q.y + 0.8, q.z);
      g.createProjectile(7, p, new V(0, -1, 0), false, de);
      g.advance(g.shots.at(-1), 0.01);
    },
    [de, vers],
  );
const passer = (p: Page, s: number) =>
  p.evaluate((s) => {
    const o = performance.now.bind(performance);
    performance.now = () => o() + s * 1000;
  }, s);

test("2 vs 2 : équipes, tir allié sans effet, score commun", async ({ browser }) => {
  test.setTimeout(420000);
  const errors: string[] = [];
  const { pages } = await salon(browser, "equipes", 4, errors);
  const [a, b, c, d] = pages;
  await expect(a.locator("#sharing")).toBeHidden();
  // Cléo and Dan change sides, one after the other; an uneven room cannot start.
  await c.locator("#camp").click();
  await expect(a.locator("#roomStatus")).toContainText("équilibrées", { timeout: 9000 });
  for (const p of pages) await p.locator("#start").click();
  await a.waitForTimeout(1200);
  await expect(a.locator("#overlay")).toBeVisible();
  await d.locator("#camp").click();
  await expect(a.locator("#roomStatus")).not.toContainText("équilibrées", { timeout: 9000 });
  for (const p of pages.slice(1))
    await expect(p.locator("#start")).toHaveText("JE SUIS PRÊT", { timeout: 9000 });
  await expect(a.locator("#start")).toHaveText("LANCER À 4");
  await a.screenshot({ path: "/tmp/salon4.jpg" });
  await prets(pages);
  for (const [i, p] of pages.entries())
    await expect
      .poll(() => etat(p), { timeout: 20000 })
      .toEqual({
        moi: i,
        score: [0, 0],
        hp: [100, 100, 100, 100],
        camps: [0, 1, 1, 0],
        noms: ["Ana", "Bob", "Cléo", "Dan"],
      });
  // Teammates start within reach of each other, far away from the others.
  const loin = await a.evaluate(() => {
    const j = (window as any).__game.net.joueurs,
      d = (p: number, q: number) => Math.hypot(j[p].pos.x - j[q].pos.x, j[p].pos.z - j[q].pos.z);
    return { amis: [d(0, 3), d(1, 2)], rivaux: [d(0, 1), d(0, 2), d(3, 1), d(3, 2)] };
  });
  for (const d of loin.amis) {
    expect(d).toBeGreaterThan(8);
    expect(d).toBeLessThan(30);
  }
  expect(Math.min(...loin.rivaux)).toBeGreaterThan(55);
  await tirer(a, 0, 3);
  await tirer(a, 1, 2);
  await a.waitForTimeout(400);
  expect((await etat(a)).hp).toEqual([100, 100, 100, 100]);
  await tirer(a, 3, 1);
  for (const p of pages)
    await expect.poll(async () => (await etat(p)).score, { timeout: 9000 }).toEqual([1, 0]);
  await tirer(a, 2, 0);
  for (const p of pages)
    await expect.poll(async () => (await etat(p)).score, { timeout: 9000 }).toEqual([1, 1]);
  await passer(a, 4);
  for (const p of pages)
    await expect
      .poll(async () => (await etat(p)).hp, { timeout: 9000 })
      .toEqual([100, 100, 100, 100]);
  // A real throw, from a guest's own screen to an opponent standing in front.
  await a.evaluate(() => {
    const g = (window as any).__game;
    g.net.joueurs[0].pos.set(-10, 1.68, -7);
  });
  await c.evaluate(() => {
    const g = (window as any).__game,
      cam = g.scene.activeCamera;
    cam.position.set(-6, 1.68, -7);
    g.viser(-Math.PI / 2, 0);
  });
  await c.waitForTimeout(500);
  await c.evaluate(() => (window as any).__game.fire());
  await expect.poll(async () => (await etat(b)).hp[0], { timeout: 12000 }).toBe(73);
  // A pause and a departure do not end the match.
  await b.keyboard.press("Escape");
  for (const p of pages) await expect(p.locator("#overlay")).toBeVisible({ timeout: 12000 });
  await prets(pages);
  await d.locator("#world").evaluate(() => window.dispatchEvent(new Event("pagehide")));
  for (const p of [a, b, c])
    await expect.poll(async () => (await etat(p)).noms, { timeout: 25000 }).toEqual(["Ana", "Bob", "Cléo"]);
  await expect(a.locator("#overlay")).toBeHidden();
  await a.evaluate(() => {
    (window as any).__game.net.score[1] = 19;
  });
  await tirer(a, 1, 0);
  for (const [p, t] of [[a, "DÉFAITE"], [b, "VICTOIRE"], [c, "VICTOIRE"]] as const)
    await expect(p.locator("#loadstatus")).toHaveText(t, { timeout: 12000 });
  await a.locator("#world").evaluate(() => window.dispatchEvent(new Event("pagehide")));
  for (const p of [b, c])
    await expect(p.locator("#loadstatus")).toHaveText("SALON FERMÉ", { timeout: 25000 });
  expect(errors).toEqual([]);
  for (const p of pages) await p.close();
});

test("Chacun pour soi : quatre camps, crédit du tueur, chrono", async ({ browser }) => {
  test.setTimeout(420000);
  const errors: string[] = [];
  const { pages } = await salon(browser, "libre", 4, errors);
  const [a, b, c, d] = pages;
  await prets(pages);
  await expect.poll(async () => (await etat(d)).camps, { timeout: 15000 }).toEqual([0, 1, 2, 3]);
  // Four corners, well apart.
  const ecart = await a.evaluate(() => {
    const j = (window as any).__game.net.joueurs;
    let m = Infinity;
    for (const p of j) for (const q of j) if (p !== q) m = Math.min(m, Math.hypot(p.pos.x - q.pos.x, p.pos.z - q.pos.z));
    return m;
  });
  expect(ecart).toBeGreaterThan(40);
  await tirer(a, 2, 1);
  await tirer(a, 2, 3);
  for (const p of pages)
    await expect.poll(async () => (await etat(p)).score, { timeout: 9000 }).toEqual([0, 0, 2, 0]);
  await tirer(a, 1, 0);
  await expect.poll(async () => (await etat(b)).score, { timeout: 9000 }).toEqual([0, 1, 2, 0]);
  await expect(c.locator("#remaining")).toContainText("Toi 2 · 1er");
  await expect(b.locator("#remaining")).toContainText("Toi 1 · 2e");
  await c.screenshot({ path: "/tmp/libre4.jpg" });
  await passer(a, 310);
  for (const [p, t] of [[a, "DÉFAITE"], [b, "DÉFAITE"], [c, "VICTOIRE"], [d, "DÉFAITE"]] as const)
    await expect(p.locator("#loadstatus")).toHaveText(t, { timeout: 15000 });
  // The same table for everybody: first the most knocked out, then the least often down.
  for (const p of pages) {
    await expect(p.locator("#bilan tr")).toHaveCount(5);
    expect(await p.locator("#bilan td:nth-child(2)").evaluateAll((l) => l.map((e) => e.firstChild!.firstChild!.textContent!.slice(0, 3)))).toEqual(["Clé", "Bob", "Ana", "Dan"]);
    expect(await p.locator("#bilan td:nth-child(3)").allTextContents()).toEqual(["2", "1", "0", "0"]);
    expect(await p.locator("#bilan td:nth-child(4)").allTextContents()).toEqual(["0", "1", "1", "1"]);
  }
  await expect(d.locator("#bilan .moi")).toContainText("Dan (toi)");
  await prets(pages);
  await expect.poll(async () => (await etat(d)).score, { timeout: 15000 }).toEqual([0, 0, 0, 0]);
  expect(errors).toEqual([]);
  for (const p of pages) await p.close();
});

test("Coop à trois : vagues, cibles et K.-O.", async ({ browser }) => {
  test.setTimeout(420000);
  const errors: string[] = [];
  const { pages, code } = await salon(browser, "coop", 3, errors);
  const [a, b, c] = pages;
  // The host asks first: it starts by itself when the last one is ready.
  await a.locator("#start").click();
  await expect(a.locator("#start")).toHaveText("EN ATTENTE DE 2 JOUEURS");
  await b.locator("#start").click();
  await expect(a.locator("#start")).toHaveText("EN ATTENTE DE CLÉO", { timeout: 9000 });
  await c.locator("#start").click();
  for (const p of pages) await expect(p.locator("#overlay")).toBeHidden({ timeout: 20000 });
  // Seven rivals for two players, ten for three.
  await expect
    .poll(() => c.evaluate(() => (window as any).__game.restants), { timeout: 15000 })
    .toBe(8);
  // A rival next to the third player goes for him, and hurts nobody else.
  await a.evaluate(() => {
    const g = (window as any).__game;
    g.vague([0]);
    const q = g.net.joueurs[2].pos;
    g.enemyList[0].root.position.set(q.x - 3, 0, q.z);
    g.enemyList[0].attack = 0.6;
  });
  await expect.poll(async () => (await etat(b)).hp[2], { timeout: 25000 }).toBeLessThan(100);
  expect((await etat(b)).hp.slice(0, 2)).toEqual([100, 100]);
  // Loading another 3D scene can take longer than a full enemy approach.
  // Stop the targeting scenario before attempting to join the running room.
  await a.evaluate(() => (window as any).__game.vague([]));
  // The fourth comes too late.
  const e = await browser.newPage();
  await e.goto("/?local=1&carte=ferme#" + code);
  await expect(e.locator("#loadstatus")).toHaveText("SALON FERMÉ", { timeout: 90000 });
  await expect(e.locator("#roomStatus")).toContainText("déjà commencé");
  await e.close();
  await a.evaluate(() => {
    const g = (window as any).__game;
    for (const j of g.net.joueurs) j.hp = 1;
    for (const j of g.net.joueurs) g.zone(j.pos.clone(), 3);
  });
  for (const p of pages)
    await expect(p.locator("#loadstatus")).toHaveText("ÉQUIPE K.-O.", { timeout: 60000 });
  expect(errors).toEqual([]);
  for (const p of pages) await p.close();
});
