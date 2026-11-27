// src/game/level.js — 关卡 3D 场景：天台混凝土块竞技场（以 AI 主视觉图为基准）
// 程序化 Canvas 贴图：沥青地砖 / 混凝土块 / 木箱 / 发光终点台
import * as THREE from 'three';
import { GAME_CONFIG } from '../../config/game.config.js';

function canvasTex(size, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}

// —— 沥青地砖（整关一张图：暗色沥青 + 噪点 + 网格缝）——
function makeFloorTexture(level) {
  const px = 56;
  const W = level.grid.w, H = level.grid.h;
  const c = document.createElement('canvas');
  c.width = W * px; c.height = H * px;
  const x = c.getContext('2d');
  x.fillStyle = '#333947';
  x.fillRect(0, 0, c.width, c.height);
  // 每格亮度微差（真实地砖感）
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const v = (Math.random() - 0.5) * 0.11;
      x.fillStyle = v > 0 ? `rgba(190,200,215,${v})` : `rgba(0,0,0,${-v})`;
      x.fillRect(i * px, j * px, px, px);
    }
  }
  // 沥青噪点
  for (let n = 0; n < W * H * 26; n++) {
    const a = Math.random() * 0.05;
    x.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.6})`;
    x.fillRect(Math.random() * c.width, Math.random() * c.height, 1.5, 1.5);
  }
  // 网格缝
  x.strokeStyle = 'rgba(118,128,144,0.42)';
  x.lineWidth = 2;
  for (let i = 0; i <= W; i++) { x.beginPath(); x.moveTo(i * px, 0); x.lineTo(i * px, c.height); x.stroke(); }
  for (let j = 0; j <= H; j++) { x.beginPath(); x.moveTo(0, j * px); x.lineTo(c.width, j * px); x.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// —— 混凝土块贴图（天台围墙）——
const concreteTex = () => canvasTex(256, (x, s) => {
  x.fillStyle = '#7e838b';
  x.fillRect(0, 0, s, s);
  for (let n = 0; n < 900; n++) {
    const a = Math.random() * 0.08;
    x.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.4})`;
    x.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
  // 水渍
  for (let n = 0; n < 5; n++) {
    const gx = Math.random() * s, gy = Math.random() * s, r = 20 + Math.random() * 46;
    const grad = x.createRadialGradient(gx, gy, 0, gx, gy, r);
    grad.addColorStop(0, 'rgba(40,44,52,0.16)');
    grad.addColorStop(1, 'rgba(40,44,52,0)');
    x.fillStyle = grad;
    x.fillRect(gx - r, gy - r, r * 2, r * 2);
  }
  // 面板缝
  x.strokeStyle = 'rgba(28,32,40,0.55)';
  x.lineWidth = 5;
  x.strokeRect(3, 3, s - 6, s - 6);
  x.lineWidth = 3;
  x.beginPath(); x.moveTo(s / 2, 4); x.lineTo(s / 2, s - 4); x.stroke();
}, 1);

// —— 木箱贴图（可推障碍）——
const crateTex = () => canvasTex(256, (x, s) => {
  x.fillStyle = '#a97b42';
  x.fillRect(0, 0, s, s);
  // 木板纹理
  for (let n = 0; n < 40; n++) {
    x.strokeStyle = `rgba(70,45,18,${0.08 + Math.random() * 0.12})`;
    x.lineWidth = 1 + Math.random() * 2.5;
    const y0 = Math.random() * s;
    x.beginPath(); x.moveTo(0, y0);
    x.bezierCurveTo(s * 0.3, y0 + (Math.random() - 0.5) * 10, s * 0.7, y0 + (Math.random() - 0.5) * 10, s, y0);
    x.stroke();
  }
  // 边框 + 交叉加固条
  x.fillStyle = '#8a5f2e';
  x.fillRect(0, 0, s, 26); x.fillRect(0, s - 26, s, 26);
  x.fillRect(0, 0, 26, s); x.fillRect(s - 26, 0, 26, s);
  x.strokeStyle = '#8a5f2e';
  x.lineWidth = 24;
  x.beginPath(); x.moveTo(14, 14); x.lineTo(s - 14, s - 14); x.stroke();
  x.beginPath(); x.moveTo(s - 14, 14); x.lineTo(14, s - 14); x.stroke();
  // 板缝阴影
  x.strokeStyle = 'rgba(40,24,8,0.5)';
  x.lineWidth = 3;
  x.strokeRect(13, 13, s - 26, s - 26);
  // 铆钉
  x.fillStyle = '#4c3312';
  [[16, 16], [s - 16, 16], [16, s - 16], [s - 16, s - 16]].forEach(([px, py]) => {
    x.beginPath(); x.arc(px, py, 5, 0, Math.PI * 2); x.fill();
  });
}, 1);

