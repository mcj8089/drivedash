// src/art/vehicle.js — 写实风载具：金属漆跑车（主视觉图风格）/ 摩托
// 全部程序化几何，不抓取原版资源。车头朝向 +Z。
import * as THREE from 'three';

const M = (o) => new THREE.MeshStandardMaterial(o);

// —— 轮毂：胎体 + 金属轮毂盘 + 辐条 ——
function makeWheel(radius, width) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 24),
    M({ color: 0x101013, roughness: 0.94 })
  );
  tire.rotation.z = Math.PI / 2;
  g.add(tire);
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, width + 0.03, 20),
    M({ color: 0xc3c8d2, metalness: 0.9, roughness: 0.26, envMapIntensity: 1.5 })
  );
  rim.rotation.z = Math.PI / 2;
  g.add(rim);
  const dark = M({ color: 0x585e69, metalness: 0.82, roughness: 0.38, envMapIntensity: 1.3 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.15, radius * 0.15, width + 0.08, 12), dark);
  hub.rotation.z = Math.PI / 2;
  g.add(hub);
  const spokeGeo = new THREE.BoxGeometry(width + 0.05, radius * 0.55, radius * 0.1);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const s = new THREE.Mesh(spokeGeo, dark);
    s.rotation.x = a;
    s.position.set(0, Math.cos(a) * radius * 0.32, Math.sin(a) * radius * 0.32);
    g.add(s);
  }
  return g;
}

// —— 跑车（保时捷 911 GT3 剪影）——
function buildCar(color) {
  const g = new THREE.Group();

  // 金属漆（清罩层）
  // metalness 太高 + 缺环境反射时会渲染成死黑，这里压到 0.5 并提高 envMapIntensity，
  // 让 IBL 的黄昏天光在车身上形成明确的高光带与暗部过渡。
  const paint = new THREE.MeshPhysicalMaterial({
    color, metalness: 0.5, roughness: 0.28,
    clearcoat: 1.0, clearcoatRoughness: 0.12,
    envMapIntensity: 1.6,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x0a0d15, metalness: 0.1, roughness: 0.06,
    clearcoat: 1.0, transparent: true, opacity: 0.94,
    envMapIntensity: 1.8,
  });
  const carbon = M({ color: 0x14161b, metalness: 0.4, roughness: 0.5, envMapIntensity: 1.2 });

  // 车身：侧轮廓拉伸（x=车长方向，后续旋转映射到 +Z）
  const s = new THREE.Shape();
  s.moveTo(-1.18, 0.14);
  s.lineTo(1.2, 0.14);
  s.quadraticCurveTo(1.33, 0.18, 1.3, 0.34);   // 前保险杠
  s.quadraticCurveTo(1.18, 0.48, 0.8, 0.55);   // 引擎盖
  s.lineTo(-0.6, 0.58);                        // 腰线（尾部微翘）
  s.quadraticCurveTo(-1.05, 0.6, -1.2, 0.42);  // 尾部
  s.quadraticCurveTo(-1.26, 0.26, -1.18, 0.14);
  const bodyGeo = new THREE.ExtrudeGeometry(s, {
    depth: 1.4, curveSegments: 14, bevelEnabled: true,
    bevelThickness: 0.06, bevelSize: 0.07, bevelSegments: 4,
  });
  bodyGeo.translate(0, 0, -0.7);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.rotation.y = -Math.PI / 2; // shape.x → +Z（车头向前）
  body.castShadow = true;
  g.add(body);

  // 座舱玻璃（比车身窄，形成真实内凹感）
  const gs = new THREE.Shape();
  gs.moveTo(0.55, 0.5);
  gs.quadraticCurveTo(0.28, 0.8, -0.15, 0.79);
  gs.quadraticCurveTo(-0.52, 0.74, -0.82, 0.5);
  gs.lineTo(0.55, 0.5);
  const glassGeo = new THREE.ExtrudeGeometry(gs, {
    depth: 1.08, curveSegments: 12, bevelEnabled: true,
    bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3,
  });
  glassGeo.translate(0, 0, -0.54);
  const canopy = new THREE.Mesh(glassGeo, glass);
  canopy.rotation.y = -Math.PI / 2;
  canopy.position.y = 0.03;
  canopy.castShadow = true;
  g.add(canopy);

  // GT3 大尾翼
  const strutGeo = new THREE.BoxGeometry(0.07, 0.24, 0.16);
  [-0.5, 0.5].forEach((x) => {
    const st = new THREE.Mesh(strutGeo, carbon);
    st.position.set(x, 0.68, -0.98);
    g.add(st);
  });
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.05, 0.34), carbon);
  wing.position.set(0, 0.82, -1.02);
  wing.rotation.x = -0.12;
  wing.castShadow = true;
  g.add(wing);

  // 前分流器 + 进气口
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.22), carbon);
  splitter.position.set(0, 0.12, 1.24);
  g.add(splitter);
  const intake = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.15, 0.08), carbon);
  intake.position.set(0, 0.26, 1.29);
  g.add(intake);

  // 大灯（暖白发光）
  const hlMat = M({ color: 0xfff6d8, emissive: 0xffedbb, emissiveIntensity: 1.6 });
  [-0.48, 0.48].forEach((x) => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), hlMat);
    h.scale.set(1.35, 0.62, 0.72);
    h.position.set(x, 0.44, 1.2);
    g.add(h);
  });

  // 贯穿式红色尾灯条（主视觉图风格）
  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.08, 0.06),
    M({ color: 0x2a0503, emissive: 0xff2418, emissiveIntensity: 2.2 })
  );
  tail.position.set(0, 0.5, -1.25);
  g.add(tail);

  // 后扩散器 + 双出排气
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.1), carbon);
  diffuser.position.set(0, 0.16, -1.24);
  g.add(diffuser);
  const pipeGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.12, 12);
  [-0.2, 0.2].forEach((x) => {
    const p = new THREE.Mesh(pipeGeo, M({ color: 0x3a3f47, metalness: 0.95, roughness: 0.3 }));
    p.rotation.x = Math.PI / 2;
    p.position.set(x, 0.2, -1.3);
    g.add(p);
  });

  // 后视镜
  [-0.84, 0.84].forEach((x) => {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.12), paint);
    mir.position.set(x, 0.58, 0.34);
    g.add(mir);
  });

  // 车轮
  const wheelGeo = makeWheel(0.34, 0.26);
  [[-0.74, 0.8], [0.74, 0.8], [-0.74, -0.8], [0.74, -0.8]].forEach(([x, z]) => {
    const w = wheelGeo.clone();
    w.position.set(x, 0.34, z);
    w.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(w);
  });

  return g;
}

