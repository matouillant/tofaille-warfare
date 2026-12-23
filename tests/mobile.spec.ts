import { test, expect } from "@playwright/test";

test("Mobile : plein écran, manche sous le pouce, course et visée en tirant", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?libre&carte=ferme");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
  await expect(page.locator("#ecran")).toBeVisible();
  // The tap that starts the game also hides the browser.
  await page.locator("#start").tap();
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  const r = await page.evaluate(async () => {
    const g = (window as any).__game;
    g.engine.stopRenderLoop();
    g.vague([]);
    const $ = (i: string) => document.getElementById(i)!;
    const doigt = (el: HTMLElement, type: string, x: number, y: number, id: number) =>
      el.dispatchEvent(
        new PointerEvent(type, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true }),
      );
    // Synthetic pointers cannot be captured: stand in for the browser.
    for (const i of ["movezone", "fire", "lookzone"]) {
      $(i).setPointerCapture = () => {};
      $(i).hasPointerCapture = () => true;
    }
    const zone = $("movezone"),
      avancer = (n: number) => {
        const a = g.position;
        for (let i = 0; i < n; i++) g.pas(1 / 30);
        const b = g.position;
        return Math.hypot(b.x - a.x, b.z - a.z);
      };
    // Away from the drawn stick: it comes under the thumb.
    doigt(zone, "pointerdown", 250, 250, 1);
    const b = $("joystick").getBoundingClientRect(),
      centre = [b.left + b.width / 2, b.top + b.height / 2];
    doigt(zone, "pointermove", 250, 212, 1);
    const marche = avancer(15);
    doigt(zone, "pointermove", 250, 150, 1);
    const court = $("joystick").classList.contains("court"),
      course = avancer(15);
    // Firing with the other thumb, and turning without letting go.
    const cap = g.scene.activeCamera.rotation.y,
      f = $("fire").getBoundingClientRect();
    doigt($("fire"), "pointerdown", f.left + 40, f.top + 40, 2);
    doigt($("fire"), "pointermove", f.left - 20, f.top + 40, 2);
    // The arm swings before the potato leaves the hand.
    let tir = 0;
    for (let i = 0; i < 15; i++) {
      g.pas(1 / 30);
      tir = Math.max(tir, g.shots.length);
    }
    const tourne = g.scene.activeCamera.rotation.y - cap;
    doigt($("fire"), "pointerup", f.left - 20, f.top + 40, 2);
    doigt(zone, "pointerup", 250, 150, 1);
    avancer(3);
    const arret = avancer(10);
    const touche = (el: string) => {
      const q = document.querySelector(el)!.getBoundingClientRect();
      return document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)?.closest("button")?.id;
    };
    return { centre, marche, course, court, tir, tourne, arret, dessus: ["#fire", "#jump", "#demitour", "#pause", "#ecranJeu"].map(touche) };
  });
  expect(r.centre[0]).toBeCloseTo(250, 0);
  expect(r.centre[1]).toBeCloseTo(250, 0);
  expect(r.marche).toBeGreaterThan(1.5);
  expect(r.court).toBe(true);
  expect(r.course).toBeGreaterThan(r.marche * 1.4);
  expect(r.tir).toBeGreaterThan(0);
  expect(r.tourne).toBeLessThan(-0.2);
  expect(r.arret).toBeLessThan(0.05);
  expect(r.dessus).toEqual(["fire", "jump", "demitour", "pause", "ecranJeu"]);
  // Leaving the full screen pauses the game, and the choice is remembered.
  await page.locator("#ecranJeu").tap();
  await expect(page.locator("#overlay")).toBeVisible();
  expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  await page.locator("#start").tap();
  await expect(page.locator("#overlay")).toBeHidden();
  expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  expect(errors).toEqual([]);
  await page.close();
});

test("Mobile : l’icône d’installation et ses images existent", async ({ page, request }) => {
  await page.goto("/");
  const m = await (await request.get("/manifest.webmanifest")).json();
  expect(m.display).toBe("fullscreen");
  for (const i of m.icons) expect((await request.get(i.src.replace("./", "/"))).ok()).toBe(true);
});

