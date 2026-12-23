import { test, expect } from "@playwright/test";
import { Horloge, Piste, recul } from "../src/reseau";

/** Reproducible: the same bad network each time. */
const hasard = (g: number) => () => (g = (g * 16807) % 2147483647) / 2147483647;

test("Réseau irrégulier : les mouvements restent lisses et justes", () => {
  const h = hasard(7),
    horloge = new Horloge(),
    piste = new Piste();
  // Running in a circle, told twenty times a second, late by 80 to 160 ms.
  const vrai = (t: number) => [9 * Math.sin(t * 0.55), 9 * Math.cos(t * 0.55)];
  const messages: { t: number; ici: number }[] = [];
  let libre = 0;
  for (let t = 0; t < 20; t += 0.05) {
    libre = Math.max(libre, t + 0.08 + h() * 0.08);
    messages.push({ t: 100 + t, ici: libre });
  }
  const pas: number[] = [],
    ecarts: number[] = [];
  let avant: number[] | undefined;
  for (let ici = 0; ici < 20; ici += 1 / 60) {
    while (messages.length && messages[0].ici <= ici) {
      const m = messages.shift()!,
        [x, z] = vrai(m.t - 100);
      horloge.recu(m.t, ici);
      piste.noter(m.t, x, 0, z);
    }
    if (ici < 2) continue;
    const t = horloge.montre(ici),
      q = piste.lire(t)!,
      [x, z] = vrai(t - 100);
    ecarts.push(Math.hypot(q.x - x, q.z - z));
    if (avant) pas.push(Math.hypot(q.x - avant[0], q.z - avant[1]) * 60);
    avant = [q.x, q.z];
  }
  const vitesse = 9 * 0.55;
  // Never still, never leaping: at most a third faster or slower than it really goes.
  expect(Math.min(...pas)).toBeGreaterThan(vitesse * 0.66);
  expect(Math.max(...pas)).toBeLessThan(vitesse * 1.34);
  expect(Math.max(...ecarts)).toBeLessThan(0.12);
  // Not shown later than needed.
  expect(horloge.delai).toBeLessThan(0.17);
});

test("Réseau : panne, téléportation, pause", () => {
  const piste = new Piste();
  piste.noter(1, 0, 0, 0);
  piste.noter(1.05, 0.25, 0, 0);
  // No news: goes on a little, then waits.
  expect(piste.lire(1.1)!.x).toBeGreaterThan(0.4);
  expect(piste.lire(3)!.x).toBeLessThan(1.1);
  // Moved to the other end of the map: no gliding across it.
  piste.noter(1.1, 40, 0, 0);
  expect(piste.lire(1.09)!.x).toBe(0.25);
  expect(piste.lire(1.1)!.x).toBe(40);
  const horloge = new Horloge();
  for (let i = 0; i < 40; i++) horloge.recu(i * 0.05, 10 + i * 0.05);
  // Ten seconds of pause: the clock starts again from the first message.
  horloge.recu(2, 22);
  expect(horloge.montre(22)).toBeCloseTo(1.9, 1);
  // A shot goes back to what was seen, not to last week.
  expect(recul(10, 9.8)).toBeCloseTo(0.2);
  expect(recul(10, 2)).toBe(0.45);
  expect(recul(10, 11)).toBe(0);
  expect(recul(10, undefined)).toBe(0);
});

