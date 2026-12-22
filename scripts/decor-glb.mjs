// node scripts/decor-glb.mjs in.glb out.glb : quantized and meshopt-compressed for the web.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import fs from "node:fs";
const [src, dst] = process.argv.slice(2);
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(src);
doc.getLogger().warn = () => {};
await doc.transform(
  meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8 }),
);
await io.write(dst, doc);
console.log(dst, (fs.statSync(dst).size / 1024) | 0, "KB");
