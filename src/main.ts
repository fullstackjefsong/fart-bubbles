import Phaser from 'phaser';
import { bubble, drawBobo, drawLandscape, fartBubble, palette, powerToken } from './art';
import { defaultDifficulty, isDifficulty, makeRound, readProgress, regions, stages, unlocked } from './campaign';
import { burstPower, pickupRules, shooter, specials, tuning, type Color, type Special } from './game';
import { drawMapLife, drawWorldMap } from './map-art';
import { mapNodes, mapRoute, nodeDistance, regionBanners, stormIsland } from './map-layout';
import type { Point, Track } from './path';
import { JungleSound } from './sound';
import emblem from './song-labs.png?inline';
import './style.css';

type Puff = { at: Point; color: Color; age: number; kind: 'shot' | 'hit' | 'pop'; angle: number; power: number };
type Floater = { x: number; y: number; vx: number; vy: number; color: Color; age: number; life: number; r: number };
const loadedSlot = { x: shooter.x - 41, y: shooter.y + 149 };
const nextSlot = { x: shooter.x + 41, y: shooter.y + 149 };
const fruits: readonly Color[] = ['rose', 'lime', 'sky', 'gold'];
const intro = {
  bobo: { x: 400, y: 470 }, scale: 3.3, angle: -.8, bubble: 64, zoom: 5.2,
  open: .1, world: 2.05, zoomOut: 2.6, revealed: 4.2, squeak: 4.25, wrong: 3.5, pop: 4.75, ready: 5.6,
};
const introAim = { x: Math.cos(intro.angle), y: Math.sin(intro.angle) };
const ease = (k: number) => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;

function element<T extends HTMLElement>(id: string, type: { new(): T }): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`Missing game element: ${id}`);
  return found;
}

const score = element('score', HTMLElement);
const remaining = element('remaining', HTMLElement);
const combo = element('combo', HTMLElement);
const time = element('time', HTMLElement);
const overlay = element('overlay', HTMLElement);
const tagline = element('tagline', HTMLElement);
const message = element('message', HTMLElement);
const detail = element('detail', HTMLElement);
const action = element('action', HTMLButtonElement);
const pause = element('pause', HTMLButtonElement);
const audioButton = element('audio', HTMLButtonElement);
const audioStatus = element('audio-status', HTMLElement);
const musicButton = element('music', HTMLButtonElement);
const titleButton = element('title', HTMLButtonElement);
const replayButton = element('replay', HTMLButtonElement);
const mapButton = element('return-map', HTMLButtonElement);
const boardElement = element('board', HTMLElement);
const splash = element('splash', HTMLElement);
const splashSound = element('splash-sound', HTMLButtonElement);
const mapLayer = element('map-layer', HTMLElement);
const difficultyMenu = element('difficulty', HTMLSelectElement);
const location = element('location', HTMLElement);
const roundStats = element('round-stats', HTMLElement);
const stars = element('stars', HTMLElement);
const goals = element('goals', HTMLElement);
const saveStatus = element('save-status', HTMLElement);
const powers = element('powers', HTMLElement);
const powerDetail = element('power-detail', HTMLElement);
const powerButtons = { shard: element('shard', HTMLButtonElement), accident: element('accident', HTMLButtonElement) };
const progressKey = 'fart-bubbles:campaign:v1';
const legacyKey = 'fart-bubbles:banana-gate:stars';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const labels = { fontFamily: 'system-ui', fontStyle: 'bold', color: '#fff2c4', fontSize: '13px', stroke: '#294233', strokeThickness: 3 };
element('emblem', HTMLImageElement).src = emblem;
element('badge', HTMLImageElement).src = emblem;
for (const [selector, word] of [['.fart', 'FART'], ['.bubbles', 'BUBBLES']] as const) {
  const holder = splash.querySelector(selector);
  if (!holder) throw new Error(`Missing title word: ${selector}`);
  holder.replaceChildren(...[...word].map((letter, i) => {
    const span = document.createElement('span');
    span.className = 'l';
    span.style.setProperty('--i', String(i));
    span.textContent = letter;
    return span;
  }));
}

function puffDuration(puff: Puff) {
  return puff.kind === 'hit' ? .19 : .38 + (puff.power - 1) * .17;
}

function showStars(value: number, label: string) {
  stars.textContent = '★'.repeat(value) + '☆'.repeat(3 - value);
  stars.setAttribute('aria-label', `${label}: ${value} out of 3`);
}

