/* The stream table: a short stretch of creek in a sandbox, where a year goes by in a few seconds (docs/STREAM_TABLE.md).

   This file is the screen for it: buttons, tools, the cross-section, the task and the creek notes. It opens over the ranch map with its
   own canvas and its own engine, and it never touches the ranch: no land, no money, no saves, no undo. The clock, the floods and the
   measuring are in src/bench-core.js, the land in src/bench-world.js, and the 3D drawing in src/bench-view.js. If that drawing file is
   missing or trips, the plain flat map at the bottom of this file takes its place.

   Finger rule: one finger works the tool, two fingers (or the wheel, or a right drag) move the view. With Look, one finger turns the view.
   Everything it says about the creek comes from a number the engine measured (see NOTES below).
   Address option: ?benchdx=2 sets the cell size in metres. Without it the first steps are timed and a slow device gets 2 m cells. */
(function () {
  'use strict';
  if (!Creek.BenchRun || !Creek.benchWorld) { console.warn('[creek] the stream table needs src/bench-core.js and src/bench-world.js'); return; }
  const CV = Creek.CONFIG.COVER, YEAR = Creek.BenchRun.YEAR;
  const FT = 3.281, SQFT = 10.764, LOAD = 7.646, CFS = 35.315;        // feet in a metre, square feet in a square metre, cubic metres in a 10 cubic yard truckload
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const $ = (id) => document.getElementById(id);
  const fmt = (v, d) => (+v).toLocaleString(undefined, { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });
  const ft = (m, d) => fmt(m * FT, d == null ? (Math.abs(m * FT) < 9.95 ? 1 : 0) : d) + ' ft';
  /** Areas are rounded the way a person would say them: 1,230 square feet, not 1,234.6. */
  const sqft = (m2) => { const v = m2 * SQFT; return fmt(v >= 1000 ? Math.round(v / 50) * 50 : Math.round(v / 10) * 10) + ' square feet'; };
  const loads = (m3) => { const n = m3 / LOAD; return n >= 1 ? fmt(n) + ' truckload' + (Math.round(n) === 1 ? '' : 's') : fmt(m3 * 1.308) + ' cubic yards'; };

  // ------------------------------------------------------------------------------------------------ the words
  const REACHES = [
    { id: 'bends', name: 'The winding creek', shows: 'A healthy creek. It wears back the outside of each bend and builds a gravel bar on the inside.',
      task: (g) => 'Let it wander until it has built ' + (g ? fmt(g.want) + ' square feet of ' : '') + 'new land inside its bends.',
      tip: 'Floods do the work here. Wild weather or a big flood speeds it up, and willow helps hold the new ground.' },
    { id: 'ditch', name: 'The straight ditch', shows: 'A creek that was straightened long ago. It is deep and narrow, so floods stay trapped inside it and dig.',
      task: (g) => g ? 'Bring the banks down to ' + fmt(g.want) + ' feet, from the bed to the top, and keep them there ' + g.hold + ' years. You have ' + g.by + ' years in all.' : 'Give floods room to spread again, so the creek stops digging.',
      tip: 'Log steps and gravel lift the bed. Once mud has filled in behind a step, put another log on top. Or dig a low, wide shelf beside the creek, so floods have room to spread.' },
    { id: 'step', name: 'The creeping step', shows: 'The creek below has cut down and left a step in the bed. Flood by flood, the step eats its way upstream.',
      task: (g) => 'Keep the step from digging its way past the dashed line' + (g ? ' for ' + fmt(g.want) + ' years.' : '.'),
      tip: 'Set log steps across the bed a little above the drop. They hold the bed up where the water falls.' },
    { id: 'bare', name: 'The bare gravel creek', shows: 'Loose gravel and no plants. Creeks like this tend to split into many small streams, because no roots hold the banks.',
      task: (g) => 'Get the water into one channel and keep it ' + (g ? 'that way for ' + g.hold + ' years.' : 'there.'),
      tip: 'Plant willow and grass on both sides of the widest stream, and block the small ones with Pile.' }
  ];
  const reach = (id) => REACHES.find((r) => r.id === id) || REACHES[0];
  const TOOLS = [
    { id: 'look', label: 'Look', help: 'Drag to turn the view. Tap the ground to read it.' },
    { id: 'dig', label: 'Dig', size: 1, help: 'Hold and drag to dig.', move: 1 },
    { id: 'pile', label: 'Pile', size: 1, help: 'Hold and drag to pile up soil. Loose soil washes away easily until plants hold it.' },
    { id: 'gravel', label: 'Gravel', size: 1, help: 'Hold and drag to lay gravel. It shields the bed until a flood is strong enough to roll it.' },
    { id: 'willow', label: 'Willow', size: 1, help: 'Drag along a bank to plant willow. Roots hold a bank only as deep as they reach.' },
    { id: 'grass', label: 'Grass', size: 1, help: 'Drag to sow native grass. It grows a little every year.' },
    { id: 'step', label: 'Log step', help: 'Tap the creek bed and a log step goes in from bank to bank. Or drag your own line. Tap a step again to put another log on top.' }
  ];
  const SIZES = [{ ft: 10, name: 'Small' }, { ft: 25, name: 'Medium' }, { ft: 50, name: 'Large' }];
  const SPEEDS = [{ id: 'slow', label: 'Slow', secs: 60, least: 1, say: 'About a minute for a year, so you can watch one flood.' }, { id: 'normal', label: 'Normal', secs: 12, least: 3, say: 'About twelve seconds for a year.' },
    { id: 'fast', label: 'Fast', secs: 2.5, least: 8, say: 'As fast as this device can go.' }];
  // secs = a year in seconds; least = engine steps every frame does at least, so that time still passes on a very weak chip
  const LENSES = [
    { id: 'land', label: 'As it looks', say: 'The creek as you would see it.' },
    { id: 'moved', label: 'What moved', say: 'Red ground has been cut away since the start. Blue ground has been built up.', key: { ramp: ['#a82a1c', '#e0917c', '#efe8d8', '#86aed6', '#1f56a3'], left: 'cut away', right: 'built up' } },
    { id: 'push', label: 'Push on the bed', say: 'How hard the current pushes on the bed. Where it turns yellow and red, stones roll.', key: { ramp: ['#4c6478', '#7d97a5 44%', '#f0be3a 48%', '#e06a1c 70%', '#a31a10'], left: 'stones lie still', right: 'stones roll' } }
  ];
  const WEATHER = [{ id: 'gentle', label: 'Gentle' }, { id: 'normal', label: 'Normal' }, { id: 'wild', label: 'Wild' }];
  const DEFAULTS = { stones: true, seeds: true, weather: 'normal' };

  // ------------------------------------------------------------------------------------------------ small drawings for the buttons (24 x 24)
  const K = 'stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"', N = K + ' fill="none"';
  const ICON = {
    home: '<path d="M4.5 11 12 4.8 19.5 11v8a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1z" fill="#e9c98a" ' + K + '/><path d="M10 20v-5h4v5" ' + N + '/>',
    down: '<path d="m7 10 5 5 5-5" ' + N + '/>', close: '<path d="m7 7 10 10M17 7 7 17" ' + N + '/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5" ' + N + '/>',
    look: '<circle cx="12" cy="12.5" r="3.1" fill="#8fbac4" ' + K + '/><path d="M20.4 9.6A9 9 0 0 0 5.2 7.2M3.6 15.4a9 9 0 0 0 15.2 2.4" ' + N + '/><path d="M5.6 3.6 5 7.4l3.8.5M18.4 21.4l.6-3.8-3.8-.5" ' + N + '/>',
    dig: '<path d="M10.2 9.6 14.4 13.8 9.8 18.6c-1.7 1.7-4.6 2-5.6 1.2-.8-1-.5-3.9 1.2-5.6z" fill="#a9b7bd" ' + K + '/><path d="m12.4 11.6 6-6M16.2 3.6l4.2 4.2" ' + N + '/>',
    pile: '<path d="M2.8 19.2c3.2-.6 4.4-9.7 9.2-9.7s6 9.1 9.2 9.7z" fill="#a9794f" ' + K + '/><path d="M9.6 15.4h.1M13 13.2h.1M14.6 16.6h.1M11.4 17.2h.1" ' + N + '/><path d="M12 6.4V3M9.2 5.2l-1-1.6M14.8 5.2l1-1.6" ' + N + '/>',
    gravel: '<ellipse cx="7.6" cy="15.6" rx="4.6" ry="3.7" fill="#cfc4ae" ' + K + '/><ellipse cx="16.6" cy="16.2" rx="4.2" ry="3.2" fill="#9aa4a6" ' + K + '/><ellipse cx="12.6" cy="8.6" rx="4.5" ry="3.5" fill="#e2cfa4" ' + K + '/>',
    willow: '<path d="M12.2 21c-.2-6 .2-11 2.6-17.4" ' + N + '/><path d="M12.2 14.8c-3.6.5-5.9-.8-7.4-3.6 3.5-.7 6 .4 7.4 3.6zM12.4 10.4c-2.8-.4-4.3-2-4.8-4.8 2.9.5 4.5 2 4.8 4.8zM12.4 16.6c1.2-3.2 3.5-4.6 7-4.2-1.3 3-3.6 4.4-7 4.2zM13.2 10.8c1.1-2.6 3-3.8 6-3.4-1.1 2.5-3 3.6-6 3.4z" fill="#8fae4e" ' + K + '/>',
    grass: '<path d="M3.4 20h17.2" ' + N + '/><path d="M11.8 20C11.6 13 9 8.6 5.4 6.4c.6 5 1.6 9.6 3.6 13.6M12.4 20c-.4-6.4.3-11.6 1.8-15.8 1.6 5 1.6 10.4.8 15.8M15.4 20c.3-4.6 1.6-8 4.2-10.4.5 4-.2 7.6-1.8 10.4" fill="#d9b44c" ' + K + '/>',
    step: '<rect x="2.6" y="7.6" width="18.8" height="6.6" rx="3.3" fill="#a9794f" ' + K + '/><ellipse cx="18.3" cy="10.9" rx="1.5" ry="1.9" fill="#e2cfa4" ' + K + '/><path d="M6 10h5M7.6 12h4.6" ' + N + '/><path d="M3 18.6c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 3-1.4 4.5 0 3 1.4 4.5 0" stroke="#3c84a4" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
    undo: '<path d="M8.4 5 4.4 9l4 4" ' + N + '/><path d="M4.8 9h8.6a5.2 5.2 0 0 1 0 10.4H9" ' + N + '/>',
    play: '<path d="M8 5.4v13.2c0 .7.8 1.1 1.4.7l9.6-6.6c.5-.4.5-1 0-1.4L9.4 4.7C8.8 4.3 8 4.7 8 5.4z" fill="currentColor"/>', pause: '<rect x="6.6" y="5" width="3.8" height="14" rx="1.4" fill="currentColor"/><rect x="13.6" y="5" width="3.8" height="14" rx="1.4" fill="currentColor"/>',
    flood: '<path d="M2.8 20.4V10.2c3-3.4 6.2-4.8 9.4-3 2 1.2 2.3 3.6.6 4.4-1.3.6-2.4-.2-2.2-1.4" fill="#8cc0d4" ' + K + '/><path d="M2.8 20.4h18.4v-3.2c-2.3 1.4-4.5 1.2-6.2-.6-1.8 1.9-4 2-6 .5-2 1.5-4 1.5-6.2.2z" fill="#3c84a4" ' + K + '/>',
    view: '<path d="M2.6 12C5 7.8 8.2 5.8 12 5.8s7 2 9.4 6.2c-2.4 4.2-5.6 6.2-9.4 6.2S5 16.2 2.6 12z" fill="#fbf6ea" ' + K + '/><circle cx="12" cy="12" r="3.1" fill="#3c84a4" ' + K + '/>',
    cut: '<path d="M2.6 7.4h4.2c1.8 0 1.8 8 4 8h2.4c2.2 0 2.2-8 4-8h4.2v12.4H2.6z" fill="#b98d62" ' + K + '/><path d="M8 11.4h8" stroke="#3c84a4" stroke-width="2" stroke-linecap="round"/>',
    whatif: '<path d="M4 7h16M4 12h16M4 17h16" ' + N + '/><circle cx="9" cy="7" r="2.3" fill="#dfa02f" ' + K + '/><circle cx="15.6" cy="12" r="2.3" fill="#8fae4e" ' + K + '/><circle cx="7.6" cy="17" r="2.3" fill="#3c84a4" ' + K + '/>',
    notes: '<path d="M5.4 4.4h11.2a2 2 0 0 1 2 2v13.2H7.4a2 2 0 0 1-2-2z" fill="#fbf6ea" ' + K + '/><path d="M5.4 17.6a2 2 0 0 1 2-1.8h11.2M9 8.2h6M9 11.4h4" ' + N + '/>',
    fit: '<path d="M4.6 9V4.6H9M15 4.6h4.4V9M19.4 15v4.4H15M9 19.4H4.6V15" ' + N + '/>', again: '<path d="M19 12a7 7 0 1 1-2.2-5.1" ' + N + '/><path d="M17.4 3.2v4h-4" ' + N + '/>'
  };
  const ico = (n) => '<svg class="bi" viewBox="0 0 24 24" aria-hidden="true">' + (ICON[n] || '') + '</svg>';

  // ------------------------------------------------------------------------------------------------ what the screen remembers while it is open
  const S = {
    open: false, built: false, run: null, view: null, gl: null, canvas: null, flat: false, lost: false, busy: false, raf: 0, last: 0, ema: 16, nMax: 4, debt: 0, time: 0, drawn: 0, touched: 0,
    id: 'bends', dx: 0, play: true, speed: 'normal', set: Object.assign({}, DEFAULTS), tool: 'look', size: 1, lens: 'land', moved: false, sharp: 1, slowFor: 0,
    cut: { on: false, y: 180, x: 120, half: 30, z0: 0, z1: 1, at: 0 }, panel: null, notes: [], told: {}, news: 0, hand: 0, hands: [], line: 0, sure: false, m: null, m0: null, measured: 0, cost: 5, worst: 1, dry: null,
    year: new Float32Array(120), pointers: new Map(), stroke: null, hover: null, card: null, toasts: [], storm: null, el: {}, w: 1, h: 1
  };
  let game = null, ui = null, prevGate = null;
  const save = (k, v) => { try { Creek.settings.set('bench.' + k, v); } catch (e) { /* no storage: it just forgets */ } };
  const load_ = (k, d) => { try { const v = Creek.settings.get('bench.' + k, d); return v == null ? d : v; } catch (e) { return d; } };
  const calm = () => !!(Creek.perf && Creek.perf.reduceMotion && Creek.perf.reduceMotion());
  /** How high the valley floor stands at y (the same line bench-core.js measures from). */
  const floorAt = (y) => 10 + S.run.setup.fall * (S.run.mapH - y);

  // ------------------------------------------------------------------------------------------------ the graphics chip
  /** The engine and the drawing share one WebGL context: put its switches back to plain before the engine works. */
  function resetGL() {
    const gl = S.gl;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.depthMask(true); gl.colorMask(true, true, true, true); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0);
    for (let i = 0; i < 8; i++) gl.bindSampler(i, null);
  }
  /** A fresh canvas every time: after the graphics chip was taken away, that is simpler and surer than reviving the old one. */
  function makeCanvas() {
    if (S.canvas) S.canvas.remove();
    const cv = S.canvas = document.createElement('canvas'); S.el.stage.appendChild(cv);
    const gl = S.gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) { S.gl = null; return false; }
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (S.canvas === cv) goneDark(); });
    return true;
  }
  function goneDark() {
    if (S.lost) return; S.lost = true; stopLoop(); S.run = null; S.view = null; S.stroke = null; closePanel(); hideToast();
    S.canvas.style.display = 'none'; S.el.root.classList.add('empty'); S.el.cut.classList.add('hidden');        // a dead canvas is a white page: show the plain table instead
    message({ title: 'The picture went to sleep', text: 'Your graphics chip needed a break, and this creek was washed away with it. The ranch is fine.', buttons: [['Start this creek over', () => { S.lost = false; S.gl = null; load(S.id); }], ['Back to the ranch', close]] });
  }

  /** Cell size in metres: the address decides, or the first steps are timed (a year is about 4,500 steps at 1 m). */
  function pickSize() {
    const q = +(new URLSearchParams(location.search).get('benchdx') || 0); if (q >= 0.5 && q <= 6) return q;
    let run = null, ms = 99;
    try {
      const gl = S.gl, px = new Float32Array(4); run = new Creek.BenchRun(gl, 'bends', { dx: 1 });
      const wait = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, run.sim._fbo([run.sim._cur('W')])); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); };
      run.advance(4); wait(); const t0 = performance.now(); run.advance(12); wait(); ms = (performance.now() - t0) / 12;
    } catch (e) { console.warn('[creek] stream table: could not time the 1 m table', e); }
    if (run) run.dispose();
    S.msStep = ms; return ms > 1.5 ? 2 : 1;                        // slower than that and a normal year could not keep its twelve seconds
  }

  // ------------------------------------------------------------------------------------------------ a reach is put on the table
  async function load(id) {
    if (S.busy) return false;
    build(); S.busy = true; stopLoop(); message({ title: 'Filling the table with sand…' }); closePanel(); S.el.name.textContent = reach(id).name;
    await new Promise((r) => setTimeout(r, 40));
    try {
      if (!S.gl && !makeCanvas()) {
        message({ title: 'The stream table cannot run here', text: 'This browser or its graphics chip is missing something the water needs. An up-to-date Chrome, Firefox or Safari usually has it.', buttons: [['Back to the ranch', close]] });
        S.busy = false; return false;
      }
      resetGL(); if (!S.dx) S.dx = pickSize();
      if (S.run) S.run.dispose();
      const run = S.run = new Creek.BenchRun(S.gl, id, { dx: S.dx, seed: 1 + Math.floor(Math.random() * 9999), settings: S.set });       // with the weather, so that the very first flood follows it too
      S.id = run.id; save('reach', S.id);
      run.on('year', onYear).on('flood', onFlood).on('goal', () => finish('won')).on('reset', fresh);
      fresh();
      if (S.view && !S.flat) { try { S.view.setRun(run); } catch (e) { viewTripped(e); } } else makeView();
      const nm = Math.round(run.mapH / 2); S.cut.y = S.id === 'step' ? 296 : S.id === 'bends' ? 132 : nm; S.cut.x = run.setup.line(S.cut.y);
      message(null); S.busy = false; S.moved = false; S.el.cut.classList.toggle('hidden', !S.cut.on); renderAll(); layout();
      if (S.open) startLoop();
      return true;
    } catch (e) {
      S.busy = false; if (S.lost) return false;
      console.warn('[creek] the stream table could not start:', e);
      message({ title: 'The table sprang a leak', text: 'Something went wrong while filling it. You can try again, or go back to the ranch.', detail: String(e && e.message || e).slice(0, 160), buttons: [['Try again', () => { S.gl = null; S.view = null; S.run = null; load(id); }], ['Back to the ranch', close]] });
      return false;
    }
  }
  /** Year 0: forget everything the last creek did. */
  function fresh() {
    S.notes = []; S.told = {}; S.news = 0; S.hand = 0; S.hands = []; S.sure = false; S.card = null; S.toasts = []; S.debt = 0; S.worst = 1; S.dry = null; S.year.fill(0); S.stroke = null; S.fast0 = 0;
    S.m = S.m0 = S.run.measure(); S.line = S.run.goal().line; S.measured = performance.now(); if (!S.set.stones) S.dry = { year: 0, bed: 0, all: 0 };
    if (S.built) { hideToast(); renderAll(); }
  }
  function startOver() { if (!S.run) return; closePanel(); S.run.reset(); renderAll(); say('Year 0 again. The creek is as you found it.'); }

  function makeView() {
    const o = { quality: 'auto' };
    if (Creek.BenchView && !S.noView) { try { resetGL(); S.view = new Creek.BenchView(S.gl, S.run, o); S.flat = false; return; } catch (e) { console.warn('[creek] the 3D stream table could not start, so the flat map is used:', e); } }
    resetGL(); S.view = new FlatView(S.gl, S.run); S.flat = true;
  }
  function viewTripped(e) {
    console.warn('[creek] the 3D stream table tripped, so the flat map takes over:', e);
    S.noView = true; try { S.view.dispose(); } catch (e2) { /* it is going away anyway */ }
    makeView(); S.moved = false; layout();                         // a new view knows nothing of where the player had moved the old one
  }

  // ------------------------------------------------------------------------------------------------ the loop
  function startLoop() { if (S.raf || !S.open || S.lost || !S.run) return; S.last = 0; S.raf = requestAnimationFrame(frame); }
  function stopLoop() { if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0; }
  function frame(ts) {
    S.raf = 0; if (!S.open || S.lost || !S.run || document.hidden) return;
    S.raf = requestAnimationFrame(frame);
    const gap = S.last ? ts - S.last : 16, now = performance.now(), run = S.run;
    const still = !S.play && !S.stroke && !S.pointers.size && now - S.touched > 1500;
    if (still && gap < (calm() ? 240 : 45)) return;                 // nothing but ripples to show: rest the chip
    S.last = ts; const dt = Math.min(gap / 1000, 0.1);
    if (S.gl.isContextLost()) { goneDark(); return; }
    try {
      if (S.play) {
        // how many engine steps this frame: what the chosen speed asks for, but never more than the frame time allows
        S.ema += (Math.min(gap, 250) - S.ema) * 0.12; const sp = SPEEDS.find((q) => q.id === S.speed), aim = S.speed === 'fast' ? 27 : 23;
        if (S.ema > aim * 1.1) S.nMax = Math.max(sp.least, S.nMax * 0.86); else if (S.ema < aim * 0.88) S.nMax = Math.min(480, S.nMax * 1.06 + 0.25);
        S.debt = Math.min(S.debt + YEAR / sp.secs * dt / run.sim.dt, S.nMax * 1.5 + 1);
        const n = Math.min(Math.floor(S.debt), Math.floor(Math.max(S.nMax, sp.least)));
        if (n > 0) { S.debt -= n; resetGL(); run.advance(n); }
        S.year[Math.floor((run.year % 1) * 119.99)] = run.flow;
        // still too slow with one step a frame: draw a little softer instead
        S.slowFor = S.ema > 42 && S.nMax < 2.5 ? S.slowFor + 1 : 0; if (S.flat && S.slowFor > 45 && S.sharp > 0.55) { S.sharp *= 0.82; S.slowFor = 0; S.ema = 25; resize(); }
      }
      if (S.stroke) work(dt, now);
      if (S.cut.on && now - S.cut.at > (S.play ? 250 : 600)) drawCut();
      if (S.play && now - S.measured > Math.max(2500, S.cost * 80)) { measure(); renderTask(); renderKey(); }
    } catch (e) {
      if (S.gl.isContextLost()) { goneDark(); return; }
      stopLoop(); console.warn('[creek] the stream table stopped:', e);
      message({ title: 'The table sprang a leak', text: 'Something went wrong with the water. The ranch is fine.', detail: String(e && e.message || e).slice(0, 160), buttons: [['Start this creek over', () => { S.gl = null; S.view = null; S.run = null; load(S.id); }], ['Back to the ranch', close]] }); return;
    }
    draw(dt, still); tick(now);
  }
  function draw(dt, still) {
    S.time += dt; if (still) dt = 0;                                // resting frames are slow on purpose: the view must not take that for a weak chip
    const run = S.run, t = TOOLS.find((q) => q.id === S.tool), h = S.stroke && S.stroke.at ? S.stroke.at : S.hover && t.id !== 'look' ? pick(S.hover.x, S.hover.y) : null;
    const st = { time: S.time, dt, lens: S.lens, brush: { x: h ? h.x : 0, y: h ? h.y : 0, r: t.size ? brushR() : 2, on: !!h, tool: S.tool }, slice: { y: S.cut.y, on: S.cut.on, x: S.cut.x, half: S.cut.half }, line: { y: S.line, on: S.id === 'step', label: 'the line' } };
    try { resetGL(); S.view.draw(st); } catch (e) { if (S.gl.isContextLost()) { goneDark(); return; } if (S.flat) throw e; viewTripped(e); }
    S.drawn++;
  }
  const pick = (px, py) => { try { return S.view.pick(px, py); } catch (e) { if (!S.flat) viewTripped(e); return null; } };
  /** The small things that change every moment: the year, the flow meter. */
  function tick(now) {
    if (now - (S.ticked || 0) < 90) return; S.ticked = now;
    const run = S.run, y = 'Year ' + Math.floor(run.year + 1e-6), e = S.el; if (e.year.textContent !== y) e.year.textContent = y;
    const f = run.setup.flow, big = run.peak >= f.flood * 0.95 && (run.phase === 'rising' || run.phase === 'flood');
    const word = big ? 'Big flood' : { low: 'Low water', rising: 'Rising', flood: 'Flood', falling: 'Falling' }[run.phase]; if (e.phase.textContent !== word) { e.phase.textContent = word; e.flow.classList.toggle('big', big); }
    e.flow.title = fmt(run.flow * CFS) + ' cubic feet of water a second. The dashed line is a full creek.';
    drawFlow();
    if (e.undo.disabled !== !run.sim.undoDepth()) renderWork();
  }
  function measure() { const t0 = performance.now(); resetGL(); S.m = S.run.measure(); S.measured = performance.now(); S.cost = S.measured - t0; return S.m; }

  // ------------------------------------------------------------------------------------------------ working the land
  const brushR = () => Math.max(SIZES[S.size].ft / FT / 2, S.dx * 1.3);
  /** All the ground (m3) in a box. Read before and after a stroke's stamps, it tells how much was dug or laid by hand, so that is never
      counted as washed away by the creek. */
  function boxVolume(x0, y0, x1, y1) {
    const s = S.run.sim, i0 = clamp(Math.floor(x0 / s.dx), 0, s.nx - 1), j0 = clamp(Math.floor(y0 / s.dx), 0, s.ny - 1), i1 = clamp(Math.ceil(x1 / s.dx), i0 + 1, s.nx), j1 = clamp(Math.ceil(y1 / s.dx), j0 + 1, s.ny);
    const a = s._read(s._cur('T'), i0, j0, i1 - i0, j1 - j0); let v = 0; for (let k = 0; k < a.length; k += 4) v += a[k]; return v * s.dx * s.dx;
  }
  function stamps(id, pts, r, dt) {
    if (!pts.length) return; const run = S.run, earth = id !== 'willow' && id !== 'grass'; let box = null, v0 = 0;
    if (earth) { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), pad = Math.max(r, 3) + S.dx; box = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad]; v0 = boxVolume(...box); }
    pts.forEach((p) => run.tool(id, p[0], p[1], r, dt / pts.length));
    if (earth) S.hand += v0 - boxVolume(...box);
  }
  function mark() { S.sure = false; S.run.mark(); S.hands.push(S.hand); if (S.hands.length > 12) S.hands.shift(); renderWork(); }
  /** One frame of a stroke: stamps along the way the finger went since the last frame. */
  function work(dt, now) {
    const st = S.stroke; if (!st.armed) { if (st.tool === 'step' ? st.far < 8 : st.far < 5 && now - st.t0 < 110) return; arm(st); }
    const p = pick(st.x, st.y); if (!p) { st.at = null; return; }
    const a = st.at || (st.tool === 'step' && pick(st.x0, st.y0)) || p, r = brushR(), gap = st.tool === 'step' ? S.dx : r * 0.5, n = Math.min(40, Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / gap))), pts = [];
    if (!(st.at && st.at.x === p.x && st.at.y === p.y && (st.tool === 'step' || st.tool === 'willow' || st.tool === 'grass'))) for (let i = 1; i <= n; i++) { const x = a.x + (p.x - a.x) * i / n, y = a.y + (p.y - a.y) * i / n; if (!st.old || !st.old.some((c) => Math.hypot(c.x - x, c.y - y) < 4)) pts.push([x, y]); }
    if (st.old && pts.length && !st.past) { const [x, y] = pts[0], d = (c) => Math.hypot(c.x - x, c.y - y), c = st.past = st.old.reduce((a, b) => (d(b) < d(a) ? b : a)); for (let k = Math.floor(d(c) / S.dx); k > 0; k--) pts.unshift([x + (c.x - x) * k * S.dx / d(c), y + (c.y - y) * k * S.dx / d(c)]); }      // no gap where the new part leaves the old step
    resetGL(); stamps(st.tool, pts, r, Math.min(dt, 0.05)); st.at = p;
  }
  function arm(st) { st.armed = true; resetGL(); const p = st.tool === 'step' && pick(st.x0, st.y0); st.old = p && raiseStep(p, 4); if (!st.old) mark(); }        // dragged over a log step that stands: it is raised once, and only what lies beyond it is new
  function endStroke() {
    const st = S.stroke; if (!st) return; S.stroke = null;
    if (!st.armed) {                                                // a quick tap
      if (st.tool === 'step') { const p = pick(st.x, st.y); if (p) logStep(p); return; }
      const p = pick(st.x, st.y); if (p) { arm(st); stamps(st.tool, [[p.x, p.y]], brushR(), 0.05); }
    }
    afterWork();
  }
  function afterWork() { measure(); renderAll(); if (S.cut.on) drawCut(); }
  /** A tap with Log step: find the creek bed near the finger and the shortest way across it, and set the step from bank to bank. */
  function logStep(p) {
    if (raiseStep(p, 8)) return;                                    // a finger on the whole table is no better than that
    const s = S.run.sim, dx = s.dx, R = 26, i0 = clamp(Math.floor((p.x - R) / dx), 0, s.nx - 1), j0 = clamp(Math.floor((p.y - R) / dx), 0, s.ny - 1), i1 = clamp(Math.ceil((p.x + R) / dx), i0 + 1, s.nx), j1 = clamp(Math.ceil((p.y + R) / dx), j0 + 1, s.ny), w = i1 - i0;
    resetGL(); const T = s._read(s._cur('T'), i0, j0, w, j1 - j0), H = (x, y) => { const i = Math.floor(x / dx) - i0, j = Math.floor(y / dx) - j0; return i < 0 || j < 0 || i >= w || j >= j1 - j0 ? null : T[(j * w + i) * 4]; };
    let cx = p.x, cy = p.y, lo = 1e9; for (let y = p.y - 5; y <= p.y + 5; y += dx) for (let x = p.x - 5; x <= p.x + 5; x += dx) { const h = H(x, y); if (h != null && h < lo) { lo = h; cx = x; cy = y; } }
    const up = Math.min(0.9, 0.7 * (floorAt(cy) - lo)); if (up < 0.25) { say('Tap down in the creek bed to set a log step.'); return; }
    let best = null; for (let k = 0; k < 24; k++) {
      const a = k * Math.PI / 24, c = Math.cos(a), q = Math.sin(a), side = (sg) => { for (let d = 0; d < R; d += dx / 2) { const h = H(cx + sg * d * c, cy + sg * d * q); if (h == null) return null; if (h > lo + up) return d; } return null; };
      const l = side(-1), r = side(1); if (l != null && r != null && (!best || l + r < best.l + best.r)) best = { c, q, l, r };
    }
    if (!best) { say('The creek is too wide here to find both banks. Drag a line across it instead.'); return; }
    mark(); const pts = []; for (let d = -best.l - 1; d <= best.r + 1; d += dx) pts.push([cx + d * best.c, cy + d * best.q]);
    stamps('step', pts, 2, 0.05); say('Log step set, ' + ft(best.l + best.r + 2, 0) + ' from bank to bank.'); afterWork();
  }
  /** Closer than `reach` metres to a log step that stands: one more log on top of it, along the same line, and further into the banks if they are higher there.
      Returns the squares the step stood on, or null if there is none here. */
  function raiseStep(p, reach) {
    resetGL(); const s = S.run.sim, dx = s.dx, nx = s.nx, T = s.readTerrain(), dam = (i, j) => i >= 0 && j >= 0 && i < nx && j < s.ny && Math.round(T[(j * nx + i) * 4 + 2]) === CV.DAM, X = (i) => (i + 0.5) * dx; let on = null, d0 = reach;
    for (let j = Math.floor((p.y - reach) / dx); j <= (p.y + reach) / dx; j++) for (let i = Math.floor((p.x - reach) / dx); i <= (p.x + reach) / dx; i++) if (dam(i, j)) { const d = Math.hypot(X(i) - p.x, X(j) - p.y); if (d < d0) { d0 = d; on = [i, j]; } }
    if (!on) return null;
    const seen = new Set(), todo = [on], c = []; while (todo.length) { const [i, j] = todo.pop(), k = j * nx + i; if (!dam(i, j) || seen.has(k)) continue; seen.add(k); c.push({ x: X(i), y: X(j), h: T[k * 4] }); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (a || b) todo.push([i + a, j + b]); }
    c.sort((x, y) => x.h - y.h); const mid = c[c.length >> 1], top = mid.h + 0.45; if (top > floorAt(mid.y) + 0.1) { say('This step is as high as the banks now.'); return c; }
    // its line: the way it lies, and for every stride along it the middle of its squares and how far they lie apart
    let mx = 0, my = 0, a = 0, b = 0, q = 0; for (const e of c) { mx += e.x / c.length; my += e.y / c.length; } for (const e of c) { a += (e.x - mx) ** 2; b += (e.y - my) ** 2; q += (e.x - mx) * (e.y - my); }
    const way = 0.5 * Math.atan2(2 * q, a - b), ca = Math.cos(way), sa = Math.sin(way), off = new Map(); for (const e of c) { const u = Math.round(((e.x - mx) * ca + (e.y - my) * sa) / dx), t = off.get(u) || [0, 0, 1e9, -1e9], v = (e.y - my) * ca - (e.x - mx) * sa; t[0] += v; t[1]++; t[2] = Math.min(t[2], v); t[3] = Math.max(t[3], v); off.set(u, t); }
    const us = [...off.keys()].sort((x, y) => x - y), at = (u, near) => { const v = off.get(near)[0] / off.get(near)[1]; return [mx + u * dx * ca - v * sa, my + u * dx * sa + v * ca]; };
    const pts = [[mid.x, mid.y]].concat(c.filter((e) => e !== mid && e.h < mid.h + 0.35).map((e) => [e.x, e.y])), more = [];       // its own squares, those that are not that high yet. The engine takes the height from the first stamp: a log above the step's middle height
    for (const [u, sg] of [[us[0], -1], [us[us.length - 1], 1]]) if (off.get(u)[3] - off.get(u)[2] < 4 * dx) for (let k = 1; k * dx <= 8; k++) { const e = at(u + sg * k, u), i = Math.floor(e[0] / dx), j = Math.floor(e[1] / dx); if (i < 0 || j < 0 || i >= nx || j >= s.ny || T[(j * nx + i) * 4] > Math.min(top, floorAt(e[1]) - 0.1)) break; more.push(e); }
    mark(); stamps('raise', pts, 2, 0.05); stamps('step', more, 2, 0.05); const up = s.probe(mid.x, mid.y).h - mid.h; say(up > 0.1 ? 'Another log on top. The step stands ' + ft(up) + ' higher now.' : 'This step cannot go any higher.'); afterWork(); return c;
  }
  /** Undo turns the clock back together with the land. When that takes half a year or more of the creek's own work with it, the first tap only says so. */
  function undo() {
    if (!S.run) return; resetGL(); const run = S.run, back = run.undoInfo(), now = Math.floor(run.year + 1e-6); if (!back) { say('Nothing to undo.'); return; }
    if (back.gone >= 0.5 && !S.sure) {
      if (S.panel) closePanel();                                     // on a low, wide screen it would lie on top of the question
      const n = Math.round(back.gone); S.sure = true; clearTimeout(S.sureT); S.sureT = setTimeout(() => { S.sure = false; if (S.run) renderWork(); }, 8000); renderWork();
      say('This turns the clock back to ' + (back.year === now ? 'earlier in year ' : 'year ') + back.year + ', just before your last change. What the creek did ' + (n > 1 ? 'in the ' + n + ' years ' : '') + 'since then is undone too. Tap Undo again to do it.', 8000, { hold: true }); return;
    }
    clearTimeout(S.sureT); S.sure = false; run.undo(); if (S.hands.length) S.hand = S.hands.pop(); rewind(now); S.view.fresh = true;       // trees that fell since then stand again at once
    afterWork(); say(back.gone >= 0.5 || back.year !== now ? 'Back in year ' + back.year + '. The land is as it was just before your last change.' : 'Put back the way it was before your last change.');
  }
  /** The clock has gone back: forget what was noted, won or lost after this moment, so that it can be told again if it happens again. was = the year it showed before. */
  function rewind(was) {
    const run = S.run, late = (q) => q.year > run.year + 1e-6, n = S.notes.length;
    S.notes = S.notes.filter((q) => !late(q)); S.news = Math.max(0, S.news - (n - S.notes.length)); for (const k in S.told) if (late({ year: S.told[k] })) delete S.told[k];
    S.toasts = S.toasts.filter((q) => !late(q)); if (S.toastOn && late(S.toastOn)) S.toastOn = null; if (S.card && !S.told[S.card]) S.card = null; S.taskKey = '';
    S.worst = Math.max(1, ...run.history.map((h) => h.threads)); if (S.dry && S.dry.year > run.year) S.dry = noStones(); S.cut.jump = true; S.debt = 0;
    if (Math.floor(run.year + 1e-6) !== was) { const ph = run.phase; S.year.fill(0); for (let i = 0; i <= (run.year % 1) * 119.99; i++) S.year[i] = run._flowAt(i / 119.99); run.phase = ph; }       // the flow meter shows that year's water again
  }
  /** Look: tap the ground and it says what is there. */
  function readSpot(px, py) {
    const p = pick(px, py); if (!p) return; resetGL();
    const i = S.run.sim.probe(p.x, p.y), what = i.cover === CV.DAM ? 'A log step' : i.gravel > 0.05 && i.gravel >= i.freshMud ? 'Gravel, ' + ft(i.gravel) + ' thick' : i.freshMud > 0.03 ? 'Mud, ' + ft(i.freshMud) + ' thick' : i.h - i.bed < 0.05 ? 'Bare chalk rock' : { 0: 'Bare soil', 1: 'Pasture grass', 2: 'Native grass', 3: 'Trees', 6: 'Willow' }[i.cover] || 'Soil';
    const dz = i.h - S.run.T0[(clamp(Math.floor(p.y / S.dx), 0, S.run.sim.ny - 1) * S.run.sim.nx + clamp(Math.floor(p.x / S.dx), 0, S.run.sim.nx - 1)) * 4];
    say(what + '. ' + (i.depth > 0.03 ? 'Water ' + ft(i.depth) + ' deep, moving ' + ft(i.speed) + ' a second. ' : '') + (Math.abs(dz) > 0.08 ? ft(Math.abs(dz)) + (dz < 0 ? ' lower' : ' higher') + ' than at the start.' : 'About as high as at the start.'), 5200);
  }

  // ------------------------------------------------------------------------------------------------ the year ends: creek notes and the task
  /** Things measure() does not say, read off the land once a year: at each bend, how much the inside of the bed rose, how much gravel lies there
      and how far the outside bank moved back (averages over 130 ft of creek); how much new ground has willow on it; and how much the creek has
      raised or dug its own bed. Metres. Ground moved by hand is left out everywhere: the notes are about the creek's work, not the player's. */
  function survey() {
    const run = S.run, s = run.sim, P = run.setup, dx = s.dx, nx = s.nx, ny = s.ny; resetGL(); const T = s.readTerrain(), G = s.readLoose(), T0 = run.T0, out = { bar: 0, gravel: 0, retreat: 0, willow: 0, bed: creekBed(T) };
    const cell = (x, y) => clamp(Math.floor(y / dx), 0, ny - 1) * nx + clamp(Math.floor(x / dx), 0, nx - 1), at = (a, x, y) => a[cell(x, y) * 4], own = (x, y) => !run.byHand[cell(x, y)];
    for (let y = 50; y < run.mapH - 50; y++) {
      const a = P.line(y - 1), b = P.line(y), c = P.line(y + 1); if (Math.abs(b - 120) < 8 || !((b > a && b >= c) || (b < a && b <= c))) continue;
      const ins = b > a ? -1 : 1; let bar = 0, gr = 0, n = 0, all = 0, back = 0, rows = 0;
      for (let q = y - 14; q <= y + 26; q += dx) {
        const m = P.line(q); rows++; for (let k = 1; k <= P.half + 1; k += dx) { all++; if (!own(m + ins * k, q)) continue; bar += at(T, m + ins * k, q) - at(T0, m + ins * k, q); gr += at(G, m + ins * k, q); n++; }
        for (let k = P.half + P.run; k <= P.half + P.run + 40; k += dx) if (own(m - ins * k, q) && at(T, m - ins * k, q) - at(T0, m - ins * k, q) < -0.3) back += dx;
      }
      if (n > all / 2 && bar / n > out.bar) { out.bar = bar / n; out.gravel = gr / n; } out.retreat = Math.max(out.retreat, back / rows);
    }
    for (let j = 0; j < ny; j++) { const f = 10 + P.fall * (run.mapH - (j + 0.5) * dx); for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 4; if (!run.byHand[j * nx + i] && Math.round(T[k + 2]) === CV.WILLOW && T[k + 3] > 0.25 && f - T0[k] > 0.35 && T[k] - T0[k] > 0.15) out.willow += dx * dx; } }
    return out;
  }
  /** How far the creek itself has raised (+) or dug (-) the low part of its bed since the start, metres: the same strip as bedChange in run.measure(), but held
      against the land as the player's hand alone would have left it (sim.readStart). A note about digging wants both numbers down: hand-laid gravel washing off is no digging. */
  function creekBed(T) {
    const run = S.run, s = run.sim, dx = s.dx, nx = s.nx; resetGL(); T = T || s.readTerrain(); const R = s.readStart(), i0 = Math.round(34 / dx), j0 = Math.round(24 / dx), low = Math.max(1, Math.round(S.m0.width0 / 3 / dx)), a = new Float64Array(nx - 2 * i0), b = a.slice(); let sum = 0, rows = 0;
    for (let j = j0; j < s.ny - j0; j++) { rows++; for (let i = i0; i < nx - i0; i++) { const k = (j * nx + i) * 4; a[i - i0] = T[k]; b[i - i0] = R[k]; } a.sort(); b.sort(); for (let q = 0; q < low; q++) sum += a[q] - b[q]; }
    return sum / rows / low;
  }
  const noStones = () => ({ year: S.run.year, bed: creekBed(), all: measure().bedChange });          // how things stood when the stones from upstream stopped
  const sunk = (m, x) => Math.min(S.dry.bed - x.bed, S.dry.all - m.bedChange);
  /** Do log steps hold the bed up where the water falls? Some must stand in the old channel, above the drop and below the dashed line, and the digging must not have got past them. */
  function logsHold(m) {
    const run = S.run, s = run.sim, dx = s.dx, nx = s.nx, to = Math.min(312, m.stepY == null ? 312 : m.stepY + 20); resetGL(); const T = s.readTerrain(); let n = 0;
    for (let j = Math.ceil(S.line / dx); (j + 0.5) * dx < to; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 4; if (Math.round(T[k + 2]) === CV.DAM && floorAt((j + 0.5) * dx) - run.T0[k] > 0.35) n++; }
    return n * dx * dx >= 12;
  }
  // Each note is told once, the first year its number is really there. m = run.measure() for the year, x = survey(), b = the reach's setup.
  const NOTES = [
    { id: 'bar', icon: 'gravel', when: (m, x) => x.bar > 0.25 && x.gravel > 0.15, say: (m, x) => 'A gravel bar is growing on the inside of a bend. The bed there is ' + ft(x.bar) + ' higher on average than at the start. Water spirals as it turns, and that sweeps the stones to the inside.' },
    { id: 'bank', icon: 'dig', when: (m, x) => x.retreat * FT >= 10, say: (m, x) => 'The outside bank of a bend has moved back ' + ft(x.retreat, 0) + '. The current runs hardest against the outside of a turn, so that is where it cuts.' },
    { id: 'width', icon: 'look', when: (m) => m.taken > 120 && m.given > 0.5 * m.taken && Math.abs(m.width - m.width0) < 0.12 * m.width0,
      say: (m) => 'The creek has moved but kept its width. It took ' + sqft(m.taken) + ' from its banks, gave ' + sqft(m.given) + ' back, and is ' + ft(m.width, 0) + ' wide (it was ' + fmt(m.width0 * FT) + ' at the start).' },
    { id: 'step', icon: 'cut', when: (m) => S.id === 'step' && m.stepY != null && 312 - m.stepY > 15, say: (m) => 'The step has dug its way about ' + ft(312 - m.stepY, 0) + ' upstream. Water speeds up as it falls over the edge, and that eats the edge away.' },
    { id: 'braid', icon: 'flood', when: (m) => m.threads > 1.6, say: (m) => 'The creek now splits into about ' + fmt(m.threads, 1) + ' streams on average. It drops gravel in its own way, flows around it, and splits again.' + (m.plants < 0.2 ? ' There are hardly any roots here to stop it.' : '') },
    { id: 'knit', icon: 'willow', when: (m) => S.told.braid && m.threads <= 1.4, say: (m) => 'The small streams have come back together: about ' + fmt(m.threads, 1) + ' on average now. Plants cover ' + fmt(m.plants * 100) + '% of the ground along the creek.' },
    { id: 'willow', icon: 'willow', when: (m, x) => x.willow > 25, say: (m, x) => 'Willows have taken hold on ' + sqft(x.willow) + ' of ground the creek built itself. Their roots will help hold it when the next flood comes.' },
    // the bed settles by 0.2 m or so even with stones coming in, so this one waits for a drop well beyond that
    { id: 'hungry', icon: 'gravel', when: (m, x) => S.dry && m.year - S.dry.year >= 2 && sunk(m, x) > 0.35, say: (m, x) => 'The bed has dropped ' + ft(sunk(m, x)) + ' since the stones stopped coming. The water can still carry gravel, so it takes it from the bed. People call it hungry water.' },
    { id: 'digs', icon: 'dig', when: (m, x) => S.id === 'ditch' && !S.dry && Math.max(m.bedChange, x.bed) < -0.15, say: (m, x) => 'The ditch has dug its bed ' + ft(-Math.max(m.bedChange, x.bed)) + ' deeper. The banks are ' + ft(m.bankHeight) + ' tall now. The deeper a ditch gets, the more of each flood stays trapped in it, pushing on the bed.' },
    { id: 'rises', icon: 'pile', when: (m) => S.id === 'ditch' && m.bedChange > 0.3, say: (m) => 'The bed of the ditch has come up ' + ft(m.bedChange) + '. The banks are ' + ft(m.bankHeight) + ' tall now instead of ' + ft(m.bankHeight0) + '.' },
    { id: 'flood', icon: 'flood', when: (m, x, b) => m.peak > b.flow.flood * 0.95, say: (m, x, b) => 'A big flood came through: ' + fmt(Math.round(m.peak * CFS / 50) * 50) + ' cubic feet of water a second. That is ' + fmt(m.peak / b.flow.bank, 1) + ' times what fills this creek to the brim.' }
  ];
  function onYear(m) {
    S.m = m; S.measured = performance.now(); S.worst = Math.max(S.worst, m.threads);
    let x = null; const left = NOTES.filter((n) => !S.told[n.id]);
    for (const n of left) {
      try { if (!x) x = survey(); if (!n.when(m, x, S.run.setup)) continue; const text = n.say(m, x, S.run.setup); S.told[n.id] = m.year; S.notes.push({ year: m.year, icon: n.icon, text }); S.news++; say(text, 9000, { icon: n.icon, note: true, year: m.year }); } catch (e) { console.warn('[creek] creek note ' + n.id, e); }
    }
    if (!S.told.lost && !S.run.met && S.run.goal().lost) finish('lost');
    renderAll();
  }
  function onFlood(q) { S.bigNow = q >= S.run.setup.flow.flood * 0.95; }

  /** How the task is going, in the player's words: a short line, a full one, and 0..1 for the bar. */
  function task() {
    const g = S.run.goal(), m = S.run.last || S.m, v = g.value, held = g.held + ' of ' + g.hold + ' years'; let line = '', share = g.share; const ok = v <= g.want;
    if (S.id === 'bends') line = 'New land: ' + fmt(Math.floor(v / 10) * 10) + ' of ' + fmt(g.want) + ' sq ft';
    else if (S.id === 'ditch') { line = g.lost ? 'The ' + g.by + ' years are up' : ok ? 'Banks ' + fmt(v, 1) + ' ft. Held ' + held : 'Banks ' + fmt(v, 1) + ' ft. Goal: ' + fmt(g.want) + ' ft'; share = ok ? 0.6 + 0.4 * g.held / g.hold : 0.6 * clamp((m.bankHeight0 * FT - v) / (m.bankHeight0 * FT - g.want), 0, 1); }
    else if (S.id === 'step') line = g.lost ? 'The step passed the line' : 'Step held ' + fmt(v) + ' of ' + fmt(g.want) + ' years';
    else { line = ok ? 'One channel. Held ' + held : 'About ' + fmt(v, 1) + ' streams. Goal: 1'; share = ok ? 0.6 + 0.4 * g.held / g.hold : 0.6 * clamp((Math.max(S.worst, v) - v) / Math.max(S.worst - g.want, 0.1), 0, 1); }
    if (S.told.won) { line = 'Task done'; share = 1; }
    return { line, share: clamp(share, 0, 1), lost: g.lost && !S.told.won, g };
  }
  const WON = {
    bends: (m) => 'Floods took ' + sqft(m.taken) + ' from the banks and gave ' + sqft(m.given) + ' back. The creek is ' + ft(m.width, 0) + ' wide, and it started at ' + fmt(m.width0 * FT) + '.' + (Math.abs(m.width / m.width0 - 1) < 0.15 ? ' Moving sideways without getting wider is what a healthy creek does.' : ''),
    ditch: (m) => 'The banks are ' + ft(m.bankHeight) + ' tall now, down from ' + ft(m.bankHeight0) + '. A flood can climb out and spread, so less of its push goes into the bed.',
    step: (m) => 'The step never reached the dashed line. ' + (S.logs ? 'Your log steps held the bed up where the water falls, so it could not eat the edge away.' : m.stepY == null ? 'The bed above it held.' : 'It has come ' + ft(Math.max(0, 312 - m.stepY), 0) + ' up so far.'),
    bare: (m) => (S.worst > 1.4 ? 'The water used to run in about ' + fmt(S.worst, 1) + ' streams on average, and now it keeps to one.' : 'The water kept to one channel. It never really split this time.') +
      (S.m0 && m.plants > S.m0.plants + 0.03 ? ' Plants cover ' + fmt(m.plants * 100) + '% of the ground along the creek now, up from ' + fmt(S.m0.plants * 100) + '%. Roots hold the banks, and firm banks keep the water together.' : '')
  };
  const LOST = {
    step: (y) => ['The step passed the dashed line in year ' + y + '. It happens to real creeks too: once the bed below drops, the digging works its way up.', 'Next time, try a log step sooner, a little above the drop.'],
    ditch: (y) => { const b = (S.run.last || S.m).bankHeight * FT, g = S.run.goal(); return [b <= g.want ? 'The ' + g.by + ' years are up. The banks are down to ' + fmt(b, 1) + ' feet, but not yet for ' + g.hold + ' years in a row.' : 'The ' + g.by + ' years are up, and the banks still stand ' + fmt(b, 1) + ' feet high. It happens to real creeks too: a deep ditch keeps every flood inside, and the flood keeps digging.', 'Next time, set log steps in the first years, and put another log on top once mud has filled in behind them.']; },
    other: (y) => ['The task slipped away in year ' + y + '. It happens to real creeks too.', 'Every start brings new weather, so it is worth another try.']
  };
  const lostWords = () => (LOST[S.id] || LOST.other)(S.told.lost || S.m.year);
  function finish(how) {
    if (S.told[how]) return; const m = S.run.last || S.m; S.told[how] = Math.max(1, m.year); S.card = how; if (how === 'won' && S.id === 'step') S.logs = logsHold(m);
    S.notes.push({ year: m.year, icon: how === 'won' ? 'check' : 'cut', text: how === 'won' ? 'Task done. ' + WON[S.id](m) : lostWords()[0] }); S.news++;
    renderAll();
  }

  // ------------------------------------------------------------------------------------------------ the cross-section
  const pat = {};
  /** The painted ground pictures as fills (plain colours until they have loaded, or if they are missing). */
  function fill(g, name, plain, scale) {
    let p = pat[name];
    if (!p) { p = pat[name] = { img: new Image(), ok: false }; p.img.onload = () => { p.ok = true; if (S.open && S.cut.on) drawCut(); }; p.img.src = Creek.asset('assets/ground/' + name + '.webp'); }
    if (!p.ok) return plain;
    try { const f = g.createPattern(p.img, 'repeat'); f.setTransform(new DOMMatrix().scale(scale || 0.3)); return f; } catch (e) { return plain; }
  }
  function canvas2d(cv, w, h) { const d = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g; }
  function drawCut() {
    const c = S.cut, run = S.run, cv = S.el.cutCv, w = cv.clientWidth, h = cv.clientHeight; c.at = performance.now(); if (!run || !w || !h) return;
    const n = 481, W = run.mapW, y = clamp(c.y, 3, run.mapH - 3); resetGL(); const l = run.sim.sampleLine(0, y, W, y, n), T0 = run.T0, dx = run.sim.dx, nx = run.sim.nx, ny = run.sim.ny, step = W / (n - 1), top = floorAt(y);
    const was = (x) => { const u = clamp(x / dx - 0.5, 0, nx - 1.001), v = clamp(y / dx - 0.5, 0, ny - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = (j * nx + i) * 4; return (T0[k] * (1 - a) + T0[k + 4] * a) * (1 - b) + (T0[k + nx * 4] * (1 - a) + T0[k + nx * 4 + 4] * a) * b; };
    // the creek here: the biggest dip more than a foot below the valley floor (bits closer than 10 ft count as one)
    let best = null, cur = null; for (let i = 60; i < n - 60; i++) { const d = top - l.h[i]; if (d < 0.35) continue; if (!cur || i - cur.b > 6) cur = { a: i, b: i, s: 0, deep: 0 }; cur.b = i; cur.s += d; cur.deep = Math.max(cur.deep, d); if (!best || cur.s > best.s) best = cur; }
    const width = best ? (best.b - best.a) * step : 0, mid = best ? (best.a + best.b) / 2 * step : run.setup.line(y), half = clamp(width * 0.75 + 9, 20, 70), snap = c.jump || Math.abs(mid - c.x) > 40; c.jump = false;
    c.x += (mid - c.x) * (snap ? 1 : 0.35); c.half += (half - c.half) * (snap ? 1 : 0.3);
    const i0 = Math.max(0, Math.floor((c.x - c.half) / step)), i1 = Math.min(n - 1, Math.ceil((c.x + c.half) / step)); let lo = 1e9, hi = top + 0.7, wet = 0;
    for (let i = i0; i <= i1; i++) { lo = Math.min(lo, l.bed[i], l.h[i], was(i * step)); if (l.depth[i] > 0.03) { wet = Math.max(wet, l.depth[i]); hi = Math.max(hi, l.h[i] + l.depth[i] + 0.3); } }
    lo -= 0.5; c.z0 += (lo - c.z0) * (snap ? 1 : 0.4); c.z1 += (hi - c.z1) * (snap ? 1 : 0.4);
    const g = canvas2d(cv, w, h), X = (i) => (i * step - c.x + c.half) / (2 * c.half) * w, Y = (z) => h - (z - c.z0) / (c.z1 - c.z0) * h;
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#dfe6e0'); sky.addColorStop(1, '#f3ead2'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const band = (up, dn, style, alpha) => { g.beginPath(); for (let i = i0; i <= i1; i++) g.lineTo(X(i), Y(up(i))); for (let i = i1; i >= i0; i--) g.lineTo(X(i), dn ? Y(dn(i)) : h + 2); g.closePath(); g.globalAlpha = alpha || 1; g.fillStyle = style; g.fill(); g.globalAlpha = 1; };
    const loose = (i) => l.h[i] - l.gravel[i] - l.mud[i];
    band((i) => l.h[i], null, '#8d6846'); band((i) => l.h[i], null, fill(g, 'soil', '#8d6846', 0.28), 0.8);
    band((i) => l.h[i], (i) => l.h[i] - clamp((l.h[i] - top + 0.9) * 0.6, 0, 0.42), '#4a3423', 0.72);                 // dark topsoil on the old valley floor
    band((i) => l.bed[i], null, '#e4d9ba'); band((i) => l.bed[i], null, fill(g, 'chalk', '#e4d9ba', 0.3), 0.75);
    band((i) => l.h[i] - l.mud[i], loose, '#b7ab95'); band((i) => l.h[i] - l.mud[i], loose, fill(g, 'gravel', '#b7ab95', 0.2), 0.95);
    band((i) => l.h[i], (i) => l.h[i] - l.mud[i], '#6b4a34', 0.95);
    // plants stand on the ground
    for (let i = i0 + 1; i < i1; i += 1) { const cv2 = l.cover[i], a = l.growth[i]; if (a < 0.08 || !(cv2 === 1 || cv2 === 2 || cv2 === 3 || cv2 === 6)) continue; const tall = (cv2 === 1 ? 3 : cv2 === 2 ? 6 : 10) * (0.4 + 0.6 * a) * (0.7 + 0.6 * ((i * 7919 % 13) / 13)); if (cv2 > 2 && i % 2) continue; const x = X(i), y0 = Y(l.h[i]); g.strokeStyle = cv2 === 6 ? '#6f8f3a' : cv2 === 3 ? '#5a7336' : cv2 === 2 ? '#b08f3d' : '#8b9a4c'; g.lineWidth = cv2 > 2 ? 2 : 1.3; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + ((i * 31 % 7) - 3) * 0.6, y0 - tall); g.stroke(); }
    // the water, lying in its hollows
    const wetAt = (i) => l.depth[i] > 0.03, pool = g.createLinearGradient(0, Y(top), 0, Y(c.z0 + 0.4)); pool.addColorStop(0, 'rgba(104,160,166,.78)'); pool.addColorStop(1, 'rgba(38,92,112,.86)');
    for (let i = i0; i <= i1; i++) {
      if (!wetAt(i)) continue; let e = i; while (e < i1 && wetAt(e + 1)) e++;
      const za = l.h[i] + l.depth[i], zb = l.h[e] + l.depth[e], a = i > i0 ? i - 1 : i, b = e < i1 ? e + 1 : e, surf = () => { g.lineTo(X(a), Y(Math.min(za, Math.max(l.h[a], za - 0.02)))); for (let k = i; k <= e; k++) g.lineTo(X(k), Y(l.h[k] + l.depth[k])); g.lineTo(X(b), Y(Math.min(zb, Math.max(l.h[b], zb - 0.02)))); };
      g.beginPath(); surf(); for (let k = b; k >= a; k--) g.lineTo(X(k), Y(l.h[k])); g.closePath(); g.fillStyle = pool; g.fill(); g.beginPath(); surf(); g.strokeStyle = '#eef8f6'; g.lineWidth = 1.5; g.stroke(); i = e;
    }
    g.beginPath(); for (let i = i0; i <= i1; i++) g.lineTo(X(i), Y(l.h[i])); g.strokeStyle = 'rgba(51,38,26,.75)'; g.lineWidth = 1.3; g.stroke();
    // where the ground was at the start
    g.beginPath(); for (let i = i0; i <= i1; i++) g.lineTo(X(i), Y(was(i * step))); g.setLineDash([5, 4]); g.strokeStyle = 'rgba(255,250,236,.9)'; g.lineWidth = 3.2; g.stroke(); g.strokeStyle = '#33261a'; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]);
    // a ruler: feet below the valley floor, and a bar for the width
    const text = (s, x, yy, al) => { g.textAlign = al || 'left'; g.lineWidth = 3; g.strokeStyle = 'rgba(248,242,228,.85)'; g.lineJoin = 'round'; g.strokeText(s, x, yy); g.fillStyle = '#33261a'; g.fillText(s, x, yy); };
    g.font = '11px system-ui, sans-serif'; g.textBaseline = 'middle';
    const every = (c.z1 - c.z0) * FT > 14 ? 4 : 2; for (let f = 0; f < 40; f += every) { const yy = Y(top - f / FT); if (yy > h - 6) break; if (yy < 6) continue; g.strokeStyle = 'rgba(51,38,26,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, yy); g.lineTo(5, yy); g.stroke(); text(f ? fmt(f) : '0 ft', 8, yy); }
    const bar = [10, 20, 40, 60].find((v) => v / FT / (2 * c.half) * w > 44) || 60, bw = bar / FT / (2 * c.half) * w; g.strokeStyle = '#33261a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(w - 10 - bw, h - 12); g.lineTo(w - 10 - bw, h - 8); g.lineTo(w - 10, h - 8); g.lineTo(w - 10, h - 12); g.stroke(); text(bar + ' ft', w - 10 - bw / 2, h - 18, 'center');
    const em = S.el.cutSay, s1 = best ? '<b>' + ft(width, 0) + '</b> wide, <b>' + ft(best.deep) + '</b> deep' + (wet > 0.03 ? '. Water <b>' + ft(wet) + '</b>' : '') : 'No creek here'; if (em.innerHTML !== s1) em.innerHTML = s1;
    c.info = { width, deep: best ? best.deep : 0, water: wet, stretch: (h / (c.z1 - c.z0)) / (w / (2 * c.half)) }; const nt = 'Dashed: the ground at the start. Drawn ' + fmt(c.info.stretch) + ' times taller than it is.'; if (S.el.cutNote.textContent !== nt) S.el.cutNote.textContent = nt;
  }
  function setCutY(y, jump) { S.cut.y = clamp(y, 6, S.run.mapH - 6); if (jump) S.cut.jump = true; S.el.cutY.value = S.cut.y; S.touched = performance.now(); drawCut(); }
  function toggleCut(on) { S.cut.on = on == null ? !S.cut.on : on; S.el.cut.classList.toggle('hidden', !S.cut.on); S.el.root.classList.toggle('cutopen', S.cut.on); S.el.btnCut.classList.toggle('on', S.cut.on); S.cut.jump = true; S.el.cutY.value = S.cut.y; layout(); if (S.cut.on) { drawCut(); showLine(); } }
  /** The player had moved the view, and now the strip or the edge of the screen hides the line: show the whole table again. */
  function showLine() {
    if (!S.moved) return; const a = S.view.project(S.cut.x, S.cut.y), r = S.el.cut.getBoundingClientRect(), o = S.el.root.getBoundingClientRect();
    if (!a.visible || a.y < 60 || a.y > S.el.tray.getBoundingClientRect().top - o.top || (a.x < r.right - o.left && a.y > r.top - o.top)) fit();
  }

  function drawFlow() {
    const cv = S.el.flowCv, w = cv.clientWidth, h = cv.clientHeight; if (!w) return; const g = canvas2d(cv, w, h), f = S.run.setup.flow, top = f.flood * 1.15, at = (S.run.year % 1) * 119, Y = (q) => h - 1 - q / top * (h - 4), X = (i) => i / 119 * w;
    g.clearRect(0, 0, w, h);
    const area = (a, b, style) => { if (b <= a) return; g.beginPath(); g.moveTo(X(a), h); let last = 0; for (let i = a; i <= b; i++) { const q = S.year[i] || last; last = q; g.lineTo(X(i), Y(q)); } g.lineTo(X(b), h); g.closePath(); g.fillStyle = style; g.fill(); };
    const k = Math.floor(at); area(k + 1, 119, 'rgba(60,132,164,.22)'); area(0, k, '#3c84a4');
    g.setLineDash([3, 3]); g.strokeStyle = 'rgba(51,38,26,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, Y(f.bank)); g.lineTo(w, Y(f.bank)); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#33261a'; g.beginPath(); g.arc(clamp(X(at), 3, w - 3), Y(S.run.flow), 3, 0, 6.3); g.fill();
  }

  // ------------------------------------------------------------------------------------------------ building the screen
  const HIDE = '.bench-on > :not(#bn):not(#modal):not(#creekNotice):not(#splash)';
  const CSS = `
${HIDE}, ${HIDE} * { visibility: hidden !important; }
#bn { position: absolute; inset: 0; z-index: 9; overflow: hidden; touch-action: none; color: var(--ink); background: linear-gradient(#dccdaa, #b69f78); font-size: 14px; line-height: 1.35; }
#bnStage, #bnStage canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
#bnStage { cursor: grab; } #bnStage.work { cursor: crosshair; }
#bn .bi { width: 24px; height: 24px; display: block; flex: 0 0 auto; }
#bn button, #bn .bnbox { background: rgba(250,245,233,.93); color: var(--ink); }
#bn .bnbox, #bn .bnround { box-shadow: 0 1px 2px rgba(40,28,16,.18), 0 3px 12px rgba(40,28,16,.22); }
#bn .bnbox { border-radius: 16px; }
#bn button { transition: background .12s; } #bn button:hover { background: #fffaee; } #bn button:active { transform: translateY(1px); }
#bn button.on { background: var(--sel); box-shadow: inset 0 0 0 2px var(--gold); }
#bn button:disabled { opacity: .45; }
#bn .bnround { width: 44px; height: 44px; border-radius: 22px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 0; position: relative; flex: 0 0 auto; }
#bn .bnround span { display: none; font-size: 14px; white-space: nowrap; }
#bn .bnround.on { box-shadow: inset 0 0 0 2px var(--gold), 0 3px 12px rgba(40,28,16,.22); }
#bn .bndot { position: absolute; right: 1px; top: 1px; min-width: 17px; height: 17px; border-radius: 9px; background: var(--clay); color: #fff; font: 600 11px/17px var(--ui); text-align: center; padding: 0 4px; }
#bnTop { position: absolute; left: 10px; right: 10px; top: calc(8px + var(--safe-t)); display: flex; gap: 8px; align-items: flex-start; pointer-events: none; z-index: 2; }
#bnTop > * { pointer-events: auto; }
#bnReach { min-width: 0; height: 44px; border-radius: 22px; padding: 0 8px 0 16px; display: flex; align-items: center; gap: 6px; text-align: left; box-shadow: 0 1px 2px rgba(40,28,16,.18), 0 3px 12px rgba(40,28,16,.22); }
#bnReach b { display: block; font: 600 15px/1.15 var(--serif); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#bnReach small { display: block; font-size: 12px; line-height: 1.2; color: var(--ink2); font-variant-numeric: tabular-nums; }
#bnReach > span { min-width: 0; }
#bnSide { margin-left: auto; display: flex; gap: 8px; }
#bnLeft { position: absolute; left: 10px; top: calc(60px + var(--safe-t)); width: min(310px, calc(100% - 74px)); display: flex; flex-direction: column; align-items: flex-start; gap: 8px; pointer-events: none; z-index: 1; }
#bnLeft > * { pointer-events: auto; max-width: 100%; }
#bnTask { padding: 0; overflow: hidden; }
#bnTask .bnline { display: flex; align-items: center; gap: 6px; width: 100%; min-height: 44px; padding: 5px 8px 8px 14px; background: transparent !important; text-align: left; font-size: 13.5px; font-variant-numeric: tabular-nums; position: relative; }
#bnTask .bnline .bi { width: 20px; height: 20px; color: var(--ink2); margin-left: auto; } #bnTask.open .bnline .bi { transform: rotate(180deg); }
#bn .bnbar { height: 4px; background: rgba(59,42,26,.14); overflow: hidden; } #bn .bnbar i { display: block; height: 100%; background: var(--moss); transition: width .5s; border-radius: 0 2px 2px 0; }
#bnTask .bnbar { position: absolute; left: 0; right: 0; bottom: 0; } #bnTask.lost .bnbar i { background: var(--clay); }
#bnTask .bnmore { padding: 8px 14px 12px; } #bnTask:not(.open) .bnmore { display: none; }
#bn .bnmore p { margin: 0 0 7px; font: 15px/1.42 var(--serif); } #bn .bnmore p.tip { font: 13px/1.4 var(--ui); color: var(--ink2); }
#bn .bnbtns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
#bn .go { background: var(--moss); color: #fff; min-height: 44px; padding: 8px 16px; border-radius: 22px; font-weight: 600; } #bn .go:hover { background: var(--moss2); }
#bn .bnsoft { min-height: 44px; padding: 8px 14px; border-radius: 22px; background: var(--paper2); }
#bn #bnToast { background: rgba(43,31,20,.9); color: #fff6e6; border-radius: 14px; padding: 10px 14px 10px 12px; font-size: 13.5px; line-height: 1.42; display: flex; gap: 10px; text-align: left; box-shadow: 0 4px 14px rgba(0,0,0,.25); }
#bn #bnToast:hover { background: rgba(43,31,20,.96); } #bnToast .bi { color: #f0dcae; margin-top: 1px; } #bnToast.plain { pointer-events: none; padding-left: 14px; }
#bnKey { padding: 8px 12px 7px; font-size: 12.5px; width: 210px; } #bnKey b { display: block; margin-bottom: 5px; font-size: 13px; }
#bn .bnramp { height: 9px; border-radius: 5px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); } #bn .bnends { display: flex; justify-content: space-between; color: var(--ink2); font-size: 12px; margin-top: 2px; }
.bnmoved { margin-top: 8px; } .bnmoved div { display: grid; grid-template-columns: 84px 1fr; align-items: center; gap: 2px 8px; margin: 3px 0; } .bnmoved i { display: block; height: 8px; border-radius: 0 4px 4px 0; min-width: 2px; }
.bnmoved span { white-space: nowrap; } .bnmoved em { grid-column: 1 / -1; font-style: normal; color: var(--ink2); font-size: 11.5px; }
#bnBottom { position: absolute; left: 0; right: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; pointer-events: none; z-index: 1; }
#bnBottom > * { pointer-events: auto; }
#bnWork { display: flex; gap: 6px; } #bnWork button { min-width: 52px; height: 44px; border-radius: 22px; padding: 0 12px; font-size: 13px; box-shadow: 0 1px 2px rgba(40,28,16,.18), 0 3px 12px rgba(40,28,16,.22); display: inline-flex; align-items: center; gap: 5px; justify-content: center; }
#bnWork button.on { box-shadow: inset 0 0 0 2px var(--gold), 0 3px 12px rgba(40,28,16,.22); font-weight: 600; } #bnWork .bi { width: 20px; height: 20px; }
#bnTray { width: 100%; padding: 8px 8px calc(8px + var(--safe-b)); background: rgba(250,245,233,.95); border-radius: 18px 18px 0 0; box-shadow: 0 -2px 14px rgba(59,42,26,.2); display: flex; flex-direction: column; gap: 8px; }
#bnTime, #bnTools { display: flex; gap: 6px; align-items: center; justify-content: center; }
#bn #bnPlay { width: 48px; height: 44px; border-radius: 22px; background: var(--moss); color: #fff; padding: 0; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; }
#bnSpeed { display: flex; background: var(--paper2); border-radius: 22px; flex: 0 0 auto; } #bnSpeed button { background: transparent; min-width: 48px; height: 44px; padding: 0 7px; font-size: 13px; border-radius: 22px; } #bnSpeed button.on { background: var(--sel); font-weight: 600; }
#bn #bnFlood { height: 44px; border-radius: 22px; background: var(--paper2); padding: 0 12px 0 9px; display: inline-flex; align-items: center; gap: 6px; font-weight: 600; font-size: 13px; white-space: nowrap; flex: 0 0 auto; } #bn #bnFlood.on { background: var(--sel); }
#bnFlow { flex: 1 1 60px; min-width: 56px; max-width: 150px; height: 44px; display: flex; flex-direction: column; } #bnFlow canvas { flex: 1; min-height: 0; width: 100%; display: block; } #bnFlow small { font-size: 11px; line-height: 14px; color: var(--ink2); text-align: center; white-space: nowrap; } #bnFlow.big small { color: #9c3d1f; font-weight: 700; }
#bn #bnTools button { flex: 1 1 0; min-width: 44px; max-width: 76px; height: 52px; padding: 4px 0 3px; border-radius: 13px; background: var(--paper2); font-size: 11.5px; line-height: 1.1; display: flex; flex-direction: column; align-items: center; justify-content: space-between; white-space: nowrap; }
#bn #bnTools button.on { background: var(--sel); font-weight: 600; } #bn #bnTools .bi { width: 27px; height: 27px; }
#bnCut { width: calc(100% - 16px); overflow: hidden; } #bnCut .bnhead, #bnPanel .bnhead { display: flex; align-items: center; gap: 8px; padding: 0 0 0 14px; min-height: 44px; }
#bnCut .bnhead > div { flex: 1; min-width: 0; font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
#bnCutCv { display: block; width: 100%; height: 118px; } #bnCut .bnfoot { display: flex; align-items: center; gap: 8px; padding: 0 12px; font-size: 12px; color: var(--ink2); height: 44px; }
#bnCutY { flex: 1; min-width: 0; height: 44px; accent-color: var(--moss); touch-action: none; } #bnCutNote { padding: 0 14px 9px; font-size: 11.5px; color: var(--ink2); margin-top: -7px; }
#bn .bnx { width: 44px; height: 44px; border-radius: 22px; background: transparent !important; padding: 0; display: inline-flex; align-items: center; justify-content: center; color: var(--ink2); flex: 0 0 auto; }
#bnPanel { position: absolute; left: 8px; right: 8px; bottom: calc(var(--bntray, 130px) + 8px); max-height: calc(100% - var(--bntray, 130px) - 68px - var(--safe-t)); overflow: auto; z-index: 3; background: rgba(250,245,233,.97) !important; overscroll-behavior: contain; touch-action: pan-y; }
#bnPanel .bnhead { position: sticky; top: 0; background: #faf5e9; z-index: 1; border-radius: 16px 16px 0 0; } #bnPanel h3 { flex: 1; margin: 0; font: 600 18px/1.2 var(--serif); } #bnPanel .bnin { padding: 0 14px 14px; }
#bn .bncard { display: flex; gap: 12px; width: 100%; text-align: left; padding: 9px 12px 9px 9px; border-radius: 14px; background: var(--paper2); margin: 0 0 8px; align-items: center; } #bn .bncard.on { background: var(--sel); }
.bncard canvas { width: 52px; height: 78px; border-radius: 8px; flex: 0 0 auto; box-shadow: 0 1px 3px rgba(40,28,16,.35); } .bncard b { font: 600 16px/1.2 var(--serif); display: block; margin-bottom: 2px; } .bncard span { font-size: 13px; line-height: 1.36; display: block; } .bncard em { font-style: normal; color: var(--ink2); }
.bnrow { display: flex; gap: 12px; align-items: center; justify-content: space-between; padding: 10px 0; border-top: 1px solid var(--line); } .bnrow:first-child { border-top: 0; } .bnrow > div:first-child { min-width: 0; } .bnrow b { font-size: 15px; } .bnrow small { display: block; font-size: 13px; line-height: 1.38; color: var(--ink2); margin-top: 1px; }
#bn .sw { background: #cdbf9f; } #bn .sw.on { background: var(--moss); box-shadow: none; }
.bnpick { display: flex; gap: 6px; margin-top: 8px; } #bn .bnpick button { flex: 1; min-height: 44px; border-radius: 22px; background: var(--paper2); font-size: 14px; } #bn .bnpick button.on { background: var(--sel); font-weight: 600; }
#bn .bnview { display: block; width: 100%; text-align: left; min-height: 52px; padding: 8px 12px; border-radius: 13px; background: transparent; margin-bottom: 4px; } #bn .bnview.on { background: var(--sel); } .bnview b { display: block; font-size: 14.5px; } .bnview small { font-size: 12.5px; color: var(--ink2); line-height: 1.35; display: block; }
.bnnote { display: flex; gap: 10px; padding: 10px 0; border-top: 1px solid var(--line); font: 14.5px/1.42 var(--serif); } .bnnote small { font: 600 12px/1.3 var(--ui); color: var(--ink2); display: block; margin-bottom: 1px; } .bnnote .bi { margin-top: 2px; }
#bnMsg { position: absolute; left: 50%; top: 44%; transform: translate(-50%,-50%); width: min(340px, calc(100% - 40px)); padding: 18px 20px; z-index: 4; text-align: center; } #bnMsg h3 { margin: 0; font: 600 19px/1.25 var(--serif); } #bnMsg p { margin: 8px 0 4px; font: 15px/1.45 var(--serif); } #bnMsg .det { font: 11.5px/1.35 ui-monospace, Menlo, monospace; color: var(--ink2); word-break: break-word; } #bnMsg .bnbtns { justify-content: center; margin-top: 12px; }
#bn.empty #bnTray, #bn.empty #bnSide, #bn.empty #bnLeft, #bn.empty #bnWork, #bn.empty #bnCut { visibility: hidden; }
/* an upright phone: the four round buttons stand in a column, over the sky */
@media (max-width: 599px) and (orientation: portrait) { #bnSide { position: absolute; right: 0; top: 0; flex-direction: column; } #bnReach { max-width: calc(100% - 104px); } #bn.paneled #bnLeft, #bn.paneled #bnSide, #bn.paneled #bnWork, #bn.paneled #bnCut { visibility: hidden; } }
/* a phone on its side, a tablet, a laptop: one row of tools, panels at the sides */
@media (min-width: 600px), (orientation: landscape) {
  #bnTray { flex-direction: row; width: auto; max-width: calc(100% - 16px); border-radius: 20px; margin-bottom: calc(8px + var(--safe-b)); padding: 7px 9px; gap: 14px; box-shadow: 0 3px 16px rgba(40,28,16,.28); }
  #bnFlow { width: 92px; flex: 0 1 92px; } #bn #bnTools button { width: 60px; flex: 0 1 60px; }
  #bnCut { position: absolute; left: 10px; bottom: calc(var(--bntray, 80px) + 8px); width: min(430px, 46%); }
  #bnKey { position: fixed; right: 10px; top: calc(60px + var(--safe-t)); }
  #bn.cutopen #bnWork { align-self: flex-end; margin-right: 10px; }
  #bnPanel { left: auto; right: 10px; width: min(360px, 60%); top: calc(60px + var(--safe-t)); bottom: auto; max-height: calc(100% - 76px - var(--bntray, 80px)); }
}
@media (min-width: 1000px) { #bn .bnround { width: auto; padding: 0 15px 0 11px; } #bn .bnround span { display: inline; } #bn #bnTools button { height: 56px; width: 66px; flex-basis: 66px; font-size: 12px; } #bnTime button, #bnTime > * { flex-shrink: 0; } #bnCutCv { height: 170px; } #bnFlow { width: 120px; flex-basis: 120px; } }
/* phones on their side and small tablets: narrower buttons, so that everything still fits */
@media (max-width: 999px) and (orientation: landscape), (min-width: 600px) and (max-width: 999px) {
  #bnTray { gap: 9px; padding: 6px 7px; } #bnTime, #bnTools { gap: 5px; } #bnFlow { width: 60px; min-width: 44px; flex-basis: 60px; } #bn #bnTools button { width: 49px; flex-basis: 49px; font-size: 11px; }
  #bnSpeed button { min-width: 44px; padding: 0 5px; } #bn #bnFlood { padding: 0 10px 0 7px; }
}
/* a low screen with the cross-section open: messages go to the right, or the strip would cover them */
@media (max-width: 999px) and (orientation: landscape), (min-width: 1000px) and (max-height: 780px) { #bn.cutopen #bnToast { position: fixed; right: 10px; bottom: calc(var(--bntray, 80px) + 60px); width: min(310px, 46%); } }
@media (max-width: 819px) and (orientation: landscape) { #bnFlow, #bnFlood span { display: none !important; } #bn #bnFlood { padding: 0 10px; } #bn #bnTools button { width: 44px; flex-basis: 44px; font-size: 10.5px; } #bn #bnTools { gap: 3px; } }
@media (min-width: 600px) and (max-width: 819px) and (orientation: portrait) { #bnTray { flex-direction: column; } #bn #bnTools button { width: 66px; flex-basis: 66px; font-size: 12px; } #bnFlow { width: 150px; flex-basis: 150px; } }
@media (max-width: 380px) { #bnTime { gap: 5px; } #bnSpeed button { min-width: 44px; padding: 0 3px; font-size: 12.5px; } #bn #bnFlood { padding: 0 9px 0 7px; gap: 4px; font-size: 12.5px; } #bn #bnFlood .bi { width: 20px; } #bn #bnPlay { width: 44px; } #bn #bnTools { gap: 4px; } #bn #bnTools button { font-size: 11px; letter-spacing: -.25px; } }
@media (max-height: 460px) { #bn #bnToast { position: fixed; right: 10px; bottom: calc(var(--bntray, 80px) + 60px); width: min(310px, 46%); } #bnLeft { z-index: 2; } #bnCutCv { height: 96px; } #bnCutNote { display: none; } #bn #bnTools button { height: 48px; } #bnLeft { top: calc(58px + var(--safe-t)); } #bnTask.open .bnmore { max-height: 200px; overflow: auto; } }
`;
  const round = (id, icon, label, title) => '<button class="bnround" id="' + id + '" title="' + title + '" aria-label="' + label + '">' + ico(icon) + '<span>' + label + '</span></button>';
  function build() {
    if (S.built) return; S.built = true; ui.styles(CSS);
    const root = document.createElement('div'); root.id = 'bn'; root.className = 'hidden empty';
    root.innerHTML = '<div id="bnStage"></div>' +
      '<div id="bnTop">' + round('bnHome', 'home', 'Ranch', 'Back to the ranch map (Esc)') + '<button id="bnReach" title="Choose another creek" aria-haspopup="true"><span><b id="bnName"></b><small id="bnYear">Year 0</small></span>' + ico('down') + '</button>' +
      '<div id="bnSide">' + round('bnViews', 'view', 'View', 'What the colours show (V)') + round('bnCutBtn', 'cut', 'Cross-section', 'Look at the creek from the side, cut open (X)') + round('bnWhat', 'whatif', 'What if', 'Try a dam upstream, no seeds, or wilder weather') + round('bnNotes', 'notes', 'Notes', 'What the creek has done so far (N)') + '</div></div>' +
      '<div id="bnLeft"><div id="bnTask" class="bnbox"></div><button id="bnToast" class="hidden"></button><div id="bnKey" class="bnbox hidden"></div></div>' +
      '<div id="bnBottom"><div id="bnWork"></div><div id="bnCut" class="bnbox hidden"><div class="bnhead"><div id="bnCutSay"></div><button class="bnx" id="bnCutX" aria-label="Close the cross-section">' + ico('close') + '</button></div><canvas id="bnCutCv"></canvas><div class="bnfoot"><span>Upstream</span><input id="bnCutY" type="range" min="6" max="354" step="1" aria-label="Where the creek is cut"><span>Downstream</span></div><div id="bnCutNote"></div></div>' +
      '<div id="bnTray"><div id="bnTime"><button id="bnPlay"></button><div id="bnSpeed">' + SPEEDS.map((s) => '<button data-id="' + s.id + '" title="' + s.say + '">' + s.label + '</button>').join('') + '</div><button id="bnFlood" title="Bring the biggest flood this creek gets (F)" aria-label="Big flood">' + ico('flood') + '<span>Big flood</span></button><div id="bnFlow"><canvas></canvas><small>Low water</small></div></div>' +
      '<div id="bnTools">' + TOOLS.map((t, i) => '<button data-id="' + t.id + '" title="' + t.help + ' (' + (i + 1) + ')">' + ico(t.id) + t.label + '</button>').join('') + '</div></div></div>' +
      '<div id="bnPanel" class="bnbox hidden"></div><div id="bnMsg" class="bnbox hidden"></div>';
    $('app').appendChild(root);
    const e = S.el = { root, stage: $('bnStage'), name: $('bnName'), year: $('bnYear'), task: $('bnTask'), toast: $('bnToast'), key: $('bnKey'), work: $('bnWork'), cut: $('bnCut'), cutCv: $('bnCutCv'), cutSay: $('bnCutSay'), cutNote: $('bnCutNote'), cutY: $('bnCutY'), btnCut: $('bnCutBtn'), tray: $('bnTray'), left: $('bnLeft'),
      play: $('bnPlay'), flow: $('bnFlow'), flowCv: root.querySelector('#bnFlow canvas'), phase: root.querySelector('#bnFlow small'), panel: $('bnPanel'), msg: $('bnMsg'), undo: { disabled: true } };
    $('bnHome').onclick = () => close(); $('bnReach').onclick = () => panel('reach'); $('bnViews').onclick = () => panel('views'); $('bnWhat').onclick = () => panel('whatif'); $('bnNotes').onclick = () => panel('notes');
    e.btnCut.onclick = () => toggleCut(); $('bnCutX').onclick = () => toggleCut(false); e.cutY.oninput = () => { setCutY(+e.cutY.value, false); showLine(); };
    e.play.onclick = () => setPlay(!S.play); $('bnFlood').onclick = bigFlood;
    root.querySelectorAll('#bnSpeed button').forEach((b) => { b.onclick = () => setSpeed(b.dataset.id); }); root.querySelectorAll('#bnTools button').forEach((b) => { b.onclick = () => setTool(b.dataset.id); });
    e.toast.onclick = () => { hideToast(); if (e.toast.dataset.note) panel('notes'); };
    wireInput(e.stage);
    window.addEventListener('resize', () => { if (S.open) resize(); }); new ResizeObserver(() => { if (S.open) resize(); }).observe(root);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { stopLoop(); if (S.stroke) endStroke(); S.pointers.clear(); } else if (S.open && !S.busy) startLoop(); });
  }

  // ------------------------------------------------------------------------------------------------ putting numbers and states on the screen
  function renderAll() { if (!S.built || !S.run) return; S.el.root.classList.remove('empty'); S.el.name.textContent = reach(S.id).name; renderTask(); renderKey(); renderWork(); renderTime(); renderSide(); if (S.panel === 'notes') panel('notes', true); S.ticked = 0; tick(performance.now()); }
  function renderTime() {
    const e = S.el; e.play.innerHTML = ico(S.play ? 'pause' : 'play'); e.play.title = (S.play ? 'Pause' : 'Play') + ' (Space)'; e.play.setAttribute('aria-label', S.play ? 'Pause' : 'Play');
    e.root.querySelectorAll('#bnSpeed button').forEach((b) => b.classList.toggle('on', b.dataset.id === S.speed)); e.root.querySelectorAll('#bnTools button').forEach((b) => b.classList.toggle('on', b.dataset.id === S.tool));
    $('bnFlood').classList.toggle('on', !!S.run.big);
  }
  function renderSide() {
    const odd = !S.set.stones || !S.set.seeds || S.set.weather !== 'normal', dot = (id, n) => { const b = $(id); let d = b.querySelector('.bndot'); if (!n) { if (d) d.remove(); return; } if (!d) { d = document.createElement('i'); d.className = 'bndot'; d.style.fontStyle = 'normal'; b.appendChild(d); } d.textContent = n; };
    $('bnViews').classList.toggle('on', S.lens !== 'land' || S.panel === 'views'); $('bnWhat').classList.toggle('on', odd || S.panel === 'whatif'); $('bnNotes').classList.toggle('on', S.panel === 'notes'); dot('bnNotes', S.news);
  }
  function renderTask() {
    if (!S.run) return; const t = task(), e = S.el.task, r = reach(S.id), next = REACHES[(REACHES.indexOf(r) + 1) % REACHES.length], open = S.card || S.taskOpen;
    const key = [S.id, t.line, Math.round(t.share * 200), open, S.told.won, S.told.lost].join('|'); if (key === S.taskKey) return; S.taskKey = key;
    e.className = 'bnbox' + (open ? ' open' : '') + (t.lost ? ' lost' : '');
    const m = S.run.last || S.m; let more = '', btns = [];
    if (S.card === 'won') { more = '<p><b>You did it.</b> ' + WON[S.id](m) + '</p>'; btns = [['Next: ' + next.name.toLowerCase(), () => load(next.id), 'go'], ['Keep playing', () => { S.card = null; S.taskOpen = false; renderTask(); }]]; }
    else if (t.lost) { more = '<p>' + lostWords()[0] + '</p><p class="tip">' + lostWords()[1] + '</p>'; btns = [['Start over', startOver, 'go'], ['Keep watching', () => { S.card = null; S.taskOpen = false; renderTask(); }]]; }
    else { more = '<p>' + r.task(t.g) + '</p><p class="tip">' + r.tip + '</p>'; if (S.told.won) btns = [['Next: ' + next.name.toLowerCase(), () => load(next.id), 'go']]; }
    e.innerHTML = '<button class="bnline" aria-expanded="' + !!open + '" title="The task for this creek"><span>' + t.line + '</span>' + ico(S.told.won && !open ? 'check' : 'down') + '<div class="bnbar"><i style="width:' + (t.share * 100).toFixed(1) + '%"></i></div></button><div class="bnmore">' + more + '<div class="bnbtns"></div></div>';
    e.querySelector('.bnline').onclick = () => { const was = !!(S.card || S.taskOpen); S.card = null; S.taskOpen = !was; renderTask(); };
    const bx = e.querySelector('.bnbtns'); btns.forEach(([l, fn, cls]) => { const b = document.createElement('button'); b.className = cls || 'bnsoft'; b.textContent = l; b.onclick = fn; bx.appendChild(b); }); if (!btns.length) bx.remove();
  }
  /** Three thin bars on one scale: dug out, laid down, carried away. What was dug or laid by hand never counts as carried away by the creek. */
  function movedBars() {
    const m = S.m; if (!m) return ''; const gone = m.left - S.hand, top = Math.max(m.cut, m.built, Math.abs(gone), 1), row = (l, v, c) => '<div><span>' + l + '</span><i style="width:' + (100 * v / top).toFixed(1) + '%;background:' + c + '"></i><em>' + loads(v) + '</em></div>';
    return '<div class="bnmoved">' + row('Cut away', m.cut, '#b8402e') + row('Built up', m.built, '#2f66ae') + (gone >= 0 ? row('Washed out', gone, '#8a7a5c') : row('Came in', -gone, '#8a7a5c')) + '</div>';
  }
  function renderKey() {
    const L = LENSES.find((l) => l.id === S.lens), e = S.el.key; e.classList.toggle('hidden', !L.key); if (!L.key) return;
    const h = '<b>' + L.label + '</b><div class="bnramp" style="background:linear-gradient(90deg,' + L.key.ramp.join(',') + ')"></div><div class="bnends"><span>' + L.key.left + '</span><span>' + L.key.right + '</span></div>' + (S.lens === 'moved' && S.w >= 1000 ? movedBars() : ''); if (e.innerHTML !== h) e.innerHTML = h;
  }
  function renderWork() {
    const e = S.el.work, t = TOOLS.find((q) => q.id === S.tool), can = !!(S.run && S.run.sim.undoDepth()); S.el.undo.disabled = !can;
    e.innerHTML = (t.size ? SIZES.map((s, i) => '<button data-k="' + i + '" class="' + (i === S.size ? 'on' : '') + '" title="' + s.name + ' brush" aria-label="' + s.name + ' brush, ' + s.ft + ' feet">' + s.ft + ' ft</button>').join('') : '') + (can || t.id !== 'look' ? '<button id="bnUndo" title="Undo (Z)"' + (S.sure ? ' class="on"' : '') + (can ? '' : ' disabled') + '>' + ico('undo') + (S.sure ? 'Tap again' : 'Undo') + '</button>' : '');
    e.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { S.size = +b.dataset.k; save('size', S.size); renderWork(); }; }); const u = $('bnUndo'); if (u) u.onclick = undo;
  }
  function setPlay(on) { S.play = on; S.debt = 0; S.last = 0; S.ema = Math.min(S.ema, 25); S.touched = performance.now(); if (S.run) renderTime(); }
  function setSpeed(id) { S.speed = id; save('speed', id); if (!S.play) setPlay(true); renderTime(); }
  function setTool(id) {
    if (S.stroke) endStroke(); S.tool = id; S.el.stage.classList.toggle('work', id !== 'look'); renderTime(); renderWork(); const t = TOOLS.find((q) => q.id === id); S.helped = S.helped || {}; if (!S.helped[id]) { S.helped[id] = 1; say(t.help + (t.move ? (matchMedia('(pointer: coarse)').matches ? ' Two fingers move the view.' : ' A right drag moves the view, the wheel zooms.') : ''), 4200); }
  }
  function setLens(id) { S.lens = id; S.touched = performance.now(); if (id === 'moved') measure(); renderKey(); renderSide(); }
  function setSwitch(k, v) {
    S.set[k] = v; save('set', Object.assign({}, S.set)); if (!S.run) return; S.run.settings[k] = v;
    if (k === 'stones') { S.dry = v ? null : noStones(); if (v) delete S.told.hungry; }
    renderSide();
  }
  function bigFlood() { const now = S.run.callFlood(); if (!S.play) setPlay(true); say(now ? 'Here it comes: the biggest flood this creek gets.' : 'A flood is already on its way through. The big one comes next.', 3600); renderTime(); }

  // ---- messages: a small note under the task, one at a time
  function say(text, ms, o) {
    o = o || {}; const t = { text, ms: ms || 3200, icon: o.icon, note: o.note, year: o.year, hold: o.hold };
    if (o.note) { if (S.toastOn && (S.toastOn.note || S.toastOn.hold)) { S.toasts.push(t); return; } } else if (S.toastOn && S.toastOn.note) S.toasts.unshift(S.toastOn);       // a note that was interrupted comes back
    showToast(t);
  }
  function showToast(t) { const e = S.el.toast; if (!e) return; S.toastOn = t; e.className = t.note ? '' : 'plain'; e.dataset.note = t.note ? '1' : ''; e.innerHTML = (t.icon ? ico(t.icon) : '') + '<span>' + ui.esc(t.text) + '</span>'; clearTimeout(S.toastT); S.toastT = setTimeout(hideToast, t.ms); }
  function hideToast() { clearTimeout(S.toastT); S.toastOn = null; S.el.toast.className = 'hidden'; const n = S.open && S.toasts.shift(); if (n) showToast(n); }
  function message(o) {
    const e = S.el.msg; if (!o) { e.classList.add('hidden'); return; }
    e.innerHTML = '<h3>' + ui.esc(o.title) + '</h3>' + (o.text ? '<p>' + ui.esc(o.text) + '</p>' : '') + (o.detail ? '<div class="det">' + ui.esc(o.detail) + '</div>' : '') + (o.buttons ? '<div class="bnbtns"></div>' : ''); e.classList.remove('hidden');
    (o.buttons || []).forEach(([l, fn], i) => { const b = document.createElement('button'); b.className = i ? 'bnsoft' : 'go'; b.textContent = l; b.onclick = () => { message(null); fn(); }; e.querySelector('.bnbtns').appendChild(b); });
  }

  // ---- the fold-out panel: choose a creek, the views, what if, the notes. One at a time.
  function closePanel() { S.panel = null; if (S.built) { S.el.panel.classList.add('hidden'); S.el.root.classList.remove('paneled'); if (S.run) renderSide(); } }
  function panel(kind, refresh) {
    if (S.panel === kind && !refresh) { closePanel(); return; } if (!S.run) return; S.panel = kind; const e = S.el.panel, keep = refresh ? e.scrollTop : 0;
    const head = (t) => '<div class="bnhead"><h3>' + t + '</h3><button class="bnx" aria-label="Close">' + ico('close') + '</button></div><div class="bnin">';
    if (kind === 'reach') {
      e.innerHTML = head('Choose a creek') + REACHES.map((r) => '<button class="bncard' + (r.id === S.id ? ' on' : '') + '" data-id="' + r.id + '"><canvas data-map="' + r.id + '"></canvas><span><b>' + r.name + '</b><span>' + r.shows + '</span><em>Task: ' + r.task(r.id === S.id ? S.run.goal() : null) + '</em></span></button>').join('') + '<button class="bnsoft" id="bnOver">Start this creek over</button></div>';
      e.querySelectorAll('.bncard').forEach((b) => { b.onclick = () => { if (b.dataset.id === S.id) closePanel(); else load(b.dataset.id); }; }); $('bnOver').onclick = startOver; setTimeout(() => e.querySelectorAll('canvas[data-map]').forEach(littleMap), 30);
    } else if (kind === 'views') {
      e.innerHTML = head('View') + LENSES.map((l) => '<button class="bnview' + (l.id === S.lens ? ' on' : '') + '" data-id="' + l.id + '"><b>' + l.label + '</b><small>' + l.say + '</small></button>').join('') + '<button class="bnsoft" id="bnFit" style="margin-top:6px">Show the whole table</button></div>';
      e.querySelectorAll('.bnview').forEach((b) => { b.onclick = () => { setLens(b.dataset.id); closePanel(); }; }); $('bnFit').onclick = () => { closePanel(); fit(); };
    } else if (kind === 'whatif') {
      const sw = (k, t, on, off) => '<div class="bnrow"><div><b>' + t + '</b><small>' + (S.set[k] ? on : off) + '</small></div><button class="sw' + (S.set[k] ? ' on' : '') + '" role="switch" aria-checked="' + S.set[k] + '" aria-label="' + t + '" data-k="' + k + '"></button></div>';
      e.innerHTML = head('What if…') + sw('stones', 'Stones from upstream', 'Gravel rolls in with every flood. Switch it off to see what a dam upstream does to the creek below it.', 'Off, as if a dam upstream caught them all. Expect the bed to drop: the water picks up the gravel it is missing from here.') +
        sw('seeds', 'Seeds', 'Willow and grass sprout on bare, damp ground. Switch it off and new ground stays bare.', 'Off. Nothing new sprouts, so expect loose bars and banks that wash away easily.') +
        '<div class="bnrow" style="display:block"><b>Weather</b><small>' + { gentle: 'Small floods. Expect slow, quiet years.', normal: 'Most floods just about fill the creek. Now and then a big one comes.', wild: 'Bigger floods, more often over the banks. Expect everything to happen faster.' }[S.set.weather] + ' It counts from the next flood on.</small><div class="bnpick">' + WEATHER.map((w) => '<button data-w="' + w.id + '" class="' + (w.id === S.set.weather ? 'on' : '') + '">' + w.label + '</button>').join('') + '</div></div></div>';
      e.querySelectorAll('.sw').forEach((b) => { b.onclick = () => { setSwitch(b.dataset.k, !S.set[b.dataset.k]); panel('whatif', true); }; }); e.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => { setSwitch('weather', b.dataset.w); panel('whatif', true); }; });
    } else {
      S.news = 0; const n = S.notes.slice().reverse();
      e.innerHTML = head('Creek notes') + (S.run.year > 0.2 ? '<div style="margin-bottom:10px"><b>Ground moved since the start</b>' + movedBars() + '<small style="color:var(--ink2)">A truckload is 10 cubic yards. ' + (S.m.left - S.hand >= 0 ? 'Washed out means it left the bottom of the table.' : 'More came in from upstream than left at the bottom.') + '</small></div>' : '') +
        (n.length ? n.map((q) => '<div class="bnnote">' + ico(q.icon) + '<div><small>Year ' + q.year + '</small>' + ui.esc(q.text) + '</div></div>').join('') : '<div class="bnnote">' + ico('notes') + '<div>Nothing yet. At the end of each year the creek is measured, and anything new is written down here.</div></div>') + '</div>';
    }
    e.querySelector('.bnx').onclick = closePanel; e.classList.remove('hidden'); S.el.root.classList.add('paneled'); e.scrollTop = keep; renderSide();
  }
  /** The little map on each creek's card, drawn from the reach's real starting land (4 m cells). */
  function littleMap(cv) {
    const id = cv.dataset.map; S.maps = S.maps || {}; let im = S.maps[id];
    if (!im) {
      const dx = 3, w = Creek.benchWorld(id, dx), nx = w.nx, ny = w.ny, T = w.T, P = Creek.BENCH.setups[id]; im = S.maps[id] = new ImageData(nx, ny);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const c = j * nx + i, k = c * 4, z = T[k], zx = T[(j * nx + Math.min(nx - 1, i + 1)) * 4] - T[(j * nx + Math.max(0, i - 1)) * 4], zy = T[(Math.min(ny - 1, j + 1) * nx + i) * 4] - T[(Math.max(0, j - 1) * nx + i) * 4];
        const sh = clamp(1.02 - (zx + zy) * 0.35, 0.55, 1.3), d = 10 + P.fall * (360 - (j + 0.5) * dx) - z, cov = T[k + 2]; let col = cov === CV.TREE ? [104, 92, 44] : cov === CV.WILLOW ? [150, 148, 62] : cov === CV.PRAIRIE ? [190, 160, 92] : cov === CV.PASTURE ? [170, 156, 88] : [196, 178, 146];
        if (d > P.deep * 0.72) col = [72, 132, 146]; for (let q = 0; q < 3; q++) im.data[k + q] = col[q] * (d > P.deep * 0.72 ? 1 : sh); im.data[k + 3] = 255;
      }
    }
    cv.width = im.width; cv.height = im.height; cv.getContext('2d').putImageData(im, 0, 0);
  }

  // ------------------------------------------------------------------------------------------------ size and framing
  function resize() {
    if (!S.canvas || !S.view || !S.run) return; const r = S.el.root.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height)), wide = w > h, turned = S.wide != null && wide !== S.wide; S.wide = wide;       // S.w is put to 0 to force a new layout, so it cannot tell whether the screen was turned
    // the 3D view decides by itself how many dots it can afford; the flat map needs to be told
    const d = Math.min(window.devicePixelRatio || 1, 2) * S.sharp, W = Math.round(w * d), H = Math.round(h * d), fits = !S.flat || (S.canvas.width === W && S.canvas.height === H); if (S.w === w && S.h === h && fits) return;
    if (S.flat) { S.canvas.width = W; S.canvas.height = H; } S.w = w; S.h = h; if (turned) S.moved = false; layout(true);
  }
  /** Tell the view what the buttons cover, and frame the whole table unless the player has moved the view. */
  function layout(sized) {
    if (!S.view || !S.run || !S.open) return; if (!sized) { S.w = 0; resize(); if (S.w) return; }
    const e = S.el, a = e.root.getBoundingClientRect(), t = e.tray.getBoundingClientRect(), tall = a.height > a.width && a.width < 600; e.root.style.setProperty('--bntray', Math.round(a.bottom - t.top) + 'px');
    const under = tall && S.cut.on ? e.cut.getBoundingClientRect().top : t.top, side = !tall && S.cut.on && a.width < 1100 ? e.cut.getBoundingClientRect().right - a.left : 0;
    try { S.view.resize(S.w, S.h, S.flat ? S.canvas.width / S.w : Math.min(window.devicePixelRatio || 1, 3)); S.view.setInsets({ top: tall ? 108 : 56, right: tall ? 8 : 10, bottom: Math.round(a.bottom - under) + 6, left: Math.max(side, tall ? 8 : 10) }); if (!S.moved) S.view.fit(); } catch (err) { if (!S.flat) viewTripped(err); }
    S.touched = performance.now(); if (S.cut.on) drawCut();
  }
  function fit() { S.moved = false; layout(true); }

  // ------------------------------------------------------------------------------------------------ fingers, mouse and keys
  function wireInput(el) {
    const P = S.pointers, pos = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    /** Is this finger on the cross-section line? */
    const onLine = (p) => { if (!S.cut.on || !S.run) return false; try { const a = S.view.project(S.cut.x - S.cut.half, S.cut.y), b = S.view.project(S.cut.x + S.cut.half, S.cut.y); if (!a || !b) return false; const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, t = clamp(((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (l * l), 0, 1); return Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y) < 22; } catch (e) { return false; } };
    el.addEventListener('pointerdown', (e) => {
      if (!S.run || S.busy) return; try { el.setPointerCapture(e.pointerId); } catch (err) { /* a pointer that is already gone */ }
      if (S.panel) closePanel(); const p = pos(e); S.touched = performance.now(); P.set(e.pointerId, { x: p.x, y: p.y, x0: p.x, y0: p.y, far: 0, btn: e.button, shift: e.shiftKey }); e.preventDefault();
      if (P.size > 1) { if (S.stroke) { if (S.stroke.armed) endStroke(); else S.stroke = null; } P.forEach((q) => { q.multi = true; }); return; }
      const q = P.get(e.pointerId); if (e.button) return;
      if (S.tool === 'look' || e.shiftKey) { q.line = onLine(p); return; }
      S.stroke = { tool: S.tool, x: p.x, y: p.y, x0: p.x, y0: p.y, far: 0, t0: performance.now(), armed: false, at: null };
    });
    el.addEventListener('pointermove', (e) => {
      const q = P.get(e.pointerId), p = pos(e); S.touched = performance.now(); if (!q) { S.hover = e.pointerType === 'mouse' ? p : null; return; } if (!S.view || !S.run) return;
      const dx = p.x - q.x, dy = p.y - q.y; q.far = Math.max(q.far, Math.hypot(p.x - q.x0, p.y - q.y0));
      if (P.size >= 2) {
        const o = [...P.entries()].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(q.x - o.x, q.y - o.y), d1 = Math.hypot(p.x - o.x, p.y - o.y); S.moved = true;
        S.view.pan(dx / 2, dy / 2); if (d0 > 12 && d1 > 12) S.view.zoom(d1 / d0, (p.x + o.x) / 2, (p.y + o.y) / 2);
      } else if (q.multi) { /* the last finger of a pinch does nothing */ }
      else if (q.btn === 2) { S.moved = true; S.view.pan(dx, dy); }
      else if (q.btn === 1) { S.moved = true; S.view.orbit(dx, dy); }
      else if (S.stroke) { S.stroke.x = p.x; S.stroke.y = p.y; S.stroke.far = q.far; }
      else if (q.line) { const w = pick(p.x, p.y); if (w) setCutY(w.y); }
      else if (q.far > 4) { S.moved = true; S.view.orbit(dx, dy); }
      q.x = p.x; q.y = p.y; if (S.hover) S.hover = p;
    });
    const end = (e) => {
      const q = P.get(e.pointerId); if (!q) return; P.delete(e.pointerId); S.touched = performance.now(); if (e.pointerType !== 'mouse') S.hover = null; if (!S.run) return;
      if (S.stroke) { if (e.type === 'pointercancel' && !S.stroke.armed) S.stroke = null; else endStroke(); return; }
      if (q.multi || q.btn || q.line || q.far > 8 || e.type === 'pointercancel') return;
      const now = performance.now(); if (now - (S.tapT || 0) < 320) { S.tapT = 0; clearTimeout(S.tapW); fit(); return; }       // two quick taps: the whole table
      S.tapT = now; clearTimeout(S.tapW); S.tapW = setTimeout(() => { if (S.open && S.run && S.tool === 'look') readSpot(q.x, q.y); }, 330);
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('pointerleave', () => { S.hover = null; });
    el.addEventListener('wheel', (e) => { e.preventDefault(); if (!S.view || !S.run) return; const p = pos(e), k = e.deltaMode === 1 ? 24 : 1; S.moved = true; S.touched = performance.now(); S.view.zoom(Math.exp(-e.deltaY * k * (e.ctrlKey ? 0.01 : 0.0015)), p.x, p.y); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  const KEYS = { ' ': () => setPlay(!S.play), z: undo, f: bigFlood, x: () => toggleCut(), n: () => panel('notes'), v: () => setLens(LENSES[(LENSES.findIndex((l) => l.id === S.lens) + 1) % LENSES.length].id), 0: fit, w: () => panel('whatif'),
    '[': () => { S.size = Math.max(0, S.size - 1); renderWork(); }, ']': () => { S.size = Math.min(2, S.size + 1); renderWork(); }, ArrowLeft: () => turn(-24, 0), ArrowRight: () => turn(24, 0), ArrowUp: () => turn(0, -18), ArrowDown: () => turn(0, 18), '?': showKeys };
  function turn(x, y) { S.moved = true; S.touched = performance.now(); S.view.orbit(x, y); }
  /** While the table is open the ranch does not hear the keyboard: its keys would work on a map nobody can see. */
  function onKey(e) {
    if (S.open && S.keysCard && e.key === 'Escape') { e.stopPropagation(); ui.closeCard(); if (ui._resolveCard) ui._resolveCard(); return; }
    const ctrlZ = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && /^z$/i.test(e.key);
    if (!S.open || (Creek.shortcuts && Creek.shortcuts.isBlocked()) || ((e.ctrlKey || e.metaKey || e.altKey) && !ctrlZ)) return;
    const typing = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName); e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); if (S.panel) closePanel(); else close(); return; }
    if (!S.run || S.busy || S.lost || (typing && /^Arrow/.test(e.key))) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, t = TOOLS[+k - 1], fn = t ? () => setTool(t.id) : KEYS[k]; if (!fn || (e.repeat && !/^Arrow/.test(k))) return;
    const a = document.activeElement; if (k === ' ' && a && a.blur) a.blur(); e.preventDefault(); fn();
  }
  function showKeys() {
    const rows = [['Space', 'Play or pause'], ['1 to 7', 'Pick a tool'], ['[ and ]', 'Smaller or bigger brush'], ['Z', 'Undo'], ['F', 'Big flood'], ['V', 'Next view'], ['X', 'Cross-section'], ['W', 'What if'], ['N', 'Creek notes'], ['Arrows', 'Turn the view'], ['0', 'Show the whole table'], ['Esc', 'Back to the ranch']];
    S.keysCard = true; ui.card({ title: 'Stream table keys', html: '<table class="res small">' + rows.map((r) => '<tr><td><span class="pill">' + r[0] + '</span></td><td>' + r[1] + '</td></tr>').join('') + '</table>', buttons: [{ label: 'Close' }] }).then(() => { S.keysCard = false; });
  }

  // ------------------------------------------------------------------------------------------------ open and close
  /** The ranch stops drawing while the table is open. If something else took over the gate meanwhile, this one steps aside. */
  const gate = (g, dt) => (S.open ? false : prevGate ? prevGate(g, dt) : undefined);
  async function open(id) {
    if (!game || !game.ready || S.open) return;
    if (Creek.river && Creek.river.isOpen && Creek.river.isOpen()) Creek.river.close();
    build(); S.open = true;
    if (game.stroke && game.cancelStroke) game.cancelStroke(false); game.hover = null;
    S.storm = game.storm ? { storm: game.storm, was: !!game.paused } : null; if (game.storm) game.paused = true;       // a storm on the ranch holds its breath
    if (game.frameGate !== gate) { prevGate = game.frameGate; game.frameGate = gate; } $('app').classList.add('bench-on'); S.el.root.classList.remove('hidden'); window.addEventListener('keydown', onKey, true);
    if (S.taskOpen == null) S.taskOpen = window.innerWidth >= 1000;
    game.emit('bench', true);
    if (S.lost) return;                                             // the "start over" card is still up
    if (!S.run || (id && id !== S.id)) { if (!(await load(id || S.id)) || !S.open) return; } else { S.w = 0; layout(); startLoop(); }
    if (!load_('seen', false)) { save('seen', true); say('This is a slice of creek in a sandbox, and a year goes by in seconds. Watch a flood, then pick a tool and change the land yourself.', 11000); }
  }
  function close() {
    if (!S.open) return;
    if (S.stroke) endStroke(); S.open = false; stopLoop(); S.pointers.clear(); S.hover = null; clearTimeout(S.tapW); clearTimeout(S.toastT); S.toasts = []; S.toastOn = null; S.el.toast.className = 'hidden'; closePanel();
    window.removeEventListener('keydown', onKey, true); S.el.root.classList.add('hidden'); $('app').classList.remove('bench-on');
    if (game.frameGate === gate) { game.frameGate = prevGate; prevGate = null; }      // else the valley view stands on top of it: once closed, this gate just passes the question on
    if (S.storm && game.storm === S.storm.storm) game.paused = S.storm.was; S.storm = null;
    game.emit('bench', false); game.resize && game.resize(); if (Creek.perf && Creek.perf.wake) Creek.perf.wake(1500);
  }

  // ------------------------------------------------------------------------------------------------ the stand-in picture: a flat map, for when the 3D one cannot draw
  function FlatView(gl, run) {
    const B = Creek.CONFIG.bed;
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n' + src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('flat map: ' + gl.getShaderInfoLog(s)); return s; };
    const p = this.p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, 'void main(){ vec2 q = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(q*2.-1.,0.,1.); }'));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, `uniform sampler2D u_T,u_W,u_G,u_H,u_I; uniform ivec2 u_n; uniform vec4 u_cam; uniform vec2 u_px; uniform vec4 u_brush,u_lines; uniform float u_dx,u_time; uniform int u_lens; out vec4 o; const float PUSH = ${(B.nGrain * B.nGrain / (1.65 * B.grain * B.shields)).toFixed(6)};
float H(ivec2 c){ return texelFetch(u_T,clamp(c,ivec2(0),u_n-1),0).r; }
void main(){
  vec2 w = vec2(gl_FragCoord.x, u_px.y-gl_FragCoord.y)/u_cam.z + u_cam.xy, c = w/u_dx; ivec2 p = ivec2(floor(c));
  if (p.x<0||p.y<0||p.x>=u_n.x||p.y>=u_n.y){ o = vec4(mix(vec3(.74,.65,.49), vec3(.86,.80,.66), gl_FragCoord.y/u_px.y),1.); return; }
  vec4 t = texelFetch(u_T,p,0), a = texelFetch(u_W,p,0), g = texelFetch(u_G,p,0), v = texelFetch(u_H,p,0); int k = int(t.b+.5); float f = clamp(t.a*1.4,0.,1.);
  vec3 soil = vec3(.60,.46,.32), col = k==1 ? vec3(.62,.60,.34) : k==2 ? vec3(.74,.62,.34) : k==3 ? vec3(.46,.34,.15) : k==6 ? vec3(.56,.58,.24) : k==8 ? vec3(.36,.25,.16) : soil;
  if (k!=8) col = mix(soil,col,f); if (k==0||k==6){ float r = k==6 ? .6 : 1.; col = mix(col,vec3(.80,.76,.67),r*clamp(g.r/.12,0.,1.)); col = mix(col,vec3(.45,.33,.24),r*.8*clamp(g.g/.05,0.,1.)); }
  vec2 s = vec2(H(p+ivec2(1,0))-H(p-ivec2(1,0)), H(p+ivec2(0,1))-H(p-ivec2(0,1)))/(2.*u_dx); float sun = clamp(1.-(s.x+s.y)*.9,.45,u_lens==0?1.35:1.06);
  if (u_lens==1){ float d = (t.r-texelFetch(u_I,p,0).r)/1.2; col = mix(vec3(.93,.90,.84), d<0. ? vec3(.66,.16,.11) : vec3(.12,.34,.64), pow(clamp(abs(d),0.,1.),.6)); }
  if (u_lens==2){ float q = a.r>.04 ? min(PUSH*dot(v.rg,v.rg)/pow(a.r,.3333),12.) : 0.; col = vec3(.80,.77,.70);          // 1 = just enough to roll the creek's stones
    if (a.r>.04) col = q<1. ? mix(vec3(.30,.39,.47),vec3(.49,.59,.65),q) : q<2.4 ? mix(vec3(.94,.75,.23),vec3(.88,.42,.11),(q-1.)/1.4) : mix(vec3(.88,.42,.11),vec3(.64,.10,.06),clamp((q-2.4)/2.6,0.,1.)); }
  col *= sun; if (u_lens==0 && a.r>.02){ float m = clamp(a.g/max(a.r,.01)*60.,0.,1.); col = mix(col, mix(vec3(.24,.47,.49),vec3(.52,.42,.29),m), clamp(.35+a.r*.55,0.,.9)); col += .05*sin(dot(w,vec2(.8,1.1))-u_time*2.); }
  float px = 1./u_cam.z; if (u_lines.x>=0.) col = mix(vec3(1.,.96,.84),col,smoothstep(1.*px,2.4*px,abs(w.y-u_lines.x))); if (u_lines.y>=0. && fract(w.x/8.)<.6) col = mix(vec3(.72,.25,.14),col,smoothstep(.8*px,2.*px,abs(w.y-u_lines.y)));
  if (u_brush.w>0.) col = mix(vec3(1.,.96,.84),col,smoothstep(1.*px,2.4*px,abs(length(w-u_brush.xy)-u_brush.z))); o = vec4(col,1.);
}`)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('flat map: ' + gl.getProgramInfoLog(p));
    const loc = {}; this.u = (n) => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(p, n))); this.gl = gl; this.run = run; this.x = 0; this.y = 0; this.s = 1; this.w = this.h = 1; this.d = 1; this.ins = { top: 0, right: 0, bottom: 0, left: 0 };
  }
  Object.assign(FlatView.prototype, {
    setRun(r) { this.run = r; }, resize(w, h, d) { this.w = w; this.h = h; this.d = d; }, setInsets(i) { this.ins = i; }, dispose() { this.gl.deleteProgram(this.p); },
    fit() { const i = this.ins, r = this.run, w = this.w - i.left - i.right, h = this.h - i.top - i.bottom; this.s = Math.max(0.2, Math.min(w / r.mapW, h / r.mapH) * 0.98); this.x = r.mapW / 2 - (i.left + w / 2) / this.s; this.y = r.mapH / 2 - (i.top + h / 2) / this.s; },
    pick(px, py) { const x = this.x + px / this.s, y = this.y + py / this.s; return x < 0 || y < 0 || x > this.run.mapW || y > this.run.mapH ? null : { x, y }; }, project(x, y) { return { x: (x - this.x) * this.s, y: (y - this.y) * this.s, visible: true }; },
    pan(dx, dy) { this.x -= dx / this.s; this.y -= dy / this.s; }, orbit(dx, dy) { this.pan(dx, dy); }, zoom(f, px, py) { const x = this.x + px / this.s, y = this.y + py / this.s; this.s = clamp(this.s * f, 0.3, 40); this.x = x - px / this.s; this.y = y - py / this.s; },
    draw(o) {
      const gl = this.gl, u = this.u, v = this.run.sim.views(), b = o.brush; gl.useProgram(this.p); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      [['u_T', v.T], ['u_W', v.W], ['u_G', v.G], ['u_H', v.H], ['u_I', v.I]].forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u(n), i); });
      gl.uniform2i(u('u_n'), v.nx, v.ny); gl.uniform1f(u('u_dx'), v.dx); gl.uniform1f(u('u_time'), o.time); gl.uniform4f(u('u_cam'), this.x, this.y, this.s * this.d, 0); gl.uniform2f(u('u_px'), gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform4f(u('u_brush'), b.x, b.y, b.r, b.on ? 1 : 0); gl.uniform4f(u('u_lines'), o.slice.on ? o.slice.y : -1, o.line.on ? o.line.y : -1, 0, 0); gl.uniform1i(u('u_lens'), o.lens === 'moved' ? 1 : o.lens === 'push' ? 2 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
    }
  });

  // ------------------------------------------------------------------------------------------------
  Creek.registerModule({
    id: 'bench',
    init(g, u) {
      game = g; ui = u;
      const s = load_('set', null); if (s && typeof s === 'object') { S.set.stones = s.stones !== false; S.set.seeds = s.seeds !== false; if (WEATHER.some((w) => w.id === s.weather)) S.set.weather = s.weather; }
      S.id = reach(load_('reach', 'bends')).id; S.size = clamp(+load_('size', 1) || 0, 0, 2); const sp = load_('speed', 'normal'); if (SPEEDS.some((q) => q.id === sp)) S.speed = sp;
      const chip = ui.addButton({ slot: 'view', id: 'btnBench', label: '⏳ Stream table', title: 'A short stretch of creek in a sandbox: watch it make itself (T)', onClick: () => open() });
      const near = $('view3d'); if (near && near.parentElement === chip.parentElement) near.after(chip);          // at the end of the row a phone would never show it
      ui.addMenuItem({ label: '⏳ Stream table (watch a creek make itself)', onClick: () => open(), alt: false });
      if (Creek.shortcuts) Creek.shortcuts.add({ key: 't', desc: 'Open the stream table', fn() { if (!game.ready || (Creek.river && Creek.river.isOpen && Creek.river.isOpen())) return false; open(); } });
      game.on('river', (on) => { if (on && S.open) close(); });                                             // only one of the two can be open
      game.on('stormStart', () => { if (S.open) { S.storm = { storm: game.storm, was: false }; game.paused = true; } });
      Creek.bench = { open, close, isOpen: () => S.open, run: () => S.run, view: () => S.view, load, state: S, draw: () => { if (S.run && S.view) draw(0.016); }, setTool, setLens, setSpeed, setPlay, setSwitch, toggleCut, setCutY, panel, startOver, undo, task, survey, NOTES, REACHES, FlatView };
    }
  });
})();
