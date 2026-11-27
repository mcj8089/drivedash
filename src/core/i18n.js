// src/core/i18n.js — 中英文案切换（?lang= 参数，默认 en，无游戏内切换按钮）
import { LOCALES } from '../../config/locales.js';

let current = 'en';
const listeners = [];

export function initI18n() {
  const params = new URLSearchParams(location.search);
  const lang = params.get('lang');
  current = (lang === 'zh' || lang === 'en') ? lang : 'en'; // 默认英文
  document.documentElement.lang = current;
  applyDom();
}

export function t(key, vars) {
  let s = (LOCALES[current] && LOCALES[current][key]) || LOCALES.en[key] || key;
  if (vars) for (const k in vars) s = String(s).replace('{' + k + '}', vars[k]);
  return s;
}

export function getLang() { return current; }

export function onLangChange(fn) { listeners.push(fn); }

function applyDom() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.getAttribute('data-i18n'));
  });
  listeners.forEach((fn) => fn(current));
}