class Jungle extends Phaser.Scene {
  private stage = stages[0];
  private progress = readProgress(null, null);
  private model = makeRound(this.stage, defaultDifficulty);
  private mode: 'intro' | 'map' | 'play' | 'pause' | 'result' = 'intro';
  private elapsed = 0;
  private clock = 0;
  private lastShot = -Infinity;
  private cheer = 0;
  private calloutAge = 0;
  private titleSince = 0;
  private lastWall = performance.now();
  private introSeen = -1;
  private floaters: Floater[] = [];
  private boboStage = 0;
  private travel?: { from: number; to: number; start: number; hops: number; hop: number };
  private puffs: Puff[] = [];
  private target = { x: 640, y: 170 };
  private effectsAudio = new JungleSound();
  private pieces!: Phaser.GameObjects.Graphics;
  private body!: Phaser.GameObjects.Graphics;
  private face!: Phaser.GameObjects.Graphics;
  private callout!: Phaser.GameObjects.Text;
  private titleBackdrop!: Phaser.GameObjects.Image;
  private mapBackdrop!: Phaser.GameObjects.Image;
  private stageBackdrop!: Phaser.GameObjects.Image;
  private stageLabels!: Phaser.GameObjects.Text[];
  private gateLabels: Phaser.GameObjects.Text[] = [];

