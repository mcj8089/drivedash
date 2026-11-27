// config/ads.config.js — 广告位与渠道配置
// 暂不接真实账号：默认 channel='none'，仅展示占位广告（不发起任何真实网络请求）。
// 后续接入真实广告（如 Google AdSense / 自定义 SDK）只需：
//   1) 把 channel 改成 'adsense' 或 'custom'
//   2) 在 src/sdk/sdk.config.js 填入对应发布商 ID / 单元 ID
//   3) 实现 src/core/ads.js 中对应 channel 的 showAd 分支
// 游戏逻辑无需改动。
export const ADS_CONFIG = {
  enabled: true,
  channel: 'none',          // 'none' | 'adsense' | 'custom'
  slots: {
    interstitial: { id: 'dd_interstitial', showOn: 'game_start', autoCloseMs: 0 },
    banner:       { id: 'dd_banner',       showOn: 'level_complete', position: 'bottom' },
    rewarded:     { id: 'dd_rewarded',     showOn: 'request_hint_or_undo' },
  },
  placeholder: {
    brand: 'Your Ad Here',
    color: '#1f6feb',
    text: 'Advertisement',
  },
};
