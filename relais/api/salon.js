/**
 * The relay: players who cannot reach each other directly meet here, over an ordinary
 * secure web connection that every network lets through. It knows nothing of the game
 * and stores nothing: rooms live in memory, as long as somebody is in them.
 *
 * ?code=F7K2Q&role=hote|invite&id=<own id>
 * Host   -> relay : "<guest id>|<message>"     relay -> host  : the same
 * Guest  -> relay : "<message>"                relay -> guest : the same
 * Relay's own words start with "!": !ok <instance>, !pris, !absent, !plein, !entre <id>, !sort <id>
 */
import http from "node:http";
import { randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";

const CODE = /^[FSC][A-HJ-NP-Z2-9]{4}$/;
const ID = /^[A-Za-z0-9-]{6,48}$/;
const ORIGINES = /^https?:\/\/(matouillant\.github\.io|localhost(:\d+)?|127\.0\.0\.1(:\d+)?|tofaille[a-z0-9-]*\.vercel\.app)$/;
const INSTANCE = randomUUID().slice(0, 8);
/** code -> { id, ws, invites: Map<id, ws> } */
const salons = new Map();
const INVITES = 6; // a few more than there are seats: the host is the one who refuses

const dire = (ws, mot) => ws?.readyState === 1 && ws.send(mot);
const finir = (ws, mot) => {
  dire(ws, mot);
  ws.close(4000);
};

const server = http.createServer((_req, res) => {
  res.setHeader("content-type", "text/plain; charset=utf-8");
  // Where it runs decides how late the players see each other.
  res.end("Relais de Tofaille Warfare · " + (process.env.VERCEL_REGION ?? "local"));
});
const wss = new WebSocketServer({
  server,
  maxPayload: 65536,
  verifyClient: ({ origin }) => ORIGINES.test(origin ?? ""),
});

wss.on("connection", (ws, req) => {
  const q = new URL(req.url, "http://relais").searchParams,
    code = q.get("code") ?? "",
    id = q.get("id") ?? "";
  ws.on("error", () => {});
  if (!CODE.test(code) || !ID.test(id)) return ws.close(4001);
  let salon = salons.get(code);

  if (q.get("role") === "hote") {
    if (salon && salon.id !== id && salon.ws.readyState === 1) return finir(ws, "!pris");
    if (salon?.id === id) {
      // The same host on a fresh line: his guests have noticed nothing.
      const ancien = salon.ws;
      salon.ws = ws;
      ancien.close(4000);
    } else {
      if (salons.size > 500) return finir(ws, "!plein");
      salons.set(code, (salon = { id, ws, invites: new Map() }));
    }
    dire(ws, "!ok " + INSTANCE);
    for (const i of salon.invites.keys()) dire(ws, "!entre " + i);
    ws.on("message", (brut) => {
      const s = brut.toString(),
        k = s.indexOf("|");
      if (k > 0) dire(salon.invites.get(s.slice(0, k)), s.slice(k + 1));
    });
    ws.on("close", () => {
      if (salon.ws !== ws) return;
      if (salons.get(code) === salon) salons.delete(code);
      for (const i of salon.invites.values()) finir(i, "!absent");
    });
    return;
  }

  if (!salon || salon.ws.readyState !== 1) return finir(ws, "!absent");
  const ancien = salon.invites.get(id);
  if (!ancien && salon.invites.size >= INVITES) return finir(ws, "!plein");
  salon.invites.set(id, ws);
  ancien?.close(4000);
  dire(ws, "!ok " + INSTANCE);
  if (!ancien) dire(salon.ws, "!entre " + id);
  ws.on("message", (brut) => dire(salon.ws, id + "|" + brut.toString()));
  ws.on("close", () => {
    if (salon.invites.get(id) !== ws) return;
    salon.invites.delete(id);
    dire(salon.ws, "!sort " + id);
  });
});

export default server;
