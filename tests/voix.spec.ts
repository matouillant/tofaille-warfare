import { test, expect } from "@playwright/test";
import reperes from "../src/reperes.json" with { type: "json" };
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
  await page.goto("/?carte=ferme");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
  expect(
    await page
      .locator("h1 img")
      .evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(800);
  await expect(page.locator("#plusieurs")).toBeInViewport({ ratio: 1 });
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
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.vague([0]);
    const e = g.enemyList[0];
    e.cri = 100;
    e.root.position.set(0, 0, -3);
    g.zone(g.position.set(0, 0.1, 2), 5);
  });
  await expect
    .poll(
      async () =>
        (await prises())
          .slice(roles.length)
          .some(([, offset]) =>
            reperes.marcaire.lard.some(([t]) => t / 1000 === offset),
          ),
      { timeout: 15000 },
    )
    .toBe(true);
});
