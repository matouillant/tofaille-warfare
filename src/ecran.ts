/** Phones: full screen, orientation, screen kept awake, vibrations. */
const $ = (id: string) => document.getElementById(id)!;
export const tactile = matchMedia("(pointer:coarse)").matches;
/**
 * A page that is left takes the full screen away with it, and a browser only gives it
 * back after another tap. So, in full screen, another map opens in a frame that covers
 * this page: the page itself, which holds the full screen, stays.
 */
type Hote = { aller(url: string): void; marges(): string[]; installe: boolean };
const hote: Hote | undefined = (() => {
  try {
    return window.parent !== window ? (window.parent as any).__tofaille : undefined;
  } catch {
    return undefined;
  }
})();
/** The page that holds the full screen. */
const doc = (hote ? window.parent.document : document) as Document & {
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void;
};
const racine = doc.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
const possible = !!(racine.requestFullscreen || racine.webkitRequestFullscreen);
/**
 * Launched from the home screen: nothing of the browser is left to hide. A frame opened
 * in full screen would believe it too: only the page above, at its start, can tell.
 */
const installe =
  hote?.installe ??
  (matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches ||
    !!(navigator as any).standalone);
const plein = () => !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);
const cle = "tofaille.pleinEcran";
let voulu = tactile;
try {
  voulu = (localStorage.getItem(cle) ?? String(tactile)) === "true";
} catch {}
function retenir(oui: boolean) {
  voulu = oui;
  try {
    localStorage.setItem(cle, String(oui));
  } catch {}
}
async function entrer() {
  if (!possible || plein()) return;
  try {
    if (racine.requestFullscreen) await racine.requestFullscreen({ navigationUI: "hide" });
    else racine.webkitRequestFullscreen!();
    // Held sideways, the thumbs do not hide the game. Not every phone allows it.
    if (tactile) await (doc.defaultView!.screen.orientation as any)?.lock?.("landscape");
  } catch {}
}
function sortir() {
  if (doc.exitFullscreen) void doc.exitFullscreen().catch(() => {});
  else doc.webkitExitFullscreen?.();
}
function basculer() {
  retenir(!plein());
  if (plein()) sortir();
  else void entrer();
}
/** To be called from the tap that starts the game. */
export function pleinEcranVoulu() {
  if (tactile && voulu) void entrer();
}
export function initEcran(quitte: () => void) {
  for (const id of ["ecran", "ecranJeu"]) {
    const b = $(id);
    b.hidden = !possible || installe;
    // In the game, touches are cancelled to avoid menus: no click would come.
    b.addEventListener("pointerup", (e) => {
      if (e.pointerType !== "mouse") basculer();
    });
    b.addEventListener("click", (e) => {
      if ((e as PointerEvent).pointerType === "mouse" || !e.detail) basculer();
    });
  }
  // iPhone: Safari keeps its bars, except for a game put on the home screen.
  $("astuceEcran").hidden = possible || installe || !tactile;
  let avant = false;
  const suivre = () => {
    const oui = plein();
    for (const id of ["ecran", "ecranJeu"]) {
      $(id).setAttribute("aria-pressed", String(oui));
      $(id).setAttribute("aria-label", oui ? "Quitter le plein écran" : "Plein écran");
    }
    // Left by the system's own gesture in the middle of a game: a pause is welcome.
    if (avant && !oui && tactile) quitte();
    avant = oui;
  };
  suivre();
  const noms = ["fullscreenchange", "webkitfullscreenchange"];
  for (const n of noms) doc.addEventListener(n, suivre);
  // The page above outlives this frame: do not leave anything on it.
  addEventListener("pagehide", () => noms.forEach((n) => doc.removeEventListener(n, suivre)));
  if (hote) {
    // The notch is only known to the page above.
    const marges = () =>
      hote.marges().forEach((m, i) =>
        document.documentElement.style.setProperty(["--mh", "--md", "--mb", "--mg"][i], m),
      );
    marges();
    addEventListener("resize", marges);
  }
}

// ---- From one map to another ------------------------------------------------------
let quitterMonde = () => {};
/** What to stop and give back before another world is loaded. */
export function surDepart(f: () => void) {
  quitterMonde = f;
}
let cadre: HTMLIFrameElement | undefined;
function ouvrir(url: string) {
  const sonde = document.createElement("div");
  sonde.style.cssText =
    "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
  document.body.append(sonde);
  (window as any).__tofaille = {
    installe,
    // Called from inside the frame, which is about to disappear: let it finish first.
    aller: (u: string) => setTimeout(() => remplacer(u)),
    marges: () => {
      const c = getComputedStyle(sonde);
      return [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft];
    },
  } satisfies Hote;
  remplacer(url);
}
function remplacer(url: string) {
  cadre?.remove();
  cadre = document.createElement("iframe");
  cadre.id = "cadre";
  cadre.title = "Tofaille Warfare";
  cadre.allow = "autoplay; fullscreen; screen-wake-lock; clipboard-write; web-share; gamepad";
  cadre.onload = () => cadre?.contentWindow?.focus();
  cadre.src = url;
  document.body.append(cadre);
  document.body.classList.add("encadre");
  // A reload, or a copied address, must lead to the map being played.
  history.replaceState(null, "", url);
}
/** Goes to another map, or starts this one afresh, without leaving the full screen. */
export function allerA(url: string) {
  if (!hote && !plein()) {
    if (url === location.href) location.reload();
    else location.assign(url);
    return;
  }
  quitterMonde();
  if (hote) hote.aller(url);
  else ouvrir(url);
}

