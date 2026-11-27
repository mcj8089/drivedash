// src/game/swarm.js — 环境车流（真实世界氛围，环绕场地行驶）
import * as THREE from 'three';
import { buildVehicle } from '../art/vehicle.js';

export function createSwarm(scene, radius, count = 6) {
  const cars = [];
  for (let i = 0; i < count; i++) {
    const v = buildVehicle('car', new THREE.Color().setHSL(i / count, 0.6, 0.5).getHex());
    const a = (i / count) * Math.PI * 2;
    const r = radius * (0.85 + Math.random() * 0.4);
    v.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    v.scale.setScalar(0.7);
    v.rotation.y = -a + Math.PI / 2;
    scene.add(v);
    cars.push({ mesh: v, a, r, speed: 0.1 + Math.random() * 0.12 });
  }
  return {
    update(dt) {
      cars.forEach((c) => {
        c.a += c.speed * dt;
        c.mesh.position.set(Math.cos(c.a) * c.r, 0, Math.sin(c.a) * c.r);
        c.mesh.rotation.y = -c.a + Math.PI / 2;
      });
    },
  };
}
