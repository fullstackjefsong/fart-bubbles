import Phaser from 'phaser';
import { leaf } from './art';
import { tuning } from './game';
import { mapNodes, mapRoute, stormIsland, teaserRoute } from './map-layout';
import type { Point, Track } from './path';

type Graphics = Phaser.GameObjects.Graphics;
type Ellipse = readonly [number, number, number, number];
const at = (x: number, y: number): Point => ({ x, y });
const v = (x: number, y: number) => new Phaser.Math.Vector2(x, y);

function blob(g: Graphics, color: number, shapes: readonly Ellipse[], grow = 0, alpha = 1) {
  g.fillStyle(color, alpha);
  for (const [x, y, w, h] of shapes) g.fillEllipse(x, y, w + grow, h + grow);
}

function palm(g: Graphics, x: number, y: number, s: number, lean = 1) {
  g.fillStyle(0x2f6b3a, .28).fillEllipse(x + 4 * s, y + 3 * s, 46 * s, 12 * s);
  const trunk = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(x, y),
    new Phaser.Math.Vector2(x + 4 * s * lean, y - 30 * s), new Phaser.Math.Vector2(x + 13 * s * lean, y - 58 * s));
  g.lineStyle(9 * s, 0x6b4425).strokePoints(trunk.getPoints(12));
  g.lineStyle(5 * s, 0xa8743f).strokePoints(trunk.getPoints(12));
  const top = trunk.getPoint(1);
  for (let i = 0; i < 6; i++) {
    leaf(g, top.x, top.y, -Math.PI / 2 + (i - 2.5) * .62, (36 - Math.abs(i - 2.5) * 3) * s, 11 * s,
      [0x2e8b45, 0x47a855, 0x5fc062, 0x3e9c4d, 0x2e8b45, 0x56b35a][i]);
  }
  g.fillStyle(0x6b4425).fillCircle(top.x - 4 * s, top.y + 4 * s, 4 * s).fillCircle(top.x + 4 * s, top.y + 5 * s, 4 * s);
}

function bush(g: Graphics, x: number, y: number, s: number, color = 0x3f8f45) {
  g.fillStyle(0x245c33, .3).fillEllipse(x, y + 7 * s, 46 * s, 12 * s);
  g.fillStyle(color).fillCircle(x - 12 * s, y, 11 * s).fillCircle(x + 11 * s, y + 1 * s, 10 * s).fillCircle(x, y - 6 * s, 13 * s);
  g.fillStyle(0x7fd06b, .55).fillCircle(x - 3 * s, y - 11 * s, 5 * s);
  g.fillStyle(0xff7aa2).fillCircle(x + 7 * s, y - 4 * s, 2.6 * s).fillCircle(x - 9 * s, y + 2 * s, 2.6 * s);
}

function bananaTree(g: Graphics, x: number, y: number, s: number) {
  palm(g, x, y, s, -.4);
  const top = { x: x - 5 * s, y: y - 58 * s };
  for (let i = 0; i < 4; i++) {
    g.lineStyle(5 * s, 0x8c572b).beginPath().arc(top.x + (i - 1.5) * 5 * s, top.y + 13 * s, 8 * s, .2, 2.3).strokePath();
    g.lineStyle(3.4 * s, 0xffe25a).beginPath().arc(top.x + (i - 1.5) * 5 * s, top.y + 13 * s, 8 * s, .25, 2.25).strokePath();
  }
}

function hut(g: Graphics, x: number, y: number) {
  g.fillStyle(0x3a5f2c, .3).fillEllipse(x, y + 18, 80, 16);
  g.fillStyle(0x9c6a3c).fillRect(x - 24, y - 6, 48, 24);
  g.fillStyle(0x5b3820).fillRoundedRect(x - 8, y + 2, 16, 16, { tl: 8, tr: 8, bl: 0, br: 0 });
  g.fillStyle(0xe6b552).fillTriangle(x - 36, y - 2, x + 36, y - 2, x, y - 44);
  g.lineStyle(2, 0xb9822d);
  for (let i = -2; i <= 2; i++) g.lineBetween(x, y - 42, x + i * 15, y - 3);
  g.fillStyle(0xffe25a).fillCircle(x, y - 46, 4);
}

