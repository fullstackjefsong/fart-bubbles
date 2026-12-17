import { describe, expect, it } from 'vitest';
import { makeRound, readProgress, regions, stages, unlocked } from './campaign';
import { tuning } from './game';
import { mapNodes, nodeDistance, regionBanners } from './map-layout';

describe('Adventure map', () => {
  it('places one readable, in-bounds stop per stage along the trail in order', () => {
    expect(mapNodes).toHaveLength(stages.length);
    expect(regionBanners).toHaveLength(regions.length);
    for (const [i, a] of mapNodes.entries()) {
      expect(a.x).toBeGreaterThan(40);
      expect(a.x).toBeLessThan(tuning.width - 40);
      expect(a.y).toBeGreaterThan(40);
      expect(a.y).toBeLessThan(tuning.height - 40);
      for (const b of mapNodes.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(58);
      if (i) expect(nodeDistance[i]).toBeGreaterThan(nodeDistance[i - 1]);
    }
  });
});

describe('Chapter One', () => {
  it('has 40 different courses across five regions with a gradual Normal speed curve', () => {
    expect(stages.map(stage => stage.id)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
    expect(new Set(stages.map(stage => stage.name)).size).toBe(40);
    expect(new Set(stages.map(stage => stage.lanes.map(lane => lane.track.at(200).x + ':' + lane.track.at(200).y).join('|'))).size).toBe(40);
    expect(regions.every((_, index) => stages.some(stage => stage.region === index && stage.lanes.length === 2))).toBe(true);
    for (let i = 1; i < stages.length; i++) {
      expect(stages[i].speed - stages[i - 1].speed).toBeGreaterThan(0);
      expect(stages[i].speed - stages[i - 1].speed).toBeLessThan(.3);
    }
    expect(makeRound(stages[0], 'normal').speed).toBeLessThan(tuning.chainSpeed);
    expect(makeRound(stages[39], 'relaxed').speed).toBeLessThan(makeRound(stages[39], 'normal').speed);
    expect(makeRound(stages[39], 'spicy').speed).toBeGreaterThan(makeRound(stages[39], 'normal').speed);
  });

  it('gives easier settings shorter chains while keeping the same front bubbles at the head', () => {
    for (const stage of [stages[0], stages[3], stages[39]]) {
      const [relaxed, normal, spicy] = (['relaxed', 'normal', 'spicy'] as const).map(setting => makeRound(stage, setting));
      expect(relaxed.chain.length).toBeLessThan(normal.chain.length);
      expect(normal.chain.length).toBeLessThan(spicy.chain.length);
      expect(spicy.chain.length).toBeLessThan(stage.lanes.reduce((sum, lane) => sum + lane.sequence.length, 0));
      relaxed.lanes.forEach((lane, i) => {
        expect(lane.chain.at(-1)!.s).toBe(stage.lanes[i].head);
        expect(lane.chain.at(-1)!.color).toBe(stage.lanes[i].sequence.at(-1));
      });
    }
  });

  it('keeps adjacent bubbles and simultaneous lanes separated throughout each course', () => {
    for (const stage of stages) {
      for (const { track } of stage.lanes) {
        let closest = Infinity;
        for (let s = tuning.spacing; s <= track.length; s += 2) {
          const a = track.at(s - tuning.spacing);
          const b = track.at(s);
          closest = Math.min(closest, Math.hypot(a.x - b.x, a.y - b.y));
        }
        expect(closest, stage.name).toBeGreaterThanOrEqual(tuning.radius * 2);
      }
      if (stage.lanes.length !== 2) continue;
      const [a, b] = stage.lanes.map(lane => lane.track.samples.filter((_, i) => i % 8 === 0));
      const top = Math.max(...a.map(p => p.y));
      const bottom = Math.min(...b.map(p => p.y));
      expect(bottom - top, stage.name).toBeGreaterThanOrEqual(tuning.radius * 2);
    }
  });

  it('unlocks only the next stage, migrates Banana Gate stars, and preserves difficulty', () => {
    const fresh = readProgress(null, null);
    expect(fresh.difficulty).toBe('normal');
    expect(unlocked(fresh)).toBe(1);
    const migrated = readProgress(null, '2');
    expect(migrated.stars[0]).toBe(2);
    expect(unlocked(migrated)).toBe(2);
    migrated.stars[1] = 1;
    migrated.difficulty = 'spicy';
    const restored = readProgress(JSON.stringify(migrated), '2');
    expect(restored).toEqual(migrated);
    expect(unlocked(restored)).toBe(3);
    expect(unlocked({ ...fresh, stars: stages.map(() => 3) })).toBe(40);
    expect(() => readProgress('{"stars":[4],"difficulty":"normal"}', null)).toThrow('Invalid saved stage rating.');
  });
});
