import { GameModel, opening, silverTime, tuning, type Color, type LaneStart } from './game';
import { jungleTrack, Track } from './path';

// Multipliers on each stage's base chain speed and bubble count.
export const difficulty = {
  relaxed: { speed: .66, bubbles: .6 },
  normal: { speed: .85, bubbles: .8 },
  spicy: { speed: 1.02, bubbles: .95 },
} as const;
const minimumBubbles = 8;
// Special-power tokens offered per attempt; easier settings get more help.
export const pickupCount = { relaxed: 6, normal: 4, spicy: 2 } as const;
export type Difficulty = keyof typeof difficulty;
export const defaultDifficulty: Difficulty = 'normal';

export const regions = [
  { name: 'Banana Jungle', theme: 'jungle', icon: '🌿', stages: [
    'Banana Gate', 'Papaya Bend', 'Mango Mile', 'Fern Frenzy',
    'Plantain Parade', 'Treetop Toots', 'Swinging Vines', 'Jungle Junction',
  ] },
  { name: 'Toasty Dunes', theme: 'dunes', icon: '🌵', stages: [
    'Sandy Cheeks', 'Cactus Crook', 'Mirage Mangoes', 'Yap Yap Canyon',
    'Oasis Shuffle', 'Hot Date', 'Prickly Pair', 'Sunset Switchback',
  ] },
  { name: 'Guava Lagoon', theme: 'lagoon', icon: '🌊', stages: [
    'Guava Cove', 'Driftwood Dash', 'Reef Relief', 'Tidal Tango',
    'Coconut Current', 'Seashell Slalom', 'Twin Tides', 'Waterfall Waltz',
  ] },
  { name: 'Crystal Hollows', theme: 'cavern', icon: '💎', stages: [
    'Berry Burrow', 'Glowcap Grotto', 'Quartz Quake', 'Echo Escape',
    'Moonstone Meander', 'Glimmer Gulch', 'Gemini Grotto', 'Crystal Crescendo',
  ] },
  { name: 'Cloud Canopy', theme: 'clouds', icon: '☁', stages: [
    'Cloudberry Climb', 'Windfall', 'Highwire Hibiscus', 'Two Breezes',
    'Skyfruit Spiral', 'Thunder Toots', 'Cumulus Crossing', 'The Last Banana',
  ] },
] as const;
export type Theme = typeof regions[number]['theme'];
type Knots = readonly (readonly [number, number])[];

const sweeps: Knots[] = [
  [[-42, 221], [170, 214], [365, 141], [600, 177], [842, 134], [1088, 177], [1190, 378], [1095, 550],
    [858, 584], [612, 612], [337, 590], [152, 506], [148, 370], [282, 329], [411, 354]],
  [[-42, 145], [162, 144], [369, 209], [602, 164], [804, 117], [1058, 156], [1185, 302], [1145, 498],
    [952, 607], [703, 633], [455, 590], [229, 604], [127, 466], [247, 368], [395, 404]],
  [[-42, 260], [145, 259], [300, 127], [533, 119], [743, 194], [973, 147], [1169, 245], [1190, 463],
    [1013, 597], [765, 613], [520, 606], [299, 636], [134, 539], [202, 414], [366, 417]],
  [[-42, 179], [168, 179], [313, 238], [466, 173], [664, 114], [910, 167], [1117, 147], [1201, 347],
    [1117, 542], [916, 627], [672, 623], [463, 589], [229, 606], [129, 457], [239, 363], [388, 371]],
  [[-42, 303], [133, 298], [274, 152], [488, 121], [704, 181], [904, 126], [1116, 185], [1171, 374],
    [1110, 548], [869, 619], [618, 609], [402, 612], [182, 567], [110, 443], [240, 373], [412, 387]],
];
const twinSweep: Knots = [
  [-42, 132], [175, 131], [388, 85], [600, 109], [815, 80], [1050, 87], [1117, 91],
  [1170, 119], [1191, 167], [1182, 216], [1142, 251], [1075, 265], [919, 257], [747, 230], [558, 250],
];

export type Stage = {
  id: number;
  name: string;
  region: number;
  theme: Theme;
  lanes: readonly LaneStart[];
  speed: number;
  starTime: number;
};

