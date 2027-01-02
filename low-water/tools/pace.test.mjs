// node tools/pace.test.mjs : frame times from simulated screens and machines against src/pace.js
import { Pace } from "../src/pace.js";
let bad = 0;
const ok = (n, g, m) => { console.log(`${g ? "pass" : "FAIL"}  pace: ${n}  [${m}]`); bad += !g; };
// gpu(res) and cpu give the cost of a frame in ms; the screen shows it at the next refresh
function run({ hz, gpu, cpu = 2, secs = 180, cap = 0, start = 1, pause }) {
  const p = new Pace(); p.res = start;
  let t = 1000, n = 0, seed = 1, sharp = 0; const log = [], tick = 1000 / hz, rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  while (t < 1000 + secs * 1000) {
    const cost = Math.max(cpu, gpu(p.res, t)) * (0.94 + 0.12 * rnd());
    let d = Math.ceil(Math.max(cost, cap) / tick - 0.02) * tick;
    if (pause && n % pause[0] === pause[0] - 1) d += pause[1];
    t += d; n++;
    if (p.tick(t)) log.push([((t - 1000) / 1000).toFixed(0), +p.res.toFixed(2)]);
    sharp += p.res * d;
  }
  return { res: p.res, changes: log.length, mean: sharp / secs / 1000, log: log.slice(0, 12).map((a) => a.join("s>")).join(" ") };
}
const k = (full) => (r) => 1.5 + full * r * r;
let r;
r = run({ hz: 60, gpu: k(9) }); ok("60 Hz, quick machine stays sharp", r.res === 1 && !r.changes, r.log);
r = run({ hz: 120, gpu: k(5) }); ok("120 Hz, quick machine stays sharp", r.res === 1 && !r.changes, r.log);
r = run({ hz: 120, gpu: k(13) }); ok("120 Hz screen at 60 fps is good enough", r.res === 1 && !r.changes, r.log);
r = run({ hz: 60, gpu: k(21) }); ok("60 Hz, a third too slow: settles, few changes", r.res < 1 && r.res > 0.7 && r.changes <= 8, r.changes + " changes " + r.log);
r = run({ hz: 60, gpu: k(50), secs: 300 }); ok("60 Hz, far too slow: goes down to where it runs", r.res <= 0.56 && r.changes <= 12, r.changes + " changes " + r.log);
r = run({ hz: 60, gpu: k(5), cap: 33 }); ok("screen held at 30 fps (low power mode): picture stays sharp", r.mean > 0.95 && r.changes <= 10, r.changes + " changes, mean " + r.mean.toFixed(2) + " " + r.log);
r = run({ hz: 60, gpu: k(5), cpu: 34 }); ok("processor-bound at 30 fps: picture stays sharp", r.mean > 0.95, r.changes + " changes, mean " + r.mean.toFixed(2));
r = run({ hz: 60, gpu: k(8), pause: [200, 5000] }); ok("long pauses change nothing", r.res === 1 && !r.changes, r.log);
r = run({ hz: 60, gpu: k(8), pause: [90, 180] }); ok("a hitch every 1.5 s changes nothing", r.res === 1 && !r.changes, r.log);
r = run({ hz: 60, gpu: (q, t) => (t < 16000 ? k(40)(q) : k(7)(q)), secs: 200 }); ok("slow start, then quick: gets back to full", r.res === 1, r.changes + " changes " + r.log);
r = run({ hz: 60, gpu: (q, t) => (Math.floor(t / 20000) % 2 ? k(24)(q) : k(11)(q)), secs: 600 }); ok("heavy and light places in turn: no flutter", r.changes <= 20, r.changes + " changes in 10 min " + r.log);
r = run({ hz: 90, gpu: k(19), secs: 300 }); ok("90 Hz, slightly slow", r.changes <= 6, r.changes + " " + r.log);
console.log(bad ? bad + " FAILED" : "all passed"); process.exit(bad ? 1 : 0);
