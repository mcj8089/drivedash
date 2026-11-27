// src/art/effects.js — 粒子特效（碰撞尘屑 / 胜利烟花）
import * as THREE from 'three';

export function spawnBurst(scene, pos, color = 0xffffff, count = 18, speed = 4) {
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(count * 3);
  const vel = [];
  for (let i = 0; i < count; i++) {
    arr[i * 3] = pos.x; arr[i * 3 + 1] = pos.y; arr[i * 3 + 2] = pos.z;
    vel.push(new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed, (Math.random() - 0.5) * speed));
  }
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.PointsMaterial({ color, size: 0.25, transparent: true, opacity: 1 });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  let life = 0;
  return (dt) => {
    life += dt;
    for (let i = 0; i < count; i++) {
      geo.attributes.position.array[i * 3] += vel[i].x * dt;
      geo.attributes.position.array[i * 3 + 1] += vel[i].y * dt;
      geo.attributes.position.array[i * 3 + 2] += vel[i].z * dt;
      vel[i].y -= 6 * dt;
    }
    geo.attributes.position.needsUpdate = true;
    mat.opacity = 1 - life * 1.2;
    if (life > 0.85) { scene.remove(pts); geo.dispose(); mat.dispose(); return false; }
    return true;
  };
}
