import Phaser from 'phaser';
import { bubble, drawBobo, drawLandscape, palette } from './art';
import { defaultDifficulty, isDifficulty, makeRound, readProgress, regions, stages, unlocked } from './campaign';
import { burstPower, shooter, specials, tuning, type Color, type Special } from './game';
import type { Point, Track } from './path';
import { JungleSound } from './sound';
import emblem from './song-labs.png?inline';
import './style.css';

type Puff = { at: Point; color: Color; age: number; kind: 'shot' | 'hit' | 'pop'; angle: number; power: number };
const loadedSlot = { x: shooter.x - 41, y: shooter.y + 149 };
const nextSlot = { x: shooter.x + 41, y: shooter.y + 149 };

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
const map = element('map', HTMLElement);
const mapTitle = element('map-title', HTMLElement);
const mapProgress = element('map-progress', HTMLElement);
const mapRegions = element('map-regions', HTMLElement);
const difficultyMenu = element('difficulty', HTMLSelectElement);
const location = element('location', HTMLElement);
const roundStats = element('round-stats', HTMLElement);
const brand = element('brand', HTMLElement);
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
  private mode: 'ready' | 'map' | 'play' | 'pause' | 'result' = 'ready';
  private elapsed = 0;
  private clock = 0;
  private lastShot = -Infinity;
  private cheer = 0;
  private calloutAge = 0;
  private titleSince = 0;
  private puffs: Puff[] = [];
  private target = { x: 640, y: 170 };
  private effectsAudio = new JungleSound();
  private pieces!: Phaser.GameObjects.Graphics;
  private body!: Phaser.GameObjects.Graphics;
  private face!: Phaser.GameObjects.Graphics;
  private callout!: Phaser.GameObjects.Text;
  private titleBackdrop!: Phaser.GameObjects.Image;
  private stageBackdrop!: Phaser.GameObjects.Image;
  private stageLabels!: Phaser.GameObjects.Text[];
  private gateLabels: Phaser.GameObjects.Text[] = [];

  create() {
    this.bakeLandscape('title-background', []);
    this.stageBackdrop = this.add.image(0, 0, 'title-background').setOrigin(0);
    this.titleBackdrop = this.add.image(0, 0, 'title-background').setOrigin(0);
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
      if (this.mode === 'ready') {
        this.unlockAudio();
        this.showMap();
      } else if (this.mode === 'pause') this.play();
      else if (this.mode === 'result') {
        if (this.model.status === 'won' && this.stage.id < stages.length) this.startStage(this.stage.id + 1);
        else if (this.model.status === 'lost') this.startStage(this.stage.id);
        else this.showMap();
      }
    };
    pause.onclick = () => this.togglePause();
    audioButton.onclick = () => this.toggleSound();
    musicButton.onclick = () => {
      this.effectsAudio.setMusicMuted(!this.effectsAudio.musicMuted);
      musicButton.textContent = this.effectsAudio.musicMuted ? 'Music off' : 'Music on';
      musicButton.setAttribute('aria-pressed', String(!this.effectsAudio.musicMuted));
      if (!this.effectsAudio.musicMuted) this.unlockAudio();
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
    this.showTitle(false);
  }

  update(_time: number, delta: number) {
    if (this.mode === 'pause' || this.mode === 'map') return;
    const dt = Math.min(delta / 1000, 0.1);
    this.clock += dt;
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
      } else if (event.kind === 'won') this.cheer = 1;
    }
  }

  private unlockAudio() {
    if (this.effectsAudio.muted && this.effectsAudio.musicMuted) return;
    void this.effectsAudio.unlock().then(() => { audioStatus.hidden = true; }).catch((error: unknown) => {
      console.error('Fart Bubbles could not start audio:', error);
      audioStatus.hidden = false;
    });
  }

  private toggleSound() {
    this.effectsAudio.setMuted(!this.effectsAudio.muted);
    audioButton.textContent = this.effectsAudio.muted ? 'Sound off' : 'Sound on';
    audioButton.setAttribute('aria-pressed', String(!this.effectsAudio.muted));
    if (this.effectsAudio.muted) audioStatus.hidden = true;
    else this.unlockAudio();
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

  private showBoard() {
    map.hidden = true;
    boardElement.hidden = false;
    this.scale.refresh();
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
    this.showBoard();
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
    const frontier = unlocked(this.progress);
    const cleared = this.progress.stars.filter(Boolean).length;
    const total = this.progress.stars.reduce((sum, value) => sum + value, 0);
    location.textContent = 'CHAPTER ONE / ADVENTURE MAP';
    mapProgress.textContent = `${cleared} / ${stages.length} cleared · ${total} / ${stages.length * 3} stars · ${
      cleared < stages.length ? `Next: ${stages[frontier - 1].name}` : 'Chapter Two: The Thunderfruit is rumbling...'}`;
    const cards = regions.map((region, index) => {
      const card = document.createElement('section');
      card.className = 'region';
      card.dataset.theme = region.theme;
      const heading = document.createElement('h3');
      heading.textContent = `${region.icon} ${region.name}`;
      const route = document.createElement('ol');
      route.start = index * 8 + 1;
      for (const stage of stages.filter(item => item.region === index)) {
        const li = document.createElement('li');
        const node = document.createElement('button');
        const value = this.progress.stars[stage.id - 1];
        const locked = stage.id > frontier;
        const twin = stage.lanes.length === 2;
        node.type = 'button';
        node.className = 'node';
        node.disabled = locked;
        node.title = `Stage ${stage.id}: ${stage.name}${twin ? ' · Double chain' : ''} · ${
          locked ? 'Locked' : `${value} of 3 stars`}`;
        node.setAttribute('aria-label', node.title);
        if (stage.id === frontier && !value) node.setAttribute('aria-current', 'step');
        const number = document.createElement('strong');
        number.textContent = String(stage.id).padStart(2, '0');
        const rating = document.createElement('small');
        rating.textContent = locked ? 'Locked' : '★'.repeat(value) + '☆'.repeat(3 - value);
        const lanes = document.createElement('small');
        lanes.textContent = twin ? 'Twin' : '\u00a0';
        node.append(number, rating, lanes);
        node.onclick = () => this.startStage(stage.id);
        li.append(node);
        route.append(li);
      }
      card.append(heading, route);
      return card;
    });
    mapRegions.replaceChildren(...cards);
    boardElement.hidden = roundStats.hidden = pause.hidden = powers.hidden = true;
    difficultyMenu.disabled = false;
    map.hidden = false;
    mapTitle.focus();
  }

  private showTitle(focus = true) {
    this.mode = 'ready';
    this.titleSince = this.clock;
    this.showBoard();
    location.textContent = "BOBO'S BUBBLE ARCADE";
    this.show('CHAPTER ONE: THE GREAT POOT ROUTE', 'Fart Bubbles',
      'A little monkey. A big belly. Forty stages of fruity mayhem.', 'Adventure map', focus);
    brand.hidden = false;
    roundStats.hidden = powers.hidden = pause.hidden = true;
    difficultyMenu.disabled = false;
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
    overlay.dataset.title = String(this.mode === 'ready');
    brand.hidden = stars.hidden = goals.hidden = replayButton.hidden = mapButton.hidden = true;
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
    time.textContent = `${this.mode === 'ready' ? '0.0' : this.model.elapsed.toFixed(1)}s`;
    for (const special of ['shard', 'accident'] as const) {
      const button = powerButtons[special];
      button.disabled = !this.model.charges[special] || this.mode !== 'play';
      button.setAttribute('aria-pressed', String(this.model.special === special));
      const count = button.querySelector('strong');
      if (count) count.textContent = String(this.model.charges[special]);
    }
    const tip = this.model.special === 'shard' ? 'Super Shard: shatter up to four bubbles of the fruit you hit.'
      : this.model.special === 'accident' ? 'Accidental Explosion: blast the hit bubble and its nearby neighbors.'
      : 'One of each per attempt. Arm a special, then click to fire it.';
    if (powerDetail.textContent !== tip) powerDetail.textContent = tip;
  }

  private draw() {
    const g = this.pieces.clear();
    const isTitle = this.mode === 'ready';
    this.titleBackdrop.setVisible(isTitle);
    for (const label of [...this.stageLabels, ...this.gateLabels]) label.setVisible(!isTitle);
    if (isTitle) {
      const age = this.clock - this.titleSince;
      const reveal = reduceMotion ? 1 : Phaser.Math.Easing.Back.Out(Math.min(age / .84, 1));
      const motion = reduceMotion ? 0 : age;
      g.fillStyle(0xd6e69b, .23).fillCircle(904, 352, 255);
      g.fillStyle(0xffe6a1, .2).fillCircle(904, 352, 216);
      g.fillStyle(0x28583b, .55).fillEllipse(917, 534, 410, 75);
      for (const [i, color] of (['rose', 'lime', 'sky', 'gold'] as const).entries()) {
        const x = [707, 1128, 756, 1143][i];
        const y = [189, 184, 460, 466][i] + Math.sin(motion * 2 + i) * 14;
        bubble(g, { x: 904 + (x - 904) * reveal, y: y + (1 - reveal) * 52 }, color, (28 + i * 4) * Math.max(.02, Math.min(1, reveal)));
      }
      const jiggle = reduceMotion ? 0 : Math.sin(age * 5) * 5;
      drawBobo(this.body, this.face, -.96, motion, .16, 0,
        { x: 934 + (1 - reveal) * 84, y: 367 + (1 - reveal) * 95 + jiggle }, 4.15 * Math.max(.18, Math.min(1, reveal)));
      this.callout.setVisible(false);
      return;
    }
    const angle = Math.atan2(this.target.y - shooter.y, this.target.x - shooter.x);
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
    for (const puff of this.puffs) {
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
