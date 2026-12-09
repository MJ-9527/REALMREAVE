'use strict';

/* ============================================================
   渲染：地图画布 + 战斗画布
   ============================================================ */

function nodeRadius(n) {
  return n.ring === 0 ? 16 : n.ring === 1 ? 12 : 10;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/* ---------------- 地图地形：16px 林地瓦片 ---------------- */

const TILESET_SRC = 'assets/tiles/woods.png';
const TILE = 16;
const TILESET = new Image();
TILESET.src = TILESET_SRC;

// 瓦片坐标（列, 行）
const TILES = {
  grass:    [3, 3],
  tree:     [17, 1],   // 4x4 大树
  bush:     [14, 3],
  tuftA:    [6, 3],
  tuftB:    [6, 4],
  flowersY: [5, 5],
  flowersP: [6, 5],
  flowersO: [14, 4],
  flowersB: [15, 4],
  rock:     [14, 2],
  pebble:   [15, 2],
  twig:     [16, 2],
  stump:    [14, 5]
};

const ROADSIDE_PROPS = [
  TILES.tuftA, TILES.tuftB, TILES.tuftB, TILES.pebble,
  TILES.flowersY, TILES.flowersP, TILES.twig, TILES.bush
];

function tilesetReady() { return TILESET.complete && TILESET.naturalWidth > 0; }

function hash01(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function drawTileAt(ctx, tile, x, y, scale) {
  const s = TILE * (scale || 1);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(TILESET, tile[0] * TILE, tile[1] * TILE, TILE, TILE, x, y, s, s);
}

/** 以「脚底中心」为锚点画一个装饰瓦片 */
function drawTileAnchored(ctx, tile, x, y, scale) {
  const s = TILE * (scale || 1);
  drawTileAt(ctx, tile, x - s / 2, y - s, scale);
}

// 地面烘焙一次；路线与路边装饰随节点状态重画
let groundCache = { key: null, canvas: null };

// 贴图首次加载完成后补一次重绘，避免开局短暂看不到林地
TILESET.addEventListener('load', () => {
  groundCache.key = null;
  queueRender(RENDER_MAP);
});

function drawGround(ctx, map) {
  if (!tilesetReady()) return;
  const key = map.env + '|' + map.nodes.length;
  if (groundCache.key !== key) {
    const cv = document.createElement('canvas');
    cv.width = MAP_W;
    cv.height = MAP_H;
    const g = cv.getContext('2d');

    for (let y = 0; y < MAP_H; y += TILE) {
      for (let x = 0; x < MAP_W; x += TILE) drawTileAt(g, TILES.grass, x, y);
    }

    // 四角大树，给地图做一圈林地边框
    const trees = [
      [24, 14, 2], [MAP_W - 160, 10, 2],
      [12, MAP_H - 148, 2], [MAP_W - 148, MAP_H - 148, 2]
    ];
    for (const [tx, ty, sc] of trees) {
      g.imageSmoothingEnabled = false;
      g.drawImage(TILESET, TILES.tree[0] * TILE, TILES.tree[1] * TILE,
        TILE * 4, TILE * 4, tx, ty, TILE * 4 * sc, TILE * 4 * sc);
    }

    // 空地按网格撒草丛、石子、小花，让草地不至于是一块纯色
    const scatter = [TILES.tuftA, TILES.tuftB, TILES.tuftB, TILES.pebble,
      TILES.flowersY, TILES.flowersP, TILES.twig];
    const cellW = 118, cellH = 112;
    let k = 0;
    for (let gy = 40; gy < MAP_H - 40; gy += cellH) {
      for (let gx = 40; gx < MAP_W - 40; gx += cellW) {
        k++;
        if (hash01(k * 4.3) > 0.62) continue;
        const px = gx + hash01(k * 2.1 + 7) * cellW;
        const py = gy + hash01(k * 5.7 + 3) * cellH;
        drawTileAnchored(g, scatter[Math.floor(hash01(k * 8.9) * scatter.length)], px, py, 1);
      }
    }

    // 压暗成夜色林地，保持暗色界面下节点与文字的对比
    const dg = g.createRadialGradient(
      CENTER.x, CENTER.y, 90, CENTER.x, CENTER.y, Math.max(MAP_W, MAP_H) * 0.62);
    dg.addColorStop(0, 'rgba(12,17,20,0.50)');
    dg.addColorStop(0.55, 'rgba(10,14,18,0.70)');
    dg.addColorStop(1, 'rgba(8,10,14,0.90)');
    g.fillStyle = dg;
    g.fillRect(0, 0, MAP_W, MAP_H);

    groundCache = { key, canvas: cv };
  }
  ctx.drawImage(groundCache.canvas, 0, 0);
}

/** 节点连线：短边铺成林地小径，长边两端画同色传送门 */
function drawRoutes(ctx, map) {
  const edges = [];
  for (const n of map.nodes) {
    for (const nbId of n.neighbors) if (n.id < nbId) edges.push([n, map.byId[nbId]]);
  }

  ctx.save();
  ctx.lineCap = 'round';
  let portalIndex = 0;
  for (const [a, b] of edges) {
    if (!b) continue;
    const s = a.revealed && b.revealed ? 1 : 0.34;
    if (isPortalEdge(a, b)) {
      drawPortalPair(ctx, a, b, portalColor(portalIndex++), s);
      continue;
    }
    if (!tilesetReady()) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = `rgba(160,180,200,${0.28 * s})`;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = `rgba(18,25,17,${0.55 * s})`;   // 路肩阴影
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.strokeStyle = `rgba(150,110,70,${0.82 * s})`;  // 土路面
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = `rgba(206,166,112,${0.24 * s})`; // 中间踩亮的痕迹
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  for (let i = 0; i < edges.length; i++) {
    const [a, b] = edges[i];
    if (b && !isPortalEdge(a, b)) drawRoadside(ctx, a, b, i);
  }
  ctx.restore();
}

// 每对传送门一个独立色相，方便一眼找到另一端
function portalColor(i) {
  return `hsl(${Math.round((i * 137.508 + 190) % 360)}, 85%, 64%)`;
}

function withAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function drawPortal(ctx, x, y, color, s) {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = color;
  ctx.globalAlpha = 0.16 * s;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 0.9 * s;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.7 * s;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, -0.7, 2.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 2.5, 5.4);
  ctx.stroke();

  ctx.globalAlpha = 0.95 * s;
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPortalPair(ctx, a, b, color, s) {
  for (const [from, to] of [[a, b], [b, a]]) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const off = nodeRadius(from) + 15;
    drawPortal(ctx, from.x + dx / len * off, from.y + dy / len * off, color, s);
  }
}

/** 沿路边按固定散列撒草丛、花、石子，保证每次重绘位置一致 */
function drawRoadside(ctx, a, b, seed) {
  if (!tilesetReady() || !b) return;
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 90) return;
  const nx = -dy / len, ny = dx / len;
  const count = Math.min(4, Math.floor(len / 70));
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const r0 = hash01(seed * 13.7 + i * 3.1);
    if (r0 > 0.8) continue;
    const side = hash01(seed * 7.3 + i * 11.9) > 0.5 ? 1 : -1;
    const off = 13 + r0 * 9;
    const px = a.x + dx * t + nx * side * off;
    const py = a.y + dy * t + ny * side * off;
    if (px < 18 || px > MAP_W - 18 || py < 24 || py > MAP_H - 12) continue;
    const prop = ROADSIDE_PROPS[Math.floor(hash01(seed + i * 5.3) * ROADSIDE_PROPS.length)];
    drawTileAnchored(ctx, prop, px, py, 1);
  }
}

