import { jungleTrack, type Point, type Track } from './path';

export type Color = 'rose' | 'lime' | 'sky' | 'gold';
export type Special = 'shard' | 'accident';
export const specials = {
  shard: { name: 'Super Shard', color: 'sky' },
  accident: { name: 'Accidental Explosion', color: 'gold' },
} as const;
export const silverTime = 28;
const colors: Color[] = ['rose', 'lime', 'sky', 'gold'];
export const tuning = {
  width: 1280, height: 720, radius: 18, spacing: 38, projectileSpeed: 850,
  chainSpeed: 55, cooldown: 0.160, catchUpSpeed: 240, insertionSpeed: 380, step: 1 / 60,
  matchSlowdown: .5, matchReverse: -.35, matchWindow: 1.25,
};
export const shooter = { x: 640, y: 369 };
const muzzle = 25;
type Bubble = { id: number; color: Color; s: number };
type Shot = Point & { color: Color; vx: number; vy: number; special: Special | null };
type Insertion = { id: number; ahead: boolean; color: Color };
type Lane = {
  track: Track; chain: Bubble[]; pending: Insertion[];
  matchMotion?: { until: number; speedScale: number };
};
export type LaneStart = { track: Track; sequence: readonly Color[]; head: number };
type RoundOptions = { second?: LaneStart; speed?: number; starTime?: number; pickups?: number; seed?: number };
export type Pickup = Point & { id: number; kind: Special; age: number };
export const pickupRules = { radius: 24, first: 3, every: 7, life: 13 };
export type Status = 'playing' | 'won' | 'lost';
export type GameEvent =
  | { kind: 'shot'; at: Point; angle: number; color: Color; special: Special | null }
  | { kind: 'hit'; at: Point; color: Color }
  | { kind: 'pop'; points: Point[]; color: Color; depth: number; special?: Special }
  | { kind: 'pickup'; at: Point; special: Special }
  | { kind: 'swap' | 'danger' | 'won' | 'lost' };

export function burstPower(popped: number, depth: number, special?: Special) {
  return Math.min(3.2, 1 + Math.max(0, popped - 3) * .19 + (depth - 1) * .48 + (special === 'accident' ? .85 : 0));
}

