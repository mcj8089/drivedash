// config/game.config.js — 物理 / 相机 / 经济 / 世界主题 / 载具
// 单一事实来源：主循环、关卡运行时、UI 都从这里读取参数。
export const GAME_CONFIG = {
  title: 'Drive Dash',
  version: '1.0.0',

  // —— 物理 ——（顶视滑行解谜，无重力）
  physics: {
    cellSize: 2.2,        // 每格世界单位（边长）
    slideSpeed: 16,       // 滑行速度（单位/秒）
    wallHeight: 1.5,      // 围墙可视高度（越高越遮挡后面的车，太高会看不清）
    boxSize: 1.6,         // 可推障碍箱边长
    snap: 0.001,          // 吸附误差
  },

  // —— 相机 ——（斜俯视带天际线）
  // 取景原则：整个棋盘必须始终在画面内（这是解谜游戏，玩家要能看到全局路径规划）；
  // 同时保留一点跟随车辆的视差，避免画面完全"死"掉。
  // 俯角约 42°：再陡就看不到地平线与黄昏天际线（主视觉图的重要元素），再平就挡车。
  camera: {
    type: 'perspective',
    fov: 60,
    offset: { x: 0, y: 20, z: 22 },  // 基准偏移（俯角约 42°），会按画幅自动后拉
    lerp: 0.10,          // 跟随平滑
    // 视差（平移式）：相机与视线目标同步平移，跟随车辆一点点移动。
    // 数值刻意压小——棋盘是方形的，平移量越大，为保证整盘入画所需的相机距离就越大，
    // 棋盘在画面里就越小。0.06 已经足够让画面"活"起来。
    parallax: 0.06,
    near: 0.1,
    far: 400,
  },

  // —— 经济 / 进度 ——
  economy: {
    // 通关后按"剩余步数"评星：>=three 三星，>=two 两星，否则一星
    starThresholds: { three: 2, two: 1, one: 0 },
    rewardedAdGrantsUndo: 3,  // 激励视频额外撤销次数
    rewardedAdGrantsHint: 1,  // 激励视频额外提示次数
    maxUndo: 30,
    // 收集金币：每关散布在非最优路径上，鼓励绕远探索（配合"永远能转向"的关卡结构）
    coinsPerLevel: 4,
  },

  // —— 世界主题（真实风）——
  world: {
    theme: 'city-dusk',
    groundColor: 0x34394a,
    roadColor: 0x262a33,
    laneColor: 0xd9c27a,
    sky: { top: 0x16243f, bottom: 0xf2a65a },  // 黄昏渐变
    vehicle: 'car',        // 'car' | 'moto'
    bossName: 'Mega Hauler',
    bossMaxHp: 6,         // BOSS 关：需把 BOSS 撞入陷阱 6 次
  },

  // —— 存档 ——
  storageKey: 'drivedash.save',
  schemaVersion: 1,
};
