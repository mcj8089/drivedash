// src/art/enemy.js — BOSS：巨型怪物卡车（以 BOSS 主视觉图为基准）
// 巨型深齿越野轮 + 红色装甲车身 + 车顶射灯 + 双排气管
import * as THREE from 'three';

const M = (o) => new THREE.MeshStandardMaterial(o);

export function buildBoss(cs) {
  const g = new THREE.Group();
  const S = cs; // 单元边长

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xb32020, metalness: 0.55, roughness: 0.38, clearcoat: 0.6,
  });
  const steel = M({ color: 0x2b2e35, metalness: 0.85, roughness: 0.42 });
  const tireMat = M({ color: 0x121214, roughness: 0.96 });
  const rimMat = M({ color: 0x71767f, metalness: 0.9, roughness: 0.32 });

  // —— 底盘车架 ——
  const frame = new THREE.Mesh(new THREE.BoxGeometry(S * 1.1, S * 0.28, S * 2.1), steel);
  frame.position.y = S * 0.72;
  g.add(frame);

  // —— 车身（引擎盖前倾 + 座舱 + 货斗感）——
  const body = new THREE.Mesh(new THREE.BoxGeometry(S * 1.35, S * 0.5, S * 2.3), bodyMat);
  body.position.y = S * 1.05;
  body.castShadow = true;
  g.add(body);
  // 引擎盖隆起
  const hood = new THREE.Mesh(new THREE.BoxGeometry(S * 1.0, S * 0.22, S * 0.7), bodyMat);
  hood.position.set(0, S * 1.38, S * 0.6);
  g.add(hood);
  // 座舱
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(S * 1.15, S * 0.62, S * 0.95),
    M({ color: 0x14171d, metalness: 0.3, roughness: 0.25 })
  );
  cab.position.set(0, S * 1.6, -S * 0.15);
  cab.castShadow = true;
  g.add(cab);
  // 货斗围栏
  [-1, 1].forEach((sx) => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(S * 0.08, S * 0.34, S * 0.9), bodyMat);
    side.position.set(sx * S * 0.64, S * 1.42, -S * 0.75);
    g.add(side);
  });
  const tailgate = new THREE.Mesh(new THREE.BoxGeometry(S * 1.3, S * 0.34, S * 0.08), bodyMat);
  tailgate.position.set(0, S * 1.42, -S * 1.18);
  g.add(tailgate);

  // —— 车顶射灯排（4 灯）——
  const lampBar = new THREE.Mesh(new THREE.BoxGeometry(S * 1.0, S * 0.08, S * 0.1), steel);
  lampBar.position.set(0, S * 2.0, -S * 0.15);
  g.add(lampBar);
  const lampMat = M({ color: 0xfff2cc, emissive: 0xffe9a8, emissiveIntensity: 1.8 });
  [-0.36, -0.12, 0.12, 0.36].forEach((fx) => {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(S * 0.09, S * 0.09, S * 0.07, 12), lampMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(fx * S, S * 2.02, -S * 0.1);
    g.add(lamp);
  });

  // —— 前脸：格栅 + 4 大灯 + 前防撞梁 ——
  const grille = new THREE.Mesh(new THREE.BoxGeometry(S * 0.9, S * 0.34, S * 0.08), steel);
  grille.position.set(0, S * 1.1, S * 1.18);
  g.add(grille);
  const headMat = M({ color: 0xffffff, emissive: 0xfff6da, emissiveIntensity: 2.0 });
  [-0.52, -0.3, 0.3, 0.52].forEach((fx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(S * 0.16, S * 0.16, S * 0.06), headMat);
    hl.position.set(fx * S, S * 1.32, S * 1.16);
    g.add(hl);
  });
  const bull = new THREE.Mesh(new THREE.CylinderGeometry(S * 0.05, S * 0.05, S * 1.5, 10), steel);
  bull.rotation.z = Math.PI / 2;
  bull.position.set(0, S * 0.92, S * 1.24);
  g.add(bull);

  // —— 双排气管 ——
  [-0.55, 0.55].forEach((sx) => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(S * 0.08, S * 0.09, S * 0.9, 12), steel);
    stack.position.set(sx * S, S * 1.6, S * 0.95);
    g.add(stack);
  });

  // —— 巨型越野轮（含深齿）——
  const wheelR = S * 0.62, wheelW = S * 0.5;
  function makeBigWheel() {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 20), tireMat);
    tire.rotation.z = Math.PI / 2;
    w.add(tire);
    // 深齿：环向排布的长方体凸起
    const lugGeo = new THREE.BoxGeometry(wheelW + 0.06, wheelR * 0.26, wheelR * 0.18);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, tireMat);
      lug.rotation.x = a;
      lug.position.set(0, Math.cos(a) * wheelR * 0.96, Math.sin(a) * wheelR * 0.96);
      w.add(lug);
    }
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.55, wheelR * 0.55, wheelW + 0.04, 16), rimMat);
    rim.rotation.z = Math.PI / 2;
    w.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.18, wheelR * 0.18, wheelW + 0.1, 12), steel);
    hub.rotation.z = Math.PI / 2;
    w.add(hub);
    return w;
  }
  const wheelProto = makeBigWheel();
  [[-S * 0.95, S * 0.85], [S * 0.95, S * 0.85], [-S * 0.95, -S * 0.85], [S * 0.95, -S * 0.85]].forEach(([x, z]) => {
    const w = wheelProto.clone();
    w.position.set(x, wheelR, z);
    w.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(w);
  });

  return g;
}
