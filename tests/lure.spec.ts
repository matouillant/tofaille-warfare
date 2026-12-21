import { test, expect } from "@playwright/test";
test("Nouveaux départs, végétation et lard jeté à l’opposé du joueur", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?carte=ferme");
  await expect(page.locator("#start")).toBeEnabled({ timeout: 60000 });
  await page.locator("#start").click();
  const diff = await page.evaluate(() => {
    const g = (window as any).__game;
    const homes = () => g.supplies.map((s: any) => s.home.clone());
    const old = homes(),
      first = g.enemyList[0].root.position.clone();
    g.reset();
    const v = (x: number, y: number, z: number) => g.position.set(x, y, z);
    const e = g.enemyList[0],
      change = e.root.position.subtract(first).length();
    g.enemyList.forEach((e: any, i: number) =>
      e.root.position.set(24 + i, 0, -12),
    );
    e.root.position.set(0, 0, -3);
    g.zone(v(0, 0.1, 5), 5);
    return [
      change,
      homes().filter((p: any, i: number) => p.subtract(old[i]).length() > 0.01)
        .length,
      ...["Herbier", "Fourré", "Porc vosgien", "Visage sculpté"].map(
        (n) => g.scene.meshes.filter((m: any) => m.name === n).length,
      ),
    ];
  });
  for (const [i, label] of [
    "départ",
    "butin",
    "herbier",
    "fourré",
    "porc",
    "visage",
  ].entries()) {
    expect(diff[i], label).toBeGreaterThan(0);
  }
  await expect(page.locator("#bait")).toContainText("1 attiré");
  const z = () =>
    page.evaluate(() => (window as any).__game.enemyList[0].root.position.z);
  await expect.poll(z, { timeout: 13000 }).toBeGreaterThan(-2);
  await page.screenshot({ path: "/tmp/lure.jpg" });
  await page.evaluate(() => {
    (window as any).__game.zones[0].time = 0.01;
  });
  await expect(page.locator("#bait")).toHaveText("");
  const before = await z();
  await expect.poll(z, { timeout: 13000 }).toBeLessThan(before - 0.4);
  expect(errors).toEqual([]);
});
