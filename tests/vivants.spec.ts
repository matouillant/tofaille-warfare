import { test, expect } from "@playwright/test";
test("Allures, coups, chutes et corps retirés", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?carte=cretes");
  await expect(page.locator("#start")).toBeEnabled({ timeout: 60000 });
  const seen = await page.evaluate(() => {
    const g = (window as any).__game;
    g.engine.stopRenderLoop();
    (document.querySelector("#quality") as HTMLSelectElement).value = "low";
    (document.querySelector("#start") as HTMLElement).click();
    g.scene.animationsEnabled = true;
    // Nobody else may walk in while the nodes are counted.
    g.vague([]);
    const playing = (e: any) => e.corps.clip;
    const out: any = { clips: [] };
    const first = [0, 5, 8, 3].map((k, i) => g.convoquer(k, 10 + i * 2, 0));
    // Rest, walk, run: the clip follows the ground covered.
    for (const speed of [0, 1.2, 4])
      for (const e of first) {
        for (let i = 0; i < 60; i++) {
          e.root.position.x += speed / 60;
          e.corps.animer(1 / 60);
        }
        out.clips.push(playing(e));
      }
    first[2].corps.agir("attaque");
    out.clips.push(playing(first[2]));
    const nodes = g.scene.transformNodes.length,
      count = g.enemies;
    g.damageEnemy(first[2], 10000);
    out.left = count - g.enemies;
    out.lying = first[2].corps.mort;
    // Seven seconds later the body is gone, with its skeleton.
    for (let i = 0; i < 80; i++) {
      g.scene.activeCamera.position.set(200, 1.7, 200);
      g.pas(0.1);
    }
    out.freed = g.scene.transformNodes.length < nodes;
    out.disposed = first[2].root.isDisposed();
    return out;
  });
  expect(seen.clips).toEqual([
    ...["attente", "attente", "attente", "attente"],
    ...["marche", "marche", "marche", "marche"],
    ...["course", "course", "trot", "trot"],
    "attaque",
  ]);
  expect(seen.left).toBe(1);
  expect(seen.lying).toBe(true);
  expect(seen.freed).toBe(true);
  expect(seen.disposed).toBe(true);
  expect(errors).toEqual([]);
});
