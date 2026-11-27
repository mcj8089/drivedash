// src/core/save.js — 本地存档（localStorage 单键覆盖，SCHEMA_VERSION 控制重置）
import { GAME_CONFIG } from '../../config/game.config.js';

const KEY = GAME_CONFIG.storageKey;
const VERSION = GAME_CONFIG.schemaVersion;

function defaultSave() {
  return { v: VERSION, unlocked: 1, stars: {}, settings: { sound: true } };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const d = JSON.parse(raw);
    if (d.v !== VERSION) return defaultSave(); // 形状变更 → 重置
    return Object.assign(defaultSave(), d);
  } catch (e) {
    return defaultSave();
  }
}

export function writeSave(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* 忽略 */ }
}

// 记录某关星级，并解锁下一关
export function recordResult(levelId, stars) {
  const s = loadSave();
  const prev = s.stars[levelId] || 0;
  if (stars > prev) s.stars[levelId] = stars;
  if (s.unlocked < levelId + 1) s.unlocked = levelId + 1;
  writeSave(s);
  return s;
}

export function totalStars() {
  const s = loadSave();
  return Object.values(s.stars).reduce((a, b) => a + b, 0);
}
