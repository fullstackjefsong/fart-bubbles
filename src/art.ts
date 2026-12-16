import Phaser from 'phaser';
import type { Theme } from './campaign';
import { shooter, tuning, type Color, type Special } from './game';
import type { Point, Track } from './path';

type Graphics = Phaser.GameObjects.Graphics;
export const palette = {
  rose: { dark: 0xb82e66, fill: 0xfe7da0, edge: 0xffd5e0 },
  lime: { dark: 0x549e38, fill: 0xb9e685, edge: 0xefffc5 },
  sky: { dark: 0x257aa8, fill: 0x7ed7f5, edge: 0xd4faff },
  gold: { dark: 0xd48a27, fill: 0xfae37e, edge: 0xfff5bc },
} as const;

function oval(g: Graphics, x: number, y: number, w: number, h: number, fill: number, border?: number) {
  g.fillStyle(fill).fillEllipse(x, y, w, h);
  if (border !== undefined) g.lineStyle(2.5, border).strokeEllipse(x, y, w, h);
}

function curve(g: Graphics, color: number, width: number, ...xy: [number, number, number, number, number, number, number, number]) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = xy;
  const bezier = new Phaser.Curves.CubicBezier(
    new Phaser.Math.Vector2(x0, y0), new Phaser.Math.Vector2(x1, y1),
    new Phaser.Math.Vector2(x2, y2), new Phaser.Math.Vector2(x3, y3),
  );
  g.lineStyle(width, color).strokePoints(bezier.getPoints(20));
}

export function bubble(g: Graphics, { x, y }: Point, color: Color, r: number, special?: Special | null) {
  const { dark, fill, edge } = palette[color];
  g.fillStyle(dark).fillCircle(x, y, r);
  g.fillStyle(fill).fillCircle(x - r * 0.06, y - r * 0.15, r * 0.82);
  g.lineStyle(1.7, edge, 0.9).strokeCircle(x, y, r - 1);
  g.lineStyle(2, 0xffffff, 0.85).beginPath().arc(x, y, r * 0.72, 3.5, 4.55).strokePath();
  g.fillStyle(0xffffff, 0.67).fillCircle(x + r * 0.44, y + r * 0.55, r * 0.1);
  const d = r * .38;
  if (special === 'shard') {
    g.fillStyle(0x234b80).fillTriangle(x, y - d * 1.45, x - d, y + d, x + d, y + d);
    g.fillStyle(0xf6faff).fillTriangle(x, y - d * 1.45, x - d * .42, y + d * .46, x + d * .44, y + d * .15);
  } else if (special === 'accident') {
    g.fillStyle(0x7e452b).fillCircle(x, y + d * .2, d * .91);
    g.lineStyle(Math.max(1, r * .08), 0x7e452b).lineBetween(x + d * .25, y - d * .58, x + d * .85, y - d);
    g.fillStyle(0xfffcdd).fillCircle(x + d * .92, y - d * 1.08, d * .36);
  } else if (color === 'rose') {
    g.fillStyle(0xc72053).fillEllipse(x, y + d * .20, d * 1.76, d * 1.81);
    g.fillStyle(0x37804f).fillTriangle(x - d * .86, y - d * .87, x + d * .86, y - d * .87, x, y - d * .29);
    g.fillStyle(0xffddaa).fillCircle(x - .37 * d, y + .04 * d, .12 * d)
      .fillCircle(x + .35 * d, y + .17 * d, .12 * d).fillCircle(x, y + .52 * d, .12 * d);
  } else if (color === 'lime') {
    g.fillStyle(0x437c36).fillCircle(x, y, d);
    g.fillStyle(0xe4f7a4).fillCircle(x, y, d * .79);
    g.lineStyle(Math.max(1, r * .07), 0x6da841);
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3;
      g.lineBetween(x - d * .72 * Math.cos(a), y - d * .72 * Math.sin(a), x + d * .72 * Math.cos(a), y + d * .72 * Math.sin(a));
    }
  } else if (color === 'sky') {
    g.fillStyle(0x3458a8).fillCircle(x - d * .44, y + d * .16, d * .73).fillCircle(x + d * .48, y + d * .21, d * .68);
    g.fillStyle(0x5875c7).fillCircle(x, y - d * .45, d * .72);
    g.fillStyle(0x252f72).fillCircle(x, y - d * .6, d * .25)
      .fillCircle(x - d * .53, y + d * .13, d * .17).fillCircle(x + d * .62, y + d * .21, d * .16);
  } else {
    const arc = () => g.beginPath().arc(x, y - d * .57, d * 1.08, .11, 2.65).strokePath();
    g.lineStyle(d * .72, 0x8c572b); arc();
    g.lineStyle(d * .43, 0xffef91); arc();
  }
}

