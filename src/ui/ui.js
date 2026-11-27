// src/ui/ui.js — DOM 界面：HUD / 控制 / 关卡选择 / 胜负 / 分享 / 暂停
import { LEVELS } from '../../config/levels.js';
import { loadSave, totalStars } from '../core/save.js';
import { t, getLang, onLangChange } from '../core/i18n.js';
import { setEnabled, isEnabled } from '../core/audio.js';
import SDK from '../sdk/gamesdk.js';

const PLATFORMS = [
  ['facebook', 'Facebook'], ['twitter', 'X'], ['whatsapp', 'WhatsApp'],
  ['reddit', 'Reddit'], ['telegram', 'Telegram'], ['linkedin', 'LinkedIn'],
];

export class UI {
  init() {
    this._lastWin = null;
    this._build();
    this._wire();
    this._refreshLang();
    onLangChange(() => this._refreshLang());
  }

  _build() {
    const root = document.createElement('div');
    root.id = 'ui-root';
    root.innerHTML = `
      <div id="hud">
        <div class="hud-left">
          <div class="chip hud-level" id="hud-level">Level 1</div>
          <div class="chip" id="hud-moves">Moves: 0</div>
          <div class="chip hud-coins hidden" id="hud-coins">◈ 0/0</div>
        </div>
        <div class="hud-right">
          <div class="chip hud-stars" id="hud-stars">★ 0</div>
          <button class="icon-btn" id="btn-sound" data-i18n="ui.soundOn">Sound: On</button>
          <button class="icon-btn" id="btn-pause">⏸</button>
          <button class="icon-btn" id="btn-menu" data-i18n="ui.menu">Menu</button>
        </div>
      </div>

      <div id="boss-bar" class="hidden">
        <span class="boss-label" data-i18n="ui.boss">BOSS</span>
        <div class="boss-track"><div class="boss-fill" id="boss-fill"></div></div>
      </div>

      <div id="controls">
        <div class="dpad">
          <button class="dbtn up" data-dir="up">▲</button>
          <div class="dpad-mid">
            <button class="dbtn left" data-dir="left">◀</button>
            <button class="dbtn down" data-dir="down">▼</button>
            <button class="dbtn right" data-dir="right">▶</button>
          </div>
        </div>
        <div class="actions">
          <button class="act-btn" id="btn-undo" data-i18n="ui.undo">Undo</button>
          <button class="act-btn" id="btn-hint" data-i18n="ui.hint">Hint</button>
          <button class="act-btn" id="btn-share" data-i18n="ui.share">Share</button>
        </div>
      </div>

      <div id="overlay-start" class="overlay">
        <div class="panel">
          <img class="logo-img" src="assets/images/logo.png" alt="Drive Dash" />
          <h1 class="title">Drive Dash</h1>
          <p class="subtitle" data-i18n="game.tagline">Slide. Plan. Park it.</p>
          <button class="big-btn" id="btn-play" data-i18n="ui.start">START</button>
          <button class="big-btn ghost" id="btn-levels" data-i18n="ui.levelSelect">LEVELS</button>
        </div>
      </div>

      <div id="overlay-levels" class="overlay hidden">
        <div class="panel wide">
          <h2 data-i18n="ui.levelSelect">LEVELS</h2>
          <div class="level-grid" id="level-grid"></div>
          <button class="big-btn ghost" id="btn-levels-back" data-i18n="ui.menu">Menu</button>
        </div>
      </div>

      <div id="overlay-win" class="overlay hidden">
        <div class="panel">
          <h2 id="win-title" data-i18n="ui.win">Level Clear!</h2>
          <div class="stars-big" id="win-stars">★★★</div>
          <div class="win-coins hidden" id="win-coins">◈ 0/0</div>
          <div class="win-row">
            <button class="big-btn" id="btn-next" data-i18n="ui.next">Next</button>
            <button class="big-btn ghost" id="btn-replay" data-i18n="ui.replay">Replay</button>
          </div>
          <button class="big-btn ghost" id="btn-win-share" data-i18n="ui.share">Share</button>
          <button class="big-btn ghost" id="btn-win-menu" data-i18n="ui.menu">Menu</button>
        </div>
      </div>

      <div id="overlay-lose" class="overlay hidden">
        <div class="panel">
          <h2 data-i18n="ui.lose">Out of Moves</h2>
          <button class="big-btn" id="btn-retry" data-i18n="ui.retry">Retry</button>
          <button class="big-btn ghost" id="btn-lose-menu" data-i18n="ui.menu">Menu</button>
        </div>
      </div>

      <div id="overlay-pause" class="overlay hidden">
        <div class="panel">
          <h2 data-i18n="ui.pause">Pause</h2>
          <button class="big-btn" id="btn-resume" data-i18n="ui.resume">Resume</button>
          <button class="big-btn ghost" id="btn-pause-menu" data-i18n="ui.menu">Menu</button>
        </div>
      </div>

      <div id="toast" class="hidden"></div>
    `;
    document.body.appendChild(root);
    this.root = root;
  }

