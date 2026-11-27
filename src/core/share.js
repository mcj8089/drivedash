// src/core/share.js — 社媒分享（裂变营销）
// 支持 Facebook / X(Twitter) / WhatsApp / Reddit / Telegram / LinkedIn。
// 优先使用 Web Share API（移动端），否则打开对应平台分享 URL。文案含 {name} 占位（用户可输入名字）。
import { t } from './i18n.js';

export const SHARE_URL = 'https://pipygames.com'; // 分享落地页

export function shareText(levelId, stars, isBoss, name) {
  const who = name ? name.trim() : '';
  const base = isBoss ? t('share.boss') : t('share.text', { lvl: levelId, stars: '★'.repeat(stars || 0) });
  return who ? `${who}: ${base}` : base;
}

const enc = encodeURIComponent;

export function share(platform, data = {}) {
  const text = shareText(data.levelId, data.stars, data.boss, data.name);
  const map = {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${enc(SHARE_URL)}&quote=${enc(text)}`,
    twitter: `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(SHARE_URL)}`,
    whatsapp: `https://api.whatsapp.com/send?text=${enc(text + ' ' + SHARE_URL)}`,
    reddit: `https://www.reddit.com/submit?url=${enc(SHARE_URL)}&title=${enc(text)}`,
    telegram: `https://t.me/share/url?url=${enc(SHARE_URL)}&text=${enc(text)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(SHARE_URL)}`,
  };
  const url = map[platform];
  if (!url) return;
  // 移动端原生分享
  if (navigator.share && platform === 'native') {
    navigator.share({ title: 'Drive Dash', text, url: SHARE_URL }).catch(() => {});
    return;
  }
  window.open(url, '_blank', 'noopener');
}
