import { test, expect } from "@playwright/test";
for (const mode of ["duel", "chrono", "coop"])
  test("Réseau " + mode, async ({ browser }) => {
    test.setTimeout(300000);
    const errors: string[] = [];
    const pages = await Promise.all(
      [0, 1].map(async () => {
        const p = await browser.newPage({
          viewport: { width: 640, height: 400 },
        });
        p.on("pageerror", (e) => {
          errors.push(e.message);
          console.log(e.message);
        });
        p.on("console", (m) => {
          if (m.type() === "error") console.log(m.text().slice(0, 200));
        });
        await p.goto("/?local=1&libre&carte=ferme");
        await p.locator("#quality").selectOption("low", { force: true });
        await p.locator("#ongletMulti").click({ timeout: 60000 });
        return p;
      }),
    );
    const [a, b] = pages;
    const versus = mode !== "coop";
    await a.locator("#creer").click();
    await expect(a.locator("#token")).toBeVisible({ timeout: 15000 });
    if (mode === "coop") {
      await b.goto(
        "/?local=1&carte=ferme#" + (await a.locator("#token").innerText()),
      );
    } else {
      await b.locator("#roomCode").fill(await a.locator("#token").innerText());
      await b.locator("#join").click();
    }
    // Two have come: the host only says what they play.
    await expect(a.locator("#start")).toHaveText("LANCER À 2", { timeout: 60000 });
    await expect(b.locator("#start")).toHaveText("JE SUIS PRÊT", { timeout: 30000 });
    if (versus) {
      await a.locator('[data-v="versus"]').click();
      await a.locator(`[data-v="${mode === "chrono" ? "temps" : "points"}"]`).click();
      await expect(b.locator("#resume")).toHaveText(mode === "chrono" ? "Duel · 3 minutes" : "Duel · 10 éliminations");
    }
    const ready = async () => {
      for (const p of pages) await p.locator("#start").click();
      for (const p of pages)
        await expect(p.locator("#overlay")).toBeHidden({ timeout: 60000 });
    };
    await ready();
    for (const p of pages)
      await p.evaluate(() => (window as any).__game.engine.setHardwareScalingLevel(3));
    /** Face to face, or side by side against the others: they start far from each other. */
    const placer = async () => {
      for (const [p, x, cap] of [
        [a, versus ? -8 : 0, versus ? Math.PI / 2 : 0],
        [b, versus ? 8 : 2, versus ? -Math.PI / 2 : 0],
      ] as const)
        await p.evaluate(
          ([x, cap]) => {
            const g = (window as any).__game;
            g.scene.activeCamera.position.set(x, g.walk(x, -7) + 1.68, -7);
            g.viser(cap, 0);
          },
          [x, cap],
        );
      await a.waitForTimeout(700);
    };
    const game = (p: typeof a) =>
      p.evaluate(() => {
        const g = (window as any).__game;
        return [g.restants, g.hp, g.net.otherHP, g.wave];
      });
    await expect
      .poll(() => game(b), { timeout: 18000 })
      .toEqual(versus ? [0, 100, 100, 0] : [6, 100, 100, 1]);
    await a.screenshot({ path: "/tmp/" + mode + "7.jpg" });
    if (versus) {
      const skip = async (seconds: number) =>
        a.evaluate((s) => {
          const original = performance.now.bind(performance);
          performance.now = () => original() + s * 1000;
        }, seconds);
      const score = async (p: typeof a) =>
        p.evaluate(() => (window as any).__game.net.score);
      expect(await b.evaluate(() => (window as any).__game.net.timed)).toBe(
        mode === "chrono",
      );
      if (mode === "chrono") {
        await b.keyboard.press("Escape");
        await expect(a.locator("#overlay")).toBeVisible({ timeout: 10000 });
        const left = await a.evaluate(
          () => (window as any).__game.net.remaining,
        );
        await skip(190);
        await ready();
        await expect
          .poll(() => a.evaluate(() => (window as any).__game.net.remaining))
          .toBeGreaterThan(left - 10);
        await skip(181);
        for (const p of pages)
          await expect(p.locator("#loadstatus")).toHaveText("ÉGALITÉ", {
            timeout: 12000,
          });
        await ready();
      }
      await placer();
      for (let i = 1; i <= 4; i++) {
        await b.evaluate(() => {
          (window as any).__game.selectWeapon(0);
          (window as any).__game.fire();
        });
        if (i < 4)
          await expect
            .poll(async () => (await game(a))[1], { timeout: 12000 })
            .toBe(100 - 27 * i);
        else
          await expect.poll(() => score(b), { timeout: 12000 }).toEqual([0, 1]);
      }
      await expect
        .poll(() => game(a), { timeout: 11000 })
        .toEqual([0, 100, 100, 0]);
      if (mode === "chrono") {
        await skip(180);
        await expect(a.locator("#loadstatus")).toHaveText("DÉFAITE", {
          timeout: 12000,
        });
        await expect(b.locator("#loadstatus")).toHaveText("VICTOIRE", {
          timeout: 12000,
        });
      } else {
        for (let i = 1; i <= 10; i++) {
          await a.evaluate(() => {
            const g = (window as any).__game;
            // Where he is seen, which is what counts.
            const p = g.net.joueurs[1].avatar.root.position.clone();
            p.y += 1;
            g.createProjectile(7, p, g.position.set(1, 0, 0));
            g.advance(g.shots.at(-1), 0.01);
          });
          if (i === 10) break;
          await expect.poll(() => score(b), { timeout: 8000 }).toEqual([i, 1]);
          await skip(4);
          await expect
            .poll(() => game(b), { timeout: 8000 })
            .toEqual([0, 100, 100, 0]);
        }
        await expect(a.locator("#loadstatus")).toHaveText("VICTOIRE", {
          timeout: 12000,
        });
        await expect(b.locator("#loadstatus")).toHaveText("DÉFAITE", {
          timeout: 12000,
        });
        expect(await score(b)).toEqual([10, 1]);
      }
      await ready();
      await expect.poll(() => game(a)).toEqual([0, 100, 100, 0]);
      await expect.poll(() => score(b)).toEqual([0, 0]);
    } else {
      await placer();
      await a.evaluate(() => {
        const g = (window as any).__game;
        g.vague([1, 0]);
        const e = g.enemyList[0];
        e.root.position.set(2, 0, -3);
        e.hp = 200;
        e.attack = 60;
      });
      await b.evaluate(() => {
        (window as any).__game.selectWeapon(0);
        (window as any).__game.fire();
      });
      for (const p of pages)
        await expect
          .poll(
            () => p.evaluate(() => (window as any).__game.enemyList[0].hp),
            { timeout: 12000 },
          )
          .toBe(141);
      // The guest hears about what he knocks out, and from where he is struck.
      await a.evaluate(() => {
        const g = (window as any).__game,
          e = g.enemyList[0],
          n = g.convoquer(0, 2, -3);
        e.root.position.set(40, 0, 40);
        n.hp = 5;
        n.attack = 60;
      });
      await expect
        .poll(
          async () => {
            // Held in place: he would walk out of the line of fire.
            await a.evaluate(() => (window as any).__game.enemyList.at(-1).root.position.set(2, 0, -3));
            await b.evaluate(() => (window as any).__game.fire());
            return b.evaluate(() => document.querySelector("#medaille b")?.textContent);
          },
          { timeout: 20000, intervals: [200] },
        )
        .toBe("PREMIÈRE PATATE");
      await expect(a.locator("#medaille")).toBeHidden();
      await a.evaluate(() => {
        const g = (window as any).__game,
          p = g.net.remote,
          n = g.convoquer(0, p.x + 1, p.z);
        n.attack = 0.05;
      });
      await expect
        .poll(() => b.locator(".coup:not([hidden])").count(), { timeout: 12000, intervals: [100] })
        .toBe(1);
      expect(await a.locator(".coup:not([hidden])").count()).toBe(0);
      await a.evaluate(() => {
        const g = (window as any).__game;
        g.damageEnemy(g.enemyList.at(-1), 1000);
        g.net.joueurs[1].hp = 100;
        g.enemyList[0].root.position.set(2, 0, -3);
      });
      // The boss and his guard look the same on the guest's screen.
      await a.evaluate(() => {
        const g = (window as any).__game;
        g.convoquer(1, 60, 60, true);
        g.convoquer(1, 62, 60, false, true);
      });
      const cour = () =>
        b.evaluate(() =>
          (window as any).__game.enemyList
            .filter((e: any) => e.boss || e.mini)
            .map((e: any) => [e.boss?.nom ?? "mignon", e.corps.echelle]),
        );
      await expect
        .poll(cour, { timeout: 12000 })
        .toEqual([["LE ROI DE LA PATATE", 1.55], ["mignon", 0.68]]);
      await a.evaluate(() => {
        const g = (window as any).__game;
        for (const e of [...g.enemyList]) if (e.boss || e.mini) g.damageEnemy(e, 1e5);
      });
      await a.evaluate(() => {
        const g = (window as any).__game;
        g.supplies.find((s: any) => s.w === 7).root.position.set(2, 0, -7);
      });
      // In the bag, but not in hand: the potato stays there until he says otherwise.
      await expect(b.locator(".slot.nouvelle")).toContainText("Mirabelle", { timeout: 10000 });
      await expect(b.locator("#weaponName")).toHaveText("Lance-patates");
      await b.keyboard.press("8");
      await expect(b.locator("#weaponName")).toContainText("Mirabelle");
      await expect(b.locator(".slot.nouvelle")).toHaveCount(0);
      await a.evaluate(() => {
        const g = (window as any).__game;
        g.file.length = 0;
        for (const e of [...g.enemyList]) g.damageEnemy(e, 1000);
      });
      await expect
        .poll(() => game(b), { timeout: 24000 })
        .toEqual([7, 100, 100, 2]);
      await a.evaluate(() => {
        const g = (window as any).__game;
        g.vague([0]);
        g.enemyList[0].root.position.set(90, 0, 90);
        g.scene.activeCamera.position.x = -11;
        g.zone(g.net.remote.clone(), 3);
      });
      await expect
        .poll(async () => (await game(b))[1], { timeout: 90000 })
        .toBe(0);
      await expect
        .poll(async () => (await game(b))[1], { timeout: 110000 })
        .toBe(70);
    }
    await b.keyboard.press("Escape");
    await expect(a.locator("#overlay")).toBeVisible({ timeout: 12000 });
    await ready();
    await b
      .locator("#world")
      .evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await expect(a.locator("#loadstatus")).toHaveText("SALON FERMÉ", {
      timeout: 12000,
    });
    expect(errors).toEqual([]);
    for (const p of pages) await p.close();
  });

