// 🏗️ 3D 빌드 — 「땅 → 터파기 → 지하 → 층층이 → 완성」 순서와, 층마다 창문·주차 자리를 어디에 놓을지 계산한다.
//   화면(three)과 떼어 둔 순수 계산. 면적·층수·높이는 여기서 만들지 않고 computePlan(단일 계산원) 값을 그대로 받는다.

import type { PlanResult } from "@/lib/plan/computePlan";
import type { FacadeStyle } from "@/lib/building-use";
import { clipPolygonBelowY, pointInPolygon, polygonArea, polygonBounds, scalePolygon, type Pt } from "@/lib/geo/parcel";

/** 지하 한 층 높이 — 그림용 가정(계산에 쓰지 않는다) */
export const BASEMENT_DRAW_H = 3.3;

export type BuildStep =
  | { kind: "lot"; label: string; detail: string }
  | { kind: "dig"; label: string; detail: string }
  | { kind: "basement"; level: number; label: string; detail: string }
  | { kind: "floor"; floor: number; label: string; detail: string }
  | { kind: "done"; label: string; detail: string };

const sqm = (v: number) => `${Math.round(v).toLocaleString("ko-KR")}㎡`;

/** 짓는 순서. t 가 j 일 때 steps[j] 까지 다 지어진 상태다. */
export function buildSteps(plan: Pick<PlanResult, "lotSqm" | "floors" | "basement" | "heightM" | "aboveGroundSumSqm">): BuildStep[] {
  const B = plan.basement.levels.length;
  const steps: BuildStep[] = [{ kind: "lot", label: "대지", detail: `대지면적 ${sqm(plan.lotSqm)}` }];
  if (B > 0) {
    steps.push({ kind: "dig", label: "터파기", detail: `지하 ${B}개 층이 들어갈 자리` });
    for (let k = B; k >= 1; k--) {
      steps.push({ kind: "basement", level: k, label: `지하 ${k}층`, detail: `바닥 ${sqm(plan.basement.levels[k - 1].areaSqm)} (가정)` });
    }
  }
  let sum = 0;
  for (const f of plan.floors) {
    sum += f.areaSqm;
    steps.push({ kind: "floor", floor: f.floor, label: `${f.floor}층`, detail: `바닥 ${sqm(f.areaSqm)} · 여기까지 ${sqm(sum)} · 높이 ${f.topM.toFixed(1)}m` });
  }
  steps.push({ kind: "done", label: "완성", detail: `지상 ${plan.floors.length}층${B ? ` · 지하 ${B}층` : ""} · 지상 합계 ${sqm(plan.aboveGroundSumSqm)} · 높이 ${plan.heightM.toFixed(1)}m` });
  return steps;
}
/** j 번째 단계가 얼마나 지어졌나(0~1) */
export const stepProgress = (t: number, j: number) => Math.min(1, Math.max(0, t - (j - 1)));

export interface Pane { x: number; z: number; y: number; w: number; h: number; rotY: number }

function signedArea(pts: Pt[]) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length]; s += a * d - c * b; }
  return s / 2;
}
/** 외벽 선마다 용도에 맞는 창을 늘어놓는다. y 는 그 층 바닥에서의 높이, 좌표는 씬(x=동, z=-북). */
export function windowPanes(ring: Pt[], floorH: number, style: FacadeStyle, isFirst: boolean): Pane[] {
  if (ring.length < 3 || floorH < 2.2) return [];
  const pts = signedArea(ring) > 0 ? ring : [...ring].reverse(); // 창의 앞면이 늘 바깥을 보게 도는 방향을 맞춘다
  const spec =
    style === "grid" ? { bay: 1.6, w: 1.46, h: floorH - 0.75, y: (floorH + 0.35) / 2 }
    : style === "storefront" ? (isFirst ? { bay: 3, w: 2.8, h: floorH - 0.9, y: (floorH - 0.5) / 2 } : { bay: 2.7, w: 1.9, h: Math.min(1.8, floorH - 1.3), y: floorH / 2 + 0.1 })
    : style === "band" ? { bay: 0, w: 0, h: Math.min(1.7, floorH - 1.4), y: floorH / 2 + 0.1 }
    : style === "sparse" ? { bay: 5, w: 2.6, h: 0.95, y: floorH - 1.25 }
    : { bay: 3, w: 1.8, h: Math.min(1.55, floorH - 1.3), y: floorH / 2 + 0.15 };
  const out: Pane[] = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < (style === "band" ? 0.25 : 1.6)) continue;
    const ux = (bx - ax) / len, uy = (by - ay) / len;
    const nx = uy, ny = -ux; // 바깥 방향
    const n = spec.bay > 0 ? Math.max(1, Math.floor((len - 0.4) / spec.bay)) : 1;
    const step = spec.bay > 0 ? (len - 0.4) / n : len;
    const w = spec.bay > 0 ? Math.min(step - 0.12, spec.w * (step / spec.bay)) : len + 0.04; // 띠창은 모서리까지 이어진다
    if (w < 0.25) continue;
    for (let k = 0; k < n; k++) {
      const d = (spec.bay > 0 ? 0.2 : 0) + step * (k + 0.5);
      const px = ax + ux * d + nx * 0.05, py = ay + uy * d + ny * 0.05;
      out.push({ x: px, z: -py, y: spec.y, w, h: spec.h, rotY: Math.atan2(uy, ux) });
    }
  }
  return out;
}

