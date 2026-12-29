// 상세 보고서 쪽 채우기 검사 — "빈칸 없이 꽉 차게, 위아래가 깨지지 않게" (2026-12-29 대표님 원칙)
//
// 모든 표본에서 ① 마지막 쪽까지 바닥에 닿고 ② 덩어리 사이가 휑하게 벌어지지 않고
// ③ 상자·표 밖으로 삐져나온 것이 없어야 한다. 덩어리는 쪽마다 따로 그리므로 잘릴 수 없다.
import { describe, it, expect, beforeAll } from "vitest";
import path from "node:path";
import fs from "node:fs";
import { registerLocalPretendardFonts, ensureDirSync } from "./fixtures/renderPdfLocal";
import { buildReportCases, type ReportCase } from "./fixtures/reportCases";
import { checkPages, renderWithLayout } from "./fixtures/layoutCheck";

const OUT_DIR = path.resolve(__dirname, "../../../tmp/report-check");
const PAGE_H = 841.89;

describe("상세 보고서 — 모든 쪽이 꽉 차고 깨지지 않는다", () => {
  let cases: ReportCase[] = [];
  let skip = "";
  beforeAll(async () => {
    const font = await registerLocalPretendardFonts();
    if (!font.ok) skip = font.reason ?? "폰트 없음";
    else cases = await buildReportCases();
  }, 30000);

  it("표본 전부", async (ctx) => {
    if (skip) {
      console.warn(`[reportLayout] ${skip} — 건너뜀`);
      ctx.skip();
      return;
    }
    const { createReportDocument } = await import("@/components/report/ReportDocument");
    ensureDirSync(OUT_DIR);
    const problems: string[] = [];
    for (const c of cases) {
      const { buf, pages } = await renderWithLayout(await createReportDocument({ input: c.input, analysis: c.analysis }));
      fs.writeFileSync(path.join(OUT_DIR, `case-${c.name}.pdf`), buf);
      expect(pages.length, c.name).toBeGreaterThan(4);
      const found = checkPages(pages, { bottomOf: (i) => PAGE_H - (i === 0 ? 26 : 37) });
      problems.push(...found.map((f) => `[${c.name} ${pages.length}쪽] ${f}`));
    }
    expect(problems, problems.join("\n")).toEqual([]);
  }, 60000);
});
