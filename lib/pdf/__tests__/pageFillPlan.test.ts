import { describe, it, expect } from "vitest";
import { chunkRows, fillPage, planPages, type FillItem } from "../pageFillPlan";

const item = (height: number, stretch = 20, gap = 10): FillItem => ({ height, stretch, gap });
const total = (items: FillItem[], page: ReturnType<typeof fillPage>) =>
  page.reduce((a, p) => a + items[p.index].height + p.extra + p.gap, 0);

describe("쪽 채우기 계산", () => {
  it("모든 쪽의 높이 합이 본문 높이와 같다 — 빈칸 없음", () => {
    const items = [120, 300, 80, 260, 150, 90, 200, 340, 60].map((h) => item(h));
    const pages = planPages(items, 700);
    for (const p of pages) expect(total(items, p)).toBeCloseTo(700, 6);
    expect(pages.flat().map((p) => p.index)).toEqual(items.map((_, i) => i));
  });

  it("쪽 맨 위 덩어리에는 간격이 없고, 늘어난 높이는 음수가 되지 않는다", () => {
    const pages = planPages([item(400), item(400), item(100)], 700);
    for (const p of pages) {
      expect(p[0].gap).toBe(0);
      expect(p.every((f) => f.extra >= 0 && f.gap >= 0)).toBe(true);
    }
  });

  it("배수 한도가 없으면 간격은 조금만, 나머지는 덩어리가 가져간다(한장 보고서)", () => {
    const items = [item(50), item(50)];
    const page = fillPage(items, 0, 1, 600, Infinity);
    expect(page[1].gap).toBeLessThan(30);
    expect(total(items, page)).toBeCloseTo(600, 6);
  });

  it("긴 표는 마지막 묶음이 한두 줄만 남지 않게 고르게 나눈다", () => {
    const parts = chunkRows(Array.from({ length: 21 }, (_, i) => i), 10);
    expect(parts.map((p) => p.length)).toEqual([7, 7, 7]);
    expect(parts.flat()).toHaveLength(21);
  });
});
