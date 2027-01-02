import { test, expect } from "@playwright/test";
import { Vector3 } from "@babylonjs/core";
import { body, entry, floorHit } from "../src/contacts";
test("Balayage rapide, tête, jambes, raté, sol et mur avant cible", () => {
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z),
    o = v(0, 0, 10);
  for (const h of [0.1, 1, 1.8]) {
    const a = v(0, h, 0),
      b = v(0, h, 25);
    const t = body(a, b, o, 0.1);
    expect(t).toBeLessThan(1);
    expect(
      entry(a, b, { min: v(-1, 0, 4), max: v(1, 2, 4.01) }, 0.11),
    ).toBeLessThan(t);
  }
  expect(body(v(0.9, 1, 0), v(0.9, 1, 25), o, 0.1)).toBe(Infinity);
  expect(floorHit(v(0, 2, 0), v(0, -2, 8), 0, () => 0)).toBeCloseTo(0.5);
});
test("Partie, contacts, ressources, armes et vagues", async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
  await expect(page.locator("#renderer")).toContainText("Havok");
  await page.locator("#start").click();
  await expect(page.locator(".locked")).toHaveCount(7);
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.vague([1, 0, 0, 0, 0]);
    // The target must not step aside while a slow machine handles the click.
    const e = g.enemyList[0];
    e.hp = 300;
    const pose = g.scene.onBeforeRenderObservable.add(() => {
      if (e.hp < 300) g.scene.onBeforeRenderObservable.remove(pose);
      e.root.position.set(0, 0, -2);
    });
  });
  await page.mouse.click(640, 360);
  // Eye level is face level: 27 becomes 59.
  await expect(page.locator("#result")).toContainText("TÊTE ! −59 PV", {
    timeout: 20000,
  });
  await page.keyboard.press("6");
  await expect(page.locator("#guide")).toContainText("Cochon");
  await page.screenshot({ path: "/tmp/v3.jpg" });
  const result = await page.evaluate(() => {
    const g = (window as any).__game,
      c = g.scene.activeCamera.position;
    const v = (x: number, y: number, z: number) => c.clone().set(x, y, z);
    const shoot = (a: any, b: any) => {
      g.createProjectile(0, a, b.subtract(a).normalize());
      g.advance(g.shots.at(-1), a.subtract(b).length() / 30);
    };
    g.enemyList.forEach((e: any, i: number) =>
      e.root.position.set(20 + i, 0, 20),
    );
    const e = g.enemyList[0],
      hp = e.hp;
    e.root.position.set(3, 0, 8.5);
    shoot(v(3, 1.3, 5), v(3, 1.3, 9));
    const wall = hp - e.hp;
    e.root.position.set(0, 0, 8.5);
    shoot(v(0, 1.3, 5), v(0, 1.3, 9));
    const door = hp - e.hp;
    const pig = g.supplies.find((s: any) => s.hp),
      p = pig.root.position;
    for (let i = 0; i < 2; i++)
      // From close by: its place is drawn at random, and something may stand further off.
      shoot(p.add(v(0, 0.5, -1.1)), p.add(v(0, 0.5, 1)));
    c.copyFrom(p);
    c.y = 1.68;
    // Run a pickup tick even when a software GPU takes seconds per frame.
    g.pas(1 / 60);
    return [wall, door, pig.hp];
  });
  expect(result).toEqual([0, 27, 0]);
  // In the bag, ready to be taken in hand, and not in hand yet.
  await expect(page.locator(".slot.nouvelle")).toContainText("Lard");
  await expect(page.locator("#weaponName")).toHaveText("Lance-patates");
  for (const w of [4, 2, 3, 1]) {
    await page.evaluate((w) => {
      const g = (window as any).__game;
      const p = g.supplies.find((s: any) => s.w === w).root.position;
      g.scene.activeCamera.position.copyFrom(p);
      g.scene.activeCamera.position.y = 1.68;
      g.pas(1 / 60);
    }, w);
    await expect
      .poll(() => page.evaluate((w) => (window as any).__game.munitions[w], w))
      .toBeGreaterThan(0);
    expect(await page.evaluate(() => (window as any).__game.weapon)).toBe(0);
  }
  await page.keyboard.press("2");
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.scene.activeCamera.position.set(0, 1.68, -7);
  });
  await expect(page.locator("#landing")).toBeVisible();
  await page.mouse.click(640, 360);
  await expect(page.locator("#ammoCount")).toHaveText("7");
  await page.evaluate(() => {
    const g = (window as any).__game;
    // Simulate the flight independently of GPU throughput.
    for (let i = 0; i < 180 && !g.zones.length; i++) g.pas(1 / 60);
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).__game.zones.length), {
      timeout: 15000,
    })
    .toBeGreaterThan(0);
  await page.evaluate(() => {
    const g = (window as any).__game;
    for (const e of [...g.enemyList]) g.damageEnemy(e, 10000);
    for (let i = 0; i < 90 && g.active; i++) g.pas(1 / 60);
  });
  await expect(page.locator("#talents button")).toHaveCount(3, {timeout: 30000});
  await page.locator("#talents button").first().click();
  await expect
    .poll(() => page.evaluate(() => (window as any).__game.wave), {
      timeout: 30000,
    })
    .toBe(2);
  expect(
    await page.evaluate(() => {
      const g = (window as any).__game;
      return [g.restants, g.convoquer(0, 30, 0).hp];
    }),
  ).toEqual([7, 61]);
  await page.keyboard.press("g");
  await expect(page.locator("#book button")).toHaveCount(8);
  await page.locator("#restart").click();
  await expect(page.locator(".locked")).toHaveCount(7);
  expect(errors).toEqual([]);
});
test("Mobile tactile et inventaire portrait", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  // A full-screen window cannot be resized; mobile.spec.ts tests the full screen itself.
  await page.addInitScript(() => localStorage.setItem("tofaille.pleinEcran", "false"));
  await page.goto("http://127.0.0.1:4173");
  await page.locator("#start").tap({ timeout: 90000 });
  // The bar only holds what is in the bag; a trail is followed from the guide.
  await expect(page.locator(".slot:visible")).toHaveCount(1, { timeout: 90000 });
  await page.locator("#pause").tap();
  await page.locator("#aide > summary").tap();
  await page.locator("#manual > summary").tap();
  await page.locator('#book [data-w="3"]').tap();
  await expect(page.locator("#guide")).toContainText("Munster");
  await page.locator("#fire").tap();
  await page.screenshot({ path: "/tmp/mobile3.jpg" });
  await page.setViewportSize({ width: 390, height: 844 });
  const info = await page.locator("#inventory").boundingBox();
  expect(info!.x + info!.width).toBeLessThanOrEqual(390);
  await page.close();
});