// —— 发光绿色终点台 ——
const goalTex = () => canvasTex(256, (x, s) => {
  const m = 14, r = 26;
  // 外发光晕
  const glow = x.createRadialGradient(s / 2, s / 2, s * 0.2, s / 2, s / 2, s / 2);
  glow.addColorStop(0, 'rgba(80,255,150,0.55)');
  glow.addColorStop(1, 'rgba(80,255,150,0)');
  x.fillStyle = glow; x.fillRect(0, 0, s, s);
  // 圆角底板
  x.beginPath();
  x.roundRect(m, m, s - m * 2, s - m * 2, r);
  const grad = x.createLinearGradient(0, m, 0, s - m);
  grad.addColorStop(0, '#1c7a3d');
  grad.addColorStop(1, '#0e4a24');
  x.fillStyle = grad; x.fill();
  x.lineWidth = 8; x.strokeStyle = '#8dffb4';
  x.stroke();
  // 内部箭头纹
  x.strokeStyle = 'rgba(160,255,190,0.85)';
  x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round';
  const cx = s / 2;
  x.beginPath();
  x.moveTo(cx - 26, s / 2 + 22); x.lineTo(cx, s / 2 - 22); x.lineTo(cx + 26, s / 2 + 22);
  x.stroke();
  x.beginPath();
  x.moveTo(cx - 26, s / 2 + 50); x.lineTo(cx, s / 2 + 6); x.lineTo(cx + 26, s / 2 + 50);
  x.stroke();
}, 1);

export function cellToWorld(level, cell, cs) {
  const W = level.grid.w, H = level.grid.h;
  return {
    x: (cell.x - (W - 1) / 2) * cs,
    z: (cell.y - (H - 1) / 2) * cs,
  };
}

