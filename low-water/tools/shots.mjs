// node tools/shots.mjs page.html outPrefix view[,view...] [--w 1280 --h 720 --scale 1]
// Views run in parallel browsers. VIEWS below are the reference camera positions.
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
// hides the trees: for judging what grows under them
const BARE = "L.scene.traverse((m)=>{const f=m.material?.fragmentShader;if(m.isInstancedMesh&&f&&/low_bark_elm/.test(f)){m.material.visible=false;const d=m.material.userData.depth;d&&(d.visible=false)}});";
export const VIEWS = {
  title: null,
  heron: "L.spot(0)", gauge: "L.spot(1)", turtle: "L.spot(2)", kingfisher: "L.spot(3)", lake: "L.spot(4)", outlet: "L.spot(5)", ridge: "L.spot(6)",
  creekA: "L.creek(922,0,1.5,966,0)", creekB: "L.creek(700,2,1.5,745,0)", creekC: "L.creek(1290,-3,1.5,1330,0)",
  bank: "L.creek(905,6,1.5,930,-2)", kneel: "L.creek(912,3,.55,930,0,.1)", down: "L.creek(915,4.2,1.5,918,3.5,-.1)",
  trees: "L.look(683.1*1.52,621.7*1.52,1.6,Math.atan2(683.1-697,621.7-666),.02)",
  meadow: "L.look(650*1.52,700*1.52,1.6,2.6,-.06)", woods: "L.look(742.2*1.52,676.9*1.52,1.5,1.1,-.12)",
  blind: "L.look(640*1.52,655*1.52,1.6,Math.atan2(640-628,655-640),-.02)", sunward: "L.creek(960,0,1.4,915,0,1.2)",
  f_bur: BARE + "L.find(674.239,748.002,-.6,2)", f_sedge: BARE + "L.find(429.102,544.094,-.504,2)", f_aster: BARE + "L.find(709.171,692.8,-.617,2)",
  c_bur: BARE + "L.find(674.239,748.002,-.72,6)", c_sedge: BARE + "L.find(429.102,544.094,-.62,5)", c_aster: BARE + "L.find(709.171,692.8,-.66,6)",
  cat: BARE + "const c=L.scene.children.find((m)=>m.userData.track==='cattail'&&m.count>0),a=c&&c.instanceMatrix.array;L.look(a?a[12]+2.6:1380,a?a[14]-1.6:800,1.4,a?1.02:0,-.05)",
  trail: BARE + "L.look(735*1.52,661*1.52,1.6,Math.atan2(735-750,661-640),-.1)", dam: "L.look(470*1.52,395*1.52,1.6,2.6,-.25)", shed: BARE + "L.look(636*1.52,650*1.52,1.6,Math.atan2(8,-10),-.1)",
  sedgeW: BARE + "L.look(429.102*1.52-3,544.094*1.52-7,2.6,Math.atan2(-3,-8),-.2)", sedgeS: BARE + "L.look(429.102*1.52,544.094*1.52,1.4,Math.atan2(-L.St.sun.value.x,-L.St.sun.value.z),.3)",
  near: BARE + "L.look(650*1.52,700*1.52,.7,2.6,-.45)", sod: "L.look(700,720,1.6,2.9,-.12)", wood2: BARE + "L.look(742.2*1.52,676.9*1.52,1.5,1.1,-.35)", edge: BARE + "L.creek(905,5,1.1,912,-3)",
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
  p.on("console", (m) => { if (m.type() === "timeEnd") console.log(m.text()); if (m.type() === "error" || /THREE|shader/i.test(m.text())) errs.add(m.text().slice(0, 1500)); });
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
      if (o.includes("--count")) console.log(v, await p.evaluate(() => {
        const L = __lw, f = new L.ye.Frustum().setFromProjectionMatrix(new L.ye.Matrix4().multiplyMatrices(L.camera.projectionMatrix, L.camera.matrixWorldInverse)), n = {}; let all = 0;
        L.scene.traverseVisible((m) => {
          if (!m.isMesh || (m.frustumCulled && !f.intersectsObject(m))) return;
          const g = m.geometry, k = ((g.index || g.attributes.position).count / 3) * (m.isInstancedMesh ? m.count : g.isInstancedBufferGeometry ? g.instanceCount : 1);
          all += k; const key = m.userData.track || m.material.userData.track || "rest"; n[key] = (n[key] || 0) + Math.round(k);
        });
        return JSON.stringify({ all: Math.round(all), ...n });
      }));
    } catch (e) { errs.add(v + ": " + e.message.slice(0, 300)); }
  }
  await b.close();
}));
for (const e of errs) console.log("ERR", e);
console.log("done", names.length, "views");