test("Tirer à 200 ms de distance : effet immédiat, et l’on touche ce que l’on vise", async ({ browser }) => {
  test.setTimeout(300000);
  const pages = [];
  for (const nom of ["Ana", "Bob"]) {
    const p = await browser.newPage({ viewport: { width: 640, height: 400 } });
    await p.addInitScript(() => {
      // Each message is held up for 70 to 130 ms on its way, in the right order.
      const Vrai = WebSocket;
      let libre = 0;
      (window as any).WebSocket = class extends Vrai {
        send(m: any) {
          if (!this.url.includes("/api/salon")) return super.send(m);
          if ((window as any).aveugle) m = String(m).replace(/"vu":[\d.]+/, '"vu":null');
          libre = Math.max(libre, performance.now() + 70 + Math.random() * 60);
          setTimeout(() => this.readyState === 1 && super.send(m), libre - performance.now());
        }
      };
    });
    await p.goto("/?local=1&carte=ferme");
    await expect(p.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
    await p.evaluate(() => {
      const g = (window as any).__game;
      g.scene.render = () => g.scene.activeCamera.getViewMatrix(true);
    });
    await p.locator("#pseudo").fill(nom);
    pages.push(p);
  }
  const [a, b] = pages;
  await a.locator("#creer").click();
  await expect(a.locator("#salle li")).toHaveCount(1, { timeout: 20000 });
  await a.locator('[data-v="coop"]').click();
  await b.locator("#roomCode").fill(await a.locator("#token").innerText());
  await b.locator("#join").click();
  await expect(b.locator("#salle li")).toHaveCount(2, { timeout: 20000 });
  for (const p of [b, a]) await p.locator("#start").click();
  for (const p of pages) await expect(p.locator("#overlay")).toBeHidden({ timeout: 20000 });
  // One rival runs from side to side in front of Bob, faster than any real one.
  await a.evaluate(() => {
    const g = (window as any).__game;
    g.vague([1]);
    const e = g.enemyList[0];
    e.hp = e.pvMax = 100000;
    e.attack = 9999;
    (window as any).touches = 0;
    let avant = e.hp;
    g.engine.runRenderLoop(() => {
      const u = (g.instant * 5) % 24,
        x = u < 12 ? u - 6 : 18 - u;
      e.root.position.set(2 + x, g.walk(2 + x, 1), 1);
      e.attack = 9999;
      g.hp = g.net.joueurs[1].hp = 100;
      if (e.hp < avant) (window as any).touches++;
      avant = e.hp;
    });
  });
  await expect.poll(() => b.evaluate(() => (window as any).__game.enemyList.length), { timeout: 15000 }).toBe(1);
  // Bob follows him with his eyes, and aims where he will be.
  await b.evaluate(() => {
    const g = (window as any).__game;
    let q: any, t = 0, vx = 0;
    g.engine.runRenderLoop(() => {
      const e = g.enemyList[0]?.root.position,
        c = g.position;
      if (!e) return;
      if (q !== undefined && g.instant > t) vx += ((e.x - q) / (g.instant - t) - vx) * 0.3;
      q = e.x;
      t = g.instant;
      const d = Math.hypot(e.x - c.x, e.z - c.z),
        x = e.x + vx * (d / 30) - c.x;
      g.viser(Math.atan2(x, e.z - c.z), Math.atan2(c.y - e.y - 1.1, d));
    });
  });
  const salve = async (n: number) => {
    const avant = await a.evaluate(() => (window as any).touches);
    for (let i = 0; i < n; i++) {
      await b.evaluate(() => {
        const g = (window as any).__game;
        g.selectWeapon(0);
        g.fire();
      });
      await b.waitForTimeout(700);
    }
    await b.waitForTimeout(1200);
    return (await a.evaluate(() => (window as any).touches)) - avant;
  };
  await b.waitForTimeout(2500);
  const net = await b.evaluate(() => (window as any).__game.net);
  expect(net.retard).toBeGreaterThan(0.15);
  // The shot leaves at once, and its mark shows before the host can have answered.
  const delais = await b.evaluate(
    () =>
      new Promise<number[]>((ok) => {
        const g = (window as any).__game,
          marque = document.querySelector("#hitmarker")!;
        let parti = 0;
        const debut = performance.now(),
          tour = () => {
            const s = g.shots.find((p: any) => p.fictif),
              t = performance.now();
            if (s && !parti) parti = t;
            if (parti && !g.shots.length) return ok([parti - debut, Number(marque.classList.contains("hit"))]);
            if (t - debut > 9000) return ok([parti - debut, -1]);
            setTimeout(tour, 4);
          };
        g.selectWeapon(0);
        g.fire();
        tour();
      }),
  );
  console.log("départ", delais, "retard", net.retard.toFixed(2), "marge", net.delai.toFixed(2));
  const juste = await salve(12);
  // The same without telling the host what was seen: this is what it was like before.
  await b.evaluate(() => ((window as any).aveugle = true));
  const avant = await salve(12);
  console.log("touches sur 12 :", juste, "avec, ", avant, "sans");
  expect(juste).toBeGreaterThan(7);
  expect(juste).toBeGreaterThan(avant + 2);
});
