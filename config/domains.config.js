// config/domains.config.js — 域名锁
// 仅允许在以下域名运行；其他域名加载后等待 redirectDelayMs 再跳转 redirectTo。
// ⚠️ 若你改了这份配置，也请同步修改 index.html <head> 里的内联 allowlist（双保险）。
export const DOMAIN_CONFIG = {
  allowed: [
    'localhost',
    '127.0.0.1',
    'pipygames.com',
    'www.pipygames.com',
  ],
  redirectTo: 'https://pipygames.com',
  redirectDelayMs: 3000,
};