function startArch(g: Graphics, { x, y }: Point) {
  g.fillStyle(0x6b4425).fillRoundedRect(x - 40, y - 38, 11, 62, 4).fillRoundedRect(x + 29, y - 38, 11, 62, 4);
  g.lineStyle(15, 0x8c572b).beginPath().arc(x, y - 22, 40, Math.PI * 1.08, Math.PI * 1.92).strokePath();
  g.lineStyle(10, 0xffe25a).beginPath().arc(x, y - 22, 40, Math.PI * 1.1, Math.PI * 1.9).strokePath();
  g.lineStyle(3, 0xfff6b8).beginPath().arc(x, y - 24, 38, Math.PI * 1.2, Math.PI * 1.55).strokePath();
  for (const side of [-1, 1]) leaf(g, x + side * 36, y - 40, -Math.PI / 2 + side * .9, 26, 9, 0x47a855);
}

function pyramid(g: Graphics, x: number, y: number, w: number, h: number) {
  g.fillStyle(0x9c6a3c, .3).fillEllipse(x + 12, y + 3, w * 1.2, h * .25);
  g.fillStyle(0xf3c26b).fillTriangle(x - w / 2, y, x + w * .08, y, x, y - h);
  g.fillStyle(0xcf9548).fillTriangle(x + w * .08, y, x + w / 2, y, x, y - h);
  g.lineStyle(1.5, 0xa86f34, .55);
  for (let i = 1; i < 4; i++) g.lineBetween(x - w / 2 * (1 - i / 4), y - h * i / 4, x + w / 2 * (1 - i / 4), y - h * i / 4);
  g.fillStyle(0xffe25a).fillCircle(x, y - h - 3, 4);
}

function cactus(g: Graphics, x: number, y: number, s: number) {
  g.fillStyle(0x9c6a3c, .28).fillEllipse(x + 5 * s, y + 2 * s, 34 * s, 9 * s);
  g.fillStyle(0x4f9a52).fillRoundedRect(x - 7 * s, y - 44 * s, 14 * s, 46 * s, 7 * s);
  g.lineStyle(9 * s, 0x4f9a52).beginPath().moveTo(x - 6 * s, y - 20 * s).lineTo(x - 18 * s, y - 20 * s)
    .lineTo(x - 18 * s, y - 33 * s).strokePath();
  g.beginPath().moveTo(x + 6 * s, y - 26 * s).lineTo(x + 16 * s, y - 26 * s).lineTo(x + 16 * s, y - 38 * s).strokePath();
  g.fillStyle(0x7fc46b, .6).fillRoundedRect(x - 3 * s, y - 40 * s, 3 * s, 34 * s, 2 * s);
  g.fillStyle(0xff7aa2).fillCircle(x, y - 46 * s, 4 * s);
}

function boat(g: Graphics, x: number, y: number) {
  g.fillStyle(0xffffff, .45).fillEllipse(x, y + 7, 58, 9);
  g.fillStyle(0x8c572b).fillPoints([v(x - 26, y - 4), v(x + 26, y - 4), v(x + 17, y + 8), v(x - 17, y + 8)], true);
  g.lineStyle(3, 0x5b3820).lineBetween(x, y - 4, x, y - 42);
  g.fillStyle(0xffe25a).fillTriangle(x + 2, y - 40, x + 2, y - 9, x + 24, y - 12);
  g.fillStyle(0xff7aa2).fillTriangle(x, y - 42, x - 12, y - 38, x, y - 34);
}

function crystal(g: Graphics, x: number, y: number, s: number) {
  g.fillStyle(0xd9a8ff, .25).fillCircle(x, y - 16 * s, 30 * s);
  for (const [dx, h, color] of [[-13, 26, 0x7fe3ff], [12, 30, 0xff9ad5], [0, 44, 0xb9a0f4]] as const) {
    const px = x + dx * s;
    g.fillStyle(color).fillPoints([v(px - 7 * s, y), v(px - 7 * s, y - h * s * .7), v(px, y - h * s),
      v(px + 7 * s, y - h * s * .7), v(px + 7 * s, y)], true);
    g.fillStyle(0xffffff, .55).fillPoints([v(px - 4 * s, y - 3 * s), v(px - 4 * s, y - h * s * .68), v(px, y - h * s * .92)], true);
  }
}

function mountain(g: Graphics, x: number, base: number, w: number, h: number) {
  g.fillStyle(0x5e4596).fillTriangle(x - w / 2, base, x + w / 2, base, x, base - h);
  g.fillStyle(0x8a6fc8).fillTriangle(x - w / 2, base, x + w * .05, base, x, base - h);
  g.fillStyle(0xf2e8ff).fillTriangle(x - w * .13, base - h * .74, x + w * .13, base - h * .74, x, base - h);
  g.fillStyle(0xd8c6ff).fillTriangle(x - w * .13, base - h * .74, x, base - h * .74, x, base - h);
}