  _wire() {
    this.$ = (id) => document.getElementById(id);
    // 方向键
    this.root.querySelectorAll('[data-dir]').forEach(b => {
      b.addEventListener('click', () => this.game && this.game.move(b.getAttribute('data-dir')));
    });
    this.$('btn-undo').onclick = () => this.game && this.game.undo();
    this.$('btn-hint').onclick = () => this.game && this.game.hint();
    this.$('btn-share').onclick = () => this.showShare();
    this.$('btn-sound').onclick = () => {
      const on = !isEnabled(); setEnabled(on);
      this.$('btn-sound').textContent = on ? t('ui.soundOn') : t('ui.soundOff');
    };
    this.$('btn-pause').onclick = () => this.game && this.game.pause();
    this.$('btn-menu').onclick = () => this.showStart();

    this.$('btn-play').onclick = () => this._startGame();
    this.$('btn-levels').onclick = () => this.showLevels();
    this.$('btn-levels-back').onclick = () => this.showStart();

    this.$('btn-next').onclick = () => { this._hideAll(); this.game.gotoLevel(this.game.levelIndex + 1); };
    this.$('btn-replay').onclick = () => { this._hideAll(); this.game.restart(); };
    this.$('btn-win-share').onclick = () => this.showShare();
    this.$('btn-win-menu').onclick = () => this.showStart();
    this.$('btn-retry').onclick = () => { this._hideAll(); this.game.restart(); };
    this.$('btn-lose-menu').onclick = () => this.showStart();
    this.$('btn-resume').onclick = () => this.game.resume();
    this.$('btn-pause-menu').onclick = () => this.showStart();

    // 键盘
    window.addEventListener('keydown', (e) => {
      if (!this.game) return;
      const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
        w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
      if (map[e.key]) { e.preventDefault(); this.game.move(map[e.key]); }
      if (e.key === 'z' || e.key === 'Z') this.game.undo();
      if (e.key === 'h' || e.key === 'H') this.game.hint();
    });
  }

  bindGame(game) { this.game = game; }

  _startGame() {
    this._hideAll();
    const save = loadSave();
    this.game.gotoLevel(Math.max(0, (save.unlocked || 1) - 1));
  }

  onLevelLoaded(st) {
    this._hideAll();
    this.$('hud-level').textContent = (st.isBoss ? t('ui.boss') + ' · ' : t('ui.level') + ' ') + st.levelId + ' · ' + st.name;
    this.$('hud-moves').textContent = t('ui.moves') + ': ' + st.movesLeft;
    this.$('hud-stars').textContent = '★ ' + st.totalStars;
    this.$('btn-sound').textContent = st.soundOn ? t('ui.soundOn') : t('ui.soundOff');
    this.$('boss-bar').classList.toggle('hidden', !st.isBoss);
    if (st.isBoss) this._setBoss(st.bossHp, st.bossMax);
    this._setCoins(st);
    SDK.track('ui_level_loaded', { level: st.levelId });
  }

  onState(st) {
    this.$('hud-moves').textContent = t('ui.moves') + ': ' + st.movesLeft;
    this.$('hud-stars').textContent = '★ ' + st.totalStars;
    if (st.isBoss) this._setBoss(st.bossHp, st.bossMax);
    this._setCoins(st);
  }

  _setCoins(st) {
    const el = this.$('hud-coins');
    if (!el) return;
    if (!st.coinsTotal) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.textContent = '◈ ' + (st.coinsGot || 0) + '/' + st.coinsTotal;
    el.classList.toggle('complete', st.coinsGot >= st.coinsTotal);
  }

  // D-pad 方向可用性：不可走的方向变暗，玩家一眼看出"哪边能转"
  setDirAvail(avail) {
    if (!avail) return;
    this.root.querySelectorAll('[data-dir]').forEach(b => {
      const d = b.getAttribute('data-dir');
      b.classList.toggle('blocked', avail[d] === false);
    });
  }

