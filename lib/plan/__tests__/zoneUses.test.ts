import { describe, expect, it } from "vitest";
import { ZONES } from "@/lib/zones";
import { useIn, usesOf, useWarnings, ZONE_USES } from "@/lib/plan/zoneUses";

describe("용도지역별 지을 수 있는 용도 (국토계획법 시행령 별표 2~22)", () => {
  it("21개 용도지역이 모두 있고 별표가 겹치지 않는다", () => {
    expect(Object.keys(ZONE_USES).sort()).toEqual(Object.keys(ZONES).sort());
    expect(new Set(Object.values(ZONE_USES).map((z) => z.annex)).size).toBe(21);
  });
  it("별표에서 직접 읽은 값", () => {
    expect(useIn("ilsang", "업무").verdict).toBe("ok");
    expect(useIn("1il", "공동주택").verdict).toBe("no"); // 아파트 제외
    expect(useIn("1il", "업무").verdict).toBe("no"); // 업무시설 중 오피스텔만
    expect(useIn("2il", "종교").verdict).toBe("ok");
    expect(useIn("junju", "위락").verdict).toBe("no");
    expect(useIn("yutong", "의료").verdict).toBe("no");
    expect(useIn("gyehoek", "업무").verdict).toBe("no");
  });
  it("되는 것부터 놓고, 면적·층수 한도를 알린다", () => {
    expect(usesOf("ilsang")[0].verdict).toBe("ok");
    const p = { aboveGroundSumSqm: 3000, floorCount: 6 };
    expect(useWarnings("2il", "업무", p)).toHaveLength(1); // 3,000㎡ 미만
    expect(useWarnings("3il", "업무", p)).toHaveLength(0); // 3,000㎡ 이하
    expect(useWarnings("1il", "다세대연립", p)[0]).toContain("4층 이하");
    expect(useWarnings("ilsang", "업무", p)).toEqual([]);
  });
});
