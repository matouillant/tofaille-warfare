import { test, expect, type Page } from "@playwright/test";

const pret = (p: Page) => expect(p.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 110000 });

for (const [nom, width, height] of [
  ["paysage", 915, 412],
  ["portrait", 412, 915],
] as const)
  test("Téléphone, " + nom + " : chaque arme se choisit du doigt, sans réveiller le joystick", async ({ browser }) => {
    const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
    await p.addInitScript(() => localStorage.setItem("tofaille.pleinEcran", "false"));
    await p.goto("/?libre&carte=ferme");
    await pret(p);
    await p.locator("#start").tap();
    const garnir = (w: number) =>
      p.evaluate((w) => {
        const g = (window as any).__game;
        g.vague([]);
        g.hp = 100;
        for (let i = 1; i < 8; i++) g.ammo[i] = 5;
        g.selectWeapon(w);
      }, w);
    // From the bacon, and from everything else.
    for (const depart of [5, 0]) {
      for (let i = 0; i < 8; i++) {
        await garnir(depart);
        const b = (await p.locator("#inventory .slot").nth(i).boundingBox())!,
          x = b.x + b.width / 2;
        // Right in the middle, then a little too high, as thumbs do.
        await p.touchscreen.tap(x, i % 2 ? b.y + b.height / 2 : b.y + 3);
        await expect.poll(() => p.evaluate(() => (window as any).__game.weapon), { timeout: 5000 }).toBe(i);
        expect(await p.locator("#joystick.tenu").count()).toBe(0);
      }
    }
    // Chosen in the middle of a throw: it comes right after it.
    await garnir(5);
    const apres = await p.evaluate(() => {
      const g = (window as any).__game;
      g.engine.stopRenderLoop();
      for (let i = 0; i < 40; i++) g.pas(1 / 30);
      g.fire();
      g.selectWeapon(3);
      const pendant = g.weapon;
      for (let i = 0; i < 30; i++) g.pas(1 / 30);
      return [pendant, g.weapon];
    });
    expect(apres).toEqual([5, 3]);
  });

test("Bâtiments : jamais écartés de l’image alors qu’ils sont en vue", async ({ browser }) => {
  test.setTimeout(300000);
  for (const carte of ["ferme", "scierie", "cretes"]) {
    // A phone: that is where the models are lightened.
    const p = await browser.newPage({ viewport: { width: 640, height: 300 }, isMobile: true, hasTouch: true });
    await p.goto("/?libre&carte=" + carte);
    await pret(p);
    const faux = await p.evaluate(() => {
      const s = (window as any).__game.scene,
        l: string[] = [];
      for (const m of s.meshes) {
        if (!/ · |Barrière/.test(m.name) || !m.isVisible || m.doNotSyncBoundingInfo) continue;
        const P = (m.sourceMesh ?? m).getVerticesData("position"),
          w = m.computeWorldMatrix(true).m,
          { minimumWorld: a, maximumWorld: b } = m.getBoundingInfo().boundingBox;
        for (let i = 0; i < P.length; i += 9) {
          const q = [0, 1, 2].map((k) => P[i] * w[k] + P[i + 1] * w[4 + k] + P[i + 2] * w[8 + k] + w[12 + k]);
          if ([a.x, a.y, a.z].some((v, k) => q[k] < v - 0.05) || [b.x, b.y, b.z].some((v, k) => q[k] > v + 0.05)) {
            l.push(m.name);
            break;
          }
        }
      }
      return l;
    });
    expect(faux, carte).toEqual([]);
    await p.close();
  }
});

test("Murs : personne ne les traverse, ni la tête ni la roue avant", async ({ page }) => {
  test.setTimeout(400000);
  for (const carte of ["ferme", "scierie", "cretes"]) {
    await page.goto("/?libre&carte=" + carte);
    await pret(page);
    await page.locator("#start").click();
    const r = await page.evaluate(() => {
      const g = (window as any).__game,
        V = g.position.constructor,
        cam = g.scene.activeCamera,
        nez: Record<number, number> = { 3: 0.5, 6: 0.65, 8: 0.65, 9: 0.45, 10: 0.55 };
      g.engine.stopRenderLoop();
      const traverses: any[] = [];
      let tours = 0,
        enfonces = 0,
        graine = 1;
      for (const [px, pz] of [[0, -7], [0, 10], [9, 9], [-9, 9], [-14, 4], [6, -12]]) {
        if (g.bloque(px, pz, 0.4)) continue;
        g.vague([]);
        for (let n = 0; n < 9; ) {
          const a = graine++ * 2.399,
            d = 8 + (graine % 7) * 1.5,
            x = px + Math.sin(a) * d,
            z = pz + Math.cos(a) * d;
          if (g.bloque(x, z, 0.9)) continue;
          const e = n ? g.convoquer(g.population[n % g.population.length], x, z) : g.convoquer(1, x, z, true);
          e.hp = e.pvMax = 1e6;
          n++;
        }
        for (let k = 0; k < 200; k++) {
          g.hp = 1e6;
          cam.position.set(px, g.walk(px, pz) + 1.68, pz);
          const avant = new Map(g.enemyList.map((e: any) => [e, e.root.position.clone()]));
          // Twenty pictures a second: long steps, the worst case.
          g.pas(1 / 20);
          for (const e of g.enemyList) {
            const q: any = avant.get(e),
              p = e.root.position;
            if (!q || e.vol) continue;
            tours++;
            const h = Math.max(q.y, p.y) + 0.75;
            if (V.Distance(q, p) > 1e-3 && g.wallHit(new V(q.x, h, q.z), new V(p.x, h, p.z)) !== Infinity)
              traverses.push([e.kind, p.x, p.z]);
            const n = nez[e.kind];
            if (n && !e.bond && g.bloque(p.x + Math.sin(e.root.rotation.y) * n, p.z + Math.cos(e.root.rotation.y) * n, 0)) enfonces++;
          }
        }
      }
      return { traverses, part: enfonces / tours };
    });
    expect(r.traverses, carte).toEqual([]);
    // Turning next to a wall, for an instant at most.
    expect(r.part, carte).toBeLessThan(0.01);
  }
});

test("Crêtes : cairns, balises et rochers arrêtent aussi ceux qui marchent", async ({ page }) => {
  for (const carte of ["cretes", "col"]) {
    await page.goto("/?libre&carte=" + carte);
    await pret(page);
    const libres = await page.evaluate(() => {
      const g = (window as any).__game;
      return g.solides
        .map((s: any) => [(s.min.x + s.max.x) / 2, (s.min.z + s.max.z) / 2, s.min.y, s.max.y])
        .filter(([x, z, a, b]: number[]) => Math.hypot(x, z) < 60 && a < g.walk(x, z) + 1.2 && b > g.walk(x, z) + 0.55 && !g.bloque(x, z, 0.2)).length;
    });
    expect(libres, carte).toBe(0);
  }
});
