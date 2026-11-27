// src/core/audio.js — 程序生成音频的播放层（文件由 tools/gen_audio.py 生成到 assets/audio/）
// 使用 HTMLAudioElement 播放 .wav，零依赖、可离线。
import { loadSave, writeSave } from './save.js';

export const SFX_NAMES = [
  'slide', 'hit', 'win', 'lose', 'click', 'undo', 'boss',
  'star', 'select', 'push', 'fall', 'start', 'pause', 'resume', 'unlock',
];
export const BGM_NAMES = ['bgm_menu', 'bgm_play', 'bgm_boss', 'bgm_win'];

let enabled = true;
let els = {};
let bgmEl = null;
let bgmPlaying = null;

const base = (name) => `assets/audio/${name}.wav`;

export function initAudio() {
  const s = loadSave();
  enabled = s.settings && s.settings.sound !== false;
  preload();
}

function preload() {
  els = {};
  SFX_NAMES.forEach((n) => {
    const a = new Audio(base('sfx_' + n));
    a.preload = 'auto';
    els[n] = a;
  });
}

export function playSfx(name) {
  if (!enabled) return;
  const a = els[name];
  if (!a) return;
  try {
    const b = a.cloneNode();
    b.volume = 0.5;
    b.play().catch(() => {});
  } catch (e) { /* 文件缺失则静默 */ }
}

export function playBgm(name) {
  if (!enabled) return;
  if (bgmPlaying === name) return;
  stopBgm();
  const a = new Audio(base('bgm_' + name));
  a.loop = true;
  a.volume = 0.32;
  a.play().catch(() => {});
  bgmEl = a;
  bgmPlaying = name;
}

export function stopBgm() {
  if (bgmEl) { try { bgmEl.pause(); } catch (e) {} bgmEl = null; }
  bgmPlaying = null;
}

export function setEnabled(on) {
  enabled = on;
  if (!on) stopBgm();
  const s = loadSave();
  s.settings = s.settings || {};
  s.settings.sound = on;
  writeSave(s);
}

export function isEnabled() { return enabled; }
