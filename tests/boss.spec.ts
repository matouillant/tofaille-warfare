import { test, expect } from "@playwright/test";

for (const carte of ["ferme", "scierie", "cretes"])
  test("Boss et ses mignons : " + carte, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/?libre&carte=" + carte);
    await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 60000 });
    const r = await page.evaluate(() => {
      const g = (window as any).__game;
      g.engine.stopRenderLoop();
      (document.querySelector("#quality") as HTMLSelectElement).value = "low";
      (document.querySelector("#start") as HTMLElement).click();
      const cadence = g.niveau.boss,
        out: any[] = [];
      for (let tour = 1; tour <= g.patrons.length; tour++) {
        // Straight to the next boss wave.
        g.vague([]);
        do {
          g.file.length = 0;
          g.newWave();
        } while (g.wave % cadence);
        let t = 0,
          chef: any,
          entree = 0,
          garde = Infinity,
          mignons = 0,
          ensemble = 0,
          intrus = 0,
          salve = 0;
        const vus = new Set<any>();
        const avancer = (stop: () => boolean, max: number) => {
          for (const fin = t + max; t < fin && !stop(); t += 0.05) {
            g.hp = 100;
            const avant = g.shots.length;
            g.pas(0.05);
            if (chef) salve = Math.max(salve, g.shots.length - avant);
            for (const e of g.enemyList) {
              if (vus.has(e)) continue;
              vus.add(e);
              if (e.boss) {
                chef = e;
                entree = t;
              } else if (e.mini) {
                mignons++;
                garde = Math.min(garde, t);
              } else if (chef && e.kind === chef.kind) intrus++;
            }
            ensemble = Math.max(ensemble, g.enemyList.filter((e: any) => e.mini).length);
            // The ordinary rivals are dealt with as they come.
            for (const e of [...g.enemyList]) if (!e.boss && !e.mini) g.damageEnemy(e, 1e5);
          }
        };
        avancer(() => !!chef && g.enemyList.filter((e: any) => e.mini).length > 1, 60);
        const debut = mignons;
        avancer(() => false, 9);
        const tuerGarde = () => {
          for (const e of [...g.enemyList]) if (e.mini) g.damageEnemy(e, 1e5);
        };
        tuerGarde();
        // Weakened, he calls his guard back.
        g.damageEnemy(chef, chef.hp - chef.pvMax * 0.6);
        avancer(() => false, 6);
        const rappel = mignons - debut;
        tuerGarde();
        g.damageEnemy(chef, chef.hp - chef.pvMax * 0.3);
        // Beaten before they come in: nobody else shows up on his behalf.
        g.damageEnemy(chef, 1e6);
        const attendus = g.file.filter((a: any) => a.mini).length;
        out.push({
          vague: g.wave,
          nom: chef.boss.nom,
          suite: garde - entree,
          debut,
          rappel,
          ensemble,
          intrus,
          salve,
          attendus,
        });
      }
      return { cadence, out, noms: g.patrons.map((p: any) => p.nom) };
    });
    expect(r.out.map((o) => o.nom)).toEqual(r.noms);
    expect(r.noms).toHaveLength(3);
    expect(r.out.map((o) => o.vague)).toEqual([1, 2, 3].map((n) => n * r.cadence));
    expect(r.noms[0]).toBe("LE ROI DE LA PATATE");
    expect(r.out[0].salve).toBeGreaterThanOrEqual(5);
    for (const o of r.out) {
      expect(o.suite).toBeLessThan(2);
      expect(o.debut).toBeGreaterThan(1);
      expect(o.rappel).toBeGreaterThan(1);
      expect(o.ensemble).toBeLessThanOrEqual(3);
      expect(o.intrus).toBe(0);
      expect(o.attendus).toBe(0);
    }
    expect(errors).toEqual([]);
  });