let veille: { release(): Promise<void> } | undefined;
/** A phone must not go to sleep during a wave. */
export async function resterAllume(oui: boolean) {
  if (!tactile) return;
  try {
    if (!oui) {
      const v = veille;
      veille = undefined;
      await v?.release();
    } else veille ??= await (navigator as any).wakeLock?.request("screen");
  } catch {}
}
export function vibrer(ms: number | number[]) {
  if (tactile) navigator.vibrate?.(ms);
}

// ---- Sensitivity ----------------------------------------------------------------
/** Multiplies the speed of the look, mouse and finger alike. */
export let sensibilite = 1;
/** Size of the page, read when it changes and not at every frame: reading it lays the page out. */
export const ecran = { l: innerWidth, h: innerHeight };
addEventListener("resize", () => {
  ecran.l = innerWidth;
  ecran.h = innerHeight;
});
/** One element of the display, only written to when something changes. */
class Case {
  private t?: string;
  private w?: string;
  private c: Record<string, boolean> = {};
  constructor(readonly el: HTMLElement) {}
  set texte(v: string) {
    // Others write there too, now and then.
    if (v === this.t && (v || !this.el.firstChild)) return;
    this.t = v;
    this.el.textContent = v;
  }
  set largeur(v: string) {
    if (v !== this.w) this.el.style.width = this.w = v;
  }
  classe(nom: string, oui: boolean) {
    if (this.c[nom] === oui) return;
    this.c[nom] = oui;
    this.el.classList.toggle(nom, oui);
  }
}
const cases = new Map<string, Case>();
export function ecrire(id: string) {
  let c = cases.get(id);
  if (!c) cases.set(id, (c = new Case($(id))));
  return c;
}
/** Frames per second, next to the map. */
let voirFps = false,
  images = 0,
  depuis = 0;
/** Back from the menu: the time spent there does not count. */
export function oublierImages() {
  depuis = images = 0;
  $("fps").textContent = "";
}
/** Once a frame drawn while playing. The figure changes twice a second, to stay readable. */
export function compterImage(t: number) {
  if (!voirFps) return;
  if (!depuis) {
    depuis = t;
    return;
  }
  const d = t - depuis;
  images++;
  if (d < 500) return;
  const n = Math.round((images * 1000) / d),
    o = $("fps");
  o.textContent = n + " FPS";
  o.className = n < 20 ? "bas" : n < 35 ? "moyen" : "";
  depuis = t;
  images = 0;
}
/** Only for thumbs: a mouse needs no help. */
export let aideVisee = 0; // 1: light, 2: strong
/** The weapon fires by itself at whoever is in the reticle. */
export let tirAuto = false;
export function reglerVisee() {
  const c = $("sensibilite") as HTMLInputElement,
    o = $("niveauVisee") as HTMLOutputElement,
    cleVisee = "tofaille.sensibilite";
  try {
    c.value = localStorage.getItem(cleVisee) ?? "100";
  } catch {}
  const lire = () => {
    sensibilite = c.valueAsNumber / 100;
    o.value = c.value + " %";
  };
  lire();
  c.oninput = () => {
    lire();
    try {
      localStorage.setItem(cleVisee, c.value);
    } catch {}
  };
  // Kept under the names of the former version: "false" meant no help at all.
  const garder = (cle: string, defaut: string) => {
    try {
      return localStorage.getItem(cle) ?? defaut;
    } catch {
      return defaut;
    }
  };
  const poser = (cle: string, v: string) => {
    try {
      localStorage.setItem(cle, v);
    } catch {}
  };
  const f = $("voir-fps") as HTMLInputElement;
  f.checked = garder("tofaille.fps", "false") === "true";
  const montrer = () => {
    voirFps = f.checked;
    $("fps").hidden = !voirFps;
    oublierImages();
  };
  montrer();
  f.onchange = () => {
    montrer();
    poser("tofaille.fps", String(f.checked));
  };
  for (const l of document.querySelectorAll<HTMLElement>(".tactile")) l.hidden = !tactile;
  const a = $("aide-visee") as HTMLSelectElement,
    t = $("tir-auto") as HTMLInputElement,
    d = $("disposition") as HTMLSelectElement;
  const vu = garder("tofaille.aideVisee", "2");
  a.value = vu === "false" ? "0" : vu === "1" ? "1" : vu === "0" ? "0" : "2";
  t.checked = garder("tofaille.tirAuto", "true") !== "false";
  d.value = garder("tofaille.disposition", "pouces") === "claw" ? "claw" : "pouces";
  const appliquer = () => {
    aideVisee = tactile ? Number(a.value) : 0;
    tirAuto = tactile && t.checked;
    document.body.classList.toggle("claw", tactile && d.value === "claw");
  };
  appliquer();
  a.onchange = t.onchange = d.onchange = () => {
    appliquer();
    poser("tofaille.aideVisee", a.value);
    poser("tofaille.tirAuto", String(t.checked));
    poser("tofaille.disposition", d.value);
  };
}
