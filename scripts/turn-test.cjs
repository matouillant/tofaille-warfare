new (require("node-turn"))({
  listeningIps: ["127.0.0.1"],
  relayIps: ["127.0.0.1"],
  authMech: "long-term",
  credentials: { local: "local" },
}).start();
require("peer").PeerServer({ host: "127.0.0.1", port: 9000, path: "/" });
// The relay itself, as it runs online.
import("../relais/api/salon.js").then((m) => m.default.listen(9100, "127.0.0.1"));
