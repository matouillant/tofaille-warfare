/**
 * The line through the relay (see relais/api/salon.js): it goes through every network,
 * at home, at work or on the move. A relay connection lasts five minutes at most, and a
 * phone may change networks at any time: all this is mended here, and the game above
 * only ever sees one steady line.
 */
/** What the room needs from a line, whatever carries it. */
export type Ligne = {
  open: boolean;
  metadata?: unknown;
  send(msg: object): void;
  close(): void;
  on(quand: "open" | "close" | "error", f: () => void): unknown;
  on(quand: "data", f: (m: unknown) => void): unknown;
};
const params = new URLSearchParams(location.search),
  local = location.hostname === "127.0.0.1" && params.has("local");
const ADRESSE = local
  ? "ws://127.0.0.1:9100/api/salon"
  : "wss://tofaille-relais.vercel.app/api/salon";
/** A new line is laid before the relay cuts the old one. */
const RELEVE = (local && Number(params.get("releve"))) || 230_000;
/** How long the other side may stay silent before it is said to be gone. */
const PATIENCE = 12_000;
/** A slow line is catching up: more pictures would only make it later. */
const SATURE = 60_000;
/** Told again a moment later, these are out of date: no use keeping them. */
const fugace = (m: any) => m?.t === "frame" || m?.t === "pose" || m?.t === "ping";

class Canal implements Ligne {
  open = false;
  private attente: string[] = [];
  private suites: Record<string, ((m?: any) => void)[]> = {};
  private ferme = false;
  constructor(
    private passer: (s: string) => boolean,
    private raccrocher: () => void,
    private sature: () => boolean,
    readonly metadata?: unknown,
  ) {}
  on(quand: string, f: (m?: any) => void): unknown {
    return (this.suites[quand] ??= []).push(f);
  }
  dire(quand: string, m?: unknown) {
    for (const f of this.suites[quand] ?? []) f(m);
  }
  /** Whatever another player may send, it must not break the line. */
  entendre(s: string) {
    let m: unknown;
    try {
      m = JSON.parse(s);
    } catch {
      return;
    }
    this.dire("data", m);
  }
  ouvrir() {
    if (this.open || this.ferme) return;
    this.open = true;
    this.dire("open");
  }
  send(m: object) {
    if (this.ferme || (fugace(m) && this.sature())) return;
    // Millimetres are enough, and make the pictures half as heavy.
    const s = JSON.stringify(m, (_, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v));
    // In order: nothing overtakes what is still waiting.
    if (!this.attente.length && this.passer(s)) return;
    if (!fugace(m) && this.attente.length < 200) this.attente.push(s);
  }
  vider() {
    while (this.attente.length && this.passer(this.attente[0])) this.attente.shift();
  }
  close() {
    if (this.ferme) return;
    this.finir();
    this.raccrocher();
  }
  /** Over, from the other side or for want of a line. */
  finir() {
    if (this.ferme) return;
    this.ferme = true;
    this.open = false;
    this.dire("close");
  }
}

/** Keeps one socket open; `mot` hears the relay's own words, `recu` everything else. */
class Socle {
  private ws?: WebSocket;
  private instance = "";
  private minuteur = 0;
  private essais = 0;
  private fini = false;
  pret = false;
  constructor(
    private url: string,
    private mot: (nom: string, arg: string) => void,
    private recu: (s: string) => void,
    private etat: (pret: boolean) => void,
  ) {
    this.poser();
  }
  envoyer = (s: string) => {
    if (!this.pret || this.ws?.readyState !== 1) return false;
    this.ws.send(s);
    return true;
  };
  sature = () => (this.ws?.bufferedAmount ?? 0) > SATURE;
  /** `releve`: the old line is kept until the new one is accepted. `force`: it may be dead. */
  private poser(releve = false, force = false) {
    if (this.fini) return;
    const ws = new WebSocket(this.url);
    let accepte = false;
    const tropLong = window.setTimeout(() => ws.close(), 8000);
    ws.onmessage = ({ data }) => {
      const s = String(data);
      if (s.startsWith("!")) {
        const [nom, arg = ""] = s.slice(1).split(" ");
        if (nom === "ok") {
          clearTimeout(tropLong);
          // Somewhere the others are not: keep the old line as long as it lasts.
          if (releve && !force && this.pret && arg !== this.instance) {
            ws.onclose = null;
            ws.close();
            this.programmer(4000);
            return;
          }
          accepte = true;
          const ancien = this.ws;
          this.ws = ws;
          if (ancien && ancien !== ws) {
            ancien.onclose = null;
            // What was already on its way still counts.
            window.setTimeout(() => ancien.close(), 1500);
          }
          this.instance = arg;
          this.pret = true;
          this.essais = 0;
          this.programmer(RELEVE);
          this.etat(true);
        }
        // Turned away while the old line still holds: nothing has happened.
        if (accepte || !releve || !this.pret) this.mot(nom, arg);
      } else this.recu(s);
    };
    ws.onclose = () => {
      clearTimeout(tropLong);
      if (this.fini) return;
      if (accepte && this.ws !== ws) return;
      if (releve && this.pret && !accepte) return this.programmer(4000);
      this.pret = false;
      this.etat(false);
      this.programmer(Math.min(4000, 250 * 2 ** this.essais++), false);
    };
  }
  private programmer(ms: number, releve = true) {
    clearTimeout(this.minuteur);
    this.minuteur = window.setTimeout(() => this.poser(releve), ms);
  }
  /** Now rather than later: the game is back on screen. */
  presser() {
    if (this.fini) return;
    this.essais = 0;
    clearTimeout(this.minuteur);
    this.poser(this.pret, true);
  }
  fermer() {
    this.fini = true;
    this.pret = false;
    clearTimeout(this.minuteur);
    const ws = this.ws;
    // Let the last word leave first.
    window.setTimeout(() => ws?.close(), 150);
  }
}
const adresse = (code: string, role: "hote" | "invite", id: string) =>
  ADRESSE + "?" + new URLSearchParams({ code, role, id });

