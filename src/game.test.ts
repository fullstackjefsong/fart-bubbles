import { describe, expect, it } from 'vitest';
import { burstPower, GameModel, impactTime, shooter, silverTime, tuning } from './game';
import { jungleTrack, Track } from './path';

const straight = new Track([{ x: 100, y: 180 }, { x: 1150, y: 180 }]);
const step = () => tuning.step;

function advance(game: GameModel, until: () => boolean, frames = 100) {
  for (let i = 0; i < frames && !until(); i++) game.tick(step());
  expect(until()).toBe(true);
}

describe('chain', () => {
  it('inserts a swept projectile on the correct side without teleporting the moving bubbles', () => {
    const game = new GameModel(straight, ['lime', 'sky'], 660);
    game.fire({ x: 767, y: 180 });
    const first = game.chain[0];
    const head = game.chain[1];
    for (let i = 0; i < 80 && game.chain.length < 3; i++) {
      const previous = head.s;
      game.tick(step());
      expect(head.s - previous).toBeLessThanOrEqual((tuning.chainSpeed + tuning.insertionSpeed) * step() + 1e-6);
      expect(head.s - first.s).toBeGreaterThanOrEqual(tuning.spacing - 1e-6);
    }
    expect(game.chain.map(b => b.color)).toEqual(['lime', 'rose', 'sky']);
  });

  it('waits for the gap to close before a chain reaction and finishes the round', () => {
    const game = new GameModel(straight, ['sky', 'sky', 'rose', 'rose', 'sky'], 645);
    game.fire({ x: shooter.x, y: 180 });
    advance(game, () => game.score > 0);
    expect(game.score).toBe(300);
    const point = expect.objectContaining({ x: expect.any(Number), y: 180 });
    expect(game.drainEvents().filter(event => event.kind !== 'danger')).toEqual([
      expect.objectContaining({ kind: 'shot', color: 'rose' }),
      expect.objectContaining({ kind: 'hit', color: 'rose' }),
      expect.objectContaining({ kind: 'pop', color: 'rose', depth: 1, points: [point, point, point] }),
    ]);
    expect(game.chain.map(b => b.color)).toEqual(['sky', 'sky', 'sky']);
    expect(game.status).toBe('playing');
    game.tick(step());
    expect(game.score).toBe(300);
    advance(game, () => game.status === 'won');
    expect(game.score).toBe(900);
    expect(game.bestCombo).toBe(2);
    expect(game.stars).toBe(3);
    expect(game.drainEvents()).toEqual([
      expect.objectContaining({ kind: 'pop', color: 'sky', depth: 2 }),
      { kind: 'won' },
    ]);
  });

  it('slows a matched lane, reverses it after a cascade, then restores forward speed', () => {
    const lower = new Track([{ x: 100, y: 565 }, { x: 1150, y: 565 }]);
    const game = new GameModel(straight, ['sky', 'sky', 'rose', 'rose', 'sky', 'gold'], 683, {
      second: { track: lower, sequence: ['lime'], head: 530 },
    });
    const head = game.lanes[0].chain[5];
    const otherHead = game.lanes[1].chain[0];
    const fullStep = game.speed * step();
    game.fire({ x: shooter.x, y: 180 });
    advance(game, () => game.score === 300);
    const beforeSlow = head.s;
    const otherBefore = otherHead.s;
    game.tick(step());
    expect(head.s - beforeSlow).toBeCloseTo(fullStep * .5);
    expect(otherHead.s - otherBefore).toBeCloseTo(fullStep);

    advance(game, () => game.bestCombo === 2);
    const beforeReverse = head.s;
    for (let i = 0; i < 30; i++) game.tick(step());
    expect(head.s - beforeReverse).toBeCloseTo(-30 * fullStep * .35);

    for (let i = 0; i < 60; i++) game.tick(step());
    const beforeRecovery = head.s;
    game.tick(step());
    expect(head.s - beforeRecovery).toBeCloseTo(fullStep);
  });

  it('reverses on two quick shot matches even without a cascade', () => {
    const game = new GameModel(straight, ['rose', 'rose', 'gold', 'lime', 'lime', 'gold'], 724);
    game.fire({ x: shooter.x, y: 180 });
    advance(game, () => game.score === 300);
    game.loaded = 'lime';
    const target = game.chain.find(bubble => bubble.color === 'lime')!;
    game.fire(straight.at(target.s));
    advance(game, () => game.score === 600);
    expect(game.bestCombo).toBe(1);
    const head = game.chain.at(-1)!;
    const before = head.s;
    game.tick(step());
    expect(head.s).toBeLessThan(before);
  });

  describe('special bubbles and stage ratings', () => {
    const fruit = ['lime', 'sky', 'lime', 'gold', 'lime', 'rose', 'lime', 'sky'] as const;
    const aim = { x: shooter.x, y: 180 };

    it('shatters up to four bubbles of the hit fruit without consuming loaded fruit', () => {
      const game = new GameModel(straight, fruit, 646);
      game.charges = { shard: 1, accident: 1 };
      game.arm('shard');
      game.fire(aim);
      expect(game.charges.shard).toBe(0);
      expect(game.loaded).toBe('rose');
      expect(game.next).toBe('sky');
      game.arm('accident');
      game.fire(aim);
      expect(game.charges.accident).toBe(1);
      advance(game, () => game.score > 0);
      expect(game.chain.map(b => b.color)).toEqual(['sky', 'gold', 'rose', 'sky']);
      expect(game.drainEvents()).toContainEqual(expect.objectContaining({ kind: 'pop', special: 'shard', color: 'lime' }));
    });

    it('blasts neighboring fruit regardless of color', () => {
      const game = new GameModel(straight, fruit, 646);
      game.charges = { shard: 0, accident: 1 };
      game.arm('accident');
      game.fire(aim);
      advance(game, () => game.score > 0);
      expect(game.chain.map(b => b.color)).toEqual(['lime', 'sky', 'sky']);
      expect(game.score).toBe(500);
      expect(game.drainEvents()).toContainEqual(expect.objectContaining({ kind: 'pop', special: 'accident' }));
    });

    it('starts without specials and earns one by shooting a floating token', () => {
      const game = new GameModel(straight, fruit, 646, { pickups: 1, seed: 5 });
      game.arm('shard');
      expect(game.special).toBeNull();
      advance(game, () => game.pickups.length > 0, 400);
      const [token] = game.pickups;
      const chain = game.chain.length;
      game.fire(token);
      advance(game, () => game.pickups.length === 0, 200);
      expect(game.charges[token.kind]).toBe(1);
      expect(game.drainEvents()).toContainEqual({ kind: 'pickup', at: { x: token.x, y: token.y }, special: token.kind });
      expect(game.chain.length).toBe(chain);
    });

    it('never spawns more tokens than the round allows and lets unclaimed ones expire', () => {
      const game = new GameModel(straight, fruit, 0, { pickups: 2, speed: 1, seed: 9 });
      const seen = new Set<number>();
      for (let i = 0; i < 60 * 40; i++) {
        game.tick(tuning.step);
        for (const pickup of game.pickups) seen.add(pickup.id);
      }
      expect(seen.size).toBe(2);
      expect(game.pickups).toEqual([]);
    });

    it.each([[0, 2], [silverTime, 1]])('rates a win without a combo after %ss of prior play at %s stars', (elapsed, stars) => {
      const game = new GameModel(straight, ['lime'], 532);
      game.elapsed = elapsed;
      expect(game.stars).toBe(0);
      game.charges.accident = 1;
      game.arm('accident');
      game.fire(aim);
      advance(game, () => game.status === 'won');
      expect(game.stars).toBe(stars);
    });

    it('makes bigger runs, longer chains, and Accidental Explosion stronger than a basic match', () => {
      const normal = burstPower(3, 1);
      expect(burstPower(5, 1)).toBeGreaterThan(normal);
      expect(burstPower(3, 3)).toBeGreaterThan(burstPower(3, 2));
      expect(burstPower(3, 1, 'accident')).toBeGreaterThan(normal);
    });
  });

  it('loses when a bubble reaches the gate and does not continue moving', () => {
    const game = new GameModel(straight, ['rose'], straight.length - 2);
    advance(game, () => game.status === 'lost', 4);
    expect(game.drainEvents()).toEqual([{ kind: 'danger' }, { kind: 'lost' }]);
    const stoppedAt = game.chain[0].s;
    game.tick(step());
    expect(game.chain[0].s).toBe(stoppedAt);
    game.fire({ x: shooter.x, y: 180 });
    expect(game.shots).toEqual([]);
  });

  it('requires clearing both chains, even when a special destroys the first one', () => {
    const lower = new Track([{ x: 100, y: 565 }, { x: 1150, y: 565 }]);
    const game = new GameModel(straight, ['lime'], 530, { second: { track: lower, sequence: ['lime'], head: 530 } });
    game.charges = { shard: 1, accident: 1 };
    game.arm('shard');
    game.fire({ x: shooter.x, y: 180 });
    advance(game, () => game.lanes[0].chain.length === 0);
    expect(game.status).toBe('playing');
    expect(game.lanes[1].chain).toHaveLength(1);
    game.arm('accident');
    game.fire({ x: shooter.x, y: 565 });
    advance(game, () => game.status === 'won');
  });

  it('loses if either chain reaches its own gate while the other is still safe', () => {
    const lower = new Track([{ x: 100, y: 565 }, { x: 1150, y: 565 }]);
    const game = new GameModel(straight, ['rose'], 530, { second: { track: lower, sequence: ['sky'], head: lower.length - 2 } });
    advance(game, () => game.status === 'lost', 4);
    expect(game.lanes[0].chain[0].s).toBeLessThan(535);
  });

  it('keeps 36px bubbles separated at 38px arc spacing around the entire course', () => {
    for (let s = tuning.spacing; s <= jungleTrack.length; s += 1) {
      const a = jungleTrack.at(s - tuning.spacing);
      const b = jungleTrack.at(s);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(tuning.radius * 2);
    }
  });

  it('blocks shots before the cooldown and allows a second while the first is in flight', () => {
    const game = new GameModel();
    const target = { x: 1270, y: shooter.y };
    game.fire(target);
    for (let i = 0; i < 9; i++) game.tick(step());
    game.fire(target);
    expect(game.shots).toHaveLength(1);
    expect(game.drainEvents().map(event => event.kind)).toEqual(['shot']);
    game.tick(step());
    game.fire(target);
    expect(game.shots).toHaveLength(2);
    expect(game.drainEvents().map(event => event.kind)).toEqual(['shot']);
  });
});

it('detects an impact even when neither endpoint overlaps, accounting for both bodies moving', () => {
  expect(impactTime({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 10 }, { x: 50, y: -10 }, 10))
    .toBeCloseTo(0.40194, 5);
  expect(impactTime({ x: 0, y: 30 }, { x: 100, y: 30 }, { x: 50, y: 10 }, { x: 50, y: -10 }, 10))
    .toBe(Infinity);
});
