'use strict';

/* ============================================================
   地图生成：三层固定拓扑图
   - 各地形使用独立的固定坐标、节点类型和连线配置
   - 同一地形每次开局复用相同节点图
   - 物资库存仍会在每轮开始时刷新
   ============================================================ */

const MAP_W = 1000;
const MAP_H = 700;
const CENTER = { x: MAP_W / 2, y: MAP_H / 2 };

// 超出常规相邻距离的连线不再画成道路，改为两端配对的传送门
const PORTAL_MIN_DIST = 170;
function isPortalEdge(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) >= PORTAL_MIN_DIST;
}

// 每地形一套节点坐标与物资分布参数
const ENV_MAP_PROFILE = {
  '森林': {
    radius: [100, 215, 330], count: [6, 13, 25], squash: 0.86,
    coreMonster: 1, midMonsters: 2, midHigh: 0.32, midRes: 0.38,
    restRes: 0.40, extraEdge: 0.10
  },
  '冰原': {
    radius: [96, 205, 320], count: [5, 11, 18], squash: 0.70,
    coreMonster: 2, midMonsters: 1, midHigh: 0.40, midRes: 0.27,
    restRes: 0.30, extraEdge: 0.08
  },
  '平原': {
    radius: [112, 232, 342], count: [6, 15, 23], squash: 0.90,
    coreMonster: 1, midMonsters: 2, midHigh: 0.26, midRes: 0.42,
    restRes: 0.45, extraEdge: 0.14
  },
  '沙漠': {
    radius: [104, 220, 336], count: [7, 16, 17], squash: 0.76,
    coreMonster: 1, midMonsters: 2, midHigh: 0.34, midRes: 0.34,
    restRes: 0.34, extraEdge: 0.10
  },
  '火山': {
    radius: [92, 196, 316], count: [8, 12, 16], squash: 0.66,
    coreMonster: 2, midMonsters: 2, midHigh: 0.42, midRes: 0.25,
    restRes: 0.28, extraEdge: 0.06
  }
};
const DEFAULT_ENV_PROFILE = ENV_MAP_PROFILE['森林'];

// 首版固定布局参数：调整这些值即可手工迭代各地形的形状。
// 地形坐标各自独立；地图连线沿用环内生成树、少量额外边和相邻环最近点连接。
const ENV_FIXED_LAYOUTS = {
  '森林': {
    phase: [0.08, 0.20, -0.10], angleWave: [0.05, 0.12, 0.08], radiusWave: [0.04, 0.08, 0.09],
    frequency: [1, 2, 3], radiusScale: [1.04, 1.00, 1.03], squash: 0.86, shift: [-20, 8],
    spawnIndices: [0, 6, 12, 18], exitIndices: [3, 15], typeSeed: [2, 3]
  },
  '冰原': {
    phase: [0.34, -0.18, 0.06], angleWave: [0.08, 0.05, 0.04], radiusWave: [0.03, 0.04, 0.05],
    frequency: [2, 3, 2], radiusScale: [1.08, 0.98, 1.00], squash: 0.58, shift: [0, -6],
    spawnIndices: [0, 4, 9, 13], exitIndices: [2, 11], typeSeed: [3, 2]
  },
  '平原': {
    phase: [-0.05, 0.12, 0.02], angleWave: [0.03, 0.05, 0.03], radiusWave: [0.02, 0.04, 0.03],
    frequency: [1, 3, 2], radiusScale: [0.96, 1.02, 1.00], squash: 0.96, shift: [0, 0],
    spawnIndices: [0, 6, 12, 18], exitIndices: [3, 15], typeSeed: [4, 3]
  },
  '沙漠': {
    phase: [0.18, -0.08, 0.24], angleWave: [0.14, 0.18, 0.08], radiusWave: [0.08, 0.13, 0.06],
    frequency: [2, 1, 4], radiusScale: [0.90, 1.04, 1.00], squash: 0.74, shift: [22, 4],
    spawnIndices: [0, 4, 8, 12], exitIndices: [2, 10], typeSeed: [1, 4]
  },
  '火山': {
    phase: [-0.22, 0.14, -0.06], angleWave: [0.16, 0.10, 0.15], radiusWave: [0.06, 0.09, 0.11],
    frequency: [3, 2, 5], radiusScale: [1.38, 1.10, 1.00], squash: 0.62, shift: [0, 12],
    spawnIndices: [0, 4, 8, 12], exitIndices: [2, 10], typeSeed: [3, 5]
  }
};

