// src/main.js — 启动流程（含 SDK 初始化与埋点）
import { initI18n, getLang } from './core/i18n.js';
import { initAudio } from './core/audio.js';
import { checkAndLock } from './core/domain-lock.js';
import SDK from './sdk/gamesdk.js';
import { Game } from './game/game.js';
import { UI } from './ui/ui.js';

function boot() {
  // 域名锁：若被拦截，index.html 内联脚本已展示遮罩并定时跳转，这里直接退出。
  if (checkAndLock()) return;

  initI18n();
  initAudio();
  SDK.init();
  SDK.track('game_load', { lang: getLang() });

  const canvas = document.getElementById('game');
  const ui = new UI();
  ui.init();
  const game = new Game(canvas, ui);
  ui.bindGame(game);

  // 调试句柄：供自动化视觉校验脚本切换关卡使用（不影响正常游戏流程）
  window.__DD_GAME__ = game;

  ui.showStart();
}

boot();