// —— 摩托（木箱迷宫关卡风格）——
function buildMoto(color) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color, metalness: 0.65, roughness: 0.25, clearcoat: 0.8,
  });
  const dark = M({ color: 0x1a1c22, metalness: 0.5, roughness: 0.55 });
  const chrome = M({ color: 0xc9ced8, metalness: 0.95, roughness: 0.2 });

  // 油箱 + 车身
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), paint);
  tank.scale.set(0.75, 0.7, 1.5);
  tank.position.set(0, 0.78, 0.1);
  tank.castShadow = true;
  g.add(tank);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.7), dark);
  seat.position.set(0, 0.82, -0.5);
  g.add(seat);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.4), paint);
  tail.position.set(0, 0.82, -0.92);
  g.add(tail);
  // 前叉 + 车把
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.7, 10), chrome);
  fork.position.set(0, 0.62, 0.72);
  fork.rotation.x = 0.42;
  g.add(fork);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8), dark);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.98, 0.62);
  g.add(bar);
  // 大灯 / 尾灯
  const hl = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 12, 10),
    M({ color: 0xfff6d8, emissive: 0xffedbb, emissiveIntensity: 1.6 })
  );
  hl.position.set(0, 0.82, 0.86);
  g.add(hl);
  const tl = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.06, 0.04),
    M({ color: 0x2a0503, emissive: 0xff2418, emissiveIntensity: 2 })
  );
  tl.position.set(0, 0.86, -1.12);
  g.add(tl);
  // 排气
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 10), chrome);
  pipe.rotation.x = Math.PI / 2 - 0.12;
  pipe.position.set(0.14, 0.4, -0.35);
  g.add(pipe);
  // 车轮
  const wheelProto = makeWheel(0.36, 0.18);
  [[0, 0.72], [0, -0.72]].forEach(([x, z]) => {
    const w = wheelProto.clone();
    w.position.set(x, 0.36, z);
    w.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(w);
  });
  return g;
}

export function buildVehicle(type, color) {
  const g = new THREE.Group();
  if (type === 'moto') g.add(buildMoto(color));
  else g.add(buildCar(color));
  return g;
}

// —— 玩家车地面高亮环 ——
// 顶视斜角下玩家车在棋盘上只占 ~25px，很容易被围墙/木箱吞掉。
// 环 + 脉冲光晕让玩家任何时候都能一眼锁定自己的车在哪。
// depthTest:false —— 即使车被墙挡住，光环依然可见（玩家永远不会"找不到车"）。
export function buildVehicleHalo(color = 0x35c8ff) {
  const g = new THREE.Group();

  // 内圈实心光盘
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.92, 36),
    new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.22,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
      fog: false, side: THREE.DoubleSide,
    })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.04;
  disc.renderOrder = 900;
  g.add(disc);

  // 外圈描边
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.86, 1.0, 48),
    new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
      fog: false, side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  ring.renderOrder = 901;
  g.add(ring);

  // 呼吸脉冲圈（向外扩散并淡出）
  const pulse = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.12, 48),
    new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
      fog: false, side: THREE.DoubleSide,
    })
  );
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.y = 0.06;
  pulse.renderOrder = 902;
  g.add(pulse);

  g.userData.pulse = pulse;
  g.userData.ring = ring;
  g.userData.disc = disc;
  return g;
}
