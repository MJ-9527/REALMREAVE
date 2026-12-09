"""Create deterministic SVG examples for three node-map generation methods."""
from __future__ import annotations

import math
import random
from pathlib import Path


OUT = Path(__file__).resolve().parent
W, H = 1000, 760
RNG_SEED = 20261103


def distance(a, b):
    ax, ay = (a["x"], a["y"]) if isinstance(a, dict) else a
    bx, by = (b["x"], b["y"]) if isinstance(b, dict) else b
    return math.hypot(ax - bx, ay - by)


def edge(a, b):
    return tuple(sorted((a["id"], b["id"])))


def mst(nodes, rng):
    if len(nodes) < 2:
        return set()
    visited = {nodes[0]["id"]}
    result = set()
    while len(visited) < len(nodes):
        best = None
        for a in nodes:
            if a["id"] in visited:
                continue
            for b in nodes:
                if b["id"] in visited:
                    candidate = (distance(a, b) * rng.uniform(0.88, 1.12), a, b)
                    if best is None or candidate[0] < best[0]:
                        best = candidate
        if best is None:
            break
        _, a, b = best
        result.add(edge(a, b))
        visited.add(a["id"])
    return result


def connect_nearest(nodes, count=1):
    result = set()
    for node in nodes:
        nearest = sorted((distance(node, other), other) for other in nodes if other["id"] != node["id"])
        for _, other in nearest[:count]:
            result.add(edge(node, other))
    return result


def make_node(i, x, y, ring=None):
    return {"id": i, "x": x, "y": y, "ring": ring, "kind": "normal"}


def ring_map():
    rng = random.Random(RNG_SEED)
    nodes, rings = [], []
    center = (500, 380)
    for ring, (count, radius, squash) in enumerate(((6, 82, .90), (12, 168, .84), (23, 286, .80))):
        points = []
        start = (ring + 1) * .49
        for i in range(count):
            angle = start + i * math.tau / count + rng.uniform(-.075, .075)
            rr = radius * rng.uniform(.91, 1.09)
            node = make_node(len(nodes), center[0] + math.cos(angle) * rr,
                             center[1] + math.sin(angle) * rr * squash, ring)
            points.append(node)
            nodes.append(node)
        rings.append(points)

    links = set()
    for ring_nodes in rings:
        links |= mst(ring_nodes, rng)
        candidates = [edge(a, b) for i, a in enumerate(ring_nodes) for b in ring_nodes[i + 1:]
                      if edge(a, b) not in links]
        rng.shuffle(candidates)
        links.update(candidates[:max(1, round(len(ring_nodes) * .10))])
    for inner, outer in zip(rings, rings[1:]):
        for node in outer:
            nearest = min(inner, key=lambda other: distance(node, other))
            links.add(edge(node, nearest))

    for i in (0, 2, 4):
        rings[0][i]["kind"] = "treasure" if i == 0 else "monster"
    for i in (1, 3, 5):
        rings[0][i]["kind"] = "high"
    for i in (1, 5, 8, 10):
        rings[1][i]["kind"] = "monster" if i == 5 else "high"
    for i in (2, 7, 11):
        rings[1][i]["kind"] = "resource"
    for i in (1, 7, 13, 19):
        rings[2][i]["kind"] = "start"
    for i in (4, 16):
        rings[2][i]["kind"] = "exit"
    for i in (0, 3, 6, 9, 12, 15, 18, 21):
        if rings[2][i]["kind"] == "normal":
            rings[2][i]["kind"] = "resource"
    return nodes, links, "ring"


def scatter_map():
    rng = random.Random(RNG_SEED + 21)
    nodes = []
    attempts = 0
    while len(nodes) < 41 and attempts < 50000:
        attempts += 1
        x, y = rng.uniform(100, 900), rng.uniform(135, 625)
        if ((x - 500) / 405) ** 2 + ((y - 380) / 260) ** 2 > 1:
            continue
        candidate = {"x": x, "y": y}
        if any(distance(candidate, n) < 64 for n in nodes):
            continue
        nodes.append(make_node(len(nodes), x, y))
    links = mst(nodes, rng) | connect_nearest(nodes, 1)
    extras = [edge(a, b) for i, a in enumerate(nodes) for b in nodes[i + 1:]
              if edge(a, b) not in links and 95 < distance(a, b) < 220]
    rng.shuffle(extras)
    links.update(extras[:8])
    used = set()
    for target in ((125, 380), (500, 145), (875, 380), (500, 615)):
        candidates = [n for n in nodes if n["id"] not in used]
        node = min(candidates, key=lambda n: (n["x"] - target[0]) ** 2 + (n["y"] - target[1]) ** 2)
        node["kind"] = "start"
        used.add(node["id"])
    for target in ((250, 565), (755, 195)):
        candidates = [n for n in nodes if n["id"] not in used]
        node = min(candidates, key=lambda n: (n["x"] - target[0]) ** 2 + (n["y"] - target[1]) ** 2)
        node["kind"] = "exit"
        used.add(node["id"])
    rest = [n for n in nodes if n["kind"] == "normal"]
    rng.shuffle(rest)
    for node in rest[:3]:
        node["kind"] = "monster"
    for node in rest[3:8]:
        node["kind"] = "high"
    for node in rest[8:16]:
        node["kind"] = "resource"
    return nodes, links, "scatter"