let nodeSeq = 0;

function createNode(ring, x, y) {
  return {
    id: 'n' + (++nodeSeq),
    ring,
    x,
    y,
    type: 'normal',
    revealed: false,
    looted: false,
    neighbors: [],
    kind: 'normal',      // normal / normalRes / highRes / monster / treasure
    stock: null          // 本轮剩余物资
  };
}

function connect(a, b) {
  if (!a || !b || a === b) return;
  if (!a.neighbors.includes(b.id)) a.neighbors.push(b.id);
  if (!b.neighbors.includes(a.id)) b.neighbors.push(a.id);
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return function () {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** 保留首版环内随机生成树与少量随机额外边，但按地形固定随机种子。 */
function buildFixedRingTree(nodes, extraRate, random) {
  if (nodes.length < 2) return;
  const visited = new Set([nodes[Math.floor(random() * nodes.length)].id]);

  while (visited.size < nodes.length) {
    let best = null, bestScore = Infinity;
    for (const node of nodes) {
      if (visited.has(node.id)) continue;
      let nearest = Infinity;
      for (const linked of nodes) {
        if (visited.has(linked.id)) nearest = Math.min(nearest, dist2(node, linked));
      }
      const score = nearest * (0.65 + random() * 0.7);
      if (score < bestScore) { bestScore = score; best = node; }
    }
    if (!best) break;

    let from = null, nearest = Infinity;
    for (const node of nodes) {
      if (!visited.has(node.id)) continue;
      const distance = dist2(best, node);
      if (distance < nearest) { nearest = distance; from = node; }
    }
    if (!from) break;
    connect(best, from);
    visited.add(best.id);
  }

  const extra = Math.round(nodes.length * (extraRate == null ? 0.1 : extraRate));
  for (let i = 0; i < extra; i++) {
    const a = nodes[Math.floor(random() * nodes.length)];
    const b = nodes[Math.floor(random() * nodes.length)];
    if (a !== b && !a.neighbors.includes(b.id)) connect(a, b);
  }
}

/** 首版跨层模式：外围连最近中层，中层连最近核心层。 */
function buildFixedConnections(rings, profile, layout, env) {
  const [core, mid, outer] = rings;
  const envSeed = Math.max(0, ENVS.indexOf(env)) + 1;
  rings.forEach((ring, index) => {
    buildFixedRingTree(ring, profile.extraEdge, seededRandom(envSeed * 100 + index * 17));
  });
  for (const node of outer) {
    const nearest = mid.reduce((best, candidate) => dist2(candidate, node) < dist2(best, node) ? candidate : best, mid[0]);
    connect(node, nearest);
  }
  for (const node of mid) {
    const nearest = core.reduce((best, candidate) => dist2(candidate, node) < dist2(best, node) ? candidate : best, core[0]);
    connect(node, nearest);
  }

  const spawns = layout.spawnIndices.map(index => outer[index]);
  const exits = layout.exitIndices.map(index => outer[index]);
  const spawnIds = new Set(spawns.map(node => node.id));
  const exitAvoidIds = new Set(spawns.concat(exits).map(node => node.id));
  for (const spawn of spawns) ensureBranching(spawn, outer, spawnIds);
  for (const exit of exits) ensureBranching(exit, outer, exitAvoidIds);
}

function randFloat(a, b) { return a + Math.random() * (b - a); }

function dist2(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function ellipsePoint(angle, radius, squash) {
  return {
    x: CENTER.x + Math.cos(angle) * radius,
    y: CENTER.y + Math.sin(angle) * radius * squash
  };
}

/** 在环上摆放节点：角度、半径都带扰动，并避免重叠 */
function placeRing(ring, count, radius, placed, squash) {
  const nodes = [];
  const gap = Math.PI * 2 / count;
  const start = Math.random() * Math.PI * 2;
  const minDist = ring === 0 ? 58 : ring === 1 ? 54 : 46;
  const minAll = 54;
  const marginX = 42, marginY = 36;

  for (let i = 0; i < count; i++) {
    const baseAngle = start + i * gap;
    let pt = null;
    for (let attempt = 0; attempt < 80 && !pt; attempt++) {
      const angle = baseAngle + randFloat(-gap * 0.34, gap * 0.34);
      const rr = radius + randFloat(-radius * 0.14, radius * 0.14);
      const p = ellipsePoint(angle, rr, squash);
      if (p.x < marginX || p.x > MAP_W - marginX) continue;
      if (p.y < marginY || p.y > MAP_H - marginY) continue;
      if (nodes.some(n => dist2(n, p) < minDist * minDist)) continue;
      if (placed && placed.some(n => dist2(n, p) < minAll * minAll)) continue;
      pt = p;
    }
    if (!pt) pt = ellipsePoint(baseAngle, radius, squash);
    const node = createNode(ring, pt.x, pt.y);
    nodes.push(node);
    if (placed) placed.push(node);
  }
  return nodes;
}

/** 随机最小生成树：保证连通，又不会像整齐的环一样规律 */
function buildRingTree(nodes, extraRate) {
  if (nodes.length < 2) return;
  const visited = new Set([nodes[randInt(0, nodes.length - 1)].id]);

  while (visited.size < nodes.length) {
    let best = null, bestScore = Infinity;
    for (const n of nodes) {
      if (visited.has(n.id)) continue;
      let dmin = Infinity;
      for (const v of nodes) {
        if (visited.has(v.id)) dmin = Math.min(dmin, dist2(n, v));
      }
      const score = dmin * randFloat(0.65, 1.35);
      if (score < bestScore) { bestScore = score; best = n; }
    }
    if (!best) break;

    let from = null, dmin = Infinity;
    for (const v of nodes) {
      if (!visited.has(v.id)) continue;
      const d = dist2(best, v);
      if (d < dmin) { dmin = d; from = v; }
    }
    if (!from) break;
    connect(best, from);
    visited.add(best.id);
  }

  // 少量随机长边，制造环与岔路，但刻意不把整圈连满
  const extra = Math.round(nodes.length * (extraRate == null ? 0.1 : extraRate));
  for (let k = 0; k < extra; k++) {
    const a = nodes[randInt(0, nodes.length - 1)];
    const b = nodes[randInt(0, nodes.length - 1)];
    if (a !== b && !a.neighbors.includes(b.id)) connect(a, b);
  }
}

/**
 * 入口/出口至少要有两条路，避免一进图就被堵死
 * @param {Set<string>} [avoidIds] 补边时禁止连接的节点（出生点/出口之间不能直连）
 */
function ensureBranching(node, pool, avoidIds) {
  if (!node || node.neighbors.length >= 2) return;
  const sorted = pool.slice()
    .filter(n => n.id !== node.id && !node.neighbors.includes(n.id))
    .filter(n => !avoidIds || !avoidIds.has(n.id))
    .sort((a, b) => dist2(a, node) - dist2(b, node));
  if (sorted[0]) connect(node, sorted[0]);
}

function bfsDistances(nodes, fromId) {
  const byId = {};
  for (const n of nodes) byId[n.id] = n;
  const dist = { [fromId]: 0 };
  const q = [fromId];
  while (q.length) {
    const id = q.shift();
    const n = byId[id];
    if (!n) continue;
    for (const nb of n.neighbors) {
      if (dist[nb] === undefined) {
        dist[nb] = dist[id] + 1;
        q.push(nb);
      }
    }
  }
  return dist;
}

/** 切换节点类型（生成期与每轮出口开合共用） */
function setNodeType(n, type) {
  if (!n) return;
  n.type = type;
  n.kind = type;
}

/** 节点相对地图中心的象限（0 左上 / 1 右上 / 2 左下 / 3 右下） */
function quadrantOf(n) {
  const dx = n.x - CENTER.x, dy = n.y - CENTER.y;
  if (dy < 0) return dx < 0 ? 0 : 1;
  return dx < 0 ? 2 : 3;
}

/**
 * 出生点组合：4 个出生点两两无直接连线、BFS 距离 ≥2，
 * 并尽量分散在地图四周（象限覆盖优先，其次最小间距）
 */
function pickSpawnSet(outer, all) {
  const need = Math.min(4, outer.length);
  if (outer.length <= need) return outer.slice();

  const dist = {};
  for (const n of outer) dist[n.id] = bfsDistances(all, n.id);
  const bfs = (a, b) => {
    const d = dist[a.id][b.id];
    return d == null ? Infinity : d;
  };
  const linked = (a, b) => a.neighbors.includes(b.id);
  const euclid = (a, b) => Math.sqrt(dist2(a, b));

  const evaluate = cand => {
    let minBfs = Infinity, minEuc = Infinity;
    for (let i = 0; i < cand.length; i++) {
      for (let j = i + 1; j < cand.length; j++) {
        if (linked(cand[i], cand[j])) return null;
        const d = bfs(cand[i], cand[j]);
        if (d < 2) return null;
        minBfs = Math.min(minBfs, d);
        minEuc = Math.min(minEuc, euclid(cand[i], cand[j]));
      }
    }
    const quads = new Set(cand.map(quadrantOf)).size;
    return quads * 10000 + minBfs * 100 + (isFinite(minEuc) ? minEuc : 0);
  };

  let best = null, bestScore = -1;
  for (let t = 0; t < 500; t++) {
    const cand = shuffle(outer).slice(0, need);
    const score = evaluate(cand);
    if (score != null && score > bestScore) { bestScore = score; best = cand; }
  }
  if (best) return best;

  // 兜底：每个象限各取一个，再按两两距离补足
  const picks = [];
  for (let q = 0; q < 4 && picks.length < need; q++) {
    const inQ = outer.filter(n => quadrantOf(n) === q && !picks.includes(n));
    if (inQ.length) picks.push(inQ[randInt(0, inQ.length - 1)]);
  }
  while (picks.length < need) {
    const rest = outer.filter(n => !picks.includes(n));
    if (!rest.length) break;
    let bestN = rest[0], bestD = -1;
    for (const n of rest) {
      const d = picks.length ? Math.min(...picks.map(p => bfs(p, n))) : 1;
      if (d > bestD) { bestD = d; bestN = n; }
    }
    picks.push(bestN);
  }
  return picks;
}

function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return Math.abs(a);
}

function fixedIndexOrder(length, offset, requestedStep) {
  if (length <= 1) return Array.from({ length }, (_, i) => i);
  let step = requestedStep % length || 1;
  while (gcd(step, length) !== 1) step++;
  return Array.from({ length }, (_, i) => i)
    .sort((a, b) => ((a * step + offset) % length) - ((b * step + offset) % length));
}

function fixedRing(env, ring, count, profile, layout) {
  const points = [];
  const envIndex = Math.max(0, ENVS.indexOf(env));
  for (let i = 0; i < count; i++) {
    const phase = layout.phase[ring];
    const freq = layout.frequency[ring];
    const angle = Math.PI * 2 * i / count + phase
      + Math.sin((i + 1) * freq + phase) * layout.angleWave[ring];
    const radius = profile.radius[ring] * layout.radiusScale[ring]
      * (1 + Math.cos((i + envIndex + 1) * (freq + 1)) * layout.radiusWave[ring]);
    const node = createNode(ring,
      CENTER.x + layout.shift[0] + Math.cos(angle) * radius,
      CENTER.y + layout.shift[1] + Math.sin(angle) * radius * layout.squash);
    node.id = `map${envIndex}-r${ring}-n${i}`;
    points.push(node);
  }
  return points;
}

function applyFixedTypes(nodes, types) {
  for (let i = 0; i < nodes.length; i++) setNodeType(nodes[i], types[i] || 'normal');
}

/** 每种地形均由固定布局模板构造；只有每轮物资库存仍随机刷新。 */
function generateMap(env) {
  const profile = ENV_MAP_PROFILE[env] || DEFAULT_ENV_PROFILE;
  const layout = ENV_FIXED_LAYOUTS[env] || ENV_FIXED_LAYOUTS['森林'];
  const rings = profile.count.map((count, ring) => fixedRing(env, ring, count, profile, layout));
  const [core, mid, outer] = rings;
  const spawns = layout.spawnIndices.map(index => outer[index]);
  const exits = layout.exitIndices.map(index => outer[index]);
  const spawnIds = new Set(spawns.map(node => node.id));
  const exitIds = new Set(exits.map(node => node.id));
  const all = rings.flat();
  buildFixedConnections(rings, profile, layout, env);

  // 核心区：固定宝藏与怪物，其余为高级物资。
  const coreTypes = Array(core.length).fill('highRes');
  const coreOrder = fixedIndexOrder(core.length, layout.typeSeed[0], layout.typeSeed[1]);
  coreTypes[0] = 'treasure';
  let monsterCount = 0;
  for (const index of coreOrder) {
    if (index === 0 || monsterCount >= profile.coreMonster) continue;
    coreTypes[index] = 'monster';
    monsterCount++;
  }
  applyFixedTypes(core, coreTypes);

  // 中间层：各地形固定怪物、高级物资与普通物资分布。
  const midTypes = Array(mid.length).fill('normal');
  const midOrder = fixedIndexOrder(mid.length, layout.typeSeed[0], layout.typeSeed[1]);
  const midHigh = Math.max(2, Math.round(mid.length * profile.midHigh));
  const midRes = Math.round(mid.length * profile.midRes);
  let cursor = 0;
  for (let i = 0; i < profile.midMonsters; i++) midTypes[midOrder[cursor++]] = 'monster';
  for (let i = 0; i < midHigh; i++) midTypes[midOrder[cursor++]] = 'highRes';
  for (let i = 0; i < midRes && cursor < midOrder.length; i++) midTypes[midOrder[cursor++]] = 'normalRes';
  applyFixedTypes(mid, midTypes);

  // 外围出生点和出口候选固定；其余节点按地形配置布置普通物资点。
  for (const node of spawns) setNodeType(node, 'start');
  for (const node of exits) setNodeType(node, 'normal');
  const outerRest = outer.filter(node => !spawnIds.has(node.id) && !exitIds.has(node.id));
  const outerOrder = fixedIndexOrder(outerRest.length, layout.typeSeed[1], layout.typeSeed[0]);
  const resourceCount = Math.round(outerRest.length * profile.restRes);
  for (let i = 0; i < outerRest.length; i++) {
    setNodeType(outerRest[outerOrder[i]], i < resourceCount ? 'normalRes' : 'normal');
  }

  for (const node of all) node.revealed = node.ring === 2;
  const map = {
    env,
    profile,
    nodes: all,
    byId: {},
    startIds: spawns.map(node => node.id),
    exitCandidates: exits.map(node => node.id),
    exitIds: [],
    rings
  };
  for (const node of all) map.byId[node.id] = node;

  refreshMapStock(map);
  return map;
}

/** 每轮重置：所有物资点重新生成 */
function refreshMapStock(map) {
  for (const n of map.nodes) {
    n.looted = false;
    if (n.type === 'start' || n.type === 'exit') {
      n.stock = [];
    } else {
      n.stock = generateNodeStock(n, map.env);
    }
  }
}

function generateNodeStock(node, env) {
  const count = rollDropCount(node.kind);
  const items = [];
  for (let i = 0; i < count; i++) {
    items.push(rollMaterial(node.kind, env));
  }
  return items;
}

/** 揭晓相邻节点（走近 1 格） */
function revealAround(map, nodeId, radius = 1) {
  const n = map.byId[nodeId];
  if (!n) return;
  for (const nbId of n.neighbors) {
    const nb = map.byId[nbId];
    if (nb && nb.ring !== 0) nb.revealed = true;
    if (radius > 1 && nb) {
      for (const nb2Id of nb.neighbors) {
        const nb2 = map.byId[nb2Id];
        if (nb2 && nb2.ring !== 0) nb2.revealed = true;
      }
    }
  }
}

/** 寻宝图：按总价值标记前 N 个非宝藏物资点，截止名次并列时全部显示。 */
const TREASURE_MAP_TARGET_COUNT = 10;

function findBestLoot(map, limit = TREASURE_MAP_TARGET_COUNT) {
  const ranked = [];
  for (const n of map.nodes) {
    if (n.kind === 'treasure' || n.looted || !n.stock || !n.stock.length) continue;
    const value = n.stock.reduce((sum, item) => sum + QMAP[item.q].value, 0);
    ranked.push({ node: n, value });
  }
  ranked.sort((a, b) => b.value - a.value || a.node.id.localeCompare(b.node.id));
  if (!ranked.length) return { value: -1, nodes: [] };
  const cutoff = ranked[Math.min(limit, ranked.length) - 1].value;
  const nodes = ranked.filter(item => item.value >= cutoff).map(item => item.node);
  return { value: ranked[0].value, cutoff, nodes };
}
