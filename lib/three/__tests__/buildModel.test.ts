import { describe, expect, it } from "vitest";
import { applyForm, blocksView, buildSteps, floorOutlines, parkingSlots, splitForParking, stepProgress, windowPanes } from "../buildModel";
import { polygonArea, type Pt } from "@/lib/geo/parcel";

const box: Pt[] = [[-10, -8], [10, -8], [10, 8], [-10, 8]];
const plan = {
  lotSqm: 450, heightM: 7, aboveGroundSumSqm: 500,
  floors: [1, 2].map((f) => ({ floor: f, areaSqm: f === 1 ? 300 : 200, portion: 1, storyHeightM: 3.5, topM: f * 3.5, legalSetbackM: 0 })),
  basement: { levels: [{ level: 1, areaSqm: 380 }, { level: 2, areaSqm: 380 }], totalSqm: 760, levelCapacitySqm: 380, note: "" },
};
describe("3D 빌드 계산", () => {
  it("대지 → 터파기 → 깊은 지하부터 → 1층부터 → 완성", () => {
    const s = buildSteps(plan);
    expect(s.map((x) => x.label)).toEqual(["대지", "터파기", "지하 2층", "지하 1층", "1층", "2층", "완성"]);
    expect(s[5].detail).toContain("여기까지 500㎡");
    expect(buildSteps({ ...plan, basement: { ...plan.basement, levels: [] } }).map((x) => x.label)).toEqual(["대지", "1층", "2층", "완성"]);
    expect([stepProgress(2, 3), stepProgress(2.5, 3), stepProgress(9, 3)]).toEqual([0, 0.5, 1]);
  });
  it("창은 벽 바깥쪽에 붙고 도는 방향과 상관없다", () => {
    for (const p of [box, [...box].reverse()]) {
      const w = windowPanes(p, 3.5, "grid", false);
      expect(w.length).toBeGreaterThan(30);
      // 창의 앞면(회전각)이 건물 바깥을 본다
      expect(w.every((x) => x.x * Math.sin(x.rotY) + x.z * Math.cos(x.rotY) > 0)).toBe(true);
      expect(w.every((x) => Math.abs(Math.abs(x.x) - 10.05) < 1e-6 || Math.abs(Math.abs(x.z) - 8.05) < 1e-6)).toBe(true);
    }
  });
  it("1층 주차 부분의 면적이 요청한 면적과 같다", () => {
    const { parking, indoor } = splitForParking(box, 100);
    expect(polygonArea(parking)).toBeCloseTo(100, 3);
    expect(polygonArea(indoor)).toBeCloseTo(220, 3);
    expect(splitForParking(box, 999).indoor).toEqual([]);
  });
  it("주차칸은 도형 안에만, 넘치게 그리지 않는다", () => {
    const s = parkingSlots(box, 200);
    expect(s.length).toBe(7);
    expect(s.every((c) => Math.abs(c.x) <= 8.7 && Math.abs(c.z) <= 5.25)).toBe(true);
    expect(parkingSlots(box, 3)).toHaveLength(3);
  });
  it("시야를 가리는 이웃 건물", () => {
    expect(blocksView([0, 20, 100], [0, 10, 0], 10, { x: 0, z: 50, r: 8, h: 40 })).toBe(true);
    expect(blocksView([0, 20, 100], [0, 10, 0], 10, { x: 0, z: -50, r: 8, h: 40 })).toBe(false);
    expect(blocksView([0, 90, 100], [0, 10, 0], 10, { x: 0, z: 50, r: 8, h: 12 })).toBe(false);
  });
  it("스타일 3가지 — 면적은 같고, 대지를 벗어나거나 북쪽으로 다가가지 않는다", () => {
    const lot: Pt[] = [[-14, -11], [14, -11], [14, 11], [-14, 11]];
    const base = floorOutlines(box, 11, [3.5, 7, 10.5, 14].map((topM, i) => ({ topM, portion: i === 3 ? 0.5 : 1 })), (h) => (h > 10 ? 5 : 1.5));
    expect(base).toHaveLength(4);
    for (const form of ["basic", "curve", "step"] as const) {
      const f = applyForm(base, form, lot);
      f.forEach((p, i) => {
        expect(polygonArea(p)).toBeCloseTo(polygonArea(base[i]), 6);
        expect(Math.max(...p.map((q) => q[1]))).toBeLessThanOrEqual(Math.max(...base[i].map((q) => q[1])) + 1e-9);
        expect(p.every((q) => Math.abs(q[0]) <= 14 && Math.abs(q[1]) <= 11)).toBe(true);
      });
    }
    expect(applyForm(base, "step", lot)[1]).not.toEqual(base[1]);
  });
});
