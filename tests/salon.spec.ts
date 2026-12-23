import { test, expect, type Browser, type Page } from "@playwright/test";

/** A phone whose lines with the outside can be cut, as the system does. */
async function telephone(browser: Browser, nom: string, options = "") {
  const p = await browser.newPage({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  // The 3D world is not needed to meet, and five of them would not fit in memory.
  await p.route(/assets\/main-.*\.js$/, () => {});
  await p.addInitScript(() => {
    const Vrai = WebSocket,
      lignes: WebSocket[] = ((window as any).lignes = []);
    (window as any).coupure = false;
    (window as any).WebSocket = class extends Vrai {
      constructor(u: string | URL, q?: string | string[]) {
        super((window as any).coupure ? "ws://127.0.0.1:9/" : u, q);
        lignes.push(this);
      }
    };
  });
  await p.goto("/?local=1" + options);
  await p.locator("#ongletMulti").tap();
  await p.locator("#pseudo").fill(nom);
  return p;
}
const couper = (p: Page) =>
  p.evaluate(() => {
    (window as any).coupure = true;
    for (const l of (window as any).lignes) l.close();
  });
const retablir = (p: Page) => p.evaluate(() => ((window as any).coupure = false));
const rejoindre = async (p: Page, code: string) => {
  await p.locator("#roomCode").fill(code);
  await p.locator("#join").tap();
};

test("Salon : l’hôte quitte l’écran pour envoyer le code, l’invité arrive trop tôt", async ({ browser }) => {
  test.setTimeout(240000);
  const a = await telephone(browser, "Ana");
  await a.locator("#creer").tap();
  await expect(a.locator("#salle li")).toHaveCount(1, { timeout: 60000 });
  const code = await a.locator("#token").innerText();
  // The phone cuts the line. The room stays, with the same code.
  await couper(a);
  await expect(a.locator("#roomStatus")).toContainText("Reconnexion", { timeout: 9000 });
  await a.waitForTimeout(2500);
  await expect(a.locator("#loadstatus")).not.toHaveText("SALON FERMÉ");
  await expect(a.locator("#token")).toHaveText(code);
  // The guest types it in small letters, meanwhile: he waits instead of being sent away.
  const b = await telephone(browser, "Bob");
  await rejoindre(b, " " + code.toLowerCase() + " ");
  await expect(b.locator("#roomStatus")).toContainText("pas encore joignable", { timeout: 60000 });
  await expect(b.locator("#leave")).toBeVisible();
  await retablir(a);
  await expect(a.locator("#salle")).toContainText("Bob", { timeout: 40000 });
  await expect(b.locator("#salle")).toContainText("Ana");
  await expect(a.locator("#start")).toHaveText("LANCER À 2");
  await a.close();
  await b.close();
});

test("Salon : le jeu suit le nombre de joueurs", async ({ browser }) => {
  test.setTimeout(300000);
  const a = await telephone(browser, "Ana");
  await a.locator("#creer").tap();
  await expect(a.locator("#salle li")).toHaveCount(1, { timeout: 60000 });
  await expect(a.locator("#start")).toBeHidden();
  await a.locator('[data-v="versus"]').tap();
  await expect(a.locator("#niveaux")).toBeHidden();
  const code = await a.locator("#token").innerText();
  const invites: Page[] = [];
  const attendus = ["Duel · 3 minutes", "Chacun pour soi · 5 minutes", "Chacun pour soi · 5 minutes"];
  for (const [i, nom] of ["Bob", "Cléo", "Dan"].entries()) {
    const p = await telephone(browser, nom);
    invites.push(p);
    await rejoindre(p, code);
    await expect(a.locator("#salle li")).toHaveCount(i + 2, { timeout: 60000 });
    await expect(a.locator("#start")).toHaveText("LANCER À " + (i + 2));
    for (const q of invites) await expect(q.locator("#resume")).toHaveText(attendus[i], { timeout: 9000 });
    // Two against two only makes sense with four.
    await expect(a.locator("#ligneEquipes")).toBeVisible({ visible: i === 2 });
  }
  await expect(a.locator("#sharing")).toBeHidden();
  await a.locator('[data-v="equipes"]').tap();
  for (const q of invites) await expect(q.locator("#resume")).toHaveText("2 contre 2 · 5 minutes");
  // A fifth one is told why he cannot come in, and may try again.
  const e = await telephone(browser, "Eve");
  await rejoindre(e, code);
  await expect(e.locator("#roomStatus")).toHaveText("Le salon est complet.", { timeout: 60000 });
  // Somebody leaves: the room stays open, the game changes, and the fifth gets in.
  await invites[2].locator("#leave").tap();
  await expect(a.locator("#salle li")).toHaveCount(3, { timeout: 20000 });
  await expect(invites[0].locator("#resume")).toHaveText("Chacun pour soi · 5 minutes");
  await e.locator("#reessayer").tap();
  await expect(a.locator("#salle")).toContainText("Eve", { timeout: 60000 });
  for (const q of [...invites.slice(0, 2), e]) await q.locator("#leave").tap();
  await expect(a.locator("#salle li")).toHaveCount(1, { timeout: 20000 });
  await expect(a.locator("#loadstatus")).not.toHaveText("SALON FERMÉ");
  await expect(a.locator("#start")).toBeHidden();
});

test("Salon : code mal tapé, ligne perdue puis retrouvée", async ({ browser }) => {
  test.setTimeout(240000);
  const b = await telephone(browser, "Bob");
  await rejoindre(b, "ABC");
  expect(await b.locator("#roomCode").evaluate((f: HTMLInputElement) => f.validationMessage)).toContain("cinq caractères");
  await expect(b.locator("#creer")).toBeVisible();
  const a = await telephone(browser, "Ana");
  await a.locator("#creer").tap();
  await expect(a.locator("#salle li")).toHaveCount(1, { timeout: 60000 });
  // The whole link, as copied: what is sent to a friend.
  const lien = "https://exemple.fr/?carte=ferme#" + (await a.locator("#token").innerText());
  await rejoindre(b, lien);
  await expect(a.locator("#salle")).toContainText("Bob", { timeout: 60000 });
  // The direct line breaks while they wait: the guest comes back by himself, once.
  await b.evaluate(() => (window as any).salon.rompre());
  await expect(b.locator("#roomStatus")).toContainText("retente", { timeout: 9000 });
  await expect(b.locator("#salle")).toContainText("Ana", { timeout: 60000 });
  await expect(a.locator("#salle li")).toHaveCount(2);
  await expect(b.locator("#start")).toHaveText("JE SUIS PRÊT");
});

/** What goes from one player to the other, whatever happens to the lines underneath. */
const presents = async (a: Page, b: Page) => {
  await expect(a.locator("#salle li")).toHaveCount(2);
  await expect(b.locator("#salle li")).toHaveCount(2);
};
const ouvertes = (p: Page) =>
  p.evaluate(() => (window as any).lignes.filter((l: WebSocket) => l.url.includes("/api/salon") && l.readyState === 1).length);

test("Relais : aucun lien direct, lignes renouvelées, coupure brève", async ({ browser }) => {
  test.setTimeout(240000);
  // Lines are renewed every two seconds here, instead of every four minutes.
  const a = await telephone(browser, "Ana", "&releve=2000"),
    b = await telephone(browser, "Bob", "&releve=2000");
  // Networks that let nothing through but ordinary web connections.
  for (const p of [a, b]) await p.evaluate(() => ((window as any).RTCPeerConnection = undefined));
  await a.locator("#creer").tap();
  await expect(a.locator("#salle li")).toHaveCount(1, { timeout: 60000 });
  await rejoindre(b, await a.locator("#token").innerText());
  await expect(a.locator("#salle")).toContainText("Bob", { timeout: 30000 });
  await a.waitForTimeout(9000);
  await presents(a, b);
  // Many lines have come and gone, one is left, and nobody has noticed.
  for (const p of [a, b]) {
    expect(await p.evaluate(() => (window as any).lignes.length)).toBeGreaterThan(4);
    expect(await ouvertes(p)).toBeLessThan(3);
  }
  // The guest goes from wifi to 4G, then the host: a few seconds without a network.
  for (const p of [b, a]) {
    await couper(p);
    await p.waitForTimeout(4000);
    await presents(a, b);
    await retablir(p);
    await expect.poll(() => ouvertes(p), { timeout: 9000 }).toBeGreaterThan(0);
  }
  await b.locator("#leave").tap();
  await expect(a.locator("#salle li")).toHaveCount(1, { timeout: 9000 });
  await a.close();
  await b.close();
});

test("Relais en panne : la liaison directe prend la suite", async ({ browser }) => {
  test.setTimeout(240000);
  const a = await telephone(browser, "Ana", "&sansrelais=1"),
    b = await telephone(browser, "Bob");
  await a.locator("#creer").tap();
  await expect(a.locator("#salle li")).toHaveCount(1, { timeout: 60000 });
  await rejoindre(b, await a.locator("#token").innerText());
  await expect(a.locator("#salle")).toContainText("Bob", { timeout: 60000 });
  await presents(a, b);
});