function cloud(g: Graphics, x: number, y: number, s: number, alpha = 1) {
  g.fillStyle(0xc9dcf0, alpha).fillCircle(x - 22 * s, y + 6 * s, 18 * s).fillCircle(x + 20 * s, y + 6 * s, 17 * s);
  g.fillStyle(0xffffff, alpha).fillCircle(x - 20 * s, y, 18 * s).fillCircle(x + 2 * s, y - 10 * s, 24 * s)
    .fillCircle(x + 22 * s, y, 16 * s).fillEllipse(x, y + 6 * s, 70 * s, 22 * s);
}

function castle(g: Graphics, x: number, base: number) {
  g.fillStyle(0xb5c9e6, .5).fillEllipse(x, base + 2, 170, 26);
  for (const [dx, w, h, roof] of [[-58, 24, 64, 30], [58, 24, 64, 30], [-28, 26, 82, 34], [28, 26, 82, 34], [0, 32, 100, 40]] as const) {
    const left = x + dx - w / 2;
    g.fillStyle(0xf5ecff).fillRect(left, base - h, w, h);
    g.fillStyle(0xd9ccf2).fillRect(left + w * .62, base - h, w * .38, h);
    g.fillStyle(0xff8fb8).fillTriangle(left - 4, base - h, left + w + 4, base - h, x + dx, base - h - roof);
    g.fillStyle(0xd95f8f).fillTriangle(x + dx, base - h, left + w + 4, base - h, x + dx, base - h - roof);
    g.lineStyle(1.5, 0x6b4425).lineBetween(x + dx, base - h - roof, x + dx, base - h - roof - 12);
    g.lineStyle(3, 0xffe25a).beginPath().arc(x + dx + 5, base - h - roof - 12, 5, .3, 2.6).strokePath();
    g.fillStyle(0x7d6bb0).fillRoundedRect(x + dx - 4, base - h + 14, 8, 11, { tl: 4, tr: 4, bl: 0, br: 0 });
  }
  g.fillStyle(0xf5ecff).fillRect(x - 70, base - 40, 140, 40);
  g.fillStyle(0xd9ccf2).fillRect(x - 70, base - 12, 140, 12);
  for (let i = 0; i < 8; i++) g.fillStyle(0xf5ecff).fillRect(x - 70 + i * 19, base - 47, 10, 8);
  g.fillStyle(0x6b4f9c).fillRoundedRect(x - 13, base - 30, 26, 30, { tl: 13, tr: 13, bl: 0, br: 0 });
}

function whale(g: Graphics, x: number, y: number) {
  g.fillStyle(0xffffff, .4).fillEllipse(x, y + 10, 84, 12);
  g.fillStyle(0x5a7fc0).fillEllipse(x, y, 72, 34).fillTriangle(x + 30, y, x + 50, y - 16, x + 50, y + 10);
  g.fillStyle(0xbfd8ff).fillEllipse(x - 6, y + 8, 50, 14);
  g.fillStyle(0x23314f).fillCircle(x - 20, y - 4, 3);
  g.lineStyle(3, 0xd4faff, .9);
  for (const side of [-1, 0, 1]) g.beginPath().arc(x - 10 + side * 8, y - 36, 10, Math.PI * (1.25 + side * .2), Math.PI * (1.6 + side * .2)).strokePath();
  g.lineBetween(x - 10, y - 16, x - 10, y - 32);
}

function trail(g: Graphics, route: Track, color: number, outline: number, alpha = 1) {
  const points = route.samples.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
  g.lineStyle(17, outline, .5 * alpha).strokePoints(points);
  g.lineStyle(11, color, alpha).strokePoints(points);
}

