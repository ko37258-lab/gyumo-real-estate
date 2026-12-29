// 이행강제금·아파트 일조 보고서 — 모든 쪽이 꽉 차고 깨지지 않는다 (상세 보고서와 같은 기준)
import { describe, it, expect } from "vitest";
import path from "node:path";
import fs from "node:fs";
import type { ReactElement } from "react";
import { DEFAULT_BRAND } from "@/lib/branding/defaults";
import type { AptSunReportInput } from "@/components/report/AptSunlightDocument";
import type { FineReportInput } from "@/components/report/EnforcementFineDocument";
import { registerLocalPretendardFonts, ensureDirSync } from "./fixtures/renderPdfLocal";
import { checkPages, renderWithLayout } from "./fixtures/layoutCheck";
import { buildGrayPngDataUrl } from "./fixtures/grayPng";

const OUT_DIR = path.resolve(__dirname, "../../../tmp/report-check");

async function check(name: string, doc: ReactElement): Promise<string[]> {
  const { buf, pages } = await renderWithLayout(doc);
  ensureDirSync(OUT_DIR);
  fs.writeFileSync(path.join(OUT_DIR, `short-${name}.pdf`), buf);
  return checkPages(pages, { bottomOf: () => 841.89 - 35, nested: true }).map((p) => `[${name} ${pages.length}쪽] ${p}`);
}

const fine = (steps: number, warnings: number): FineReportInput => ({
  address: "서울특별시 강남구 역삼동 825-3",
  reviewDate: "2026-12-29",
  conditions: [
    ["위반 유형", "용적률 초과 — 건축법 제80조①1호"],
    ["시가표준액 · 위반면적", "1㎡당 800,000원 × 위반면적 793.4㎡ · 시행령 비율 90%"],
    ["주거용 특례", "해당 없음(비주거)"],
    ["가중 사유", "없음"],
    ["감경 사유", "없음"],
    ["부과 가정", "연 1회 × 3년"],
  ],
  result: {
    type: { label: "용적률 초과" },
    perImposition: 285624000,
    perYear: 285624000,
    total: 856872000,
    timesPerYear: 1,
    years: 3,
    steps: Array.from({ length: steps }, (_, i) => ({ label: `단계 ${i + 1}`, formula: "800,000원 × 50% × 793.4㎡ × 90%", amount: 285624000, basis: "법 제80조①1호" })),
    warnings: Array.from({ length: warnings }, (_, i) => `유의사항 ${i + 1} — 실제 비율과 부과 횟수는 관할 조례에서 확인해야 합니다. 조례가 다르면 금액이 달라집니다.`),
  } as unknown as FineReportInput["result"],
});

const level = (label: string, maxRunH: number) => ({
  label,
  heightM: 10,
  totalH: maxRunH + 0.5,
  maxRunH,
  timeline: Array.from({ length: 25 }, (_, i) => i % 6 !== 0),
  blockers: ["102동(1.25h)", "105동(0.50h)"],
});

const apt = (dongs: number, detailFaces: number, shots = 3): AptSunReportInput => ({
  placeTitle: "래미안대치팰리스1단지아파트",
  address: "서울 강남구 대치동 1027",
  reviewDate: "2026-12-29",
  snapshots: ["동지 09시", "동지 12시", "동지 15시"].slice(0, shots).map((label) => ({ label, dataUrl: buildGrayPngDataUrl(640, 400) })),
  rows: Array.from({ length: dongs }, (_, i) => ({ label: `${101 + i}동`, floors: 20 + (i % 9), maxRunH: i % 5, totalH: (i % 5) + 0.75, grade: i % 5 >= 2 ? "양호(2h 이상)" : "부족", color: "#7cb342" })),
  summary: { pass: 10, total: dongs, avg: 2.4 },
  selection: "국토정보 동별 위치(POI)·건물 이름이 단지명과 일치하는 건물",
  basis: "동지 9~15시 15분 간격 · 1층 창 높이 1.5m",
  detail: detailFaces
    ? {
        label: "101동",
        floors: 25,
        heightM: 75,
        bestFace: 0,
        faces: Array.from({ length: detailFaces }, (_, i) => ({ orientation: ["남", "동", "북", "서"][i % 4], lengthM: 20 + i, levels: [level("1층", 2), level("중간층", 3), level("최상층", 5)] })),
        seasons: [
          { label: "동지", totalH: 2.5, maxRunH: 2 },
          { label: "춘·추분", totalH: 4.5, maxRunH: 4 },
          { label: "하지", totalH: 5, maxRunH: 5 },
        ],
        slots: [],
      }
    : undefined,
});

describe("짧은 보고서 — 모든 쪽이 꽉 차고 깨지지 않는다", () => {
  it("이행강제금·아파트 일조", async (ctx) => {
    const font = await registerLocalPretendardFonts();
    if (!font.ok) {
      console.warn(`[shortReports] ${font.reason} — 건너뜀`);
      ctx.skip();
      return;
    }
    const { createEnforcementFineDocument } = await import("@/components/report/EnforcementFineDocument");
    const { createAptSunlightDocument } = await import("@/components/report/AptSunlightDocument");
    const brand = DEFAULT_BRAND;
    const problems: string[] = [];
    for (const [st, w] of [[1, 0], [3, 2], [5, 5]])
      problems.push(...(await check(`이행강제금-${st}-${w}`, await createEnforcementFineDocument({ input: fine(st, w), brand }))));
    for (const [d, faces, shots] of [[1, 0, 3], [5, 4, 0], [13, 4, 3], [17, 0, 3], [48, 10, 3], [90, 30, 3]])
      problems.push(...(await check(`일조-${d}동-${faces}면`, await createAptSunlightDocument({ input: apt(d, faces, shots), brand }))));
    expect(problems, problems.join("\n")).toEqual([]);
  }, 60000);
});
