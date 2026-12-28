import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { todayYmd } from "@/lib/calc/sunlight";

describe("오늘 날짜는 한국시간", () => {
  it("밤 0시~아침 9시에도 전날로 찍히지 않는다", () => {
    expect(todayYmd(new Date("2026-12-28T14:59:59Z"))).toBe("2026-12-28"); // 23:59:59
    expect(todayYmd(new Date("2026-12-28T15:00:00Z"))).toBe("2026-12-29"); // 00:00
    expect(todayYmd(new Date("2026-12-28T23:59:59Z"))).toBe("2026-12-29"); // 08:59:59
    expect(todayYmd(new Date("2026-12-31T15:00:00Z"))).toBe("2027-01-01");
  });

  it("세계 표준시로 오늘 날짜를 만드는 코드가 없다", () => {
    const bad = ["app", "components", "lib", "store"].flatMap((dir) =>
      readdirSync(dir, { recursive: true, encoding: "utf8" })
        .filter((f) => /\.tsx?$/.test(f) && !f.includes("__tests__"))
        .map((f) => join(dir, f))
        .filter((f) =>
          /new Date\(\)\.toISOString\(\)\.(slice\(0, ?10\)|split\()/.test(readFileSync(f, "utf8")),
        ),
    );
    expect(bad).toEqual([]);
  });
});