export function fartBubble(g: Graphics, x: number, y: number, r: number, t: number) {
  r *= 1 + Math.sin(t * 5.3) * .018;
  g.fillStyle(0xc9ef8a, .2).fillCircle(x, y, r);
  g.fillStyle(0xeaffb5, .14).fillCircle(x - r * .12, y - r * .14, r * .78);
  for (let i = 0; i < 3; i++) {
    const swirl: Phaser.Math.Vector2[] = [];
    for (let k = 0; k <= 24; k++) {
      const a = t * (.7 + i * .2) + i * 2.1 + k * .21;
      const d = r * (.16 + k * .019);
      swirl.push(new Phaser.Math.Vector2(x + Math.cos(a) * d, y + Math.sin(a) * d * .86));
    }
    g.lineStyle(r * .045, [0x9fcf5a, 0xb8dd6a, 0x86b94a][i], .34).strokePoints(swirl);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39 + t * .5;
    const d = r * (.25 + (i * .37 % 1) * .55) + Math.sin(t * 2 + i) * r * .04;
    g.fillStyle(0x7fae46, .34).fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d - Math.sin(t + i) * r * .05, r * (.018 + i % 3 * .008));
  }
  [0xff9ad5, 0x9be8ff, 0xfff29a, 0xb7ff9e].forEach((color, i) => {
    const a = t * .45 + i * 1.57;
    g.lineStyle(r * .05, color, .5).beginPath().arc(x, y, r * (.975 - i * .012), a, a + 2.3).strokePath();
  });
  g.lineStyle(Math.max(1.5, r * .022), 0xffffff, .75).strokeCircle(x, y, r);
  g.lineStyle(r * .075, 0xffffff, .78).beginPath().arc(x, y, r * .8, 3.65, 4.45).strokePath();
  g.lineStyle(r * .04, 0xffffff, .55).beginPath().arc(x, y, r * .8, 4.62, 4.8).strokePath();
  g.fillStyle(0xffffff, .9).fillCircle(x - r * .52, y - r * .3, r * .045);
  g.fillStyle(0xffffff, .45).fillCircle(x + r * .5, y + r * .52, r * .07);
}

export function leaf(g: Graphics, x: number, y: number, angle: number, length: number, width: number, color: number) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const point = (a: number, b: number) => new Phaser.Math.Vector2(x + a * cos - b * sin, y + a * sin + b * cos);
  const tip = point(length, 0);
  const outer = new Phaser.Curves.CubicBezier(point(0, 0), point(length * .28, width), point(length * .8, width), tip);
  const inner = new Phaser.Curves.CubicBezier(tip, point(length * .7, -width), point(length * .22, -width), point(0, 0));
  g.fillStyle(color).fillPoints([...outer.getPoints(10), ...inner.getPoints(10)], true);
  g.lineStyle(1.4, 0xd4ee95, 0.24).lineBetween(x, y, tip.x, tip.y);
}

