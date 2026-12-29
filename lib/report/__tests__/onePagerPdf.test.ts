// 한장 보고서 — 어떤 자료로 만들어도 정확히 1장이고, 세 열이 모두 바닥까지 찬다.
// 로컬 폰트(outputs/fonts)로 그린다. 폰트가 없으면 통과가 아니라 "건너뜀"으로 남긴다.
import { describe, it, expect } from "vitest";
import path from "node:path";
import fs from "node:fs";
import type { ReportInputs } from "@/lib/ai/types";
import type { FloorTableResult } from "@/lib/report/floorTable";
import { registerLocalPretendardFonts, ensureDirSync } from "./fixtures/renderPdfLocal";
import { checkColumns, renderWithLayout } from "./fixtures/layoutCheck";
import { buildGrayPngDataUrl } from "./fixtures/grayPng";
import { buildReportCases } from "./fixtures/reportCases";

const floorTable: FloorTableResult = {
  rows: [
    ...Array.from({ length: 13 }, (_, i) => ({
      floor: i + 1,
      areaSqm: 236.88,
      portion: 1,
      legalSetbackM: 0,
      note: "업무시설",
    })),
    { floor: 14, areaSqm: 78.17, portion: 0.33, legalSetbackM: 0, note: "업무시설 · 부분층 33%" },
  ],
  basement: [
    { level: 1, areaSqm: 236.88, note: "주차장 — 용적률 산정 연면적 제외, 총연면적에는 포함" },
    { level: 2, areaSqm: 236.88, note: "주차장 — 용적률 산정 연면적 제외, 총연면적에는 포함" },
  ],
  sumGroundSqm: 13 * 236.88 + 78.17,
  precise: false,
};

/** 역삼동 825-3 검증 세트 + 층별표·토지·사업성·전제 전부 채운 "꽉 찬" 케이스 */
function fullInput(): ReportInputs {
  return {
    address: "서울특별시 강남구 역삼동 825-3",
    addressStatus: "fetched",
    reviewDate: "2026-10-05",
    land: {
      address: "서울특별시 강남구 역삼동 825-3",
      pnu: "1168010100108250003",
      fetchedAt: "2026-10-05",
      areaSqm: 394.8,
      jimok: "대",
      publicPricePerSqm: 24_975_203,
      publicPriceYear: 2026,
      roadSide: "세로(가)",
      landShape: "세로장방",
      landHeight: "평지",
      landTrades: {
        sampleCount: 8,
        periodMonths: 12,
        basis: "같은 법정동 · 건축지목",
        medianUnitWon: 26_000_000,
        estimatedPrice: 10_264_800_000,
        jigaTotal: 9_858_212_118,
        ratioToJiga: 1.04,
      },
    },
    scale: {
      landAreaSqm: 394.8,
      landAreaPyeong: 119.4,
      zoneCode: "urban_res3",
      zoneName: "제3종일반주거지역",
      ordinanceSource: "서울특별시 도시계획 조례",
      coverRatio: 60,
      floorRatio: 250,
      roadWidth: 8,
      buildingArea: 236.88,
      legalFloorArea: 987,
      actualFloorArea: 3158.4,
      sunlightLoss: 0,
      parkingPlacement: "mixed",
      parkingSpaces: 32,
      parkingRawSpaces: 31.58,
      groundSpaces: 8,
      basementSpaces: 24,
      groundParkingArea: 240,
      floor1Indoor: 0,
      isReducingFloor1: false,
      parkingUnitArea: 30,
      pilotiMode: true,
      floorCount: 14,
      floorLabel: "지상 14층 (최상층 부분층 33%)",
      heightM: 49,
      totalFloorArea: 4118.4,
      lotAreaSource: "official",
      roadWidthSource: "input",
      parkingRoundingNote: "31.58대 → 32대 (별표1 비고 6)",
      parkingBasisLabel: "업무시설 — 시설면적 100㎡당 1대",
      usageLabel: "업무시설",
      basementLevels: [
        { level: 1, areaSqm: 236.88 },
        { level: 2, areaSqm: 236.88 },
      ],
      floorTable,
      constraints: {
        fetched: true,
        items: [{ label: "지구단위계획구역", effect: "용적률·높이 지침", where: "구청" }],
      },
      alwaysUnverified: [
        { label: "건축선·대지 안의 공지", effect: "건축 가능 영역 축소", where: "건축 조례" },
      ],
    },
    cost: {
      abovePyeong: 955,
      basementPyeong: 290,
      aboveUnit: 800,
      basementPremium: 30,
      aboveCost: 7_640_000_000,
      basementCost: 3_016_000_000,
      parkingCost: 240_000_000,
      softCost: 1_346_000_000,
      farmEnabled: false,
      farmCost: 0,
      forestEnabled: false,
      forestCost: 0,
      devEnabled: false,
      devCharge: 0,
      total: 13_242_000_000,
      totalArea: 1245,
    },
    profit: {
      landPricePerPyeong: 12000,
      landAcquisitionCost: 4.6,
      revenueModel: "sales",
      salesPricePerPyeong: 4000,
      salesRate: 100,
      ltvRatio: 60,
      loanAmountEok: 100,
      annualInterestRate: 6,
      loanPeriodYears: 3,
      repaymentMethod: "bullet",
      projectDurationMonths: 24,
      salesStartMonth: 18,
      landCost: 14_990_000_000,
      buildingCost: 13_242_000_000,
      feesTotal: 0,
      loanInterest: 1_200_000_000,
      totalProjectCost: 29_432_000_000,
      equity: 11_772_000_000,
      loanAmount: 17_660_000_000,
      monthlyLoanPayment: 88_300_000,
      totalRevenue: 38_200_000_000,
      profitBeforeTax: 8_768_000_000,
      tax: 1_928_960_000,
      netProfit: 6_839_040_000,
      roe: 58,
      roic: 29,
      irr: 25,
      breakEvenSalesRate: 77,
      costPerPyeong: 3080,
      marginPerPyeong: 920,
      marginPercent: 23,
      isLoss: false,
      isHighRisk: false,
      verdict: { kind: "ok", title: "민감도(공사비·금리·분양률) 확인 권장", reasons: ["인허가·금융 조건은 별도 확인이 필요합니다."] },
      ltcPct: 60,
    },
  };
}

