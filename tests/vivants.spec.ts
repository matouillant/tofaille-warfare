import { test, expect } from "@playwright/test";
test("Allures, coups, chutes et corps retirés", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?libre&carte=cretes");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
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

test("Appuis sur la pente et dossard 24", async ({ page }) => {
  await page.goto("/?libre&carte=cretes");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
  const r = await page.evaluate(() => {
    const g = (window as any).__game;
    g.engine.stopRenderLoop();
    (document.querySelector("#quality") as HTMLSelectElement).value = "low";
    (document.querySelector("#start") as HTMLElement).click();
    g.vague([]);
    const v = (x: number, y: number, z: number) => g.position.set(x, y, z);
    // Height of the front and rear supports above the ground, whatever the heading.
    let ecart = 0,
      penche = 0;
    for (const [kind, d] of [[3, 0.45], [6, 0.62], [8, 0.64], [9, 0.33]])
      for (let cap = 0; cap < 6; cap++) {
        const e = g.convoquer(kind, 10, 14);
        e.root.rotation.y = cap;
        for (let i = 0; i < 60; i++) e.corps.animer(1 / 60, g.walk);
        const m = e.root.computeWorldMatrix(true),
          o = e.root.position;
        for (const s of [-1, 1]) {
          const dir = v(0, 0, s * d).constructor.TransformNormal(v(0, 0, s * d), m);
          ecart = Math.max(ecart, Math.abs(o.y + dir.y - g.walk(o.x + dir.x, o.z + dir.z)));
        }
        penche = Math.max(penche, Math.abs(e.root.rotation.x));
        g.damageEnemy(e, 1e5);
      }
    // The head of a stag facing uphill is hit where it is drawn.
    const c = g.convoquer(8, 10, 14),
      o = c.root.position;
    c.root.rotation.y = Math.atan2(
      g.walk(o.x + 0.5, o.z) - g.walk(o.x - 0.5, o.z),
      g.walk(o.x, o.z + 0.5) - g.walk(o.x, o.z - 0.5),
    );
    for (let i = 0; i < 60; i++) c.corps.animer(1 / 60, g.walk);
    const m = c.root.computeWorldMatrix(true),
      T = v(0, 0, 0).constructor;
    const tete = g.percuter(
      T.TransformCoordinates(v(-3, 1.75, 1.1), m),
      T.TransformCoordinates(v(3, 1.75, 1.1), m),
      c,
      0.05,
    ).partie;
    g.vague([5, 5, 5]);
    return { ecart, penche, tete, coureurs: g.enemyList.map((e: any) => e.corps.espece) };
  });
  expect(r.penche).toBeGreaterThan(0.25);
  expect(r.ecart).toBeLessThan(0.08);
  expect(r.tete).toBe("tete");
  expect(r.coureurs).toEqual(["dossard24", "traileur", "traileur"]);
});

test("Horizon droit après une secousse", async ({ page }) => {
  await page.goto("/?libre&carte=cretes");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
  const r = await page.evaluate(() => {
    const g = (window as any).__game;
    g.engine.stopRenderLoop();
    (document.querySelector("#quality") as HTMLSelectElement).value = "low";
    (document.querySelector("#start") as HTMLElement).click();
    g.vague([]);
    const cam = g.scene.activeCamera;
    const souris = (dx: number, dy: number) =>
      document.dispatchEvent(
        new MouseEvent("mousemove", { movementX: dx, movementY: dy, buttons: 1 }),
      );
    // Height of the camera's right-hand axis: zero when the horizon is level.
    const devers = () => {
      g.pas(1 / 60);
      const m = cam.getViewMatrix(true).m;
      return Math.abs(m[4]);
    };
    // A blow while looking down, then a full turn once everything is calm.
    for (let i = 0; i < 4; i++) souris(0, 80);
    g.effets.secousse = 1;
    let secoue = 0;
    for (let i = 0; i < 90; i++) {
      secoue = Math.max(secoue, devers());
      g.effets.secousse = Math.max(0, g.effets.secousse - 1.9 / 60);
    }
    const lacet = cam.rotation.y;
    let calme = 0;
    for (let i = 0; i < 40; i++) {
      souris(60, i < 20 ? -10 : 5);
      calme = Math.max(calme, devers());
    }
    return { secoue, calme, tangage: cam.rotation.x, tour: Math.abs(cam.rotation.y - lacet) };
  });
  expect(r.tour).toBeGreaterThan(2);
  expect(r.secoue).toBeGreaterThan(0.01);
  expect(r.calme).toBeLessThan(1e-4);
});

for (const [carte, lieux] of [
  // Behind the fence, in the farm, far beyond the clearing.
  ["ferme", [[13, 12], [3, 13.6], [34, 110], [-102, 110]]],
  ["scierie", [[-10, 10], [9, 13], [112, 26], [-19, -8]]],
  ["cretes", [[27, -21], [27, -29], [-34, -110], [23, 17]]],
] as const)
  test("Les rivaux rejoignent toujours le joueur : " + carte, async ({ page }) => {
    await page.goto("/?libre&carte=" + carte);
    await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
    const perdus = await page.evaluate((lieux) => {
      const g = (window as any).__game;
      g.engine.stopRenderLoop();
      (document.querySelector("#quality") as HTMLSelectElement).value = "low";
      (document.querySelector("#start") as HTMLElement).click();
      const cam = g.scene.activeCamera,
        out: string[] = [];
      const departs = [[0, -55], [0, 55], [-31, 13], [30, -20], [10, 5], [25, 40]];
      for (const [x, z] of lieux) {
        cam.position.set(x, g.walk(x, z) + 1.68, z);
        g.vague([]);
        const es = departs.map(([a, b], i) =>
          g.convoquer(g.population[i % g.population.length], a, b),
        );
        const pres = es.map(() => Infinity);
        for (let t = 0; t < 45 + Math.hypot(x, z) / 2; t += 1 / 12) {
          g.hp = 1e6;
          for (const e of es) e.attack = 9;
          g.pas(1 / 12);
          es.forEach((e: any, i: number) => {
            const p = e.root.position;
            pres[i] = Math.min(pres[i], Math.hypot(p.x - cam.position.x, p.z - cam.position.z));
          });
          if (Math.max(...pres) < 4) break;
        }
        pres.forEach((d, i) => d >= 4 && out.push([x, z, es[i].kind, d.toFixed(1)].join(" ")));
      }
      return out;
    }, lieux as any);
    expect(perdus).toEqual([]);
  });
