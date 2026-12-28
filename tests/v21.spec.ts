import reperes from "../src/reperes.json" with { type: "json" };
import { test, expect } from "@playwright/test";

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

test("VTT : cri propre à la vététiste à chaque nouvelle charge", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("tofaille.frequenceVoix", "jamais");
    const depart = AudioBufferSourceNode.prototype.start;
    const prises: number[][] = ((window as any).prises = []);
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (args.length === 3) prises.push([Math.round(this.buffer!.duration), Math.round(args[1]! * 1000)]);
      return depart.apply(this, args);
    };
  });
  await page.goto("/?libre&carte=ferme");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
  // Yield to Web Audio between the charge and collision instead of simulating
  // both during the same JS task (the crash supersedes a pending shout).
  await page.evaluate(() => (window as any).__game.engine.stopRenderLoop());
  await page.locator("#start").click();
  const prises = () => page.evaluate(() => (window as any).prises as number[][]);
  const attaques = reperes.vtt.attaque.map(([d]) => d);
  const fins = reperes.vtt.fin.map(([d]) => d);
  const charger = () => page.evaluate(() => {
    const g = (window as any).__game;
    g.vague([]);
    const e = g.convoquer(6, 0, -17);
    e.cri = 99;
    for (let i = 0; i < 100 && !e.elance; i++) g.pas(1 / 60);
    return e.elance;
  });
  const cris = async (scene: number[]) =>
    (await prises()).filter(([, d]) => scene.includes(d)).map(([, d]) => d);
  await expect.poll(async () => {
    expect(await charger()).toBeGreaterThan(0);
    await page.waitForTimeout(300);
    return (await cris(attaques)).length;
  }, { timeout: 15000 }).toBeGreaterThan(0);
  await page.evaluate(() => {
    const g = (window as any).__game;
    for (let i = 0; i < 160 && g.enemies; i++) g.pas(1 / 60);
  });
  await expect.poll(async () => (await cris(fins)).length).toBe(1);
  await expect.poll(async () => {
    await charger();
    await page.waitForTimeout(300);
    return new Set(await cris(attaques)).size;
  }, { timeout: 15000 }).toBeGreaterThan(1);
});