const scenery = {
  jungle: [0x174c3e, 0x306748, 0x407850, 0x4c8656, 0xcee79e, 0x194f3b, 0xc89253, 0x795b3b, 0x8c6845],
  dunes: [0x773f3b, 0xa96447, 0xc58a53, 0xd49b5c, 0xffd996, 0x924e39, 0xf3cb87, 0x92543c, 0xb57442],
  lagoon: [0x114e65, 0x186c7d, 0x268e92, 0x329d9a, 0x9fe5dc, 0x116c80, 0x9cd8c7, 0x417c7c, 0x539892],
  cavern: [0x241d43, 0x44325a, 0x55406e, 0x684d7b, 0xe9a8ff, 0x493760, 0xbb9bcc, 0x543d67, 0x725580],
  clouds: [0x315e86, 0x487eab, 0x5795b8, 0x73a9c5, 0xe6f8ff, 0x4688ad, 0xe8c5a4, 0x786989, 0x9680a0],
} as const;

export function drawLandscape(g: Graphics, paths: readonly Track[], theme: Theme = 'jungle') {
  const [base, outer, middle, center, glint, speckle, rim, dark, trail] = scenery[theme];
  g.fillStyle(base).fillRect(0, 0, tuning.width, tuning.height);
  g.fillStyle(outer).fillEllipse(648, 375, 1050, 660);
  g.fillStyle(middle).fillEllipse(640, 366, 827, 493);
  g.fillStyle(center).fillEllipse(640, 361, 650, 337);

  for (let i = 0; i < 145; i++) {
    const x = (i * 197 + 47) % 1280;
    const y = (i * 109 + 29) % 720;
    g.fillStyle(i % 4 === 0 ? glint : speckle, 0.28);
    g.fillEllipse(x, y, 4 + i % 9, 2 + i % 4);
  }
  for (const [x, y, angle, scale] of [
    [35, 38, 0.8, 1.22], [210, 8, 1.5, .82], [460, 13, 1.7, .74], [752, 9, 1.2, .75],
    [1023, 32, 1.9, .8], [1248, 36, 2.35, 1.25], [1266, 215, 2.8, .68],
    [37, 700, -0.8, 1.37], [231, 711, -1.26, .76], [444, 718, -1.7, .72],
    [934, 728, -1.45, .81], [1117, 719, -2.05, .93], [1261, 694, -2.19, 1.32],
    [89, 383, 3, .56], [948, 425, .3, .57], [320, 463, -1.05, .46], [842, 262, -.29, .39],
  ]) {
    if (theme === 'jungle') {
      for (let j = 0; j < 5; j++) {
        leaf(g, x, y, angle + (j - 2) * .44, (98 - Math.abs(j - 2) * 13) * scale, 26 * scale,
          [0x205d47, 0x367b52, 0x65a55b, 0x4b945d, 0x2d765a][j]);
      }
    } else if (theme === 'dunes') {
      const top = y - 52 * scale;
      g.fillStyle(0x5b7149).fillRoundedRect(x - 9 * scale, top, 18 * scale, 54 * scale, 8 * scale);
      g.lineStyle(10 * scale, 0x748052).beginPath().moveTo(x - 20 * scale, top + 12 * scale)
        .lineTo(x - 20 * scale, top + 28 * scale).lineTo(x + 19 * scale, top + 28 * scale)
        .lineTo(x + 19 * scale, top + 7 * scale).strokePath();
      oval(g, x + 17, y + 6, 47 * scale, 10 * scale, 0xde9d66);
    } else if (theme === 'lagoon') {
      for (let j = 0; j < 3; j++) {
        g.lineStyle(2, 0x8bdfd9, .40 - j * .09);
        g.strokeEllipse(x + j * 7, y + j * 4, (44 + j * 24) * scale, (10 + j * 8) * scale);
      }
      oval(g, x + 12, y - 4, 23 * scale, 14 * scale, 0xe6a28e);
    } else if (theme === 'cavern') {
      for (let j = -1; j <= 1; j++) {
        const h = (j === 0 ? 62 : 39) * scale;
        const px = x + j * 15 * scale;
        g.fillStyle(j === 0 ? 0xb9a0f4 : 0x8375bf).fillTriangle(px - 13 * scale, y, px + 13 * scale, y, px + j * 8, y - h);
        g.lineStyle(2, 0xdbcdff, .67).lineBetween(px, y - 2, px + j * 8, y - h);
      }
    } else {
      g.fillStyle(0xe4f6fd, .44);
      for (let j = -2; j <= 2; j++) g.fillEllipse(x + j * scale * 21, y - (2 - Math.abs(j)) * 8, 65 * scale, 26 * scale);
    }
  }
  for (const [x, y] of [[91, 578], [277, 297], [1118, 99], [950, 496], [1169, 635], [104, 115], [511, 272], [1078, 345]]) {
    for (let i = 0; i < 5; i++) oval(g, x + Math.cos(i * 1.26) * 6, y + Math.sin(i * 1.26) * 6, 9, 8, 0xfa9572);
    g.fillStyle(0xffdf8f).fillCircle(x, y, 4);
  }
  paths.forEach((path, lane) => {
    const track = path.samples.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
    g.lineStyle(58, 0x163b31, 0.68).strokePoints(track);
    g.lineStyle(49, lane ? 0xa6cde2 : rim).strokePoints(track);
    g.lineStyle(43, dark).strokePoints(track);
    g.lineStyle(38, trail).strokePoints(track);
    for (let s = 0; s < path.length; s += 15) {
      const p = path.at(s);
      g.fillStyle(rim, 0.6).fillEllipse(p.x + (s % 7 - 3) * 3, p.y + (s % 5 - 2) * 3, 3, 2);
    }

    const gate = path.at(path.length);
    oval(g, gate.x + 3, gate.y + 8, 88, 59, 0x254437);
    oval(g, gate.x, gate.y, 74, 62, 0x3e694b, lane ? 0xa6cde2 : 0xf1ba58);
    oval(g, gate.x, gate.y, 58, 48, 0x213f37, 0x8c633e);
    curve(g, 0x53332d, 13, gate.x - 18, gate.y - 7, gate.x - 13, gate.y + 21, gate.x + 18, gate.y + 17, gate.x + 19, gate.y - 9);
    curve(g, 0xffd05c, 10, gate.x - 18, gate.y - 7, gate.x - 13, gate.y + 19, gate.x + 15, gate.y + 12, gate.x + 19, gate.y - 9);
    curve(g, 0xffeaaa, 2, gate.x - 16, gate.y - 6, gate.x - 8, gate.y + 10, gate.x + 9, gate.y + 9, gate.x + 16, gate.y - 3);
  });
}

