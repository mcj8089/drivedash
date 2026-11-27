// src/core/assets.js — 图片/纹理加载（原创资产由 AI 生成，路径在此集中管理）
import * as THREE from 'three';

const loader = new THREE.TextureLoader();

export function loadTexture(url) {
  return new Promise((res, rej) => {
    loader.load(
      url,
      (tex) => { tex.colorSpace = THREE.SRGBColorSpace; res(tex); },
      undefined,
      (err) => rej(err),
    );
  });
}

// 原创主视觉与徽记（由 AI 生成，置于 assets/images/）
export const IMAGE_PATHS = {
  logo: 'assets/images/logo.png',
  thumbnail: 'assets/images/thumbnail.png',
  sky: 'assets/images/sky_dusk.png',
};
