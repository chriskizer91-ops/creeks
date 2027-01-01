// Creek and wildlife sound (sets window.PKNature)
const Nm = {};
(function (i) {
  "use strict";
  function e(h, b) {
    return h + Math.random() * (b - h);
  }
  function t(h, b, g) {
    return h < b ? b : h > g ? g : h;
  }
  function n(h) {
    return Math.pow(10, h / 20);
  }
  var a = [
      {
        id: "cardinal",
        name: "Northern cardinal",
        group: "Birds by day",
        where: "In the trees about the trailhead, all day; most at dawn.",
        old: !0,
      },
      {
        id: "wren",
        name: "Carolina wren",
        group: "Birds by day",
        where: "In the brush, all day. Small bird, very loud song.",
        old: !0,
      },
      { id: "chickadee", name: "Carolina chickadee", group: "Birds by day", where: "In the trees, all day.", old: !0 },
      { id: "dove", name: "Mourning dove", group: "Birds by day", where: "Far off, morning and evening.", old: !0 },
      { id: "swallows", name: "Swallows", group: "Birds by day", where: "Low over the meadow and the water, now and then." },
      {
        id: "roadrunner",
        name: "Greater roadrunner",
        group: "Birds by day",
        where: "Down the county road, now and then by day.",
      },
      { id: "teal", name: "Blue-winged teal", group: "Birds by day", where: "On the stock pond and the spring pool." },
      { id: "heron", name: "Great blue heron", group: "Birds by day", where: "When the heron takes off from a pool." },
      { id: "hawk", name: "Red-tailed hawk", group: "Birds by day", where: "High over the valley, rarely." },
      { id: "cicada", name: "Cicadas", group: "Insects and frogs", where: "Up in the trees on the hot afternoons." },
      {
        id: "crickets",
        name: "Field crickets",
        group: "Insects and frogs",
        where: "In the grass, evening and all night.",
        kind: "bed",
        old: !0,
      },
      { id: "katydids", name: "Katydids", group: "Insects and frogs", where: "In the trees at night.", kind: "bed" },
      {
        id: "cricketfrog",
        name: "Cricket frogs",
        group: "Insects and frogs",
        where: "Along the creek banks; most in the evening.",
      },
      {
        id: "treefrog",
        name: "Green tree frog",
        group: "Insects and frogs",
        where: "By the water, evening and night; many after the storm.",
        old: !0,
      },
      { id: "leopard", name: "Leopard frog", group: "Insects and frogs", where: "On the banks, close to the water, by day." },
      { id: "bullfrog", name: "Bullfrog", group: "Insects and frogs", where: "At the stock pond, evening and night." },
      {
        id: "owl",
        name: "Great horned owl",
        group: "At night",
        where: "On the trestle and in the far trees; sometimes a second one answers.",
        old: !0,
      },
      { id: "chuck", name: "Chuck-will's-widow", group: "At night", where: "Far off, after dark and before dawn." },
      { id: "coyote", name: "Coyotes", group: "At night", where: "Very far off, once in a long while." },
      { id: "deer", name: "Deer snort and bound away", group: "Animals moving", where: "When the deer see him coming." },
      {
        id: "armadillo",
        name: "Armadillo in the leaves",
        group: "Animals moving",
        where: "Along the trail, evening and night.",
      },
      { id: "splash", name: "Bass jumping", group: "Animals moving", where: "In the Blue Hole." },
      {
        id: "plop",
        name: "Turtle slides in",
        group: "Animals moving",
        where: "Off the log at the stock pond, and a skipped stone sinking.",
      },
      {
        id: "creek",
        name: "The creek",
        group: "Water, wind and weather",
        where: "Whenever he is near the water; louder and wilder in the flood.",
        kind: "bed",
        old: !0,
      },
      {
        id: "wind",
        name: "Wind in the leaves",
        group: "Water, wind and weather",
        where: "Always, softly; hard in the storm.",
        kind: "bed",
      },
      { id: "rain", name: "Rain", group: "Water, wind and weather", where: "The storm.", kind: "bed", old: !0 },
      {
        id: "thunder",
        name: "Thunder",
        group: "Water, wind and weather",
        where: "The storm: near, then farther off.",
        old: !0,
      },
      {
        id: "falls",
        name: "The Dry Falls running",
        group: "Water, wind and weather",
        where: "After the storm, when the Dry Fork pours over the falls.",
        kind: "bed",
      },
      { id: "fire", name: "The fire in the cave", group: "Water, wind and weather", where: "The ending.", kind: "bed" },
    ],
    r = {};
  a.forEach(function (h) {
    ((h.kind = h.kind || "call"), (r[h.id] = h));
  });
  var s = {
      cardinal: -15.2,
      wren: -14.2,
      chickadee: -15.9,
      dove: -16.7,
      swallows: -15.8,
      roadrunner: -13.6,
      teal: -8.4,
      heron: -9.9,
      hawk: -7.9,
      cicada: -10.3,
      crickets: -30.2,
      katydids: -12.9,
      cricketfrog: -16.5,
      treefrog: -13.4,
      leopard: -18.1,
      bullfrog: -20.9,
      owl: -17,
      chuck: -12.8,
      coyote: -12.2,
      deer: -19.1,
      armadillo: -19,
      splash: -14.9,
      plop: -14.8,
      creek: -16.1,
      wind: -7.5,
      rain: -15.1,
      thunder: -13.1,
      falls: -16.3,
      fire: -20,
    },
    o = {
      cardinal: [14, 45],
      wren: [10, 40],
      chickadee: [12, 40],
      dove: [35, 90],
      swallows: [8, 25],
      roadrunner: [30, 80],
      teal: [15, 45],
      heron: [10, 30],
      hawk: [90, 180],
      cicada: [20, 70],
      cricketfrog: [6, 25],
      treefrog: [10, 35],
      leopard: [4, 14],
      bullfrog: [15, 50],
      owl: [25, 70],
      chuck: [70, 160],
      coyote: [400, 800],
      deer: [8, 16],
      armadillo: [3, 7],
      splash: [6, 18],
      plop: [6, 16],
      thunder: [300, 3e3],
    };
  function c(h, b, g) {
    for (var m = new Float32Array(b), f = 0, v = 0; v < b; v++) {
      for (var x = b === 1 ? 0 : v / (b - 1); f < h.length - 2 && x > h[f + 1][0];) f++;
      var y = h[f],
        T = h[f + 1] || y,
        S = T[0] === y[0] ? 0 : t((x - y[0]) / (T[0] - y[0]), 0, 1);
      m[v] = g
        ? Math.exp(Math.log(Math.max(1e-4, y[1])) + (Math.log(Math.max(1e-4, T[1])) - Math.log(Math.max(1e-4, y[1]))) * S)
        : y[1] + (T[1] - y[1]) * S;
    }
    return m;
  }
  function l(h, b) {
    for (var g = new Float32Array(h.length), m = 0; m < h.length; m++) g[m] = h[m] * b;
    return g;
  }
  function d(h, b, g) {
    for (
      var m = Math.round(h.sampleRate * g),
        f = h.createBuffer(1, m, h.sampleRate),
        v = f.getChannelData(0),
        x = 0,
        y = 0,
        T = 0,
        S = 0,
        A = 0,
        E = 0,
        M = 0,
        w = 0,
        R = 0;
      R < m;
      R++
    ) {
      var H = Math.random() * 2 - 1;
      b === "white"
        ? (v[R] = H * 0.5)
        : b === "pink"
          ? ((x = 0.99886 * x + H * 0.0555179),
            (y = 0.99332 * y + H * 0.0750759),
            (T = 0.969 * T + H * 0.153852),
            (S = 0.8665 * S + H * 0.3104856),
            (A = 0.55 * A + H * 0.5329522),
            (E = -0.7616 * E - H * 0.016898),
            (v[R] = (x + y + T + S + A + E + M + H * 0.5362) * 0.11),
            (M = H * 0.115926))
          : ((w = (w + 0.02 * H) / 1.02), (v[R] = w * 3.5));
    }
    for (var O = Math.min(2e3, m >> 3), F = 0; F < O; F++) {
      var B = F / O;
      v[m - O + F] = v[m - O + F] * (1 - B) + v[F] * B;
    }
    return f;
  }
  function u(h, b) {
    for (var g = Math.round(h.sampleRate * b), m = h.createBuffer(2, g, h.sampleRate), f = 0; f < 2; f++) {
      for (var v = m.getChannelData(f), x = 0, y = 0; y < g; y++) {
        var T = y / h.sampleRate,
          S = (Math.random() * 2 - 1) * Math.exp(-T / 0.5) * (T < 0.015 ? T / 0.015 : 1),
          A = 0.15 + 0.8 * Math.min(1, T / 1.6);
        ((x = x + (1 - A) * (S - x)), (v[y] = x));
      }
      [
        [0.07, 0.35],
        [0.13, 0.22],
        [0.21, 0.14],
        [0.34, 0.08],
      ].forEach(function (E) {
        for (var M = Math.round((E[0] + (f ? 0.006 : 0)) * h.sampleRate), w = 0; w < 220 && M + w < g; w++)
          v[M + w] += E[1] * (Math.random() * 2 - 1) * (1 - w / 220);
      });
    }
    return m;
  }
  function p(h, b) {
    var g = { ctx: h, user: {}, META: a, LEVEL: s, RANGE: o, beds: {}, live: [], mix: { nature: 1, wind: 1 } },
      m = h.createGain();
    m.gain.value = 1;
    var f = h.createDynamicsCompressor();
    ((f.threshold.value = -12),
      (f.knee.value = 8),
      (f.ratio.value = 6),
      (f.attack.value = 0.004),
      (f.release.value = 0.3),
      m.connect(f),
      f.connect(b || h.destination));
    var v = h.createConvolver();
    v.buffer = u(h, 2.4);
    var x = h.createGain();
    ((x.gain.value = 1), v.connect(x), x.connect(m));
    var y = h.createGain();
    ((y.gain.value = 1), y.connect(b || h.destination), (g.out = m), (g.legacyOut = y));
    var T = { white: d(h, "white", 4), pink: d(h, "pink", 4), brown: d(h, "brown", 4) };
    function S(_) {
      var k = g.user[_],
        L = r[_];
      return (k && k.on === !1) || (!k && L && L.off)
        ? 0
        : (k && k.gain != null ? k.gain : 1) * n(s[_] || 0) * (_ === "wind" ? g.mix.wind : g.mix.nature);
    }
    g.userGain = S;
    function A(_) {
      var k = Math.max(1, _.dist == null ? 12 : _.dist),
        L = (_.gain == null ? 1 : _.gain) * (_.raw ? 1 : S(_.id)),
        D = Math.min(1, 8 / k),
        j = h.createGain(),
        ne = h.createBiquadFilter();
      ((ne.type = "lowpass"), (ne.frequency.value = Math.max(1400, 17e3 * Math.exp(-k / 70))), (ne.Q.value = 0.5));
      var Y = h.createGain();
      Y.gain.value = L * D;
      var U = h.createGain();
      if (
        ((U.gain.value = L * 0.3 * Math.pow(D, 0.4)),
        j.connect(ne),
        ne.connect(Y),
        ne.connect(U),
        U.connect(v),
        h.createStereoPanner)
      ) {
        var me = h.createStereoPanner();
        ((me.pan.value = t(_.pan || 0, -1, 1)), Y.connect(me), me.connect(m));
      } else Y.connect(m);
      return j;
    }
    g.chain = A;
    function E(_, k, L, D) {
      k = Math.max(k, h.currentTime + 0.05);
      var j = D.jit ? D.jit[0] : 0,
        ne = Math.max(24, Math.min(6e3, Math.round(L * Math.max(150, j * 2)))),
        Y = Array.isArray(D.f) ? c(D.f, ne, !0) : null,
        U = c(
          D.a || [
            [0, 0],
            [0.12, 1],
            [0.75, 1],
            [1, 0],
          ],
          ne,
          !1,
        );
      if (D.jit)
        for (var me = 1, K = Math.max(1, Math.round(ne / (L * j))), se = 0; se < ne; se++)
          (se % K === 0 && (me = 1 - D.jit[1] * Math.random()), (U[se] *= me));
      var ce = h.createGain();
      ((ce.gain.value = 0), ce.gain.setValueCurveAtTime(l(U, D.amp == null ? 1 : D.amp), k, L));
      var ge = ce;
      if (D.am) {
        var re = h.createGain();
        re.gain.value = 1 - D.am[1] / 2;
        var I = h.createOscillator();
        I.frequency.value = D.am[0];
        var C = h.createGain();
        ((C.gain.value = D.am[1] / 2),
          I.connect(C),
          C.connect(re.gain),
          I.start(k),
          I.stop(k + L + 0.05),
          ce.connect(re),
          (ge = re));
      }
      return (
        D.filt &&
          D.filt.forEach(function (X) {
            var ie = h.createBiquadFilter();
            ((ie.type = X[0]),
              (ie.frequency.value = X[1]),
              (ie.Q.value = X[2] == null ? 0.7 : X[2]),
              ge.connect(ie),
              (ge = ie));
          }),
        ge.connect(_),
        [[1, 1]].concat(D.harm || []).forEach(function (X) {
          var ie = h.createOscillator();
          ((ie.type = X[2] || D.type || "sine"),
            Y ? ie.frequency.setValueCurveAtTime(l(Y, X[0]), k, L) : (ie.frequency.value = D.f * X[0]));
          var ue = h.createGain();
          if (((ue.gain.value = X[1]), ie.connect(ue), ue.connect(ce), D.vib)) {
            var fe = h.createOscillator();
            fe.frequency.value = D.vib[0];
            var De = h.createGain();
            ((De.gain.value = (Y ? Y[0] : D.f) * X[0] * D.vib[1]),
              fe.connect(De),
              De.connect(ie.frequency),
              fe.start(k),
              fe.stop(k + L + 0.05));
          }
          (ie.start(k), ie.stop(k + L + 0.05));
        }),
        k + L
      );
    }
    function M(_, k, L, D) {
      k = Math.max(k, h.currentTime + 0.05);
      var j = D.jit ? D.jit[0] : 0,
        ne = Math.max(24, Math.min(6e3, Math.round(L * Math.max(150, j * 2)))),
        Y = h.createBufferSource();
      ((Y.buffer = T[D.buf || "white"]), (Y.loop = !0));
      var U = c(
        D.a || [
          [0, 0],
          [0.1, 1],
          [0.7, 0.8],
          [1, 0],
        ],
        ne,
        !1,
      );
      if (D.jit)
        for (var me = 1, K = Math.max(1, Math.round(ne / (L * j))), se = 0; se < ne; se++)
          (se % K === 0 && (me = 1 - D.jit[1] * Math.random()), (U[se] *= me));
      var ce = h.createGain();
      ((ce.gain.value = 0), ce.gain.setValueCurveAtTime(l(U, D.amp == null ? 1 : D.amp), k, L));
      var ge = Y;
      ((D.filt || []).forEach(function (ie) {
        var ue = h.createBiquadFilter();
        ((ue.type = ie[0]),
          Array.isArray(ie[1])
            ? ((ue.frequency.value = ie[1][0][1]), ue.frequency.setValueCurveAtTime(c(ie[1], 64, !0), k, L))
            : (ue.frequency.value = ie[1]),
          (ue.Q.value = ie[2] == null ? 0.7 : ie[2]),
          ge.connect(ue),
          (ge = ue));
      }),
        ge.connect(ce));
      var re = ce;
      if (D.am) {
        var I = h.createGain();
        I.gain.value = 1 - D.am[1] / 2;
        var C = h.createOscillator();
        C.frequency.value = D.am[0];
        var X = h.createGain();
        ((X.gain.value = D.am[1] / 2),
          C.connect(X),
          X.connect(I.gain),
          C.start(k),
          C.stop(k + L + 0.05),
          ce.connect(I),
          (re = I));
      }
      return (re.connect(_), Y.start(k, Math.random() * 3), Y.stop(k + L + 0.05), k + L);
    }
    ((g.tonal = E), (g.hiss = M));
    var w = {};
    ((w.cardinal = function (_, k) {
      for (var L = 3 + ((Math.random() * 4) | 0), D = e(3600, 4100), j = e(1900, 2200), ne = _, Y = 0; Y < L; Y++)
        ne = E(k, _ + Y * 0.31, 0.23, {
          f: [
            [0, D * 0.82],
            [0.14, D],
            [1, j],
          ],
          a: [
            [0, 0],
            [0.12, 1],
            [0.6, 0.85],
            [1, 0],
          ],
          harm: [[2, 0.06]],
          amp: 0.32,
        });
      if (Math.random() < 0.5)
        for (var U = _ + L * 0.31 + 0.1, me = 0; me < 6; me++)
          ne = E(k, U + me * 0.11, 0.08, {
            f: [
              [0, 2100],
              [1, 3300],
            ],
            a: [
              [0, 0],
              [0.2, 1],
              [1, 0],
            ],
            harm: [[2, 0.05]],
            amp: 0.25,
          });
      return ne;
    }),
      (w.wren = function (_, k) {
        for (var L = 3 + ((Math.random() * 3) | 0), D = e(0.95, 1.08), j = _, ne = 0; ne < L; ne++) {
          var Y = _ + ne * 0.34;
          (E(k, Y, 0.075, {
            f: [
              [0, 2600 * D],
              [1, 4300 * D],
            ],
            a: [
              [0, 0],
              [0.2, 1],
              [1, 0],
            ],
            harm: [[2, 0.12]],
            amp: 0.34,
          }),
            E(k, Y + 0.09, 0.08, {
              f: [
                [0, 4400 * D],
                [1, 2800 * D],
              ],
              a: [
                [0, 0],
                [0.15, 1],
                [1, 0],
              ],
              harm: [[2, 0.12]],
              amp: 0.34,
            }),
            (j = E(k, Y + 0.19, 0.1, {
              f: [
                [0, 3e3 * D],
                [0.4, 3700 * D],
                [1, 2600 * D],
              ],
              a: [
                [0, 0],
                [0.2, 1],
                [1, 0],
              ],
              harm: [[2, 0.1]],
              amp: 0.3,
            })));
        }
        return j;
      }),
      (w.chickadee = function (_, k) {
        var L = e(0.96, 1.04),
          D = [4100, 3150, 3800, 2850],
          j = _;
        return (
          D.forEach(function (ne, Y) {
            j = E(k, _ + Y * 0.3, 0.22, {
              f: [
                [0, ne * L * 1.01],
                [1, ne * L * 0.98],
              ],
              a: [
                [0, 0],
                [0.15, 1],
                [0.8, 0.9],
                [1, 0],
              ],
              amp: 0.22,
            });
          }),
          j
        );
      }),
      (w.dove = function (_, k) {
        var L = e(0.95, 1.05),
          D = _;
        function j(ne, Y, U, me, K) {
          return (
            M(k, ne, Y, {
              buf: "pink",
              filt: [["bandpass", U * 2, 3]],
              a: [
                [0, 0],
                [0.25, 1],
                [0.7, 0.7],
                [1, 0],
              ],
              amp: K * 0.25,
            }),
            E(k, ne, Y, {
              f: [
                [0, U],
                [1, me],
              ],
              a: [
                [0, 0],
                [0.22, 1],
                [0.7, 0.85],
                [1, 0],
              ],
              harm: [[2, 0.14]],
              vib: [5, 0.006],
              amp: K,
            })
          );
        }
        return (
          j(_, 0.34, 470 * L, 560 * L, 0.5),
          j(_ + 0.4, 0.46, 600 * L, 540 * L, 0.62),
          [1.15, 1.75, 2.35].forEach(function (ne) {
            D = j(_ + ne, 0.4, 525 * L, 480 * L, 0.5);
          }),
          D
        );
      }),
      (w.swallows = function (_, k) {
        for (var L = 9 + ((Math.random() * 8) | 0), D = _, j = 0; j < L; j++) {
          var ne = _ + e(0, 1.7),
            Y = e(2800, 6200),
            U = Y * e(0.7, 1.4);
          D = Math.max(
            D,
            E(k, ne, e(0.03, 0.07), {
              f: [
                [0, Y],
                [1, U],
              ],
              a: [
                [0, 0],
                [0.25, 1],
                [1, 0],
              ],
              amp: e(0.08, 0.2),
            }),
          );
        }
        return D;
      }),
      (w.roadrunner = function (_, k) {
        var L = _,
          D = _;
        if (Math.random() < 0.4) {
          for (var j = 0; j < 14; j++)
            M(k, L + j * 0.045, 0.008, {
              filt: [["bandpass", 2300, 3]],
              a: [
                [0, 1],
                [1, 0],
              ],
              amp: e(0.3, 0.5),
            });
          L += 0.9;
        }
        for (var ne = e(540, 580), Y = 0; Y < 6; Y++)
          ((D = E(k, L + Y * 0.55, 0.32, {
            f: [
              [0, ne * 1.03],
              [1, ne * 0.97],
            ],
            a: [
              [0, 0],
              [0.25, 1],
              [0.7, 0.8],
              [1, 0],
            ],
            harm: [[2, 0.1]],
            amp: 0.42,
          })),
            (ne *= 0.94));
        return D;
      }),
      (w.teal = function (_, k) {
        for (var L = _, D = 2 + ((Math.random() * 3) | 0), j = 0; j < D; j++)
          L = E(k, _ + j * e(0.24, 0.32), 0.12, {
            f: [
              [0, 4300],
              [1, 3700],
            ],
            a: [
              [0, 0],
              [0.2, 1],
              [1, 0],
            ],
            harm: [[2, 0.05]],
            amp: 0.14,
          });
        if (Math.random() < 0.45)
          for (var ne = L + 0.35, Y = 0; Y < 3; Y++)
            L = E(k, ne + Y * 0.24, 0.13, {
              type: "sawtooth",
              f: [
                [0, 430 - Y * 15],
                [1, 380 - Y * 15],
              ],
              a: [
                [0, 0],
                [0.1, 1],
                [1, 0],
              ],
              jit: [60, 0.3],
              filt: [["bandpass", 1100, 2.5]],
              amp: 0.5 - Y * 0.1,
            });
        return L;
      }),
      (w.heron = function (_, k) {
        for (var L = 1 + ((Math.random() * 3) | 0), D = _, j = 0; j < L; j++) {
          var ne = j === L - 1 ? 0.4 : 0.55;
          ((D = E(k, _ + j * 0.75, ne, {
            type: "sawtooth",
            f: [
              [0, 150],
              [0.3, 168],
              [1, 118],
            ],
            a: [
              [0, 0],
              [0.08, 1],
              [0.6, 0.8],
              [1, 0],
            ],
            jit: [45, 0.7],
            filt: [["bandpass", 900, 1.3]],
            amp: 0.9,
          })),
            M(k, _ + j * 0.75, ne, {
              filt: [["bandpass", 1600, 1.5]],
              a: [
                [0, 0],
                [0.1, 1],
                [1, 0],
              ],
              jit: [45, 0.6],
              amp: 0.25,
            }));
        }
        return D;
      }),
      (w.hawk = function (_, k) {
        var L = e(1.8, 2.3);
        return (
          E(k, _, L, {
            type: "sawtooth",
            f: [
              [0, 2400],
              [0.15, 3100],
              [1, 2e3],
            ],
            a: [
              [0, 0],
              [0.1, 1],
              [0.6, 0.8],
              [1, 0],
            ],
            jit: [80, 0.6],
            filt: [["bandpass", 2800, 0.9]],
            amp: 0.5,
          }),
          M(k, _, L, {
            filt: [
              [
                "bandpass",
                [
                  [0, 2800],
                  [1, 2200],
                ],
                2,
              ],
            ],
            a: [
              [0, 0],
              [0.1, 1],
              [0.6, 0.8],
              [1, 0],
            ],
            jit: [80, 0.5],
            amp: 0.3,
          })
        );
      }),
      (w.cicada = function (_, k) {
        var L = e(7, 11),
          D = e(95, 130),
          j = e(-200, 200);
        return (
          M(k, _, L, {
            filt: [
              [
                "bandpass",
                [
                  [0, 4300 + j],
                  [0.6, 5e3 + j],
                  [1, 4600 + j],
                ],
                6,
              ],
            ],
            am: [D, 0.9],
            a: [
              [0, 0],
              [0.3, 1],
              [0.7, 0.95],
              [1, 0],
            ],
            amp: 1.6,
          }),
          M(k, _, L, {
            filt: [
              [
                "bandpass",
                [
                  [0, 6200 + j],
                  [1, 6600 + j],
                ],
                6,
              ],
            ],
            am: [D, 0.9],
            a: [
              [0, 0],
              [0.3, 1],
              [0.7, 0.9],
              [1, 0],
            ],
            amp: 0.8,
          })
        );
      }),
      (w.cricketfrog = function (_, k) {
        for (var L = 12 + ((Math.random() * 16) | 0), D = _, j = 0.55, ne = e(3300, 3800), Y = 0; Y < L; Y++)
          (E(k, D, 0.025, {
            f: [
              [0, ne],
              [1, ne * 0.86],
            ],
            a: [
              [0, 0],
              [0.05, 1],
              [1, 0],
            ],
            amp: 0.3,
          }),
            M(k, D, 0.015, {
              filt: [["bandpass", 3e3, 4]],
              a: [
                [0, 1],
                [1, 0],
              ],
              amp: 0.35,
            }),
            (D += j),
            (j = Math.max(0.15, j * 0.9)));
        return D;
      }),
      (w.treefrog = function (_, k) {
        for (var L = 5 + ((Math.random() * 6) | 0), D = e(0.6, 0.8), j = e(840, 940), ne = _, Y = 0; Y < L; Y++)
          ne = E(k, _ + Y * D, 0.14, {
            type: "sawtooth",
            f: [
              [0, j],
              [0.3, j * 1.05],
              [1, j * 0.97],
            ],
            a: [
              [0, 0],
              [0.1, 1],
              [0.6, 0.7],
              [1, 0],
            ],
            filt: [["bandpass", 1800, 2.2]],
            amp: 0.7,
          });
        return ne;
      }),
      (w.leopard = function (_, k) {
        for (
          var L = M(k, _, 1.5, {
              buf: "pink",
              filt: [["bandpass", 1100, 1.4]],
              am: [e(14, 20), 1],
              a: [
                [0, 0],
                [0.05, 1],
                [0.8, 0.8],
                [1, 0],
              ],
              amp: 1.4,
            }),
            D = 3 + ((Math.random() * 3) | 0),
            j = 0;
          j < D;
          j++
        )
          L = E(k, _ + 1.7 + j * 0.18, 0.08, {
            type: "sawtooth",
            f: [
              [0, 360],
              [1, 330],
            ],
            a: [
              [0, 0],
              [0.15, 1],
              [1, 0],
            ],
            jit: [50, 0.4],
            filt: [["bandpass", 1e3, 2]],
            amp: 0.5,
          });
        return L;
      }),
      (w.bullfrog = function (_, k) {
        for (var L = 3 + ((Math.random() * 2) | 0), D = _, j = e(115, 130), ne = 0; ne < L; ne++) {
          var Y = e(0.55, 0.75);
          D = E(k, _ + ne * (Y + 0.35), Y, {
            type: "sawtooth",
            f: [
              [0, j],
              [0.3, j * 1.12],
              [1, j * 0.92],
            ],
            a: [
              [0, 0],
              [0.12, 1],
              [0.7, 0.85],
              [1, 0],
            ],
            jit: [28, 0.5],
            filt: [["lowpass", 520, 5]],
            amp: 1,
          });
        }
        return D;
      }));
    function R(_, k, L, D) {
      var j = k;
      return (
        [
          [0, 0.34],
          [0.46, 0.13],
          [0.64, 0.32],
          [1.42, 0.34],
          [1.98, 0.38],
        ].forEach(function (ne) {
          (E(_, k + ne[0] * D, ne[1], {
            buf: "pink",
            f: [
              [0, L * 0.96],
              [0.25, L],
              [1, L * 0.93],
            ],
            a: [
              [0, 0],
              [0.2, 1],
              [0.7, 0.85],
              [1, 0],
            ],
            harm: [
              [2, 0.07],
              [3, 0.02],
            ],
            amp: 0.6,
          }),
            (j = M(_, k + ne[0] * D, ne[1], {
              buf: "pink",
              filt: [["bandpass", L * 2.2, 2]],
              a: [
                [0, 0],
                [0.2, 1],
                [1, 0],
              ],
              amp: 0.08,
            })));
        }),
        j
      );
    }
    ((w.owl = function (_, k, L) {
      var D = R(k, _, e(255, 280), 1);
      if (Math.random() < 0.45) {
        var j = A({ id: "owl", dist: (L.dist || 40) * e(1.2, 1.8), pan: -(L.pan || 0) * 0.8, gain: L.gain });
        D = R(j, D + e(1.2, 2.4), e(320, 350), 0.9);
      }
      return D;
    }),
      (w.chuck = function (_, k) {
        for (var L = 6 + ((Math.random() * 7) | 0), D = e(1.05, 1.2), j = e(0.95, 1.05), ne = _, Y = 0; Y < L; Y++) {
          var U = _ + Y * D;
          (E(k, U, 0.04, {
            f: [
              [0, 900 * j],
              [1, 800 * j],
            ],
            a: [
              [0, 0],
              [0.3, 1],
              [1, 0],
            ],
            amp: 0.12,
          }),
            E(k, U + 0.12, 0.18, {
              f: [
                [0, 1100 * j],
                [0.6, 2500 * j],
                [1, 2300 * j],
              ],
              a: [
                [0, 0],
                [0.2, 1],
                [1, 0.6],
              ],
              harm: [[2, 0.08]],
              amp: 0.4,
            }),
            E(k, U + 0.31, 0.13, {
              f: [
                [0, 2350 * j],
                [1, 1500 * j],
              ],
              a: [
                [0, 0.6],
                [0.2, 1],
                [1, 0.4],
              ],
              harm: [[2, 0.08]],
              amp: 0.42,
            }),
            (ne = E(k, U + 0.45, 0.16, {
              f: [
                [0, 1500 * j],
                [1, 1100 * j],
              ],
              a: [
                [0, 0.4],
                [0.3, 0.8],
                [1, 0],
              ],
              harm: [[2, 0.06]],
              amp: 0.35,
            })));
        }
        return ne;
      }),
      (w.coyote = function (_, k) {
        for (var L = _, D = 3 + ((Math.random() * 2) | 0), j = 0; j < D; j++) {
          for (var ne = _ + e(0, 1.2), Y = e(0.85, 1.2), U = 2 + ((Math.random() * 5) | 0), me = 0; me < U; me++)
            (E(k, ne, 0.08, {
              f: [
                [0, 650 * Y],
                [1, 1250 * Y],
              ],
              a: [
                [0, 0],
                [0.2, 1],
                [1, 0],
              ],
              harm: [
                [2, 0.3],
                [3, 0.1],
              ],
              amp: 0.25,
            }),
              (ne += e(0.12, 0.22)));
          var K = e(1.2, 2.2);
          ((L = Math.max(
            L,
            E(k, ne, K, {
              f: [
                [0, 520 * Y],
                [0.3, 950 * Y],
                [0.7, 880 * Y],
                [1, 600 * Y],
              ],
              a: [
                [0, 0],
                [0.15, 1],
                [0.8, 0.8],
                [1, 0],
              ],
              harm: [
                [2, 0.28],
                [3, 0.1],
              ],
              vib: [5.5, 0.025],
              amp: 0.3,
            }),
          )),
            Math.random() < 0.6 &&
              (L = Math.max(
                L,
                E(k, ne + K + 0.2, e(0.8, 1.4), {
                  f: [
                    [0, 800 * Y],
                    [0.5, 1e3 * Y],
                    [1, 650 * Y],
                  ],
                  a: [
                    [0, 0],
                    [0.2, 1],
                    [1, 0],
                  ],
                  harm: [[2, 0.25]],
                  vib: [6, 0.03],
                  amp: 0.22,
                }),
              )));
        }
        return L;
      }),
      (w.deer = function (_, k) {
        var L = M(k, _, 0.4, {
          filt: [
            [
              "bandpass",
              [
                [0, 1500],
                [1, 700],
              ],
              1.1,
            ],
          ],
          a: [
            [0, 0],
            [0.04, 1],
            [0.3, 0.5],
            [1, 0],
          ],
          amp: 1,
        });
        Math.random() < 0.6 &&
          (L = M(k, _ + 0.6, 0.35, {
            filt: [
              [
                "bandpass",
                [
                  [0, 1300],
                  [1, 700],
                ],
                1.1,
              ],
            ],
            a: [
              [0, 0],
              [0.05, 1],
              [0.3, 0.4],
              [1, 0],
            ],
            amp: 0.6,
          }));
        for (var D = 4 + ((Math.random() * 3) | 0), j = 0; j < D; j++) {
          var ne = _ + 0.5 + j * 0.33,
            Y = 0.9 * Math.pow(0.75, j);
          (E(k, ne, 0.12, {
            f: [
              [0, 95],
              [1, 55],
            ],
            a: [
              [0, 0],
              [0.04, 1],
              [1, 0],
            ],
            amp: Y,
          }),
            (L = M(k, ne, 0.06, {
              filt: [["highpass", 2e3]],
              a: [
                [0, 1],
                [1, 0],
              ],
              amp: Y * 0.35,
            })));
        }
        return L;
      }),
      (w.armadillo = function (_, k) {
        for (var L = e(1.4, 2.2), D = 25 + ((Math.random() * 35) | 0), j = _, ne = 0; ne < D; ne++) {
          var Y = _ + Math.pow(Math.random(), 0.8) * L;
          j = Math.max(
            j,
            M(k, Y, e(0.003, 0.012), {
              filt: [["highpass", e(1800, 3200)]],
              a: [
                [0, 1],
                [1, 0],
              ],
              amp: 0.2 + 0.8 * Math.pow(Math.random(), 2),
            }),
          );
        }
        for (var U = 0; U < 3; U++)
          M(k, _ + e(0, L), 0.06, {
            buf: "pink",
            filt: [["bandpass", 1200, 1]],
            a: [
              [0, 0],
              [0.3, 1],
              [1, 0],
            ],
            amp: 0.3,
          });
        return j;
      }),
      (w.splash = function (_, k) {
        (M(k, _, 0.35, {
          filt: [
            [
              "lowpass",
              [
                [0, 4e3],
                [1, 800],
              ],
              0.7,
            ],
          ],
          a: [
            [0, 0],
            [0.03, 1],
            [0.4, 0.4],
            [1, 0],
          ],
          amp: 1,
        }),
          E(k, _ + 0.02, 0.12, {
            f: [
              [0, 260],
              [1, 140],
            ],
            a: [
              [0, 0],
              [0.1, 1],
              [1, 0],
            ],
            amp: 0.4,
          }));
        for (var L = _ + 0.4, D = 0; D < 7; D++)
          L = Math.max(
            L,
            E(k, _ + e(0.1, 0.6), 0.03, {
              f: [
                [0, e(1300, 2600)],
                [1, e(2600, 3800)],
              ],
              a: [
                [0, 0],
                [0.1, 1],
                [1, 0],
              ],
              amp: e(0.08, 0.2),
            }),
          );
        return L;
      }),
      (w.plop = function (_, k) {
        return (
          M(k, _, 0.09, {
            filt: [["lowpass", 1800, 0.7]],
            a: [
              [0, 0],
              [0.05, 1],
              [1, 0],
            ],
            amp: 0.6,
          }),
          E(k, _ + 0.01, 0.09, {
            f: [
              [0, 300],
              [1, 720],
            ],
            a: [
              [0, 0],
              [0.05, 1],
              [1, 0],
            ],
            amp: 0.5,
          })
        );
      }),
      (w.thunder = function (_, k, L) {
        var D = L.km != null ? L.km : (L.dist || 1500) / 1e3,
          j = _;
        D < 1.3 &&
          (j = M(k, _, 0.3, {
            filt: [["highpass", 900]],
            a: [
              [0, 0],
              [0.01, 1],
              [0.2, 0.3],
              [1, 0],
            ],
            amp: 1.2 * (1 - D / 1.3),
          }));
        for (
          var ne = e(4, 8) * (0.7 + 0.3 * Math.min(2, D)),
            Y = [
              [0, 0],
              [0.03, 0.6],
            ],
            U = 0.03;
          U < 0.85;
        )
          ((U += e(0.06, 0.18)), Y.push([Math.min(0.9, U), e(0.35, 1) * (1 - U * 0.75)]));
        return (
          Y.push([1, 0]),
          Math.max(
            j,
            M(k, _ + (D < 1.3 ? 0.08 : 0), ne, {
              buf: "brown",
              filt: [["lowpass", 150 + 900 * Math.exp(-D / 2.5), 0.7]],
              a: Y,
              jit: [9, 0.35],
              amp: 2.6 * Math.min(1.3, Math.pow(0.8 / Math.max(0.3, D), 0.8)),
            }),
          )
        );
      }),
      (g.R = w),
      (g.call = function (_, k) {
        if (((k = k || {}), !w[_])) return 0;
        var L = o[_] || [10, 30],
          D = k.dist != null ? k.dist : e(L[0], L[1]);
        if ((_ === "thunder" && (D = 8), S(_) <= 0 && !k.raw)) return 0;
        var j = A({ id: _, dist: D, pan: k.pan != null ? k.pan : e(-0.85, 0.85), gain: k.gain, raw: k.raw }),
          ne = h.currentTime + (k.when || 0) + 0.03,
          Y = w[_](ne, j, { dist: D, pan: k.pan, gain: k.gain, km: k.km });
        return (g.live.push({ id: _, end: Y }), Y - h.currentTime);
      }));
    function H(_) {
      var k = h.createBufferSource();
      return ((k.buffer = T[_]), (k.loop = !0), k.start(h.currentTime, Math.random() * 3), k);
    }
    function O(_, k, L) {
      var D = h.createBiquadFilter();
      return ((D.type = _), (D.frequency.value = k), (D.Q.value = L ?? 0.7), D);
    }
    function F(_) {
      var k = h.createGain();
      return ((k.gain.value = _ || 0), k);
    }
    function B(_, k, L) {
      _.setTargetAtTime(k, h.currentTime, L ?? 0.4);
    }
    var z = {};
    ((z.creek = function (_) {
      var k = A({ id: "creek", dist: 6, pan: -0.35, raw: !0 }),
        L = A({ id: "creek", dist: 6, pan: 0.35, raw: !0 });
      ((_.mix = F(0)), _.mix.connect(k));
      var D = F(0);
      ((_.mix2 = D), D.connect(L));
      var j = H("pink"),
        ne = H("white"),
        Y = H("brown");
      ((_.bands = [
        [O("bandpass", 450, 0.8), 0.9, j, _.mix],
        [O("bandpass", 1300, 1.1), 0.6, j, D],
        [O("bandpass", 700, 0.9), 0.6, j, D],
        [O("highpass", 3500), 0.12, ne, _.mix],
      ].map(function (me) {
        var K = F(me[1]);
        return (
          me[2].connect(me[0]),
          me[0].connect(K),
          K.connect(me[3]),
          { f: me[0], g: K, base: me[1], fc: me[0].frequency.value }
        );
      })),
        (_.rush = F(0)));
      var U = O("lowpass", 320, 0.7);
      (Y.connect(U),
        U.connect(_.rush),
        _.rush.connect(_.mix),
        _.rush.connect(D),
        (_.next = 0),
        (_.bt = h.currentTime),
        (_.update = function () {
          var me = h.currentTime,
            K = _.lvl,
            se = _.params.flow == null ? 0.3 : _.params.flow,
            ce = S("creek");
          if (
            (B(_.mix.gain, K * ce * 0.55, 0.6),
            B(D.gain, K * ce * 0.55, 0.6),
            B(_.rush.gain, 1.6 * Math.max(0, se - 0.4), 1),
            me >= _.next &&
              ((_.next = me + e(0.25, 0.6)),
              _.bands.forEach(function (I) {
                // the noise under the drops comes up only with the flow: on low water it would be plain static
                (B(I.g.gain, I.base * e(0.55, 1.05) * (I.fc > 3e3 ? 0.25 * se : 1) * (0.12 + 0.88 * Math.min(1, Math.max(0, (se - 0.3) / 0.5))), 0.3),
                  B(I.f.frequency, I.fc * e(0.85, 1.15) * (1 + 0.3 * se), 0.4));
              })),
            K * ce < 0.01)
          ) {
            _.bt = me;
            return;
          }
          var ge = 6 + 26 * se;
          for (_.bt < me && (_.bt = me); _.bt < me + 0.25;) {
            _.bt += -Math.log(1 - Math.random()) / ge;
            var re = e(350, 1400) * (0.9 + 0.4 * se);
            E(Math.random() < 0.5 ? _.mix : D, _.bt, e(0.015, 0.05), {
              f: [
                [0, re],
                [1, re * e(1.4, 2.4)],
              ],
              a: [
                [0, 0],
                [0.08, 1],
                [1, 0],
              ],
              amp: e(0.03, 0.14),
            });
          }
        }));
    }),
      (z.wind = function (_) {
        var k = A({ id: "wind", dist: 10, pan: 0, raw: !0 });
        ((_.mix = F(0)), _.mix.connect(k));
        var L = H("pink"),
          D = H("white");
        ((_.bp = O("bandpass", 700, 0.6)), (_.body = F(0)), L.connect(_.bp), _.bp.connect(_.body), _.body.connect(_.mix));
        var j = O("highpass", 2600);
        ((_.leaves = F(0)),
          D.connect(j),
          j.connect(_.leaves),
          _.leaves.connect(_.mix),
          (_.next = 0),
          (_.gust = 0.5),
          (_.update = function () {
            var ne = h.currentTime,
              Y = _.params.strength == null ? 0.3 : _.params.strength;
            if ((B(_.mix.gain, _.lvl * S("wind"), 0.8), ne >= _.next)) {
              ((_.next = ne + e(0.8, 3)), (_.gust = t(e(0.3, 1.3) * (0.4 + 0.6 * Y), 0.05, 1.4)));
              var U = e(0.5, 1.4);
              (B(_.body.gain, (0.25 + 0.35 * Y) * _.gust, U),
                B(_.leaves.gain, 0.22 * Math.pow(_.gust, 1.6) * (0.3 + 0.5 * Y), U),
                B(_.bp.frequency, 450 + 700 * _.gust * (0.5 + 0.5 * Y), U));
            }
          }));
      }),
      (z.rain = function (_) {
        var k = A({ id: "rain", dist: 5, pan: 0, raw: !0 });
        ((_.mix = F(0)), _.mix.connect(k));
        var L = H("white"),
          D = H("pink"),
          j = O("bandpass", 3200, 0.5),
          ne = O("lowpass", 900),
          Y = F(0.5),
          U = F(0.7);
        (L.connect(j),
          j.connect(Y),
          Y.connect(_.mix),
          D.connect(ne),
          ne.connect(U),
          U.connect(_.mix),
          (_.bt = h.currentTime),
          (_.update = function () {
            var me = h.currentTime,
              K = _.params.intensity == null ? 1 : _.params.intensity,
              se = S("rain");
            if ((B(_.mix.gain, _.lvl * se * (0.3 + 0.7 * K), 0.8), _.lvl * se < 0.01)) {
              _.bt = me;
              return;
            }
            var ce = 20 + 90 * K;
            for (_.bt < me && (_.bt = me); _.bt < me + 0.25;) {
              _.bt += -Math.log(1 - Math.random()) / ce;
              var ge = Math.random() < 0.15;
              E(_.mix, _.bt, ge ? 0.03 : e(0.006, 0.014), {
                f: ge
                  ? [
                      [0, e(1200, 2400)],
                      [1, e(900, 1600)],
                    ]
                  : e(2500, 6e3),
                a: [
                  [0, 1],
                  [1, 0],
                ],
                amp: ge ? e(0.05, 0.12) : e(0.02, 0.07),
              });
            }
          }));
      }),
      (z.falls = function (_) {
        var k = A({ id: "falls", dist: 20, pan: 0.2, raw: !0 });
        ((_.mix = F(0)), _.mix.connect(k));
        var L = H("brown"),
          D = H("white"),
          j = O("lowpass", 500),
          ne = O("bandpass", 1800, 0.4),
          Y = F(1.2),
          U = F(0.35);
        (L.connect(j),
          j.connect(Y),
          Y.connect(_.mix),
          D.connect(ne),
          ne.connect(U),
          U.connect(_.mix),
          (_.update = function () {
            B(_.mix.gain, _.lvl * S("falls"), 0.8);
          }));
      }),
      (z.fire = function (_) {
        var k = A({ id: "fire", dist: 3, pan: -0.15, raw: !0 });
        ((_.mix = F(0)), _.mix.connect(k));
        var L = H("brown"),
          D = H("white"),
          j = O("lowpass", 250),
          ne = O("bandpass", 2500, 0.7),
          Y = F(0.9),
          U = F(0.05);
        (L.connect(j),
          j.connect(Y),
          Y.connect(_.mix),
          D.connect(ne),
          ne.connect(U),
          U.connect(_.mix),
          (_.bt = h.currentTime),
          (_.update = function () {
            var me = h.currentTime,
              K = S("fire");
            if ((B(_.mix.gain, _.lvl * K, 0.5), _.lvl * K < 0.01)) {
              _.bt = me;
              return;
            }
            for (_.bt < me && (_.bt = me); _.bt < me + 0.25;)
              ((_.bt += -Math.log(1 - Math.random()) / 9),
                Math.random() < 0.06
                  ? (E(_.mix, _.bt, 0.05, {
                      f: e(700, 1400),
                      a: [
                        [0, 1],
                        [1, 0],
                      ],
                      amp: 0.25,
                    }),
                    M(_.mix, _.bt, 0.03, {
                      filt: [["highpass", 1200]],
                      a: [
                        [0, 1],
                        [1, 0],
                      ],
                      amp: 0.8,
                    }))
                  : M(_.mix, _.bt, e(0.004, 0.012), {
                      filt: [["highpass", 1500]],
                      a: [
                        [0, 1],
                        [1, 0],
                      ],
                      amp: 0.15 + 0.6 * Math.pow(Math.random(), 3),
                    }));
          }));
      }),
      (z.crickets = function (_) {
        _.bugs = [];
        for (var k = 0; k < 7; k++) {
          var L = k < 2 ? e(5, 12) : e(12, 45),
            D = A({ id: "crickets", dist: L, pan: e(-0.9, 0.9), raw: !0 }),
            j = h.createOscillator(),
            ne = h.createOscillator(),
            Y = F(0),
            U = F(0.05);
          ((j.frequency.value = e(4300, 4900)),
            (ne.frequency.value = j.frequency.value * 2),
            j.connect(Y),
            ne.connect(U),
            U.connect(Y));
          var me = F(0);
          (Y.connect(me),
            me.connect(D),
            j.start(),
            ne.start(),
            _.bugs.push({ g: Y, mix: me, per: e(0.38, 0.62), next: h.currentTime + e(0, 0.6), rest: 0, on: k < 4 }));
        }
        _.update = function () {
          var K = h.currentTime,
            se = _.params.density == null ? 1 : _.params.density,
            ce = S("crickets"),
            ge = _.lvl * ce;
          _.bugs.forEach(function (re, I) {
            var C = I < Math.round(2 + 5 * se);
            if ((B(re.mix.gain, C ? ge * 0.5 : 0, 0.8), ge < 0.01 || !C)) {
              re.next = Math.max(re.next, K);
              return;
            }
            for (; re.next < K + 0.3;) {
              if ((re.next < K && (re.next = K), Math.random() < 0.02)) {
                re.next += e(2, 7);
                continue;
              }
              for (var X = 0; X < 3; X++) {
                var ie = re.next + X * 0.028;
                (re.g.gain.setValueAtTime(0, ie),
                  re.g.gain.linearRampToValueAtTime(1, ie + 0.003),
                  re.g.gain.setValueAtTime(1, ie + 0.012),
                  re.g.gain.linearRampToValueAtTime(0, ie + 0.015));
              }
              re.next += re.per * e(0.97, 1.03);
            }
          });
        };
      }),
      (z.katydids = function (_) {
        _.bugs = [];
        for (var k = 0; k < 3; k++) {
          var L = A({ id: "katydids", dist: e(15, 35), pan: [-0.7, 0.6, 0.05][k], raw: !0 }),
            D = H("white"),
            j = O("bandpass", e(5500, 7800), 3),
            ne = F(0),
            Y = F(0);
          (D.connect(j),
            j.connect(ne),
            ne.connect(Y),
            Y.connect(L),
            _.bugs.push({ g: ne, mix: Y, next: h.currentTime + 0.3 + k * 0.45, per: e(1.1, 1.5) }));
        }
        _.update = function () {
          var U = h.currentTime,
            me = _.lvl * S("katydids");
          _.bugs.forEach(function (K, se) {
            if ((B(K.mix.gain, se < 2 || (_.params.density || 0.6) > 0.7 ? me * 1.2 : 0, 0.8), me < 0.01)) {
              K.next = Math.max(K.next, U);
              return;
            }
            for (; K.next < U + 0.4;) {
              K.next < U && (K.next = U);
              for (var ce = Math.random() < 0.6 ? 3 : 2, ge = 0; ge < ce; ge++)
                for (var re = 0; re < 7; re++) {
                  var I = K.next + ge * 0.14 + re * 0.011;
                  (K.g.gain.setValueAtTime(0, I),
                    K.g.gain.linearRampToValueAtTime(1, I + 0.002),
                    K.g.gain.linearRampToValueAtTime(0, I + 0.007));
                }
              K.next += K.per * e(0.95, 1.08);
            }
          });
        };
      }),
      (g.bed = function (_) {
        if (g.beds[_]) return g.beds[_];
        var k = { id: _, lvl: 0, params: {} };
        return (
          z[_](k),
          (k.set = function (L, D) {
            if (((k.lvl = Math.max(0, L || 0)), D)) for (var j in D) k.params[j] = D[j];
            return (k.update(), k);
          }),
          (g.beds[_] = k),
          k
        );
      }),
      (g.tick = function () {
        for (var _ in g.beds) g.beds[_].update();
        var k = h.currentTime;
        g.live = g.live.filter(function (L) {
          return L.end > k;
        });
      }),
      (g.stopAll = function () {
        for (var _ in g.beds) g.beds[_].set(0);
      }));
    function q(_) {
      return {
        dawn: _ > 5.2 && _ < 9 ? Math.min(1, (_ - 5.2) / 0.6) * Math.min(1, (9 - _) / 1.2) : 0,
        day: _ >= 8 && _ < 18 ? Math.min(1, (_ - 8) / 1) * Math.min(1, (18 - _) / 1) : 0,
        dusk: _ > 17.3 && _ < 21.2 ? Math.min(1, (_ - 17.3) / 0.8) * Math.min(1, (21.2 - _) / 0.8) : 0,
        night: _ >= 20.4 || _ < 5.6 ? 1 : 0,
        hot: _ > 10.5 && _ < 18.5 ? Math.min(1, (_ - 10.5) / 1.5) * Math.min(1, (18.5 - _) / 1) : 0,
      };
    }
    var W = {
        cardinal: function (_) {
          return 2.6 * _.dawn + 1.1 * _.day + 0.8 * _.dusk;
        },
        wren: function (_) {
          return 2 * _.dawn + 0.9 * _.day + 0.6 * _.dusk;
        },
        chickadee: function (_) {
          return 1.4 * _.dawn + 0.9 * _.day + 0.4 * _.dusk;
        },
        dove: function (_) {
          return 1.2 * _.dawn + 0.6 * _.day + 1 * _.dusk;
        },
        swallows: function (_, k) {
          return 0.45 * _.day * (k.water < 40 ? 1 : 0.4);
        },
        roadrunner: function (_) {
          return 0.15 * (_.dawn + _.day);
        },
        teal: function (_, k) {
          return (k.pond < 45 || k.spring < 30 ? 0.8 : 0) * (_.dawn + _.day * 0.6 + _.dusk * 0.5);
        },
        heron: function (_, k) {
          return k.water < 30 ? 0.08 * (_.dawn + _.day) : 0;
        },
        hawk: function (_) {
          return 0.07 * _.day;
        },
        cicada: function (_) {
          return 3.2 * _.hot;
        },
        cricketfrog: function (_, k) {
          return k.water < 30 ? 0.5 * _.day + 1.6 * _.dusk + 0.9 * _.night : 0;
        },
        treefrog: function (_, k) {
          return (k.water < 50 ? 1 : 0.35) * (1.2 * _.dusk + 1 * _.night) * (1 + 1.5 * (k.wet || 0));
        },
        leopard: function (_, k) {
          return k.water < 18 ? 0.6 * (_.day + _.dawn) : 0;
        },
        bullfrog: function (_, k) {
          return k.pond < 60 ? 0.5 * _.dusk + 0.9 * _.night : 0;
        },
        owl: function (_) {
          return 0.15 * _.dusk + 0.35 * _.night;
        },
        chuck: function (_, k) {
          var L = k.hour;
          return (L > 20.3 && L < 23.6) || (L > 3.8 && L < 5.6) ? 0.3 : 0;
        },
        coyote: function (_) {
          return 0.06 * _.night;
        },
      },
      Q = {
        cardinal: "bird",
        wren: "bird",
        chickadee: "bird",
        dove: "bird",
        swallows: "bird",
        roadrunner: "bird",
        teal: "bird",
        heron: "bird",
        hawk: "bird",
        owl: "night",
        chuck: "night",
        coyote: "night",
        cricketfrog: "frog",
        treefrog: "frog",
        leopard: "frog",
        bullfrog: "frog",
        cicada: "bug",
      },
      J = { bird: 2, night: 1, frog: 2, bug: 2 },
      te = { t: {}, until: {}, state: null };
    ((te.update = function (_, k) {
      ((k = k || {}), (te.state = k));
      var L = (((k.hour == null ? 12 : k.hour) % 24) + 24) % 24,
        D = q(L),
        j = k.storm || 0,
        ne = 1 - Math.min(1, j * 1.5),
        Y = 1 - (k.quiet || 0) * 0.7,
        U = k.water == null ? 30 : k.water;
      if (
        (g
          .bed("creek")
          .set(Y * (0.05 + 0.95 * Math.pow(t(1 - U / 26, 0, 1), 1.5)), { flow: Math.max(k.flood || 0, 0.25 + 0.2 * j) }),
        g.mix.wind > 0 && g
          .bed("wind")
          .set(Y * (0.5 + 0.5 * j) * (k.cave ? 0.3 : 1), {
            strength: Math.max(j, 0.15 + 0.15 * D.dusk + 0.1 * D.day - 0.05 * D.night),
          }),
        g.bed("rain").set(j > 0.02 ? Math.min(1, j * 1.2) : 0, { intensity: j }),
        g
          .bed("falls")
          .set(
            k.falls != null && k.falls < 120
              ? Y * Math.min(1, 20 / Math.max(10, k.falls)) * (k.fallsOn == null ? 1 : k.fallsOn)
              : 0,
          ),
        g.bed("fire").set(k.fire || 0),
        g
          .bed("crickets")
          .set(Y * ne * Math.max(D.night, D.dusk * 0.7) * (k.cave ? 0.25 : 1), { density: 0.4 + 0.6 * D.night }),
        g.bed("katydids").set(Y * ne * (L >= 20.8 || L < 4.6 ? 1 : 0) * (k.cave ? 0.2 : 1), { density: 0.6 }),
        g.tick(),
        !(k.cave || k.quiet >= 1))
      ) {
        var me = h.currentTime,
          K = {};
        g.live.forEach(function (re) {
          var I = Q[re.id];
          I && (K[I] = (K[I] || 0) + 1);
        });
        for (var se in W) {
          var ce = W[se](D, k) * ne * Y;
          if (ce <= 0) {
            te.t[se] = null;
            continue;
          }
          if ((te.t[se] == null && (te.t[se] = me + ((-Math.log(1 - Math.random()) * 60) / ce) * 0.5), !(me < te.t[se]))) {
            te.t[se] = me + (-Math.log(1 - Math.random()) * 60) / ce;
            var ge = Q[se];
            (ge && (K[ge] || 0) >= J[ge]) || (g.call(se), ge && (K[ge] = (K[ge] || 0) + 1));
          }
        }
      }
    }),
      (g.amb = te));
    function be(_, k, L, D, j, ne) {
      var Y = h.createOscillator(),
        U = h.createGain(),
        me = h.currentTime + k;
      if (
        ((Y.type = j || "sine"),
        (Y.frequency.value = _),
        U.gain.setValueAtTime(1e-4, me),
        U.gain.exponentialRampToValueAtTime(D, me + 0.02),
        U.gain.exponentialRampToValueAtTime(1e-4, me + L),
        Y.connect(U),
        ne != null && h.createStereoPanner)
      ) {
        var K = h.createStereoPanner();
        ((K.pan.value = ne), U.connect(K), K.connect(y));
      } else U.connect(y);
      (Y.start(me), Y.stop(me + L + 0.05));
    }
    function G(_, k, L) {
      for (
        var D = Math.round(h.sampleRate * _), j = h.createBuffer(1, D, h.sampleRate), ne = j.getChannelData(0), Y = 0;
        Y < D;
        Y++
      )
        ne[Y] = (Math.random() * 2 - 1) * Math.pow(1 - Y / D, 2);
      var U = h.createBufferSource();
      U.buffer = j;
      var me = h.createBiquadFilter();
      ((me.type = "lowpass"), (me.frequency.value = k));
      var K = h.createGain();
      ((K.gain.value = L), U.connect(me), me.connect(K), K.connect(y), U.start());
    }
    function V(_, k, L, D, j, ne, Y) {
      var U = h.createOscillator(),
        me = h.createGain(),
        K = h.currentTime + L;
      if (
        ((U.type = Y || "sine"),
        U.frequency.setValueAtTime(_, K),
        U.frequency.exponentialRampToValueAtTime(k, K + D),
        me.gain.setValueAtTime(1e-4, K),
        me.gain.exponentialRampToValueAtTime(j, K + Math.min(0.03, D * 0.3)),
        me.gain.exponentialRampToValueAtTime(1e-4, K + D),
        U.connect(me),
        h.createStereoPanner)
      ) {
        var se = h.createStereoPanner();
        ((se.pan.value = ne || 0), me.connect(se), se.connect(y));
      } else me.connect(y);
      (U.start(K), U.stop(K + D + 0.05));
    }
    var oe = {
      cardinal: function (_, k) {
        for (var L = 3 + ((Math.random() * 3) | 0), D = 0; D < L; D++) V(4200, 2100, D * 0.32, 0.24, _, k);
        return L * 0.32;
      },
      wren: function (_, k) {
        for (var L = 0; L < 3; L++)
          (V(3400, 4100, L * 0.42, 0.11, _, k),
            V(4300, 3e3, L * 0.42 + 0.13, 0.13, _, k),
            V(2900, 3300, L * 0.42 + 0.27, 0.1, _ * 0.8, k));
        return 1.3;
      },
      chickadee: function (_, k) {
        return (V(3950, 3900, 0, 0.32, _, k), V(3450, 3400, 0.4, 0.38, _ * 0.9, k), 0.8);
      },
      dove: function (_, k) {
        return (
          V(520, 600, 0, 0.42, _, k, "triangle"),
          V(620, 540, 0.5, 0.5, _ * 1.1, k, "triangle"),
          [1.25, 1.85, 2.45].forEach(function (L) {
            V(540, 500, L, 0.45, _ * 0.9, k, "triangle");
          }),
          2.9
        );
      },
      crickets: function (_, k) {
        for (var L = 0; L < 4; L++) for (var D = 0; D < 3; D++) V(4600, 4600, L * 0.55 + D * 0.045, 0.03, _, k, "square");
        return 2.2;
      },
      treefrog: function (_, k) {
        for (var L = 0; L < 2; L++) V(1700, 1500, L * 0.7, 0.18, _, k, "sawtooth");
        return 0.9;
      },
      owl: function () {
        var _ = 0.05 * Math.max(0.25, 0.33333333333333337);
        return (
          [
            [0, 0.3],
            [0.45, 0.22],
            [0.75, 0.55],
            [1.5, 0.35],
            [2, 0.35],
          ].forEach(function (k) {
            V(330, 300, k[0], k[1], _, 0.3, "triangle");
          }),
          2.4
        );
      },
      thunder: function () {
        return (G(2.2, 160, 0.5), G(0.5, 700, 0.12), 2.2);
      },
    };
    function le(_) {
      for (
        var k = h.sampleRate * 3, L = h.createBuffer(1, k, h.sampleRate), D = L.getChannelData(0), j = 0, ne = 0;
        ne < k;
        ne++
      ) {
        var Y = Math.random() * 2 - 1;
        _ === "creek" ? ((j = (j + 0.02 * Y) / 1.02), (D[ne] = j * 3.5)) : (D[ne] = Y);
      }
      var U = h.createBufferSource();
      ((U.buffer = L), (U.loop = !0));
      var me = h.createBiquadFilter();
      _ === "creek"
        ? ((me.type = "bandpass"), (me.frequency.value = 900), (me.Q.value = 0.6))
        : ((me.type = "lowpass"), (me.frequency.value = 2200));
      var K = h.createGain(),
        se = h.currentTime,
        ce = _ === "creek" ? 0.02 + 0.07 * 0.6 * 0.6 : 0.16;
      return (
        K.gain.setValueAtTime(0, se),
        K.gain.linearRampToValueAtTime(ce, se + 0.5),
        K.gain.setValueAtTime(ce, se + 7.5),
        K.gain.linearRampToValueAtTime(0, se + 8),
        U.connect(me),
        me.connect(K),
        K.connect(y),
        U.start(se),
        U.stop(se + 8.1),
        8
      );
    }
    return (
      (g.legacy = function (_) {
        var k = 0.012 + Math.random() * 0.01,
          L = Math.random() * 1.6 - 0.8;
        return _ === "creek" || _ === "rain"
          ? le(_)
          : _ === "crickets"
            ? oe.crickets(k * 0.45, L)
            : _ === "treefrog"
              ? oe.treefrog(k * 0.5, L)
              : _ === "dove"
                ? oe.dove(k * 1.3, L)
                : oe[_]
                  ? oe[_](k, L)
                  : 0;
      }),
      (g.hasLegacy = function (_) {
        return _ === "creek" || _ === "rain" || !!oe[_];
      }),
      (g.settingsText = function () {
        var _ = [];
        return (
          a.forEach(function (k) {
            var L = g.user[k.id];
            if (L) {
              var D = L.on == null ? !k.off : L.on,
                j = Math.round((L.gain == null ? 1 : L.gain) * 100);
              (D !== !k.off && _.push(k.id + " " + (D ? "on" : "off")), D && j !== 100 && _.push(k.id + " " + j));
            }
          }),
          "WWB sounds: " + (_.length ? _.join(", ") : "all as they are")
        );
      }),
      g
    );
  }
  i.PKNature = { make: p, META: a, LEVEL: s, RANGE: o };
})(typeof window < "u" ? window : Nm);