export function drawBobo(body: Graphics, face: Graphics, angle: number, clock: number, sinceShot: number, cheer: number,
  center: Point = shooter, scale = 1.68) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const bounce = Math.sin(clock * 4) * 1.6;
  const kick = 1 - Math.min(1, sinceShot / .12);
  const relief = sinceShot >= .03 && sinceShot < .25;
  const pressure = Math.min(1, Math.max(0, (sinceShot - .19) * 3.5)) * (.76 + Math.sin(clock * 5) * .19);
  const tremble = Math.sin(clock * 44) * pressure * 1.25;
  const hop = 8 * Math.sin(cheer * Math.PI);
  const fur = 0xa96040;
  const edge = 0x452922;
  const back = 0xbc7650;
  const mirror = dx < 0 ? -1 : 1;
  const squeeze = scale * (1 - kick * .10 - pressure * .055);
  const shift = (squeeze - 1) * 25 + 7 * kick;
  body.clear().setPosition(center.x - dx * shift, center.y - dy * shift - hop)
    .setRotation(angle).setScale(squeeze, scale * (1 + kick * .14 + pressure * .12) * mirror);
  const curl = Math.sin(clock * 6) * 4 + tremble * 2;
  curve(body, edge, 10, 4, -15, 20, -35, 27, -51 + curl, 10, -48 + curl);
  curve(body, back, 6, 4, -15, 20, -35, 27, -51 + curl, 10, -48 + curl);
  curve(body, edge, 9, 10, -48 + curl, -6, -45 + curl, 2, -33, 10, -38);
  curve(body, back, 5, 10, -48 + curl, -6, -45 + curl, 2, -33, 10, -38);
  oval(body, -37, 25, 30, 18, fur, edge);
  oval(body, -2, 29, 28, 17, fur, edge);
  oval(body, -22, 0, 92, 63 + bounce * 2 + pressure * 8, fur, edge);
  oval(body, -34, 10, 54 + pressure * 5, 41 + bounce + pressure * 6, 0xf4bc8c);
  oval(body, -27, 16, 5, 4, 0xc17a58);
  oval(body, 5, -12, 41 + kick * 5, 31, back, edge);
  oval(body, 5, 12, 41 + kick * 5, 31, 0xc98053, edge);
  oval(body, 16, -9, 15, 11, 0xedab87);
  oval(body, 16, 11, 15, 11, 0xedab87);
  oval(body, -35 + pressure * 13, 21 - pressure * 9, 26, 13, back, edge);

  const head = 79 / 1.68 * scale + kick * 6;
  face.clear().setPosition(center.x - dx * head + tremble, center.y - dy * head - 13 - hop + bounce)
    .setScale(scale);
  oval(face, -25, -5, 24, 27, fur, edge);
  oval(face, 25, -5, 24, 27, fur, edge);
  oval(face, -26, -5, 13, 16, 0xe9a07c);
  oval(face, 26, -5, 13, 16, 0xe9a07c);
  oval(face, 0, 1, 57, 55, back, edge);
  curve(face, edge, 3, -9, -23, -12, -32, 3, -35, 6, -29);
  oval(face, -9, -4, 26, 30, 0xffd2a0);
  oval(face, 9, -4, 26, 30, 0xffd2a0);
  oval(face, 0, 12, 45 + pressure * 12, 26 + pressure * 4, 0xffd2a0);
  oval(face, -16 - pressure * 3, 10, 10 + pressure * 6, 7 + pressure * 4, 0xf39985);
  oval(face, 16 + pressure * 3, 10, 10 + pressure * 6, 7 + pressure * 4, 0xf39985);
  const blink = clock % 3.3 > 3.17;
  for (const x of [-10, 10]) {
    if (relief) curve(face, edge, 2.4, x - 5, -2, x - 3, -8, x + 3, -8, x + 5, -2);
    else if (pressure > .45 && cheer === 0) {
      const side = Math.sign(x);
      face.lineStyle(2.5, edge).lineBetween(x + side * 5, -13, x - side * 3, -9);
      face.beginPath().moveTo(x + side * 5, -6).lineTo(x - side * 2, -3).lineTo(x + side * 4, 0).strokePath();
    } else if (blink) face.lineStyle(2, edge).lineBetween(x - 3, -4, x + 3, -4);
    else {
      oval(face, x, -4, 13, cheer > 0 ? 18 : 15, 0xfffbdf);
      oval(face, x + dx * 3, -4 + dy * 3, 7, 9, edge);
      oval(face, x - 1 + dx * 3, -6 + dy * 3, 2.5, 3, 0xffffff);
    }
  }
  oval(face, 0, 5, 8, 5, 0xa45b45);
  if (relief || cheer > 0) {
    face.fillStyle(edge).beginPath().moveTo(-10, 12).lineTo(10, 12)
      .arc(0, 12, 10, 0, Math.PI).closePath().fillPath();
    oval(face, 1, 18, 8, 3, 0xf39985);
  } else if (pressure > .45) {
    oval(face, 1, 14, 8, 5, edge);
    if (pressure > .7) {
      const y = -14 + (clock * 15 % 6);
      oval(face, 26, y, 5, 8, 0x9ae9ed);
      face.fillStyle(0xd7faff).fillTriangle(24, y - 1, 25, y - 7, 28, y - 1);
    }
  }
  else curve(face, edge, 2.3, -8, 13, -4, 20, 6, 20, 11, 12);
}