function drawMap(ctx, map, players, opts) {
  opts = opts || {};
  const W = MAP_W, H = MAP_H;
  ctx.clearRect(0, 0, W, H);

  // 背景
  const g = ctx.createRadialGradient(
    CENTER.x, CENTER.y, 60, CENTER.x, CENTER.y, Math.max(W, H) * 0.62);
  g.addColorStop(0, '#2a2419');
  g.addColorStop(0.5, '#1b1f24');
  g.addColorStop(1, '#12151a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 林地贴图地面
  drawGround(ctx, map);

  // 核心区光晕
  const coreR = (map.profile ? map.profile.radius[1] : 228) * 0.62;
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, coreR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 200, 80, 0.06)';
  ctx.fill();

  // 连线：瓦片色板铺成的小径 + 路边装饰
  drawRoutes(ctx, map);

  // 同节点玩家分组（正在跑动的单独按插值位置绘制）
  const now = performance.now();
  const moving = [];
  const byNode = {};
  for (const p of players) {
    if (p.mapId !== opts.mapIndex) continue;
    if (p.mapNodeId == null) continue;
    const anim = p.mapAnim;
    if (anim && now - anim.t0 < anim.dur) {
      moving.push(p);
      continue;
    }
    (byNode[p.mapNodeId] = byNode[p.mapNodeId] || []).push(p);
  }

  // 玩家所在节点先铺一层阵营色光圈，远看也能分清谁在哪
  for (const nodeId in byNode) {
    const node = map.byId[nodeId];
    if (!node) continue;
    const list = byNode[nodeId];
    const hasMe = list.some(p => p.isHuman);
    const r = nodeRadius(node);
    ctx.beginPath();
    ctx.arc(node.x, node.y, r + 9, 0, Math.PI * 2);
    ctx.fillStyle = hasMe ? 'rgba(74, 208, 160, 0.18)' : 'rgba(224, 96, 72, 0.14)';
    ctx.fill();
    ctx.strokeStyle = hasMe ? 'rgba(125, 245, 200, 0.8)' : 'rgba(255, 132, 105, 0.65)';
    ctx.lineWidth = hasMe ? 3 : 2;
    ctx.stroke();
  }

  // 规划路径预览：青色折线 + 步序编号
  const pathIds = opts.pathIds || [];
  if (opts.currentNodeId != null && pathIds.length) {
    const pts = [];
    const start = map.byId[opts.currentNodeId];
    if (start) pts.push(start);
    for (const id of pathIds) {
      const n = map.byId[id];
      if (!n) break;
      pts.push(n);
    }
    if (pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(96, 214, 255, 0.85)';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(190, 240, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    for (let i = 1; i < pts.length; i++) {
      const n = pts[i];
      const r = nodeRadius(n) + 4;
      ctx.beginPath();
      ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(96, 214, 255, 0.9)';
      ctx.lineWidth = 2;
      ctx.stroke();

      const bx = n.x + r + 7, by = n.y - r - 2;
      ctx.beginPath();
      ctx.arc(bx, by, 8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(9, 20, 28, 0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(96, 214, 255, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#9fe8ff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i), bx, by + 0.5);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // 可移动高亮
  const canMove = opts.movableIds || [];

  // 节点
  for (const n of map.nodes) {
    drawMapNode(ctx, n, map, opts, canMove.includes(n.id));
  }

  // 当前行动者所在节点：金色虚线环
  if (opts.currentNodeId != null) {
    const cn = map.byId[opts.currentNodeId];
    if (cn) {
      const r = nodeRadius(cn) + 13;
      ctx.beginPath();
      ctx.arc(cn.x, cn.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(232, 179, 58, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // 玩家：角色站在节点上，移动时沿路线奔跑；头顶显示职业名
  const spacing = 46;
  for (const nodeId in byNode) {
    const node = map.byId[nodeId];
    if (!node) continue;
    const list = byNode[nodeId];
    list.sort((a, b) => (b.isHuman ? 1 : 0) - (a.isHuman ? 1 : 0));

    const total = (list.length - 1) * spacing;
    let baseX = node.x - total / 2;
    baseX = clamp(baseX, 40, W - 40 - total);
    const nr = nodeRadius(node);

    list.forEach((p, i) => {
      const x = baseX + i * spacing;
      let feetY = node.y - nr - 2;
      // 顶部节点上方放不下名字时，站到节点下方
      if (feetY - 58 < 12) feetY = node.y + nr + 28;
      drawPlayerToken(ctx, x, feetY, p, opts, 'idle', now, x >= CENTER.x);
    });
  }

  // 跑动中的玩家：沿起终点插值，播放 walk
  for (const p of moving) {
    const anim = p.mapAnim;
    const na = map.byId[anim.fromId];
    const nb = map.byId[anim.toId];
    if (!na || !nb) continue;
    const t = clamp((now - anim.t0) / anim.dur, 0, 1);
    const e = t * t * (3 - 2 * t);
    const fx = na.x, fy = na.y - nodeRadius(na) - 2;
    const tx = nb.x, ty = nb.y - nodeRadius(nb) - 2;
    drawPlayerToken(ctx, fx + (tx - fx) * e, fy + (ty - fy) * e, p, opts,
      'walk', now - anim.t0, tx < fx);
  }

  drawMapLegend(ctx, opts);
}

/** 出口呼吸光环独立绘制，避免动画帧重画整张地图。 */
function drawMapEffects(ctx, map) {
  ctx.clearRect(0, 0, MAP_W, MAP_H);
  if (!map) return;

  const t = (performance.now() % 1600) / 1600;
  const pulse = t < 0.5 ? t * 2 : (1 - t) * 2;
  for (const n of map.nodes) {
    if (!n.revealed || n.type !== 'exit') continue;
    const r = nodeRadius(n) + 5;
    for (let i = 0; i < 2; i++) {
      const phase = (pulse + i * 0.5) % 1;
      ctx.beginPath();
      ctx.arc(n.x, n.y, r + 3 + phase * 12, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(74,222,159,${0.55 * (1 - phase)})`;
      ctx.lineWidth = 2.5 - phase * 1.5;
      ctx.stroke();
    }
  }
}

function drawMapNode(ctx, n, map, opts, movable) {
  const core = n.ring === 0;
  const hidden = !n.revealed;
  const isMapTarget = !!(opts.highlightIds && opts.highlightIds.includes(n.id));
  const concealsLoot = ['normal', 'normalRes', 'highRes'].includes(n.kind) && !isMapTarget;

  let color = '#4a5261';
  let icon = '';

  if (hidden) {
    color = '#3b414d';
    icon = '?';
  } else if (concealsLoot) {
    // 普通节点与物资点外观一致，避免未装备藏宝图时泄露资源类型。
    color = '#525c6b';
    icon = '';
  } else {
    switch (n.type) {
      case 'start': color = '#4a90d9'; icon = '入'; break;
      case 'exit': color = '#4ad0a0'; icon = '出'; break;
      case 'normal': color = '#525c6b'; icon = ''; break;
      case 'normalRes': color = '#3f8f5a'; icon = '物'; break;
      case 'highRes': color = '#c9a03a'; icon = '资'; break;
      case 'monster': color = '#b3453a'; icon = '怪'; break;
      case 'treasure': color = '#ffd76a'; icon = '宝'; break;
    }
  }

  if (n.looted && !hidden && n.type !== 'exit' && !concealsLoot) {
    color = '#333238';
    icon = '空';
  }

  const isExit = !hidden && n.type === 'exit';
  const r = nodeRadius(n) + (isExit ? 5 : 0);

  // 固定外圈底色留在地图层，动态扩散光环单独绘制。
  if (isExit) {
    ctx.beginPath();
    ctx.arc(n.x, n.y, r + 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(74,222,159,0.16)';
    ctx.fill();
  }

  // 寻宝图标记
  if (isMapTarget) {
    ctx.beginPath();
    ctx.arc(n.x, n.y, r + 9, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,215,106,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 可走
  if (movable) {
    ctx.beginPath();
    ctx.arc(n.x, n.y, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(120,220,255,0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // 核心金问号
  if (core && hidden) {
    ctx.beginPath();
    ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#31281a';
    ctx.fill();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
  } else {
    ctx.beginPath();
    ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#e8edf2';
  }

  if (icon) {
    ctx.font = `bold ${isExit ? 13 : core ? 14 : n.ring === 1 ? 11 : 9}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, n.x, n.y + 1);
  }

  // 出口：深色内描边 + 下方「出口」标注
  if (isExit) {
    ctx.beginPath();
    ctx.arc(n.x, n.y, r - 3, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(8,40,30,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = 'bold 10px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4ad0a0';
    ctx.fillText('出口', n.x, n.y + r + 9);
  }

  // 品质色点（已知未搜的物资点）
  if (isMapTarget && !n.looted && n.stock && n.stock.length) {
    const maxQ = n.stock.reduce((m, it) =>
      QINDEX[it.q] > QINDEX[m] ? it.q : m, 'white');
    ctx.beginPath();
    ctx.arc(n.x + r - 2, n.y - r + 2, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = QMAP[maxQ].color;
    ctx.fill();
    ctx.strokeStyle = '#12151a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

/** 地图上的玩家：角色本体 + 阵营脚环 + 头顶职业名 */
function drawPlayerToken(ctx, x, feetY, p, opts, animName, animTime, flip) {
  const self = p.isHuman;
  const color = self ? '#4ad0a0' : '#d9654a';
  const height = self ? 46 : 40;
  const hideCls = !self && opts.cloakActive && opts.cloakActive(p);

  // 影子 + 阵营脚环
  ctx.beginPath();
  ctx.ellipse(x, feetY + 2, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, feetY + 1, 12, 3.6, 0, 0, Math.PI * 2);
  ctx.strokeStyle = withAlpha(color, self ? 0.9 : 0.75);
  ctx.lineWidth = 1.8;
  ctx.stroke();

  if (hideCls) {
    // 斗篷生效：只留剪影与问号
    ctx.beginPath();
    ctx.arc(x, feetY - 18, 11, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(12,16,20,0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,201,187,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffc9bb';
    ctx.font = 'bold 13px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', x, feetY - 17);
  } else if (!drawSprite(ctx, unitSpriteId(p), animName, animTime, x, feetY, height, flip)) {
    // 素材未就绪时的占位
    ctx.beginPath();
    ctx.arc(x, feetY - height / 2, 12, 0, Math.PI * 2);
    ctx.fillStyle = self ? 'rgba(15,56,42,0.94)' : 'rgba(56,22,18,0.94)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(color, 0.9);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#eafff6';
    ctx.font = 'bold 12px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(CLASS_ICON[p.cls] || p.name.slice(0, 1), x, feetY - height / 2);
  }

  // 头顶职业名：自己明确写「你」
  const label = self ? `你 · ${p.name}` : p.name;
  const topY = feetY - height - 9;
  const below = topY < 12;
  const labelY = below ? feetY + 16 : topY;
  ctx.font = 'bold 12px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = below ? 'top' : 'bottom';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(8, 12, 16, 0.92)';
  ctx.strokeText(label, x, labelY);
  ctx.fillStyle = self ? '#9bffd9' : '#ffb4a2';
  ctx.fillText(label, x, labelY);
}

function drawMapLegend(ctx, opts) {
  const x = 16, y = 14, w = 336, h = 32;
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fillStyle = 'rgba(10, 14, 19, 0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const cy = y + h / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // 你：绿色圆
  ctx.beginPath();
  ctx.arc(x + 18, cy, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#2fbf8f';
  ctx.fill();
  ctx.strokeStyle = '#eafff6';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = '11px system-ui';
  ctx.fillStyle = '#9bffd9';
  ctx.fillText('你', x + 30, cy);

  // 对手：红色标记
  const dx = x + 78;
  ctx.beginPath();
  ctx.arc(dx, cy, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#c04d38';
  ctx.fill();
  ctx.strokeStyle = '#ffc9bb';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffb4a2';
  ctx.fillText('对手', dx + 13, cy);

  // 可走：青色圆环
  const mx = x + 148;
  ctx.beginPath();
  ctx.arc(mx, cy, 5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(120,220,255,0.95)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#9fe8ff';
  ctx.fillText('可走', mx + 11, cy);

  // 出口：绿色实心圆 + 光环
  const ex = x + 206;
  ctx.beginPath();
  ctx.arc(ex, cy, 8, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(74,222,159,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ex, cy, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#4ad0a0';
  ctx.fill();
  ctx.strokeStyle = '#08301f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#8ef0c6';
  ctx.fillText('出口', ex + 13, cy);

  // 回合提示
  if (opts.turnLabel) {
    ctx.fillStyle = '#e8b33a';
    ctx.font = 'bold 11px system-ui';
    ctx.fillText(opts.turnLabel, x + 256, cy);
  }
}

/* ---------------- 战斗渲染 ---------------- */

const CELL = 62;
const BATTLE_W = GRID_W * CELL;
const BATTLE_H = GRID_H * CELL;

function drawBattle(ctx, units, opts) {
  opts = opts || {};
  ctx.clearRect(0, 0, BATTLE_W, BATTLE_H);

  // 格子
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const inA = x <= 2, inB = x >= 5;
      ctx.fillStyle = inA ? 'rgba(74,208,160,0.07)'
        : inB ? 'rgba(217,101,74,0.07)' : 'rgba(255,255,255,0.02)';
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.strokeRect(x * CELL + 0.5, y * CELL + 0.5, CELL - 1, CELL - 1);
    }
  }

  // 中缝
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(CELL * 4, 0);
  ctx.lineTo(CELL * 4, BATTLE_H);
  ctx.stroke();

  // 单位（阵亡单位在死亡动画播放期间保留）
  const now = opts.now || performance.now();
  for (const u of units) {
    if (!u.alive) {
      const deadAt = opts.deathAt ? opts.deathAt[u.uid] : undefined;
      if (deadAt == null || now - deadAt > 1050) continue;
    }
    drawUnit(ctx, u, opts);
  }

  // 远程投射物
  if (opts.projectiles && opts.projectiles.length) drawProjectiles(ctx, opts.projectiles, now);

  // 飘字
  if (opts.floats) {
    for (const f of opts.floats) {
      const a = clamp(f.life / f.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = `bold ${f.crit ? 22 : 17}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - (1 - a) * 26);
      ctx.globalAlpha = 1;
    }
  }
}

/** 布阵界面：战场格子 + 双方单位 + 可放置格/选中高亮 */
function drawFormation(ctx, teamA, teamB, opts) {
  opts = opts || {};
  ctx.clearRect(0, 0, BATTLE_W, BATTLE_H);

  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const inA = x <= 2, inB = x >= 5;
      const hover = opts.hoverCell && opts.hoverCell.x === x && opts.hoverCell.y === y;
      ctx.fillStyle = hover && inA ? 'rgba(255,215,106,0.16)'
        : inA ? 'rgba(74,208,160,0.10)'
          : inB ? 'rgba(217,101,74,0.07)' : 'rgba(255,255,255,0.02)';
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.strokeRect(x * CELL + 0.5, y * CELL + 0.5, CELL - 1, CELL - 1);
    }
  }

  // 己方部署区边框
  ctx.strokeStyle = 'rgba(74,208,160,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, CELL * 3 - 2, BATTLE_H - 2);

  // 中缝
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(CELL * 4, 0);
  ctx.lineTo(CELL * 4, BATTLE_H);
  ctx.stroke();

  for (const u of teamA.concat(teamB)) {
    if (u.alive) drawUnit(ctx, u, opts);
  }
}

function drawUnit(ctx, u, opts) {
  const now = opts.now || performance.now();
  const cx = u.x * CELL + CELL / 2;
  const cy = u.y * CELL + CELL / 2;
  const r = u.kind === 'hero' ? 22 : 17;
  const feetY = cy + r * 0.72;

  const base = u.side === 'A' ? '#3fa87c' : '#c2583f';
  const clsC = CLASS_COLOR[u.cls] || '#888';

  // 布阵选中
  if (opts.selUid === u.uid) {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // 受击提示
  if (opts.hitUid === u.uid) {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,90,60,0.28)';
    ctx.fill();
  }

  // 地面阴影 + 职业色站圈
  ctx.beginPath();
  ctx.ellipse(cx, feetY, r * 0.92, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, feetY, r * 0.82, r * 0.26, 0, 0, Math.PI * 2);
  ctx.strokeStyle = clsC;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 动画状态：阵亡 > 受击 > 攻击 > 待机
  let anim = 'idle';
  let animTime = now;
  if (!u.alive) {
    anim = 'death';
    const dAt = opts.deathAt ? opts.deathAt[u.uid] : undefined;
    animTime = Math.max(0, now - (dAt == null ? now : dAt));
  } else if (opts.hitUid === u.uid) {
    anim = 'hurt';
  } else if (opts.attackUntil && opts.attackUntil[u.uid] > now) {
    anim = 'attack';
  }

  const alpha = u.alive ? 1
    : animTime > 620 ? clamp(1 - (animTime - 620) / 420, 0, 1) : 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  const sid = unitSpriteId(u);
  const sprDef = SPRITE_DEFS[sid];
  const drawn = drawSprite(ctx, sid, anim, animTime,
    cx, feetY + 1, (u.kind === 'hero' ? 54 : 42) * ((sprDef && sprDef.size) || 1), u.side === 'B');
  if (!drawn) {
    // 素材未就绪时的占位图形
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = base;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = clsC;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${u.kind === 'hero' ? 15 : 12}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(u.kind === 'hero' ? u.name.slice(0, 1) : CLASS_ICON[u.cls], cx, cy + 1);
  }
  ctx.restore();

  // 职业徽标
  if (alpha > 0.35) {
    ctx.beginPath();
    ctx.arc(cx - r, cy - r, 7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(9,14,19,0.85)';
    ctx.fill();
    ctx.strokeStyle = clsC;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = clsC;
    ctx.font = 'bold 9px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(CLASS_ICON[u.cls] || u.cls.slice(0, 1), cx - r, cy - r + 0.5);
  }

  // 精英标记
  if (u.tier === 'elite' && u.alive) {
    ctx.beginPath();
    ctx.arc(cx + r - 3, cy - r + 3, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#e8b33a';
    ctx.fill();
  }

  // 血条
  if (u.alive) {
    const bw = r * 2 + 4, bh = 5;
    const bx = cx - bw / 2, by = feetY + 5;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx, by, bw, bh);
    const pct = clamp(u.hp / u.maxHp, 0, 1);
    ctx.fillStyle = u.side === 'A' ? '#4ad0a0' : '#e07050';
    ctx.fillRect(bx, by, bw * pct, bh);
  }
}