export function buildLevel(level, cs, theme) {
  const group = new THREE.Group();
  const W = level.grid.w, H = level.grid.h;

  // 沥青地面（带真实网格贴图）
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(W * cs, H * cs),
    new THREE.MeshStandardMaterial({ map: makeFloorTexture(level), roughness: 0.9, metalness: 0.05 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // 天台底座（下层建筑体量，营造"楼顶竞技场"）
  const baseTex = concreteTex();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(W * cs + 7, 2.6, H * cs + 7),
    new THREE.MeshStandardMaterial({ color: 0x8a8f98, map: baseTex, roughness: 0.92 })
  );
  base.position.y = -1.34;
  group.add(base);
  const base2 = new THREE.Mesh(
    new THREE.BoxGeometry(W * cs + 2.4, 1.1, H * cs + 2.4),
    new THREE.MeshStandardMaterial({ color: 0x6b7078, roughness: 0.92 })
  );
  base2.position.y = -0.57;
  group.add(base2);

  // 混凝土围墙（三套贴图色差随机分配，块与块有真实感）
  // 高度受控：斜俯视下墙太高会把后面的车挡住，玩家就找不到自己的车了。
  // 42° 俯角 + 1.5 高墙 ≈ 遮挡 1.66 格，配合车辆光环与自动淡出，玩家仍能定位。
  // 注意：每面墙使用**独立材质实例**——运行时需要单独把"挡住车的墙"淡出，
  // 若共享材质会牵连所有墙一起变透明。
  const wallTextures = [concreteTex(), concreteTex(), concreteTex()];
  const wallBaseMats = wallTextures.map((t) => new THREE.MeshStandardMaterial({
    map: t, color: 0xffffff, roughness: 0.88, envMapIntensity: 1.1,
    transparent: true, opacity: 1,
  }));
  const wallH = GAME_CONFIG.physics.wallHeight;
  const wallGeo = new THREE.BoxGeometry(cs * 0.98, wallH, cs * 0.98);
  const wallMeshes = [];
  let wi = 0;
  (level.walls || []).forEach((w) => {
    const m = new THREE.Mesh(wallGeo, wallBaseMats[wi++ % wallBaseMats.length].clone());
    const p = cellToWorld(level, w, cs);
    m.position.set(p.x, wallH / 2, p.z);
    m.rotation.y = (Math.random() - 0.5) * 0.03;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m); wallMeshes.push(m);
  });

  // 围墙顶面亮边：让"这里有墙"在俯视下一眼可辨（同时是很好的美术细节）
  // 颜色压到接近混凝土本身，不要抢主角车的视觉焦点。
  // 顶盖与墙身共用同一材质实例，墙淡出时顶盖一起淡出，不会割裂。
  const wallCapGeo = new THREE.BoxGeometry(cs * 0.99, 0.09, cs * 0.99);
  const wallCapMat = new THREE.MeshStandardMaterial({
    color: 0x9aa0aa, roughness: 0.7, metalness: 0.08,
    emissive: 0x1a2236, emissiveIntensity: 0.35, envMapIntensity: 1.0,
    transparent: true, opacity: 1,
  });
  (level.walls || []).forEach((w, i) => {
    const cap = new THREE.Mesh(wallCapGeo, wallCapMat.clone());
    const p = cellToWorld(level, w, cs);
    cap.position.set(p.x, wallH + 0.045, p.z);
    cap.castShadow = true;
    // 顶盖与对应墙身共享材质，保证一起淡出
    cap.material = wallMeshes[i].material;
    group.add(cap);
  });

  // 陷阱坑（深色凹槽）
  const gapMeshes = [];
  (level.gaps || []).forEach((gp) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(cs * 0.98, 0.5, cs * 0.98),
      new THREE.MeshBasicMaterial({ color: 0x04060a })
    );
    const p = cellToWorld(level, gp, cs);
    m.position.set(p.x, -0.26, p.z);
    group.add(m); gapMeshes.push(m);
  });

  // 木箱障碍
  const crateMat = new THREE.MeshStandardMaterial({ map: crateTex(), roughness: 0.78 });
  const boxGeo = new THREE.BoxGeometry(cs * 0.7, cs * 0.7, cs * 0.7);
  const boxMeshes = (level.boxes || []).map((b) => {
    const m = new THREE.Mesh(boxGeo, crateMat);
    const p = cellToWorld(level, b, cs);
    m.position.set(p.x, cs * 0.35, p.z);
    m.rotation.y = (Math.random() - 0.5) * 0.1;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return { cell: { x: b.x, y: b.y }, mesh: m };
  });

  // 终点：发光绿色停机坪 + 绿色点光
  let goalMesh = null;
  if (!level.boss && level.goal) {
    const gt = goalTex();
    goalMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(cs * 0.92, cs * 0.92),
      new THREE.MeshStandardMaterial({
        map: gt, emissive: 0xffffff, emissiveMap: gt,
        emissiveIntensity: 0.75, transparent: true, roughness: 0.6,
      })
    );
    const p = cellToWorld(level, level.goal, cs);
    goalMesh.rotation.x = -Math.PI / 2;
    goalMesh.position.set(p.x, 0.06, p.z);
    group.add(goalMesh);
    const glow = new THREE.PointLight(0x3bff8a, 1.4, cs * 4);
    glow.position.set(p.x, 1.2, p.z);
    group.add(glow);
  }

  // 金币：金色圆饼（陀螺仪式自转 + 上下浮动），落在非最优路径的格子上
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffc93c, emissive: 0xffa000, emissiveIntensity: 0.55,
    metalness: 0.85, roughness: 0.28,
  });
  const coinGeo = new THREE.CylinderGeometry(cs * 0.2, cs * 0.2, cs * 0.06, 20);
  const coinMeshes = (level.coins || []).map((c) => {
    const m = new THREE.Mesh(coinGeo, coinMat);
    const p = cellToWorld(level, c, cs);
    m.position.set(p.x, cs * 0.62, p.z);
    m.rotation.x = Math.PI / 2;
    m.castShadow = true;
    group.add(m);
    return { cell: { x: c.x, y: c.y }, mesh: m, baseY: cs * 0.62, phase: Math.random() * Math.PI * 2 };
  });

  return { group, wallMeshes, gapMeshes, boxMeshes, goalMesh, coinMeshes, W, H };
}
