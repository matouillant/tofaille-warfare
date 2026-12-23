import { test, expect } from "@playwright/test";

test("Cache : rien n’est retéléchargé, une version périmée est remplacée", async ({ browser }) => {
  test.setTimeout(240000);
  const ctx = await browser.newContext({
    serviceWorkers: "allow",
    viewport: { width: 640, height: 400 },
  });
  const pret = async () => {
    const page = await ctx.newPage();
    await page.goto("/?libre&carte=ferme");
    await expect(page.locator("body")).toHaveAttribute("data-monde", "pret", { timeout: 90000 });
    return page;
  };
  const contenu = (page: any) =>
    page.evaluate(async () => {
      const c = await caches.open("tofaille-1");
      return (await c.keys()).map((r) => r.url);
    });
  const page = await pret();
  // The first visit fills the store, including what was fetched before the worker.
  const voulus = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((e) => e.name)
      .filter((n) => n.startsWith(location.origin) && /\?v=|-[\w-]{8}\.(js|css|wasm)$/.test(n)),
  );
  expect(voulus.length).toBeGreaterThan(50);
  await expect
    .poll(async () => {
      const c = await contenu(page);
      return [...new Set(voulus)].filter((u) => !c.includes(u));
    }, { timeout: 60000 })
    .toEqual([]);
  await page.close();

  // Second visit, without any network at all.
  await ctx.setOffline(true);
  const deux = await pret();
  const servis = await deux.evaluate(() => {
    const e = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    return { n: e.length, sans: e.filter((r) => r.name.startsWith(location.origin) && !r.workerStart).map((r) => r.name) };
  });
  expect(servis.n).toBeGreaterThan(50);
  expect(servis.sans.filter((n) => !/sw\.js$/.test(n))).toEqual([]);
  await ctx.setOffline(false);

  // The right version drives the old one out; a wrong content is never kept.
  const porcs = await deux.evaluate(async () => {
    const c = await caches.open("tofaille-1"),
      lire = async () => (await c.keys()).map((r) => r.url).filter((u) => /porc\.glb/.test(u)),
      attendre = () => new Promise((r) => setTimeout(r, 700)),
      [bonne] = await lire();
    await (await fetch(bonne.split("?")[0] + "?v=1111111111")).arrayBuffer();
    await attendre();
    const fausse = await lire();
    await c.delete(bonne);
    await c.put(bonne.split("?")[0] + "?v=0000000000", new Response("vieux"));
    await (await fetch(bonne)).arrayBuffer();
    await attendre();
    return { bonne, fausse, fin: await lire() };
  });
  expect(porcs.fausse).toEqual([porcs.bonne]);
  expect(porcs.fin).toEqual([porcs.bonne]);
  await ctx.close();
});