describe("한장 보고서 PDF — 1장, 세 열 모두 꽉 참", () => {
  it("표본 전부", async (ctx) => {
    const font = await registerLocalPretendardFonts();
    if (!font.ok) {
      console.warn(`[onePagerPdf] ${font.reason} — 건너뜀`);
      ctx.skip();
      return;
    }
    const { createOnePagerDocument } = await import("@/components/report/OnePagerDocument");
    const map = buildGrayPngDataUrl(320, 320);
    const mass = buildGrayPngDataUrl(480, 360);
    const full = fullInput();
    const cases: Array<{ name: string; input: ReportInputs; comment?: string }> = [
      { name: "꽉찬-그림없음", input: full },
      { name: "꽉찬-그림둘", input: { ...full, locationMap: map, visualization3D: mass } },
      {
        name: "꽉찬-실사-의견",
        input: { ...full, locationMap: map, visualization3D: mass, realPhoto: buildGrayPngDataUrl(1600, 900) },
        comment: "역세권 업무지역으로 임차 수요가 있으나 지하 공사비 비중이 높습니다. 지구단위계획 지침을 먼저 확인한 뒤 층수와 주차 배치를 다시 검토하는 것이 좋겠습니다.",
      },
      { name: "그림만", input: { ...full, locationMap: map, visualization3D: mass, includeCostPage: false, profit: undefined } },
      { name: "최소자료", input: { ...full, land: undefined, profit: undefined, includeCostPage: false, scale: { ...full.scale, floorTable: undefined } } },
      { name: "조회전", input: { ...full, addressStatus: "example", land: undefined } },
      ...(await buildReportCases()).map((c) => ({ name: c.name, input: c.input })),
    ];
    const dir = path.resolve(__dirname, "../../../tmp/report-check");
    ensureDirSync(dir);
    const problems: string[] = [];
    for (const c of cases) {
      const { buf, pages } = await renderWithLayout(await createOnePagerDocument({ input: c.input, comment: c.comment }));
      fs.writeFileSync(path.join(dir, `one-${c.name}.pdf`), buf);
      expect(pages.length, c.name).toBe(1);
      problems.push(...checkColumns(pages[0], { bottom: 595.28 - 78, pageHeight: 595.28 }).map((p) => `[${c.name}] ${p}`));
    }
    expect(problems, problems.join("\n")).toEqual([]);
  }, 60000);
});