  create() {
    this.bakeLandscape('title-background', []);
    const atlas = this.add.graphics();
    drawWorldMap(atlas);
    atlas.generateTexture('world-map', tuning.width, tuning.height);
    atlas.destroy();
    this.stageBackdrop = this.add.image(0, 0, 'title-background').setOrigin(0);
    this.titleBackdrop = this.add.image(0, 0, 'title-background').setOrigin(0);
    this.mapBackdrop = this.add.image(0, 0, 'world-map').setOrigin(0).setVisible(false);
    this.pieces = this.add.graphics();
    this.body = this.add.graphics();
    this.face = this.add.graphics();
    this.stageLabels = [
      this.add.text(loadedSlot.x, loadedSlot.y + 36, 'LOADED', { ...labels, fontSize: '15px' }).setOrigin(.5),
      this.add.text(nextSlot.x, nextSlot.y + 36, 'NEXT', labels).setOrigin(.5),
    ];
    this.callout = this.add.text(0, 0, '', { ...labels, fontSize: '24px', strokeThickness: 5 })
      .setOrigin(.5).setVisible(false);
    this.input.mouse?.disableContextMenu();
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => { this.aim(pointer); this.draw(); });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.mode === 'intro') {
        this.advanceIntro();
        return;
      }
      if (this.mode !== 'play') return;
      this.aim(pointer);
      if (pointer.rightButtonDown()) this.model.swap();
      else if (pointer.leftButtonDown()) this.model.fire(this.target);
      this.consumeEvents();
      this.draw();
    });
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === 'KeyM') this.toggleSound();
      else if (this.mode === 'intro' && (event.code === 'Enter' || event.code === 'Space')
        && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        this.advanceIntro();
      }
      else if (event.code === 'Digit1') this.arm('shard');
      else if (event.code === 'Digit2') this.arm('accident');
      else if ((event.code === 'KeyP' || event.code === 'Escape') && (this.mode === 'play' || this.mode === 'pause')) this.togglePause();
      else if (event.code === 'Escape' && this.mode === 'map') this.showTitle();
      else if (event.code === 'Space' && this.mode === 'play' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        this.model.swap();
        this.consumeEvents();
        this.hud();
      }
    };
    window.addEventListener('keydown', onKey, true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', onKey, true);
      this.effectsAudio.close();
    });
    this.game.events.on(Phaser.Core.Events.BLUR, () => { if (this.mode === 'play') this.togglePause(); });
    action.onclick = () => {
      if (this.mode === 'pause') this.play();
      else if (this.mode === 'result') {
        if (this.model.status === 'won' && this.stage.id < stages.length) this.startStage(this.stage.id + 1);
        else if (this.model.status === 'lost') this.startStage(this.stage.id);
        else this.showMap();
      }
    };
    pause.onclick = () => this.togglePause();
    audioButton.onclick = () => this.toggleSound();
    musicButton.onclick = () => this.toggleMusic();
    splashSound.onclick = () => {
      const on = this.effectsAudio.muted;
      if (this.effectsAudio.muted === on) this.toggleSound();
      if (this.effectsAudio.musicMuted === on) this.toggleMusic();
      splashSound.blur();
    };
    titleButton.onclick = () => this.showTitle();
    replayButton.onclick = () => this.startStage(this.stage.id);
    mapButton.onclick = () => this.showMap();
    powerButtons.shard.onclick = () => { this.arm('shard'); powerButtons.shard.blur(); };
    powerButtons.accident.onclick = () => { this.arm('accident'); powerButtons.accident.blur(); };
    try {
      this.progress = readProgress(localStorage.getItem(progressKey), localStorage.getItem(legacyKey));
    } catch (error: unknown) {
      this.showSaveError(error);
    }
    difficultyMenu.value = this.progress.difficulty;
    difficultyMenu.onchange = () => {
      const setting = difficultyMenu.value;
      if (isDifficulty(setting)) {
        this.progress.difficulty = setting;
        this.saveProgress();
      }
    };
    this.showTitle(true);
  }

  update(_time: number, delta: number) {
    const wall = performance.now();
    const elapsed = (wall - this.lastWall) / 1000;
    this.lastWall = wall;
    if (this.mode === 'pause') return;
    // Cinematic and map animation follow real time even when frames stutter; gameplay keeps the stable capped step.
    const dt = this.mode === 'intro' || this.mode === 'map' ? Phaser.Math.Clamp(elapsed, 0, .25) : Math.min(delta / 1000, 0.1);
    this.clock += dt;
    if (this.mode === 'intro') this.runIntro(dt);
    if (this.travel) {
      const hop = Math.floor((this.clock - this.travel.start) / .42);
      if (hop > this.travel.hop && hop >= 0 && hop < this.travel.hops) {
        this.travel.hop = hop;
        this.effectsAudio.cue('hop');
        const at = mapRoute.at(this.boboDistance());
        this.puffs.push({ at: { x: at.x, y: at.y - 16 }, color: 'lime', age: 0, kind: 'shot', angle: Math.PI / 2, power: 1 });
      }
    }
    if (this.travel && this.clock - this.travel.start >= this.travel.hops * .42) {
      this.boboStage = this.travel.to;
      this.travel = undefined;
      this.cheer = 1;
    }
    if (this.mode === 'play') {
      this.elapsed += dt;
      while (this.elapsed >= tuning.step && this.model.status === 'playing') {
        this.model.tick(tuning.step);
        this.consumeEvents();
        this.elapsed -= tuning.step;
      }
      this.hud();
      if (this.model.status !== 'playing') this.finishStage();
    }
    this.cheer = Math.max(0, this.cheer - dt * 2.4);
    this.calloutAge = Math.max(0, this.calloutAge - dt);
    for (const puff of this.puffs) puff.age += dt;
    this.puffs = this.puffs.filter(puff => puff.age < puffDuration(puff));
    for (const f of this.floaters) {
      f.age += dt;
      const drag = Math.exp(-2.6 * dt);
      f.vx *= drag;
      f.vy = f.vy * drag - 26 * dt;
      f.x += (f.vx + Math.sin(f.age * 2.3 + f.r) * 14) * dt;
      f.y += f.vy * dt;
    }
    this.floaters = this.floaters.filter(f => f.age < f.life);
    this.draw();
  }

  private consumeEvents() {
    for (const event of this.model.drainEvents()) {
      this.effectsAudio.play(event);
      if (event.kind === 'shot') {
        this.lastShot = this.clock;
        this.puffs.push({ ...event, age: 0, power: event.special ? 1.4 : 1 });
      } else if (event.kind === 'hit') {
        this.puffs.push({ ...event, age: 0, angle: 0, power: 1 });
      } else if (event.kind === 'pop') {
        const power = burstPower(event.points.length, event.depth, event.special);
        for (const at of event.points) this.puffs.push({ at, age: 0, kind: 'pop', angle: 0, color: event.color, power });
        const at = event.points[Math.floor(event.points.length / 2)];
        this.callout.setPosition(Phaser.Math.Clamp(at.x, 70, 1210), at.y - 36)
          .setScale(Math.min(1.42, 1 + (power - 1) * .16))
          .setText(event.special ? `${specials[event.special].name}!` : event.depth > 1 ? `${event.depth}x CHAIN FART!` : 'PFFT-POP!');
        this.calloutAge = .64;
        if (event.depth > 1) this.cheer = 1;
      } else if (event.kind === 'pickup') {
        this.puffs.push({ at: event.at, age: 0, kind: 'pop', angle: 0, color: specials[event.special].color, power: 1.6 });
        this.callout.setPosition(Phaser.Math.Clamp(event.at.x, 90, 1190), event.at.y - 44).setScale(1.15)
          .setText(`+1 ${specials[event.special].name}!`);
        this.calloutAge = .9;
        this.cheer = 1;
      } else if (event.kind === 'won') this.cheer = 1;
    }
  }

  private unlockAudio(music = true) {
    if (this.effectsAudio.muted && this.effectsAudio.musicMuted) return;
    void this.effectsAudio.unlock(music).then(() => { audioStatus.hidden = true; }).catch((error: unknown) => {
      console.error('Fart Bubbles could not start audio:', error);
      audioStatus.hidden = false;
    });
  }

  private toggleMusic() {
    this.effectsAudio.setMusicMuted(!this.effectsAudio.musicMuted);
    musicButton.textContent = this.effectsAudio.musicMuted ? 'Music off' : 'Music on';
    musicButton.setAttribute('aria-pressed', String(!this.effectsAudio.musicMuted));
    this.syncSplashSound();
    if (!this.effectsAudio.musicMuted) this.unlockAudio(this.mode !== 'intro' || this.clock - this.titleSince >= intro.pop);
  }

  private syncSplashSound() {
    const on = !this.effectsAudio.muted || !this.effectsAudio.musicMuted;
    splashSound.innerHTML = on ? '&#x1F50A;' : '&#x1F507;';
    splashSound.setAttribute('aria-pressed', String(on));
  }

  private advanceIntro() {
    const age = this.clock - this.titleSince;
    if (age < intro.pop - .2) {
      this.unlockAudio(false);
      this.titleSince = this.clock - (intro.pop - .18);
      this.introSeen = intro.squeak;
    } else {
      this.unlockAudio();
      this.showMap();
    }
  }

  private runIntro(dt: number) {
    const age = this.clock - this.titleSince;
    const was = this.introSeen;
    this.introSeen = age;
    const crossed = (at: number) => was < at && age >= at;
    if (crossed(intro.open)) this.effectsAudio.cue('open');
    if (crossed(intro.zoomOut)) this.effectsAudio.cue('rise');
    if (crossed(intro.squeak)) this.effectsAudio.cue('squeak');
    if (crossed(intro.pop)) {
      this.effectsAudio.cue('boom');
      this.effectsAudio.startMusic();
      if (!reduceMotion) this.cameras.main.shake(460, .016);
      const at = this.introBubble(intro.pop);
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2 + .3;
        this.puffs.push({ at: { x: at.x + Math.cos(a) * 40, y: at.y + Math.sin(a) * 40 }, color: i % 2 ? 'lime' : 'gold',
          age: -i * .025, kind: 'pop', angle: 0, power: 3.2 });
      }
      this.puffs.push({ at, color: 'lime', age: 0, kind: 'pop', angle: 0, power: 4.6 });
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2 + (i % 3) * .2;
        const speed = 420 + (i * 137 % 5) * 110;
        this.floaters.push({ x: at.x, y: at.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 80,
          color: fruits[i % 4], age: 0, life: 5 + i % 4, r: 15 + i % 4 * 4 });
      }
    }
    const idle = age - intro.pop - 1.8;
    const cycle = 3.6;
    if (idle > 0 && Math.floor(idle / cycle) > Math.floor((idle - dt) / cycle)) {
      const butt = this.introButt();
      this.effectsAudio.cue('tiny');
      this.puffs.push({ at: butt, color: 'lime', age: 0, kind: 'shot', angle: intro.angle, power: 1 });
      this.floaters.push({ x: butt.x + introAim.x * 20, y: butt.y + introAim.y * 20, vx: introAim.x * 260, vy: introAim.y * 260,
        color: fruits[Math.floor(idle / cycle) % 4], age: 0, life: 6, r: 17 });
    }
    const phase = age < intro.world ? 'presents' : age < intro.wrong ? 'world' : age < intro.pop ? 'wrong'
      : age < intro.ready ? 'title' : 'ready';
    if (splash.dataset.phase !== phase) splash.dataset.phase = phase;
  }

  private introButt() {
    const d = 27 * intro.scale / 3.3;
    return { x: intro.bobo.x + introAim.x * d, y: intro.bobo.y + introAim.y * d };
  }

  private introBubble(age: number) {
    const r = this.introRadius(age);
    const butt = this.introButt();
    return { x: butt.x + introAim.x * (r - 6), y: butt.y + introAim.y * (r - 6) };
  }

  private introRadius(age: number) {
    const inflate = Phaser.Math.Clamp((age - intro.revealed) / (intro.pop - intro.revealed), 0, 1);
    return intro.bubble * (1 + inflate ** 2 * .45);
  }

  private resetCamera() {
    this.cameras.main.setZoom(1).centerOn(tuning.width / 2, tuning.height / 2);
  }

  private setScreen(screen: 'intro' | 'map' | 'play') {
    if (document.body.dataset.screen === screen) return;
    document.body.dataset.screen = screen;
    requestAnimationFrame(() => this.scale.refresh());
  }

  private toggleSound() {
    this.effectsAudio.setMuted(!this.effectsAudio.muted);
    audioButton.textContent = this.effectsAudio.muted ? 'Sound off' : 'Sound on';
    audioButton.setAttribute('aria-pressed', String(!this.effectsAudio.muted));
    this.syncSplashSound();
    if (this.effectsAudio.muted) audioStatus.hidden = true;
    else this.unlockAudio(this.mode !== 'intro' || this.clock - this.titleSince >= intro.pop);
  }

  private aim(pointer: Phaser.Input.Pointer) { this.target = { x: pointer.x, y: pointer.y }; }

  private arm(special: Special) {
    if (this.mode !== 'play') return;
    this.model.arm(special);
    this.consumeEvents();
    this.hud();
    this.draw();
  }

  private showSaveError(error: unknown) {
    console.error('Fart Bubbles could not read or save campaign progress:', error);
    saveStatus.hidden = false;
  }

  private saveProgress() {
    try {
      localStorage.setItem(progressKey, JSON.stringify(this.progress));
    } catch (error: unknown) {
      this.showSaveError(error);
    }
  }

  private bakeLandscape(key: string, paths: readonly Track[]) {
    const board = this.add.graphics();
    drawLandscape(board, paths, paths.length ? this.stage.theme : 'jungle');
    board.generateTexture(key, tuning.width, tuning.height);
    board.destroy();
  }

  private showScreen(screen: 'intro' | 'map' | 'play') {
    this.setScreen(screen);
    splash.hidden = screen !== 'intro';
    mapLayer.hidden = screen !== 'map';
    titleButton.hidden = screen !== 'map';
    if (screen !== 'intro') {
      this.resetCamera();
      this.floaters = [];
    }
    if (screen !== 'play') overlay.hidden = true;
  }

  private startStage(id: number) {
    const stage = stages[id - 1];
    if (!stage || id > unlocked(this.progress)) throw new Error(`Stage ${id} is not available.`);
    const skin = `stage-${id}`;
    if (this.stageBackdrop.texture.key !== skin) {
      const old = this.stageBackdrop.texture.key;
      this.stage = stage;
      this.bakeLandscape(skin, stage.lanes.map(lane => lane.track));
      this.stageBackdrop.setTexture(skin);
      if (old !== 'title-background') this.textures.remove(old);
      for (const label of this.gateLabels) label.destroy();
      this.gateLabels = stage.lanes.map(({ track }, lane) => {
        const gate = track.at(track.length);
        return this.add.text(gate.x, gate.y + 40, stage.lanes.length === 2 ? `GATE ${lane ? 'B' : 'A'}` : 'GATE', labels).setOrigin(.5);
      });
    }
    this.stage = stage;
    this.model = makeRound(stage, this.progress.difficulty);
    this.puffs = [];
    this.lastShot = -Infinity;
    this.cheer = this.calloutAge = 0;
    location.textContent = `${String(stage.id).padStart(2, '0')} / ${stage.name}${stage.lanes.length === 2 ? ' / Double chain' : ''}`;
    this.showScreen('play');
    roundStats.hidden = pause.hidden = false;
    difficultyMenu.disabled = true;
    this.play();
    this.draw();
    this.hud();
  }

  private finishStage() {
    const won = this.model.status === 'won';
    const previous = this.progress.stars[this.stage.id - 1];
    const final = won && this.stage.id === stages.length;
    if (this.model.stars > previous) {
      this.progress.stars[this.stage.id - 1] = this.model.stars;
      this.saveProgress();
    }
    this.mode = 'result';
    this.show(final ? 'CHAPTER ONE COMPLETE' : `${this.stage.id} / ${this.stage.name}`,
      final ? 'A storm is brewing...' : won ? 'Top banana!' : 'Aw, nuts!',
      final ? 'Across the clouds, the Thunderfruit is rumbling. Bobo will return in Chapter Two.'
        : `${this.model.score} points • ${this.model.elapsed.toFixed(1)}s • ${this.model.bestCombo}x best combo`,
      final ? 'Adventure map' : won ? 'Next stage' : 'Retry stage');
    showStars(this.model.stars, 'Stage rating');
    stars.hidden = goals.hidden = false;
    goals.textContent = `Best: ${this.progress.stars[this.stage.id - 1]}/3 · Clear • ${this.stage.starTime}s or less • 2x chain reaction`;
    replayButton.hidden = !won;
    mapButton.hidden = final;
    pause.disabled = true;
    powers.hidden = true;
  }

  private showMap() {
    this.mode = 'map';
    this.showScreen('map');
    this.puffs = [];
    const frontier = unlocked(this.progress);
    const cleared = this.progress.stars.filter(Boolean).length;
    const total = this.progress.stars.reduce((sum, value) => sum + value, 0);
    location.textContent = `ADVENTURE MAP · ${cleared} / ${stages.length} CLEARED · ${total} / ${stages.length * 3} ★`;
    if (!this.boboStage) this.boboStage = frontier;
    else if (frontier > this.boboStage && !this.travel) {
      this.travel = { from: this.boboStage, to: frontier, start: this.clock + .45, hops: Math.min(6, (frontier - this.boboStage) * 2), hop: -1 };
    }
    const banners = regions.map((region, index) => {
      const banner = document.createElement('p');
      banner.className = 'map-banner';
      banner.dataset.theme = region.theme;
      banner.textContent = `${region.icon} ${region.name}`;
      this.place(banner, regionBanners[index]);
      return banner;
    });
    const teaser = document.createElement('p');
    teaser.className = 'map-teaser';
    const teaserTitle = document.createElement('strong');
    teaserTitle.textContent = '\u{1F512} CHAPTER TWO';
    teaser.append(teaserTitle, cleared < stages.length ? 'Coming soon\u2026' : 'The Thunderfruit awaits\u2026');
    this.place(teaser, stormIsland);
    let current: HTMLButtonElement | undefined;
    const nodes = stages.map(stage => {
      const node = document.createElement('button');
      const value = this.progress.stars[stage.id - 1];
      const locked = stage.id > frontier;
      const twin = stage.lanes.length === 2;
      node.type = 'button';
      node.className = 'map-node';
      node.dataset.theme = stage.theme;
      node.disabled = locked;
      node.setAttribute('aria-label', `Stage ${stage.id}: ${stage.name}${twin ? ', double chain' : ''}, ${
        locked ? 'locked' : `${value} of 3 stars`}`);
      if (stage.id === frontier && !value) {
        node.setAttribute('aria-current', 'step');
        current = node;
      }
      const number = document.createElement('span');
      number.textContent = String(stage.id);
      const tip = document.createElement('span');
      tip.className = 'tip';
      tip.textContent = locked ? `${stage.id}. Locked` : `${stage.id}. ${stage.name}${twin ? ' · Double chain' : ''}`;
      node.append(number, tip);
      if (!locked) {
        const pips = document.createElement('span');
        pips.className = 'pips';
        pips.textContent = '★'.repeat(value) + '☆'.repeat(3 - value);
        node.append(pips);
      }
      if (twin) {
        const badge = document.createElement('span');
        badge.className = 'twin';
        badge.textContent = '2x';
        node.append(badge);
      }
      node.onclick = () => this.startStage(stage.id);
      this.place(node, mapNodes[stage.id - 1]);
      return node;
    });
    mapLayer.replaceChildren(...banners, teaser, ...nodes);
    roundStats.hidden = pause.hidden = powers.hidden = true;
    difficultyMenu.disabled = false;
    (current ?? nodes[frontier - 1]).focus({ preventScroll: true });
    this.draw();
  }

  private place(item: HTMLElement, { x, y }: Point) {
    item.style.left = `${x / tuning.width * 100}%`;
    item.style.top = `${y / tuning.height * 100}%`;
  }

  private showTitle(replay = false) {
    this.mode = 'intro';
    this.showScreen('intro');
    const fresh = replay && !reduceMotion;
    this.titleSince = fresh ? this.clock : this.clock - intro.ready;
    this.introSeen = fresh ? -1 : intro.ready;
    this.puffs = [];
    splash.dataset.phase = fresh ? 'presents' : 'ready';
    location.textContent = "BOBO'S BUBBLE ARCADE";
    roundStats.hidden = powers.hidden = pause.hidden = true;
    difficultyMenu.disabled = false;
    if (fresh) this.unlockAudio(false);
    this.draw();
    this.hud();
  }

  private togglePause() {
    if (this.mode === 'pause') this.play();
    else if (this.mode === 'play') {
      this.mode = 'pause';
      this.show('TAKE A BREATHER', 'Paused', 'The chain will wait.', 'Resume');
      mapButton.hidden = false;
      powers.hidden = true;
      pause.textContent = 'Resume';
    }
  }

  private show(label: string, title: string, body: string, button: string, focus = true) {
    tagline.textContent = label;
    message.textContent = title;
    detail.textContent = body;
    action.textContent = button;
    stars.hidden = goals.hidden = replayButton.hidden = mapButton.hidden = true;
    overlay.hidden = false;
    if (focus) action.focus();
  }

  private play() {
    this.unlockAudio();
    this.mode = 'play';
    this.elapsed = 0;
    overlay.hidden = true;
    powers.hidden = false;
    action.blur();
    pause.blur();
    pause.disabled = false;
    pause.textContent = 'Pause';
  }

  private hud() {
    score.textContent = String(this.model.score).padStart(5, '0');
    remaining.textContent = String(this.model.chain.length);
    combo.textContent = this.model.bestCombo ? `${this.model.bestCombo}x` : '--';
    time.textContent = `${this.mode === 'intro' ? '0.0' : this.model.elapsed.toFixed(1)}s`;
    for (const special of ['shard', 'accident'] as const) {
      const button = powerButtons[special];
      button.disabled = !this.model.charges[special] || this.mode !== 'play';
      button.setAttribute('aria-pressed', String(this.model.special === special));
      const count = button.querySelector('strong');
      if (count) count.textContent = String(this.model.charges[special]);
    }
    const tip = this.model.special === 'shard' ? 'Super Shard: shatter up to four bubbles of the fruit you hit.'
      : this.model.special === 'accident' ? 'Accidental Explosion: blast the hit bubble and its nearby neighbors.'
      : this.model.charges.shard + this.model.charges.accident ? 'Special ready! Press 1 or 2 to arm it, then click to fire.'
      : 'Shoot the glowing tokens that float in to earn specials.';
    if (powerDetail.textContent !== tip) powerDetail.textContent = tip;
  }

  private draw() {
    const g = this.pieces.clear();
    const scene = this.mode === 'intro' ? 'intro' : this.mode === 'map' ? 'map' : 'stage';
    this.titleBackdrop.setVisible(scene === 'intro');
    this.mapBackdrop.setVisible(scene === 'map');
    this.stageBackdrop.setVisible(scene === 'stage');
    for (const label of [...this.stageLabels, ...this.gateLabels]) label.setVisible(scene === 'stage');
    if (scene !== 'stage') this.callout.setVisible(false);
    if (scene === 'intro') this.drawIntro(g);
    else if (scene === 'map') this.drawMap(g);
    else this.drawStage(g);
  }

  private drawPuffs(g: Phaser.GameObjects.Graphics) {
    for (const puff of this.puffs) {
      if (puff.age < 0) continue;
      const { x, y } = puff.at;
      const p = puff.age / puffDuration(puff);
      const color = palette[puff.color].edge;
      if (puff.kind !== 'shot') {
        g.lineStyle(3 * (1 - p), color, 1 - p).strokeCircle(x, y, 7 + p * (puff.kind === 'hit' ? 23 : 39 * puff.power));
      }
      if (puff.kind === 'hit') continue;
      const lobes = puff.kind === 'shot' ? 6 : Math.round(6 + puff.power);
      for (let i = 0; i < lobes; i++) {
        const a = puff.kind === 'shot' ? puff.angle + (i - 2.5) * .41 : i * Math.PI * 2 / lobes;
        const d = 7 + p * (18 + i * 2.3) * puff.power;
        g.fillStyle(i % 2 ? color : 0xfff3c7, (1 - p) * .8)
          .fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d - p * 13,
            puff.kind === 'shot' ? 4 + p * 8 : (4 + p * 8) * Math.sqrt(puff.power) * (1 - p));
      }
    }
  }

  private drawIntro(g: Phaser.GameObjects.Graphics) {
    const age = this.clock - this.titleSince;
    const peak = intro.zoom + .55;
    const zoom = age < intro.zoomOut ? intro.zoom + .55 * age / intro.zoomOut
      : age < intro.revealed ? 1 + (peak - 1) * (1 - ease((age - intro.zoomOut) / (intro.revealed - intro.zoomOut))) : 1;
    const focus = this.introBubble(Math.min(age, intro.pop));
    const k = (zoom - 1) / (peak - 1);
    this.cameras.main.setZoom(zoom).centerOn(640 + (focus.x - 640) * k, 360 + (focus.y - 360) * k);
    const sincePop = age - intro.pop;
    let since = 5;
    let cheer = 0;
    if (sincePop >= 0) {
      const idle = sincePop - 1.8;
      if (idle < 0) since = Math.min(sincePop, .2);
      else {
        const c = idle % 3.6;
        since = c < .25 ? c : c < 2.6 ? .19 : .19 + (c - 2.6) * .9;
        if (c >= .25 && c < 2.6) cheer = .001;
      }
    }
    const butt = this.introButt();
    if (age > intro.zoomOut) {
      for (let i = 0; i < 6; i++) {
        const drift = (this.clock * .35 + i / 6) % 1;
        g.fillStyle(0xb5e64e, .2 * (1 - drift)).fillCircle(butt.x + Math.sin(i * 2.4 + this.clock) * 50 - drift * 30,
          butt.y - drift * 120 - i * 6, 14 + drift * 26);
      }
    }
    if (sincePop < 0) {
      fartBubble(g, focus.x, focus.y, this.introRadius(age), this.clock);
      if (age > intro.revealed) {
        g.lineStyle(4, 0x9fcf5a, .7);
        for (let i = 0; i < 3; i++) {
          const wave: Phaser.Math.Vector2[] = [];
          for (let s = 0; s <= 10; s++) {
            wave.push(new Phaser.Math.Vector2(focus.x - 40 + i * 40 + Math.sin(s * .9 + this.clock * 9 + i) * 6,
              focus.y - this.introRadius(age) - 14 - s * 5));
          }
          g.strokePoints(wave);
        }
      }
    }
    for (const f of this.floaters) {
      const fade = Math.min(1, (f.life - f.age) / .8);
      if (fade > .5) bubble(g, f, f.color, f.r * (fade * .4 + .6));
      else {
        g.lineStyle(2, 0xffffff, fade * 1.6).strokeCircle(f.x, f.y, f.r * (1.6 - fade * 1.2));
      }
    }
    this.drawPuffs(g);
    drawBobo(this.body, this.face, intro.angle, this.clock, since, cheer, intro.bobo, intro.scale);
  }

  private boboDistance() {
    if (!this.travel) return nodeDistance[Math.max(1, this.boboStage) - 1];
    const { from, to, start, hops } = this.travel;
    const k = Phaser.Math.Clamp((this.clock - start) / (hops * .42), 0, 1);
    return Phaser.Math.Linear(nodeDistance[from - 1], nodeDistance[to - 1], ease(k));
  }

  private drawMap(g: Phaser.GameObjects.Graphics) {
    const s = this.boboDistance();
    drawMapLife(g, this.clock, s);
    this.drawPuffs(g);
    const at = mapRoute.at(s);
    let angle = Math.PI / 2 + Math.sin(this.clock * 1.4) * .12;
    let since = .19;
    let lift = 0;
    if (this.travel && this.clock >= this.travel.start) {
      const phase = (this.clock - this.travel.start) / .42 % 1;
      const ahead = mapRoute.at(s + 6);
      angle = Math.PI / 2 + (ahead.x >= at.x ? .75 : -.75);
      since = phase * .42;
      lift = Math.sin(phase * Math.PI) * 24;
    }
    g.fillStyle(0x2a1a10, .28).fillEllipse(at.x, at.y + 6, Math.max(20, 56 - lift * .5), 16);
    drawBobo(this.body, this.face, angle, this.clock, since, this.cheer, { x: at.x, y: at.y - 44 - lift }, .9);
  }

  private drawStage(g: Phaser.GameObjects.Graphics) {    const angle = Math.atan2(this.target.y - shooter.y, this.target.x - shooter.x);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    g.fillStyle(0x203f30, .44).fillEllipse(shooter.x, shooter.y + 25, 174, 66);
    g.fillStyle(0x203b2e, .97).fillRoundedRect(shooter.x - 87, loadedSlot.y - 33, 174, 85, 19);
    g.fillStyle(0x284c39).fillRoundedRect(nextSlot.x - 35, nextSlot.y - 28, 70, 74, 15);
    const loadedColor = this.model.special ? specials[this.model.special].color : this.model.loaded;
    const loadedRim = palette[loadedColor].edge;
    g.fillStyle(loadedRim, .19).fillRoundedRect(loadedSlot.x - 39, loadedSlot.y - 29, 78, 76, 15);
    g.lineStyle(2, loadedRim, .83).strokeRoundedRect(loadedSlot.x - 39, loadedSlot.y - 29, 78, 76, 15);
    bubble(g, loadedSlot, loadedColor, 24, this.model.special);
    bubble(g, nextSlot, this.model.special ? this.model.loaded : this.model.next, 14);
    for (let d = 45; d <= 141; d += 12) {
      g.fillStyle(loadedRim, .75 - (d - 45) * .004)
        .fillCircle(shooter.x + dx * d, shooter.y + dy * d, d === 45 ? 3.4 : 2.2);
    }
    for (const lane of this.model.lanes) {
      for (const member of lane.chain) bubble(g, lane.track.at(member.s), member.color, tuning.radius);
    }
    for (const pickup of this.model.pickups) powerToken(g, pickup, pickup.kind, this.clock, pickup.age, pickupRules.life);
    this.drawPuffs(g);
    for (const shot of this.model.shots) bubble(g, shot, shot.color, tuning.radius, shot.special);
    drawBobo(this.body, this.face, angle, this.clock, this.clock - this.lastShot, this.cheer);
    this.callout.setVisible(this.calloutAge > 0).setAlpha(Math.min(1, this.calloutAge * 4));
  }
}

new Phaser.Game({
  type: Phaser.CANVAS, width: tuning.width, height: tuning.height, parent: 'game',
  backgroundColor: '#174c3e', audio: { noAudio: true },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: Jungle,
});