test("Mobile : le plein écran survit à tous les choix du menu", async ({ browser }) => {
  test.setTimeout(240000);
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Some browsers say "display-mode: fullscreen" as soon as a page is in full screen,
  // which must not be mistaken for a game installed on the home screen.
  await page.addInitScript(() => {
    const vrai = window.matchMedia.bind(window);
    window.matchMedia = (q: string) =>
      /display-mode/.test(q)
        ? ({ matches: !!window.top!.document.fullscreenElement, media: q } as MediaQueryList)
        : vrai(q);
  });
  const plein = () => page.evaluate(() => !!document.fullscreenElement);
  await page.goto("/?libre&carte=ferme");
  await page.locator("#ecran").tap();
  await expect.poll(plein).toBe(true);
  await page.locator('[data-id="difficile"]').tap();
  await page.locator("#aide > summary").tap();
  await page.locator("#quality").selectOption("low");
  await page.locator("#aide-visee").selectOption("0");
  await page.locator("#tir-auto").tap();
  await page.locator("#aide > summary").tap();
  expect(await plein()).toBe(true);
  // Another map, while the first one is still loading.
  await page.locator('#maps [data-id="cretes"]').tap();
  const f = page.frameLocator("#cadre");
  await expect(f.locator('#maps [data-id="cretes"]')).toHaveAttribute("aria-current", "page");
  expect(await plein()).toBe(true);
  await expect(page).toHaveURL(/carte=cretes/);
  await expect(f.locator('[data-id="difficile"]')).toHaveAttribute("aria-checked", "true");
  await expect(f.locator("#aide-visee")).toHaveValue("0");
  await expect(f.locator("#tir-auto")).not.toBeChecked();
  await expect(f.locator("#quality")).toHaveValue("low");
  await expect(f.locator("#ecran")).toHaveAttribute("aria-pressed", "true");
  await expect(f.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
  // The abandoned world never came to life behind.
  expect(await page.evaluate(() => [document.body.dataset.monde, (window as any).__game])).toEqual([undefined, undefined]);
  // And another one again, from a loaded world.
  await f.locator('#maps [data-id="scierie"]').tap();
  await expect(f.locator('#maps [data-id="scierie"]')).toHaveAttribute("aria-current", "page");
  await expect(page.locator("iframe")).toHaveCount(1);
  expect(await plein()).toBe(true);
  await f.locator("#start").tap();
  await expect(f.locator("#hud")).toBeVisible({ timeout: 90000 });
  await expect(f.locator("#overlay")).toBeHidden();
  expect(await plein()).toBe(true);
  // Left from inside the frame: the game pauses.
  await f.locator("#ecranJeu").tap({ timeout: 40000 });
  await expect.poll(plein).toBe(false);
  await expect(f.locator("#overlay")).toBeVisible();
  // Leaving a room starts the page afresh: same care.
  await page.reload();
  await page.locator("#ecran").tap();
  await expect.poll(plein).toBe(true);
  await page.locator("#ongletMulti").tap();
  await page.locator("#creer").tap();
  await page.locator("#leave").tap();
  await expect(f.locator("#start")).toHaveText("JOUER");
  expect(await plein()).toBe(true);
  expect(errors).toEqual([]);
  await page.close();
});

test("Menu en paysage : deux colonnes, tout sous la main sans défiler", async ({ browser }) => {
  for (const [width, height] of [
    [667, 331],
    [844, 390],
    [915, 360],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
    await p.route(/assets\/main-.*\.js$/, () => {});
    await p.goto("/?local=1");
    const deborde = () =>
      p.evaluate(() => {
        const o = document.querySelector("#overlay")!;
        return [o.scrollHeight - o.clientHeight, o.scrollWidth - o.clientWidth];
      });
    const boite = async (s: string) => {
      await expect(p.locator(s), s).toBeVisible();
      return (await p.locator(s).boundingBox())!;
    };
    /** On the right of the tabs, inside the screen, and large enough for a thumb. */
    const range = async (gauche: string, droite: string[]) => {
      const g = await boite(gauche),
        e = await boite("#ecran");
      for (const s of droite) {
        const b = await boite(s);
        expect(b.x).toBeGreaterThan(g.x + g.width);
        expect(b.y + b.height).toBeLessThanOrEqual(height);
        expect(b.height).toBeGreaterThanOrEqual(44);
        // The choices reach the edge of the screen, and the full screen button is out of their way.
        expect(b.x).toBeGreaterThan(e.x + e.width);
      }
    };
    await expect(p.locator("#start")).toBeVisible();
    expect(await deborde()).toEqual([0, 0]);
    await range("#onglets", ["#maps a:visible >> nth=2", "#niveaux button >> nth=2", "#start"]);
    await p.locator("#ongletMulti").tap();
    expect(await deborde()).toEqual([0, 0]);
    await range("#onglets", ["#join", "#pseudo", "#maps a:visible >> nth=2", "#creer"]);
    await p.locator("#creer").tap();
    await expect(p.locator("#salle li")).toHaveCount(1, { timeout: 20000 });
    expect(await deborde()).toEqual([0, 0]);
    await range("#sharing", ['[data-v="versus"]', "#niveaux button >> nth=2"]);
    await p.close();
  }
});
