// src/game/slide.js — 纯滑行物理（引擎与提示求解器共用同一套规则）
// 坐标系：x=列、y=行。载具朝某方向一直滑，直到撞墙/出界/进入终点；撞到箱则推一格后停。
//
// 性能与正确性说明：
//   · 不再就地修改传入的 boxes —— 返回新数组。旧实现会先改写箱子坐标，
//     而调用方 game.js 是「先 applyMove 再 _pushHistory」，导致撤销时
//     存档的是「已推动」的箱位，撤销后箱子位置错乱。现改为纯函数。
//   · opts.trackPath === false 时不记录途经格（关卡生成器做大规模 BFS 时用，
//     可省下大量对象分配）。两条路径共用同一套物理逻辑，不会漂移。
const key = (x, y) => x + ',' + y;

export function makeGrid(level) {
  const W = level.grid.w, H = level.grid.h;
  const walls = new Set(level.walls.map(w => key(w.x, w.y)));
  const gaps = new Set((level.gaps || []).map(g => key(g.x, g.y)));
  return { W, H, walls, gaps };
}

export function applyMove(grid, car, boxes, dx, dy, goal, opts) {
  const trackPath = !(opts && opts.trackPath === false);
  const n = boxes.length;
  // 有箱子才建索引（绝大多数状态无箱，省掉 Map 分配）
  let boxAt = null;
  if (n > 0) {
    boxAt = new Map();
    for (let i = 0; i < n; i++) boxAt.set(key(boxes[i].x, boxes[i].y), i);
  }

  let x = car.x, y = car.y;
  const path = trackPath ? [{ x, y }] : null;
  let movedIdx = -1, mx = 0, my = 0;

  while (true) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= grid.W || ny >= grid.H) break;
    if (grid.walls.has(key(nx, ny))) break;
    if (grid.gaps.has(key(nx, ny))) break;
    if (goal && nx === goal.x && ny === goal.y) {
      if (path) path.push({ x: nx, y: ny });
      return {
        car: { x: nx, y: ny },
        boxes: movedIdx >= 0 ? swapBox(boxes, movedIdx, mx, my) : boxes,
        hitGoal: true,
        path,
      };
    }
    const bi = boxAt ? boxAt.get(key(nx, ny)) : undefined;
    if (bi !== undefined) {
      const bx = nx + dx, by = ny + dy;
      if (bx < 0 || by < 0 || bx >= grid.W || by >= grid.H) break;
      if (grid.walls.has(key(bx, by)) || grid.gaps.has(key(bx, by))) break;
      if (boxAt.has(key(bx, by))) break;
      if (goal && bx === goal.x && by === goal.y) break; // 箱不能压终点
      movedIdx = bi; mx = bx; my = by;
      x = nx; y = ny;
      if (path) path.push({ x, y });
      break;                                          // 推一格后停
    }
    x = nx; y = ny;
    if (path) path.push({ x, y });
  }

  if (x === car.x && y === car.y) return null;
  return {
    car: { x, y },
    boxes: movedIdx >= 0 ? swapBox(boxes, movedIdx, mx, my) : boxes,
    hitGoal: false,
    path,
  };
}

// 返回新的箱子数组（不修改入参）
function swapBox(boxes, idx, nx, ny) {
  const out = new Array(boxes.length);
  for (let i = 0; i < boxes.length; i++) {
    out[i] = i === idx ? { x: nx, y: ny } : { x: boxes[i].x, y: boxes[i].y };
  }
  return out;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// 提示：BFS 求最短解，返回第一步方向 [dx,dy]；不可解返回 null。
export function hintDirection(grid, car, boxes, goal) {
  const startKey = (x, y, bs) => x + ',' + y + '|' + bs.map(b => key(b.x, b.y)).sort().join(';');
  const visited = new Set([startKey(car.x, car.y, boxes)]);
  let q = [{ x: car.x, y: car.y, boxes: boxes, first: null }];
  while (q.length) {
    const next = [];
    for (const cur of q) {
      if (cur.x === goal.x && cur.y === goal.y) return cur.first;
      for (const [dx, dy] of DIRS) {
        const r = applyMove(grid, { x: cur.x, y: cur.y }, cur.boxes, dx, dy, goal, { trackPath: false });
        if (!r) continue;
        const k = startKey(r.car.x, r.car.y, r.boxes);
        if (visited.has(k)) continue;
        visited.add(k);
        next.push({ x: r.car.x, y: r.car.y, boxes: r.boxes, first: cur.first || [dx, dy] });
      }
    }
    q = next;
    if (q.length > 6000) break;
  }
  return null;
}