def cluster_map():
    rng = random.Random(RNG_SEED + 42)
    centers = [(275, 275), (500, 215), (725, 310), (630, 505), (360, 500)]
    nodes, groups = [], []
    for cx, cy in centers:
        group = []
        for _ in range(8):
            for _attempt in range(1000):
                angle = rng.random() * math.tau
                radius = min(105, abs(rng.gauss(58, 27)))
                x = max(110, min(890, cx + math.cos(angle) * radius))
                y = max(135, min(620, cy + math.sin(angle) * radius * .78))
                if all(distance({"x": x, "y": y}, n) >= 46 for n in nodes):
                    break
            node = make_node(len(nodes), x, y)
            nodes.append(node)
            group.append(node)
        groups.append(group)
    links = set()
    for group in groups:
        links |= mst(group, rng)
        links |= connect_nearest(group, 2)
    # A short zone backbone with one bypass creates recognizable chokepoints.
    for a, b in ((0, 1), (1, 2), (2, 3), (3, 4), (4, 0), (1, 3)):
        links.add(edge(min(groups[a], key=lambda n: distance(n, centers[b])),
                       min(groups[b], key=lambda n: distance(n, centers[a]))))
    targets = ((105, 300), (500, 130), (895, 330), (630, 625))
    used = set()
    for target in targets:
        candidates = [n for n in nodes if n["id"] not in used]
        node = min(candidates, key=lambda n: (n["x"] - target[0]) ** 2 + (n["y"] - target[1]) ** 2)
        node["kind"] = "start"
        used.add(node["id"])
    for target in ((155, 520), (850, 185)):
        candidates = [n for n in nodes if n["id"] not in used]
        node = min(candidates, key=lambda n: (n["x"] - target[0]) ** 2 + (n["y"] - target[1]) ** 2)
        node["kind"] = "exit"
        used.add(node["id"])
    rest = [n for n in nodes if n["kind"] == "normal"]
    rng.shuffle(rest)
    for node in rest[:4]:
        node["kind"] = "monster"
    for node in rest[4:10]:
        node["kind"] = "high"
    for node in rest[10:18]:
        node["kind"] = "resource"
    return nodes, links, "cluster"


COLORS = {
    "normal": ("#68747f", "·", 10),
    "resource": ("#57c8aa", "+", 14),
    "high": ("#73b8ff", "◆", 15),
    "monster": ("#ff8268", "!", 15),
    "treasure": ("#f6ca69", "★", 18),
    "start": ("#5fe0b0", "S", 17),
    "exit": ("#b8ef83", "E", 17),
}


def svg_text(x, y, text, size, color, weight="400", anchor="start", extra=""):
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-family="Segoe UI, Noto Sans CJK SC, sans-serif" '
            f'font-size="{size}" font-weight="{weight}" text-anchor="{anchor}" fill="{color}" {extra}>{text}</text>')


