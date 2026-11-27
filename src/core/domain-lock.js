// src/core/domain-lock.js — 域名锁（双保险：index.html <head> 内联脚本最先执行做强制拦截；
// 此模块在 main.js 启动时再校验一次，并返回是否已被锁。）
import { DOMAIN_CONFIG } from '../../config/domains.config.js';

export function isDomainAllowed() {
  const host = (location.hostname || '').toLowerCase();
  return DOMAIN_CONFIG.allowed.some((d) => host === d || host.endsWith('.' + d));
}

// 若 index.html 内联脚本已拦截，window.__DD_LOCKED 已置 true。这里仅做二次确认与返回。
export function checkAndLock() {
  if (window.__DD_LOCKED) return true;
  if (!isDomainAllowed()) {
    window.__DD_LOCKED = true;
    showLockOverlay();
    setTimeout(() => { window.location.href = DOMAIN_CONFIG.redirectTo; }, DOMAIN_CONFIG.redirectDelayMs);
    return true;
  }
  return false;
}

function showLockOverlay() {
  if (document.getElementById('dd-lock')) return;
  const el = document.createElement('div');
  el.id = 'dd-lock';
  el.style.cssText =
    'position:fixed;inset:0;z-index:99999;background:#0b0e14;color:#e6edf3;' +
    'display:flex;align-items:center;justify-content:center;flex-direction:column;' +
    'font-family:system-ui,sans-serif;font-size:18px;text-align:center;padding:24px;';
  el.innerHTML =
    '<div style="font-size:42px;margin-bottom:12px;">🔒</div>' +
    '<div data-i18n="ui.lockMsg">This game is locked on this domain. Redirecting to the official site…</div>';
  document.body.appendChild(el);
}
