import { Track, type Point } from './path';

const at = (x: number, y: number): Point => ({ x, y });

export const mapNodes: readonly Point[] = [
  at(80, 470), at(150, 525), at(110, 595), at(185, 655), at(275, 622), at(250, 545), at(330, 492), at(400, 560),
  at(480, 640), at(565, 675), at(645, 632), at(592, 562), at(662, 500), at(742, 540), at(792, 620), at(865, 672),
  at(935, 640), at(1022, 676), at(1112, 652), at(1200, 602), at(1182, 520), at(1092, 498), at(1002, 470), at(962, 398),
  at(862, 372), at(782, 412), at(692, 382), at(742, 312), at(822, 252), at(722, 222), at(622, 270), at(532, 330),
  at(412, 372), at(322, 402), at(232, 372), at(150, 322), at(220, 262), at(312, 222), at(240, 158), at(345, 120),
];
export const mapRoute = new Track(mapNodes);
export const nodeDistance = mapNodes.map((_, i) => mapRoute.samples[i * 80].s);
export const teaserRoute = new Track([mapNodes[39], at(468, 72), at(640, 52), at(822, 76), at(968, 140)]);
export const regionBanners: readonly Point[] = [at(318, 698), at(700, 688), at(1083, 365), at(690, 451), at(112, 212)];
export const stormIsland = at(1102, 214);
