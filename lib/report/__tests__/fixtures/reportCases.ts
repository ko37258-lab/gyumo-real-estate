// 보고서를 "여러 모양"으로 만들어 보는 표본 — 쪽 채우기(빈칸 없음·안 깨짐) 검사에 쓴다.
// 숫자는 화면과 같은 buildReportInputs() 로 만들고, 조회해야만 생기는 자료만 붙인다.
import { useSimulatorStore } from "@/store/simulator";
import { useCostStore } from "@/store/cost";
import { useProfitStore } from "@/store/profit";
import type { AIAnalysis, ReportInputs, ReportUsePrices } from "@/lib/ai/types";
import { estimateRevenue } from "@/lib/report/revenue";
import {
  primeStoresWithFixture,
  buildFixtureReportInputs,
  buildFixtureAnalysis,
} from "./reportTrustAuditFixture";
import { buildGrayPngDataUrl } from "./grayPng";

export interface ReportCase {
  name: string;
  input: ReportInputs;
  analysis: AIAnalysis | null;
}

const row = (label: string, manPerPy: number, count: number, exclusive = true) => ({
  label,
  manPerPy,
  count,
  areaBasis: exclusive ? "전용면적" : "연면적",
  basis: "같은 법정동",
  exclusive,
});

const USE_PRICES: ReportUsePrices = {
  periodMonths: 12,
  baseAddress: "서울특별시 강남구 역삼동",
  sale: [row("아파트", 7402, 356), row("다세대·연립", 4110, 21), row("오피스텔", 3900, 88), row("단독·다가구", 4039, 4, false)],
  rentMonthly: [row("아파트", 14, 120), row("다세대·연립", 11, 90), row("오피스텔", 12, 210), row("단독·다가구", 8, 1430, false)],
  commercial: [
    { label: "1층", manPerPy: 6128, count: 9, basis: "시군구" },
    { label: "2층", manPerPy: 3055, count: 5, basis: "시군구" },
    { label: "3층 이상", manPerPy: 2771, count: 14, basis: "시군구" },
    { label: "지하", manPerPy: 0, count: 0, basis: "시군구" },
  ],
};

function noImages(i: ReportInputs): ReportInputs {
  return { ...i, visualization3D: undefined, visualization3DViews: undefined, locationMap: undefined };
}

/** 제3종일반주거 다세대 — 일조·세대·수익·시세·부담금·실사까지 전부 들어간 가장 긴 보고서 */
async function residential(floorHeightM = 3): Promise<ReportInputs> {
  primeStoresWithFixture();
  const sim = useSimulatorStore.getState();
  sim.setZone("3il");
  useSimulatorStore.setState({
    covPct: 50,
    farPct: 250,
    parkingUsage: "다세대연립",
    parkingMode: "mixed",
    parkingPilotiMode: true,
    typicalFloorHeightM: floorHeightM,
    floor1HeightM: 3.5,
    schematicUnitSqm: 49,
    sunOn: true,
  } as never);
  useCostStore.setState({ farmEnabled: true, forestEnabled: true, devEnabled: true } as never);
  const input = await buildFixtureReportInputs();
  input.realPhoto = buildGrayPngDataUrl(1600, 900);
  input.usePrices = USE_PRICES;
  input.scale.totalUnits ??= 15;
  input.revenue =
    estimateRevenue({ usePrices: USE_PRICES, usage: "다세대연립", unitSqm: 49, efficiencyPct: 78, totalUnits: input.scale.totalUnits }) ?? undefined;
  input.scale.sunlightImpact = {
    basis: "동지(12.22) 9~15시 15분 간격 · 북측 인접대지 경계에서 수평 거리별 1.5m 높이",
    rows: [2, 4, 6, 8, 10].map((offsetM) => ({ offsetM, maxRunH: offsetM / 2, totalH: offsetM / 2 + 0.5, pass: offsetM >= 4 })),
  } as ReportInputs["scale"]["sunlightImpact"];
  input.market = {
    lawdCd: "11680",
    months: 3,
    fetchedAt: "2026-12-29",
    aptTrade: { count: 356, avgPy: 7900, medianPy: 7402, maxPy: 21000, minPy: 2100 },
    nrgTrade: { count: 28, avgPy: 5100, medianPy: 4300 },
    aptRent: { jeonseCount: 200, avgJeonseDeposit: 80000, wolseCount: 120, avgWolseDeposit: 30000, avgMonthlyRent: 210, avgMonthlyRentPerPy: 14 },
    offiRent: { wolseCount: 210, avgWolseDeposit: 2000, avgMonthlyRent: 110, avgMonthlyRentPerPy: 12 },
  };
  return input;
}

export async function buildReportCases(): Promise<ReportCase[]> {
  const analysis = buildFixtureAnalysis();
  const out: ReportCase[] = [];

  primeStoresWithFixture();
  const office = await buildFixtureReportInputs();
  out.push({ name: "업무-상업지역-분석포함", input: office, analysis });
  out.push({ name: "업무-실사사진", input: { ...office, realPhoto: buildGrayPngDataUrl(1600, 900) }, analysis: null });
  out.push({ name: "업무-그림없음", input: noImages(office), analysis: null });
  out.push({ name: "업무-비용·사업성뺌", input: { ...office, includeCostPage: false, profit: undefined, land: undefined }, analysis: null });

  const res = await residential();
  out.push({ name: "주거-전부포함", input: res, analysis });
  out.push({ name: "주거-위치도없음", input: { ...res, locationMap: undefined, market: undefined }, analysis: null });

  // 초고층 — 층 그림·층별 표가 한 쪽을 넘기 쉬운 경우
  primeStoresWithFixture();
  useSimulatorStore.setState({ covPct: 20, farPct: 1300 } as never);
  const tower = await buildFixtureReportInputs();
  tower.scale.floorTable = {
    ...tower.scale.floorTable!,
    rows: Array.from({ length: 65 }, (_, i) => ({ floor: i + 1, areaSqm: 80 - i * 0.7, portion: 1, legalSetbackM: 0, note: "업무시설" })),
  };
  out.push({ name: "초고층-65층", input: tower, analysis });

  // 규제가 아주 많은 필지 + 토지가 확정(숫자 카드)
  primeStoresWithFixture();
  useProfitStore.setState({ landPricePerPyeong: 20000 } as never);
  const many = await buildFixtureReportInputs();
  const attrs = Array.from({ length: 37 }, (_, i) => `${i + 1}번 지역·지구${i % 5 === 0 ? "(저촉)" : i % 7 === 0 ? "(접함)" : ""}`);
  many.land = { ...many.land!, useAttrs: attrs };
  if (many.profit) many.profit.landScenarios = undefined;
  const long = "확인해야 할 사항을 자세히 적은 긴 문장입니다. ".repeat(6).trim();
  out.push({
    name: "규제37개-긴분석",
    input: many,
    analysis: { ...analysis, summary: long, risks: [long, long, long], recommendations: [long, long, long], costAdequacy: long, nextSteps: [long, long, long], oneLiner: long.slice(0, 90) },
  });
  return out;
}
