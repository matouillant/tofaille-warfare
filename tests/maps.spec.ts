import { test, expect } from "@playwright/test";
for (const id of ["cretes", "scierie", "ferme"])
  test(id + " • carte, terrain, couvre-chefs et butin", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width: 960, height: 540 });
    await page.goto("/?carte=" + id);
    await expect(page.locator("#maps a")).toHaveCount(3);
    await expect(page.locator("#maps [aria-current]")).toHaveAttribute(
      "data-id",
      id,
    );
    await expect(page.locator("#start")).toBeEnabled({ timeout: 60000 });
    await page.screenshot({ path: "/tmp/menu-" + id + ".jpg" });
    await page.locator("#start").click();
    const result = await page.evaluate(() => {
      const g = (window as any).__game;
      return [
        g.level.id,
        g.scene.meshes.filter((m: any) => m.name === "Chapeau vosgien_primitive0").length,
        g.supplies.every(
          (s: any) =>
            Math.abs(
              s.root.position.y - g.walk(s.root.position.x, s.root.position.z),
            ) < 0.01,
        ),
        g.walk(0, 27) - g.walk(0, -7),
        g.walk(0, 4) - g.walk(4, 4),
      ];
    });
    expect(result.slice(0, 3)).toEqual([id, 2, true]);
    expect(
      await page.evaluate(() => {
        const g = (window as any).__game;
        return [
          g.enemyList.filter((e: any) => e.kind === 2).length,
          g.enemyList.filter((e: any) => e.kind === 3).length,
          ...[6, 7, 8].map(
            (w) => g.supplies.filter((s: any) => s.w === w).length,
          ),
        ];
      }),
    ).toEqual([2, 1, 1, 1, 3]);
    if (id === "cretes") expect(result[3]).toBeGreaterThan(15);
    if (id === "scierie") expect(result[4]).toBeGreaterThan(0.9);
    await page.waitForTimeout(500);
    await page.screenshot({ path: "/tmp/game-" + id + ".jpg" });
    if (id === "cretes") {
      const y = () => page.evaluate(() => (window as any).__game.position.y);
      const initial = await y();
      await page.keyboard.down("z");
      await expect.poll(y, { timeout: 10000 }).toBeGreaterThan(initial + 0.65);
      await page.keyboard.up("z");
      await page.keyboard.down("s");
      await expect.poll(y, { timeout: 10000 }).toBeLessThan(initial + 0.3);
      await page.keyboard.up("s");
      await page.evaluate(() => {
        const g = (window as any).__game;
        g.scene.activeCamera.position.set(0, g.walk(0, 28) + 1.68, 28);
      });
      await page.waitForTimeout(300);
      await page.screenshot({ path: "/tmp/col.jpg" });
    }
    if (id === "scierie") {
      await page.evaluate(() => {
        const g = (window as any).__game;
        g.scene.activeCamera.position.set(0, 1.68, -1.7);
      });
      await page.keyboard.down("z");
      await expect
        .poll(() => page.evaluate(() => (window as any).__game.position.z), {
          timeout: 22000,
        })
        .toBeGreaterThan(9.4);
      await page.keyboard.up("z");
    }
    if (id === "ferme") {
      await page.evaluate(() => {
        const g = (window as any).__game;
        g.engine.setHardwareScalingLevel(1);
        g.enemyList[0].root.position.set(-0.42, 0, -5.27);
      });
      await page.waitForTimeout(400);
      await page.screenshot({ path: "/tmp/hat4.jpg" });
    }
    await page.keyboard.press("Escape");
    await expect(page.locator("#maps")).toBeVisible();
    expect(errors).toEqual([]);
  });