  _setBoss(hp, max) {
    const fill = this.$('boss-fill');
    fill.style.width = Math.max(0, (hp / max) * 100) + '%';
  }

  showWin(data) {
    this._lastWin = data;
    if (data.isBoss) this.$('win-title').textContent = t('ui.bossDefeated');
    else if (!data.hasNext) this.$('win-title').textContent = t('ui.allClear');
    else this.$('win-title').textContent = t('ui.win');
    this.$('win-stars').textContent = '★★★☆☆☆'.slice(3 - data.stars, 6 - data.stars);
    const wc = this.$('win-coins');
    if (data.coinsTotal) {
      wc.classList.remove('hidden');
      wc.textContent = '◈ ' + (data.coinsGot || 0) + '/' + data.coinsTotal;
      wc.classList.toggle('complete', (data.coinsGot || 0) >= data.coinsTotal);
    } else {
      wc.classList.add('hidden');
    }
    this.$('btn-next').style.display = data.hasNext ? '' : 'none';
    this.$('overlay-win').classList.remove('hidden');
  }

  showLose() { this.$('overlay-lose').classList.remove('hidden'); }

  showPause() { this.$('overlay-pause').classList.remove('hidden'); }
  hidePause() { this.$('overlay-pause').classList.add('hidden'); }

  showStart() {
    this._hideAll();
    this.$('overlay-start').classList.remove('hidden');
  }

  showLevels() {
    this._hideAll();
    const save = loadSave();
    const grid = this.$('level-grid');
    grid.innerHTML = '';
    LEVELS.forEach((lv, i) => {
      const unlocked = lv.id <= (save.unlocked || 1);
      const stars = save.stars[lv.id] || 0;
      const b = document.createElement('button');
      b.className = 'lvl-cell' + (unlocked ? '' : ' locked');
      b.innerHTML = `<div class="lvl-num">${lv.boss ? '👹' : lv.id}</div>` +
        `<div class="lvl-name">${lv.name}</div>` +
        `<div class="lvl-stars">${unlocked ? '★★★☆☆☆'.slice(3 - stars, 6 - stars) : '🔒'}</div>`;
      if (unlocked) b.onclick = () => { this._hideAll(); this.game.gotoLevel(i); };
      grid.appendChild(b);
    });
    this.$('overlay-levels').classList.remove('hidden');
  }

  showShare() {
    const st = this.game ? this.game.getState() : { levelId: 1, isBoss: false };
    const data = this._lastWin || { levelId: st.levelId, stars: 0, isBoss: st.isBoss };
    const ov = document.createElement('div');
    ov.className = 'dd-share-overlay';
    ov.innerHTML = `
      <div class="dd-share-box">
        <h3>${t('ui.shareTitle')}</h3>
        <p>${t('ui.sharePrompt')}</p>
        <input class="dd-share-input" id="share-name" placeholder="${t('ui.yourName')}" />
        <div class="dd-share-grid">
          ${PLATFORMS.map(([p, n]) => `<button class="dd-share-btn" data-p="${p}">${n}</button>`).join('')}
        </div>
        <button class="dd-share-cancel" data-close>${t('ui.close')}</button>
      </div>`;
    document.body.appendChild(ov);
    ov.querySelector('[data-close]').onclick = () => ov.remove();
    ov.querySelectorAll('[data-p]').forEach(btn => {
      btn.onclick = () => {
        const name = ov.querySelector('#share-name').value;
        SDK.share(btn.getAttribute('data-p'), {
          levelId: data.levelId, stars: data.stars, boss: data.isBoss, name,
        });
        SDK.track('share_click', { platform: btn.getAttribute('data-p'), level: data.levelId });
      };
    });
  }

  toast(msg) {
    const el = this.$('toast');
    el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => el.classList.add('hidden'), 1600);
  }

  flashHint(dir) {
    const b = this.root.querySelector(`[data-dir="${dir}"]`);
    if (!b) return;
    b.classList.add('flash');
    setTimeout(() => b.classList.remove('flash'), 600);
  }

  _hideAll() {
    ['overlay-start', 'overlay-levels', 'overlay-win', 'overlay-lose', 'overlay-pause']
      .forEach(id => this.$(id).classList.add('hidden'));
  }

  _refreshLang() {
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.getAttribute('data-i18n')); });
    if (this.game) this.onLevelLoaded(this.game.getState());
  }
}
