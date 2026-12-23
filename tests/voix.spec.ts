import { test, expect } from "@playwright/test";
import reperes from "../src/reperes.json" with { type: "json" };
import { choisir } from "../src/tirage";
import textes from "../scripts/vivants/repliques.json" with { type: "json" };

test("Accueil, écoute des six personnages et réaction au lard", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const depart = AudioBufferSourceNode.prototype.start;
    const prises: number[][] = ((window as any).prises = []);
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (args.length === 3)
        prises.push([this.buffer!.duration, args[1]!, args[2]!]);
      return depart.apply(this, args);
    };
  });
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/?libre&carte=ferme");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
  expect(
    await page
      .locator("h1 img")
      .evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(800);
  await expect(page.locator("#ongletMulti")).toBeInViewport({ ratio: 1 });
  await page.locator("#aide > summary").click();
  const play = page.locator("#ecouterVoix");
  await page.locator("#volumeVoix").fill("0");
  await expect(play).toBeDisabled();
  await page.locator("#volumeVoix").fill("75");
  const roles = Object.keys(reperes) as (keyof typeof reperes)[];
  const prises = () =>
    page.evaluate(() => (window as any).prises as number[][]);
  for (const [i, role] of roles.entries()) {
    await page.selectOption("#personnage", role);
    await play.click();
    await expect
      .poll(async () => (await prises()).length, { timeout: 10000 })
      .toBe(i + 1);
    const [dur, offset] = (await prises())[i];
    expect(reperes[role].repos.map(([t]) => t / 1000)).toContain(offset);
    for (const [name, clips] of Object.entries(reperes[role])) {
      expect(clips.length).toBe(
        textes[role][name as keyof typeof reperes.marcaire].length,
      );
      for (const [start, length] of clips) {
        expect(length).toBeGreaterThan(180);
        expect((start + length) / 1000).toBeLessThan(dur);
      }
    }
  }
  await page.locator("#start").click();
  // Somebody else may be talking when he smells the bacon: another one comes along then.
  const appater = () =>
    page.evaluate(() => {
      const g = (window as any).__game;
      g.vague([0]);
      const e = g.enemyList[0];
      e.cri = 100;
      e.root.position.set(0, 0, -3);
      g.zone(g.position.set(0, 0.1, 2), 5);
    });
  await expect
    .poll(
      async () => {
        await appater();
        await page.waitForTimeout(2500);
        return (await prises())
          .slice(roles.length)
          .some(([, offset]) =>
            reperes.marcaire.lard.some(([t]) => t / 1000 === offset),
          );
      },
      { timeout: 45000 },
    )
    .toBe(true);
});

for (const { texte, scenes, syllabes } of [
  { texte: "Ferme ta gueule !", scenes: ["repos", "attaque"], syllabes: [[260, 560], [780, 900], [1030, 1430]] },
  { texte: "Putain de merde !", scenes: ["mal", "fin"], syllabes: [[270, 370], [860, 990], [1320, 2540]] },
] as const)
  test("Bûcherons, vraie réplique enregistrée : " + texte, async ({ page }) => {
    await page.goto("/?libre&carte=scierie");
    const [debut, duree] = reperes.bucheron[scenes[0]].at(-1)!;
    for (const s of scenes) {
      expect(reperes.bucheron[s].at(-1)).toEqual([debut, duree, expect.any(Number)]);
      expect(textes.bucheron[s].at(-1)).toBe(texte);
    }
    // As decoded by the browser: the syllables where expected, silence all around.
    const r = await page.evaluate(
      async ({ debut, duree, syllabes }) => {
        const c = new OfflineAudioContext(1, 1, 24000),
          b = await c.decodeAudioData(
            await (await fetch("./assets/sons/voix14_bucheron.mp3")).arrayBuffer(),
          ),
          x = b.getChannelData(0),
          force = (de: number, a: number) => {
            let s = 0;
            const i = Math.round(de * 24),
              j = Math.round(a * 24);
            for (let k = i; k < j; k++) s += x[k] ** 2;
            return Math.sqrt(s / (j - i));
          };
        return {
          avant: force(debut - 150, debut - 20),
          syllabes: syllabes.map(([a, z]) => force(debut + a, debut + z)),
          apres: force(debut + duree + 20, debut + duree + 150),
          // The lines that were there before have not moved.
          premiere: force(100, 1887),
        };
      },
      { debut, duree, syllabes },
    );
    expect(r.avant).toBeLessThan(0.003);
    expect(r.apres).toBeLessThan(0.003);
    for (const s of r.syllabes) expect(s).toBeGreaterThan(0.08);
    expect(Math.max(...r.syllabes) / r.premiere).toBeLessThan(2.5);
  });

test("Voix : les deux vrais enregistrements reviennent plus souvent, jamais deux fois de suite", () => {
  for (const scene of ["repos", "attaque", "mal", "fin"] as const) {
    const prises = reperes.bucheron[scene],
      compte = new Map<number, number>();
    let avant = -1;
    for (let i = 0; i < 6000; i++) {
      const [debut] = choisir("essai" + scene, prises);
      expect(debut).not.toBe(avant);
      avant = debut;
      compte.set(debut, (compte.get(debut) ?? 0) + 1);
    }
    const vedette = compte.get(prises.at(-1)![0])!;
    for (const [debut] of prises.slice(0, -1)) {
      expect(vedette / compte.get(debut)!).toBeGreaterThan(1.8);
      expect(vedette / compte.get(debut)!).toBeLessThan(2.2);
    }
  }
});
