// node tools/shots.mjs page.html outPrefix view[,view...] [--w 1280 --h 720 --scale 1]
// Views run in parallel browsers. VIEWS below are the reference camera positions.
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
// hides the trees: for judging what grows under them
const BARE = "L.scene.traverse((m)=>{const f=m.material?.fragmentShader;if(m.isMesh&&f&&/uniform sampler2D bark,barkN/.test(f)){m.material.visible=false;const d=m.material.userData.depth;d&&(d.visible=false)}});";
// stand d metres from lichen cluster i, h above it, and look at it
const LOOKAT = "const at=(i,d,h,k=1)=>{const s=L.lichen[i],V=L.ye.Vector3,o=new V(s.side.x,0,s.side.z).normalize().multiplyScalar(d*k),p=s.p.clone().addScaledVector(s.up,.07);L.look(p.x+o.x,p.z+o.z,p.y+h,Math.atan2(o.x,o.z),-Math.atan2(h,d),1)};";
export const VIEWS = {
  title: null,
  heron: "L.spot(0)", gauge: "L.spot(1)", turtle: "L.spot(2)", kingfisher: "L.spot(3)", lake: "L.spot(4)", outlet: "L.spot(5)", ridge: "L.spot(6)",
  creekA: "L.creek(922,0,1.5,966,0)", creekB: "L.creek(700,2,1.5,745,0)", creekC: "L.creek(1290,-3,1.5,1330,0)",
  bank: "L.creek(905,6,1.5,930,-2)", kneel: "L.creek(912,3,.55,930,0,.1)", down: "L.creek(915,4.2,1.5,918,3.5,-.1)",
  // trees track: specimens in a row on the lake bed, trunks close up, deep woods, the nest
  specA: "L.spec(0)", specB: "L.spec(5)", specC: "L.spec(10)", specD: "L.spec(20)",
  barkA: "L.spec(0,4,5)", barkB: "L.spec(4,4,5)", cedarN: "L.spec(20,5,2)", farN: "L.spec(0,24,8)",
  grove: "L.look(640*1.52,545*1.52,1.6,0.6,.05)", groveB: "L.look(700*1.52,800*1.52,1.6,2.2,.05)",
  nest: "L.look(622.566*1.52,659.97*1.52+.2,1.55,Math.PI,-.1)", logs: "L.look(671.5*1.52+2.6,741.9*1.52+2.6,1.5,.78,-.25)",
  nestN: "L.look(622.566*1.52+.1,659.97*1.52+.55,1.55,Math.PI+.1,-.25)",
  trees: "L.look(683.1*1.52,621.7*1.52,1.6,Math.atan2(683.1-697,621.7-666),.02)",
  meadow: "L.look(650*1.52,700*1.52,1.6,2.6,-.06)", woods: "L.look(742.2*1.52,676.9*1.52,1.5,1.1,-.12)",
  blind: "L.look(640*1.52,655*1.52,1.6,Math.atan2(640-628,655-640),-.02)", sunward: "L.creek(960,0,1.4,915,0,1.2)",
  flood: "L.stage(1.6);L.creek(922,0,1.5,966,0)", high: "L.look(880*1.52,760*1.52,28,2.2,-.35)", deck: "L.creek(1068,0,1.5,1068,0);let b=L.along(1068,0);L.look(b[0]+.6*Math.cos(.997)*-9,b[1]+.6*9*Math.sin(.997),6.1,-.55,-.12,1)", gaugeC: "L.creek(1068,0,0,1068,0);L.creek(1071,5,1.5,1066.9,2.2,3.6)",
  blindB: "L.look(499.5*1.52,683*1.52,1.6,Math.atan2(499.5-493,683-685),0)", blindC: "L.look(630.5*1.52,643.5*1.52,1.6,Math.atan2(2.5,3.5),0)", tower: "L.look(217*1.52,398*1.52,1.7,Math.atan2(217-197.5,398-385.6),-.02)", chute: "L.look(99*1.52,520*1.52,4.1,Math.atan2(99-157,520-578),-.17)", outletB: "L.creek(66,0,1.5,50,0,3.5)", sign: "L.look(L.trail[14][0]+4.2,L.trail[14][1]+5.6,1.5,.14,-.03)", wallA: "L.look(99*1.52,566*1.52,1.7,Math.atan2(99-110,566-580),.05)", inside: "L.look(630*1.52+.3,641.5*1.52+.5,1.62,1.3,-.12)", outletC: "L.creek(50,4,1.6,38,-1,2.5)",
  gaugeD: "L.scene.children.filter(o=>o.isInstancedMesh).forEach(o=>L.scene.remove(o));let b=L.along(1068,0),c=Math.cos(.997),s=Math.sin(.997),P=(x,z)=>[b[0]+x*c+z*s,b[1]-x*s+z*c],q=P(5.6,7.6);L.look(q[0],q[1],6.1,.997+.38,-.06,1)", staff: "L.scene.children.filter(o=>o.isInstancedMesh).forEach(o=>L.scene.remove(o));let b=L.along(1068,0),c=Math.cos(.997),s=Math.sin(.997),P=(x,z)=>[b[0]+x*c+z*s,b[1]-x*s+z*c],q=P(4.6,6.4);L.look(q[0],q[1],1.2,.997+.1,-.05,1)",
  p08: "L.look(197*1.52,406*1.52,40,Math.atan2(197-374,406-351),-.2)", rings: "L.creek(918,2.2,1.1,921,1,-.3);let p=L.along(921,1);for(let i=0;i<3;i++){let q=L.along(919.4+i*1.3,1.1-i*.9);L.ring(q[0],q[1],L.St.time.value-1.6+i*.55)}", p07: "L.stage(1.2);L.look(252.2*1.52,451.5*1.52,12.25,Math.atan2(252.2-305,451.5-510),-.285)", p00: "L.look(700*1.52,640*1.52,1.5,Math.atan2(700-676,640-672),-.05);document.getElementById('lakeMode').click()",
  floodMax: "L.stage(2.9);L.look(880*1.52,760*1.52,45,2.2,-.45)", floodMaxB: "L.stage(2.9);L.creek(700,2,1.5,745,0)", high2: "L.look(700*1.52,700*1.52,70,1.2,-.5)",
  lakeFull: "document.getElementById('lakeMode').click();L.spot(4)", leaves: "L.creek(918,2.2,1.1,921,1,-.3)", floodB: "L.stage(1.6);L.creek(1010,0,1.5,1060,0)", gaugeB: "L.creek(1078,-1,1.5,1068,3.5,1.6)", sky: "L.look(690*1.52,690*1.52,2,-1.2,.35)",
  // on top of the dam in the wind: along the crest both ways, over the lake, down the grass, the foot of the riprap
  crest: "L.look(470*1.52,(427.7-.15536*470)*1.52+.5,1.62,Math.PI/2+.17,-.05);L.later(7)", crestW: "L.look(470*1.52,(427.7-.15536*470)*1.52+.5,1.62,-Math.PI/2+.1,-.06)", lakeN: "L.look(470*1.52,(427.7-.15536*470)*1.52-3,1.62,.25,-.1)",
  slopeG: "L.look(470*1.52,(427.7-.15536*470)*1.52+9,1.4,Math.PI-.6,-.22);L.later(7)", rip: "L.look(470*1.52,(427.7-.15536*470)*1.52-25,1.6,1.1,-.16)", aerial: "L.look(600*1.52,620*1.52,130,2.6,-.35)", ridgeT: "L.spot(6);L.later(31)", p08T: "L.look(197*1.52,406*1.52,40,Math.atan2(197-374,406-351),-.2);L.later(47)", aerialN: "L.look(560*1.52,520*1.52,60,-.5,-.16);L.later(47)", lakeT: "L.look(470*1.52,(427.7-.15536*470)*1.52-1,1.62,-.5,-.08);L.later(19)",
  // golden-eye lichen: 25 cm away at 3x, the same by eye, and its limb from 3 m
  lichen: LOOKAT + "at(0,.25,.07);L.zoom(30)", lichenN: LOOKAT + "at(0,.3,.1)", lichenW: LOOKAT + "at(0,3,.25)", lichenB: LOOKAT + "at(4,.3,.15,-1);L.zoom(30)", lichenC: LOOKAT + "at(6,1.2,.2)", lichenD: LOOKAT + "at(4,3,.9)",
  nestC: "L.look(622.566*1.52+.03,659.97*1.52+.78,1.45,Math.PI,.03);L.zoom(34)", barkC: "L.spec(1,2.2,3)", barkD: "L.spec(4,2.2,3)",
  // the animals, close: orbit(find, distance, height, angle, fov)
  heron3: "L.orbit(0,3,.9,1.1,28)", heronF: "L.orbit(0,6,1.3,.1,16)", heronB: "L.orbit(0,8,1.5,-1.9,14)", heronZ: "L.orbit(0,8,.7,-1.35,15)",
  turtle1: "L.orbit(2,1.6,.75,1.5,26)", turtleB: "L.orbit(2,1.8,.9,-1.2,26)", turtleZ: "L.orbit(2,3,1,.8,16)",
  king1: "L.orbit(3,1.7,.2,1.4,22)", kingB: "L.orbit(3,2,.3,-1.6,22)", kingZ: "L.orbit(3,1.1,.1,.5,20)",
  fish: "L.creek(924.5,1.2,1.3,925.8,-.3,-.5);L.zoom(40)", fish2: "L.creek(683,2.5,1.2,683.5,0,-.3);L.zoom(32)",
  deer: "L.look(648*1.52,700*1.52,1.6,Math.atan2(648-620,700-673),-.01);L.zoom(14)", deerW: "L.look(648*1.52,700*1.52,1.6,Math.atan2(648-620,700-673),-.01)",
  vulture: "L.look(670*1.52,690*1.52,1.6,Math.atan2(670-682,690-668),.95);L.zoom(50)",
  f_bur: BARE + "L.find(674.239,748.002,-.6,2)", f_sedge: BARE + "L.find(429.102,544.094,-.504,2)", f_aster: BARE + "L.find(709.171,692.8,-.617,2)",
  c_bur: BARE + "L.find(674.239,748.002,-.72,6)", c_sedge: BARE + "L.find(429.102,544.094,-.62,5)", c_aster: BARE + "L.find(709.171,692.8,-.66,6)",
  cat: BARE + "const c=L.scene.children.find((m)=>m.userData.track==='cattail'&&m.count>0),a=c&&c.instanceMatrix.array;L.look(a?a[12]+2.6:1380,a?a[14]-1.6:800,1.4,a?1.02:0,-.05)",
  // the morning's hike: on the leafy path above the creek, water down on the left
  hike: "let a=L.trail[219],b=L.trail[246];L.look(a[0],a[1],1.6,Math.atan2(a[0]-b[0],a[1]-b[1])-.05,.13)", hikeDown: "let a=L.trail[219],b=L.trail[246];L.look(a[0],a[1],1.6,Math.atan2(a[0]-b[0],a[1]-b[1]),-.42)",
  hikeA: "let a=L.trail[166],b=L.trail[186];L.look(a[0],a[1],1.6,Math.atan2(a[0]-b[0],a[1]-b[1])+.12,.1)", hikeB: "let a=L.trail[166],b=L.trail[186];L.look(a[0],a[1],1.6,Math.atan2(a[0]-b[0],a[1]-b[1]),-.3)",
  hikeC: "let a=L.trail[226],b=L.trail[250];L.look(a[0],a[1],1.6,Math.atan2(a[0]-b[0],a[1]-b[1]),.02)", hikeD: "let a=L.trail[560],b=L.trail[585];L.look(a[0],a[1],1.6,Math.atan2(a[0]-b[0],a[1]-b[1]),.02)", hikeE: "let a=L.trail[880],b=L.trail[905];L.look(a[0],a[1],1.6,Math.atan2(a[0]-b[0],a[1]-b[1]),.02)",
  specE: "L.spec(15,4,3,1.2)", specF: "L.spec(17,3.4,3,1.5)", vine: "L.spec(0,5,2)",
  trail: BARE + "L.look(735*1.52,661*1.52,1.6,Math.atan2(735-750,661-640),-.1)", dam: "L.look(470*1.52,395*1.52,1.6,2.6,-.25)", shed: BARE + "L.look(636*1.52,650*1.52,1.6,Math.atan2(8,-10),-.1)",
  sedgeW: BARE + "L.look(429.102*1.52-3,544.094*1.52-7,2.6,Math.atan2(-3,-8),-.2)", sedgeS: BARE + "L.look(429.102*1.52,544.094*1.52,1.4,Math.atan2(-L.St.sun.value.x,-L.St.sun.value.z),.3)",
  near: BARE + "L.look(650*1.52,700*1.52,.7,2.6,-.45)", sod: "L.look(700,720,1.6,2.9,-.12)", wood2: BARE + "L.look(742.2*1.52,676.9*1.52,1.5,1.1,-.35)", edge: BARE + "L.creek(905,5,1.1,912,-3)",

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
