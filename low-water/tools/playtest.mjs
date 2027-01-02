// Play test: drives the real page through its own buttons, keys and touches.
//   node tools/playtest.mjs page.html [part,part...] [--lanes 2] [--out dir]
// Parts are independent browsers, each about a minute; without a list all of them run. Exit code 1 when a check fails.
import fs from "fs";
import path from "path";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const argv = process.argv.slice(2), file = path.resolve(argv[0]);
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const out = opt("--out", "/tmp/playtest"), lanes = Number(opt("--lanes", 2));
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;

// One page with helpers. `blind` skips drawing: rules, UI and physics only, so a step costs about a millisecond.
async function open(part, o = {}) {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
  const ctx = await b.newContext({ viewport: { width: o.w || 640, height: o.h || 360 }, deviceScaleFactor: o.scale || 1, hasTouch: !!o.touch, isMobile: !!o.touch });
  if (o.seed) await ctx.addInitScript(o.seed);
  const p = await ctx.newPage();
  const log = [];
  const T = {
    p, ctx, log,
    ok(name, good, note = "") { log.push([!!good, name, note]); if (!good) failed++; console.log(`${good ? "pass" : "FAIL"}  ${part}: ${name}${note !== "" ? "  [" + note + "]" : ""}`); return !!good; },
    ev: (f, a) => p.evaluate(f, a),
    step: (n = 1) => p.evaluate((n) => __lw.step(n), n),
    info: () => p.evaluate(() => __lw.info()),
    // drawing off or on
    blind: (on = true) => p.evaluate((on) => { const r = __lw.renderer(); r.draw ||= r.render; r.render = on ? () => {} : r.draw; }, on),
    click: (sel) => p.click(sel, { timeout: 8000 }),
    async key(code, steps) { await p.keyboard.down(code); await T.step(steps); await p.keyboard.up(code); },
    async shot(name, ui = true) {
      const f = `${out}/${name}.png`;
      if (ui) await p.screenshot({ path: f, timeout: 60000 });
      else fs.writeFileSync(f, Buffer.from((await p.evaluate(() => __lw.png())).split(",")[1], "base64"));
    },
    errors: [],
    async close() {
      T.ok("no console errors", !T.errors.length, T.errors.slice(0, 4).join(" | ").slice(0, 900));
      await b.close();
    },
  };
  p.on("console", (m) => { if (m.type() === "error" || (/THREE|GL_INVALID|shader/i.test(m.text()) && !/Context (Lost|Restored)/.test(m.text()))) T.errors.push(m.text().slice(0, 400)); });
  p.on("pageerror", (e) => T.errors.push("PAGE " + e.message + " " + (e.stack || "").slice(0, 300)));
  if (!o.raw) {
    await p.goto("file://" + file + (o.hash ?? "#lw"), { waitUntil: "commit" });
    await p.waitForFunction(() => window.gameReady, null, { timeout: 100000 });
  }
  return T;
}
const near = (a, b, d) => Math.abs(a - b) <= d;
const D = Math.PI / 180;

