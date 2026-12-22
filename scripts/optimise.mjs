// node scripts/optimise.mjs <in> <out> : WebP textures, quantized geometry, sparse animation tracks.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, resample, weld, quantize, textureCompress } from "@gltf-transform/functions";
import sharp from "sharp";
import fs from "node:fs";
const [src, dst] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const f of fs.readdirSync(src).filter((f) => f.endsWith(".glb"))) {
  const doc = await io.read(src + "/" + f);
  for (const a of doc.getRoot().listAnimations())
    for (const c of a.listChannels()) {
      const path = c.getTargetPath(), name = c.getTargetNode()?.getName() ?? "";
      const os = /Pelvis|Velo/.test(name) ;
      if ((path === "scale" && !/^rooster . UpperArm/.test(name)) || (path === "translation" && !os)) c.dispose();
    }
  await doc.transform(
    resample({ tolerance: 0.0004 }),
    textureCompress({ encoder: sharp, targetFormat: "webp", slots: /^(?!normalTexture)/, quality: 84 }),
    textureCompress({ encoder: sharp, targetFormat: "webp", slots: /^normalTexture$/, quality: 88 }),
    weld(), dedup(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 13, quantizeWeight: 8 }), prune(),
  );
  await io.write(dst + "/" + f, doc);
  const an = doc.getRoot().listAnimations().map((a) => a.getName()).join(",");
  console.log(f, (fs.statSync(dst + "/" + f).size / 1024) | 0, "KB", doc.getRoot().listSkins()[0]?.listJoints().length ?? 0, "joints", doc.getRoot().listMaterials().length, "mat", an);
}
