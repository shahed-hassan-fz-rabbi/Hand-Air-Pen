import type { CanvasPoint } from "@/lib/coordinates";

function alpha(cutoff: number, dt: number): number {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

class LowPass {
  value: number | null = null;

  filter(value: number, smoothing: number) {
    this.value = this.value === null ? value : smoothing * value + (1 - smoothing) * this.value;
    return this.value;
  }

  reset() { this.value = null; }
}

/** Local adaptive low-pass filter matching the desktop Air Pen defaults. */
export class OneEuroFilter2D {
  private readonly x = new LowPass();
  private readonly y = new LowPass();
  private readonly dx = new LowPass();
  private readonly dy = new LowPass();
  private previous: CanvasPoint | null = null;
  private time: number | null = null;

  constructor(private readonly minCutoff = 1.4, private readonly beta = 0.035, private readonly derivativeCutoff = 1.0) {}

  reset() {
    this.x.reset(); this.y.reset(); this.dx.reset(); this.dy.reset();
    this.previous = null; this.time = null;
  }

  filter(point: CanvasPoint, timestamp: number): CanvasPoint {
    if (this.time !== null && timestamp <= this.time) timestamp = this.time + 1e-6;
    if (this.time === null || this.previous === null) {
      this.time = timestamp;
      this.previous = point;
      this.x.value = point.x;
      this.y.value = point.y;
      return { ...point };
    }
    const dt = timestamp - this.time;
    const dx = this.dx.filter((point.x - this.previous.x) / dt, alpha(this.derivativeCutoff, dt));
    const dy = this.dy.filter((point.y - this.previous.y) / dt, alpha(this.derivativeCutoff, dt));
    const cutoff = this.minCutoff + this.beta * Math.hypot(dx, dy);
    const result = {
      x: this.x.filter(point.x, alpha(cutoff, dt)),
      y: this.y.filter(point.y, alpha(cutoff, dt)),
    };
    this.time = timestamp;
    this.previous = { ...point };
    return result;
  }
}
