// Keeps the frame rate up: lowers the drawing resolution when frames run long and raises it again when there is room.
// pace.tick(now) -> true when `res` (share of the full resolution per axis) has changed. Times in milliseconds.
const DOWN = 0.86, LEAST = 0.5, WAIT = 12000, REST = 60000;
export class Pace {
  constructor() {
    this.res = 1; this.mean = 16; this.last = 0;
    this.slow = this.fast = this.still = 0;    // time spent slow, fast, and since the last change
    this.wait = WAIT; this.up = 0;             // how long it has to run well before the next step up, and when the last one was
    this.was = 0; this.steps = 0; this.from = 1; // a try: frame time before it, steps down so far, and the size it began at
    this.free = 0; this.rest = REST;           // no steps down before this time; how long that lasts after the next useless try
  }
  set(res) { this.res = Math.min(1, Math.max(LEAST, res)); this.slow = this.fast = this.still = 0; return true; }
  tick(now) {
    const d = now - this.last;
    this.last = now;
    if (!(d > 0) || d > 250) { this.slow = 0; return false; } // a pause, a hidden tab or a single hitch says nothing about speed
    this.mean += (Math.min(d, this.mean * 2.5) - this.mean) * (1 - Math.exp(-d / 400));
    this.still += d;
    if (this.still < 1200) return false; // let the new size settle first
    if (this.was && this.mean < this.was * 0.87) { this.was = this.steps = 0; this.rest = REST; } // it helped
    if (this.was && (this.steps > 3 || this.res <= LEAST)) {
      // drawing far fewer pixels did not help: the browser or the processor sets the pace (30 fps in a phone's
      // low power mode, say), so keep the picture sharp
      this.was = this.steps = 0; this.free = now + this.rest; this.rest = Math.min(960000, this.rest * 2);
      return this.set(this.from);
    }
    if (this.mean > 24) { this.slow += d; this.fast = 0; } else if (this.mean < 17.6) { this.fast += d; this.slow = 0; } else this.slow = this.fast = 0;
    if (this.slow > 600 && this.res > LEAST && now > this.free) {
      if (this.up && now - this.up < 15000) this.wait = Math.min(300000, this.wait * 2.5); // the last step up was one too many
      this.up = 0;
      if (!this.was) { this.was = this.mean; this.from = this.res; }
      this.steps++;
      return this.set(this.res * DOWN);
    }
    if (this.up && now - this.up > 15000) { this.wait = WAIT; this.up = 0; }
    if (this.res < 1 && this.fast > this.wait) { this.up = now; this.was = this.steps = 0; return this.set(this.res / DOWN); }
    return false;
  }
}