test("Réseau : la ligne tombe en pleine partie, puis revient", async ({ browser }) => {
  test.setTimeout(300000);
  const pages = [];
  for (const nom of ["Ana", "Bob"]) {
    const p = await browser.newPage({ viewport: { width: 640, height: 400 } });
    await p.addInitScript(() => {
      const Vrai = WebSocket,
        lignes: WebSocket[] = ((window as any).lignes = []);
      (window as any).WebSocket = class extends Vrai {
        constructor(u: string | URL, q?: string | string[]) {
          super((window as any).coupure ? "ws://127.0.0.1:9/" : u, q);
          lignes.push(this);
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
  await a.locator('[data-v="versus"]').click();
  await b.locator("#roomCode").fill(await a.locator("#token").innerText());
  await b.locator("#join").click();
  await expect(b.locator("#resume")).toContainText("Duel", { timeout: 20000 });
  for (const p of [b, a]) await p.locator("#start").click();
  for (const p of pages) await expect(p.locator("#overlay")).toBeHidden({ timeout: 20000 });
  const couper = (p: any, oui: boolean) =>
    p.evaluate((oui: boolean) => {
      (window as any).coupure = oui;
      if (oui) for (const l of (window as any).lignes) l.close();
    }, oui);
  const vie = (p: any) => p.evaluate(() => (window as any).__game.net.joueurs.map((j: any) => j.hp));
  // Five seconds without a network, on either side: the game goes on, and catches up.
  for (const [i, p] of [b, a].entries()) {
    await couper(p, true);
    await p.waitForTimeout(2500);
    await a.evaluate((v: number) => ((window as any).__game.net.joueurs[1].hp = v), 80 - i * 10);
    await p.waitForTimeout(2500);
    for (const q of pages) await expect(q.locator("#overlay")).toBeHidden();
    await couper(p, false);
    await expect.poll(() => vie(b), { timeout: 15000 }).toEqual([100, 80 - i * 10]);
  }
  // Gone for good: the other one is told.
  await couper(b, true);
  await expect(a.locator("#roomStatus")).toHaveText("L’autre joueur a quitté le salon.", { timeout: 30000 });
  await expect(b.locator("#roomStatus")).toContainText("interrompue", { timeout: 30000 });
});
