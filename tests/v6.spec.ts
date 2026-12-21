import { test, expect } from "@playwright/test";
test("Munster cumulatif, soin, chamois, hache, noyau et pastille à retardement", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?carte=ferme");
  await page.locator("#start").click({ timeout: 60000 });
  const stats = await page.evaluate(() => {
    const g = (window as any).__game,
      c = g.scene.activeCamera.position;
    const v = (x: number, y: number, z: number) => g.position.set(x, y, z);
    g.enemyList.forEach((e: any, i: number) =>
      e.root.position.set(26 + i, 0, -12),
    );
    const rival = g.enemyList[0];
    rival.root.position.set(0, 0, -5);
    g.zone(v(0, 0.1, -7), 3);
    const life = [g.hp, rival.hp];
    g.poison(1);
    life.push(g.hp, rival.hp);
    g.poison(1);
    life.push(g.hp, rival.hp);
    c.z = -16;
    g.poison(0.1);
    c.z = -7;
    g.poison(1);
    life.push(g.hp);
    g.damagePlayer(25);
    const get = (w: number) => {
      c.copyFrom(g.supplies.find((s: any) => s.w === w).root.position);
      c.y = 1.68;
      g.gather();
    };
    get(8);
    life.push(g.hp);
    get(6);
    life.push(g.weapon);
    get(7);
    life.push(g.weapon);
    c.set(0, 1.68, -7);
    g.zones[0].time = 0.001;
    rival.root.position.set(25, 0, 20);
    const goat = g.enemyList.find((e: any) => e.kind === 3),
      axe = g.enemyList.find((e: any) => e.kind === 2);
    goat.root.position.set(-1, 0, -3);
    axe.root.position.set(1, 0, -3);
    goat.charge = 8;
    return life;
  });
  expect(stats).toEqual([100, 43, 95, 38, 87, 30, 82, 92, 6, 7]);
  await page.screenshot({ path: "/tmp/v6.jpg" });
  const offsets = await page.evaluate(() => {
    const g = (window as any).__game;
    const values: number[] = [];
    for (const e of g.enemyList.filter((e: any) => e.kind === 2)) {
      const wrist = e.root
        .getDescendants()
        .find((node: any) => node.name === "Bip01 R Hand");
      const handle = e.parts.find((m: any) => m.name.startsWith("Hache"));
      values.push(
        handle
          .getBoundingInfo()
          .boundingBox.centerWorld
          .subtract(wrist.getAbsolutePosition())
          .length(),
      );
    }
    return values;
  });
  // The haft is 80 cm long and gripped a third of the way up.
  expect(Math.min(...offsets)).toBeGreaterThan(0.08);
  expect(Math.max(...offsets)).toBeLessThan(0.36);
  await page.keyboard.press("v");
  await expect(page.locator("#scope")).toBeVisible();
  await page.keyboard.press("v");
  await expect(page.locator("#scope")).toBeHidden();
  const before = await page.evaluate(() => {
    const g = (window as any).__game;
    const v = (x: number, y: number, z: number) => g.position.set(x, y, z);
    const goat = g.enemyList.find((e: any) => e.kind === 3),
      axe = g.enemyList.find((e: any) => e.kind === 2);
    goat.root.position.set(0, 0, -2);
    g.createProjectile(7, v(0, 0.8, -7), v(0, 0, 1));
    g.advance(g.shots.at(-1), 0.05);
    axe.root.position.set(0, 0, -3);
    g.selectWeapon(6);
    g.zone(v(0, 0.1, -3), 6);
    return [g.enemies, axe.hp, g.zones.at(-1).time];
  });
  expect(before).toEqual([6, 140, 1.2]);
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (window as any).__game.enemyList.find((e: any) => e.kind === 2).hp,
        ),
      { timeout: 18000 },
    )
    .toBe(5);
  expect(errors).toEqual([]);
});
