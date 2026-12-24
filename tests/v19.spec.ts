import { test, expect } from "@playwright/test";
import { horsChamp, relatif } from "../src/alertes";
import { Commentateur, ENCHAINEMENT, repliques } from "../src/commentaires";
import { placer } from "../src/minicarte";

test("Commentaires : enchaînements, séries, et jamais deux fois la même blague de suite", () => {
  const c = new Commentateur();
  const dire = (t: number, f = {}) => c.elimination(t, { pv: 100, ...f })?.titre;
  expect(dire(10)).toBe("PREMIÈRE PATATE");
  // Two, three or four in a row: nothing to make a fuss about.
  for (const t of [12, 14, 16]) expect(dire(t)).toBeUndefined();
  expect(dire(18)).toBe("QUINTUPLÉ");
  for (const t of [20, 22, 24, 26]) expect(dire(t)).toBeUndefined();
  expect(dire(28)).toBe("CARNAGE ×10");
  // Too late: it starts again from one.
  expect(dire(28 + ENCHAINEMENT + 1)).toBeUndefined();
  // The counter runs as long as the next one falls in time, then goes out by itself.
  expect(c.serie(28 + ENCHAINEMENT + 2)).toBe(1);
  expect(c.serie(28 + 2 * ENCHAINEMENT + 2)).toBe(0);
  expect(dire(60)).toBeUndefined();
  expect(dire(80, { tete: true })).toBe("EN PLEINE TÊTE");
  expect(dire(100, { boss: true })).toBe("BOSS À TERRE");
  expect(dire(120, { pv: 12 })).toBe("MIRACULÉ");
  expect(dire(140, { pv: 12 })).toBeUndefined();
  // Without hurrying, there is no series, scratched or not.
  const e = new Commentateur();
  const lents = Array.from({ length: 30 }, (_, i) => e.elimination(i * 9, { pv: 100 })?.titre);
  expect(lents.flatMap((t, i) => (t ? [i + 1 + " " + t] : []))).toEqual(["1 PREMIÈRE PATATE"]);
  expect(e.serie(29 * 9)).toBe(1);
  // Every line of a theme is heard before any comes back.
  const n = repliques.defaite.length;
  expect(new Set(Array.from({ length: n }, () => c.phrase("defaite"))).size).toBe(n);
  // Whatever the length of the run, there is something to say.
  const d = new Commentateur();
  for (let i = 1; i <= 60; i++) {
    const a = d.elimination(i, { pv: 100 });
    if (a) expect(a.texte).toBeTruthy();
    expect(!!a).toBe(i === 1 || i % 5 === 0);
  }
});

test("Alertes et mini-carte : la bonne direction", () => {
  const nord = { x: 0, z: 0, cap: 0 };
  expect(relatif(nord, 5, 0)).toBeCloseTo(Math.PI / 2); // on the right
  expect(relatif({ ...nord, cap: Math.PI / 2 }, 5, 0)).toBeCloseTo(0);
  const s = horsChamp(
    nord,
    [
      { x: 0, z: 8 }, // in sight
      { x: 0, z: -6 },
      { x: 1, z: -8, urgent: true }, // same direction: one arrow for both
      { x: -9, z: 0 },
      { x: 0, z: -60 }, // far away
    ],
    0.6,
  );
  expect(s.map((q) => Math.round(q.loin))).toEqual([6, 9]);
  expect(s[0].urgent).toBe(true);
  // On the map, ahead is up and right is right, whatever the heading.
  expect(placer(nord, 0, 10).v).toBeLessThan(0);
  expect(placer(nord, 10, 0).u).toBeGreaterThan(0);
  const est = placer({ ...nord, cap: Math.PI / 2 }, 10, 0);
  expect(est.v).toBeLessThan(0);
  expect(est.u).toBeCloseTo(0);
  expect(placer(nord, 0, 500)).toMatchObject({ bord: true });
});

