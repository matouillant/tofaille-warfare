/** Phones: full screen, orientation, screen kept awake, vibrations. */
const $ = (id: string) => document.getElementById(id)!;
export const tactile = matchMedia("(pointer:coarse)").matches;
const racine = document.documentElement as HTMLElement & {
  webkitRequestFullscreen?: () => void;
};
const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
const possible = !!(racine.requestFullscreen || racine.webkitRequestFullscreen);
/** Launched from the home screen: nothing of the browser is left to hide. */
const installe =
  matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches ||
  !!(navigator as any).standalone;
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
    if (tactile) await (screen.orientation as any)?.lock?.("landscape");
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
  document.addEventListener("fullscreenchange", suivre);
  document.addEventListener("webkitfullscreenchange", suivre);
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
}
