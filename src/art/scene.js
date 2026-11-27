// src/art/scene.js — 渲染器 / 黄昏渐变天空 / 城市天际线 / 灯光
import * as THREE from 'three';
import { GAME_CONFIG } from '../../config/game.config.js';

function makeSky(scene, theme) {
  // 竖直渐变贴图（自绘 canvas，兼容性最好）
  const c = document.createElement('canvas');
  c.width = 4; c.height = 512;
  const x = c.getContext('2d');
  const grad = x.createLinearGradient(0, 0, 0, 512);
  const top = new THREE.Color(theme.sky.top), bottom = new THREE.Color(theme.sky.bottom);
  const mid = top.clone().lerp(bottom, 0.62);
  grad.addColorStop(0, '#' + top.getHexString());        // 天顶
  grad.addColorStop(0.34, '#' + mid.getHexString());     // 紫霞
  grad.addColorStop(0.495, '#' + bottom.getHexString()); // 地平线橙光
  grad.addColorStop(0.51, '#2a2331');                    // 地平线以下压暗
  grad.addColorStop(1, '#15121c');
  x.fillStyle = grad;
  x.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(320, 32, 20),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
  );
  scene.add(sky);
  return sky;
}

// 地平线落日光晕（对应主视觉图的落日）
function makeSunGlow(scene, theme) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const grad = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,214,150,0.95)');
  grad.addColorStop(0.25, 'rgba(255,166,90,0.55)');
  grad.addColorStop(0.6, 'rgba(255,120,70,0.18)');
  grad.addColorStop(1, 'rgba(255,120,70,0)');
  x.fillStyle = grad;
  x.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending,
  }));
  spr.position.set(-150, 20, -190);
  spr.scale.set(230, 230, 1);
  scene.add(spr);
  return spr;
}

// 楼体贴图：暗色楼体 + 随机亮灯小窗
function makeBuildingTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#1a2130';
  x.fillRect(0, 0, 128, 256);
  const cols = 6, rows = 14;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const lit = Math.random() < 0.42;
      x.fillStyle = lit
        ? (Math.random() < 0.7 ? 'rgba(255,207,122,0.95)' : 'rgba(160,210,255,0.9)')
        : 'rgba(30,38,54,0.9)';
      x.fillRect(8 + i * 20, 10 + j * 17, 11, 8);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSkyline(scene) {
  const group = new THREE.Group();
  const tex = makeBuildingTexture();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: tex,
    emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55,
    roughness: 0.9, metalness: 0.1,
  });
  const R = 78, count = 60;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.1;
    const r = R * (0.88 + Math.random() * 0.45);
    const h = 14 + Math.random() * 34;
    const w = 6 + Math.random() * 7;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bodyMat);
    b.position.set(Math.cos(a) * r, h / 2 - 4, Math.sin(a) * r);
    group.add(b);
  }
  scene.add(group);
  return group;
}

// 环形高架路（环境车流轨道）
function makeRingRoad(scene) {
  const road = new THREE.Mesh(
    new THREE.RingGeometry(25, 37, 64),
    new THREE.MeshStandardMaterial({ color: 0x1d2129, roughness: 0.95 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.y = -0.04;
  scene.add(road);
  // 路缘灯带
  const lamp = new THREE.Mesh(
    new THREE.RingGeometry(24.7, 25, 64),
    new THREE.MeshBasicMaterial({ color: 0x35c8ff, fog: false })
  );
  lamp.rotation.x = -Math.PI / 2;
  lamp.position.y = -0.02;
  scene.add(lamp);
}

// —— 环境贴图（IBL）——
// 金属车漆在"只有方向光、没有环境反射"时会渲染成死黑（金属度越高越暗）。
// 这里用黄昏渐变 + 落日暖斑 + 对侧冷补光画一张等距柱状全景图，
// 经 PMREMGenerator 卷积成 scene.environment，车漆/轮毂/金币才会有反射层次。
function makeEnvTexture(theme) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const x = c.getContext('2d');

  const top = new THREE.Color(theme.sky.top);
  const bottom = new THREE.Color(theme.sky.bottom);
  const grad = x.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.00, '#' + top.clone().multiplyScalar(2.1).getHexString()); // 天顶
  grad.addColorStop(0.34, '#' + top.clone().lerp(bottom, 0.45).getHexString()); // 紫霞
  grad.addColorStop(0.49, '#' + bottom.clone().multiplyScalar(1.25).getHexString()); // 地平线橙
  grad.addColorStop(0.52, '#3b3341');
  grad.addColorStop(1.00, '#171420');                                             // 地面反射
  x.fillStyle = grad;
  x.fillRect(0, 0, 512, 256);

  // 落日暖光斑：方向与主平行光 sun.position(-36,46,24) 对齐
  const sx = 464, sy = 62, sr = 88;
  const sg = x.createRadialGradient(sx, sy, 0, sx, sy, sr);
  sg.addColorStop(0.00, 'rgba(255,240,205,1)');
  sg.addColorStop(0.22, 'rgba(255,196,126,0.85)');
  sg.addColorStop(1.00, 'rgba(255,140,80,0)');
  x.fillStyle = sg;
  x.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);

  // 对侧冷色天光（给车身另一侧补出轮廓，避免只剩单边高光）
  const cx = 56, cy = 84, cr = 128;
  const cg = x.createRadialGradient(cx, cy, 0, cx, cy, cr);
  cg.addColorStop(0.00, 'rgba(126,176,255,0.5)');
  cg.addColorStop(1.00, 'rgba(126,176,255,0)');
  x.fillStyle = cg;
  x.fillRect(cx - cr, cy - cr, cr * 2, cr * 2);

  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createWorld(canvas) {
  const theme = GAME_CONFIG.world;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(theme.sky.bottom, 70, 240);

  makeSky(scene, theme);
  makeSkyline(scene);
  makeSunGlow(scene, theme);
  makeRingRoad(scene);

  // 生成 IBL 环境贴图（金属车漆 / 轮毂 / 金币的反射来源）
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(makeEnvTexture(theme));
  scene.environment = envRT.texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(GAME_CONFIG.camera.fov, 1, 0.1, 600);

  const hemi = new THREE.HemisphereLight(theme.sky.top, 0x5a4a55, 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd9a0, 2.3);
  sun.position.set(-36, 46, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const d = 42;
  sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
  sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 170;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x88aaff, 0.4);
  fill.position.set(24, 22, -24);
  scene.add(fill);

  return { renderer, scene, camera, sun, envRT };
}