test("Mobile : tir automatique, arme gardée en main, danger signalé, demi-tour", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("tofaille.pleinEcran", "false"));
  await page.goto("/?libre&carte=ferme");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
  await page.locator("#start").tap();
  const r = await page.evaluate(() => {
    const g = (window as any).__game,
      $ = (i: string) => document.getElementById(i)!;
    g.engine.stopRenderLoop();
    g.vague([]);
    // A rival a little beside the reticle: no button is touched.
    const e = g.convoquer(0, 0, -21),
      p = g.position,
      cap = Math.atan2(e.root.position.x - p.x, e.root.position.z - p.z);
    e.attack = 99;
    g.viser(cap + 0.04, 0.02);
    const avant = e.hp;
    for (let i = 0; i < 90 && e.hp === avant; i++) {
      e.root.position.set(0, g.walk(0, -21), -21);
      g.pas(1 / 60);
    }
    const auto = e.hp < avant;
    // Behind: the arrow says so, and the button turns round.
    e.hp = 100;
    g.viser(cap + Math.PI, 0);
    g.pas(1 / 60);
    const fleche = [...document.querySelectorAll<HTMLElement>(".menace:not([hidden])")].map((q) => q.textContent);
    const bouton = $("demitour").classList.contains("alerte");
    g.demiTour();
    for (let i = 0; i < 30; i++) {
      e.root.position.set(0, g.walk(0, -21), -21);
      e.attack = 99;
      g.pas(1 / 60);
    }
    const face = Math.abs(Math.atan2(Math.sin(g.scene.activeCamera.rotation.y - cap), Math.cos(g.scene.activeCamera.rotation.y - cap)));
    // Struck: an arc towards the rival.
    e.root.position.set(p.x + 1, g.walk(p.x + 1, p.z), p.z);
    e.attack = 0.01;
    const pv = g.hp;
    for (let i = 0; i < 60 && g.hp === pv; i++) g.pas(1 / 60);
    g.pas(1 / 60);
    const coup = { pris: g.hp < pv, arcs: document.querySelectorAll(".coup:not([hidden])").length };
    // Five spread over time: nothing. Five in quick succession: health back.
    g.vague([]);
    g.hp = 50;
    for (let i = 0; i < 6; i++) {
      g.damageEnemy(g.convoquer(0, 0, -21), 999);
      g.vague([]);
      for (let k = 0; k < 6; k++) g.pas(1);
    }
    const lente = g.hp;
    g.hp = 50;
    for (let i = 0; i < 5; i++) g.damageEnemy(g.convoquer(0, 0, -21), 999);
    const prime = g.hp;
    // Nothing comes back by itself.
    g.vague([]);
    g.hp = 20;
    for (let i = 0; i < 500; i++) g.pas(1 / 30);
    return { auto, fleche, bouton, face, coup, lente, prime, souffle: g.hp };
  });
  expect(r.auto).toBe(true);
  expect(r.fleche).toHaveLength(1);
  expect(r.fleche[0]).toContain("DERRIÈRE");
  expect(r.bouton).toBe(true);
  expect(r.face).toBeLessThan(0.15);
  expect(r.coup).toEqual({ pris: true, arcs: 1 });
  expect(r.lente).toBe(50);
  expect(r.prime).toBe(75);
  expect(r.souffle).toBe(20);
  // Walking over a weapon fills the bag and leaves the hand alone.
  const avant = await page.locator("#weaponName").textContent();
  const pris = await page.evaluate(() => {
    const g = (window as any).__game;
    return g.ramasser(2);
  });
  expect(pris).toBeGreaterThan(0);
  await expect(page.locator("#weaponName")).toHaveText(avant!);
  await expect(page.locator(".slot.nouvelle")).toHaveAttribute("aria-label", /aucisson/);
  // Offered next to the thumb, rather than in the bar only.
  await expect(page.locator("#equiper")).toContainText("Saucisson");
  await page.locator("#equiper").tap();
  await expect(page.locator("#equiper")).toBeHidden();
  await expect(page.locator("#weaponName")).toContainText("aucisson");
  await expect(page.locator(".slot.nouvelle")).toHaveCount(0);
  expect(errors).toEqual([]);
  await page.close();
});

test("Mobile : la disposition « claw » ajoute un bouton de tir à gauche", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  await page.addInitScript(() => {
    localStorage.setItem("tofaille.pleinEcran", "false");
    localStorage.setItem("tofaille.tirAuto", "false");
  });
  await page.goto("/?libre&carte=ferme");
  await page.locator("#aide > summary").tap();
  await page.locator("#disposition").selectOption("claw");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
  await page.locator("#start").tap();
  await expect(page.locator("#fire2")).toBeVisible();
  const r = await page.evaluate(() => {
    const g = (window as any).__game,
      b = document.getElementById("fire2")!,
      q = b.getBoundingClientRect(),
      x = q.left + q.width / 2,
      y = q.top + q.height / 2;
    g.engine.stopRenderLoop();
    g.vague([]);
    b.setPointerCapture = () => {};
    const dessus = document.elementFromPoint(x, y)?.closest("button")?.id;
    const doigt = (t: string, id: number) =>
      b.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true }));
    doigt("pointerdown", 5);
    let tirs = 0;
    for (let i = 0; i < 40; i++) {
      g.pas(1 / 30);
      tirs = Math.max(tirs, g.shots.length);
    }
    // The other thumb lets go of the stick: the fire goes on.
    document.getElementById("movezone")!.dispatchEvent(
      new PointerEvent("pointerup", { pointerId: 9, pointerType: "touch", bubbles: true }),
    );
    const tenu = g.appuye;
    doigt("pointerup", 5);
    return { dessus, tirs, tenu, lache: g.appuye };
  });
  expect(r.dessus).toBe("fire2");
  expect(r.tirs).toBeGreaterThan(0);
  expect([r.tenu, r.lache]).toEqual([true, false]);
  await page.close();
});
