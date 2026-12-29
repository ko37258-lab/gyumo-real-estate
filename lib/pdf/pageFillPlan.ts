// 보고서 쪽 나누기 — "빈칸 없이 꽉 차게, 위아래가 깨지지 않게" (2026-12-29 대표님 원칙)
//
// 덩어리(제목+표, 그림, 상자…)의 실제 높이를 먼저 잰 뒤 쪽을 나눈다.
//  · 덩어리는 절대 쪽 경계에서 잘리지 않는다.
//  · 빈자리가 한 쪽에 몰리지 않게 모든 쪽(마지막 쪽 포함)의 남는 높이를 고르게 나눈다.
//  · 남는 높이는 그림·막대·표 줄·상자 여백이 나눠 가져 바닥까지 찬다.
// 여기는 숫자 계산만 한다(react-pdf 무관) — 그리는 쪽은 pageFill.tsx.

export interface FillItem {
  /** 자연 높이(pt) */
  height: number;
  /** 보기 좋게 더 커질 수 있는 높이(pt). 정말 남을 때는 MAX_RATIO 배까지 커진다 */
  stretch: number;
  /** 앞 덩어리와의 기본 간격(pt) — 쪽 맨 위에서는 0 */
  gap: number;
}

export interface FilledItem {
  index: number;
  /** 늘어난 높이 */
  extra: number;
  /** 앞 덩어리와의 최종 간격 */
  gap: number;
}

/** 간격 하나가 기본값에서 더 벌어져도 어색하지 않은 한도 */
const GAP_STRETCH = 9;
/** 여유를 다 쓰고도 남으면 덩어리를 이 배수까지 더 키운다 — 간격만 휑하게 벌어지는 것보다 낫다 */
const MAX_RATIO = 1.8;

function pageStats(items: FillItem[], from: number, to: number) {
  let content = 0;
  let cap = 0;
  for (let i = from; i <= to; i++) {
    content += items[i].height + (i > from ? items[i].gap : 0);
    cap += items[i].stretch + (i > from ? GAP_STRETCH : 0);
  }
  return { content, cap };
}

/** 한 쪽 안에서 남는 높이를 덩어리와 간격에 나눈다. */
export function fillPage(items: FillItem[], from: number, to: number, bodyHeight: number, maxRatio = MAX_RATIO): FilledItem[] {
  const { content, cap } = pageStats(items, from, to);
  const slack = Math.max(0, bodyHeight - content);
  const gaps = to - from;
  const ratio = cap > 0 ? Math.min(maxRatio, slack / cap) : 0;
  // 간격은 MAX_RATIO 까지만 벌어진다 — 그 위로는 덩어리만 커진다(한장 보고서)
  const gapExtra = GAP_STRETCH * Math.min(ratio, MAX_RATIO);
  const stretch = cap - GAP_STRETCH * gaps;
  const blockRatio = ratio > MAX_RATIO && stretch > 0 ? Math.min(maxRatio, (slack - gapExtra * gaps) / stretch) : ratio;
  const rest = Math.max(0, slack - gapExtra * gaps - stretch * blockRatio);
  const out: FilledItem[] = [];
  for (let i = from; i <= to; i++) {
    out.push({
      index: i,
      extra: items[i].stretch * blockRatio + (gaps === 0 ? rest : 0),
      gap: i === from ? 0 : items[i].gap + gapExtra + rest / gaps,
    });
  }
  return out;
}

/**
 * 쪽 나누기 — 늘어날 여유 대비 남는 높이(slack/cap)의 제곱합이 가장 작은 나눔을 고른다.
 * 한 쪽보다 큰 덩어리는 혼자 한 쪽을 쓴다(그리는 쪽에서 넘겨 그림).
 */
export function planPages(items: FillItem[], bodyHeight: number, maxRatio = MAX_RATIO): FilledItem[][] {
  const n = items.length;
  const best = new Array<number>(n + 1).fill(Infinity);
  const cut = new Array<number>(n + 1).fill(0);
  best[0] = 0;
  for (let end = 1; end <= n; end++) {
    for (let start = end; start >= 1; start--) {
      const { content, cap } = pageStats(items, start - 1, end - 1);
      const slack = bodyHeight - content;
      if (slack < 0 && start !== end) break;
      let cost = 0.05; // 같은 값이면 쪽수가 적은 쪽
      if (slack > 0) {
        cost += (slack / (cap + 1)) ** 2;
        const over = slack - cap;
        if (over > 0) cost += 10 + (over / 40) ** 2;
      }
      if (best[start - 1] + cost < best[end]) {
        best[end] = best[start - 1] + cost;
        cut[end] = start - 1;
      }
    }
  }
  const pages: FilledItem[][] = [];
  for (let end = n; end > 0; end = cut[end]) pages.unshift(fillPage(items, cut[end], end - 1, bodyHeight, maxRatio));
  return pages;
}

/** 긴 표를 쪽에 나눠 담을 수 있게 줄 묶음으로 쪼갠다 — 마지막 묶음이 1~2줄만 남지 않게 고르게. */
export function chunkRows<T>(rows: T[], max: number): T[][] {
  if (rows.length <= max) return [rows];
  const parts = Math.ceil(rows.length / max);
  const out: T[][] = [];
  let at = 0;
  for (let i = 0; i < parts; i++) {
    const size = Math.ceil((rows.length - at) / (parts - i));
    out.push(rows.slice(at, at + size));
    at += size;
  }
  return out;
}
