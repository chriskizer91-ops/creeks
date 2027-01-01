// Packs src/ and assets/ into one self-contained html file: node tools/build.mjs [out.html]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { build } from "esbuild";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = process.argv[2] || path.join(root, "dist/low-water.html");
const r = await build({ entryPoints: [path.join(root, "src/game.js")], bundle: true, minify: !process.env.DEBUG, write: false, format: "iife", target: "es2022", loader: { ".glsl": "text" }, legalComments: "none" });
const b64 = (f) => fs.readFileSync(path.join(root, "assets", f)).toString("base64");
const pack = {};
for (const f of fs.readdirSync(path.join(root, "assets/pack")).sort()) if (!f.startsWith(".")) pack[f] = b64("pack/" + f);
const parts = {
  PACK: JSON.stringify(pack), TERRAIN: b64("terrain.bin.gz"), MAP: b64("map.jpg"),
  ATLAS: fs.readFileSync(path.join(root, "assets/atlas.html"), "utf8"),
  GAME: r.outputFiles[0].text.replace(/<\/script/g, "<\\/script"),
};
const html = fs.readFileSync(path.join(root, "src/shell.html"), "utf8").replace(/@@([A-Z]+)@@/g, (_, k) => parts[k]);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(out, (html.length / 1048576).toFixed(1) + " MB", "game " + (parts.GAME.length / 1024).toFixed(0) + " KB", "pack " + (parts.PACK.length / 1048576).toFixed(1) + " MB");