export function drawWorldMap(g: Graphics) {
  g.fillStyle(0x2f93c0).fillRect(0, 0, tuning.width, tuning.height);
  g.fillStyle(0x45aed3).fillEllipse(640, 400, 1500, 820);
  g.fillStyle(0x58bddd).fillEllipse(680, 470, 1200, 560);
  g.lineStyle(2.5, 0xc9f1ff, .55);
  for (let i = 0; i < 90; i++) {
    const x = (i * 211 + 37) % 1280;
    const y = (i * 127 + 51) % 720;
    g.beginPath().arc(x, y, 7, Math.PI * 1.1, Math.PI * 1.9).strokePath();
    g.beginPath().arc(x + 13, y, 7, Math.PI * 1.1, Math.PI * 1.9).strokePath();
  }

  const crystalLand: Ellipse[] = [[692, 322, 460, 250], [852, 362, 180, 130], [562, 332, 160, 130]];
  const jungleLand: Ellipse[] = [[232, 578, 450, 250], [112, 512, 190, 150], [382, 548, 180, 170]];
  const dunesLand: Ellipse[] = [[662, 602, 430, 210], [702, 522, 210, 130], [822, 642, 180, 120], [512, 600, 170, 140]];
  const lagoonLand: Ellipse[] = [[1082, 562, 380, 300], [982, 442, 210, 150], [1190, 650, 140, 110]];
  const land = [...crystalLand, ...jungleLand, ...dunesLand, ...lagoonLand];
  blob(g, 0xffffff, land, 54, .45);
  blob(g, 0xf6dc9c, land, 30);

  blob(g, 0x8a6fc4, crystalLand);
  for (const [x, base, w, h] of [[562, 300, 170, 112], [652, 286, 210, 148], [782, 276, 230, 168], [892, 306, 180, 124]]) {
    mountain(g, x, base, w, h);
  }
  blob(g, 0x7a60b6, [[692, 352, 420, 130]]);
  g.fillStyle(0x251a40).fillEllipse(772, 352, 58, 40);
  g.fillStyle(0x251a40).fillRect(743, 352, 58, 18);
  g.fillStyle(0xffd56e, .5).fillEllipse(772, 362, 34, 22);

  blob(g, 0x5aa84f, jungleLand);
  blob(g, 0x77c35f, [[200, 550, 300, 140], [100, 500, 120, 80]]);
  blob(g, 0xf2c46c, dunesLand);
  g.lineStyle(4, 0xdca253, .8);
  for (const [x, y] of [[620, 600], [720, 660], [540, 640], [810, 580], [700, 470]]) g.beginPath().arc(x, y + 30, 46, Math.PI * 1.2, Math.PI * 1.8).strokePath();
  blob(g, 0x86cf73, lagoonLand);
  g.fillStyle(0xf6dc9c).fillEllipse(1096, 586, 222, 140);
  g.fillStyle(0x46c8d4).fillEllipse(1096, 586, 190, 112);
  g.fillStyle(0x7fe3eb).fillEllipse(1086, 578, 140, 70);
  g.lineStyle(2, 0xffffff, .6);
  for (const [x, y] of [[1050, 600], [1120, 565], [1140, 610]]) g.beginPath().arc(x, y, 9, Math.PI * 1.1, Math.PI * 1.9).strokePath();
  g.fillStyle(0x6b6370).fillEllipse(1232, 450, 90, 120);
  g.fillStyle(0x8a8394).fillEllipse(1222, 430, 60, 80);
  g.fillStyle(0xbff4ff).fillRect(1206, 440, 18, 92);
  g.fillStyle(0xffffff, .7).fillRect(1210, 440, 5, 92);
  g.fillStyle(0xffffff, .7).fillEllipse(1215, 535, 46, 14);

  g.fillStyle(0x1d6f92, .35).fillEllipse(270, 455, 380, 54);
  for (const [x, y, r] of [[268, 262, 150], [168, 302, 112], [378, 300, 104], [232, 172, 110], [342, 176, 96], [312, 380, 78], [150, 384, 68], [420, 370, 58]]) {
    g.fillStyle(0xc9dcf0).fillCircle(x, y + 14, r);
  }
  for (const [x, y, r] of [[268, 252, 150], [168, 292, 112], [378, 290, 104], [232, 162, 110], [342, 166, 96], [312, 370, 78], [150, 374, 68], [420, 360, 58]]) {
    g.fillStyle(0xffffff).fillCircle(x, y, r);
  }
  blob(g, 0xffe6f2, [[200, 200, 110, 40], [330, 300, 120, 40], [130, 330, 70, 26]], 0, .7);
  g.lineStyle(9, 0xff8fb8, .55).beginPath().arc(346, 128, 112, Math.PI * 1.08, Math.PI * 1.92).strokePath();
  g.lineStyle(9, 0xffe25a, .55).beginPath().arc(346, 128, 103, Math.PI * 1.08, Math.PI * 1.92).strokePath();
  g.lineStyle(9, 0x9be8ff, .55).beginPath().arc(346, 128, 94, Math.PI * 1.08, Math.PI * 1.92).strokePath();
  castle(g, 345, 104);

  g.fillStyle(0x1d5f80, .45).fillEllipse(1106, 262, 330, 60);
  g.fillStyle(0x3c3552).fillEllipse(1102, 236, 310, 100);
  g.fillStyle(0x554b6e).fillEllipse(1094, 220, 270, 70);
  g.fillStyle(0x2a2440).fillTriangle(1060, 220, 1130, 220, 1094, 150);
  g.fillStyle(0xff7a4a, .7).fillTriangle(1084, 168, 1104, 168, 1094, 150);
  for (const [x, y, r] of [[1040, 104, 56], [1112, 88, 68], [1186, 110, 52], [1100, 120, 70], [1010, 128, 40], [1206, 140, 40]]) {
    g.fillStyle(0x3e3a56).fillCircle(x, y + 8, r);
    g.fillStyle(0x5d5878).fillCircle(x, y, r * .92);
  }
  g.lineStyle(2, 0x9aa6c8, .45);
  for (let i = 0; i < 14; i++) g.lineBetween(1010 + i * 15, 170 + i % 3 * 6, 1002 + i * 15, 196 + i % 3 * 6);

  trail(g, teaserRoute, 0xb9a6d9, 0x3c3552, .7);
  for (let s = 0; s < teaserRoute.length; s += 26) {
    const p = teaserRoute.at(s);
    g.fillStyle(0x6d5b91).fillCircle(p.x, p.y, 2.6);
  }
  trail(g, mapRoute, 0xf8e6b8, 0x7a4e2c);
  for (let s = 0; s < mapRoute.length; s += 17) {
    const p = mapRoute.at(s);
    g.fillStyle(0xc89a5e).fillCircle(p.x, p.y, 2.4);
  }

  for (const [x, y, s] of [[34, 628, 1], [20, 470, .9], [318, 700, .85], [430, 640, .8], [952, 568, .9], [1246, 660, .9], [1134, 600, .55], [470, 520, .75]]) palm(g, x, y, s);
  bananaTree(g, 448, 478, 1.05);
  hut(g, 200, 600);
  for (const [x, y, s] of [[60, 690, 1], [140, 455, .8], [300, 560, .9], [360, 445, .8], [262, 700, .7]]) bush(g, x, y, s);
  startArch(g, mapNodes[0]);
  g.fillStyle(0x7fe3eb).fillEllipse(500, 548, 70, 30);
  g.fillStyle(0xffffff, .6).fillEllipse(492, 544, 30, 8);
  pyramid(g, 696, 598, 82, 64);
  pyramid(g, 540, 610, 56, 44);
  for (const [x, y, s] of [[880, 600, .9], [612, 702, .75], [770, 488, .7], [850, 540, .65]]) cactus(g, x, y, s);
  boat(g, 1060, 590);
  for (const [x, y, s] of [[600, 402, .9], [900, 438, .8], [472, 282, .75], [668, 448, .6]]) crystal(g, x, y, s);
  whale(g, 1210, 316);
  for (const [x, y, s] of [[540, 60, .8], [760, 30, .6], [930, 290, .55], [60, 80, .7]]) cloud(g, x, y, s, .85);
}

export function drawMapLife(g: Graphics, clock: number, reach: number) {
  for (let s = 0; s <= reach; s += 17) {
    const p = mapRoute.at(s);
    const glow = .65 + Math.sin(clock * 4 - s * .03) * .35;
    g.fillStyle(0xffc93c, glow).fillCircle(p.x, p.y, 3.4);
  }
  for (let i = 0; i < 4; i++) {
    const x = (i * 360 + clock * (9 + i * 3)) % 1500 - 110;
    cloud(g, x, 40 + i * 155 % 520, .55 + i % 2 * .2, .38);
  }
  const flash = (clock % 3.7) < .16 || ((clock + 1.9) % 5.3) < .1;
  if (flash) {
    g.fillStyle(0xfff38a).fillPoints([v(1112, 120), v(1092, 160), v(1108, 160), v(1088, 206), v(1132, 148), v(1114, 148), v(1130, 120)], true);
    g.fillStyle(0xfff9c4, .16).fillCircle(1104, 160, 120);
  }
}
