/* Does the stream table's screen work? Opens the game in a headless browser (software GL) and presses everything.

     node tools/bench-test.js            all three parts (about 3 minutes)
     node tools/bench-test.js touch      only these parts:
       touch   real taps and drags on a phone-sized screen: tools, undo, views, what-if, cross-section, notes, back to the ranch
       states  notes, tasks met and lost, undo across years, turning the phone, no WebGL2, the graphics chip taken away, a storm on the ranch, keys
       view    the real 3D view: opens, draws without errors, a tap lands where the finger is, and no plants are missing or jump about

   "touch" and "states" draw the flat stand-in map (Creek.bench.state.noView), because the 3D view is slow without a graphics card.
   Some task and note texts are checked with numbers made up on the spot; how the creek itself behaves is checked in tools/creek-test.js.
   Pictures go to /tmp/creek-work/bench/. Exit code 1 if anything fails. */
'use strict';
const T = require('./testlib.js'), DIR = '/tmp/creek-work/bench'; let bad = 0, good = 0;
const ok = (n, c, d) => { if (c) good++; else bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (d != null && d !== '' ? '  (' + String(d).slice(0, 200) + ')' : '')); };

const PARTS = {
  async touch() {
    const t = await T.open({ viewport: { width: 412, height: 860 }, touch: true, dpr: 1, dir: DIR, query: 'level=3&quick=1&free=1&benchdx=2' }), p = t.page, E = (f, a) => t.eval(f, a);
    const cdp = await p.context().newCDPSession(p), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
    const tap = async (sel) => { const b = await p.locator(sel).first().boundingBox(); await touch('touchStart', [[b.x + b.width / 2, b.y + b.height / 2]]); await touch('touchEnd', []); await t.sleep(120); };
    const draws = (n) => E(async (n) => { const S = Creek.bench.state, a = S.drawn, t0 = performance.now(); while (S.drawn < a + n && performance.now() - t0 < 15000) await new Promise((r) => setTimeout(r, 40)); }, n);
    const sumT = () => E(() => { const s = Creek.bench.run().sim, a = s.readTerrain(); let v = 0; for (let i = 0; i < a.length; i += 4) v += a[i] * ((i % 97) + 1) + a[i + 2] * 3 + a[i + 3]; return v; });
    try {
      await E(() => { const s = game.sim, a = s.readTerrain ? s.readTerrain() : null; window.__h = () => { const a = game.sim.readTerrain(); let v = 0; for (let i = 0; i < a.length; i++) v = (v * 31 + a[i] * 1000) % 1e9; return v; }; window.__h0 = __h(); window.__cash = game.cash; window.__emits = []; game.on('bench', (v) => __emits.push(v)); });
      ok('chip is on the ranch screen', await E(() => !!document.getElementById('btnBench')));
      await E(() => { Creek.bench.state.noView = true; document.getElementById('btnBench').click(); }); await p.waitForFunction(() => Creek.bench.run() && !Creek.bench.state.busy, null, { timeout: 60000 }); await draws(2);
      ok('opens (flat map used for this test)', await E(() => Creek.bench.isOpen() && Creek.bench.state.flat));
      ok('ranch buttons hidden', await E(() => getComputedStyle(document.getElementById('gl')).visibility === 'hidden' && getComputedStyle(document.getElementById('btnBench')).visibility === 'hidden'));
      ok('ranch frame gate says no', await E(() => game.frameGate(game, 0.01) === false));
      ok('year moves on', await E(async () => { const r = Creek.bench.run(), a = r.year; await new Promise((q) => setTimeout(q, 1500)); return r.year > a; }));
      await tap('#bnPlay'); ok('pause', await E(() => !Creek.bench.state.play));
      for (const s of ['slow', 'fast', 'normal']) { await tap(`#bnSpeed [data-id=${s}]`); ok('speed ' + s + ' (and plays)', await E((s) => Creek.bench.state.speed === s && Creek.bench.state.play, s)); }
      await tap('#bnPlay');
      // finger on the creek: find a spot on the bed
      const spot = await E(() => { const b = Creek.bench, r = b.run(), y = 200, x = r.setup.line(y), q = b.view().project(x, y), q2 = b.view().project(r.setup.line(230), 230); return [q.x, q.y, q2.x, q2.y]; });
      await E(() => { const r = Creek.bench.run(), f = r.measure; window.__measured = 0; r.measure = function () { __measured++; return f.call(this); }; });
      for (const tool of ['dig', 'pile', 'gravel', 'willow', 'grass']) {
        await tap(`#bnTools [data-id=${tool}]`); const before = await sumT(), m0 = await E(() => __measured); await touch('touchStart', [[spot[0], spot[1]]]); await t.sleep(150); await draws(1);
        for (let i = 1; i <= 4; i++) { await touch('touchMove', [[spot[0] + (spot[2] - spot[0]) * i / 4, spot[1] + (spot[3] - spot[1]) * i / 4]]); await draws(1); }
        if (tool === 'dig') ok('digging does not measure the whole table on every frame', await E(() => __measured) === m0, (await E(() => __measured)) - m0 + ' times');
        await touch('touchEnd', []); await t.sleep(150); const after = await sumT(); ok(tool + ' changes the land', Math.abs(after - before) > 0.5, (after - before).toFixed(1));
        await tap('#bnUndo'); const back = await sumT(); ok(tool + ' undone', Math.abs(back - before) < 1e-3 * Math.abs(before) * 1e-3 + 0.01, (back - before).toFixed(3));
      }
      await tap('#bnTools [data-id=step]'); await tap('#bnTools [data-id=step]'); { const before = await sumT(); await touch('touchStart', [[spot[0], spot[1]]]); await touch('touchEnd', []); await t.sleep(400); const n = await E(() => { const a = Creek.bench.run().sim.readTerrain(); let n = 0; for (let i = 2; i < a.length; i += 4) if (Math.round(a[i]) === 8) n++; return n; }); ok('a tap sets a log step', n >= 4, n + ' cells, says: ' + await E(() => document.getElementById('bnToast').innerText));
        const top = () => E(() => { const a = Creek.bench.run().sim.readTerrain(), h = []; for (let i = 0; i < a.length; i += 4) if (Math.round(a[i + 2]) === 8) h.push(a[i]); return h.sort((x, y) => x - y)[h.length >> 1]; }), h0 = await top(); await touch('touchStart', [[spot[0], spot[1]]]); await touch('touchEnd', []); await t.sleep(400); const h1 = await top(); ok('a second tap puts another log on top', h1 - h0 > 0.3 && h1 - h0 < 0.6, (h1 - h0).toFixed(2) + ' m, says: ' + await E(() => document.getElementById('bnToast').innerText));
        await tap('#bnUndo'); await tap('#bnUndo'); ok('log step undone', Math.abs(await sumT() - before) < 0.01); }
      ok('hand volume back to zero after undo', await E(() => Math.abs(Creek.bench.state.hand) < 0.01), await E(() => Creek.bench.state.hand));
      // two fingers with a tool: the view moves, the land does not
      { await tap('#bnTools [data-id=dig]'); const before = await sumT(), c0 = await E(() => ({ dist: -Creek.bench.view().s, x: Creek.bench.view().x, z: Creek.bench.view().y })); await touch('touchStart', [[150, 400]]); await touch('touchStart', [[150, 400], [250, 400]]); for (let i = 1; i < 5; i++) { await touch('touchMove', [[150 - i * 10, 400 + i * 8], [250 + i * 10, 400 + i * 8]]); await t.sleep(30); } await touch('touchEnd', []); const c1 = await E(() => ({ dist: -Creek.bench.view().s, x: Creek.bench.view().x, z: Creek.bench.view().y })); ok('two fingers move and zoom the view', c1.dist < c0.dist && (c1.x !== c0.x || c1.z !== c0.z), c0.dist.toFixed(2) + ' to ' + c1.dist.toFixed(2)); ok('and dig nothing', Math.abs(await sumT() - before) < 0.01); }
      // Look: one finger turns, a tap reads the ground
      await tap('#bnTools [data-id=look]'); { const y0 = await E(() => Creek.bench.view().x); await touch('touchStart', [[150, 500]]); for (let i = 1; i < 5; i++) await touch('touchMove', [[150 + i * 12, 500]]); await touch('touchEnd', []); ok('one finger turns the view with Look', Math.abs(await E(() => Creek.bench.view().x) - y0) > 5); }
      await E(() => Creek.bench.view().fit()); await draws(8); await touch('touchStart', [[spot[0], spot[1]]]); await touch('touchEnd', []); await t.sleep(600); ok('a tap reads the ground', /start/.test(await E(() => document.getElementById('bnToast').innerText)), await E(() => document.getElementById('bnToast').innerText));
      // panels
      await tap('#bnViews'); await tap('.bnview[data-id=moved]'); ok('view: what moved, with key', await E(() => Creek.bench.state.lens === 'moved' && !document.getElementById('bnKey').classList.contains('hidden')));
      await tap('#bnViews'); await tap('.bnview[data-id=push]'); await draws(1); ok('view: push', await E(() => Creek.bench.state.lens === 'push')); await tap('#bnViews'); await tap('.bnview[data-id=land]');
      await tap('#bnWhat'); await tap('#bnPanel [data-k=stones]'); ok('stones off reaches the engine', await E(() => Creek.bench.run().settings.stones === false && document.getElementById('bnWhat').classList.contains('on'))); await t.shot('t-whatif'); await tap('#bnPanel [data-k=stones]');
      await tap('#bnPanel [data-k=seeds]'); ok('seeds off', await E(() => Creek.bench.run().settings.seeds === false)); await tap('#bnPanel [data-k=seeds]'); for (const w of ['gentle', 'wild', 'normal']) { await tap(`#bnPanel [data-w=${w}]`); ok('weather ' + w, await E((w) => Creek.bench.run().settings.weather === w, w)); } await tap('#bnPanel .bnx'); ok('panel closes', await E(() => !Creek.bench.state.panel));
      await tap('#bnCutBtn'); await draws(1); ok('cross-section opens with numbers', /wide/.test(await E(() => document.getElementById('bnCutSay').innerText)), await E(() => document.getElementById('bnCutSay').innerText + ' | ' + document.getElementById('bnCutNote').innerText));
      await E(() => { const i = document.getElementById('bnCutY'); i.value = 250; i.dispatchEvent(new Event('input')); }); ok('slider moves the cut', await E(() => Creek.bench.state.cut.y === 250));
      { const q = await E(() => { const b = Creek.bench, S = b.state; const a = b.view().project(S.cut.x, S.cut.y); return [a.x, a.y]; }); await touch('touchStart', [q]); for (let i = 1; i < 6; i++) await touch('touchMove', [[q[0], q[1] - i * 8]]); await touch('touchEnd', []); ok('the line itself can be dragged', await E(() => Creek.bench.state.cut.y < 240), (await E(() => Creek.bench.state.cut.y)).toFixed(0)); }
      await tap('#bnCutX'); await tap('#bnNotes'); ok('notes open', await E(() => /Nothing yet|Year/.test(document.getElementById('bnPanel').innerText))); await tap('#bnPanel .bnx');
      await tap('#bnTask .bnline'); ok('task opens', await E(() => document.getElementById('bnTask').classList.contains('open')), await E(() => document.getElementById('bnTask').innerText.replace(/\n+/g, ' / '))); await tap('#bnTask .bnline');
      await tap('#bnFlood'); ok('big flood', await E(() => Creek.bench.run().big || Creek.bench.run().peak >= 0.9 * Creek.bench.run().setup.flow.flood), await E(() => document.getElementById('bnToast').innerText)); await tap('#bnPlay');
      // back to the ranch
      await tap('#bnHome'); ok('back on the ranch', await E(() => !Creek.bench.isOpen() && getComputedStyle(document.getElementById('gl')).visibility === 'visible' && !(game.frameGate && game.frameGate(game, 0.01) === false)));
      const d0 = await E(() => Creek.bench.state.drawn); await t.sleep(700); ok('nothing drawn after closing', await E((d) => Creek.bench.state.drawn === d && !Creek.bench.state.raf, d0));
      ok('ranch land and money untouched', await E(() => __h() === __h0 && game.cash === __cash)); ok('emits bench true then false', await E(() => JSON.stringify(__emits) === '[true,false]'));
      await t.shot('t-ranch'); const s = await t.quickStorm(1); ok('a quick ranch storm still runs', !!s || await E(() => !game.storm), JSON.stringify(s || {}).slice(0, 120));
      ok('no errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')); const w = t.warnings.filter((x) => /creek\]/.test(x)); ok('no warnings of ours', !w.length, w.slice(0, 3).join(' | '));
    } finally { await t.close(); }
  },
  async states() {
    const t = await T.open({ viewport: { width: 412, height: 860 }, touch: true, dpr: 1, dir: DIR, query: 'level=3&quick=1&free=1&benchdx=3' }), p = t.page, E = (f, a) => t.eval(f, a), txt = (id) => E((id) => document.getElementById(id).innerText.replace(/\n+/g, ' / '), id);
    const ready = () => p.waitForFunction(() => Creek.bench.run() && !Creek.bench.state.busy, null, { timeout: 60000 });
    try {
      // no WebGL2
      await E(() => { window.__gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return k === 'webgl2' ? null : __gc.call(this, k, o); }; Creek.bench.state.noView = true; return Creek.bench.open(); });
      ok('no WebGL2: friendly message', /cannot run here/.test(await txt('bnMsg')), await txt('bnMsg')); await t.shot('u-nogl'); await p.locator('#bnMsg button').click(); ok('and back to the ranch', await E(() => !Creek.bench.isOpen())); await E(() => { HTMLCanvasElement.prototype.getContext = __gc; });
      // a ranch storm waits
      await E(() => { game.startStorm(1); }); await t.sleep(300); ok('ranch storm running', await E(() => !!game.storm && !game.paused));
      await E(() => { Creek.bench.open('bends'); }); await ready(); const t0 = await E(() => game.storm && game.storm.t); await t.sleep(600); ok('storm holds its breath', await E((a) => game.paused && game.storm.t === a, t0));
      await E(() => Creek.bench.close()); ok('storm goes on after', await E(() => !!game.storm && !game.paused)); await E(() => { if (game.stopStorm) game.stopStorm(); });
      // the valley view and the table are never open together
      if (await E(() => !!(Creek.river && Creek.river.open))) { await E(() => { Creek.bench.open(); }); await t.sleep(300); await E(() => { Creek.river.open(); }); await t.sleep(1500); ok('valley opens: table closes', await E(() => Creek.river.isOpen() && !Creek.bench.isOpen())); await E(() => { Creek.bench.open(); }); await t.sleep(400); ok('table opens: valley closes', await E(() => !Creek.river.isOpen() && Creek.bench.isOpen())); await E(() => Creek.bench.close()); await t.sleep(200); await E(() => { if (window.ui && ui.closeCard) ui.closeCard(); if (game.ui && game.ui.closeCard) game.ui.closeCard(); document.querySelectorAll('#modal button').forEach((b) => b.click()); }); await t.sleep(300); ok('ranch draws again after both', await E(() => !(game.frameGate && game.frameGate(game, 0.01) === false))); }
      // years go by: notes backed by numbers
      await E(() => { Creek.bench.open(); }); await ready(); await E(() => { Creek.bench.setSpeed('fast'); }); { const q = await E(async () => { const r = Creek.bench.run(), S = Creek.bench.state, a = r.year, d = S.drawn, s = r.sim.stepCount; await new Promise((q) => setTimeout(q, 4000)); return [r.year - a, S.drawn - d, r.sim.stepCount - s, S.nMax, S.ema].map((v) => +v.toFixed(3)); }); console.log('4 s at fast here: years, frames, steps, steps allowed a frame, frame ms', q); } const ys = Date.now(); await E(() => Creek.bench.setPlay(false)); await E(async () => { const r = Creek.bench.run(), g = Creek.bench.state.gl, px = new Float32Array(4); while (r.year < 0.3) { for (let i = 0; i < 4; i++) r.advance(15); g.bindFramebuffer(g.FRAMEBUFFER, r.sim._fbo([r.sim._cur('W')])); g.readPixels(0, 0, 1, 1, g.RGBA, g.FLOAT, px); await new Promise((q) => setTimeout(q, 0)); } }); console.log('0.3 year took', ((Date.now() - ys) / 1000).toFixed(1), 's');
      await E(() => Creek.bench.setPlay(false)); console.log((await E(() => Creek.bench.state.notes.map((n) => 'year ' + n.year + ': ' + n.text))).join('\n')); console.log('measure', await E(() => { const m = Creek.bench.run().last || Creek.bench.state.m, x = Creek.bench.survey(); return JSON.stringify({ taken: m.taken, given: m.given, width: m.width, width0: m.width0, threads: m.threads, bed: m.bedChange, x }); }));
      await E(() => Creek.bench.panel('notes')); await t.sleep(300); await t.shot('u-notes'); await E(() => Creek.bench.panel('notes'));
      // rotate
      await p.setViewportSize({ width: 860, height: 412 }); await t.sleep(500); ok('rotated: canvas follows', await E(() => { const c = Creek.bench.state.canvas; return c.width === 860 && c.height === 412; }));
      { const z = await E(() => { const b = Creek.bench, S = b.state, v = b.view(), o = []; for (const on of [true, false]) { v.s = 4; v.x = S.cut.x - S.w * 0.75 / 4; v.y = S.cut.y - S.h * 0.4 / 4; S.moved = true; b.toggleCut(on); o.push(v.s, S.moved); } return o.join(' '); }); ok('opening and closing the cross-section keeps the zoom', z === '4 true 4 true', z); }
      await p.setViewportSize({ width: 412, height: 860 }); await t.sleep(400); ok('turned upright: the whole table again', await E(() => !Creek.bench.state.moved && Creek.bench.view().s < 3));
      // every note's wording, with numbers made up for the test only
      console.log(await E(() => { const b = Creek.bench, S = b.state, keep = S.dry, m = { year: 9, width: 13.4, width0: 13, taken: 400, given: 350, stepY: 262, threads: 2.2, plants: 0.12, bedChange: -0.4, bankHeight: 2.5, bankHeight0: 2.3, peak: 60 }, x = { bar: 0.4, gravel: 0.3, retreat: 4, willow: 300, bed: -0.4 }; S.dry = { year: 2, bed: 0, all: 0 }; const o = b.NOTES.map((n) => n.id + ': ' + n.say(n.id === 'rises' ? Object.assign({}, m, { bedChange: 0.6, bankHeight: 1.6 }) : m, x, b.run().setup)); S.dry = keep; return o.join('\n'); }));
      // each task met, and the step lost (numbers made up for the wording only)
      for (const id of ['bends', 'ditch', 'step', 'bare']) {
        await E((id) => { Creek.bench.load(id); }, id); await ready(); await t.sleep(150); console.log('--', id, '|', await txt('bnTask'));
        await E((id) => { Creek.bench.setPlay(false); const r = Creek.bench.run(); r.last = Object.assign(r.measure(), { year: 12 }, { bends: { given: 1000, taken: 1100, width: 13.6 }, ditch: { bankHeight: 1.45 }, step: { stepY: 262 }, bare: { threads: 1.1, plants: 0.6 } }[id]); r.met = true; r._emit('goal', r.last); }, id);
        await t.sleep(200); const s = await txt('bnTask'); ok('task met: ' + id, /You did it/.test(s) && /Next/i.test(s) && !/log steps/.test(s), s); if (id !== 'bends') await t.shot('u-won-' + id);
        if (id === 'step') { await E(() => { Creek.bench.startOver(); const r = Creek.bench.run(), M = r.measure; r.measure = function () { return Object.assign(M.call(r), { stepY: 120 }); }; r.t = 7 * 450 - 1; r.year = r.t / 450; for (let i = 0; i < 40 && r.year < 7; i++) r.advance(4); delete r.measure; }); await t.sleep(300); const l = await txt('bnTask'); ok('task lost, kindly, in the year it happens', /in year 7\. It happens to real creeks/.test(l) && /Start over/.test(l), l); await t.shot('u-lost'); await p.locator('#bnTask .go').click(); await t.sleep(300); ok('start over', await E(() => Creek.bench.run().year < 0.1 && !Creek.bench.state.told.lost), await txt('bnTask')); }
      }
      { await E(() => { Creek.bench.load('ditch'); }); await ready(); console.log('ditch task:', await E(() => { Creek.bench.state.taskOpen = true; Creek.bench.state.taskKey = ''; Creek.bench.setSwitch('seeds', true); const r = Creek.bench.run(); return Creek.bench.REACHES[1].task(r.goal()); })); await E(() => { const r = Creek.bench.run(); r.lost = true; r.last = Object.assign(r.measure(), { year: 25 }); r._emit('year', r.last); }); await t.sleep(300); const l = await txt('bnTask'); ok('ditch lost, kindly', /25 years are up, and the banks still stand 7\.\d feet high/.test(l) && /Start over/.test(l), l); await E(() => { Creek.bench.load('bare'); }); await ready(); await E(() => { const r = Creek.bench.run(); r.last = Object.assign(r.measure(), { year: 9 }); r._emit('goal', r.goal()); }); await t.sleep(200); }
      { await p.locator('#bnTask .go').click(); await ready(); ok('next creek button', await E(() => Creek.bench.run().id === 'bends')); }
      // the notes never thank the creek for the player's work
      { const w = await E(async () => { const b = Creek.bench; b.state.set.weather = 'wild'; await b.load('bare'); b.setPlay(false); const r = b.run(), a = r.peak; r.reset(); const same = r.peak === a; b.state.set.weather = 'normal'; r.settings.weather = 'normal';
          r.mark(); for (let y = 60; y < 300; y += 6) { for (let k = 0; k < 14; k++) r.tool('pile', r.setup.line(y) + 14, y, 7.6, 0.05); r.tool('willow', r.setup.line(y) + 14, y, 7.6, 0); } r.sim.sprout(0, 0.22, 1.1); const hand = b.survey().willow; r.byHand.fill(0); return { same, hand, creek: b.survey().willow }; });
        ok('the first flood follows the chosen weather', w.same); ok('willow on ground piled up by hand is no new ground', w.hand === 0 && w.creek > 1000, w.hand + ' m2, and ' + Math.round(w.creek) + ' if the creek had built it');
        const d = await E(async () => { const b = Creek.bench; await b.load('ditch'); b.setPlay(false); const r = b.run(); r.mark(); for (let y = 20; y < 345; y += 4) for (let k = 0; k < 10; k++) r.tool('dig', r.setup.line(y), y, 5, 0.05); return { all: r.measure().bedChange, creek: b.survey().bed }; });
        ok('a ditch dug by hand is not the ditch digging', d.all < -0.3 && Math.abs(d.creek) < 0.02, 'bed ' + d.all.toFixed(2) + ' m, by the creek ' + d.creek.toFixed(2) + ' m'); }
      // undo turns the clock back too, and says so first (the years are made up: only the clock is moved)
      { await E(() => { Creek.bench.load('step'); }); await ready(); await E(() => { const b = Creek.bench; b.setPlay(false); b.setTool('dig'); }); const q = await E(() => { const b = Creek.bench, r = b.run(), a = b.view().project(r.setup.line(230), 230); return [a.x, a.y]; }), dig = async () => { await p.touchscreen.tap(...q); await t.sleep(300); }, years = (n, m) => E(([n, m]) => { const r = Creek.bench.run(); r.t = n * Creek.BenchRun.YEAR; r.year = n; r.lost = !!m; r.last = Object.assign(r.measure(), { year: n, peak: 60 }, m); r.history.push(r.last); r._emit('year', r.last); }, [n, m || null]), tapUndo = async () => { await p.locator('#bnUndo').click(); await t.sleep(200); };
        const now = () => E(() => { const S = Creek.bench.state; return { year: document.getElementById('bnYear').innerText, notes: S.notes.length, told: Object.keys(S.told).length, news: S.news, card: S.card, waiting: S.toasts.length, says: document.getElementById('bnToast').innerText, task: document.getElementById('bnTask').innerText }; });
        await dig(); await tapUndo(); ok('a small undo works at once', /Put back/.test((await now()).says) && await E(() => !Creek.bench.run().sim.undoDepth()));
        await dig(); await years(4); const a = await now(); ok('a note in year 4', a.notes === 1 && a.year === 'Year 4', a.notes + ' note'); await tapUndo(); const b = await now(); ok('undo asks before it takes years back', b.year === 'Year 4' && /year 0/.test(b.says) && /4 years/.test(b.says) && /again/.test(b.says) && await E(() => Creek.bench.run().sim.undoDepth() === 1), b.says); await t.shot('u-undo');
        await tapUndo(); const c = await now(); ok('the second tap does it: year, notes and all', c.year === 'Year 0' && !c.notes && !c.told && !c.news && !c.waiting && /Back in year 0/.test(c.says), c.says);
        await dig(); await years(7, { stepY: 120 }); const l = await now(); await p.keyboard.press('Control+z'); await p.keyboard.press('z'); await t.sleep(200); const k = await now(); ok('undo (with the keys) takes back a lost task', l.card === 'lost' && l.notes > 1 && !k.card && !k.notes && !k.told && k.year === 'Year 0' && /held 0 of/.test(k.task), k.task); await E(() => Creek.bench.setTool('look')); }
      // the graphics chip goes away
      await E(() => { const x = Creek.bench.state.gl.getExtension('WEBGL_lose_context'); x.loseContext(); }); await t.sleep(500); ok('context lost: message', /washed away/.test(await txt('bnMsg')), await txt('bnMsg')); await t.shot('u-lostgl');
      await p.locator('#bnMsg button').first().click(); await t.sleep(200); await ready(); await t.sleep(300); ok('starts over in a new canvas', await E(() => !Creek.bench.state.lost && !!Creek.bench.state.raf)); await E(() => Creek.bench.setPlay(true)); await t.sleep(900); ok('and runs', await E(() => Creek.bench.run().year > 0), await E(() => Creek.bench.run().year));
      // keys
      await p.keyboard.press('3'); ok('key 3 picks Pile', await E(() => Creek.bench.state.tool === 'pile')); await p.keyboard.press(' '); ok('space pauses', await E(() => !Creek.bench.state.play)); await p.keyboard.press('v'); ok('v changes the view', await E(() => Creek.bench.state.lens === 'moved')); await p.keyboard.press('Shift+?'); await t.sleep(200); await t.shot('u-keys'); await p.keyboard.press('Escape'); await t.sleep(400); ok('Esc closes only the card', await E(() => Creek.bench.isOpen())); await p.keyboard.press('Escape'); ok('Esc goes back', await E(() => !Creek.bench.isOpen())); await p.keyboard.press('t'); await t.sleep(300); ok('t opens', await E(() => Creek.bench.isOpen())); await E(() => Creek.bench.close());
      ok('remembers', await E(() => JSON.stringify(Object.keys(localStorage).filter((k) => /bench/.test(k)))), await E(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /bench/.test(k)))));
      ok('no errors', !t.errors.length, t.errors.slice(0, 3).join(' | ')); const w = t.warnings.filter((x) => /creek\]/.test(x)); ok('no warnings of ours', !w.length, w.slice(0, 3).join(' | '));
    } finally { await t.close(); }
  },
  async view() {
    const t = await T.open({ viewport: { width: 412, height: 860 }, touch: true, dpr: 1, dir: DIR, query: 'level=3&quick=1&free=1&benchdx=2' }), E = (f, a) => t.eval(f, a);
    try {
      for (const id of ['bends', 'ditch', 'step', 'bare']) {
        await E((id) => { if (Creek.bench.isOpen()) Creek.bench.load(id); else Creek.bench.open(id); }, id); await t.page.waitForFunction((id) => Creek.bench.run() && Creek.bench.run().id === id && !Creek.bench.state.busy, id, { timeout: 90000 });
        const r = await E(() => { const b = Creek.bench, S = b.state, run = b.run(), v = b.view(), gl = S.gl; b.setPlay(false); run.advance(200); if (v.glide) { v.cam = v.glide.to; v.glide = null; } b.draw(); b.draw();
          const miss = []; for (const y of [60, 120, 180, 240, 300]) { const x = run.setup.line(y), p = v.project(x, y), q = p.visible && v.pick(p.x, p.y); miss.push(q ? Math.hypot(q.x - x, q.y - y) : 99); }
          const W = run.sim.readWater(); let wet = 0; for (let i = 0; i < W.length; i += 4) if (W[i] > 0.05) wet++; return { flat: S.flat, err: gl.getError(), miss, wet, streams: run.goal().value }; });
        ok(id + ': the 3D view draws', !r.flat && r.err === 0, 'GL error ' + r.err); ok(id + ': a tap lands within 1.5 m of the finger', Math.max(...r.miss) < 1.5, r.miss.map((m) => m.toFixed(2)).join(', ') + ' m'); ok(id + ': the creek is running from the start', r.wet > 300, r.wet + ' wet cells');
        // what stands is drawn, on a phone too; and with more willows than the phone can draw, the same ones stay while the view moves
        const g = await E((id) => { const b = Creek.bench, r = b.run(), v = b.view(), draw = () => { const E = v._matrix(); return v._gather(v.S.inst, v._planes(E.vp), E.e, false); }, n = v.tr.filter((q) => q.now >= 0.04).length, o = { trees: n, drawn: draw().t.reduce((a, k) => a + k[0][1] + k[1][1], 0) }; if (id !== 'bare') return o;
          r.mark(); for (let y = 6; y < 356; y += 5) for (const sg of [-1, 1]) for (const x of [28, 38]) r.tool('willow', r.setup.line(y) + sg * x, y, 7.6, 0); r.sim.sprout(0, 0.6, 1.1); v.fresh = true; b.draw(); v.zoom(2, 200, 400); if (v.glide) { v.cam = v.glide.to; v.glide = null; }
          const seen = () => { const g = draw(), s = new Set(); for (const [a, n] of g.w) for (let i = a; i < a + n; i++) s.add(v.A[i * 12] + ' ' + v.A[i * 12 + 1]); return s; }; o.most = v.q.shrubs; o.inView = 0; let a = seen(); o.willows = a.size; o.swapped = 0; for (let i = 0; i < 5; i++) { v.pan(0, 3); const c = seen(); a.forEach((q) => { if (!c.has(q)) o.swapped++; }); a = c; } return o; }, id);
        ok(id + ': every tree is drawn', g.drawn >= g.trees, g.drawn + ' of ' + g.trees); if (g.willows) ok('willows stay put while the view moves', g.willows > g.most * 0.7 && g.swapped < g.willows * 0.05, g.willows + ' drawn, ' + g.swapped + ' swapped in 5 small moves');
        await t.shot('view-' + id);
      }
      ok('no errors', !t.errors.length, t.errors.slice(0, 3).join(' | '));
    } finally { await t.close(); }
  }
};

(async () => {
  const want = process.argv.slice(2).filter((a) => PARTS[a]);
  for (const k of (want.length ? want : Object.keys(PARTS))) { console.log('-- ' + k); try { await PARTS[k](); } catch (e) { ok(k + ' ran without crashing', false, e.message.split('\n')[0]); } }
  console.log(good + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