function route(knots: Knots, variant: number, mirrorX = false, mirrorY = false) {
  return new Track(knots.map(([x, y], i) => {
    const height = y + (i > 1 ? Math.sin(i * 1.21 + variant * .89) * (knots === twinSweep ? 4 : 4 + variant % 5 * 2) : 0);
    return { x: mirrorX ? tuning.width - x : x, y: mirrorY ? tuning.height - height : height };
  }));
}

function fruitRun(count: number, seed: number, twin: boolean) {
  let state = Math.imul(seed + 11, 0x9e3779b9) >>> 0;
  const roll = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state >>> 24;
  };
  const fruit: readonly Color[] = ['rose', 'lime', 'sky', 'gold'];
  const sequence: Color[] = [];
  let next = seed % 4;
  while (sequence.length < count) {
    const remaining = count - sequence.length;
    const pair = remaining <= 3 ? remaining !== 1 : roll() >= (twin ? 22 : 36);
    const group = pair ? 2 : 1;
    for (let i = 0; i < group; i++) sequence.push(fruit[next]);
    next = (next + 1 + roll() % 3) % 4;
  }
  return sequence;
}

export const stages: readonly Stage[] = regions.flatMap((region, regionIndex) =>
  region.stages.map((name, slot) => {
    const index = regionIndex * 8 + slot;
    const twin = slot === 3 || slot === 6 || (regionIndex >= 3 && slot === 7);
    const speed = tuning.chainSpeed + index * .27;
    const lanes: LaneStart[] = index === 0 ? [{ track: jungleTrack, sequence: opening, head: 835 }]
      : twin ? [
        { track: route(twinSweep, index, slot % 2 !== 0), sequence: fruitRun(15 + Math.floor(index / 15), index * 3, true),
          head: 310 + index * 1.1 },
        { track: route(twinSweep, index + 3, slot % 2 === 0, true), sequence: fruitRun(15 + Math.floor(index / 15), index * 3 + 1, true),
          head: 220 + index * 1.4 },
      ] : [{ track: route(sweeps[(regionIndex + slot) % sweeps.length], index, slot % 2 === 0, slot % 3 === 2),
        sequence: fruitRun(28 + Math.floor(index / 6), index * 3, false), head: 785 + index * 1.5 }];
    return { id: index + 1, name, region: regionIndex, theme: region.theme, lanes, speed,
      starTime: silverTime - Math.floor(index / 10) };
  }),
);

export function makeRound(stage: Stage, setting: Difficulty) {
  const { speed, bubbles } = difficulty[setting];
  // The head bubble is last in a sequence, so trimming drops bubbles from the back of the chain.
  const [first, second] = stage.lanes.map(lane => ({ ...lane, sequence: lane.sequence.slice(
    -Math.max(minimumBubbles, Math.round(lane.sequence.length * bubbles))) }));
  return new GameModel(first.track, first.sequence, first.head, {
    second, speed: stage.speed * speed, starTime: stage.starTime,
    pickups: pickupCount[setting], seed: stage.id * 7919,
  });
}

export type Progress = { stars: number[]; difficulty: Difficulty };

export function readProgress(stored: string | null, oldBananaGate: string | null): Progress {
  const raw: unknown = stored === null ? null : JSON.parse(stored);
  if (raw === null) {
    const migrated = Number(oldBananaGate);
    if (!isRating(migrated)) throw new Error('Invalid saved stage rating.');
    return { stars: stages.map((_, i) => i === 0 ? migrated : 0), difficulty: defaultDifficulty };
  }
  if (typeof raw !== 'object' || !('stars' in raw) || !Array.isArray(raw.stars) || !('difficulty' in raw)
    || !isDifficulty(raw.difficulty)) throw new Error('Invalid campaign save.');
  const saved: unknown[] = raw.stars;
  const stars = stages.map((_, i) => {
    const value = saved[i] ?? 0;
    if (!isRating(value)) throw new Error('Invalid saved stage rating.');
    return value;
  });
  return { stars, difficulty: raw.difficulty };
}

function isRating(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 3;
}

export function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && Object.hasOwn(difficulty, value);
}

export function unlocked(progress: Progress) {
  const next = progress.stars.indexOf(0);
  return next < 0 ? stages.length : next + 1;
}
