export type Point = { x: number; y: number };
type Sample = Point & { s: number };

function spline(a: number, b: number, c: number, d: number, t: number) {
  return b + t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))) / 2;
}

export class Track {
  readonly samples: Sample[];
  readonly length: number;
  private readonly entry: Point;

  constructor(points: readonly Point[]) {
    const samples = [{ ...points[0], s: 0 }];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[Math.max(0, i - 1)];
      const b = points[i];
      const c = points[i + 1];
      const d = points[Math.min(i + 2, points.length - 1)];
      for (let n = 1; n <= 80; n++) {
        const x = spline(a.x, b.x, c.x, d.x, n / 80);
        const y = spline(a.y, b.y, c.y, d.y, n / 80);
        const prev = samples[samples.length - 1];
        samples.push({ x, y, s: prev.s + Math.hypot(x - prev.x, y - prev.y) });
      }
    }
    this.samples = samples;
    this.length = samples[samples.length - 1].s;
    this.entry = {
      x: (samples[1].x - samples[0].x) / samples[1].s,
      y: (samples[1].y - samples[0].y) / samples[1].s,
    };
  }

  at(s: number): Point {
    if (s < 0) return { x: this.samples[0].x + s * this.entry.x, y: this.samples[0].y + s * this.entry.y };
    let lo = 0;
    let hi = this.samples.length - 1;
    if (s >= this.length) return this.samples[hi];
    while (hi - lo > 1) {
      const mid = (hi + lo) >> 1;
      if (this.samples[mid].s < s) lo = mid;
      else hi = mid;
    }
    const a = this.samples[lo];
    const b = this.samples[hi];
    const t = (s - a.s) / (b.s - a.s);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
}

export const jungleTrack = new Track([
  { x: -42, y: 223 }, { x: 161, y: 220 }, { x: 353, y: 173 },
  { x: 617, y: 195 }, { x: 860, y: 170 }, { x: 1100, y: 210 },
  { x: 1183, y: 390 }, { x: 1070, y: 552 }, { x: 824, y: 562 },
  { x: 584, y: 616 }, { x: 289, y: 585 }, { x: 155, y: 463 },
  { x: 251, y: 350 }, { x: 407, y: 381 },
]);