export const PARTS = {
  // start button, keys, drag, kneel, zoom, aim, fly, help, sound, skipping a stone
  async controls(T) {
    const { p } = T;
    T.ok("title shows and start is ready", (await p.isVisible("#title")) && (await p.isEnabled("#start")) && /Start/.test(await p.textContent("#start")));
    await T.shot("title");
    await T.blind();
    await T.click("#start"); await T.step(3);
    let a = await T.info(), b;
    T.ok("start leaves the title", a.on && !(await p.isVisible("#title")) && (await p.isVisible("#play")));
    T.ok("first find is the heron, in frame", a.next === 0 && a.focus === 0, JSON.stringify([a.next, a.focus]));
    for (const [k, want] of [["KeyW", [0, -1]], ["ArrowUp", [0, -1]], ["KeyS", [0, 1]], ["KeyA", [-1, 0]], ["KeyD", [1, 0]], ["ArrowRight", [1, 0]]]) {
      a = await T.info(); await T.key(k, 20); b = await T.info();
      const dx = b.x - a.x, dz = b.z - a.z, r = dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw), f = dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw);
      T.ok(k + " walks", near(r, want[0] * 1.73, 0.15) && near(f, want[1] * 1.73, 0.15), r.toFixed(2) + " " + f.toFixed(2));
    }
    a = await T.info(); await p.keyboard.down("ShiftLeft"); await T.key("KeyW", 20); await p.keyboard.up("ShiftLeft"); b = await T.info();
    T.ok("Shift runs", near(Math.hypot(b.x - a.x, b.z - a.z), 11.9, 0.8), Math.hypot(b.x - a.x, b.z - a.z).toFixed(1));
    a = await T.info(); await T.step(5); b = await T.info();
    T.ok("letting go stops", Math.hypot(b.x - a.x, b.z - a.z) < 1e-6);
    a = await T.info();
    await p.mouse.move(300, 180); await p.mouse.down(); await p.mouse.move(380, 200, { steps: 4 }); await p.mouse.up(); await T.step(2); b = await T.info();
    T.ok("drag looks around", b.yaw > a.yaw + 0.2 && b.pitch > a.pitch + 0.03, (b.yaw - a.yaw).toFixed(2) + " " + (b.pitch - a.pitch).toFixed(2));
    await p.keyboard.down("KeyW"); await p.evaluate(() => window.dispatchEvent(new Event("blur"))); a = await T.info(); await T.step(5); b = await T.info(); await p.keyboard.up("KeyW");
    T.ok("losing focus lets go of the keys", Math.hypot(b.x - a.x, b.z - a.z) < 1e-6);
    // zoom
    const fov = [(await T.info()).fov];
    for (let i = 0; i < 3; i++) { await T.click("#zoom"); await T.step(); fov.push((await T.info()).fov); }
    T.ok("zoom goes 1x 3x 6x 1x", fov[1] < fov[0] / 2.2 && fov[2] < fov[1] / 1.7 && near(fov[3], fov[0], 0.01), fov.map((x) => x.toFixed(1)).join(" "));
    // aim
    await T.click("#aim"); await T.step(2);
    b = await T.ev(() => { const L = __lw, i = L.info(), f = L.finds[i.next].pos.clone().project(L.camera); return [f.x, f.y, f.z]; });
    T.ok("aim faces the next find", near(b[0], 0, 0.1) && b[2] < 1, b.map((x) => x.toFixed(2)).join(" "));
    // fly
    a = await T.info(); await T.click("#fly"); await T.step(150); b = await T.info();
    T.ok("fly rises above the trees", b.fly && b.y > a.y + 50, b.y.toFixed(1));
    await T.key("KeyW", 30); let c = await T.info();
    T.ok("fly moves fast", Math.hypot(c.x - b.x, c.z - b.z) > 15);
    await p.keyboard.press("KeyF"); await T.step(200); b = await T.info();
    T.ok("F comes back to eye height", !b.fly && near(b.y - (await T.ev(() => { const i = __lw.info(); return Math.max(__lw.ground(i.x, i.z), 0); })), 1.48, 0.35), b.y.toFixed(2));
    // kneel and skip a stone
    await T.ev(() => __lw.spot(0)); await T.step(5); a = await T.info();
    await T.click("#kneel"); await T.step(120); b = await T.info();
    T.ok("kneel goes down", b.kneel && a.y - b.y > 0.45, (a.y - b.y).toFixed(2));
    T.ok("kneeling hides the camera bar", !(await p.isVisible("#shotGroup")) && /Stand/.test(await p.textContent("#kneel")));
    await p.mouse.click(320, 320); await T.step(1);
    T.ok("a stone is thrown", await T.ev(() => __lw.scene.children.some((m) => m.geometry?.type === "IcosahedronGeometry" && m.visible)));
    await T.step(140); b = await T.info();
    T.ok("the stone skips", b.skips > 1 && /skip/.test(await p.textContent("#help")), b.skips + " " + (await p.textContent("#help")));
    await p.keyboard.press("KeyC"); await T.step(150); b = await T.info();
    T.ok("stand comes back up", !b.kneel && b.y > a.y - 0.2, b.y.toFixed(2));
    // panels by key
    for (const [k, h] of [["KeyM", "Field map"], ["KeyB", "Field journal"], ["KeyR", "Water level"], ["KeyH", "Creek guide"]]) {
      await p.keyboard.press(k);
      const t = await p.textContent("#heading"), v = await p.isVisible("#drawer");
      await p.keyboard.press("Escape");
      T.ok(k + " opens " + h + ", Esc closes", v && t === h && !(await p.isVisible("#drawer")));
    }
    // settings
    await T.click("#menu"); a = await T.info(); await T.click("#low"); b = await T.info();
    T.ok("power saver lowers the resolution", b.w < a.w * 0.85 && /Power/.test(await p.textContent("#low")), a.w + " > " + b.w);
    await T.click("#low");
    await T.click("#audio"); 
    // the audio clock starts late on a busy machine: wait for the first layers
    for (let k = 0; k < 20; k++) { await sleep(300); await T.step(1); if (await T.ev(() => Object.keys(__lw.nature()?.beds || {}).length)) break; }
    b = await T.info();
    const beds = await T.ev(() => Object.keys(__lw.nature().beds));
    T.ok("sound turns on, no wind in it", b.sound && b.wind === 0 && beds.includes("creek") && !beds.includes("wind"), beds.join(" "));
    await T.click("#home"); await T.step(2);
    T.ok("return to title", (await p.isVisible("#title")) && !(await p.isVisible("#play")));
    await T.click("#sound"); T.ok("title sound button mutes", !(await T.info()).sound);
    await T.click("#start"); await T.step(2);
    T.ok("start again", (await T.info()).on);
  },

  // drift to all seven finds and photograph them; field print; reload keeps the journal
  async finds(T) {
    const { p } = T;
    await T.blind(); await T.click("#start"); await T.step(2);
    await T.ev(() => __lw.look(922 * 0 + 1012, 1112, 1.5, 0, 0)); // some way off, so that the first drift is a real one
    for (let i = 0; i < 7; i++) {
      const n0 = await T.info();
      if (!n0.drift) await T.click("#guide");
      let s = await T.info(), low = 9, t = 0;
      T.ok(`drift ${i + 1} sets off`, s.drift && s.next === i, JSON.stringify([s.drift, s.next]));
      for (; t < 60 && s.drift; t++) {
        low = Math.min(low, await T.ev(() => { let m = 9; for (let k = 0; k < 15; k++) { __lw.step(1); const a = __lw.info(); m = Math.min(m, a.y - Math.max(__lw.ground(a.x, a.z), -9)); } return m; }));
        s = await T.info();
      }
      T.ok(`drift ${i + 1} arrives in frame`, !s.drift && s.focus === i, `${(t * 0.5).toFixed(0)} s, focus ${s.focus}, least height ${low.toFixed(2)}`);
      await T.blind(false); await T.step(i < 1 ? 2 : 1);
      await T.shot("find" + (i + 1), false);
      await T.click("#shot");
      const tag = await p.textContent("#photo .tag");
      T.ok(`photo ${i + 1} is logged`, (await T.info()).logged.includes(String(i)) && tag.includes(`${i + 1} of 7`), tag);
      await p.waitForFunction(() => document.getElementById("save").href.startsWith("data:image/jpeg"), null, { timeout: 5000 }).catch(() => {});
      const save = await p.getAttribute("#save", "href");
      T.ok(`photo ${i + 1} has a save link`, save?.startsWith("data:image/jpeg") && save.length > 60000, (save?.length / 1024 || 0).toFixed(0) + " KB");
      fs.writeFileSync(`${out}/photo${i + 1}.jpg`, Buffer.from((await T.ev((i) => __lw.journal()[i].img, i)).split(",")[1], "base64"));
      if (i === 2) fs.writeFileSync(`${out}/postcard.jpg`, Buffer.from(save.split(",")[1], "base64"));
      await T.blind();
      if (i < 6) { await T.click("#continue"); T.ok(`button drifts on to ${i + 2}`, (await T.info()).drift); }
    }
    await T.click("#continue");
    T.ok("journal opens after the seventh", (await p.textContent("#heading")) === "Field journal" && /7 \/ 7/.test(await p.textContent("#panel .tag")));
    await p.waitForFunction(() => document.getElementById("album")?.href.startsWith("data:"), null, { timeout: 9000 }).catch(() => {});
    const album = await p.getAttribute("#album", "href");
    T.ok("field print is ready", album?.startsWith("data:image/jpeg") && album.length > 2e5, (album?.length / 1024 || 0).toFixed(0) + " KB");
    if (album) fs.writeFileSync(`${out}/fieldprint.jpg`, Buffer.from(album.split(",")[1], "base64"));
    await T.click('[data-view="2"]');
    T.ok("a journal page opens", (await p.isVisible("#photo")) && /slider/i.test(await p.textContent("#photo h2")));
    await T.click("#closePic"); T.ok("and closes", !(await p.isVisible("#photo")));
    await p.reload({ waitUntil: "commit" }); await p.waitForFunction(() => window.gameReady, null, { timeout: 100000 });
    await T.blind(); await T.click("#start"); await T.step(1);
    T.ok("reload keeps the journal", (await T.info()).logged.length === 7 && /7 \/ 7/.test(await p.textContent("#book")));
    await T.click("#book");
    await p.click("text=Start a new journal"); await p.click("text=Clear my photos?"); await T.step(1);
    T.ok("a new journal is empty", (await T.info()).logged.length === 0 && (await T.info()).next === 0);
  },

  // every numbered view and named spot on the map, lake, photo atlas
  async map(T) {
    const { p } = T;
    await T.blind(); await T.click("#start"); await T.step(2);
    for (let i = 0; i < 7; i++) {
      await T.click("#map"); await p.click(`#mapWrap [data-goto="${i}"]`, { force: true }); await T.step(3);
      const s = await T.info();
      T.ok(`map number ${i + 1}`, s.next === i && s.focus === i && !(await p.isVisible("#drawer")), "focus " + s.focus);
    }
    const spots = [[626, 635], [716, 691], [645, 808], [231, 396]];
    for (let i = 0; i < 4; i++) {
      await T.click("#map"); await T.click(`#spots button:nth-child(${i + 1})`); await T.step(3);
      const s = await T.info(), g = await T.ev(() => { const a = __lw.info(); return __lw.ground(a.x, a.z); });
      T.ok("map spot " + (i + 1), near(s.x / 1.52, spots[i][0], 0.1) && near(s.z / 1.52, spots[i][1], 0.1) && s.y > g + 1, (s.y - g).toFixed(2));
      await T.blind(false); await T.step(1); await T.shot("spot" + (i + 1)); await T.blind();
    }
    // the lake
    await T.ev(() => __lw.spot(4)); await T.step(2);
    T.ok("lake button shows near the lake", await p.isVisible("#lakeMode"));
    await T.click("#lakeMode"); await T.step(2);
    let s = await T.info(); T.ok("lake fills", s.lake && /Dry/.test(await p.textContent("#lakeMode")) && s.y > 2.15 + 0.9, s.y.toFixed(2));
    await T.click("#lakeMode"); await T.step(2); s = await T.info(); T.ok("lake drains", !s.lake && /Fill/.test(await p.textContent("#lakeMode")));
    await T.ev(() => __lw.spot(0)); await T.step(2); T.ok("no lake button by the creek", !(await p.isVisible("#lakeMode")));
  },

  async atlas(T) {
    const { p } = T;
    const goto = async () => { await p.waitForFunction(() => document.getElementById("atlas").contentDocument?.getElementById("mainpic"), null, { timeout: 15000 }); return p.frame({ name: "gameatlas" }) || p.frames()[1]; };
    await T.blind();
    await T.click("#openAtlas"); let f = await goto();
    T.ok("atlas opens from the title", await p.isVisible("#atlas"));
    await sleep(500); await T.shot("atlas");
    const n = await T.ev(() => 27);
    const res = await T.ev(async (n) => {
      // the page's own message, as its Visit button sends it
      const out = [], A = document.getElementById("atlas");
      for (let i = 0; i < n; i++) {
        if (A.hidden) { document.getElementById("map").click(); document.getElementById("openPhotos").click(); }
        A.contentWindow.postMessage("x", "*");
        const before = __lw.info();
        window.dispatchEvent(new MessageEvent("message", { source: A.contentWindow, data: { atlas: "visit", sel: i } }));
        __lw.step(3);
        const s = __lw.info(), g = __lw.ground(s.x, s.z);
        out.push([i, A.hidden && s.on, +(s.y - g).toFixed(2), +s.y.toFixed(1), document.getElementById("fromPhoto").hidden, document.querySelector("#fromPhoto span").textContent]);
      }
      return out;
    }, n);
    for (const r of res) T.ok("atlas record " + r[0], r[1] && r[2] > 0.9 && !r[4], r.join(" "));
    // through the real button, and back again
    await T.click("#map"); await T.click("#openPhotos"); f = await goto(); await sleep(300);
    const visit = f.locator("button, a").filter({ hasText: /visit in 3d/i }).first();
    T.ok("Visit in 3D button is there", await visit.isVisible());
    await visit.click(); await sleep(200); await T.step(2);
    T.ok("it returns to the game with the photo beside it", !(await p.isVisible("#atlas")) && (await p.isVisible("#fromPhoto")));
    await T.click("#fromPhoto"); T.ok("the photo opens large", /expanded/.test(await p.getAttribute("#fromPhoto", "class")));
    await T.blind(false); await T.step(1); await T.shot("atlasvisit"); await T.blind();
    await p.mouse.move(400, 250); await T.key("KeyW", 320); await T.step(2);
    T.ok("walking off puts the photo away", !(await p.isVisible("#fromPhoto")));
    await T.click("#map"); await T.click("#openPhotos"); await p.keyboard.press("Escape"); await sleep(100);
    const viaKey = !(await p.isVisible("#atlas"));
    if (!viaKey) await T.ev(() => window.dispatchEvent(new MessageEvent("message", { source: document.getElementById("atlas").contentWindow, data: { atlas: "close" } })));
    T.ok("Esc closes the atlas", viaKey);
  },

  // the gauge panel, flood water, and what rides on it
  async water(T) {
    const { p } = T;
    await T.blind(); await T.click("#start"); await T.step(2);
    const beasts = () => T.ev(() => { const L = __lw, a = L.animals(), s = L.info(); return { water: s.water, heron: a[0].position.y, hg: L.ground(a[0].position.x, a[0].position.z), turtle: a[1].position.y, king: a[2].position.y }; });
    const base = await beasts();
    for (let c = 0; c < 3; c++) {
      await T.click("#stageBtn"); await T.click("#s" + c);
      const n = Number(await p.getAttribute("#scrub", "max"));
      T.ok(`data set ${c + 1} loads`, n > 20 && (await p.getAttribute("#s" + c, "class")) === "on", n + 1 + " readings");
      await T.ev(() => { const s = document.getElementById("scrub"); s.value = 5; s.dispatchEvent(new Event("input")); });
      T.ok("scrub moves the reading", (await T.info()).index === 5);
      await T.click("#peak"); await T.step(150);
      const s = await T.info(), hi = Number((await p.textContent("#panel .caption")).match(/High ([\d.]+)/)[1]);
      T.ok("peak is the highest reading", near(s.stage, hi, 0.006), s.stage + " ft, water " + s.water.toFixed(2) + " m");
      T.ok("the creek follows", near(s.water, Math.min(2.93, Math.max(-0.55, (s.stage - 15.52) * 0.3048)), 0.02));
      await T.click("#close");
      for (const i of [0, 2]) {
        await T.ev((i) => __lw.spot(i), i); await T.step(4);
        const b = await beasts(), v = await T.info();
        if (i === 0) T.ok("heron stands on the ground in shallow water", near(b.heron, b.hg, 0.06) && b.water - b.hg < 0.42, `feet ${b.heron.toFixed(2)} ground ${b.hg.toFixed(2)} water ${b.water.toFixed(2)}`);
        else T.ok("turtle floats up with its log", near(b.turtle - b.water, base.turtle - base.water, 0.02), (b.turtle - b.water).toFixed(2));
        T.ok((i ? "turtle" : "heron") + " still in frame", v.focus === i, "focus " + v.focus + ", eye over water " + (v.y - v.water).toFixed(2));
        if (c === 1) { await T.blind(false); await T.step(1); await T.shot("flood" + i); await T.blind(); }
      }
      await T.click("#stageBtn");
      await T.ev(() => { const s = document.getElementById("scrub"); s.value = s.max - 8; s.dispatchEvent(new Event("input")); });
      await T.click("#replay"); T.ok("replay starts and closes the panel", (await T.info()).playing && !(await p.isVisible("#drawer")) && (await p.isVisible("#pauseReplay")));
      await T.step(6); const mid = (await T.info()).index; await T.step(120); const e = await T.info();
      T.ok("replay runs to the end and stops", mid >= n - 8 && e.index === n && !e.playing && !(await p.isVisible("#pauseReplay")), mid + " > " + e.index);
      await T.click("#stageBtn"); await T.click("#replay"); await T.step(20); await T.click("#pauseReplay");
      const q = await T.info(); await T.step(20); T.ok("replay starts over and pauses", !q.playing && q.index < n / 2 && (await T.info()).index === q.index, q.index);
    }
    // fetch latest without a network
    await p.context().setOffline(true); await T.click("#stageBtn"); await T.click("#s3"); await p.waitForFunction(() => /Couldn|ft/.test(document.getElementById("notice")?.textContent || ""), null, { timeout: 13000 }).catch(() => {});
    T.ok("fetch latest fails gently offline", /Couldn/.test(await p.textContent("#notice"))); await T.click("#close");
    T.errors = T.errors.filter((e) => !/ERR_INTERNET|Failed to load/.test(e));
  },

  // the whole creek and the whole trail, by steps
  async walk(T) {
    await T.blind(); await T.click("#start"); await T.step(2);
    const run = (stage, lake) => T.ev(([stage, lake]) => {
      const L = __lw, bad = {}, S = L.state, R = new L.ye.Raycaster(), V = L.ye.Vector3;
      // solid parts of the bridge in its own frame (see built.js): deck and beams, caps, piers
      const inBridge = (i) => {
        const [u, v] = L.onBridge(i.x, i.z), y = i.y - 4.56;
        if (Math.abs(u) < 20 && Math.abs(v) < 3.86 && y > -0.95 && y < 0.16) return "deck";
        for (const a of [-14, -5, 5, 14]) { if (Math.abs(u - a) < 0.52 && Math.abs(v) < 3.76 && y > -1.6 && y < -0.95) return "cap"; if (y < -1.5) for (const b of [-2.9, 2.9]) if (Math.hypot(u - a, v - b) < 0.45) return "pier"; }
      };
      const note = (k, d) => { (bad[k] ||= []).push(d); };
      L.stage(stage);
      if (L.info().lake !== lake) document.getElementById("lakeMode").click();
      let n = 0, low = 9;
      const see = (x, z, kneel) => {
        const i = L.info(), g = L.ground(i.x, i.z); n++;
        low = Math.min(low, i.y - g);
        if (i.y < g + 0.3) note("ground", [i.x, i.z, i.y - g]);
        if (i.y < L.waterAt(i.x, i.z) + 0.2) note("water", [i.x, i.z, i.y - L.waterAt(i.x, i.z)]);
        const s = L.stoneTop(i.x, i.z); if (i.y < s + 0.08) note("stone", [i.x, i.z, i.y - s]);
        const o = inBridge(i); if (o) note("built", [i.x, i.z, i.y, o]);
      };
      const go = (pts, h) => {
        L.look(pts[0][0], pts[0][1], h, 0, 0); L.step(1);
        for (const [x, z] of pts) {
          for (let k = 0; k < 900; k++) {
            const i = L.info(), dx = x - i.x, dz = z - i.z, d = Math.hypot(dx, dz);
            if (d < 0.35) break;
            L.face(Math.atan2(-dx, -dz)); L.step(1); see(); if (k === 899) note("stuck", [x, z, d]);
          }
        }
      };
      const keys = (on, c) => window.dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code: c }));
      keys(1, "KeyW"); keys(1, "ShiftLeft");
      for (const off of [0, 2.5, -4, 6]) { const c = []; for (let t = 60; t < 1735; t += 6) c.push(L.along(t, off)); go(c, 1.48); }
      const t = L.trail.filter((_, i) => i % 4 === 0); go(t, 1.48);
      // straight at each pier, and across the deck
      const B = (u, v) => { const o = L.along(1068, 0); return [o[0] + u * 0.543 + v * 0.84, o[1] - u * 0.84 + v * 0.543]; };
      keys(0, "ShiftLeft");
      for (const u of [-14, -5, 5, 14]) for (const v of [-2.9, 2.9]) { const p = B(u + 0.1, v + 4 * Math.sign(v)); L.look(p[0], p[1], 1.48, 0, 0); L.step(1); const q = B(u, v); for (let k = 0; k < 60; k++) { const i = L.info(); L.face(Math.atan2(i.x - q[0], i.z - q[1])); L.step(1); see(); } }
      go([B(-30, 0), B(30, 0)], 1.48);
      keys(0, "KeyW");
      return { n, low, bad: Object.fromEntries(Object.entries(bad).map(([k, v]) => [k, [v.length, v.filter((_, i) => i % Math.ceil(v.length / 5) === 0).map((a) => a.map((q) => (q.toFixed ? +q.toFixed(2) : q)))]])) };
    }, [stage, lake]);
    const k = await T.ev(() => {
      const L = __lw, bad = []; L.stage(0); L.spot(0); document.getElementById("kneel").click();
      const keys = (on, c) => window.dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code: c }));
      keys(1, "KeyW"); let n = 0;
      for (const [t0, off] of [[905, 3], [905, -3], [60, 7], [40, -8]]) {
        const p = L.along(t0, off); L.look(p[0], p[1], 0.61, 0, 0); if (!L.info().kneel) document.getElementById("kneel").click();
        for (let j = 1; j < 900; j++) { const i = L.info(), q = L.along(t0 + 3 + j * 0.02, off); L.face(Math.atan2(i.x - q[0], i.z - q[1])); L.step(1); n++; const e = L.info(), s = L.stoneTop(e.x, e.z), g = L.ground(e.x, e.z); if (e.y < s + 0.15 || e.y < g + 0.3) bad.push([e.x, e.z, e.y - s, e.y - g].map((v) => +v.toFixed(2))); }
      }
      keys(0, "KeyW"); if (L.info().kneel) document.getElementById("kneel").click();
      return [n, bad.length, bad.slice(0, 4)];
    });
    T.ok("kneeling among cobbles and riprap: clear of stones", !k[1], JSON.stringify(k));
    for (const [s, l] of [[0, false], [1.2, true], [2.93, false]]) {
      const r = await run(s, l);
      for (const k of ["ground", "water", "stone", "built", "stuck"]) T.ok(`stage +${s} m${l ? ", lake full" : ""}: clear of ${k}`, !r.bad[k], r.bad[k] ? JSON.stringify(r.bad[k]) : r.n + " steps, lowest eye " + r.low.toFixed(2));
    }
  },

  // is the subject in plain view? Draws it with and without everything else and counts the pixels
  async sight(T) {
    const { p } = T;
    await T.blind(); await T.click("#start"); await T.step(1);
    const look = (beast) => T.ev((beast) => {
      const L = __lw, r = L.renderer(), a = L.animals()[beast], W = 640, H = 360, ye = L.ye; r.render = r.draw;
      const rt = (window.__rt ||= new ye.WebGLRenderTarget(W, H)), px = () => { r.setRenderTarget(rt); r.clear(); r.render(L.scene, L.camera); const b = new Uint8Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, b); r.setRenderTarget(null); return b; };
      const diff = (m, n) => { let c = 0, x = 0, y = 0; const s = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) { const d = Math.abs(m[i * 4] - n[i * 4]) + Math.abs(m[i * 4 + 1] - n[i * 4 + 1]) + Math.abs(m[i * 4 + 2] - n[i * 4 + 2]); if (d > 9) { c++; x += i % W; y += (i / W) | 0; s[i] = 1; } } return { c, x: x / c / W - 0.5, y: y / c / H - 0.5, s }; };
      const full = px(); a.visible = false; const none = px(); a.visible = true;
      const show = L.scene.children.map((o) => o.visible); L.scene.children.forEach((o) => (o.visible = o === a));
      const solo = px(); a.visible = false; const bare = px(); L.scene.children.forEach((o, i) => (o.visible = show[i]));
      // water drawn over the feet counts as hidden; shadows and reflections of the animal do not count as seen
      const u = diff(full, none), v = diff(solo, bare); let both = 0; for (let i = 0; i < u.s.length; i++) both += u.s[i] & v.s[i];
      r.render = () => {};
      return { size: v.c, seen: both / v.c, x: v.x, y: v.y };
    }, beast);
    for (const [find, beast, name] of [[0, 0, "heron"], [2, 1, "turtle"], [3, 2, "kingfisher"]]) for (const stage of beast ? [0, 1.61] : [0, 0.9, 1.61, 2.6]) {
      await T.ev(([f, s]) => { __lw.stage(s); __lw.step(1); __lw.spot(f); __lw.step(1); }, [find, stage]);
      const q = await look(beast);
      T.ok(`${name} at +${stage} m is in plain view`, q.seen > 0.8 && q.size > 250 && Math.abs(q.x) < 0.1 && Math.abs(q.y) < 0.16, `${(q.seen * 100).toFixed(0)}% seen, ${q.size} px, centre ${q.x.toFixed(2)} ${q.y.toFixed(2)}`);
      if (stage === 1.61 && !beast) { await T.blind(false); await T.step(1); await T.shot(`sight_${name}_${stage}`, false); await T.blind(); }
    }
  },

  // geometries, textures and programs stay flat; resizing leaves no blank canvas
  async leaks(T) {
    const { p } = T;
    await T.click("#start"); await T.step(2);
    const mem = () => T.ev(() => { const i = __lw.renderer().info; return [i.memory.geometries, i.memory.textures, i.programs.length]; });
    const blank = () => T.ev(() => { const c = document.createElement("canvas"); c.width = c.height = 8; const g = c.getContext("2d"); g.drawImage(document.getElementById("game"), 0, 0, 8, 8); return Math.max(...g.getImageData(0, 0, 8, 8).data.filter((_, i) => i % 4 < 3)) < 12; });
    const walk = async (n) => { for (let k = 0; k < n; k++) { await T.blind(); await T.ev(() => { const L = __lw; window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" })); window.dispatchEvent(new KeyboardEvent("keydown", { code: "ShiftLeft" })); for (let j = 0; j < 42; j++) { window.__t = (window.__t || 922) - 0; const i = L.info(), q = L.along((window.__u = (window.__u || 922) + 0.37), 0); L.face(Math.atan2(i.x - q[0], i.z - q[1])); L.step(1); } window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" })); window.dispatchEvent(new KeyboardEvent("keyup", { code: "ShiftLeft" })); }); await T.blind(false); await T.step(1); } };
    // the first time out meets new kinds of trees; the same way again must add nothing
    const away = () => T.ev(() => { window.__u = 922; __lw.spot(0); });
    const s0 = await mem(); await walk(7); const m0 = await mem(); await away(); await walk(7); const m1 = await mem();
    T.ok("walking 300 m keeps memory flat", m1[0] - m0[0] < 3 && m1[1] === m0[1] && m1[2] === m0[2] && m0[2] - s0[2] < 3, `${s0} > ${m0} > ${m1}`);
    for (let k = 0; k < 10; k++) { await p.setViewportSize(k & 1 ? { width: 320, height: 180 } : { width: 200 + k * 10, height: 240 }); await sleep(200); await T.step(1); } // the resize event comes a moment later
    const m2 = await mem(), s = await T.info();
    T.ok("ten resizes keep memory flat", m2[0] - m1[0] < 4 && m2[1] - m1[1] < 3 && m2[2] === m1[2], `${m1} > ${m2}`);
    T.ok("the picture has the size of the window", s.w === 320 && s.h === 180 && !(await blank()), s.w + "x" + s.h);
    await T.click("#map"); await T.step(2); await p.setViewportSize({ width: 360, height: 200 }); await T.step(1);
    T.ok("resizing behind an open panel leaves no blank canvas", !(await blank())); await T.click("#close");
    await T.click("#shot"); await p.setViewportSize({ width: 300, height: 210 }); await T.step(1);
    T.ok("nor behind an open photo", !(await blank())); await T.click("#closePic");
    // the graphics card goes away and comes back
    await T.ev(() => __lw.spot(0)); await T.step(1); await T.shot("before_loss", false);
    await T.ev(() => { const g = __lw.renderer().getContext(); window.__x = g.getExtension("WEBGL_lose_context"); window.__x.loseContext(); }); await sleep(150); await T.step(2);
    T.ok("a lost picture is explained", (await p.isVisible("#lost")) && /journal is safe/.test(await p.textContent("#lost")));
    await T.ev(() => window.__x.restoreContext()); await p.waitForFunction(() => document.getElementById("lost").hidden, null, { timeout: 30000 }).catch(() => {}); await T.step(1);
    T.ok("and comes back", !(await p.isVisible("#lost")) && !(await blank())); await T.shot("after_loss", false);
  },

  // a phone: portrait 390x844 at 3x with touch, then landscape
  async phone(T) {
    const { p } = T, cdp = await T.ctx.newCDPSession(p);
    const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
    const overlap = () => T.ev(() => {
      const el = [...document.querySelectorAll("#play button, #pad, #mission")].filter((e) => e.offsetParent !== null && getComputedStyle(e).display !== "none").map((e) => [e.id, e.getBoundingClientRect()]), out = [];
      for (const [n, r] of el) if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(n + " off screen");
      for (let i = 0; i < el.length; i++) for (let j = i + 1; j < el.length; j++) { const a = el[i][1], b = el[j][1], w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 3 && h > 3) out.push(el[i][0] + "+" + el[j][0]); }
      return out;
    });
    let s = await T.info(); T.ok("portrait picture size is capped", s.w * s.h < 1.01e6 && s.w > 600, s.w + "x" + s.h);
    await T.shot("phone_title"); await T.blind();
    await p.tap("#start"); await T.step(2);
    for (const [name, w, h] of [["portrait", 390, 844], ["landscape", 844, 390]]) {
      await p.setViewportSize({ width: w, height: h }); await T.step(2);
      const o = await overlap(); T.ok(name + ": buttons apart and on screen", !o.length, o.join(", "));
      const r = await p.locator("#pad").boundingBox(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      await T.ev(() => __lw.spot(0)); await T.step(1);
      const a = await T.info(); await touch("touchStart", [[cx, cy, 1]]); await touch("touchMove", [[cx, cy - 40, 1]]); await T.step(20);
      // the other thumb looks around meanwhile
      await touch("touchStart", [[cx, cy - 40, 1], [w * 0.7, h * 0.45, 2]]); await touch("touchMove", [[cx, cy - 40, 1], [w * 0.5, h * 0.45, 2]]); await T.step(20);
      const b = await T.info(); await touch("touchEnd", []); await T.step(1); const c = await T.info(); await T.step(5); const d = await T.info();
      T.ok(name + ": pad walks while the other thumb looks", Math.hypot(b.x - a.x, b.z - a.z) > 2.5 && Math.abs(b.yaw - a.yaw) > 0.15, Math.hypot(b.x - a.x, b.z - a.z).toFixed(1) + " m, turn " + (b.yaw - a.yaw).toFixed(2));
      T.ok(name + ": lifting the thumb stops", Math.hypot(d.x - c.x, d.z - c.z) < 0.02);
      await sleep(400); await p.touchscreen.tap(w * 0.5, h * 0.4); await sleep(400); // synthetic two-finger moves swallow the next tap in headless Chrome, on any page
      await p.tap("#kneel"); await T.step(100); const k = await T.info(); await touch("touchStart", [[w / 2, h * 0.75, 1]]); await touch("touchEnd", []); await T.step(100);
      T.ok(name + ": kneel and skip a stone", k.kneel && (await T.info()).skips > 0, k.kneel + " " + (await T.info()).skips); await p.tap("#kneel"); await T.step(60);
      await T.ev(() => __lw.spot(0)); await T.blind(false); await T.step(1); await T.shot("phone_" + name);
      await p.tap("#shot"); await sleep(300); await T.shot("phone_photo_" + name); await T.blind();
      const box = await p.locator("#photo").boundingBox(); T.ok(name + ": photo card fits", box.x >= 0 && box.y >= 0 && box.x + box.width <= w + 1 && box.y + box.height <= h + 1, Math.round(box.width) + "x" + Math.round(box.height));
      const fit = await T.ev(() => { const e = document.getElementById("photo"); return e.scrollHeight - e.clientHeight; }); T.ok(name + ": photo card shows its buttons without scrolling", fit < 2, fit);
      await p.tap("#closePic");
      for (const id of ["map", "stageBtn", "book", "menu"]) { await p.tap("#" + id); const wide = await T.ev(() => { const e = document.getElementById("sheet"); return e.scrollWidth - e.clientWidth; }); await T.shot(`phone_${id}_${name}`); T.ok(`${name}: ${id} panel fits`, wide < 2, wide); await p.tap("#close"); }
    }
  },

  // what the title page shows while it loads, and a browser without WebGL
  async loading(T) {
    const { p } = T, said = [];
    await p.goto("file://" + file, { waitUntil: "commit" });
    for (let i = 0; i < 900; i++) {
      const t = await p.evaluate(() => [document.getElementById("start")?.textContent, !!window.gameReady, performance.now()]).catch(() => [null]);
      if (t[0] && said.at(-1)?.[0] !== t[0]) { said.push([t[0], t[2]]); if (said.length === 3) await p.screenshot({ path: `${out}/loading.png` }); }
      if (t[1]) break;
      await sleep(25);
    }
    const marks = await p.evaluate(() => performance.getEntriesByType("mark").map((m) => [m.name.replace(/low:|….*/g, ""), m.startTime]));
    T.ok("progress is shown in steps", said.length >= 4 && new Set(marks.map((m) => m[0])).size >= 9, marks.filter((m, i) => m[0] !== marks[i - 1]?.[0]).map((a) => a[0] + " " + (a[1] / 1000).toFixed(1)).join(" | "));
    T.ok("no test hook without #lw", await p.evaluate(() => window.__lw === undefined));
    // running freely now, slowly in software
    await p.evaluate(() => document.getElementById("start").click()); await p.waitForFunction(() => document.getElementById("distance").textContent, null, { timeout: 30000 });
    T.ok("plays without the test hook", (await p.isVisible("#play")) && /frame|find/i.test(await p.textContent("#distance")), await p.textContent("#distance"));
    const q = await T.ctx.newPage(); await q.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; });
    await q.goto("file://" + file, { waitUntil: "commit" }); await q.waitForFunction(() => /WebGL/.test(document.getElementById("start")?.textContent), null, { timeout: 20000 }).catch(() => {});
    T.ok("a browser without WebGL gets a message", /WebGL 2/.test(await q.textContent("#start")), await q.textContent("#dedication"));
  },
};
PARTS.phone.page = { w: 390, h: 844, scale: 3, touch: true };
PARTS.leaks.page = { w: 320, h: 180 };
PARTS.loading.page = { raw: true, w: 320, h: 180 };

const list = argv[1] && !argv[1].startsWith("--") ? argv[1].split(",") : Object.keys(PARTS);
const t0 = Date.now(), queue = list.slice();
await Promise.all(Array.from({ length: Math.min(lanes, list.length) }, async () => {
  for (let k; (k = queue.shift()); ) {
    const t = Date.now();
    let T;
    try { const f = PARTS[k]; T = await open(k, f.page); await f(T); }
    catch (e) { failed++; console.log(`FAIL  ${k}: stopped  [${e.message.slice(0, 700)}]`); }
    await T?.close().catch(() => {});
    console.log(`----  ${k} ${((Date.now() - t) / 1000).toFixed(0)} s`);
  }
}));
console.log(failed ? `${failed} FAILED` : "all passed", ((Date.now() - t0) / 1000).toFixed(0) + " s");
process.exit(failed ? 1 : 0);