const flipY = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [x, -y]);
/** 1층을 남쪽 주차 부분과 북쪽 실내 부분으로 나눈다 — 주차 부분 면적이 parkingSqm 이 되게 자른다 */
export function splitForParking(pts: Pt[], parkingSqm: number): { parking: Pt[]; indoor: Pt[] } {
  const total = polygonArea(pts);
  if (parkingSqm <= 0) return { parking: [], indoor: pts };
  if (parkingSqm >= total * 0.995) return { parking: pts, indoor: [] };
  const b = polygonBounds(pts);
  let lo = b.minY, hi = b.maxY;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (polygonArea(clipPolygonBelowY(pts, m)) < parkingSqm) lo = m; else hi = m;
  }
  const cut = (lo + hi) / 2;
  return { parking: clipPolygonBelowY(pts, cut), indoor: flipY(clipPolygonBelowY(flipY(pts), -cut)) };
}

/** 주차칸(2.6×5.5m)을 도형 안에 줄지어 놓는다. 두 줄마다 차로 6m. 네 모서리가 모두 안에 드는 칸만. */
export function parkingSlots(pts: Pt[], max: number): { x: number; z: number; flip: boolean }[] {
  if (pts.length < 3 || max <= 0) return [];
  const b = polygonBounds(pts), out: { x: number; z: number; flip: boolean }[] = [];
  let y = b.minY + 0.3, row = 0;
  while (y + 5.5 <= b.maxY && out.length < max) {
    for (let x = b.minX + 0.3; x + 2.6 <= b.maxX && out.length < max; x += 2.6) {
      const ok = ([[x, y], [x + 2.6, y], [x, y + 5.5], [x + 2.6, y + 5.5]] as Pt[]).every((p) => pointInPolygon(p, pts));
      if (ok) out.push({ x: x + 1.3, z: -(y + 2.75), flip: row % 2 === 1 });
    }
    y += row % 2 === 0 ? 5.5 + 6 : 5.5;
    row++;
  }
  return out;
}

/** 필로티 기둥 — 약 6m 간격으로 안쪽에 */
export function pilotiColumns(pts: Pt[]): Pt[] {
  if (pts.length < 3) return [];
  const out: Pt[] = [];
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1.5) continue;
    const n = Math.max(1, Math.round(len / 6));
    for (let k = 0; k < n; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n, y = a[1] + ((b[1] - a[1]) * k) / n, d = Math.hypot(cx - x, cy - y) || 1;
      out.push([x + ((cx - x) / d) * 0.45, y + ((cy - y) / d) * 0.45]);
    }
  }
  return out;
}

/** 카메라와 건물 사이를 막는 이웃 건물인가 — 평면 거리와 높이로 어림한다 */
export function blocksView(cam: [number, number, number], target: [number, number, number], targetR: number, b: { x: number; z: number; r: number; h: number }): boolean {
  const dx = target[0] - cam[0], dz = target[2] - cam[2], L2 = dx * dx + dz * dz;
  if (Math.hypot(b.x - cam[0], b.z - cam[2]) < b.r + 4 && cam[1] < b.h + 4) return true; // 카메라가 건물 안·바로 앞
  if (L2 < 1) return false;
  const k = ((b.x - cam[0]) * dx + (b.z - cam[2]) * dz) / L2;
  if (k <= 0 || k >= 1) return false;
  const off = Math.hypot(cam[0] + dx * k - b.x, cam[2] + dz * k - b.z);
  if (off > b.r + targetR * k) return false;
  const far = Math.min(1, k + b.r / Math.sqrt(L2)); // 건물 뒤쪽 끝 — 거기서 시선이 가장 낮다
  const lowest = cam[1] * (1 - far); // 건물 밑동을 보는 시선의 높이
  return lowest < b.h;
}