export type Accueil = { presser(): void; fermer(): void };
/** Host: opens the room on the relay. */
export function accueillirRelais(
  code: string,
  id: string,
  arrive: (l: Ligne) => void,
  etat: (pret: boolean) => void,
  pris: () => void,
): Accueil {
  const canaux = new Map<string, { c: Canal; depart: number }>();
  const partir = (i: string) => {
    const q = canaux.get(i);
    if (!q || q.depart) return;
    // Perhaps only a change of network: wait before telling anybody.
    q.depart = window.setTimeout(() => {
      canaux.delete(i);
      q.c.finir();
    }, PATIENCE);
  };
  const socle = new Socle(
    adresse(code, "hote", id),
    (nom, i) => {
      if (nom === "pris") pris();
      else if (nom === "sort") partir(i);
      else if (nom === "entre") {
        const connu = canaux.get(i);
        if (connu) {
          clearTimeout(connu.depart);
          connu.depart = 0;
          connu.c.vider();
          return;
        }
        const c: Canal = new Canal(
          (s) => !canaux.get(i)?.depart && socle.envoyer(i + "|" + s),
          () => {
            socle.envoyer(i + "|!fin");
            canaux.delete(i);
          },
          socle.sature,
          // The guest's own mark is the beginning of his name on the line.
          { cle: i.slice(0, 36) },
        );
        canaux.set(i, { c, depart: 0 });
        arrive(c);
        c.ouvrir();
      }
    },
    (s) => {
      const k = s.indexOf("|"),
        q = canaux.get(s.slice(0, k));
      if (!q) return;
      const m = s.slice(k + 1);
      if (m === "!fin") {
        canaux.delete(s.slice(0, k));
        q.c.finir();
        return;
      }
      q.c.entendre(m);
    },
    (pret) => {
      // Without a line of our own, everybody is out of reach; the relay names those who are back.
      if (!pret) for (const i of canaux.keys()) partir(i);
      etat(pret);
    },
  );
  return {
    presser: () => socle.presser(),
    fermer: () => socle.fermer(),
  };
}
let rang = 0;
/** Guest: a line to the host of `code`. `absent` is called when nobody holds that room. */
export function appelerRelais(code: string, cle: string, absent: () => void) {
  let depuis = 0,
    fini = false;
  const socle = new Socle(
    adresse(code, "invite", cle + "-" + ++rang),
    (nom) => {
      if (nom === "ok") {
        depuis = 0;
        c.ouvrir();
        c.vider();
      } else if (nom === "fin") {
        arreter();
        c.finir();
      } else if (nom === "absent" || nom === "plein") perdu();
    },
    (s) => c.entendre(s),
    (pret) => !pret && perdu(),
  );
  const arreter = () => {
    fini = true;
    clearInterval(garde);
    socle.fermer();
  };
  const perdu = () => {
    if (fini) return;
    if (!c.open) {
      // Never got through: say so at once, the caller decides what comes next.
      arreter();
      absent();
    } else depuis ||= performance.now();
  };
  const c: Canal = new Canal(
    socle.envoyer,
    () => {
      socle.envoyer("!fin");
      arreter();
    },
    socle.sature,
  );
  const garde = window.setInterval(() => {
    if (c.open && depuis && performance.now() - depuis > PATIENCE) {
      arreter();
      c.finir();
    }
  }, 500);
  return { ligne: c as Ligne, presser: () => socle.presser() };
}
