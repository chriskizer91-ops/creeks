/* Screen furniture: tool tray, storm buttons, hints, picture cards, ranch books, menus.
   Pictures live in assets/. Each slot below can name a picture and a fallback; if neither
   file exists the card simply shows a plain placeholder, so the game works without them.
   Feature modules add their own buttons, settings, panels and tools through the helpers
   near the bottom (ui.styles, ui.addButton, ui.addMenuItem, ui.addSetting, ui.panel, ui.addTool);
   they are described in docs/EXTENSION_API.md. */
(function () {
  const C = Creek.CONFIG;
  const $ = (id) => document.getElementById(id);
  const ui = Creek.ui = {};
  ui.mode = 'free';

  // In the single-file build the pictures are inside the page (Creek.ASSETS, made by tools/bundle.py --embed); otherwise a path is used as it is.
  Creek.asset = Creek.asset || ((p) => (Creek.ASSETS && Creek.ASSETS[p]) || p);
  const PIC = 'assets/pictures/', EX = 'assets/extras/';
  const ranch = (n) => PIC + 'ranch-' + n + '.jpg';
  // Slots for the ranch pictures. Until the ranch paintings exist, each falls back to a picture from the first set.
  ui.PICS = {
    title:      [ranch('01-title'), EX + 'creekside-evening.jpg', PIC + '01-title.jpg'],
    inherit:    [ranch('02-inherit'), PIC + '03-dry-creek.jpg'],
    dryCreek:   [ranch('03-dry-creek'), PIC + '03-dry-creek.jpg'],
    storm:      [ranch('04-storm'), PIC + '04-storm.jpg'],
    gully:      [ranch('05-field-gully'), PIC + '04-storm.jpg'],
    cattle:     [ranch('06-cattle'), EX + 'prairie-visitors.jpg'],
    neighbors:  [ranch('07-neighbors'), PIC + '05-neighbors.jpg'],
    yearsLater: [ranch('08-years-later'), EX + 'creekside-evening.jpg', PIC + '06-years-later.jpg'],
    swale:      [ranch('card-swale'), PIC + '08-rain-garden.jpg'],
    pond:       [ranch('card-pond'), PIC + '08-rain-garden.jpg'],
    roots:      [ranch('card-roots'), PIC + '09-roots.jpg'],
    bda:        [ranch('card-bda'), PIC + '10-bda.jpg'],
    willow:     [ranch('card-willow'), EX + 'willow-work.jpg'],
    fields:     [ranch('card-fields'), EX + 'prairie-visitors.jpg'],
    winter:     [ranch('09-winter'), EX + 'making-room-for-roots.jpg'],
    firstFlow:  [ranch('10-first-flow'), EX + 'first-flow.jpg']
  };
  // How-to cards, shown the first time a tool is offered. Captions are text, not part of the pictures.
  ui.HOWTO = {
    swale: { img: ui.PICS.swale, square: true, title: 'Swale', text: 'A level ditch with its soil piled on the downhill side. Dug along a contour line, it stops running water, spreads it out and lets it soak in. Drag along a line: the contour you are following lights up. If you wander off it, one end gets deep and the other turns into a dam.' },
    pond: { img: ui.PICS.pond, square: true, title: 'Pond', text: 'A pond catches the water that does run off, holds it for cattle and wildlife, and lets it settle out its mud. Tap low ground, where water already collects, such as the head of a draw.' },
    roots: { img: ui.PICS.roots, square: true, title: 'Roots hold the bank', text: 'Bare soil holds nothing. Pasture roots go down a foot. Native grasses reach six feet. Trees go deepest. But roots only protect a bank as deep as they reach: where the bank is taller than the roots, water undercuts it and it falls.' },
    bda: { img: ui.PICS.bda, square: true, title: 'Check dam (BDA)', text: 'Posts with woven branches across a gully or creek. They slow the water so it drops its soil and the bed builds back up. Drag across the channel from bank to bank.' },
    willow: { img: ui.PICS.willow, title: 'Willow stakes', text: 'Willow sticks pushed into a creek bank sprout and grow fast, and their roots knit the soil together. Drag along a bank.' },
    fields: { img: ui.PICS.fields, square: true, title: 'Fields', text: 'Pick a land use from the row above the tools, then tap a field to switch it. Cover crops and no-till build soil that soaks up water. Rotational grazing lets grass recover. Switching costs money, and it takes seasons to pay off.' }
  };

  function seen(k, set) {
    try { const s = JSON.parse(localStorage.getItem('creek.seen') || '{}'); if (set) { s[k] = 1; localStorage.setItem('creek.seen', JSON.stringify(s)); } return !!s[k]; } catch (e) { return false; }
  }
  const money = (v) => (v < 0 ? '−$' : '$') + Math.abs(Math.round(v)).toLocaleString();
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  ui.esc = esc;
  const SEASON_NAME = { summer: 'Summer', fall: 'Fall', winter: 'Winter', spring: 'Spring' };
  ui.money = money;

  // ---------------------------------------------------------------- cards and splash
  /** Show a picture card. `img` may be one path or a list (first that loads wins). Resolves with the pressed button's value. */
  ui.card = function (o) {
    return new Promise((resolve) => {
      const card = $('card'), btns = o.buttons || [{ label: 'Continue', value: 'ok' }];
      card.className = o.cls || '';
      card.innerHTML = (o.img ? '<img class="pic' + (o.square ? ' square' : '') + '" alt="">' : '') +
        '<div class="over">' + (o.cls === 'title' ? '<h1></h1>' : '<h2></h2>') + '<p class="t"></p>' + (o.html || '') + '<div class="btns"></div></div>';
      if (o.img) {
        let list = [].concat(o.img); let k = 0;
        if (Creek.ASSETS) { const have = list.filter((p) => Creek.ASSETS[p]); if (have.length) list = have; }     // single-file build: skip slots with no picture inside the page
        const im = card.querySelector('img');
        im.onerror = () => { k++; if (k < list.length) im.src = Creek.asset(list[k]); else im.removeAttribute('src'); };
        im.src = Creek.asset(list[0]);
      }
      card.querySelector(o.cls === 'title' ? 'h1' : 'h2').textContent = o.title || '';
      const p = card.querySelector('p.t'); if (o.text) p.textContent = o.text; else p.remove();
      const bx = card.querySelector('.btns');
      btns.forEach((b) => {
        const el = document.createElement('button'); el.className = 'go' + (b.alt ? ' alt' : ''); el.textContent = b.label;
        el.onclick = () => { ui._resolveCard = null; $('modal').classList.add('hidden'); resolve(b.value); }; bx.appendChild(el);
      });
      ui._resolveCard = (v) => { ui._resolveCard = null; resolve(v); };      // for buttons a card builds in its own html
      $('modal').classList.remove('hidden'); card.scrollTop = 0;
      if (o.onShow) o.onShow(card);
    });
  };
  ui.closeCard = function () { $('modal').classList.add('hidden'); };
  ui.splash = function (msg, frac) {
    const s = $('splash');
    if (msg == null) { s.classList.remove('on'); return; }
    s.classList.add('on'); $('splashText').textContent = msg; $('splashBar').style.width = Math.round((frac || 0) * 100) + '%';
  };

  ui.toast = function (msg) {
    const t = $('toast'), h = $('hint'); t.textContent = msg; t.classList.remove('hidden');
    t.style.bottom = h.classList.contains('hidden') ? '' : 'calc(var(--tray) + ' + (h.offsetHeight + 16) + 'px)';    // above the tip card when it shows
    clearTimeout(ui._tt); ui._tt = setTimeout(() => t.classList.add('hidden'), 2800);
  };

  // ---------------------------------------------------------------- season bar
  ui.seasonBar = function (note, onAdvance) {
    ui.note = note; ui.onAdvance = onAdvance; ui.refreshSeasonBar();
  };
  ui.refreshSeasonBar = function () {
    const g = ui.game, b = $('banner');
    if (!ui.onAdvance && !ui.note) { b.classList.add('hidden'); return; }
    const next = Creek.SEASONS[(Creek.SEASONS.indexOf(g.season) + 1) % 4];
    $('bannerText').textContent = 'Year ' + g.year + ' · ' + SEASON_NAME[g.season] + (ui.note ? ': ' + ui.note : '');
    const bt = $('bannerBtn');
    if (ui.onAdvance) { bt.textContent = ui.advanceLabel || ('On to ' + SEASON_NAME[next].toLowerCase() + ' →'); bt.classList.remove('hidden'); bt.onclick = () => { if (!g.storm && ui.onAdvance) ui.onAdvance(); }; }
    else bt.classList.add('hidden');
    b.classList.remove('hidden');
  };

  // ---------------------------------------------------------------- init
  ui.init = function (game) {
    ui.game = game;
    ui.buildTools();
    $('btnUndo').onclick = () => { if (!game.undo()) ui.toast('Nothing to undo.'); };
    const undoState = () => { const n = game.sim && game.sim.undoDepth ? game.sim.undoDepth() : 0, b = $('btnUndo'); b.classList.toggle('dim', !n); b.title = n ? 'Undo the last change (Z) · ' + n + ' step' + (n > 1 ? 's' : '') + ' back' : 'Nothing to undo yet'; };
    game.on('undo', undoState); game.on('terrain', undoState); game.on('ready', undoState); game.on('reset', undoState);
    ui.toggleLines = () => { game.contourOn = !game.contourOn; $('btnLines').classList.toggle('on', game.contourOn); };
    $('btnLines').onclick = () => ui.toggleLines();
    // the view button walks through game.lenses (the four built-in views, then any a module added)
    $('btnLens').onclick = (e) => { e.stopPropagation(); ui.viewMenu(); };
    game.on('lens', () => ui.lensChanged());
    document.addEventListener('pointerdown', (e) => { const m = $('viewMenu'); if (!m.classList.contains('hidden') && !m.contains(e.target) && e.target !== $('btnLens')) m.classList.add('hidden'); }, true);
    $('btnFit').onclick = () => ui.fit();
    $('hintChip').onclick = () => { ui.hintTucked = false; ui.showHint(); $('hint').classList.add('ontop'); };      // asked for: it stays on top of any panel
    $('btnMenu').onclick = () => ui.menu();
    $('btnCash').onclick = () => ui.books();
    document.querySelectorAll('.storm').forEach((b) => {
      b.addEventListener('click', () => $('stormbar').classList.remove('open'));
      const S = C.storms[+b.dataset.size]; if (!S) return;
      b.innerHTML = '<b>' + esc(S.label) + '</b><small>' + esc(S.depth30.toFixed(1)) + ' in of rain</small>';
      const yrs = parseInt(S.label, 10) || 1;
      b.title = S.name + ': ' + S.depth30.toFixed(1) + ' inches of rain in half an hour. A storm this big comes about once every ' + (yrs === 1 ? 'year' : yrs + ' years') + ', on average.';
      b.onclick = () => ui.onStorm && ui.onStorm(+b.dataset.size);
    });
    $('stormEnd').onclick = () => game.stopStorm();
    $('hintHide').onclick = () => { ui.hintTucked = true; $('hint').classList.add('hidden'); $('hint').classList.remove('ontop'); game.activeHint = null; ui.showHintChip(); };
    $('hintNext').onclick = () => { ui.hintIdx++; ui.showHint(); };
    $('hintShow').onclick = () => { const h = ui.hintList[ui.hintIdx % ui.hintList.length]; if (h) { game.focusOn(h.x, h.y, Math.max(1.2, 400 / h.r / 4)); game.activeHint = h; } };
    $('hintTool').onclick = () => { const h = ui.hintList[ui.hintIdx % ui.hintList.length]; if (h) ui.pickTool(h.tool); };

    game.cbs.toast = ui.toast;
    game.cbs.toolChanged = ui.updateTools;
    game.cbs.changed = () => {};
    game.cbs.probe = ui.probe;
    game.cbs.progress = (m, f) => ui.splash(m, f);
    game.cbs.cash = (v) => { const b = $('btnCash'); b.textContent = money(v); b.classList.toggle('neg', v < 0); };
    game.cbs.fieldsChanged = ui.buildLabels;
    game.cbs.seasonChanged = () => ui.refreshSeasonBar();
    game.cbs.stormStart = (st) => { if (!st.turbo || true) $('stormProg').classList.remove('hidden'); ui.lockStorms(true); $('report').classList.add('hidden'); };
    game.cbs.stormEnd = (r) => { $('stormProg').classList.add('hidden'); ui.lockStorms(false); ui.refreshHints(); ui.stormEndHook ? ui.stormEndHook(r) : ui.report(r); };
    game.cbs.stormDropped = () => { $('stormProg').classList.add('hidden'); ui.lockStorms(false); ui.stormEndHook = null; };
    game.cbs.scale = ui.scale;
    game.cbs.labels = ui.labels;
    game.cbs.error = (e) => { if ($('modal').classList.contains('hidden')) ui.card({ title: 'Something went wrong', text: String(e && e.message || e), buttons: [{ label: 'OK' }] }); };
    setInterval(ui.tick, 250);
    ui.measureInsets(); window.addEventListener('resize', () => { ui.measureInsets(); game.resize(); });
    $('stormHead').onclick = () => $('stormbar').classList.toggle('open');
    if (window.innerWidth < 600 || window.innerHeight < 460) ui.hintTucked = true;     // on a phone the tips start tucked into a chip, so the map stays clear
    ui.updateTools();
    ui.lensChanged(true);
    ui.addBuiltinSettings();
    ui.addBuiltinShortcuts();
  };

  /** The view button follows game.lenses[game.lensIdx]. */
  ui.lensChanged = function (quiet) {
    const g = ui.game, L = g.lenses[g.lensIdx], b = $('btnLens'); if (!L) return;
    b.textContent = L.label + ' ▾'; b.classList.toggle('on', g.lensIdx !== 0);
    ui.legend(L.legend);
    if (L.toast && !quiet && !L.legend) ui.toast(L.toast);
    if (!$('viewMenu').classList.contains('hidden')) ui.viewMenu(true);
  };
  /** The colour key for a view: {title, ramp: [css colours], left, right, note} or {title, items: [[colour, words]...]}, or null to hide it. */
  ui.legend = function (lg) {
    const el = $('legend');
    if (!lg) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    let h = '<b>' + esc(lg.title || '') + '</b>';
    if (lg.ramp) h += '<div class="lgramp" style="background:linear-gradient(90deg,' + lg.ramp.map(esc).join(',') + ')"></div><div class="lgends"><span>' + esc(lg.left || '') + '</span><span>' + esc(lg.right || '') + '</span></div>';
    if (lg.items) h += lg.items.map((it) => '<div class="lgitem"><i style="background:' + esc(it[0]) + '"></i>' + esc(it[1]) + '</div>').join('');
    if (lg.note) h += '<small>' + esc(lg.note) + '</small>';
    el.innerHTML = h; el.classList.remove('hidden');
  };
  /** The view menu under the View chip: every view with a line about what it shows. */
  ui.viewMenu = function (refresh) {
    const g = ui.game, m = $('viewMenu');
    if (!refresh && !m.classList.contains('hidden')) { m.classList.add('hidden'); return; }
    m.innerHTML = '<div class="vmhead">What the map shows</div>';
    g.lenses.forEach((L, i) => {
      const b = document.createElement('button'); b.className = 'vmitem' + (i === g.lensIdx ? ' on' : ''); b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', i === g.lensIdx ? 'true' : 'false');
      b.innerHTML = '<span class="vml">' + esc(L.label) + '</span><small>' + esc(L.desc || L.toast || '') + '</small>';
      b.onclick = () => { g.setLens(i); m.classList.add('hidden'); };
      m.appendChild(b);
    });
    const r = $('btnLens').getBoundingClientRect(), a = $('app').getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(r.left - a.left, a.width - 308)) + 'px'; m.style.top = (r.bottom - a.top + 6) + 'px';
    m.classList.remove('hidden');
  };
  /** How much of the screen the furniture covers, so "the whole ranch" fits in what is left (game.insets). */
  ui.measureInsets = function () {
    const g = ui.game, a = $('app').getBoundingClientRect(), tb = $('toolbar').getBoundingClientRect(), row = $('topbar2').getBoundingClientRect();
    const wide = a.width >= 800;
    g.insets = { top: wide ? 12 : Math.max(0, row.bottom - a.top), bottom: Math.max(0, a.bottom - tb.top) + 6, left: 0, right: 0 };
    const tray = Math.round(Math.max(0, a.bottom - tb.top)) + 'px';             // the tips, toasts and low panels sit just above the tray, whatever it holds
    if (tray !== ui._tray && tb.height > 0) { ui._tray = tray; document.documentElement.style.setProperty('--tray', tray); }
    $('hintChip').classList.toggle('above', wide && tb.left - a.left < 150);   // a wide screen puts the Tips chip beside the tray, if the tray leaves room
  };
  /** Back to the whole ranch (the 3D view frames it its own way). */
  ui.fit = function () { const g = ui.game; if (!g.ready) return; if (g.provider()) g.focusOn(C.mapW / 2, C.mapH / 2, g.fitScale); else g.fitCamera(); };

  // Keys that work everywhere (the dispatcher itself is in core.js: it skips typing and open cards)
  ui.addBuiltinShortcuts = function () {
    const g = ui.game, sc = Creek.shortcuts;
    for (let i = 1; i <= 9; i++) sc.add({ key: String(i), hidden: i > 1, desc: 'Pick a tool (1 to 9, left to right along the tray)', fn: () => {
      const t = Creek.TOOLS[i - 1]; if (!t || !g.ready) return false; ui.pickTool(t.id);
    } });
    sc.add({ key: 'z', desc: 'Undo', fn: () => { if (!g.ready) return false; if (!g.undo()) ui.toast('Nothing to undo.'); } });
    sc.add({ key: 'l', desc: 'Contour lines on or off', fn: () => { if (!g.ready) return false; ui.toggleLines(); } });
    sc.add({ key: 'v', desc: 'Next view (map, soil, flood...)', fn: () => { if (!g.ready) return false; g.nextLens(); } });
    sc.add({ key: '0', desc: 'Show the whole ranch', fn: () => { if (!g.ready) return false; ui.fit(); } });
    sc.add({ key: 'Escape', hidden: true, desc: 'Close the view menu', fn: () => { const m = $('viewMenu'); if (m.classList.contains('hidden')) return false; m.classList.add('hidden'); } });
    sc.add({ key: '?', desc: 'Show this list of keys', fn: () => { ui.showShortcuts(); } });
  };
  ui.showShortcuts = function () {
    const rows = Creek.shortcuts.list().map((s) => '<tr><td><span class="pill">' + esc(s.label) + '</span></td><td>' + esc(s.desc) + '</td></tr>').join('');
    return ui.card({ title: 'Keyboard shortcuts', html: '<table class="res small">' + (rows || '<tr><td>No shortcuts yet.</td></tr>') + '</table>', buttons: [{ label: 'Close' }] });
  };

  ui.lockStorms = function (lock) { document.querySelectorAll('.storm').forEach(b => b.disabled = lock); };
  ui.tick = function () {
    const g = ui.game, st = g.storm; if (!st) return;
    const pct = Math.min(1, st.t / (C.stormBurst + C.stormTail));
    $('stormFill').style.width = (pct * 100) + '%';
    $('stormFill').classList.toggle('drain', st.t >= C.stormBurst);
    const phase = g.paused ? 'Paused' : st.t < C.stormBurst ? '🌧️ Raining' : '💧 Draining';
    $('stormLabel').textContent = phase + ' · ' + Math.round(pct * 100) + '%';
  };
  setInterval(() => {
    const g = ui.game; if (!g || !g.contourStep) return;
    const t = g.contourOn ? '<span class="wide">Lines every </span>' + g.contourStep + ' m' : 'Lines off', el = $('linesText');
    if (el.innerHTML !== t) el.innerHTML = t;
  }, 500);

  // ---------------------------------------------------------------- tools
  ui.pickTool = function (id) {
    const g = ui.game;
    if (!g.setTool(id)) return;
    const t = Creek.TOOLS.find(x => x.id === id), h = t && t.card && ui.HOWTO[t.card];   // modules can add their own: ui.HOWTO[key] = {img, title, text}
    if (h && !seen(t.card)) {
      seen(t.card, true);
      ui.card({ img: h.img, square: h.square, title: h.title, text: h.text, buttons: [{ label: 'Got it' }] });
    }
  };
  /** (Re)build the tool tray from Creek.TOOLS. */
  ui.buildTools = function () {
    const tools = $('tools'); tools.innerHTML = '';
    Creek.TOOLS.forEach((t, i) => {
      const b = document.createElement('button'); b.className = 'tool'; b.dataset.id = t.id; b.title = t.label + (i < 9 ? ' (key ' + (i + 1) + ')' : '');
      const ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = t.icon; b.appendChild(ic);
      const lb = document.createElement('span'); lb.className = 'lb'; lb.textContent = t.label; b.appendChild(lb);
      b.onclick = () => ui.pickTool(t.id); tools.appendChild(b);
    });
  };
  ui.updateTools = function () {
    const g = ui.game;
    document.querySelectorAll('.tool').forEach((b) => { b.classList.toggle('sel', b.dataset.id === g.tool); b.classList.toggle('locked', !g.canUse(b.dataset.id)); });
    // the tray scrolls sideways when it holds more tools than fit: keep the chosen one in view (a key press or a hint can pick a hidden one)
    const selEl = document.querySelector('.tool.sel'), tray = $('tools');
    if (selEl && tray.scrollWidth > tray.clientWidth) { const l = selEl.offsetLeft - tray.offsetLeft; if (l < tray.scrollLeft || l + selEl.offsetWidth > tray.scrollLeft + tray.clientWidth) tray.scrollLeft = Math.max(0, l - 8); }
    const t = Creek.TOOLS.find(x => x.id === g.tool), vb = $('variants');
    vb.innerHTML = '';
    if (t && t.opts) {
      vb.classList.remove('hidden');
      t.opts.forEach((o, k) => {
        const b = document.createElement('button'); b.textContent = o.icon + ' ' + o.label; b.className = (g.optIdx[t.id] || 0) === k ? 'sel' : '';
        b.title = o.long || '';
        b.onclick = () => { g.optIdx[t.id] = k; g.sizeIdx = Math.min(g.sizeIdx, (g.cur().sizes || [0]).length - 1); ui.updateTools(); };
        vb.appendChild(b);
      });
    } else vb.classList.add('hidden');
    ui.buildSizes();
    requestAnimationFrame(() => ui.measureInsets());      // the tray grows with a row of choices
    const d = g.cur(), help = $('toolHelp');
    help.innerHTML = (d.help ? esc(d.help) : '') + (d.cost ? ' <span class="cost">' + esc(d.cost.charAt(0).toUpperCase() + d.cost.slice(1)) + '</span>' : '') +
      (!g.canUse(g.tool) ? ' <span class="cost">' + esc(g.whyLocked(g.tool)) + '</span>' : '');
  };
  ui.buildSizes = function () {
    const g = ui.game, d = g.cur(), box = $('sizes'); box.innerHTML = '';
    if (!d.sizes || d.sizes.length < 2) { box.style.visibility = 'hidden'; return; }
    box.style.visibility = 'visible';
    d.sizes.forEach((r, k) => {
      const b = document.createElement('button'); b.textContent = r + ' m'; b.className = k === Math.min(g.sizeIdx, d.sizes.length - 1) ? 'on' : '';
      b.title = 'Brush ' + Math.round(r * 2 * 3.281) + ' ft across';
      b.onclick = () => { g.sizeIdx = k; ui.buildSizes(); }; box.appendChild(b);
    });
  };

  /** What the Look read-out says about a spot (info = sim.probe), one line per entry; the first is the headline. What lies loose on
      the creek bed comes first, because that is what you see. */
  ui.groundLines = function (i) {
    const g = ui.game, covers = ['Bare soil', 'Pasture', 'Native prairie', 'Trees', 'Roof', 'Road', 'Willows', 'Cover crop', 'Check dam', 'Crop', 'Pond'];
    const deep = (m) => { const q = m * 39.37; return q < 1.5 ? '1 inch' : q < 18 ? Math.round(q) + ' inches' : (q / 12).toFixed(1) + ' ft'; };
    const gravel = i.gravel || 0, mud = i.freshMud || 0, soil = i.h - i.bed - gravel - mud, f = i.field && g.fields[i.field - 1], u = f && C.uses[f.use], out = [];
    const under = soil < 0.03 ? 'limestone' : (i.soil ? 'sandy loam' : 'black clay') + ', ' + deep(soil) + ' over rock';
    const stones = gravel >= 0.15 ? 'gravel bar, ' + deep(gravel) + ' deep' : gravel >= 0.02 ? 'thin gravel, ' + deep(gravel) + ' deep' : '', cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    if (mud >= 0.01) { out.push('Mud, ' + deep(mud) + ' deep'); out.push('on ' + (stones ? 'gravel, ' + deep(gravel) + ' deep' : under)); }
    else if (stones) { out.push(cap(stones)); out.push('on ' + under); }
    else out.push(soil < 0.03 ? 'Bare limestone' : cap(under));
    if (f) out.push(f.name + (f.kind === 'field' && u ? ' · ' + u.icon + ' ' + u.short : ''));
    const grown = i.growth > 0 && [1, 2, 3, 6, 7, 9].indexOf(i.cover) >= 0 ? ', ' + Math.round(i.growth * 100) + '% grown' : '';
    if (i.cover !== 0 || out[0] === cap(under)) out.push(covers[i.cover] + grown + (soil < 0.03 ? '' : ' · organic matter ' + Creek.somText(i.som)));
    out.push('Ground ' + (i.h * 3.281).toFixed(1) + ' ft high (' + i.h.toFixed(2) + ' m)');      // the contour lines go by metres, down to a quarter of one
    if (i.depth > 0.004) out.push('💧 Water ' + deep(i.depth) + ' deep, moving ' + (i.speed * 3.281).toFixed(1) + ' ft a second');
    return out;
  };
  ui.probe = function (d) {
    const el = $('probe'); if (!d) { el.classList.add('hidden'); return; }
    const html = ui.groundLines(d.info).map((t, k) => (k ? '<br>' + esc(t) : '<b>' + esc(t) + '</b>')).join('');
    el.innerHTML = html; el.classList.remove('hidden');
    const r = $('app').getBoundingClientRect(), w = el.offsetWidth || 230, h = el.offsetHeight || 100;
    let x = d.x + 18, y = d.y - h - 14;                         // above and to the right of the finger, flipped to stay on screen
    if (x + w > r.width - 8) x = d.x - w - 18;
    if (y < 60) y = d.y + 22;
    el.style.left = Math.max(8, x) + 'px'; el.style.top = Math.max(8, Math.min(y, r.height - h - 8)) + 'px';
  };

  ui.scale = function (s) {
    const sb = $('scalebar');
    if (!s) { if (!sb.classList.contains('off')) sb.classList.add('off'); return; }      // 3D view: a scale bar would be wrong
    if (sb.classList.contains('off')) sb.classList.remove('off');
    const m = [1, 2, 5, 10, 20, 50, 100, 200, 500]; let len = 10;
    for (const v of m) if (v * s <= 110) len = v;
    $('scaleLine').style.width = (len * s) + 'px'; $('scaleText').textContent = len >= 1000 ? len / 1000 + ' km' : len + ' m';
  };

  // ---------------------------------------------------------------- map labels
  ui.labelEls = [];
  ui.buildLabels = function () {
    const g = ui.game, box = $('labels'); box.innerHTML = ''; ui.labelEls = [];
    if (!g.fields) return;
    g.fields.forEach((f) => {
      if (f.kind !== 'field') return;
      const el = document.createElement('div'); el.className = 'flabel'; box.appendChild(el);
      ui.labelEls.push({ el, x: f.cx, y: f.cy, f, max: 2.4, min: 0 });
    });
    g.world.meta.streams.forEach((s, k) => {
      const p = s.pts[Math.floor(s.pts.length * (k === 0 ? 0.45 : 0.5))];
      const el = document.createElement('div'); el.className = 'flabel stream'; el.textContent = s.name; box.appendChild(el);
      ui.labelEls.push({ el, x: p[0], y: p[1], stream: true, max: k === 0 ? 3 : 1.6, min: 0 });
    });
    ui.labels();
  };
  ui.labels = function () {
    const g = ui.game, s = g.cam.scale, flat = !g.provider();       // the zoom limits only make sense on the flat map
    for (const L of ui.labelEls) {
      let show = !flat || (s <= L.max && s >= L.min), p = null;
      if (show) { p = g.project(L.x, L.y); if (!p || p.visible === false) show = false; }   // 3D view: hide labels it cannot place
      if (!show) { if (L.shown !== false) { L.el.style.display = 'none'; L.shown = false; } continue; }
      if (L.f && L.f.use !== L.use) { L.use = L.f.use; L.el.innerHTML = C.uses[L.f.use].icon + ' <b>' + L.f.name + '</b>'; }
      if (L.shown !== true) { L.el.style.display = ''; L.shown = true; }
      L.el.style.transform = 'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px) translate(-50%,-50%)';
    }
  };

  // ---------------------------------------------------------------- hints
  ui.hintList = []; ui.hintIdx = 0;
  ui.refreshHints = function () { ui.hintList = ui.game.computeHints(); ui.hintIdx = 0; ui.showHint(); };
  /** Panels you open win over the tips: a tip card that a panel covers tucks itself into its chip (the chip brings it back, on top),
      and the chip itself steps out of sight while a panel sits over it. Checked a few times a second (panels move as the screen changes). */
  ui.hintClear = function () {
    const panels = Array.prototype.filter.call(document.querySelectorAll('.panel, #report, #legend'), (p) => !p.classList.contains('hidden'));
    const under = (el) => { const a = el.getBoundingClientRect(); return a.width > 0 && panels.some((p) => { const b = p.getBoundingClientRect(); return b.width > 0 && a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2; }); };
    const h = $('hint'), c = $('hintChip');
    if (!h.classList.contains('hidden') && !h.classList.contains('ontop') && under(h)) { ui.hintTucked = true; h.classList.add('hidden'); ui.game.activeHint = null; ui.showHintChip(); }
    c.classList.toggle('covered', !c.classList.contains('hidden') && under(c));
  };
  setInterval(() => { if (ui.game) ui.hintClear(); }, 400);
  ui.showHintChip = function () {
    const n = ui.hintList.length, c = $('hintChip');
    c.textContent = '💡 Tips' + (n ? ' (' + n + ')' : ''); c.classList.toggle('hidden', !n || !$('hint').classList.contains('hidden'));
  };
  ui.showHint = function () {
    const g = ui.game, l = ui.hintList; if (!l.length) { $('hint').classList.add('hidden'); $('hint').classList.remove('ontop'); g.activeHint = null; ui.showHintChip(); return; }
    if (ui.hintTucked) { $('hint').classList.add('hidden'); $('hint').classList.remove('ontop'); g.activeHint = null; ui.showHintChip(); return; }
    const h = l[ui.hintIdx % l.length];
    g.hintsShown[h.id] = (g.hintsShown[h.id] || 0) + 0.5;
    $('hintText').textContent = '💡 ' + h.text; g.activeHint = null;
    const t = Creek.TOOLS.find(x => x.id === h.tool), bt = $('hintTool');
    if (t && g.canUse(t.id)) { bt.textContent = 'Try: ' + t.label; bt.classList.remove('hidden'); } else bt.classList.add('hidden');
    $('hintNext').classList.toggle('hidden', l.length < 2);
    $('hint').classList.remove('hidden'); ui.showHintChip();
  };

  // ---------------------------------------------------------------- storm report and the ranch books
  const acres = (ha) => ha * 2.471;
  ui.report = function (r) {
    if (!r) return;
    const el = $('report'), S = C.storms[r.size], soak = Math.max(0, Math.min(1, r.soakShare));
    const row = (k, v) => '<div class="rrow"><span>' + k + '</span><b>' + v + '</b></div>';
    el.innerHTML = '<button class="x" aria-label="Close">✕</button><h4>' + esc(S.label) + ' storm</h4>' +
      row('Rain soaked in', Math.round(soak * 100) + '%') +
      '<div class="rbar" title="Green: soaked into the soil. Blue: ran off."><i style="width:' + (soak * 100).toFixed(1) + '%;background:var(--moss)"></i><i style="flex:1;background:var(--water)"></i></div>' +
      row('Peak flow leaving', Math.round(r.peakOut).toLocaleString() + ' m³/s') +
      row('Soil washed off', Math.round(r.soilLost * 1.3).toLocaleString() + ' tons') +
      row('Land flooded', acres(r.floodHa).toFixed(0) + ' acres') + ui.creekRows(r.creek) +
      '<button class="go more">Ranch books</button>';
    el.classList.remove('hidden');
    el.querySelector('.x').onclick = () => el.classList.add('hidden');
    el.querySelector('.more').onclick = () => ui.books();
  };

  /** What a storm did to the creek bed, for the storm report: what the water dropped there, and how much bank it ate. Sizes people can picture. */
  ui.creekRows = function (c) {
    if (!c) return '';
    const load = (m3) => { const n = m3 / 7.6; return n < 1 ? 'hardly any' : n < 1.5 ? '1 truckload' : (n >= 100 ? Math.round(n / 10) * 10 : Math.round(n)).toLocaleString() + ' truckloads'; };       // a dump truck carries about 10 cubic yards (7.6 m3)
    const row = (k, v, t) => '<div class="rrow" title="' + t + '"><span>' + k + '</span><b>' + v + '</b></div>', sq = c.bankLost * 10.764;
    return row('Gravel dropped', load(c.gravelDropped), 'Gravel the water left on the beds of Plum Creek and the gullies. A truckload is 10 cubic yards.') +
      row('Mud dropped', load(c.mudDropped), 'Fresh mud the water left in Plum Creek and the gullies. A truckload is 10 cubic yards.') +
      row('Bank washed away', sq < 100 ? 'hardly any' : sq > 21780 ? (sq / 43560).toFixed(1) + ' acres' : (Math.round(sq / 100) * 100).toLocaleString() + ' sq ft', 'Bank ground along the creek and the gullies that was cut down by a foot or more.');
  };

  ui.books = async function () {
    const g = ui.game, ls = g.lastStorm;
    ui.splash('Counting the harvest…', 0.5);
    await new Promise(r => setTimeout(r, 30));
    let eco; try { eco = g.computeEconomy(); } catch (e) { eco = null; }
    ui.splash(null);
    const U = C.uses;
    const rows = g.fields.filter(f => f.kind === 'field').map((f, i) => {
      const e = eco && eco.per[f.id - 1], ha = f.area / 1e4;
      const som = e ? e.somMean : 0;
      return '<tr><td>' + U[f.use].icon + ' ' + f.name + '</td><td>' + Math.round(acres(ha)) + ' ac</td><td><span class="meter"><i style="width:' + Math.min(100, Math.round(som / 0.7 * 100)) + '%"></i></span> ' + Creek.somText(som) + '</td>' +
        '<td class="n ' + (e && e.net * 4 / Math.max(ha, 0.1) < 0 ? 'neg' : '') + '">' + (e ? money(e.net * 4 / Math.max(ha, 0.1)) : '–') + '/ha</td></tr>';
    }).join('');
    const hist = g.ledger.slice(-14).reverse().map(l => '<tr><td>Y' + l.y + ' ' + SEASON_NAME[l.s] + '</td><td>' + l.text + '</td><td class="n ' + (l.amount < 0 ? 'neg' : 'pos') + '">' + money(l.amount) + '</td></tr>').join('') || '<tr><td colspan="3">Nothing yet.</td></tr>';
    const an = g.analysis || g.analyze(g.sim.readTerrain());
    const html = '<p class="sub">Bank height along ' + C.creekName + ': <b>' + (an.main.mean * 3.281).toFixed(1) + ' ft</b> · gullies: <b>' + (an.gullyMean * 3.281).toFixed(1) + ' ft</b> · dry-season creek flow index: <b>' + g.baseflow().toFixed(0) + ' L/s</b>' +
      (ls ? ' · soil organic matter: <b>' + Creek.somText(ls.somMean) + '</b>' : '') + '</p>' +
      '<h2 style="font-size:16px">Fields <span class="pill">soil health · income per hectare per year</span></h2><div class="scroll"><table class="res small">' + rows + '</table></div>' +
      '<h2 style="font-size:16px">The ledger</h2><div class="scroll"><table class="res small">' + hist + '</table></div>';
    await ui.card({ title: 'Ranch books · ' + money(g.cash), html, buttons: [{ label: 'Close' }] });
  };

  // ---------------------------------------------------------------- menu & picture book
  ui.menu = async function () {
    const g = ui.game;
    const btn = (label, value, cls) => '<button class="go ' + (cls || 'alt') + '" data-v="' + esc(value) + '">' + esc(label) + '</button>';
    // module items sit between Settings and "Start the ranch over" (docs/EXTENSION_API.md)
    const html = '<div class="menugrid">' +
      '<div class="sep">Play</div>' + btn('📖 Story: the first years', 'story', ' ') + btn('🧭 Free play', 'free', ' ') +
      '<div class="sep">More</div>' + btn('🖼️ Picture book', 'book', 'tile') + btn('⚙️ Settings', 'settings', 'tile') + ui.menuItems.map((m, i) => btn(m.label, 'mod:' + i, 'tile')).join('') +
      '<div class="sep">Ranch</div>' + btn('🔍 Detail level', 'level', 'tile') + btn('↺ Start the ranch over', 'reset', 'alt') +
      '</div>';
    let picked = 'close';
    const v0 = await ui.card({
      title: C.ranchName, text: (ui.mode === 'story' ? 'You are playing the story.' : 'You are in free play.') + ' Detail: ' + C.levelNames[g.level] + '.', html,
      buttons: [{ label: 'Close', value: 'close', alt: true }],
      onShow: (card) => card.querySelectorAll('.menugrid button').forEach((b) => { b.onclick = () => { picked = b.dataset.v; ui.closeCard(); ui._resolveCard && ui._resolveCard('menu'); }; })
    });
    const v = v0 === 'menu' ? picked : v0;
    if (v === 'story') Creek.story.start(); else if (v === 'free') Creek.story.free(); else if (v === 'level') ui.levelPicker(); else if (v === 'book') ui.book(); else if (v === 'settings') ui.settings(); else if (v === 'reset') { g.resetMap(); ui.toast('The ranch is back as you found it.'); ui.refreshHints(); ui.refreshSeasonBar(); }
    else if (typeof v === 'string' && v.indexOf('mod:') === 0) { const m = ui.menuItems[+v.slice(4)]; if (m && m.onClick) g._guard('menu item "' + m.label + '"', () => m.onClick(g, ui)); }
  };
  ui.levelPicker = async function () {
    const g = ui.game;
    const v = await ui.card({
      title: 'Detail level', text: 'Finer cells show more but make storms slower. The 1 m level is two million cells and wants a good laptop. Changing it starts the ranch over.',
      buttons: C.levels.map((dx, k) => ({ label: (k === g.level ? '✓ ' : '') + C.levelNames[k], value: k, alt: k !== g.level })).concat([{ label: 'Cancel', value: -1, alt: true }])
    });
    if (v >= 0 && v !== g.level) { await g.loadLevel(v); g.fitCamera(); Creek.story.free(); }
  };
  ui.book = async function () {
    const all = [PIC + '01-title.jpg', PIC + '02-move-in-day.jpg', PIC + '03-dry-creek.jpg', PIC + '04-storm.jpg', PIC + '05-neighbors.jpg', PIC + '06-years-later.jpg', PIC + '07-rain-barrel.jpg', PIC + '08-rain-garden.jpg', PIC + '09-roots.jpg', PIC + '10-bda.jpg']
      .concat(['making-room-for-roots', 'willow-work', 'first-flow', 'prairie-visitors', 'turtle-return', 'heron-at-dawn', 'creekside-evening'].map(n => EX + n + '.jpg'));
    const html = '<div class="gallery">' + all.map((s, i) => '<img data-i="' + i + '" src="' + Creek.asset(s) + '" alt="">').join('') + '</div>';
    const p = ui.card({ title: 'Picture book', html, buttons: [{ label: 'Close' }] });
    document.querySelectorAll('.gallery img').forEach((im) => im.onclick = () => { $('modal').classList.add('hidden'); ui.card({ img: all[+im.dataset.i], buttons: [{ label: 'Back', value: 'b' }] }).then(ui.book); });
    return p;
  };

  // ---------------------------------------------------------------- helpers for feature modules
  // Everything below is for other scripts (src/mod-*.js) to build on. Each add... call is safe to repeat with the same
  // id (the first one wins), so a module that runs twice does not get two buttons.
  ui._added = {};

  /** Put a <style> with this CSS into the page. Returns the element. */
  ui.styles = function (css) {
    const el = document.createElement('style'); el.textContent = css; document.head.appendChild(el); return el;
  };

  /** A chip button. slot "view" = the row under the menu button (next to Lines / View, scrolls sideways when crowded);
      slot "top" = the row at the top right, beside the cash chip. {slot, id, label, title, onClick(on, el), toggle, on}.
      A toggle button flips its "on" look and passes the new state to onClick. Returns the element. */
  ui.addButton = function (o) {
    o = o || {};
    const key = o.id && 'button:' + o.id; if (key && ui._added[key]) return ui._added[key];
    const b = document.createElement('button'); b.className = 'chip' + (o.on ? ' on' : '');
    if (o.id) { if (document.getElementById(o.id)) console.warn('[creek] an element with id "' + o.id + '" exists already'); else b.id = o.id; b.dataset.modId = o.id; }
    b.textContent = o.label || ''; if (o.title) { b.title = o.title; b.setAttribute('aria-label', o.title); }
    b.onclick = (ev) => {
      let on; if (o.toggle) { on = !b.classList.contains('on'); b.classList.toggle('on', on); }
      if (o.onClick) ui.game._guard('button "' + (o.id || o.label) + '"', () => o.onClick(on, b, ev));
    };
    (o.slot === 'top' ? $('topRight') : $('topbar2')).appendChild(b);
    if (key) ui._added[key] = b;
    return b;
  };

  // The menu card: extra buttons between "Settings" and "Start the ranch over".
  ui.menuItems = [];
  /** {label, onClick(game, ui), alt}. alt (default true) = the quieter clay-coloured button. */
  ui.addMenuItem = function (o) {
    if (!o || !o.label) return;
    if (ui.menuItems.some(m => m.label === o.label)) return;
    ui.menuItems.push(o);
  };

  // The Settings card.
  ui.settingDefs = [];
  /** {id, label, help, type: "toggle"|"slider"|"choice", options (choice: ["a","b"] or [{value,label}]), min, max, step, default,
      get(), set(value)}. Without get/set the value lives in Creek.settings under this id. */
  ui.addSetting = function (o) {
    if (!o || !o.id || !o.label || !/^(toggle|slider|choice)$/.test(o.type)) { console.warn('[creek] addSetting needs {id, label, type: toggle|slider|choice}'); return; }
    if (ui.settingDefs.some(d => d.id === o.id)) return;
    ui.settingDefs.push(o);
  };
  ui.addBuiltinSettings = function () {
    const g = ui.game;
    ui.addSetting({ id: 'contours', label: 'Contour lines on the map', help: 'The brown lines that join points of the same height.', type: 'toggle',
      get: () => g.contourOn, set: (v) => { if (v !== g.contourOn) ui.toggleLines(); } });
  };
  ui.settings = async function () {
    const v = await ui.card({
      title: 'Settings', html: '<div class="setrows"></div>', buttons: [{ label: 'Close' }, { label: 'Keyboard shortcuts', value: 'keys', alt: true }],
      onShow: (card) => {
        const box = card.querySelector('.setrows');
        ui.settingDefs.forEach((d) => {
          const get = () => (d.get ? d.get() : Creek.settings.get(d.id, d.default));
          const set = (val) => { if (d.set) d.set(val); else Creek.settings.set(d.id, val); };
          const row = document.createElement('div'); row.className = 'srow';
          const lab = document.createElement('div'); lab.className = 'slabel'; lab.textContent = d.label;
          if (d.help) { const h = document.createElement('small'); h.textContent = d.help; lab.appendChild(h); }
          row.appendChild(lab);
          let cur; try { cur = get(); } catch (e) { cur = d.default; }
          if (d.type === 'toggle') {
            const b = document.createElement('button'); b.className = 'sw'; b.setAttribute('role', 'switch');
            const show = (on) => { b.classList.toggle('on', !!on); b.setAttribute('aria-checked', on ? 'true' : 'false'); };
            show(cur); b.onclick = () => { const nv = !b.classList.contains('on'); guardSetting(() => set(nv)); let now = nv; try { now = get(); } catch (e) { /* keep */ } show(now); };
            row.appendChild(b);
          } else if (d.type === 'slider') {
            const wrap = document.createElement('div'); wrap.className = 'sslider';
            const r = document.createElement('input'); r.type = 'range'; r.min = d.min != null ? d.min : 0; r.max = d.max != null ? d.max : 1; r.step = d.step != null ? d.step : 0.01; r.value = cur != null ? cur : r.min;
            const val = document.createElement('span'); val.className = 'sval'; val.textContent = r.value;
            r.oninput = () => { val.textContent = r.value; guardSetting(() => set(+r.value)); };
            wrap.appendChild(r); wrap.appendChild(val); row.appendChild(wrap);
          } else {
            const wrap = document.createElement('div'); wrap.className = 'schoice';
            (d.options || []).forEach((op) => {
              const value = op && typeof op === 'object' ? op.value : op, label = op && typeof op === 'object' ? (op.label || op.value) : op;
              const b = document.createElement('button'); b.textContent = label; b.className = value === cur ? 'on' : '';
              b.onclick = () => { guardSetting(() => set(value)); wrap.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); };
              wrap.appendChild(b);
            });
            row.appendChild(wrap);
          }
          box.appendChild(row);
        });
        if (!ui.settingDefs.length) box.textContent = 'Nothing to adjust yet.';
      }
    });
    if (v === 'keys') ui.showShortcuts();
  };
  function guardSetting(fn) { ui.game._guard('setting', fn); }

  // Floating panels: small boxes over the map.
  ui.panels = {};
  /** {id, title, corner: "tl"|"tr"|"bl"|"br"|"center", closable, onShow(), onHide()}. Starts hidden.
      Returns {el, body, show(), hide(), toggle(), setTitle(t), visible}. Put your content in `body`.
      onHide also runs when the player closes the panel with its ✕ (so you can untick your toggle button).
      Asking again for the same id gives the same panel back. */
  ui.panel = function (o) {
    o = o || {};
    if (o.id && ui.panels[o.id]) return ui.panels[o.id];
    const el = document.createElement('div'); el.className = 'panel hidden corner-' + (o.corner || 'tr'); if (o.id) el.dataset.panel = o.id;
    const head = document.createElement('div'); head.className = 'phead';
    const title = document.createElement('b'); title.textContent = o.title || ''; head.appendChild(title);
    const body = document.createElement('div'); body.className = 'pbody';
    const fire = (fn) => { if (fn) ui.game._guard('panel "' + (o.id || o.title) + '"', fn); };
    const api = { el, body, visible: false,
      show() { const was = api.visible; el.classList.remove('hidden'); api.visible = true; if (!was) fire(o.onShow); return api; },
      hide() { const was = api.visible; el.classList.add('hidden'); api.visible = false; if (was) fire(o.onHide); return api; },
      toggle() { return api.visible ? api.hide() : api.show(); },
      setTitle(t) { title.textContent = t; return api; } };
    if (o.closable !== false) {
      const x = document.createElement('button'); x.className = 'px'; x.textContent = '✕'; x.setAttribute('aria-label', 'Close'); x.onclick = () => api.hide(); head.appendChild(x);
    }
    el.appendChild(head); el.appendChild(body); $('app').appendChild(el);
    if (o.id) ui.panels[o.id] = api;
    return api;
  };

  /** Add a tool to the tray (see Creek.TOOLS in game.js; kind "custom" tools have {custom: {down, move, up, cancel}}).
      Custom tools that never change the land should say readonly: true so the story does not lock them. */
  ui.addTool = function (def) {
    if (!def || !def.id || !def.label) { console.warn('[creek] addTool needs {id, icon, label, kind}'); return null; }
    const old = Creek.TOOLS.find(t => t.id === def.id); if (old) return old;
    Creek.TOOLS.push(def); ui.buildTools(); ui.updateTools(); return def;
  };
})();
