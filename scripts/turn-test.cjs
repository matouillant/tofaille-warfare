new (require("node-turn"))({
  listeningIps: ["127.0.0.1"],
  relayIps: ["127.0.0.1"],
  authMech: "long-term",
  credentials: { local: "local" },
}).start();
require("peer").PeerServer({ host: "127.0.0.1", port: 9000, path: "/" });
