/**
 * What has been downloaded once stays on the computer. Every file of `public/` is
 * asked for with the fingerprint of its content (`?v=`): the service worker keeps it
 * for ever, and only a file that has really changed gets a new address.
 */
import empreintes from "virtual:empreintes";

const racine = new URL(import.meta.env.BASE_URL, document.baseURI);
/** The same address, with the fingerprint of the file. */
export function actif(url: string) {
  if (/^(data|blob):/.test(url)) return url;
  const u = new URL(url, document.baseURI);
  if (u.origin !== racine.origin || u.search || !u.pathname.startsWith(racine.pathname)) return url;
  const v = empreintes[decodeURIComponent(u.pathname.slice(racine.pathname.length))];
  return v ? url + "?v=" + v : url;
}
const possible = import.meta.env.PROD && "serviceWorker" in navigator;
export function ouvrirCave() {
  if (!possible) return;
  performance.setResourceTimingBufferSize?.(1000);
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
}
/** On a first visit, files were fetched before the worker was there: hand them over. */
export function remplirCave() {
  if (!possible) return;
  const urls = performance
    .getEntriesByType("resource")
    .map((e) => e.name)
    .filter((n) => n.startsWith(racine.href));
  void navigator.serviceWorker.ready
    .then((r) => r.active?.postMessage({ urls }))
    .catch(() => {});
}