// Relative motion reduces two moving circles to a point moving toward a stationary circle.
export function impactTime(from: Point, to: Point, prev: Point, next: Point, radius: number) {
  const x = from.x - prev.x;
  const y = from.y - prev.y;
  const dx = (to.x - from.x) - (next.x - prev.x);
  const dy = (to.y - from.y) - (next.y - prev.y);
  const c = x * x + y * y - radius * radius;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy;
  const b = x * dx + y * dy;
  const discriminant = b * b - a * c;
  if (!a || b >= 0 || discriminant < 0) return Infinity;
  const t = (-b - Math.sqrt(discriminant)) / a;
  return t <= 1 ? t : Infinity;
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const touching = (rear: Bubble, front: Bubble) => front.s - rear.s <= tuning.spacing + 1e-6;
const visible = ({ x, y }: Point) => x >= tuning.radius && x <= tuning.width - tuning.radius
  && y >= tuning.radius && y <= tuning.height - tuning.radius;
export const opening: readonly Color[] = [
  'sky', 'sky', 'gold', 'gold', 'lime', 'rose', 'rose', 'sky', 'sky', 'lime',
  'lime', 'gold', 'gold', 'rose', 'lime', 'lime', 'sky', 'gold', 'gold', 'rose',
  'rose', 'lime', 'lime', 'sky', 'sky', 'gold', 'rose', 'rose',
];

export class GameModel {
  readonly lanes: Lane[];
  readonly speed: number;
  readonly starTime: number;
  shots: Shot[] = [];
  status: Status = 'playing';
  score = 0;
  bestCombo = 0;
  elapsed = 0;
  loaded: Color = 'rose';
  next: Color = 'sky';
  special: Special | null = null;
  charges: Record<Special, number> = { shard: 0, accident: 0 };
  pickups: Pickup[] = [];
  private pickupsLeft: number;
  private nextPickup: number = pickupRules.first;
  private seed: number;
  private cooldown = 0;
  private colorIndex = 0;
  private nextId = 0;
  private events: GameEvent[] = [];
  private danger = false;
  private cascade = new Map<number, { front: number; depth: number }>();

  constructor(track: Track = jungleTrack, sequence: readonly Color[] = opening, head = 835, options: RoundOptions = {}) {
    const starts = options.second ? [{ track, sequence, head }, options.second] : [{ track, sequence, head }];
    this.lanes = starts.map(start => ({
      track: start.track, pending: [],
      chain: start.sequence.map((color, i) => ({
        color, id: this.nextId++, s: start.head - (start.sequence.length - 1 - i) * tuning.spacing,
      })),
    }));
    this.speed = options.speed ?? tuning.chainSpeed;
    this.starTime = options.starTime ?? silverTime;
    this.pickupsLeft = options.pickups ?? 0;
    this.seed = (options.seed ?? 1) >>> 0 || 1;
  }

  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 2 ** 32;
  }

  // Tokens float in open space: off every track, clear of Bobo and of each other.
  private spawnPickup() {
    for (let attempt = 0; attempt < 60; attempt++) {
      const at = { x: 90 + this.random() * (tuning.width - 180), y: 80 + this.random() * (tuning.height - 160) };
      if (Math.hypot(at.x - shooter.x, at.y - shooter.y) < 150) continue;
      if (this.pickups.some(p => Math.hypot(p.x - at.x, p.y - at.y) < 120)) continue;
      if (this.lanes.some(({ track }) => track.samples.some(s => Math.hypot(s.x - at.x, s.y - at.y) < 62))) continue;
      const kind: Special = this.random() < .5 ? 'shard' : 'accident';
      this.pickups.push({ ...at, id: this.nextId++, kind, age: 0 });
      this.pickupsLeft--;
      return;
    }
  }

  private updatePickups(dt: number) {
    for (const pickup of this.pickups) pickup.age += dt;
    this.pickups = this.pickups.filter(pickup => pickup.age < pickupRules.life);
    if (this.pickupsLeft > 0 && this.elapsed >= this.nextPickup) {
      this.spawnPickup();
      this.nextPickup = this.elapsed + pickupRules.every;
    }
  }

  private collect(shot: Shot, end: Point) {
    const dx = end.x - shot.x;
    const dy = end.y - shot.y;
    const length = dx * dx + dy * dy;
    this.pickups = this.pickups.filter(pickup => {
      const t = length ? clamp01(((pickup.x - shot.x) * dx + (pickup.y - shot.y) * dy) / length) : 0;
      if (Math.hypot(shot.x + dx * t - pickup.x, shot.y + dy * t - pickup.y) > pickupRules.radius + tuning.radius) return true;
      this.charges[pickup.kind]++;
      this.events.push({ kind: 'pickup', at: { x: pickup.x, y: pickup.y }, special: pickup.kind });
      return false;
    });
  }

  get chain() { return this.lanes.flatMap(lane => lane.chain); }

  swap() {
    if (this.status !== 'playing') return;
    if (this.special) {
      this.special = null;
      this.events.push({ kind: 'swap' });
      return;
    }
    [this.loaded, this.next] = [this.next, this.loaded];
    this.events.push({ kind: 'swap' });
  }

  arm(special: Special) {
    if (this.status !== 'playing' || !this.charges[special]) return;
    this.special = this.special === special ? null : special;
    this.events.push({ kind: 'swap' });
  }

  get stars() {
    if (this.status !== 'won') return 0;
    if (this.elapsed - this.starTime > 1e-8) return 1;
    return this.bestCombo >= 2 ? 3 : 2;
  }

  drainEvents() {
    return this.events.splice(0);
  }

  fire(target: Point) {
    const dx = target.x - shooter.x;
    const dy = target.y - shooter.y;
    const distance = Math.hypot(dx, dy);
    if (!distance || this.status !== 'playing' || this.cooldown > 1e-8) return;
    const x = dx / distance;
    const y = dy / distance;
    const at = { x: shooter.x + x * muzzle, y: shooter.y + y * muzzle };
    const special = this.special;
    const color = special ? specials[special].color : this.loaded;
    this.shots.push({ ...at, color, special, vx: x * tuning.projectileSpeed, vy: y * tuning.projectileSpeed });
    this.events.push({ kind: 'shot', at, angle: Math.atan2(y, x), color, special });
    this.cooldown = tuning.cooldown;
    if (special) {
      this.charges[special]--;
      this.special = null;
      return;
    }
    this.loaded = this.next;
    const available = colors.filter(color => this.chain.some(bubble => bubble.color === color));
    if (available.length) this.next = available[this.colorIndex++ % available.length];
  }

  tick(dt: number) {
    if (this.status !== 'playing') return;
    this.elapsed += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    const before = new Map<number, Point>();
    for (const lane of this.lanes) {
      const { track, chain, matchMotion } = lane;
      const speed = this.speed * (matchMotion && this.elapsed < matchMotion.until ? matchMotion.speedScale : 1);
      const open = chain.slice(0, -1).filter((bubble, i) => !touching(bubble, chain[i + 1]));
      for (let i = chain.length - 1; i >= 0; i--) {
        const bubble = chain[i];
        const front = chain[i + 1];
        before.set(bubble.id, track.at(bubble.s));
        bubble.s += speed * dt;
        // Only a rear segment bordering an open gap pulls forward to close it.
        if (front) bubble.s = Math.min(front.s - tuning.spacing, bubble.s + tuning.catchUpSpeed * dt);
      }
      this.resolveContacts(lane, open);
    }
    this.updatePickups(dt);
    this.moveShots(dt, before);
    for (const lane of this.lanes) this.insert(lane, dt);
    const gateRoom = Math.min(...this.lanes.map(({ chain, track }) => chain.length ? track.length - chain[chain.length - 1].s : Infinity));
    if (gateRoom === Infinity || gateRoom <= 0) {
      this.status = gateRoom <= 0 ? 'lost' : 'won';
      this.events.push({ kind: this.status });
    } else {
      const danger = gateRoom < 300;
      if (danger && !this.danger) this.events.push({ kind: 'danger' });
      this.danger = danger;
    }
  }

  private moveShots(dt: number, before: Map<number, Point>) {
    this.shots = this.shots.filter(shot => {
      const end = { x: shot.x + shot.vx * dt, y: shot.y + shot.vy * dt };
      this.collect(shot, end);
      let first = Infinity;
      let collision: { lane: Lane; insert: Insertion } | undefined;
      for (const lane of this.lanes) {
        const { track, chain } = lane;
        for (const bubble of chain) {
          const next = track.at(bubble.s);
          if (!visible(next)) continue;
          const prev = before.get(bubble.id) ?? next;
          const t = impactTime(shot, end, prev, next, tuning.radius * 2);
          if (t >= first) continue;
          first = t;
          const center = { x: prev.x + (next.x - prev.x) * t, y: prev.y + (next.y - prev.y) * t };
          const tangentFrom = track.at(bubble.s - 2);
          const tangentTo = track.at(bubble.s + 2);
          const offsetX = shot.x + (end.x - shot.x) * t - center.x;
          const offsetY = shot.y + (end.y - shot.y) * t - center.y;
          const ahead = offsetX * (tangentTo.x - tangentFrom.x) + offsetY * (tangentTo.y - tangentFrom.y) > 0;
          collision = { lane, insert: { id: bubble.id, ahead, color: shot.color } };
        }
      }
      if (collision) {
        const { lane, insert } = collision;
        this.events.push({ kind: 'hit', color: shot.color, at: {
          x: shot.x + (end.x - shot.x) * first, y: shot.y + (end.y - shot.y) * first,
        } });
        if (shot.special) this.detonate(lane, insert.id, shot.special);
        else lane.pending.push(insert);
        return false;
      }
      shot.x = end.x;
      shot.y = end.y;
      return shot.x >= -tuning.radius && shot.x <= tuning.width + tuning.radius &&
        shot.y >= -tuning.radius && shot.y <= tuning.height + tuning.radius;
    });
  }

  private detonate(lane: Lane, id: number, special: Special) {
    const { chain, track } = lane;
    const hit = chain.findIndex(bubble => bubble.id === id);
    const target = chain[hit];
    const neighbors = chain.map((bubble, index) => ({ bubble, index, distance: Math.abs(bubble.s - target.s) }));
    const indices = (special === 'shard'
      ? neighbors.filter(({ bubble }) => bubble.color === target.color && visible(track.at(bubble.s)))
        .sort((a, b) => a.distance - b.distance || a.index - b.index).slice(0, 4)
      : neighbors.filter(({ distance }) => distance <= tuning.spacing * 2.1))
      .map(({ index }) => index).sort((a, b) => b - a);
    const points: Point[] = [];
    for (let i = 0; i < indices.length;) {
      const end = indices[i++];
      let start = end;
      while (i < indices.length && indices[i] === start - 1) start = indices[i++];
      points.push(...this.removeRun(lane, start, end, 2));
    }
    this.score += points.length * 100;
    this.events.push({ kind: 'pop', color: special === 'shard' ? target.color : specials.accident.color, depth: 1, points, special });
  }

  private insert(lane: Lane, dt: number) {
    const { chain, pending } = lane;
    while (pending.length) {
      const entry = pending[0];
      const hit = chain.findIndex(bubble => bubble.id === entry.id);
      if (hit < 0) {
        pending.shift();
        continue;
      }
      const index = hit + Number(entry.ahead);
      const rear = chain[index - 1];
      const front = chain[index];
      const s = rear ? rear.s + tuning.spacing : front.s - tuning.spacing;
      if (front && front.s < s + tuning.spacing - 1e-6) {
        front.s = Math.min(s + tuning.spacing, front.s + tuning.insertionSpeed * dt);
        for (let i = index + 1; i < chain.length; i++) {
          chain[i].s = Math.max(chain[i].s, chain[i - 1].s + tuning.spacing);
        }
        if (front.s < s + tuning.spacing - 1e-6) return;
      }
      pending.shift();
      if (rear) this.cascade.delete(rear.id);
      chain.splice(index, 0, { id: this.nextId++, color: entry.color, s });
      this.match(lane, index, 1);
      return;
    }
  }

  private resolveContacts(lane: Lane, open: Bubble[]) {
    for (const rear of open.reverse()) {
      const i = lane.chain.indexOf(rear);
      const front = lane.chain[i + 1];
      if (i < 0 || !front || !touching(rear, front)) continue;
      const link = this.cascade.get(rear.id);
      this.cascade.delete(rear.id);
      this.match(lane, i, link?.front === front.id ? link.depth : 1);
    }
  }

  private match(lane: Lane, index: number, depth: number) {
    const { chain } = lane;
    const color = chain[index].color;
    let from = index;
    let to = index;
    while (from > 0 && chain[from - 1].color === color && touching(chain[from - 1], chain[from])) from--;
    while (to + 1 < chain.length && chain[to + 1].color === color && touching(chain[to], chain[to + 1])) to++;
    const count = to - from + 1;
    if (count < 3) return;
    const consecutive = depth > 1 || (lane.matchMotion && this.elapsed < lane.matchMotion.until);
    lane.matchMotion = {
      until: this.elapsed + tuning.matchWindow,
      speedScale: consecutive ? tuning.matchReverse : tuning.matchSlowdown,
    };
    this.events.push({ kind: 'pop', color, depth, points: this.removeRun(lane, from, to, depth + 1) });
    this.score += count * 100 * depth;
    this.bestCombo = Math.max(this.bestCombo, depth);
  }

  private removeRun({ chain, track }: Lane, from: number, to: number, depth: number) {
    const rear = chain[from - 1];
    const front = chain[to + 1];
    const removed = chain.splice(from, to - from + 1);
    for (const bubble of removed) this.cascade.delete(bubble.id);
    if (rear && front) this.cascade.set(rear.id, { front: front.id, depth });
    return removed.map(bubble => track.at(bubble.s));
  }
}
