// src/core/ads.js — 广告适配层
// channel='none' 时仅展示占位广告（不发起任何真实网络请求），便于后续接入真实渠道。
// 真实接入：在 config/ads.config.js 把 channel 改为 'adsense'/'custom'，并在 src/sdk/sdk.config.js 填单元 ID，
// 然后在此文件实现对应 channel 的 showAd 分支即可，游戏逻辑无需改动。
import { ADS_CONFIG } from '../../config/ads.config.js';
import { t } from './i18n.js';

let overlayEl = null;

export function showAd(slot, opts = {}) {
  if (!ADS_CONFIG.enabled) return Promise.resolve({ shown: false });
  if (ADS_CONFIG.channel === 'none') return showPlaceholder(slot, opts);
  // 真实渠道在此接入（目前未实现）→ 直接放行
  return Promise.resolve({ shown: false });
}

function showPlaceholder(slot, opts) {
  return new Promise((resolve) => {
    if (overlayEl) overlayEl.remove();
    const p = ADS_CONFIG.placeholder;
    const rewarded = slot === 'rewarded';
    overlayEl = document.createElement('div');
    overlayEl.className = 'dd-ad-overlay';
    overlayEl.innerHTML =
      '<div class="dd-ad-box" style="border-color:' + p.color + '">' +
        '<div class="dd-ad-tag">' + t('ui.adPlaceholder') + '</div>' +
        '<div class="dd-ad-brand">' + p.brand + '</div>' +
        '<div class="dd-ad-note">' + (rewarded ? 'Rewarded ad (demo)' : 'Ad (demo) · no real network') + '</div>' +
        '<button class="dd-ad-close" data-close>' + t('ui.close') + '</button>' +
      '</div>';
    document.body.appendChild(overlayEl);
    const close = () => {
      if (overlayEl) { overlayEl.remove(); overlayEl = null; }
      resolve({ shown: true, rewarded: !!rewarded });
    };
    overlayEl.querySelector('[data-close]').addEventListener('click', close);
    if (rewarded) {
      const btn = overlayEl.querySelector('[data-close]');
      btn.disabled = true;
      let n = 3;
      btn.textContent = n + '…';
      const iv = setInterval(() => {
        n--;
        if (n <= 0) { clearInterval(iv); btn.disabled = false; btn.textContent = t('ui.close'); }
        else btn.textContent = n + '…';
      }, 1000);
    }
  });
}
