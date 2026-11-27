// src/game/game.js — 游戏编排：关卡运行时 / 滑行动画 / 撤销 / 提示 / BOSS / 相机 / 胜负
import * as THREE from 'three';
import { GAME_CONFIG } from '../../config/game.config.js';
import { LEVELS } from '../../config/levels.js';
import { makeGrid, applyMove, hintDirection } from './slide.js';
import { buildLevel, cellToWorld } from './level.js';
import { buildVehicle, buildVehicleHalo } from '../art/vehicle.js';
import { buildBoss } from '../art/enemy.js';
import { spawnBurst } from '../art/effects.js';
import { createSwarm } from './swarm.js';
import { createWorld } from '../art/scene.js';
import { playSfx, playBgm } from '../core/audio.js';
import { recordResult, totalStars, loadSave } from '../core/save.js';
import { t } from '../core/i18n.js';
import SDK from '../sdk/gamesdk.js';

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const easeOutCubic = (k) => 1 - Math.pow(1 - k, 3);

// 陷阱台贴图：红色发光同心环（对应 BOSS 关主视觉图）
function makeTrapTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#3a0806';
  x.fillRect(0, 0, 128, 128);
  for (let r = 52; r >= 8; r -= 11) {
    x.beginPath();
    x.arc(64, 64, r, 0, Math.PI * 2);
    x.strokeStyle = 'rgba(255,64,48,0.9)';
    x.lineWidth = 5;
    x.stroke();
  }
  x.beginPath();
  x.arc(64, 64, 6, 0, Math.PI * 2);
  x.fillStyle = '#ff4030';
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;
    this.theme = GAME_CONFIG.world;
    this.cs = GAME_CONFIG.physics.cellSize;
    const w = createWorld(canvas);
    this.renderer = w.renderer; this.scene = w.scene; this.camera = w.camera;
    this.clock = new THREE.Clock();
    this.effects = [];
    this.swarm = createSwarm(this.scene, 30, 8);
    this.locked = false; this.anim = null; this.paused = false;
    this.levelIndex = 0;
    this._resize();
    window.addEventListener('resize', () => this._resize());
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // 画幅变了要重新拟合取景（竖屏/横屏切换时棋盘不能出画）
    if (this.level) { this._camScale = this._fitScale(); this._placeCamera(true); }
  }

  loadLevel(index) {
    this.levelIndex = index;
    if (this.levelGroup) this.scene.remove(this.levelGroup);
    if (this.vehicle) this.scene.remove(this.vehicle);
    if (this.halo) { this.scene.remove(this.halo); this.halo = null; }
    if (this.bossMesh) { this.scene.remove(this.bossMesh); this.bossMesh = null; }
    if (this.trapMeshes) this.trapMeshes.forEach(m => this.scene.remove(m));

    const level = LEVELS[index];
    this.level = level;
    this.grid = makeGrid(level);
    const built = buildLevel(level, this.cs, this.theme);
    this.levelGroup = built.group; this.boxMeshes = built.boxMeshes; this.goalMesh = built.goalMesh;
    this.coinMeshes = built.coinMeshes || [];
    this.wallMeshes = built.wallMeshes || [];
    this.scene.add(this.levelGroup);

    this.carCell = { ...level.start };
    this.boxes = (level.boxes || []).map(b => ({ x: b.x, y: b.y }));
    this.movesLeft = level.steps;
    this.history = [];
    this.isBoss = !!level.boss;
    this.coinsGot = 0;
    this.coinsTotal = this.coinMeshes.length;

    this.vehicle = buildVehicle(this.theme.vehicle, 0x2f7bff);
    // 缩放上限推导：车模全长 2.73（含尾翼/分流器），半长 1.37；格边 cs=2.2，
    // 贴墙停靠时墙面距车格中心 2.2-1.078(墙半厚)=1.122，故 scale ≤ 0.82 才不插入墙/木箱。
    // 取 0.8 → 车长 2.18（0.99 格）完全落在逻辑格内，杜绝穿模；可辨性由地面光环补足。
    this.vehicle.scale.setScalar(0.8);
    const sp = cellToWorld(level, this.carCell, this.cs);
    this.vehicle.position.set(sp.x, 0, sp.z);
    this.scene.add(this.vehicle);

    // 地面高亮环（跟着车走）
    this.halo = buildVehicleHalo(0x35c8ff);
    this.halo.position.set(sp.x, 0, sp.z);
    this.halo.scale.setScalar(this.cs * 0.55);   // 光环略大于整车，锁定车辆位置
    this.scene.add(this.halo);

    if (this.isBoss) {
      this.bossCell = { ...level.boss };
      this.bossHome = { ...level.bossHome };
      this.bossHp = level.hp;
      this.usedTraps = new Set();
      this.traps = (level.traps || []).map(tr => ({ ...tr }));
      this.bossMesh = buildBoss(this.cs);
      // BOSS 模型全长 2.51S（含前防撞梁/尾门），半长 2.76S；同上推导 scale ≤ 0.406 才不插入围墙。
      // 取 0.4 → 占格 1.0；缩后车顶高 1.76 仍高于围墙(1.5)，"巨型卡车"压迫感保留。
      this.bossMesh.scale.setScalar(0.4);
      const bp = cellToWorld(level, this.bossCell, this.cs);
      this.bossMesh.position.set(bp.x, 0, bp.z);
      this.scene.add(this.bossMesh);
      this.trapMeshes = this.traps.map(tr => {
        const tt = makeTrapTexture();
        const m = new THREE.Mesh(
          new THREE.CylinderGeometry(this.cs * 0.42, this.cs * 0.42, 0.06, 24),
          new THREE.MeshStandardMaterial({
            map: tt, color: 0xff3b30,
            emissive: 0xff2418, emissiveMap: tt, emissiveIntensity: 0.9,
          })
        );
        const p = cellToWorld(level, tr, this.cs); m.position.set(p.x, 0.04, p.z);
        this.scene.add(m); return m;
      });
    } else {
      this.bossMesh = null; this.trapMeshes = null;
    }

    this.locked = false; this.anim = null; this.paused = false;
    this._camScale = this._fitScale();
    this._placeCamera(true);
    playBgm(this.isBoss ? 'bgm_boss' : 'bgm_play');
    SDK.track('level_start', { level: level.id, boss: this.isBoss });
    this.ui.onLevelLoaded(this.getState());
    this._refreshDirs();
  }

  getState() {
    const s = loadSave();
    return {
      levelId: this.level.id,
      name: this.level.name,
      movesLeft: this.movesLeft,
      maxMoves: this.level.steps,
      isBoss: this.isBoss,
      bossHp: this.bossHp,
      bossMax: this.level.hp,
      totalStars: totalStars(),
      coinsGot: this.coinsGot,
      coinsTotal: this.coinsTotal,
      soundOn: s.settings && s.settings.sound !== false,
    };
  }

  // —— 输入 ——
  move(dirName) {
    if (this.locked || this.anim || this.paused) return;
    if (this.isBoss) return this._moveBoss(dirName);
    const [dx, dy] = DIRS[dirName];
    const res = applyMove(this.grid, this.carCell, this.boxes, dx, dy, this.level.goal);
    if (!res) { playSfx('click'); this._refreshDirs(); return; }
    this._pushHistory();
    const extras = [];
    for (let i = 0; i < this.boxMeshes.length; i++) {
      const o = this.boxes[i], n = res.boxes[i];
      if (o.x !== n.x || o.y !== n.y) {
        extras.push({ mesh: this.boxMeshes[i].mesh, from: o, to: n, y: this.cs * 0.35 });
      }
    }
    this._startMove(this.carCell, res.car, [dx, dy], extras, extras.length ? 'push' : 'slide', () => {
      this.carCell = res.car; this.boxes = res.boxes; this.movesLeft--;
      this._collectCoins(res.path);
      if (res.hitGoal) { this._win(); return; }
      this.ui.onState(this.getState());
      this._refreshDirs();
      if (this.movesLeft <= 0) this._lose();
    });
  }

  // 沿途拾取金币（滑行经过即吃到，鼓励绕远探索）
  _collectCoins(path) {
    if (!path || !this.coinMeshes.length) return;
    for (const cm of this.coinMeshes) {
      if (cm.taken) continue;
      for (const p of path) {
        if (p.x === cm.cell.x && p.y === cm.cell.y) {
          cm.taken = true;
          cm.mesh.visible = false;
          this.coinsGot++;
          const wp = cellToWorld(this.level, cm.cell, this.cs);
          this.effects.push(spawnBurst(this.scene, new THREE.Vector3(wp.x, this.cs * 0.62, wp.z), 0xffc93c, 16, 4));
          playSfx('star');
          break;
        }
      }
    }
  }

  // 计算当前 4 个方向的可用性：用于 D-pad 提示"哪边能走"
  _refreshDirs() {
    if (!this.grid) return;
    const avail = {};
    for (const name of Object.keys(DIRS)) {
      const [dx, dy] = DIRS[name];
      const r = applyMove(this.grid, this.carCell, this.boxes, dx, dy, this.isBoss ? null : this.level.goal);
      avail[name] = !!r;
    }
    this.ui.setDirAvail(avail);
  }

  _moveBoss(dirName) {
    const [dx, dy] = DIRS[dirName];
    const res = applyMove(this.grid, this.carCell, [this.bossCell], dx, dy, null);
    if (!res) { playSfx('click'); return; }
    this._pushHistory();
    const newBoss = res.boxes[0];
    const trap = this.traps.find(tr => tr.x === newBoss.x && tr.y === newBoss.y && !this.usedTraps.has(tr.x + ',' + tr.y));
    const extras = [{ mesh: this.bossMesh, from: this.bossCell, to: newBoss, y: 0 }];
    this._startMove(this.carCell, res.car, [dx, dy], extras, 'push', () => {
      this.carCell = res.car; this.bossCell = newBoss; this.movesLeft--;
      if (trap) {
        this.usedTraps.add(trap.x + ',' + trap.y);
        this.bossHp--;
        const p = cellToWorld(this.level, trap, this.cs);
        this.effects.push(spawnBurst(this.scene, new THREE.Vector3(p.x, this.cs * 0.5, p.z), 0xff3b30, 26, 6));
        playSfx('boss');
        const idx = this.traps.indexOf(trap);
        if (this.trapMeshes[idx]) this.trapMeshes[idx].material.color.set(0x333333), this.trapMeshes[idx].material.emissiveIntensity = 0;
        this.bossCell = { ...this.bossHome };
        const hp = cellToWorld(this.level, this.bossHome, this.cs);
        this.bossMesh.position.set(hp.x, 0, hp.z);
        this.ui.onState(this.getState());
        if (this.bossHp <= 0) { this._win(); return; }
      } else {
        // 推到已用陷阱格则首领回中，否则停在原地
        const used = this.traps.find(tr => tr.x === newBoss.x && tr.y === newBoss.y && this.usedTraps.has(tr.x + ',' + tr.y));
        if (used) {
          this.bossCell = { ...this.bossHome };
          const hp = cellToWorld(this.level, this.bossHome, this.cs);
          this.bossMesh.position.set(hp.x, 0, hp.z);
        }
        this.ui.onState(this.getState());
      }
      if (this.movesLeft <= 0) this._lose();
    });
  }

  _startMove(fromCell, toCell, dir, extras, sfx, onDone) {
    const fromW = cellToWorld(this.level, fromCell, this.cs);
    const toW = cellToWorld(this.level, toCell, this.cs);
    const dist = Math.hypot(toW.x - fromW.x, toW.z - fromW.z);
    this.vehicle.rotation.y = Math.atan2(dir[0], dir[1]);
    this.anim = {
      t: 0, dur: Math.max(0.12, dist / GAME_CONFIG.physics.slideSpeed),
      vehicle: this.vehicle,
      fromW: new THREE.Vector3(fromW.x, 0, fromW.z),
      toW: new THREE.Vector3(toW.x, 0, toW.z),
      extras: extras.map(e => ({
        mesh: e.mesh,
        from: new THREE.Vector3(cellToWorld(this.level, e.from, this.cs).x, e.y, cellToWorld(this.level, e.from, this.cs).z),
        to: new THREE.Vector3(cellToWorld(this.level, e.to, this.cs).x, e.y, cellToWorld(this.level, e.to, this.cs).z),
      })),
      onDone, sfx,
    };
    playSfx(sfx);
  }

  undo() {
    if (this.locked || this.anim || this.paused || !this.history.length) return;
    const h = this.history.pop();
    this.carCell = h.carCell; this.boxes = h.boxes; this.movesLeft = h.movesLeft;
    this.coinsGot = h.coinsGot;
    if (this.coinMeshes) {
      this.coinMeshes.forEach((cm, i) => {
        cm.taken = !!h.coinsTaken[i];
        cm.mesh.visible = !cm.taken;
      });
    }
    if (this.isBoss) {
      this.bossCell = h.bossCell; this.bossHp = h.bossHp; this.usedTraps = new Set(h.usedTraps);
      this._refreshBoss();
    }
    const sp = cellToWorld(this.level, this.carCell, this.cs);
    this.vehicle.position.set(sp.x, 0, sp.z);
    this.boxMeshes.forEach((bm, i) => {
      const p = cellToWorld(this.level, this.boxes[i], this.cs);
      bm.mesh.position.set(p.x, this.cs * 0.35, p.z);
    });
    if (this.bossMesh) { const bp = cellToWorld(this.level, this.bossCell, this.cs); this.bossMesh.position.set(bp.x, 0, bp.z); }
    playSfx('undo');
    this.ui.onState(this.getState());
    this._refreshDirs();
  }

  _refreshBoss() {
    this.traps.forEach((tr, i) => {
      const used = this.usedTraps.has(tr.x + ',' + tr.y);
      if (this.trapMeshes[i]) {
        this.trapMeshes[i].material.color.set(used ? 0x333333 : 0xff3b30);
        this.trapMeshes[i].material.emissiveIntensity = used ? 0 : 0.9;
      }
    });
  }

  hint() {
    if (this.locked || this.anim || this.paused) return;
    if (this.isBoss) { this.ui.toast(t('ui.hintUnavailable')); return; }
    const d = hintDirection(this.grid, this.carCell, this.boxes, this.level.goal);
    if (!d) { this.ui.toast(t('ui.hintUnavailable')); return; }
    const name = d[0] === 1 ? 'right' : d[0] === -1 ? 'left' : d[1] === 1 ? 'down' : 'up';
    this.ui.flashHint(name);
  }

  restart() { this.loadLevel(this.levelIndex); }
  gotoLevel(i) { this.loadLevel(i); }
  pause() { if (!this.isBoss || true) { this.paused = true; this.locked = true; this.ui.showPause(); } }
  resume() { this.paused = false; this.locked = false; this.ui.hidePause(); }

  _pushHistory() {
    this.history.push({
      carCell: { ...this.carCell },
      boxes: this.boxes.map(b => ({ ...b })),
      movesLeft: this.movesLeft,
      bossCell: { ...this.bossCell },
      bossHp: this.bossHp,
      usedTraps: new Set(this.usedTraps),
      coinsGot: this.coinsGot,
      coinsTaken: (this.coinMeshes || []).map(cm => !!cm.taken),
    });
    if (this.history.length > GAME_CONFIG.economy.maxUndo) this.history.shift();
  }

  _win() {
    this.locked = true;
    const stars = this.isBoss ? 3 : this._stars();
    if (!this.isBoss) recordResult(this.level.id, stars);
    else recordResult(this.level.id, 3);
    playBgm('bgm_win'); playSfx('win');
    const p = cellToWorld(this.level, this.carCell, this.cs);
    this.effects.push(spawnBurst(this.scene, new THREE.Vector3(p.x, this.cs * 0.6, p.z), 0x2ecc71, 30, 6));
    SDK.track('level_clear', { level: this.level.id, stars, boss: this.isBoss });
    this.ui.showWin({
      levelId: this.level.id, stars, isBoss: this.isBoss,
      hasNext: this.levelIndex < LEVELS.length - 1,
      coinsGot: this.coinsGot, coinsTotal: this.coinsTotal,
    });
  }

  _lose() {
    this.locked = true; playSfx('lose');
    SDK.track('level_fail', { level: this.level.id });
    this.ui.showLose({ levelId: this.level.id });
  }

  _stars() {
    const thr = GAME_CONFIG.economy.starThresholds;
    if (this.movesLeft >= thr.three) return 3;
    if (this.movesLeft >= thr.two) return 2;
    return 1;
  }

  // —— 相机取景 ——
  // 解谜游戏必须"全局可见"：玩家要同时看到车、障碍和终点才能规划路线。
  // 因此相机不是简单跟随车辆，而是：
  //   1) 按棋盘实际尺寸 + 当前画幅宽高比，二分求出能把整个棋盘装进画面的距离；
  //   2) 视线目标 = 棋盘中心 + 少量跟随车辆的视差（parallax），画面"活"但不丢全局。
  // 距离按"车在棋盘四角"的最坏情况取最大值，保证任何时刻整盘都在画面内。
  _fitScaleFor(lookAt) {
    const cs = this.cs;
    const W = this.level.grid.w, H = this.level.grid.h;
    const cam = GAME_CONFIG.camera;
    // 视差平移量：车在最远角时，相机与棋盘一起平移这段距离。
    // 棋盘因此可能整体偏向画面一侧，取景时要把这段位移算进外扩半径。
    const par = cam.parallax ?? 0.18;
    const hx = ((W - 1) / 2) * cs, hz = ((H - 1) / 2) * cs;
    const pad = 1.0 + par * Math.max(hx, hz);   // 墙体厚度 + 视差外扩
    const rx = (W * cs) / 2 + pad;
    const rz = (H * cs) / 2 + pad;
    const probe = new THREE.PerspectiveCamera(cam.fov, this.camera.aspect || 1, cam.near, cam.far);
    const dir = new THREE.Vector3(cam.offset.x, cam.offset.y, cam.offset.z);
    const base = dir.length();
    dir.normalize();

    // 棋盘四角（含墙高），投影到 NDC 找最大外接范围
    const corners = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        corners.push(new THREE.Vector3(sx * rx, 0, sz * rz));
        corners.push(new THREE.Vector3(sx * rx, GAME_CONFIG.physics.wallHeight, sz * rz));
      }
    }
    const fits = (s) => {
      probe.position.copy(dir).multiplyScalar(s * base);
      probe.lookAt(lookAt);
      probe.updateMatrixWorld(true);
      probe.updateProjectionMatrix();
      let mx = 0, my = 0;
      for (const c of corners) {
        const p = c.clone().project(probe);
        mx = Math.max(mx, Math.abs(p.x));
        my = Math.max(my, Math.abs(p.y));
      }
      return mx <= 0.94 && my <= 0.86;   // 留边距，避免 HUD 压住棋盘
    };

    if (fits(0.3)) return 0.3;
    let lo = 0.3, hi = 8.0;
    for (let i = 0; i < 22; i++) {
      const s = (lo + hi) / 2;
      if (fits(s)) hi = s; else lo = s;
    }
    return hi;
  }

  // 取景距离：只按"棋盘居中"这一种姿态拟合。
  // 视差用**平移**实现（相机与视线目标同步平移），而不是旋转——
  // 旋转会把棋盘推出画面，必须大幅拉远相机，棋盘就变得很小；
  // 平移则保持投影关系不变，只让画面轻微"呼吸"，棋盘可以占满画面。
  _fitScale() {
    return this._fitScaleFor(new THREE.Vector3(0, 0, 0));
  }

  _placeCamera(snap) {
    if (!this.vehicle) return;
    const cam = GAME_CONFIG.camera;
    const off = new THREE.Vector3(cam.offset.x, cam.offset.y, cam.offset.z);
    const base = off.length();
    off.normalize();

    // 视差：相机与视线目标**同步平移**一小段（跟随车辆方向）。
    // 只平移不旋转 —— 旋转会把棋盘推出画面，必须大幅拉远相机，棋盘就变得很小；
    // 平移保持投影关系不变，棋盘可以占满画面，同时画面仍有轻微"呼吸"感。
    const parallax = cam.parallax ?? 0.18;
    const shift = new THREE.Vector3(
      this.vehicle.position.x * parallax,
      0,
      this.vehicle.position.z * parallax
    );

    const scale = this._camScale || 1;
    const pos = new THREE.Vector3(0, 0, 0).addScaledVector(off, base * scale).add(shift);
    if (snap) this.camera.position.copy(pos);
    else this.camera.position.lerp(pos, cam.lerp);
    this.camera.lookAt(shift.x, 0, shift.z);
  }

  // 让"挡住玩家车的墙"自动半透明：相机→车 的连线与墙相交时，该墙淡出到 35%。
  // 这是俯视解谜游戏的关键可读性处理——玩家永远能看清自己的车。
  _updateWallFade() {
    if (!this.wallMeshes || !this.wallMeshes.length || !this.vehicle) return;
    const from = this.camera.position;
    const to = this.vehicle.position.clone().setY(0.75);
    const dir = to.clone().sub(from);
    const len = dir.length();
    if (len < 0.001) return;
    dir.normalize();
    if (!this._ray) this._ray = new THREE.Raycaster();
    this._ray.set(from, dir);
    this._ray.far = len;
    const hits = this._ray.intersectObjects(this.wallMeshes, false);
    const fadeSet = new Set(hits.map(h => h.object));
    for (const m of this.wallMeshes) {
      const want = fadeSet.has(m) ? 0.35 : 1.0;
      const mat = m.material;
      if (!mat.transparent) mat.transparent = true;
      const cur = mat.opacity;
      const next = cur + (want - cur) * 0.25;   // 平滑过渡，避免闪烁
      mat.opacity = next;
      mat.depthWrite = next > 0.9;
    }
  }

  _loop() {
    requestAnimationFrame(this._loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (!this.paused) {
      this.effects = this.effects.filter(fn => fn(dt));
      this.swarm.update(dt);
      if (this.goalMesh) {
        this.goalMesh.material.emissiveIntensity = 0.6 + Math.sin(this.clock.elapsedTime * 3) * 0.25;
      }
      // 金币自转 + 浮动
      if (this.coinMeshes) {
        for (const cm of this.coinMeshes) {
          if (cm.taken) continue;
          cm.mesh.rotation.y += dt * 2.2;
          cm.mesh.position.y = cm.baseY + Math.sin(this.clock.elapsedTime * 2.4 + cm.phase) * 0.12;
        }
      }
      // 车辆光环：跟随 + 呼吸脉冲
      if (this.halo) {
        this.halo.position.set(this.vehicle.position.x, 0, this.vehicle.position.z);
        const t = this.clock.elapsedTime;
        const pulse = this.halo.userData.pulse;
        if (pulse) {
          const k = (t * 0.85) % 1;
          pulse.scale.setScalar(1 + k * 0.85);
          pulse.material.opacity = 0.55 * (1 - k);
        }
        const ring = this.halo.userData.ring;
        if (ring) ring.material.opacity = 0.62 + Math.sin(t * 3.2) * 0.28;
      }
      if (this.anim) {
        this.anim.t += dt;
        const k = Math.min(1, this.anim.t / this.anim.dur);
        const e = easeOutCubic(k);
        this.anim.vehicle.position.lerpVectors(this.anim.fromW, this.anim.toW, e);
        this.anim.extras.forEach(b => b.mesh.position.lerpVectors(b.from, b.to, e));
        if (k >= 1) { const cb = this.anim.onDone; this.anim = null; this.locked = false; if (cb) cb(); }
      }
      this._placeCamera(false);
      this._updateWallFade();
    }
    this.renderer.render(this.scene, this.camera);
  }
}
