import { test, expect } from "@playwright/test";
import communes from "../src/communes.json" with { type: "json" };

for (const carte of ["cour", "bief", "col", "ferme", "scierie", "cretes"])
  test("Toutes les armes, jamais au même endroit : " + carte, async ({ page }) => {
    await page.goto("/?libre&carte=" + carte);
    await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
    const r = await page.evaluate(() => {
      const g = (window as any).__game;
      g.engine.stopRenderLoop();
      (document.querySelector("#start") as HTMLElement).click();
      const parties: any[] = [];
      let perdus = 0,
        serres = 0;
      for (let n = 0; n < 60; n++) {
        g.reset();
        const armes = g.supplies.filter((s: any) => s.w !== 8),
          c = g.scene.activeCamera.position;
        g.champs[0].tout(c.x, c.z);
        for (const s of armes) {
          // One can walk there from the start, and take it.
          const p = g.scene.activeCamera.position,
            depart = p.clone();
          g.munitions[s.w] = 0;
          p.copyFrom(s.root.position);
          p.y = g.walk(p.x, p.z) + 1.68;
          g.gather();
          if (s.w !== 5 && !s.ready) perdus++; // a pig has to be knocked out first
          p.copyFrom(depart);
          if (!Number.isFinite(g.champs[0].distance(s.home.x, s.home.z))) perdus++;
          if (armes.some((o: any) => o !== s && Math.hypot(o.home.x - s.home.x, o.home.z - s.home.z) < 2.7)) serres++;
        }
        parties.push(armes.map((s: any) => [s.w, s.home.x, s.home.z]));
      }
      // Taken, then back somewhere else.
      const s = g.supplies.find((q: any) => q.w === 1),
        avant = s.home.clone();
      g.vague([]);
      g.munitions[1] = 0;
      g.ramasser(1);
      for (let i = 0; i < 270; i++) g.pas(0.1);
      return { parties, perdus, serres, retour: Math.hypot(s.home.x - avant.x, s.home.z - avant.z), la: !s.ready };
    });
    for (const p of r.parties) expect([...new Set(p.map((q: number[]) => q[0]))].sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(r.perdus).toBe(0);
    expect(r.serres).toBe(0);
    // The rifle is not found twice in the same corner of the map.
    const fusils = r.parties.map((p) => p.find((q: number[]) => q[0] === 7)),
      etendue = (i: number) => Math.max(...fusils.map((q) => q[i])) - Math.min(...fusils.map((q) => q[i]));
    expect(etendue(1) + etendue(2)).toBeGreaterThan(25);
    expect(new Set(fusils.map((q) => q[1].toFixed(1) + q[2].toFixed(1))).size).toBeGreaterThan(50);
    expect(r.la).toBe(true);
    expect(r.retour).toBeGreaterThan(5);
  });

test("Répliques communes : tous les ennemis humains, à l’attaque seulement", async ({ page }) => {
  await page.addInitScript(() => {
    const depart = AudioBufferSourceNode.prototype.start;
    const prises: number[][] = ((window as any).prises = []);
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (args.length === 3) prises.push([Math.round(this.buffer!.duration), Math.round(args[1]! * 1000)]);
      return depart.apply(this, args);
    };
  });
  await page.goto("/?libre&carte=ferme");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
  // Each line where expected in the bank, silence in between.
  const niveaux = await page.evaluate(async (reperes) => {
    const c = new OfflineAudioContext(1, 1, 24000),
      b = await c.decodeAudioData(await (await fetch("./assets/sons/voix21_communes.mp3")).arrayBuffer()),
      x = b.getChannelData(0),
      force = (de: number, a: number) => {
        let s = 0;
        for (let k = Math.round(de * 24); k < a * 24; k++) s += x[k] ** 2;
        return Math.sqrt(s / ((a - de) * 24));
      };
    return reperes.map(([d, l]) => [force(d - 90, d - 15), force(d, d + l), force(d + l + 15, d + l + 90)]);
  }, Object.values(communes));
  expect(niveaux).toHaveLength(6);
  for (const [avant, dit, apres] of niveaux) {
    expect(avant).toBeLessThan(0.004);
    expect(dit).toBeGreaterThan(0.1);
    expect(apres).toBeLessThan(0.004);
  }
  await page.locator("#start").click();
  // Riders shout as they let go of the brakes: with enough of them, common lines come up.
  const connus = Object.values(communes).map(([d]) => d);
  await expect
    .poll(
      async () => {
        await page.evaluate(() => {
          const g = (window as any).__game;
          g.hp = 100;
          g.vague([]);
          g.convoquer(6, 0, -17).cri = 99;
          // However slow the machine, he has time to come and shout.
          for (let i = 0; i < 80; i++) g.pas(1 / 60);
        });
        await page.waitForTimeout(1500);
        return page.evaluate((l) => (window as any).prises.filter(([, d]: number[]) => l.includes(d)).length, connus);
      },
      { timeout: 60000 },
    )
    .toBeGreaterThan(1);
});
