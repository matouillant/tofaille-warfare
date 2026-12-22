import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { defineConfig, type Plugin } from "vite";

/** Fingerprints of the files of `public/`, so that browsers can keep them for ever. */
function empreintes(): Plugin {
  const id = "\0virtual:empreintes";
  let table: Record<string, string> = {};
  return {
    name: "empreintes",
    configResolved(c) {
      if (c.command !== "build") return;
      table = Object.fromEntries(
        readdirSync(c.publicDir, { recursive: true, withFileTypes: true })
          .filter((f) => f.isFile() && !/^sw\.js$|\.txt$/.test(f.name))
          .map((f) => {
            const chemin = join(f.parentPath, f.name);
            return [
              relative(c.publicDir, chemin).split(sep).join("/"),
              createHash("sha256").update(readFileSync(chemin)).digest("hex").slice(0, 10),
            ];
          })
          .sort(([a], [b]) => (a < b ? -1 : 1)),
      );
    },
    resolveId: (s) => (s === "virtual:empreintes" ? id : undefined),
    load: (s) => (s === id ? "export default " + JSON.stringify(table) : undefined),
    transformIndexHtml: (h) =>
      h.replace(/(src|href)="\.\/([^"?]+)"/g, (tout, a, f) => (table[f] ? `${a}="./${f}?v=${table[f]}"` : tout)),
  };
}
export default defineConfig({
  base: "./",
  plugins: [empreintes()],
  build: { target: "es2022", assetsInlineLimit: 0 },
});
