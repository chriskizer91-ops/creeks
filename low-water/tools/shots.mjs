// node tools/shots.mjs page.html outPrefix view[,view...] [--w 1280 --h 720 --scale 1]
// Views run in parallel browsers. VIEWS below are the reference camera positions.
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
export const VIEWS = {
  title: null,
  heron: "L.spot(0)", gauge: "L.spot(1)", turtle: "L.spot(2)", kingfisher: "L.spot(3)", lake: "L.spot(4)", outlet: "L.spot(5)", ridge: "L.spot(6)",
  creekA: "L.creek(922,0,1.5,966,0)", creekB: "L.creek(700,2,1.5,745,0)", creekC: "L.creek(1290,-3,1.5,1330,0)",
  bank: "L.creek(905,6,1.5,930,-2)", kneel: "L.creek(912,3,.55,930,0,.1)", down: "L.creek(915,4.2,1.5,918,3.5,-.1)",
  // trees track: specimens in a row on the lake bed, trunks close up, deep woods, the nest
  specA: "L.spec(0)", specB: "L.spec(5)", specC: "L.spec(10)", specD: "L.spec(15)",
  barkA: "L.spec(0,4,5)", barkB: "L.spec(4,4,5)", cedarN: "L.spec(15,5,2)", farN: "L.spec(0,24,8)",
  grove: "L.look(640*1.52,545*1.52,1.6,0.6,.05)", groveB: "L.look(700*1.52,800*1.52,1.6,2.2,.05)",
  nest: "L.look(622.566*1.52,659.97*1.52+.2,1.55,Math.PI,-.1)", logs: "L.look(671.5*1.52+2.6,741.9*1.52+2.6,1.5,.78,-.25)",
  nestN: "L.look(622.566*1.52+.1,659.97*1.52+.55,1.55,Math.PI+.1,-.25)",
  trees: "L.look(683.1*1.52,621.7*1.52,1.6,Math.atan2(683.1-697,621.7-666),.02)",
  meadow: "L.look(650*1.52,700*1.52,1.6,2.6,-.06)", woods: "L.look(742.2*1.52,676.9*1.52,1.5,1.1,-.12)",
  blind: "L.look(640*1.52,655*1.52,1.6,Math.atan2(640-628,655-640),-.02)", sunward: "L.creek(960,0,1.4,915,0,1.2)",
  flood: "L.stage(1.6);L.creek(922,0,1.5,966,0)", high: "L.look(880*1.52,760*1.52,28,2.2,-.35)", sky: "L.look(690*1.52,690*1.52,2,-1.2,.35)",
};
const [, , file, out, list = "title,heron", ...o] = process.argv;
const opt = (k, d) => (o.includes(k) ? Number(o[o.indexOf(k) + 1]) : d);
const w = opt("--w", 1280), h = opt("--h", 720), scale = opt("--scale", 1), wait = opt("--frames", 1);
const names = list === "all" ? Object.keys(VIEWS) : list.split(",");
const lanes = Math.min(opt("--lanes", 3), names.length);
const groups = Array.from({ length: lanes }, (_, i) => names.filter((_, j) => j % lanes === i));
const errs = new Set();
await Promise.all(groups.map(async (g) => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
  p.on("console", (m) => { if (m.type() === "error" || /THREE|shader/i.test(m.text())) errs.add(m.text().slice(0, 1500)); });
  p.on("pageerror", (e) => errs.add("PAGE " + e.message + "\n" + (e.stack || "").slice(0, 400)));
  await p.goto("file://" + file + "#lw");
  await p.waitForFunction(() => window.gameReady, null, { timeout: 90000 }).catch(() => errs.add("not ready"));
  const settle = (n) => p.evaluate((n) => __lw.step(n), n);
  // the title view has to come first: play() leaves it
  for (const v of g.sort((a) => (a === "title" ? -1 : 1))) {
    try {
      if (v !== "title") {
        if (await p.isVisible("#start")) await p.evaluate(() => __lw.play());
        const js = VIEWS[v] ?? v;
        await p.evaluate((js) => { const L = window.__lw; if (!js.includes("stage")) L.stage(0); (0, eval)("(L=>{" + js + "})")(L); }, js);
      }
      await settle(wait);
      const path = `${out}_${VIEWS[v] === undefined ? "custom" : v}.png`;
      if (o.includes("--ui")) await p.screenshot({ path, timeout: 60000 });
      else fs.writeFileSync(path, Buffer.from((await p.evaluate(() => __lw.png())).split(",")[1], "base64"));
    } catch (e) { errs.add(v + ": " + e.message.slice(0, 300)); }
  }
  await b.close();
}));
for (const e of errs) console.log("ERR", e);
console.log("done", names.length, "views");
