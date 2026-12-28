import { test, expect } from "@playwright/test";
import { Paroles, type Role } from "../src/paroles";
import repliques from "../src/repliques.json" with { type: "json" };

test("Répliques en combat, le délai est commun et une phrase ne se répète pas", () => {
  const p = new Paroles();
  expect(p.proposer("patron", "attaque", 0, 25)).toBeUndefined();
  const premier = p.proposer("vtt", "attaque", 0, 9)!;
  expect(premier.texte).toMatch(/freins/);
  p.jouee(premier, 2);
  expect(p.proposer("marcaire", "lard", 9, 3, () => 0)).toBeUndefined();
  const autre = p.proposer("marcaire", "lard", 10, 3, () => 0)!;
  expect(autre.texte).toMatch(/lard/);
  p.jouee(autre, 12);
  expect(p.proposer("vtt", "attaque", 21, 3, () => 0)).toBeUndefined();
  expect(p.proposer("vtt", "attaque", 32, 3, () => 0)).toBe(premier);
  expect(p.proposer("marcaire", "lard", 45, 3, () => 0)).toBeUndefined();
  p.frequence = "souvent";
  p.jouee(premier, 50);
  expect(p.proposer("marcaire", "lard", 53, 3, () => 0.6)).toBe(autre);
  p.frequence = "jamais";
  p.recommencer();
  expect(p.proposer("marcaire", "lard", 0, 2)).toBeUndefined();
});

test("Répliques, écoute de chaque prise et sauvegarde des préférences", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  // These controls work even before the 3D world loads.
  await page.route(/assets\/main-.*\.js$/, r => r.abort());
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    const prises: number[][] = ((window as any).prises = []);
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (args.length === 3) {
        const buf = this.buffer!;
        const samples = buf.getChannelData(0);
        const first = Math.round(args[1]! * buf.sampleRate);
        const end = first + Math.round(args[2]! * buf.sampleRate);
        let energy = 0;
        for (let i = first; i < end; i++) energy += samples[i] ** 2;
        prises.push([Math.round(args[1]! * 1000), Math.round(args[2]! * 1000), Math.sqrt(energy / (end - first))]);
      }
      return start.apply(this, args);
    };
  });
  await page.goto("/");
  await page.locator("#aide > summary").click();
  const phrase = page.locator("#ecouterPhrase");
  await page.locator("#volumeVoix").fill("0");
  await expect(phrase).toBeDisabled();
  await page.locator("#volumeVoix").fill("80");
  await page.selectOption("#frequenceVoix", "souvent");
  let n = 0;
  for (const role of Object.keys(repliques) as Role[]) {
    await page.selectOption("#personnage", role);
    for (const { texte, prise } of repliques[role]) {
      await phrase.click();
      await expect(page.locator("#erreurVoix")).toContainText(texte);
      const priseJouee = await page.evaluate(i => (window as any).prises[i], n++);
      expect(priseJouee.slice(0, 2)).toEqual(prise.slice(0, 2));
      expect(priseJouee[2]).toBeGreaterThan(0.02);
    }
  }
  await page.reload();
  await expect(page.locator("#frequenceVoix")).toHaveValue("souvent");
});

test("Répliques, le marcaire réclame le lard en pleine partie", async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    const prises: number[][] = ((window as any).prises = []);
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (args.length === 3) prises.push(args.slice(1).map(n => Math.round(n! * 1000)));
      return start.apply(this, args);
    };
  });
  await page.goto("/?libre&carte=ferme");
  await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
  await page.evaluate(() => (window as any).__game.engine.stopRenderLoop());
  await page.locator("#start").click();
  const lard = repliques.marcaire.find(r => r.scene === "lard")!;
  await expect.poll(async () => {
    await page.evaluate(() => {
      const g = (window as any).__game;
      g.vague([0]);
      const e = g.enemyList[0];
      e.cri = 100;
      e.root.position.set(0, 0, -3);
      g.zone(g.position.set(0, 0.1, 2), 5);
      g.pas(1 / 60);
    });
    return page.evaluate(() => (window as any).prises);
  }, {timeout: 15000}).toContainEqual(lard.prise.slice(0, 2));
});
