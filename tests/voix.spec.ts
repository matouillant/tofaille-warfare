import { test, expect } from "@playwright/test";
import reperes from "../src/reperes.json" with { type: "json" };
import { choisir } from "../src/tirage";
import coupes from "../scripts/vivants/cris.json" with { type: "json" };

test("Accueil, écoute des six personnages et réaction au lard", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("tofaille.frequenceVoix", "jamais");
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
    expect(reperes[role].attaque.map(([t]) => t / 1000)).toContain(offset);
    for (const [name, clips] of Object.entries(reperes[role])) {
      expect(clips.length).toBe(
        coupes[role][name as keyof typeof reperes.marcaire].length,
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

test("Cris : toutes les variantes avant de recommencer, sans doublon entre deux séries", () => {
  for (const [role, scenes] of Object.entries(reperes)) {
    const offsets = Object.values(scenes).flat().map(([d]) => d);
    expect(new Set(offsets).size).toBe(offsets.length);
    for (const [scene, prises] of Object.entries(scenes)) {
      expect(prises.length).toBeGreaterThanOrEqual(scene === "attaque" ? 5 : 2);
      let avant = -1;
      for (let i = 0; i < 10; i++) {
        const serie = new Set<number>();
        for (const _ of prises) {
          const [debut] = choisir(role + scene, prises);
          expect(debut).not.toBe(avant);
          avant = debut;
          serie.add(debut);
        }
        expect(serie.size).toBe(prises.length);
      }
    }
  }
});

test("Cris : chaque prise décodée est audible et isolée de ses voisines", async ({ page }) => {
  await page.goto("/");
  for (const [role, scenes] of Object.entries(reperes)) {
    const niveaux = await page.evaluate(async ({ role, prises }) => {
      const c = new OfflineAudioContext(1, 1, 24000);
      const response = await fetch("./assets/sons/voix35_" + role + ".mp3");
      const b = await c.decodeAudioData(await response.arrayBuffer());
      const x = b.getChannelData(0);
      const rms = (start: number, end: number) => {
        let s = 0;
        for (let k = start * 24; k < end * 24; k++) s += x[k] ** 2;
        return Math.sqrt(s / ((end - start) * 24));
      };
      return prises.map(([d, l]) => [rms(d - 95, d - 15), rms(d, d + l), rms(d + l + 15, d + l + 95)]);
    }, { role, prises: Object.values(scenes).flat() });
    for (const [avant, cri, apres] of niveaux) {
      expect(avant).toBeLessThan(0.003);
      expect(cri).toBeGreaterThan(0.025);
      expect(apres).toBeLessThan(0.003);
    }
  }
});