def draw(nodes, links, mode, title, subtitle, filename):
    by_id = {n["id"]: n for n in nodes}
    parts = [f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<defs>
  <linearGradient id="bg" x2="0" y2="1"><stop stop-color="#19212a"/><stop offset="1" stop-color="#10151b"/></linearGradient>
  <radialGradient id="glow"><stop stop-color="#59482a" stop-opacity=".19"/><stop offset="1" stop-color="#182029" stop-opacity="0"/></radialGradient>
  <filter id="shadow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4"/></filter>
</defs>
<rect width="1000" height="760" rx="24" fill="#131a21"/>
<circle cx="500" cy="380" r="390" fill="url(#glow)"/>
<path d="M38 91H962" stroke="#35414c" stroke-width="1"/>
''']
    parts.append(svg_text(50, 51, title, 25, "#edf1f4", "650"))
    parts.append(svg_text(50, 76, subtitle, 13, "#96a4af"))
    if mode == "ring":
        for rx, ry in ((95, 84), (190, 160), (335, 273)):
            parts.append(f'<ellipse cx="500" cy="380" rx="{rx}" ry="{ry}" fill="none" stroke="#5a6266" stroke-opacity=".21" stroke-dasharray="3 9"/>')
        for label, x in (("核心", 500), ("中层", 500), ("外圈", 500)):
            pass
    elif mode == "scatter":
        parts.append('<ellipse cx="500" cy="380" rx="400" ry="260" fill="#19302d" fill-opacity=".12" stroke="#57c8aa" stroke-opacity=".24" stroke-dasharray="4 10"/>')
        parts.append(svg_text(500, 118, "泊松盘采样区域", 12, "#63867f", anchor="middle"))
    else:
        centers = [(275, 275), (500, 215), (725, 310), (630, 505), (360, 500)]
        for i, (cx, cy) in enumerate(centers):
            parts.append(f'<ellipse cx="{cx}" cy="{cy}" rx="106" ry="82" fill="#36514b" fill-opacity=".075" stroke="#5c8678" stroke-opacity=".22" stroke-dasharray="3 8"/>')
            parts.append(svg_text(cx, cy - 90, f"区域 {i + 1}", 11, "#77948a", anchor="middle"))
    # Links are drawn first so nodes remain legible.
    for a_id, b_id in sorted(links):
        a, b = by_id[a_id], by_id[b_id]
        length = distance(a, b)
        opacity = .30 if length < 160 else .18
        parts.append(f'<path d="M{a["x"]:.1f},{a["y"]:.1f} L{b["x"]:.1f},{b["y"]:.1f}" fill="none" stroke="#a4b2bc" stroke-opacity="{opacity}" stroke-width="1.6" stroke-linecap="round"/>')
    # Node halo and symbol.
    for n in nodes:
        color, symbol, radius = COLORS[n["kind"]]
        x, y = n["x"], n["y"]
        parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{radius + 4}" fill="{color}" opacity=".13" filter="url(#shadow)"/>')
        parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{radius}" fill="#17212a" stroke="{color}" stroke-width="2"/>')
        if symbol != "·":
            parts.append(svg_text(x, y + 5, symbol, 12 if len(symbol) == 1 else 12, color, "700", "middle"))
        else:
            parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="2.7" fill="{color}"/>')
    parts.append('<path d="M38 665H962" stroke="#35414c" stroke-width="1"/>')
    legend = [("start", "出生点"), ("exit", "出口"), ("monster", "怪物"), ("high", "高阶物资"), ("resource", "普通物资"), ("normal", "普通节点")]
    x = 62
    for key, label in legend:
        color, symbol, radius = COLORS[key]
        parts.append(f'<circle cx="{x}" cy="700" r="11" fill="#17212a" stroke="{color}" stroke-width="1.5"/>')
        if symbol != "·":
            parts.append(svg_text(x, 704, symbol, 10, color, "700", "middle"))
        else:
            parts.append(f'<circle cx="{x}" cy="700" r="2" fill="{color}"/>')
        parts.append(svg_text(x + 18, 704, label, 12, "#aab5bd"))
        x += 150
    parts.append(svg_text(950, 735, f"{len(nodes)} nodes · {len(links)} links · seed {RNG_SEED}", 11, "#66737d", anchor="end"))
    parts.append("</svg>")
    (OUT / filename).write_text("\n".join(parts), encoding="utf-8")


def main():
    examples = [
        (ring_map(), "三环分层 + Prim式随机生成树", "贴合当前玩法：入口分散、由外向内搜刮，局部补边形成绕路与岔路。", "01-ring-random-tree.svg"),
        (scatter_map(), "均匀散点 + 连通骨架", "泊松盘控制节点间距，再用最小生成树与近邻补边保证全图连通。", "02-poisson-network.svg"),
        (cluster_map(), "区域簇团 + 通道骨干", "节点先形成资源口袋，再用少数跨区通道连接，路线选择与遭遇点更集中。", "03-clusters-backbone.svg"),
    ]
    for (nodes, links, mode), title, subtitle, filename in examples:
        draw(nodes, links, mode, title, subtitle, filename)


if __name__ == "__main__":
    main()