/* ───────── 스타일 3가지 ─────────
   층수·면적·높이는 셋 다 같다(규모검토 계산 그대로). 바뀌는 것은 모양과 마감뿐이다. */
export type FormKey = "basic" | "curve" | "step";
export const FORM_KEYS: FormKey[] = ["basic", "curve", "step"];

/** 모서리를 둥글린다. 꼭짓점마다 반지름 r 만큼 물러난 두 점을 곡선으로 잇는다 */
export function roundCorners(pts: Pt[], r: number, seg = 5): Pt[] {
  const n = pts.length, out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[(i + n - 1) % n], c = pts[i], q = pts[(i + 1) % n];
    const lp = Math.hypot(p[0] - c[0], p[1] - c[1]), lq = Math.hypot(q[0] - c[0], q[1] - c[1]);
    const d = Math.min(r, lp * 0.45, lq * 0.45);
    if (d < 0.05) { out.push(c); continue; }
    const a: Pt = [c[0] + ((p[0] - c[0]) / lp) * d, c[1] + ((p[1] - c[1]) / lp) * d];
    const b: Pt = [c[0] + ((q[0] - c[0]) / lq) * d, c[1] + ((q[1] - c[1]) / lq) * d];
    for (let k = 0; k <= seg; k++) {
      const t = k / seg, u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
    }
  }
  return out;
}
const inside = (pts: Pt[], lot: Pt[]) => pts.every((p) => pointInPolygon(p, lot));
/** 층마다의 외곽선에 스타일을 입힌다. 면적은 그대로, 대지 밖으로 나가지 않고, 북쪽으로 더 가까워지지 않는다(일조). */
export function applyForm(floors: Pt[][], form: FormKey, lot: Pt[]): Pt[][] {
  if (form === "basic" || !floors.length) return floors;
  if (form === "curve") {
    return floors.map((pts) => {
      for (const r of [5, 3.5, 2.5, 1.5]) {
        const c = roundCorners(pts, r), k = polygonArea(pts) / polygonArea(c);
        const cx = c.reduce((s, p) => s + p[0], 0) / c.length;
        const w = c.map(([x, y]): Pt => [cx + (x - cx) * k, y]); // 깎인 만큼 동서로만 넓힌다
        if (inside(w, lot)) return w;
      }
      return pts;
    });
  }
  const per = floors.length <= 6 ? 1 : floors.length <= 12 ? 2 : 3;
  const shift = (pts: Pt[], d: number) => pts.map(([x, y]): Pt => [x + d, y]);
  const d = [2, 1.6, 1.2, 0.8, 0.4].find((v) => floors.every((f) => inside(shift(f, v), lot) && inside(shift(f, -v), lot))) ?? 0;
  return floors.map((pts, i) => (i === 0 || d === 0 ? pts : shift(pts, Math.floor((i - 1) / per) % 2 === 0 ? d : -d)));
}
/** 층별 외곽선 — 건축면적 도형에서 정북 이격만큼 잘라내고, 최상층 부분층은 비율만큼 줄인다 */
export function floorOutlines(fp: Pt[], northY: number, floors: { topM: number; portion: number }[], setback: ((topM: number) => number) | null): Pt[][] {
  const out: Pt[][] = [];
  for (const f of floors) {
    const c = setback ? clipPolygonBelowY(fp, northY - setback(f.topM)) : fp;
    if (c.length < 3) break;
    out.push(f.portion < 0.999 ? scalePolygon(c, Math.sqrt(f.portion)) : c);
  }
  return out;
}

/** 폴리곤에서 가장 남쪽 외벽선(중점 y 최소) — 중점·바깥 법선·씬 Y회전각.
 *  비정형 필지는 바운딩박스 모서리가 건물 밖일 수 있어, 라벨은 실제 외벽선에 붙인다. */
export function southEdge(pts: Pt[]): { mid: Pt; nx: number; ny: number; rotY: number } | null {
  if (pts.length < 3) return null;
  let cx = 0;
  let cy = 0;
  for (const [x, y] of pts) {
    cx += x;
    cy += y;
  }
  cx /= pts.length;
  cy /= pts.length;
  let best: { mid: Pt; nx: number; ny: number; rotY: number } | null = null;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 2) continue;
    const mid: Pt = [(x1 + x2) / 2, (y1 + y2) / 2];
    let nx = (y2 - y1) / len;
    let ny = -(x2 - x1) / len;
    if (nx * (mid[0] - cx) + ny * (mid[1] - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    if (ny > -0.3) continue; // 남향(바깥 법선이 남쪽)인 벽만
    if (!best || mid[1] < best.mid[1]) best = { mid, nx, ny, rotY: Math.atan2(nx, -ny) };
  }
  return best;
}
