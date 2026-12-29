"use client";

import {
  Document,
  Image as PdfImage,
  Page,
  Path,
  Rect,
  StyleSheet,
  Svg,
  Text as PdfText,
  Text as SvgText,
  View,
  type DocumentProps,
} from "@react-pdf/renderer";
import { createContext, Fragment, useContext, type ReactElement, type ReactNode } from "react";
import { ensurePdfFonts } from "@/lib/pdf/fonts";
import { FilledPage, planFill, type FillBlock, type FillPlan } from "@/lib/pdf/pageFill";
import { chunkRows } from "@/lib/pdf/pageFillPlan";
import { COLORS } from "@/lib/pdf/tokens";
import type { AIAnalysis, ReportInputs } from "@/lib/ai/types";
import { formatArea, formatPyeongAsArea } from "@/lib/utils/area";
import {
  envelopeProfile,
  requiredSetbackM,
  SUNLIGHT_RULE_META,
  type SunlightRule,
} from "@/lib/calc/sunlight";
import { getBrandConfig } from "@/lib/branding/storage";
import type { BrandConfig } from "@/lib/branding/types";
import {
  buildReductionTips,
  compactCarAllowance,
  TIP_STATUS_LABEL,
} from "@/lib/parking/reduction";
import { buildReportTitle } from "@/lib/report/dataStatus";
import { AREA_TERMS } from "@/lib/report/areaTerms";
import { groupFloorRows } from "@/lib/report/floorTable";
import { sunlightSectionAllowed, capVerdictConfirmable } from "@/lib/report/consistency";

ensurePdfFonts();

const fmtNum = (v: number, d = 0) =>
  v.toLocaleString("ko-KR", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
/** 억 단위 표시 — 토지가 시나리오표(C1)의 공시지가 기준 등에서 세후순이익이 음수로 수십억
 *  나올 수 있다. 부호 없는 비교(v >= 1e8)는 음수를 걸러내지 못해 "-15,135,719,207원"처럼
 *  억 단위 환산 없이 읽기 어려운 숫자가 그대로 나갔다 — 절대값으로 비교한다. */
const fmtEok = (v: number) =>
  Math.abs(v) >= 1e8
    ? `${(v / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 2 })}억원`
    : `${fmtNum(Math.round(v))}원`;
const fmtWon = (v: number) => `${fmtNum(Math.round(v))}원`;
/** 억 이상은 억, 그 아래는 만원 — 연 임대수입처럼 억 미만이 흔한 금액용 */
const fmtWonSmart = (v: number) =>
  v >= 1e8
    ? `${(v / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 2 })}억원`
    : `${fmtNum(Math.round(v / 1e4))}만원`;

const PLACEMENT_LABEL: Record<string, string> = {
  none: "없음",
  basement: "지하",
  above: "지상",
  mixed: "지상+지하 혼합",
};

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const BODY = { top: 38, bottom: 36, side: 25 };
const COVER = { band: 120, top: 30, bottom: 26, side: 40 };

const styles = StyleSheet.create({
  innerPage: {
    // wrap={false} 인 쪽은 종이 높이가 내용만큼 줄어든다 — A4 높이로 고정
    minHeight: PAGE_H,
    paddingTop: BODY.top,
    paddingBottom: BODY.bottom,
    paddingLeft: BODY.side,
    paddingRight: BODY.side,
    fontFamily: "Pretendard",
    color: COLORS.DARK,
  },
  h2: { fontSize: 16, fontWeight: 700, color: COLORS.DARK, marginBottom: 6 },
  h2Underline: { height: 2, width: 28, backgroundColor: COLORS.CORAL_DARK, marginBottom: 10 },
  h3: { fontSize: 12, fontWeight: 700, marginBottom: 6 },
  body: { fontSize: 10, lineHeight: 1.55, color: COLORS.DARK, fontFamily: "Pretendard" },
  muted: { fontSize: 9, color: COLORS.GRAY },
  pageHeader: {
    position: "absolute",
    top: 12,
    left: BODY.side,
    right: BODY.side,
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.LIGHT_GRAY,
    paddingBottom: 6,
  },
  pageFooter: {
    position: "absolute",
    bottom: 12,
    left: BODY.side,
    right: BODY.side,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: COLORS.LIGHT_GRAY,
    paddingTop: 6,
  },
  smallText: { fontSize: 8, color: COLORS.GRAY },
  brand: { fontSize: 8, color: COLORS.CORAL_DARK, fontWeight: 700 },
  frame: { borderWidth: 1, borderColor: COLORS.LIGHT_GRAY, borderStyle: "solid" },
});

/** 섹션 번호 — 선택된 항목에 따라 1..N 으로 다시 매긴다 (예전: 5. 비용 다음 9. 부록) */
function sectionNumbers(input: ReportInputs, hasAnalysis: boolean): Record<string, string> {
  const out: Record<string, string> = {};
  let n = 0;
  const next = () => String(++n);
  out.overview = next();
  out.summary = next();
  out.scale = next();
  if (input.scale.parkingSpaces > 0) out.parking = next();
  if (input.includeCostPage !== false) out.cost = next();
  if (input.profit) out.profit = next();
  if (input.revenue) out.revenue = next();
  if (input.usePrices) out.usePrices = input.revenue ? `${out.revenue}-1` : next();
  if (hasAnalysis) out.ai = next();
  out.appendix = next();
  return out;
}

/* ─────────────────────────── 쪽 채우기 ───────────────────────────
   본문은 "덩어리(FillBlock)" 목록이다. 쪽 나누기와 남는 높이 배분은 lib/pdf/pageFill 이
   맡으므로, 섹션 코드에는 쪽 나눔·빈칸 채우기용 여백을 넣지 않는다.
   render(x) 는 자연 높이 + x 만큼 커지게 그려야 한다. */

interface Ctx {
  input: ReportInputs;
  analysis: AIAnalysis | null;
  brand: BrandConfig;
  sec: Record<string, string>;
}

const SECTION_GAP = 20;

function reportBlocks(ctx: Ctx): { cover: FillBlock[]; body: FillBlock[] } {
  const { input, analysis } = ctx;
  const body = [
    ...overviewBlocks(ctx),
    ...summaryBlocks(ctx),
    ...scaleBlocks(ctx),
    ...(input.scale.floorTable ? floorDetailBlocks(ctx) : []),
    ...(input.scale.parkingSpaces > 0 ? parkingBlocks(ctx) : []),
    ...(input.includeCostPage !== false ? costBlocks(ctx) : []),
    ...(input.profit ? profitBlocks(ctx) : []),
    ...(input.revenue ? revenueBlocks(ctx) : []),
    ...(input.usePrices ? priceTableBlocks(ctx) : []),
    ...(analysis ? aiBlocks(ctx, analysis) : []),
    ...appendixBlocks(ctx),
  ];
  return { cover: coverBlocks(ctx), body };
}

interface Props {
  input: ReportInputs;
  analysis: AIAnalysis | null;
  /** 사전 주입된 브랜드 설정 — 미제공 시 getBrandConfig() 호출. */
  brand?: BrandConfig;
}

/** 상세 보고서 문서를 만든다 — 높이를 먼저 재야 하므로 비동기. 결과를 pdf()/renderToBuffer 에 넘긴다. */
export async function createReportDocument({ input, analysis, brand }: Props): Promise<ReactElement<DocumentProps>> {
  const b = brand ?? getBrandConfig();
  const ctx: Ctx = { input, analysis, brand: b, sec: sectionNumbers(input, Boolean(analysis)) };
  const { cover, body } = reportBlocks(ctx);
  const [coverPlan, bodyPlan] = await planFill([
    {
      blocks: cover,
      width: PAGE_W - COVER.side * 2,
      height: PAGE_H - COVER.band - COVER.top - COVER.bottom,
      single: true,
    },
    { blocks: body, width: PAGE_W - BODY.side * 2, height: PAGE_H - BODY.top - BODY.bottom - 1 },
  ]);
  return assembleReport({ ctx, cover, body, coverPlan, bodyPlan });
}

function assembleReport({
  ctx,
  cover,
  body,
  coverPlan,
  bodyPlan,
}: {
  ctx: Ctx;
  cover: FillBlock[];
  body: FillBlock[];
  coverPlan: FillPlan;
  bodyPlan: FillPlan;
}): ReactElement<DocumentProps> {
  const { input, brand } = ctx;
  return (
    <Document
      title={`${brand.companyName} 검토보고서 ${input.reviewDate}`}
      author={`${brand.brandTagline} 시뮬레이터`}
    >
      <Page size="A4" wrap={false} style={{ backgroundColor: COLORS.CREAM, padding: 0, minHeight: PAGE_H }}>
        {/* 상단 브랜드 풀블리드 띠 */}
        <View
          style={{
            height: COVER.band,
            backgroundColor: brand.primaryColor,
            paddingHorizontal: COVER.side,
            justifyContent: "flex-end",
            paddingBottom: 24,
          }}
        >
          <PdfText style={{ color: "white", fontSize: 12, fontWeight: 500, letterSpacing: 2, fontFamily: "Pretendard" }}>
            {brand.companyNameEn} · {brand.brandTaglineEn}
          </PdfText>
          <PdfText style={{ color: COLORS.CORAL_LIGHT, fontSize: 10, marginTop: 4, letterSpacing: 1.5, fontFamily: "Pretendard" }}>
            {brand.reportSubtitle}
          </PdfText>
        </View>
        <View style={{ paddingHorizontal: COVER.side, paddingTop: COVER.top }}>
          <FilledPage blocks={cover} page={coverPlan.pages[0]} />
        </View>
      </Page>
      {bodyPlan.pages.map((page, i) => (
        <Page key={i} size="A4" style={styles.innerPage} wrap={false}>
          <FixedHeader input={input} brand={brand} />
          <FixedFooter input={input} />
          <FilledPage blocks={body} page={page} />
        </Page>
      ))}
    </Document>
  );
}

/* ─────────────────────────── 공통 부품 ─────────────────────────── */
function H2({ children }: { children: ReactNode }) {
  return (
    <>
      <PdfText style={styles.h2}>{children}</PdfText>
      <View style={styles.h2Underline} />
    </>
  );
}

function H3({ children }: { children: ReactNode }) {
  return <PdfText style={styles.h3}>{children}</PdfText>;
}

type Rows2 = [string, string][];
/** 표 한 줄이 더 커져도 자연스러운 높이 */
const ROW_STRETCH = 10;
const rowsStretch = (n: number) => n * ROW_STRETCH;

function TwoColTable({ rows, x = 0 }: { rows: Rows2; x?: number }) {
  const pad = 6 + x / (2 * Math.max(1, rows.length));
  return (
    <View style={styles.frame}>
      {rows.map(([k, v], i) => (
        <View
          key={i}
          style={{
            flexDirection: "row",
            borderBottomWidth: i === rows.length - 1 ? 0 : 1,
            borderBottomColor: COLORS.LIGHT_GRAY,
            borderBottomStyle: "solid",
          }}
        >
          <View style={{ width: "40%", paddingVertical: pad, paddingHorizontal: 8, backgroundColor: COLORS.CREAM, justifyContent: "center" }}>
            <PdfText style={{ fontSize: 10, color: COLORS.GRAY, fontFamily: "Pretendard" }}>{k}</PdfText>
          </View>
          <View
            style={{
              width: "60%",
              paddingVertical: pad,
              paddingHorizontal: 8,
              backgroundColor: i % 2 === 1 ? "#FBFAF7" : "white",
              justifyContent: "center",
            }}
          >
            <PdfText style={{ fontSize: 10, fontWeight: 500, fontFamily: "Pretendard" }}>{v}</PdfText>
          </View>
        </View>
      ))}
    </View>
  );
}

/** 표 줄의 위아래 여백 추가분 — 표를 늘릴 때 모든 칸이 함께 커진다 */
const CellPad = createContext(0);

function GridTable({ rows, x = 0, children }: { rows: number; x?: number; children: ReactNode }) {
  return (
    <CellPad.Provider value={x / (2 * Math.max(1, rows))}>
      <View style={styles.frame}>{children}</View>
    </CellPad.Provider>
  );
}

function DetailCell({
  text,
  width,
  bold,
  color,
  align,
  header,
}: {
  text: string;
  width: number | string;
  bold?: boolean;
  color?: string;
  align?: "left" | "center" | "right";
  header?: boolean;
}) {
  const pad = useContext(CellPad);
  return (
    <View
      style={{
        width,
        paddingVertical: 4 + pad,
        paddingHorizontal: 5,
        borderRightWidth: 0.5,
        borderRightColor: COLORS.LIGHT_GRAY,
        borderRightStyle: "solid",
        backgroundColor: header ? COLORS.CREAM : undefined,
        justifyContent: "center",
      }}
    >
      <PdfText
        style={{
          fontFamily: "Pretendard",
          fontSize: header ? 8.5 : 9,
          fontWeight: bold || header ? 700 : 400,
          color: color ?? COLORS.DARK,
          textAlign: align ?? "left",
        }}
      >
        {text}
      </PdfText>
    </View>
  );
}

function DetailRow({ children, last }: { children: ReactNode; last?: boolean }) {
  return (
    <View
      style={{
        flexDirection: "row",
        borderBottomWidth: last ? 0 : 0.5,
        borderBottomColor: COLORS.LIGHT_GRAY,
        borderBottomStyle: "solid",
      }}
    >
      {children}
    </View>
  );
}

/** 왼쪽 굵은 선이 있는 설명 상자 */
const PANEL_STRETCH = 16;
function Panel({
  x = 0,
  color,
  bg = COLORS.CREAM,
  bar = 3,
  pad = 11,
  children,
}: {
  x?: number;
  color: string;
  bg?: string;
  bar?: number;
  pad?: number;
  children: ReactNode;
}) {
  return (
    <View
      style={{
        paddingHorizontal: 12,
        paddingVertical: pad + x / 2,
        backgroundColor: bg,
        borderLeftWidth: bar,
        borderLeftColor: color,
        borderLeftStyle: "solid",
      }}
    >
      {children}
    </View>
  );
}

const T = "Pretendard";

/* ─────────────────────────── 표지 ─────────────────────────── */
function coverBlocks({ input, analysis, brand, sec }: Ctx): FillBlock[] {
  // 조회 전(예시값·미조회 입력)이면 주소를 "검토 대상"에 그대로 쓰지 않는다 — 단일 판정원
  // lib/report/dataStatus. 한장 보고서와 같은 판정으로 제목·배지를 맞춘다.
  const titleInfo = buildReportTitle({
    status: input.addressStatus ?? "fetched",
    address: input.address ?? "",
  });
  const hero = input.realPhoto || input.visualization3D;
  const hasMap = Boolean(input.locationMap);
  const facts: Rows2 = [
    ["검토일", input.reviewDate],
    ["용도지역", input.scale.zoneName],
    ["대지면적", formatArea(input.scale.landAreaSqm)],
  ];
  const blocks: FillBlock[] = [
    {
      key: "title",
      stretch: hero || hasMap ? 24 : 90,
      render: (x) => (
        <View style={{ paddingBottom: x / 2 }}>
          <PdfText style={{ fontSize: 28, fontWeight: 700, color: COLORS.DARK, lineHeight: 1.3, fontFamily: T }}>
            부동산 검토 보고서
          </PdfText>
          <PdfText style={{ fontSize: 14, color: COLORS.GRAY, marginTop: 10, fontFamily: T }}>
            건축 규모 · 비용 · 부담금 · 종합 분석
          </PdfText>
          <View style={{ height: 3, backgroundColor: COLORS.CORAL, width: 80, marginTop: 14 + x / 2 }} />
        </View>
      ),
    },
    {
      key: "target",
      gap: 14,
      stretch: hero || hasMap ? 24 : 70,
      render: (x) => (
        <View
          style={{
            backgroundColor: "white",
            paddingHorizontal: 20,
            paddingVertical: 16 + x / 2,
            borderLeftWidth: 4,
            borderLeftColor: brand.primaryColor,
            borderLeftStyle: "solid",
          }}
        >
          <PdfText style={{ fontSize: 10, color: COLORS.GRAY, fontFamily: T }}>검토 대상</PdfText>
          {!titleInfo.isVerified && titleInfo.badgeLabel ? (
            <View
              style={{
                alignSelf: "flex-start",
                marginTop: 3,
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: 3,
                backgroundColor: "#F59E0B",
              }}
            >
              <PdfText style={{ fontSize: 8, fontWeight: 700, color: "white", fontFamily: T }}>
                ※ {titleInfo.badgeLabel}
              </PdfText>
            </View>
          ) : null}
          <PdfText
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: COLORS.DARK,
              marginTop: 4,
              marginBottom: titleInfo.addressNote ? 2 : 12,
              fontFamily: T,
            }}
          >
            {titleInfo.title}
          </PdfText>
          {titleInfo.addressNote ? (
            <PdfText style={{ fontSize: 8.5, color: "#8A5A12", marginBottom: 10, fontFamily: T }}>
              {titleInfo.addressNote}
            </PdfText>
          ) : null}
          <View style={{ flexDirection: "row", gap: 30 }}>
            {facts.map(([k, v]) => (
              <View key={k}>
                <PdfText style={{ fontSize: 9, color: COLORS.GRAY, fontFamily: T }}>{k}</PdfText>
                <PdfText style={{ fontSize: 11, fontWeight: 500, marginTop: 2, fontFamily: T }}>{v}</PdfText>
              </View>
            ))}
          </View>
        </View>
      ),
    },
  ];

  // 히어로 — 실사 또는 3D(크게) + 위치도(작게). 표지에서 남는 높이는 거의 다 이 그림이 받는다.
  if (hero || hasMap) {
    const heroW = hasMap ? 318 : 515;
    // 그림이 칸보다 납작해지지 않는 최대 높이(실사 16:9, 3D 4:3) — 위치도와 나란하면 조금 잘라 채운다
    const maxH = hero ? (input.realPhoto ? (hasMap ? 236 : 290) : hasMap ? 240 : 330) : 300;
    const minH = 150;
    blocks.push({
      key: "hero",
      stretch: maxH - minH,
      render: (x) => (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {hero ? (
            <View style={{ width: hasMap ? heroW : "100%" }}>
              <PdfImage
                src={hero}
                style={{ width: "100%", height: minH + x, objectFit: input.realPhoto || hasMap ? "cover" : "contain", borderRadius: 3 }}
              />
              <PdfText style={{ fontSize: 8, color: COLORS.GRAY, marginTop: 3, fontFamily: T }}>
                {input.realPhoto
                  ? "실사 예상 이미지 — AI가 그린 그림으로 실제와 다를 수 있음"
                  : `3D 매스 — 건폐율·용적률${input.scale.sunlightApplied ? "·정북 일조사선" : ""}·주차 반영 (치수 m · 입력 조건 기준 이론상 규모)`}
              </PdfText>
            </View>
          ) : null}
          {hasMap ? (
            <View style={{ flex: 1 }}>
              <PdfImage
                src={input.locationMap}
                style={{ width: "100%", height: minH + x, objectFit: "cover", borderRadius: 3 }}
              />
              <PdfText style={{ fontSize: 8, color: COLORS.GRAY, marginTop: 3, fontFamily: T }}>
                위치도 — 대상 필지(주황) · VWorld 위성 · 상단 N=정북 · 100m 축척
              </PdfText>
            </View>
          ) : null}
        </View>
      ),
    });
  }

  // KPI 4타일 — 표지에서 규모·수익을 한눈에
  blocks.push({ key: "kpi", stretch: hero || hasMap ? 24 : 60, render: (x) => <CoverKpiRow input={input} brand={brand} x={x} /> });

  // 미확인 사항 전체 목록은 "검토 요약" 1곳에만 — 표지는 한 줄 참조만(B2)
  const n = unverifiedCount(input);
  if (n > 0) {
    blocks.push({
      key: "unverified",
      gap: 10,
      stretch: 8,
      render: (x) => (
        <View
          style={{
            paddingHorizontal: 8,
            paddingVertical: 8 + x / 2,
            borderWidth: 1,
            borderColor: "#B45309",
            borderStyle: "solid",
            backgroundColor: "#FFFBEB",
          }}
        >
          <PdfText style={{ fontSize: 9.5, fontWeight: 700, color: "#92400E", fontFamily: T }}>
            ■ 확인 필요 사항 {n}건 — &ldquo;{sec.summary}. 검토 요약&rdquo;에서 전체 확인
          </PdfText>
        </View>
      ),
    });
  }

  if (analysis?.oneLiner) {
    blocks.push({
      key: "oneliner",
      stretch: 14,
      render: (x) => (
        <View style={{ backgroundColor: COLORS.CORAL_LIGHT, paddingHorizontal: 14, paddingVertical: 12 + x / 2 }}>
          <PdfText style={{ fontSize: 9, color: brand.primaryColor, fontWeight: 700, marginBottom: 6, letterSpacing: 1, fontFamily: T }}>
            전문 한 줄 의견
          </PdfText>
          <PdfText style={{ fontSize: 13, color: COLORS.DARK, fontFamily: T }}>
            &ldquo;{analysis.oneLiner}&rdquo;
          </PdfText>
        </View>
      ),
    });
  }

  blocks.push({
    key: "issuer",
    gap: 14,
    render: () => (
      <View style={{ borderTopWidth: 1, borderTopColor: COLORS.LIGHT_GRAY, borderTopStyle: "solid", paddingTop: 12 }}>
        <PdfText style={{ fontSize: 9, color: COLORS.GRAY, fontFamily: T }}>
          발행: {brand.brandTagline} {brand.authorName} · {brand.corporationName}
        </PdfText>
        <PdfText style={{ fontSize: 9, color: COLORS.GRAY, marginTop: 2, fontFamily: T }}>
          검수 상태: 자동 산정 보고서 — 건축사·법률 자문({brand.legalAdvisor}) 검토를 거치지 않음 · 전문 종합 분석 {input.aiStatus === "done" ? "포함" : input.aiStatus === "failed" ? "실패(미포함)" : "미실행"} · 검토일 {input.reviewDate}
        </PdfText>
      </View>
    ),
  });
  return blocks;
}

/* ─────────────────────────── 사업 개요 ─────────────────────────── */
function overviewBlocks({ input, brand, sec }: Ctx): FillBlock[] {
  const s = input.scale;
  const land = input.land;
  const py = (sqm: number) => Math.round(sqm / 3.305785).toLocaleString("ko-KR");
  const eok = (v: number) => `${(v / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}억원`;
  const floorsTxt = s.floorsExact
    ? Number.isInteger(s.floorsExact)
      ? `${s.floorsExact}층`
      : `${s.floorsExact.toFixed(1)}층`
    : "-";

  const addrStatus = input.addressStatus ?? "fetched";
  const landRows: Rows2 = [
    [
      "소재지",
      `${input.address || "(미입력)"}${addrStatus !== "fetched" ? " · 주소 미조회(예시·확인 필요)" : ""}`,
    ],
    ["대지면적", `${fmtNum(s.landAreaSqm, 2)}㎡ (${(s.landAreaSqm / 3.305785).toFixed(2)}평) · ${s.lotAreaSource === "official" ? "공부상 면적(조회)" : s.lotAreaSource === "input" ? "사용자 입력" : "예시값"}${s.shapeAreaSqm ? ` · 지적도 도형 ${fmtNum(s.shapeAreaSqm, 2)}㎡(참고)` : ""}${land?.mergedCount && land.mergedCount > 1 ? ` · 합필 ${land.mergedCount}필지` : ""}`],
    [
      "용도지역 · 법정 상한",
      `${s.zoneName} — 건폐율 ${s.legalCovMax ?? "-"}% · 용적률 ${s.legalFarMax ?? "-"}%${s.sunlightApplied ? " · 정북 일조 적용" : ""}`,
    ],
  ];
  if (land?.jimok || land?.roadSide || land?.landShape) {
    landRows.push([
      "지목 · 형상 · 도로",
      [land?.jimok, land?.landShape ? `형상 ${land.landShape}` : null, land?.roadSide ? `도로접면 ${land.roadSide}` : null]
        .filter(Boolean)
        .join(" · "),
    ]);
  }
  if (land?.publicPricePerSqm && land.publicPricePerSqm > 0) {
    landRows.push([
      `개별공시지가${land.publicPriceYear ? ` (${land.publicPriceYear})` : ""}`,
      `${fmtNum(land.publicPricePerSqm)}원/㎡ · 총 ${eok(land.publicPricePerSqm * land.areaSqm)}`,
    ]);
  }
  if (land?.landTrades) {
    landRows.push([
      "실거래 기반 추정 토지가",
      `${eok(land.landTrades.estimatedPrice)} (표본 ${land.landTrades.sampleCount}건${land.landTrades.ratioToJiga > 0 ? ` · 공시지가 ${land.landTrades.ratioToJiga}배` : ""})`,
    ]);
  }

  const rev = input.revenue;
  const blocks: FillBlock[] = [
    {
      key: "ov-land",
      stretch: rowsStretch(landRows.length),
      render: (x) => (
        <>
          <H2>{sec.overview}. 사업 개요</H2>
          <H3>(a) 대상 토지</H3>
          <TwoColTable rows={landRows} x={x} />
        </>
      ),
    },
    {
      // 계획 규모 — 숫자 자체는 요약·규모 검토에 이미 나온다(B4). 한 줄 결론 + 포인터만 둔다.
      key: "ov-plan",
      stretch: 12,
      render: (x) => (
        <>
          <H3>(b) 계획 규모</H3>
          <Panel x={x} color={brand.primaryColor} pad={8}>
            <PdfText style={styles.body}>
              {`${s.floorLabel ?? floorsTxt} · 높이 약 ${(s.heightM ?? 0).toFixed(1)}m · ${AREA_TERMS.farEstimateGfa} ${py(s.actualFloorArea)}평 · 법정 주차 ${s.parkingSpaces}대${s.totalUnits ? ` · 가설계 ${s.totalUnits}세대` : ""}. 핵심 수치는 ${sec.summary}장 요약, 산정 상세는 ${sec.scale}장 참고.`}
            </PdfText>
          </Panel>
        </>
      ),
    },
  ];
  if (rev) {
    blocks.push({
      key: "ov-revenue",
      stretch: 20,
      render: (x) => (
        <>
          <H3>(c) 수익 요약 — 인근 실거래 기준</H3>
          <View style={{ flexDirection: "row", gap: 6 }}>
            <KpiTile
              x={x}
              label="분양(매각) 총수입"
              value={rev.sale ? fmtEok(rev.sale.totalWon) : "표본 부족"}
              sub={rev.sale ? `세대당 ${fmtEok(rev.sale.perUnitWon)} · ${rev.sale.manPerPy.toLocaleString("ko-KR")}만원/평` : undefined}
              accent
              accentColor={brand.primaryColor}
            />
            <KpiTile
              x={x}
              label="월세 수입 (월 / 연)"
              value={rev.rent ? `${Math.round(rev.rent.monthlyWon / 1e4).toLocaleString("ko-KR")}만원` : "표본 부족"}
              sub={rev.rent ? `연 ${fmtWonSmart(rev.rent.yearlyWon)} · 세대당 월 ${Math.round(rev.rent.perUnitMonthlyWon / 1e4).toLocaleString("ko-KR")}만원` : undefined}
            />
            <KpiTile
              x={x}
              label="표면 임대수익률"
              value={rev.grossYieldPct > 0 ? `${rev.grossYieldPct.toFixed(1)}%/년` : "-"}
              sub="연 월세 ÷ 분양 총액 (보증금·공실 제외)"
            />
          </View>
          <PdfText style={[styles.muted, { marginTop: 4 }]}>
            ※ {rev.totalUnits}세대 × 전용 {rev.unitExclusiveSqm}㎡ 기준 · 최근 {rev.periodMonths}개월 실거래 중앙값 · 상세는 {sec.revenue}장.
          </PdfText>
        </>
      ),
    });
  }
  return blocks;
}

/** 층별 면적 스택 — 가로 막대(위=최상층, 아래=지하). SVG 직접 렌더. */
const stackRows = (t: NonNullable<ReportInputs["scale"]["floorTable"]>) => t.rows.length + t.basement.length + (t.basement.length ? 1 : 0);
function FloorStackDiagram({
  table,
  brand,
  x: extra = 0,
}: {
  table: NonNullable<ReportInputs["scale"]["floorTable"]>;
  brand: BrandConfig;
  x?: number;
}) {
  const above = [...table.rows].sort((a, b) => b.floor - a.floor);
  const below = [...table.basement].sort((a, b) => a.level - b.level);
  const maxArea = Math.max(1, ...above.map((r) => r.areaSqm), ...below.map((r) => r.areaSqm));
  const W = 500;
  const rowsN = stackRows(table);
  // 층이 아주 많으면 막대를 얇게 하고 글자는 몇 층마다 하나씩만 — 한 쪽을 넘지 않게
  const pitch = Math.min(15, 400 / rowsN) + extra / rowsN;
  const GAP = Math.min(3, pitch * 0.2);
  const BAR_H = pitch - GAP;
  const every = Math.ceil(9.5 / pitch);
  const base = BAR_H / 2 + 3;
  const LABEL_W = 34;
  const BAR_MAX = 300;
  const H = rowsN * pitch + 6;
  const groundY = above.length * pitch + 1;
  let y = 2;
  const items: ReactNode[] = [];
  above.forEach((r, i) => {
    const w = Math.max(2, (r.areaSqm / maxArea) * BAR_MAX);
    const clipped = r.legalSetbackM > 1.5 && r.areaSqm < (above[above.length - 1]?.areaSqm ?? r.areaSqm) - 0.05;
    items.push(<Rect key={`b${i}`} x={LABEL_W} y={y} width={w} height={BAR_H} fill={i === 0 ? brand.primaryColor : COLORS.CORAL} />);
    if (i % every === 0) {
      items.push(
        <SvgText key={`l${i}`} x={LABEL_W - 4} y={y + base} style={{ fontSize: 8, fontFamily: "Pretendard" }} fill={COLORS.GRAY} textAnchor="end">
          {`${r.floor}F`}
        </SvgText>,
        <SvgText key={`t${i}`} x={LABEL_W + w + 4} y={y + base} style={{ fontSize: 8, fontFamily: "Pretendard" }} fill={COLORS.DARK}>
          {`${fmtNum(r.areaSqm, 1)}㎡${clipped ? ` · 이격 ${r.legalSetbackM.toFixed(1)}m` : ""}${r.portion < 1 ? ` (${Math.round(r.portion * 100)}%)` : ""}`}
        </SvgText>,
      );
    }
    y += pitch;
  });
  if (below.length) {
    items.push(
      <Rect key="gl" x={LABEL_W} y={groundY} width={BAR_MAX + 8} height={1} fill={COLORS.DARK} />,
      <SvgText key="glt" x={LABEL_W + BAR_MAX + 12} y={groundY + 3} style={{ fontSize: 7, fontFamily: "Pretendard" }} fill={COLORS.GRAY}>
        GL
      </SvgText>,
    );
    y += 4;
    below.forEach((r, i) => {
      const w = Math.max(2, (r.areaSqm / maxArea) * BAR_MAX);
      items.push(<Rect key={`bb${i}`} x={LABEL_W} y={y} width={w} height={BAR_H} fill="#9CA3AF" />);
      if (i % every === 0) {
        items.push(
          <SvgText key={`bl${i}`} x={LABEL_W - 4} y={y + base} style={{ fontSize: 8, fontFamily: "Pretendard" }} fill={COLORS.GRAY} textAnchor="end">
            {`B${r.level}`}
          </SvgText>,
          <SvgText key={`bt${i}`} x={LABEL_W + w + 4} y={y + base} style={{ fontSize: 8, fontFamily: "Pretendard" }} fill={COLORS.DARK}>
            {/* 설명 전체는 아래 표에 있다 — 여기 다 쓰면 그림 밖으로 잘린다 */}
            {`${fmtNum(r.areaSqm, 1)}㎡ · ${r.note.split(" — ")[0]}`}
          </SvgText>,
        );
      }
      y += pitch;
    });
  }
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      {items}
    </Svg>
  );
}

/* ─────────────────────────── 검토 요약 ─────────────────────────── */
function summaryBlocks({ input, analysis, brand, sec }: Ctx): FillBlock[] {
  const s = input.scale;
  const totalEok = input.cost.total / 1e8;
  const perPy = input.cost.totalArea > 0 ? input.cost.total / input.cost.totalArea : 0;
  const keyRows: Rows2 = [
    ["건폐율 / 용적률", `${s.coverRatio}% / ${s.floorRatio}%`],
    ["1층 총바닥면적", formatArea(s.buildingArea)],
    [`${AREA_TERMS.farCapGfa} (산술값)`, formatArea(s.legalFloorArea)],
    [AREA_TERMS.farEstimateGfa, formatArea(s.actualFloorArea)],
    [AREA_TERMS.totalGfa, formatArea(s.totalFloorArea ?? s.actualFloorArea)],
    ["층수 · 높이", `${s.floorLabel ?? "-"} · ${(s.heightM ?? 0).toFixed(1)}m`],
    ["정북 일조", s.sunlightApplied ? `적용 · 손실 ${s.sunlightLoss.toFixed(1)}%` : "해당 없음 (용도지역)"],
    ["법정 주차 / 배치 가정", `${s.parkingSpaces}대 / ${PLACEMENT_LABEL[s.parkingPlacement] ?? s.parkingPlacement} (배치 검토 미실시)`],
  ];
  const lines = plainSummaryLines(input);
  const landRows = input.land ? landInfoRows(input.land) : [];

  const blocks: FillBlock[] = [
    {
      key: "sum-plain",
      gap: SECTION_GAP,
      stretch: PANEL_STRETCH,
      render: (x) => (
        <>
          <H2>{sec.summary}. 검토 요약 (Executive Summary)</H2>
          <Panel x={x} color={brand.primaryColor} bar={4}>
            <PdfText style={{ fontSize: 10, fontWeight: 700, color: brand.primaryColor, fontFamily: T, marginBottom: 5 }}>
              ■ 한눈에 보는 결론
            </PdfText>
            {lines.map((t, i) => (
              <PdfText key={i} style={[styles.body, { marginBottom: i === lines.length - 1 ? 0 : 3 }]}>
                {i + 1}. {t}
              </PdfText>
            ))}
          </Panel>
        </>
      ),
    },
    { key: "sum-unverified", gap: 10, stretch: 14, render: (x) => <UnverifiedBox input={input} x={x} /> },
    {
      // 2x2 KPI 그리드 — 카드 폭 ~78mm로 긴 한국어 텍스트 잘림 방지
      key: "sum-kpi",
      stretch: 28,
      render: (x) => (
        <>
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
            <Kpi2 x={x / 2} label="대지면적" value={`${fmtNum(s.landAreaSqm, 1)}㎡`} sub={`${fmtNum(s.landAreaPyeong, 0)}평`} />
            <Kpi2
              x={x / 2}
              label="용도지역"
              value={s.zoneName}
              valueFontSize={15}
              sub={`건폐율 ${s.coverRatio}% · 용적률 ${s.floorRatio}%`}
            />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Kpi2
              x={x / 2}
              label="건축·부대비 소계 (토지비 제외)"
              value={`${totalEok.toLocaleString("ko-KR", { maximumFractionDigits: 2 })}억`}
              sub={input.profit ? `토지비 포함 총사업비 ${fmtEok(input.profit.totalProjectCost)}` : `${fmtWon(input.cost.total)} · 토지비·금융비 미포함`}
              accent
              accentColor={brand.primaryColor}
            />
            <Kpi2
              x={x / 2}
              label="건축·부대비 평당 (총연면적 기준)"
              value={input.cost.totalArea > 0 ? `${fmtNum(Math.round(perPy / 10000))}만` : "—"}
              sub={
                input.cost.totalArea > 0
                  ? `총 ${formatPyeongAsArea(input.cost.totalArea)} · 입력 공사비 ${fmtNum(input.cost.aboveUnit)}만원/평(지상)`
                  : ""
              }
            />
          </View>
        </>
      ),
    },
    {
      key: "sum-opinion",
      stretch: PANEL_STRETCH,
      render: (x) => (
        <>
          <H3>전문 의견 요약</H3>
          <Panel x={x} color={brand.primaryColor} bg={COLORS.CORAL_LIGHT}>
            <PdfText style={styles.body}>
              {analysis
                ? `"${analysis.oneLiner}" — 상세 종합 의견은 ${sec.ai}장 참고.`
                : input.aiStatus === "failed"
                  ? "전문 종합 분석이 실패해 수록하지 않았습니다. 아래 수치는 자동 산정 결과입니다."
                  : "전문 종합 분석을 실행하지 않았습니다. 아래 수치는 자동 산정 결과이며 전문가 검토를 거치지 않았습니다."}
            </PdfText>
          </Panel>
        </>
      ),
    },
    {
      key: "sum-key",
      stretch: rowsStretch(keyRows.length),
      render: (x) => (
        <>
          <H3>핵심 수치 한눈에</H3>
          <TwoColTable rows={keyRows} x={x} />
        </>
      ),
    },
  ];

  if (landRows.length > 0) {
    blocks.push({
      key: "sum-land",
      stretch: rowsStretch(landRows.length),
      render: (x) => (
        <>
          <H3>토지 정보·시세 (지번 조회 · VWorld/국토부 실거래가)</H3>
          <TwoColTable rows={landRows} x={x} />
          <PdfText style={[styles.muted, { marginTop: 4 }]}>
            ※ 추정가는 실거래 통계 기반 참고치로 감정평가가 아닙니다. 규제·저촉 여부는{" "}
            {brand.legalAdvisor} 및 관할청 확인을 권장합니다.
          </PdfText>
        </>
      ),
    });
  }
  if (input.profit) {
    const profit = input.profit;
    blocks.push({
      key: "sum-profit",
      stretch: PANEL_STRETCH,
      render: (x) => <ProfitKpiBox profit={profit} brand={brand} sectionNum={sec.profit} x={x} />,
    });
  }
  return blocks;
}

/** 토지 정보·시세 (① 지번 조회 결과) — 지목·형상·도로접면·토지이용계획·추정가. */
function landInfoRows(land: NonNullable<ReportInputs["land"]>): Rows2 {
  const eok = (v: number) =>
    `${(v / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}억원`;
  const rows: Rows2 = [];
  if (land.jimok || land.landUseSituation) {
    rows.push([
      "지목 / 이용상황",
      `${land.jimok ?? "미상"}${land.landUseSituation ? ` / ${land.landUseSituation}` : ""}`,
    ]);
  }
  const phys = [
    land.landShape ? `형상 ${land.landShape}` : null,
    land.landHeight ? `지세 ${land.landHeight}` : null,
    land.roadSide ? `도로접면 ${land.roadSide}` : null,
    land.roadVerdict ? `접도 ${land.roadVerdict}` : null,
  ].filter(Boolean);
  if (phys.length > 0) rows.push(["토지 특성", phys.join(" · ")]);
  if (land.useAttrs && land.useAttrs.length > 0) {
    rows.push([
      "토지이용계획",
      `${land.useAttrs.slice(0, 8).join(", ")}${land.useAttrs.length > 8 ? ` 외 ${land.useAttrs.length - 8}건` : ""}`,
    ]);
  }
  if (land.publicPricePerSqm && land.publicPricePerSqm > 0) {
    rows.push([
      `개별공시지가${land.publicPriceYear ? ` (${land.publicPriceYear})` : ""}`,
      `${fmtNum(land.publicPricePerSqm)}원/㎡ · 총 ${eok(land.publicPricePerSqm * land.areaSqm)}`,
    ]);
  }
  if (land.landTrades) {
    rows.push([
      "실거래 기반 추정 토지가",
      `${eok(land.landTrades.estimatedPrice)} (${land.landTrades.sampleCount}건${land.landTrades.ratioToJiga > 0 ? ` · 공시지가 ${land.landTrades.ratioToJiga}배` : ""})`,
    ]);
  }
  if (land.buildingPrice) {
    rows.push([
      "기존 건물 추정가",
      `${eok(land.buildingPrice.value)} (${land.buildingPrice.method})`,
    ]);
  }
  if (land.newbuild && land.newbuild.resTradeCount > 0) {
    rows.push([
      "인근 신축 주거 시세",
      `㎡당 ${fmtNum(Math.round(land.newbuild.resTradeUnitWon / 10000))}만원 (매매 ${land.newbuild.resTradeCount}건 중앙값)`,
    ]);
  }
  if (land.permits && land.permits.length > 0) {
    rows.push([
      "건축 인허가 이력",
      land.permits
        .map((p) => `${p.permitDay || ""} ${p.archGb || p.mainUse || "건축물"}(${p.status})`)
        .join(" / "),
    ]);
  }
  return rows;
}

function ProfitKpiBox({
  profit,
  brand,
  sectionNum,
  x,
}: {
  profit: NonNullable<ReportInputs["profit"]>;
  brand: BrandConfig;
  sectionNum?: string;
  x: number;
}) {
  const irrColor = profit.irr < 0 ? "#DC2626" : profit.irr < 10 ? COLORS.GRAY : brand.primaryColor;
  const netColor = profit.netProfit < 0 ? "#DC2626" : COLORS.DARK;
  // C1/B8 — 토지가 가정값 미확정이면 여기서도 IRR·순이익 큰 숫자 대신 시나리오 비교로
  // 안내한다(표지·사업성 섹션과 같은 규칙). 큰 숫자만 보고 지나치는 독자가 많아서,
  // "판정 보류" 글자 바로 옆에 확정형 숫자를 크게 보여주면 그 글자가 무의미해진다.
  const landGate = Boolean(profit.landScenarios && profit.landScenarios.length > 1);
  return (
    <Panel x={x} color={brand.primaryColor} bg={COLORS.CORAL_LIGHT}>
      <PdfText style={{ fontSize: 11, fontWeight: 700, color: brand.primaryColor, marginBottom: 6, fontFamily: T }}>
        ■ 사업성 핵심 지표 {profit.verdict?.kind === "hold" ? "— 판정 보류(가정 미확인)" : ""}
      </PdfText>
      {landGate ? (
        <PdfText style={{ fontSize: 9.5, color: COLORS.DARK, fontFamily: T }}>
          토지가·분양가가 초기 기본값이라 IRR·순이익을 확정 수치로 보여드리지 않습니다.
          {sectionNum ? ` 토지가 가정별(입력/공시지가/실거래) 비교표는 ${sectionNum}장 참고.` : ""}
        </PdfText>
      ) : (
        <View style={{ flexDirection: "row", gap: 12 }}>
          <KpiMini label="자기자본 IRR(단순)" value={`${profit.irr.toFixed(1)}%`} valueColor={irrColor} />
          <KpiMini label="세후 순이익(가정 세율)" value={fmtEok(profit.netProfit)} valueColor={netColor} />
          <KpiMini label="ROE" value={`${profit.roe.toFixed(1)}%`} />
          <KpiMini label="손익분기 분양률" value={`${profit.breakEvenSalesRate.toFixed(0)}%`} />
        </View>
      )}
    </Panel>
  );
}

/* ─────────────────────────── 건축 규모 검토 ─────────────────────────── */
function scaleBlocks({ input, brand, sec }: Ctx): FillBlock[] {
  const s = input.scale;
  const inputRows: Rows2 = [
    ["대지면적", formatArea(s.landAreaSqm)],
    ["용도지역", s.zoneName],
    ["건폐율", `${s.coverRatio}%`],
    ["용적률", `${s.floorRatio}%`],
    [
      "전면도로",
      `${s.roadWidth}m${
        s.roadWidthSource === "assumed"
          ? " (가정값 — 인접 도로 존재만 조회, 폭 실측 아님)"
          : s.roadWidthSource === "roadside"
            ? " (도로접면 코드 기준 추정 — 실측 아님)"
            : " (사용자 입력)"
      }`,
    ],
    ["층고", `1층 ${s.floor1HeightM ?? 3.5}m · 기준층 ${s.floorHeightM ?? 3.5}m`],
  ];
  const resultRows: Rows2 = [
    ["1층 총바닥면적 (건폐율 입력값)", formatArea(s.buildingArea)],
    ...(s.groundParkingArea > 0
      ? ([
          [
            `└ 1층 지상주차 점유 (${s.groundSpaces}대 × ${s.parkingUnitArea}㎡, ${s.pilotiMode ? "필로티" : "벽체식"})`,
            `− ${formatArea(s.groundParkingArea)}`,
          ],
          [
            s.floor1Indoor <= 0 ? "1층 주차 외 바닥면적 (1층 전체 주차)" : "1층 주차 외 바닥면적 (코어·공용 미반영)",
            formatArea(s.floor1Indoor),
          ],
        ] as Rows2)
      : []),
    [`${AREA_TERMS.farCapGfa} (산술값)`, formatArea(s.legalFloorArea)],
    [AREA_TERMS.farEstimateGfa, formatArea(s.actualFloorArea)],
    [AREA_TERMS.totalGfa, formatArea(s.totalFloorArea ?? s.actualFloorArea)],
    ["층수 · 높이", `${s.floorLabel ?? "-"} · ${(s.heightM ?? 0).toFixed(1)}m (${s.heightNote ?? "층고 합"})`],
    ["정북 일조", s.sunlightApplied ? `적용 · 손실 ${s.sunlightLoss.toFixed(1)}%` : "해당 없음 (용도지역)"],
    [
      "주차장 배치",
      `지상 ${s.groundSpaces}대 / 지하 ${s.basementSpaces}대 (총 ${s.parkingSpaces}대, ${PLACEMENT_LABEL[s.parkingPlacement] ?? s.parkingPlacement})`,
    ],
  ];

  const blocks: FillBlock[] = [
    {
      key: "sc-input",
      gap: SECTION_GAP,
      stretch: rowsStretch(inputRows.length),
      render: (x) => (
        <>
          <H2>{sec.scale}. 건축 규모 검토</H2>
          <H3>(a) 입력 조건</H3>
          <TwoColTable rows={inputRows} x={x} />
          {s.ordinanceSource && (
            <PdfText style={[styles.smallText, { marginTop: 4, color: "#6b7280" }]}>
              ※ 상한 근거 — {s.ordinanceSource}
            </PdfText>
          )}
        </>
      ),
    },
    {
      key: "sc-result",
      stretch: rowsStretch(resultRows.length),
      render: (x) => (
        <>
          <H3>(b) 산정 결과</H3>
          <TwoColTable rows={resultRows} x={x} />
        </>
      ),
    },
  ];

  if (s.isReducingFloor1) {
    blocks.push({
      key: "sc-piloti",
      gap: 10,
      stretch: PANEL_STRETCH,
      render: (x) => (
        <Panel x={x} color={brand.primaryColor} bg={COLORS.CORAL_LIGHT} pad={9}>
          <PdfText style={{ fontSize: 10, fontWeight: 700, color: brand.primaryColor, fontFamily: T }}>필로티 구조 가정</PdfText>
          <PdfText style={{ fontSize: 9.5, marginTop: 3, color: COLORS.DARK, fontFamily: T }}>
            1층 주차 {formatArea(s.groundParkingArea)}를 바닥면적 불산입으로 가정했습니다 (건축법 시행령 제119조 제1항 제3호 다목 — 필로티 등이 공중 통행·차량 통행·주차에 전용되는 경우 등 요건 충족 시). 개방 정도·용도 요건은 설계 단계에서 확인이 필요합니다.
          </PdfText>
        </Panel>
      ),
    });
  }

  if (s.sunlightApplied) {
    blocks.push({
      key: "sc-sun",
      stretch: 62,
      render: (x) => (
        <>
          <H3>(c) 일조권 손실 다이어그램 (정북단면도)</H3>
          <View style={[styles.frame, { padding: 10 }]}>
            <SunlightDiagram
              svgHeight={140 + x}
              sunlightLoss={s.sunlightLoss}
              buildingArea={s.buildingArea}
              groundParkingArea={s.groundParkingArea}
              showParking={s.groundParkingArea > 0}
              heightM={s.heightM ?? (s.floorsExact ?? 1) * (s.floorHeightM ?? 3.5)}
              floorHeightM={s.floorHeightM ?? 3.5}
              rule={s.sunlightRule ?? "revised"}
            />
            <PdfText style={[styles.muted, { marginTop: 4 }]}>
              ※ 적용: {SUNLIGHT_RULE_META[s.sunlightRule ?? "legacy"].basis} · {SUNLIGHT_RULE_META[s.sunlightRule ?? "legacy"].effective}. 기준일 {s.ruleBasisDate ?? input.reviewDate}({s.ruleBasisIsPermitDate ? "허가·신고 신청 예정일" : "검토일"}) — 개정 규정은 2026.11.12 이후 신청분부터 적용(부칙). 정북단면 모식도입니다.
              {s.groundParkingArea > 0
                ? s.isReducingFloor1
                  ? " 1층 남측 일부에 필로티 주차(시행령 119조 1항 2호 가목 4, 건축면적 제외)를 음영 표시."
                  : " 1층 남측 일부에 벽체식 지상주차(건축면적 산입)를 음영 표시."
                : ""}
            </PdfText>
          </View>
        </>
      ),
    });
    if (s.sunlightCompare) blocks.push(...sunlightCompareBlocks(s, brand));
  } else {
    blocks.push({
      key: "sc-sun-none",
      gap: 10,
      render: () => (
        <PdfText style={[styles.smallText, { fontFamily: T }]}>
          (c) 정북 일조 높이제한 — {s.zoneName}은 적용 대상(전용·일반주거지역)이 아니어서 단면도를 싣지 않습니다. 가로구역별 최고높이·지구단위계획 높이 기준은 별도 확인 대상입니다.
        </PdfText>
      ),
    });
  }

  if (input.visualization3D) {
    const main = input.visualization3D;
    const massFacts: Rows2 = [
      ["층수 · 높이", `${s.floorLabel ?? "-"} · ${(s.heightM ?? 0).toFixed(1)}m`],
      ["1층 층바닥면적", formatArea(s.buildingArea)],
      ["지상 연면적 (추정)", formatArea(s.actualFloorArea)],
      ["주차", `지상 ${s.groundSpaces}대 · 지하 ${s.basementSpaces}대`],
    ];
    const views = input.visualization3DViews;
    const sides = [
      views?.south ? { src: views.south, cap: "남측(도로) 정면 — 층 번호·높이" } : null,
      views?.north
        ? { src: views.north, cap: sunlightSectionAllowed(s) ? "북측 정면 — 정북 일조사선 후퇴(계단)" : "북측 정면" }
        : null,
    ].filter((v): v is { src: string; cap: string } => v !== null);
    const note = (
      <PdfText style={[styles.muted, { marginTop: 6 }]}>
        ※ 입력된 건폐율·용적률{sunlightSectionAllowed(s) ? "·정북 일조사선" : ""}·주차 배치가 모두 반영된 3D 매스(치수 m·층 번호 표기). 회전 가능한 인터랙티브 버전은 시뮬레이터에서 확인하세요.
      </PdfText>
    );
    blocks.push({
      key: "sc-3d",
      stretch: 170,
      render: (x) => (
        <>
          <H3>(d) 3D 매스 시각화</H3>
          {/* 3D 는 4:3 이라 한 줄을 혼자 쓰면 양옆이 빈다 — 그림은 칸을 꽉 채우고 옆에 읽는 값을 붙인다 */}
          <View style={[styles.frame, { flexDirection: "row", height: 186 + x }]}>
            {/* 칸이 4:3 보다 길어지면 그림을 자르지 않고, 바닥에 붙인 뒤 위를 하늘색으로 이어 준다 */}
            <View style={{ width: Math.min(365, ((184 + x) * 4) / 3), height: 184 + x }}>
              <View style={{ height: (184 + x) / 2, backgroundColor: "#E9EEF4" }} />
              <View style={{ height: (184 + x) / 2, backgroundColor: "#EAEAE8" }} />
              <PdfImage
                src={main}
                style={{ position: "absolute", top: 0, left: 0, width: Math.min(365, ((184 + x) * 4) / 3), height: 184 + x, objectFit: "contain", objectPositionY: "100%" }}
              />
            </View>
            <View style={{ flex: 1, backgroundColor: COLORS.CREAM, paddingHorizontal: 14, paddingVertical: 10, justifyContent: "space-around" }}>
              {massFacts.map(([k, v]) => (
                <View key={k}>
                  <PdfText style={{ fontSize: 8.5, color: COLORS.GRAY, fontFamily: T }}>{k}</PdfText>
                  <PdfText style={{ fontSize: 10.5, fontWeight: 700, marginTop: 2, color: COLORS.DARK, fontFamily: T }}>{v}</PdfText>
                </View>
              ))}
            </View>
          </View>
          {sides.length === 0 ? note : null}
        </>
      ),
    });
    if (sides.length > 0) {
      blocks.push({
        key: "sc-3d-sides",
        gap: 6,
        stretch: 60,
        render: (x) => (
          <>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {sides.map((v) => (
                <View key={v.cap} style={[styles.frame, { flex: 1, backgroundColor: COLORS.CREAM, padding: 6 }]}>
                  <PdfImage src={v.src} style={{ width: "100%", height: 125 + x, objectFit: "contain" }} />
                  <PdfText style={[styles.muted, { marginTop: 3, textAlign: "center" }]}>{v.cap}</PdfText>
                </View>
              ))}
            </View>
            {note}
          </>
        ),
      });
    }
  }

  if (input.realPhoto) {
    const photo = input.realPhoto;
    blocks.push({
      key: "sc-photo",
      stretch: 105,
      render: (x) => (
        <>
          <H3>({input.visualization3D ? "e" : "d"}) 실사 예상 이미지</H3>
          <PdfImage src={photo} style={{ width: "100%", height: 200 + x, objectFit: "cover", borderRadius: 3 }} />
          <PdfText style={[styles.muted, { marginTop: 5 }]}>
            ※ 3D 매스를 바탕으로 AI가 그린 예상 이미지입니다. 층수·면적·높이는 본문의 산정값을 기준으로 보시고, 외장 마감·주변 모습은 실제와 다를 수 있습니다.
          </PdfText>
        </>
      ),
    });
  }
  return blocks;
}

/** 개정 전·후 비교 — 층별 이격 + 실제 연면적 차이. 시뮬레이터 [개정 전 보기] 카드와 같은 표. */
function sunlightCompareBlocks(s: ReportInputs["scale"], brand: BrandConfig): FillBlock[] {
  const c = s.sunlightCompare!;
  const diff = c.revisedActualFloorArea - c.legacyActualFloorArea;
  const gained = c.byFloor.filter((r) => r.gainM > 0.01);
  const cards = [
    { label: "개정 전 실제 연면적", value: formatArea(c.legacyActualFloorArea), sub: `손실 ${c.legacyLoss.toFixed(1)}%`, accent: false },
    { label: "개정 후 실제 연면적", value: formatArea(c.revisedActualFloorArea), sub: `손실 ${c.revisedLoss.toFixed(1)}%`, accent: true },
    {
      label: "차이 (개정 후 − 전)",
      value: `${diff >= 0 ? "+" : ""}${Math.round(diff).toLocaleString("ko-KR")}㎡`,
      sub: `${diff >= 0 ? "+" : ""}${(diff / 3.305785).toFixed(1)}평 · ${gained.length > 0 ? gained.map((r) => `${r.floor}F`).join("·") + " 이격 완화" : "차이 없음"}`,
      accent: diff > 0,
    },
  ];
  const parts = chunkRows(c.byFloor, 12);
  return parts.map((part, pi) => ({
    key: `sc-compare-${pi}`,
    gap: pi === 0 ? 12 : 8,
    stretch: (part.length + 1) * 8,
    render: (x) => (
      <>
        {pi === 0 ? (
          <>
            <H3>(c-1) 일조 규칙 개정 전·후 비교 — 무엇이 좋아졌나</H3>
            <View style={{ flexDirection: "row", gap: 6, marginBottom: 8 }}>
              {cards.map((k) => (
                <View
                  key={k.label}
                  style={{
                    flex: 1,
                    padding: 8,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: k.accent ? brand.primaryColor : COLORS.LIGHT_GRAY,
                    backgroundColor: k.accent ? COLORS.CREAM : "#FFFFFF",
                  }}
                >
                  <PdfText style={{ fontSize: 8, color: COLORS.GRAY, marginBottom: 2 }}>{k.label}</PdfText>
                  <PdfText style={{ fontSize: 12, fontWeight: 700, color: k.accent ? brand.primaryColor : COLORS.DARK }}>{k.value}</PdfText>
                  <PdfText style={{ fontSize: 7.5, color: COLORS.GRAY, marginTop: 2 }}>{k.sub}</PdfText>
                </View>
              ))}
            </View>
          </>
        ) : null}
        <GridTable rows={part.length + 1} x={x}>
          <DetailRow>
            <DetailCell header text={pi === 0 ? "층" : "층 (계속)"} width="12%" align="center" />
            <DetailCell header text="층 상단 높이" width="22%" align="center" />
            <DetailCell header text="개정 전 이격" width="22%" align="center" />
            <DetailCell header text="개정 후 이격" width="22%" align="center" />
            <DetailCell header text="완화" width="22%" align="center" />
          </DetailRow>
          {part.map((r, i) => (
            <DetailRow key={r.floor} last={i === part.length - 1}>
              <DetailCell text={`${r.floor}F`} width="12%" align="center" />
              <DetailCell text={`${r.heightM.toFixed(1)}m`} width="22%" align="center" />
              <DetailCell text={`${r.legacyM.toFixed(2)}m`} width="22%" align="center" />
              <DetailCell text={`${r.revisedM.toFixed(2)}m`} width="22%" align="center" bold={r.gainM > 0.01} />
              <DetailCell text={r.gainM > 0.01 ? `−${r.gainM.toFixed(2)}m` : "—"} width="22%" align="center" bold={r.gainM > 0.01} />
            </DetailRow>
          ))}
        </GridTable>
        {pi === parts.length - 1 ? (
          <PdfText style={[styles.muted, { marginTop: 4 }]}>
            ※ 개정 전 = 시행령 제86조①(10m 이하 1.5m · 초과 h/2). 개정 후 = 건축법 제61조①(2026.8.11 개정 · 11.12 시행 — 10m 이하 1.5m · 10~17m 5m 고정 · 17m 초과 h/2). 17m에서 두 규칙이 만나므로 차이는 10~17m 구간(통상 3~4층)에서만 생기며, 개정 후가 불리해지는 높이는 없습니다. 조례가 더 큰 거리를 정할 수 있으니 관할 확인 필요. 부칙 제4조(적용례): 개정 기준은 2026.11.12 이후 건축허가 신청(건축위원회 심의 신청 포함)·건축신고분부터 적용되고, 그 전 접수분은 개정 전 기준입니다. 조례로 더 큰 이격을 정할 수 있어 1.5m·5m는 최소치입니다.
          </PdfText>
        ) : null}
      </>
    ),
  }));
}

/* ─────────────── 층별 개요 · 법규 검토 (플렉시티식 상세) ─────────────── */
function floorDetailBlocks({ input, brand, sec }: Ctx): FillBlock[] {
  const s = input.scale;
  const ft = s.floorTable!;
  const W = { floor: "12%", area: "30%", setback: "20%", note: "38%" };
  const pilotiDeduct = s.isReducingFloor1 ? s.groundParkingArea : 0;
  const overCov = s.legalCovMax != null && s.coverRatio > s.legalCovMax;
  const overFar = s.legalFarMax != null && s.floorRatio > s.legalFarMax;
  // A8 — 지구단위계획구역 등 상한 자체가 바뀔 수 있는 미확인 규제가 남아 있으면 "상한
  // 이내"로 확정하지 않는다(판정 보류). 기준·근거란에 이미 "지구단위계획 미확인"이라고
  // 써 놓고 판정만 확정형으로 "상한 이내"라 적던 자기모순을 없앤다.
  const capConfirmable = capVerdictConfirmable(s);
  const capVerdict = (over: boolean) => (over ? "초과" : capConfirmable ? "상한 이내" : "판정 보류");

  const legal = [
    { item: "용도지역", plan: s.zoneName, basis: s.ordinanceSource ?? "조회값", verdict: "—", over: false },
    { item: "건폐율", plan: s.coverRatio + "%", basis: "조례·시행령 상한 " + (s.legalCovMax ?? "-") + "% 대비" + (capConfirmable ? "" : " (지구단위계획 확인 전)"), verdict: capVerdict(overCov), over: overCov },
    { item: "용적률", plan: s.floorRatio + "%", basis: "조례·시행령 상한 " + (s.legalFarMax ?? "-") + "% 대비 (기준·허용·상한용적률 미확인)", verdict: capVerdict(overFar), over: overFar },
    {
      item: "일조 높이제한",
      plan: sunlightSectionAllowed(s) ? `적용 (정북 사선 · ${SUNLIGHT_RULE_META[s.sunlightRule ?? "revised"].short})` : "미적용",
      basis: !sunlightSectionAllowed(s)
        ? "전용·일반주거지역만 적용 — 이 용도지역은 대상 아님"
        : s.sunlightRule === "legacy"
          ? "건축법 시행령 제86조① (2026.11.11 이전 신청분) — 10m 이하 1.5m · 초과부 h/2"
          : "건축법 제61조① (2026.11.12 이후 신청분) — 10m 이하 1.5m · 10~17m 5m · 17m 초과 h/2",
      verdict: sunlightSectionAllowed(s) ? "반영" : "해당 없음",
      over: false,
    },
    {
      item: "부설주차장",
      plan: s.parkingSpaces + "대 (지상 " + s.groundSpaces + " · 지하 " + s.basementSpaces + ")",
      basis: (s.parkingBasisLabel ?? "-") + ` (${s.parkingLegalBasis ?? "근거 확인 필요"}) · 배치 검토 미실시`,
      verdict: "대수 산정",
      over: false,
    },
    {
      item: "층수 · 높이",
      plan: (s.floorLabel ?? "-") + " · " + (s.heightM ?? 0).toFixed(1) + "m",
      basis: (s.heightNote ?? "층고 합") + " · 가로구역별 최고높이 등 별도 확인",
      verdict: "참고",
      over: false,
    },
  ];
  const floorRows = [
    ...groupFloorRows([...ft.rows].reverse().map((r) => ({ label: r.floor + "F", area: r.areaSqm, setback: r.legalSetbackM, note: r.note }))).map((g) => ({ ...g, below: false })),
    ...groupFloorRows(ft.basement.map((b) => ({ label: "B" + b.level, area: b.areaSqm, setback: 0, note: b.note }))).map((g) => ({ ...g, below: true })),
  ];
  const parts = chunkRows(floorRows, 14);
  const stackN = stackRows(ft);
  const useAttrs = input.land?.useAttrs ?? [];
  const attrParts = useAttrs.length > 0 ? chunkRows(useAttrs, 14) : [];

  const blocks: FillBlock[] = [
    {
      // 막대(한눈에 보는 비례) + 표(정확한 수치)를 이어서 — 사업 개요와 중복해 그리지 않는다(B5).
      key: "fl-stack",
      gap: SECTION_GAP,
      stretch: Math.min(110, stackN * 7),
      render: (x) => (
        <>
          <H2>{sec.scale}-1. 층별 개요 · 법규 검토</H2>
          <H3>(a) 층별 개요표</H3>
          <View style={[styles.frame, { padding: 8, backgroundColor: "white" }]}>
            <FloorStackDiagram table={ft} brand={brand} x={x} />
            <PdfText style={[styles.muted, { marginTop: 4 }]}>
              ※ 막대 길이 = 층별 바닥면적. {sunlightSectionAllowed(s) ? "정북 일조사선(건축법 61조① — 10m 이하 1.5m · 10~17m 5m · 초과 h/2)으로 상층부가 줄어드는 모습입니다. " : ""}
              지하는 주차 전용(용적률 산정 연면적 제외, 시행령 119조①4). 아래 표와 동일한 계산원입니다.
            </PdfText>
          </View>
        </>
      ),
    },
    ...parts.map((part, pi): FillBlock => {
      const last = pi === parts.length - 1;
      const n = part.length + 1 + (last ? 2 + (pilotiDeduct > 0 ? 1 : 0) : 0);
      return {
        key: `fl-table-${pi}`,
        gap: 8,
        stretch: n * 9,
        render: (x) => (
          <>
            <GridTable rows={n} x={x}>
              <DetailRow>
                <DetailCell header text={pi === 0 ? "층" : "층 (계속)"} width={W.floor} align="center" />
                <DetailCell header text="바닥면적" width={W.area} align="center" />
                <DetailCell header text="정북 법정이격" width={W.setback} align="center" />
                <DetailCell header text="비고" width={W.note} />
              </DetailRow>
              {part.map((g, i) => (
                <DetailRow key={(g.below ? "b" : "f") + g.label} last={!last && i === part.length - 1}>
                  <DetailCell text={g.label} width={W.floor} align="center" bold color={g.below ? COLORS.GRAY : undefined} />
                  <DetailCell text={formatArea(g.area) + (g.count > 1 ? ` × ${g.count}개 층` : "")} width={W.area} align="right" color={g.below ? COLORS.GRAY : undefined} />
                  <DetailCell text={g.setback > 0 ? g.setback.toFixed(2) + "m" : "—"} width={W.setback} align="center" color={g.below ? COLORS.GRAY : undefined} />
                  <DetailCell text={g.note} width={W.note} color={COLORS.GRAY} />
                </DetailRow>
              ))}
              {last ? (
                <>
                  <DetailRow>
                    <DetailCell text="지상 합계" width={W.floor} align="center" bold header />
                    <DetailCell text={formatArea(ft.sumGroundSqm)} width={W.area} align="right" bold header />
                    <DetailCell text="" width={W.setback} header />
                    <DetailCell
                      text={"용적률 상한 산술값 " + formatArea(s.legalFloorArea) + (s.sunlightApplied ? " 대비 일조 손실 " + s.sunlightLoss.toFixed(1) + "%" : "")}
                      width={W.note}
                      header
                    />
                  </DetailRow>
                  {pilotiDeduct > 0 && (
                    <DetailRow>
                      <DetailCell text="" width={W.floor} />
                      <DetailCell text={"− " + formatArea(pilotiDeduct)} width={W.area} align="right" color={COLORS.GRAY} />
                      <DetailCell text="" width={W.setback} />
                      <DetailCell text="필로티 주차 — 바닥면적 불산입 가정 (요건 충족 시)" width={W.note} color={COLORS.GRAY} />
                    </DetailRow>
                  )}
                  <DetailRow last>
                    <DetailCell text="" width={W.floor} />
                    <DetailCell text={formatArea(s.actualFloorArea)} width={W.area} align="right" bold color={brand.primaryColor} />
                    <DetailCell text="" width={W.setback} />
                    <DetailCell text="입력 조건 기준 추정 연면적 (화면 표시값과 같은 계산원)" width={W.note} bold color={brand.primaryColor} />
                  </DetailRow>
                </>
              ) : null}
            </GridTable>
            {last ? (
              <PdfText style={[styles.smallText, { marginTop: 4 }]}>
                {ft.precise
                  ? "※ 실형상 정밀 계산 — 지적 폴리곤을 건폐율만큼 축소한 바닥판을 층별로 정북 인접 대지경계선 기준 법정 이격(법 제61조①)으로 클리핑해 산정했습니다. 화면 KPI·3D 매스와 동일 수식입니다."
                  : "※ 층별 면적은 정북 깊이(√건축면적) 근사 모델로, 화면 KPI와 동일한 수식입니다. 지번 조회로 실형상을 반영하면 지적 폴리곤 기준 정밀 계산으로 전환됩니다."}
              </PdfText>
            ) : null}
          </>
        ),
      };
    }),
    {
      key: "fl-legal",
      stretch: (legal.length + 1) * 10,
      render: (x) => (
        <>
          <H3>(b) 법규 검토표</H3>
          <GridTable rows={legal.length + 1} x={x}>
            <DetailRow>
              <DetailCell header text="항목" width="16%" />
              <DetailCell header text="계획" width="26%" />
              <DetailCell header text="기준 · 근거" width="46%" />
              <DetailCell header text="판정" width="12%" align="center" />
            </DetailRow>
            {legal.map((r, i) => (
              <DetailRow key={r.item} last={i === legal.length - 1}>
                <DetailCell text={r.item} width="16%" bold />
                <DetailCell text={r.plan} width="26%" />
                <DetailCell text={r.basis} width="46%" color={COLORS.GRAY} />
                <DetailCell
                  text={r.verdict}
                  width="12%"
                  align="center"
                  bold
                  color={r.over ? "#DC2626" : r.verdict === "적합" || r.verdict === "반영" ? "#15803D" : COLORS.GRAY}
                />
              </DetailRow>
            ))}
          </GridTable>
          <PdfText style={[styles.smallText, { marginTop: 4 }]}>
            ※ 판정은 입력값 기준 자동 검토이며 인허가 판단이 아닙니다. 지구단위계획·가로구역별 높이제한·문화재 앙각 등 개별 규제는 토지이음과 관할 지자체에서 별도 확인이 필요합니다.
          </PdfText>
        </>
      ),
    },
    ...attrParts.map((part, pi): FillBlock => ({
      key: `fl-attrs-${pi}`,
      gap: pi === 0 ? 12 : 8,
      stretch: (part.length + 1) * 8,
      render: (x) => (
        <>
          {pi === 0 ? <H3>(c) 토지이용계획 지역·지구 등 (전체)</H3> : null}
          <GridTable rows={part.length + 1} x={x}>
            <DetailRow>
              <DetailCell header text="#" width="8%" align="center" />
              <DetailCell header text={pi === 0 ? "지역 · 지구 · 구역" : "지역 · 지구 · 구역 (계속)"} width="66%" />
              <DetailCell header text="관계" width="26%" align="center" />
            </DetailRow>
            {part.map((raw, i) => {
              const conflict = raw.includes("(저촉)");
              const touching = raw.includes("(접함)");
              const name = raw.replace(/\((저촉|접함)\)/, "").trim();
              const no = attrParts.slice(0, pi).reduce((a, p) => a + p.length, 0) + i + 1;
              return (
                <DetailRow key={raw + i} last={i === part.length - 1}>
                  <DetailCell text={String(no)} width="8%" align="center" color={COLORS.GRAY} />
                  <DetailCell text={name} width="66%" />
                  <DetailCell
                    text={conflict ? "저촉" : touching ? "접함" : "포함"}
                    width="26%"
                    align="center"
                    bold
                    color={conflict ? "#DC2626" : touching ? COLORS.GRAY : "#15803D"}
                  />
                </DetailRow>
              );
            })}
          </GridTable>
          {pi === attrParts.length - 1 ? (
            <PdfText style={[styles.smallText, { marginTop: 4 }]}>
              ※ 출처: VWorld NED 토지이용계획 속성. &quot;저촉&quot;은 해당 규제선이 필지 일부에 걸친다는 뜻입니다. 정확한 범위·행위제한은 토지이음(eum.go.kr) 확인이 필요합니다.
            </PdfText>
          ) : null}
        </>
      ),
    })),
  ];

  if (s.sunlightImpact) {
    const imp = s.sunlightImpact;
    blocks.push({
      key: "fl-impact",
      stretch: (imp.rows.length + 1) * 9,
      render: (x) => (
        <>
          <H3>
            ({attrParts.length > 0 ? "d" : "c"}) 북측 일조 영향 진단 — 동지 9~15시{sunlightSectionAllowed(s) ? "" : " (참고용 — 법정 일조 기준 적용 대상 아님)"}
          </H3>
          <GridTable rows={imp.rows.length + 1} x={x}>
            <DetailRow>
              <DetailCell header text="북측 경계에서" width="25%" align="center" />
              <DetailCell header text="최장 연속 일조" width="25%" align="center" />
              <DetailCell header text="총 일조" width="25%" align="center" />
              <DetailCell header text={sunlightSectionAllowed(s) ? "연속 2시간 기준" : "연속 2시간(참고)"} width="25%" align="center" />
            </DetailRow>
            {imp.rows.map((r, i) => (
              <DetailRow key={r.offsetM} last={i === imp.rows.length - 1}>
                <DetailCell text={`${r.offsetM}m`} width="25%" align="center" bold />
                <DetailCell text={`${r.maxRunH}시간`} width="25%" align="center" />
                <DetailCell text={`${r.totalH}시간`} width="25%" align="center" color={COLORS.GRAY} />
                <DetailCell
                  text={r.pass ? "충족" : sunlightSectionAllowed(s) ? "미달" : "참고"}
                  width="25%"
                  align="center"
                  bold
                  color={r.pass ? "#15803D" : sunlightSectionAllowed(s) ? "#DC2626" : COLORS.GRAY}
                />
              </DetailRow>
            ))}
          </GridTable>
          <PdfText style={[styles.smallText, { marginTop: 4 }]}>
            ※ {imp.basis}.{" "}
            {sunlightSectionAllowed(s)
              ? ""
              : "이 용도지역은 정북 일조 높이제한 적용 대상이 아닙니다 — 이 표는 법적 기준 충족 여부가 아니라 인접 대지에 미치는 그림자 영향을 참고로 보여줍니다. "}
            주변 기존 건물·지형은 미반영 — 계획 참고용이며 일조 분쟁 판단은 정밀 시뮬레이션·전문가 감정이 필요합니다.
          </PdfText>
        </>
      ),
    });
  }
  return blocks;
}

/* ─────────────────────── 주차장 계획 ─────────────────────── */
function parkingBlocks({ input, brand, sec }: Ctx): FillBlock[] {
  const s = input.scale;
  const raw = s.parkingRawSpaces ?? s.parkingSpaces;
  const tips = buildReductionTips({
    spaces: s.parkingSpaces,
    rawSpaces: raw,
    usageLabel: s.usageLabel ?? "선택 용도",
    facilityAreaSqm: s.legalFloorArea,
    groundSpaces: s.groundSpaces,
    floor1IndoorSqm: s.floor1Indoor,
  });
  const compact = compactCarAllowance(s.parkingSpaces);
  const totalParkingArea = s.parkingSpaces * s.parkingUnitArea;

  const placeLabel =
    s.parkingPlacement === "basement"
      ? "전량 지하"
      : s.parkingPlacement === "above"
        ? "전량 지상"
        : s.parkingPlacement === "mixed"
          ? "지상·지하 혼합"
          : "미배치";
  const calcRows: Rows2 = [
    ["적용 용도", s.usageLabel ?? "—"],
    ["산정 기준", s.parkingBasisLabel ?? "용도별 설치기준 (별표1)"],
    ["산정 근거(법령)", s.parkingLegalBasis ?? "주차장법 시행령 별표1 (근거 확인 필요)"],
    ["산정 모수(시설면적)", `${formatArea(s.legalFloorArea)} — 용적률 산정 연면적 상한 기준(주차시설 면적 제외 여부 확인 필요)`],
    ["법정 필요 대수", s.parkingRoundingNote ?? `${raw.toFixed(2)}대 → ${s.parkingSpaces}대`],
    ["1대당 계획면적 (계수)", `${s.parkingUnitArea}㎡ (주차칸 약 12.5㎡ + 차로·회전 — 화면과 같은 계수)`],
    ["주차장 계획면적 (계수 추정)", formatArea(totalParkingArea)],
    ["배치 가정", `${placeLabel} — 지상 ${s.groundSpaces}대 / 지하 ${s.basementSpaces}대${s.basementLevels && s.basementLevels.length ? ` → 지하 ${s.basementLevels.length}개 층` : ""}`],
    ["실제 배치 검토", "미실시 — 램프·차로·회전반경·기둥·코어·설비 공간 미반영"],
  ];
  const floor1Rows: Rows2 = [
    ["1층 지상주차 점유", formatArea(s.groundParkingArea)],
    ["1층 영업 가능 면적", s.floor1Indoor <= 0 ? "0㎡ — 1층 전체가 주차" : formatArea(s.floor1Indoor)],
    ["구조 방식", s.pilotiMode ? "필로티 (연면적 제외)" : "벽체식 (연면적 산입)"],
  ];
  const letterFloor1 = s.groundParkingArea > 0 ? "(b)" : null;
  const letterReduce = letterFloor1 ? "(c)" : "(b)";

  const blocks: FillBlock[] = [
    {
      key: "pk-calc",
      gap: SECTION_GAP,
      stretch: rowsStretch(calcRows.length),
      render: (x) => (
        <>
          <H2>{sec.parking}. 주차장 계획</H2>
          <H3>(a) 법정 주차대수 산정</H3>
          <TwoColTable rows={calcRows} x={x} />
        </>
      ),
    },
  ];
  if (letterFloor1) {
    blocks.push({
      key: "pk-floor1",
      stretch: rowsStretch(floor1Rows.length),
      render: (x) => (
        <>
          <H3>{letterFloor1} 1층 잠식 영향</H3>
          <TwoColTable rows={floor1Rows} x={x} />
        </>
      ),
    });
  }
  blocks.push({
    key: "pk-explain",
    gap: 10,
    stretch: PANEL_STRETCH,
    render: (x) => <ParkingExplainBox input={input} brand={brand} x={x} />,
  });

  const shown = tips.slice(0, 6);
  shown.forEach((t, i) => {
    const on = t.status === "applicable";
    blocks.push({
      key: `pk-tip-${t.id}`,
      gap: i === 0 ? 14 : 7,
      stretch: 14,
      render: (x) => (
        <>
          {i === 0 ? (
            <>
              <H3>{letterReduce} 주차대수·주차면적 줄이는 방법 — 법령 검토 체크리스트</H3>
              <PdfText style={{ fontSize: 9, lineHeight: 1.5, color: COLORS.GRAY, fontFamily: T, marginBottom: 8 }}>
                주차는 1층 영업면적과 지하 공사비를 동시에 잡아먹는 항목입니다. 아래는 현행 주차장법
                체계에서 검토할 수 있는 수단을 우선순위로 정리한 것입니다. 조례 위임 사항이 많아
                최종 적용은 관할 시·군·구 확인이 필요합니다.
              </PdfText>
            </>
          ) : null}
          <View
            style={{
              paddingHorizontal: 8,
              paddingVertical: 7 + x / 2,
              backgroundColor: on ? COLORS.CREAM : "#FFFFFF",
              borderWidth: 1,
              borderColor: on ? brand.primaryColor : COLORS.LIGHT_GRAY,
              borderStyle: "solid",
              borderRadius: 3,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 3 }}>
              <PdfText
                style={{
                  fontSize: 7.5,
                  fontWeight: 700,
                  color: on ? "#FFFFFF" : COLORS.GRAY,
                  backgroundColor: on ? brand.primaryColor : COLORS.LIGHT_GRAY,
                  paddingVertical: 1.5,
                  paddingHorizontal: 5,
                  borderRadius: 2,
                  fontFamily: T,
                  marginRight: 5,
                }}
              >
                {TIP_STATUS_LABEL[t.status]}
              </PdfText>
              <PdfText style={{ fontSize: 10, fontWeight: 700, color: COLORS.DARK, fontFamily: T, flex: 1 }}>{t.title}</PdfText>
            </View>
            <PdfText style={{ fontSize: 8.5, lineHeight: 1.5, color: COLORS.GRAY, fontFamily: T, marginBottom: 2 }}>{t.basis}</PdfText>
            <PdfText style={{ fontSize: 9, lineHeight: 1.55, color: COLORS.DARK, fontFamily: T }}>{t.action}</PdfText>
            {t.effect ? (
              <PdfText style={{ fontSize: 9, lineHeight: 1.5, color: brand.primaryColor, fontWeight: 700, fontFamily: T, marginTop: 2 }}>
                → {t.effect}
              </PdfText>
            ) : null}
          </View>
        </>
      ),
    });
  });

  if (compact > 0) {
    blocks.push({
      key: "pk-compact",
      gap: 8,
      stretch: PANEL_STRETCH,
      render: (x) => (
        <Panel x={x} color={brand.primaryColor} pad={9}>
          <PdfText style={{ fontSize: 9.5, lineHeight: 1.6, color: COLORS.DARK, fontFamily: T }}>
            <PdfText style={{ fontWeight: 700, color: brand.primaryColor }}>가장 먼저 볼 것 · </PdfText>
            법정 {s.parkingSpaces}대 중 <PdfText style={{ fontWeight: 700 }}>{compact}대</PdfText>
            까지는 경형 전용구획으로 채워도 설치기준을 충족한 것으로 봅니다(별표1 비고 12).
            조례 협의 없이 설계만으로 적용되는 유일한 수단이라, 1층 면적이 빠듯할 때 가장 먼저
            검토합니다.
          </PdfText>
        </Panel>
      ),
    });
  }
  blocks.push({
    key: "pk-note",
    gap: 8,
    render: () => (
      <PdfText style={{ fontSize: 8, lineHeight: 1.5, color: COLORS.GRAY, fontFamily: T }}>
        ※ 기준일 2026-08-28 시행 법령(주차장법·시행령·별표1) 기준입니다. 부설주차장 설치기준은
        지자체 조례가 시행령 기준의 1/2 범위에서 강화·완화할 수 있어(영 제6조 제2항), 실제
        적용 대수는 관할 조례 확인 후 확정해야 합니다.
      </PdfText>
    ),
  });
  return blocks;
}

/* ─────────────────────────── 비용·부담금 ─────────────────────────── */
function costBlocks({ input, brand, sec }: Ctx): FillBlock[] {
  const c = input.cost;
  const perPy = c.totalArea > 0 ? c.total / c.totalArea : 0;
  const items: {
    label: string;
    value: number;
    color: string;
  }[] = [
    { label: "지상 공사비", value: c.aboveCost, color: COLORS.ABOVE },
    { label: "지하층 공사비", value: c.basementCost, color: COLORS.BASEMENT },
    { label: "주차장 설치비", value: c.parkingCost, color: COLORS.PARKING },
    { label: "부대비", value: c.softCost, color: COLORS.SOFT },
    ...(c.farmEnabled
      ? [{ label: "농지보전부담금", value: c.farmCost, color: COLORS.FARM }]
      : []),
    ...(c.forestEnabled
      ? [
          {
            label: "대체산림자원조성비",
            value: c.forestCost,
            color: COLORS.FOREST,
          },
        ]
      : []),
    ...(c.devEnabled
      ? [{ label: "개발부담금", value: c.devCharge, color: COLORS.DEV }]
      : []),
  ].filter((i) => i.value > 0);
  const baseRows: Rows2 = [
    ["지상 공사비", `${formatPyeongAsArea(c.abovePyeong)} × ${c.aboveUnit}만원/평 = ${fmtEok(c.aboveCost)}`],
    ["지하층 공사비", `${formatPyeongAsArea(c.basementPyeong)} × ${c.aboveUnit}만원 × ${c.basementPremium}% = ${fmtEok(c.basementCost)}`],
    ["주차장 설치비 (지하층 공사비 외 대수)", fmtEok(c.parkingCost)],
    ["설계·감리·인입·예비비", fmtEok(c.softCost)],
  ];
  const feeRows: Rows2 = [
    ...(c.farmEnabled ? ([["농지보전부담금", fmtEok(c.farmCost)]] as Rows2) : []),
    ...(c.forestEnabled ? ([["대체산림자원조성비", fmtEok(c.forestCost)]] as Rows2) : []),
    ...(c.devEnabled ? ([["개발부담금", fmtEok(c.devCharge)]] as Rows2) : []),
  ];
  const blocks: FillBlock[] = [
    {
      key: "co-base",
      gap: SECTION_GAP,
      stretch: rowsStretch(baseRows.length),
      render: (x) => (
        <>
          <H2>{sec.cost}. 비용·부담금 산정</H2>
          <H3>(a) 기본 건축비</H3>
          <TwoColTable rows={baseRows} x={x} />
          {c.linkNotes && c.linkNotes.length > 0 && (
            <PdfText style={[styles.smallText, { marginTop: 4 }]}>※ 수량 연결: {c.linkNotes.join(" · ")}</PdfText>
          )}
        </>
      ),
    },
  ];
  if (feeRows.length > 0) {
    blocks.push({
      key: "co-fees",
      stretch: rowsStretch(feeRows.length),
      render: (x) => (
        <>
          <H3>(b) 부담금 (활성 항목)</H3>
          <TwoColTable rows={feeRows} x={x} />
        </>
      ),
    });
  }
  blocks.push(
    {
      key: "co-chart",
      stretch: Math.max(1, items.length) * 14,
      render: (x) => (
        <>
          <H3>{feeRows.length > 0 ? "(c)" : "(b)"} 비용 분해 차트</H3>
          <View style={[styles.frame, { padding: 10 }]}>
            <CostBarChart items={items} x={x} />
          </View>
        </>
      ),
    },
    {
      key: "co-total",
      stretch: 26,
      render: (x) => (
        <View style={{ backgroundColor: brand.primaryColor, paddingHorizontal: 16, paddingVertical: 14 + x / 2 }}>
          <PdfText style={{ color: COLORS.CORAL_LIGHT, fontSize: 10, fontFamily: T }}>
            건축·부대비 + 부담금 소계 (토지비·금융비 제외)
          </PdfText>
          <PdfText style={{ color: "white", fontSize: 26, fontWeight: 700, marginTop: 4, fontFamily: T }}>{fmtEok(c.total)}</PdfText>
          <PdfText style={{ color: COLORS.CORAL_LIGHT, fontSize: 9, marginTop: 4, fontFamily: T }}>
            연면적 평당 {c.totalArea > 0 ? fmtWon(perPy) : "0원"} · 총 {formatPyeongAsArea(c.totalArea)}
          </PdfText>
        </View>
      ),
    },
  );
  return blocks;
}

function CostBarChart({
  items,
  x: extra = 0,
}: {
  items: { label: string; value: number; color: string }[];
  x?: number;
}) {
  if (items.length === 0) {
    return (
      <Svg width="100%" height={40} viewBox="0 0 500 40">
        <SvgText
          x={250}
          y={24}
          textAnchor="middle"
          style={{ fontFamily: "Pretendard", fontSize: 10, color: COLORS.GRAY }}
        >
          표시할 비용 항목이 없습니다.
        </SvgText>
      </Svg>
    );
  }
  // D5 — 막대가 너무 작던 원인 2가지: ① viewBox 높이(h)와 실제 렌더 높이(h*0.55)가 달라
  // 세로로 짜부라져 있었고 ② 각 행을 <View>(react-pdf SVG 밖 레이아웃 노드)로 감싸
  // "SVG node of type VIEW is not currently supported" 경고와 함께 일부가 비정상 렌더됐다.
  // <View> 대신 SVG 전용 그룹(Fragment, 추가 DOM 없음)을 쓰고 viewBox=실제 높이로 맞춘다.
  const max = Math.max(...items.map((i) => i.value));
  const total = items.reduce((sum, i) => sum + i.value, 0);
  const rowH = 26 + extra / items.length;
  const barH = Math.min(26, rowH - 8);
  const top = 4;
  const h = top + items.length * rowH;
  return (
    <Svg width="100%" height={h} viewBox={`0 0 500 ${h}`}>
      {items.map((it, idx) => {
        const y = top + idx * rowH;
        const bar = max > 0 ? (it.value / max) * 260 : 0;
        const pct = total > 0 ? Math.round((it.value / total) * 100) : 0;
        return (
          <Fragment key={idx}>
            <SvgText
              x={5}
              y={y + barH / 2 + 4}
              style={{
                fontFamily: "Pretendard",
                fontSize: 10,
                color: COLORS.DARK,
              }}
            >
              {it.label}
            </SvgText>
            <Rect x={108} y={y} width={260} height={barH} fill={COLORS.LIGHT_GRAY} rx={3} />
            <Rect x={108} y={y} width={bar} height={barH} fill={it.color} rx={3} />
            <SvgText
              x={108 + bar + 4}
              y={y + barH / 2 + 4}
              style={{
                fontFamily: "Pretendard",
                fontSize: 10,
                color: COLORS.DARK,
              }}
            >
              {`${fmtEok(it.value)} (${pct}%)`}
            </SvgText>
          </Fragment>
        );
      })}
    </Svg>
  );
}

/* ─────────────────────────── 종합 분석 ─────────────────────────── */
function aiBlocks({ brand, sec }: Ctx, analysis: AIAnalysis): FillBlock[] {
  const list = (key: string, title: string, rows: string[], accent: string): FillBlock[] =>
    rows.map((text, i) => ({
      key: `${key}-${i}`,
      gap: i === 0 ? 14 : 4,
      stretch: 8,
      render: (x) => (
        <View style={{ paddingBottom: x }}>
          {i === 0 ? <H3>{title}</H3> : null}
          <NumberedRow num={i + 1} text={text} accent={accent} />
        </View>
      ),
    }));
  return [
    {
      key: "ai-summary",
      gap: SECTION_GAP,
      stretch: PANEL_STRETCH,
      render: (x) => (
        <>
          <H2>{sec.ai}. 부동산 IT 전문 종합 분석</H2>
          <H3>사업성 종합 평가</H3>
          <Panel x={x} color={brand.primaryColor} bg={COLORS.CORAL_LIGHT}>
            <PdfText style={styles.body}>{analysis.summary}</PdfText>
          </Panel>
        </>
      ),
    },
    ...list("ai-risk", `핵심 리스크 ${analysis.risks.length}가지`, analysis.risks, brand.primaryColor),
    ...list("ai-rec", `추천 검토 사항 ${analysis.recommendations.length}가지`, analysis.recommendations, COLORS.CORAL),
    {
      key: "ai-cost",
      gap: 14,
      stretch: PANEL_STRETCH,
      render: (x) => (
        <>
          <H3>평당 사업비 적정성</H3>
          <Panel x={x} color={COLORS.GRAY}>
            <PdfText style={styles.body}>{analysis.costAdequacy}</PdfText>
          </Panel>
        </>
      ),
    },
    {
      key: "ai-next",
      gap: 14,
      stretch: analysis.nextSteps.length * 8,
      render: (x) => (
        <>
          <H3>다음 단계 권고</H3>
          {analysis.nextSteps.map((step, i) => (
            <View key={`n-${i}`} style={{ flexDirection: "row", gap: 8, paddingBottom: 6 + x / analysis.nextSteps.length }}>
              <PdfText style={{ fontSize: 10, color: brand.primaryColor, fontFamily: T }}>□</PdfText>
              <PdfText style={[styles.body, { flex: 1 }]}>{step}</PdfText>
            </View>
          ))}
        </>
      ),
    },
  ];
}

/* ──────────────── 용도별 분양가·임대료 (선택 수록) ──────────────── */
function priceTableBlocks({ input, sec }: Ctx): FillBlock[] {
  const up = input.usePrices!;
  const priceRow = (r: {
    label: string;
    manPerPy: number;
    count: number;
    areaBasis: string;
    basis: string;
  }): [string, string] => [
    r.label,
    r.count > 0
      ? `${r.manPerPy.toLocaleString("ko-KR")}만원/평 (${r.areaBasis} · ${r.count}건 · ${r.basis})`
      : "주변 실거래 사례 없음",
  ];
  const sale = up.sale.map(priceRow);
  const rent = up.rentMonthly.map(priceRow);
  const shop: Rows2 = up.commercial.map((r) => [
    r.label,
    r.count > 0
      ? `${r.manPerPy.toLocaleString("ko-KR")}만원/평 (건물면적 기준 · ${r.count}건 · ${r.basis})`
      : "주변 실거래 사례 없음",
  ]);
  return [
    {
      key: "up-sale",
      gap: SECTION_GAP,
      stretch: rowsStretch(sale.length),
      render: (x) => (
        <>
          <H2>{sec.usePrices}. 용도별 분양가·임대료 참고표</H2>
          <PdfText style={[styles.muted, { marginBottom: 10 }]}>
            국토교통부 실거래가 공개시스템 · 최근 {up.periodMonths}개월 ㎡당 중앙값의
            평당 환산 — 분양가·임대료 설정 참고용 (감정평가 아님)
          </PdfText>
          <H3>(a) 용도별 분양가 (매매 실거래)</H3>
          <TwoColTable rows={sale} x={x} />
        </>
      ),
    },
    {
      key: "up-rent",
      stretch: rowsStretch(rent.length),
      render: (x) => (
        <>
          <H3>(b) 용도별 임대료 (월세 실거래 · 평당 월세)</H3>
          <TwoColTable rows={rent} x={x} />
        </>
      ),
    },
    {
      key: "up-shop",
      stretch: rowsStretch(shop.length),
      render: (x) => (
        <>
          <H3>(c) 상업 층별 매매</H3>
          <TwoColTable rows={shop} x={x} />
          <PdfText style={[styles.muted, { marginTop: 8 }]}>
            ※ 전용면적 기준 단가는 공급면적 환산 시 전용률(통상 70~80%)만큼 낮아집니다.
            상업·업무 임대료는 실거래 수집 한계가 있어 한국부동산원 지역별 임대료
            통계를 함께 확인하세요.
          </PdfText>
        </>
      ),
    },
  ];
}

/* ─────────────────────────── 사업성 분석 ─────────────────────────── */
function profitBlocks({ input, brand, sec }: Ctx): FillBlock[] {
  const p = input.profit!;
  // C1 — 토지가가 초기 기본값이라 buildInput이 [입력/공시지가/실거래] 시나리오를 함께 계산해
  // 뒀으면(landScenarios), IRR·ROE 큰 숫자 카드 대신 시나리오 비교표를 보여준다.
  const landGate = Boolean(p.landScenarios && p.landScenarios.length > 1);
  const irrColor = p.irr < 0 ? "#DC2626" : p.irr < 10 ? COLORS.GRAY : brand.primaryColor;
  const methodLabel =
    p.repaymentMethod === "bullet" ? "만기일시" : p.repaymentMethod === "amortized" ? "원리금균등" : "1년 거치";
  const modelLabel = p.revenueModel === "sales" ? "분양" : p.revenueModel === "rent" ? "임대" : "혼합";
  const costRows: Array<[string, number]> = [
    ["토지비 (취득세·등기 등 부대비 포함)", p.landCost],
    ["건축비 (지상+지하+주차+부대)", p.buildingCost],
    ["부담금 합계 (농지·산지·개발)", p.feesTotal],
    [`대출 이자 (사업기간 ${p.projectDurationMonths}개월)`, p.loanInterest],
  ];
  const mk = input.market;
  const marketRows: Array<[string, string]> = [];
  if (mk?.aptTrade)
    marketRows.push([`아파트 매매 평균 (${mk.aptTrade.count}건)`, `${mk.aptTrade.avgPy.toLocaleString("ko-KR")}만원/평 (중간 ${mk.aptTrade.medianPy.toLocaleString("ko-KR")})`]);
  if (mk?.nrgTrade)
    marketRows.push([`상업·업무 매매 평균 (${mk.nrgTrade.count}건)`, `${mk.nrgTrade.avgPy.toLocaleString("ko-KR")}만원/평`]);
  if (mk?.aptRent && mk.aptRent.wolseCount > 0)
    marketRows.push([`아파트 월세 평균 (${mk.aptRent.wolseCount}건)`, `평당 월 ${mk.aptRent.avgMonthlyRentPerPy}만원 · 보증금 ${mk.aptRent.avgWolseDeposit.toLocaleString("ko-KR")}만원`]);
  if (mk?.offiRent && mk.offiRent.wolseCount > 0)
    marketRows.push([`오피스텔 월세 평균 (${mk.offiRent.wolseCount}건)`, `평당 월 ${mk.offiRent.avgMonthlyRentPerPy}만원 · 보증금 ${mk.offiRent.avgWolseDeposit.toLocaleString("ko-KR")}만원`]);

  const blocks: FillBlock[] = [
    {
      key: "pf-cost",
      gap: SECTION_GAP,
      stretch: rowsStretch(costRows.length + 1),
      render: (x) => {
        const pad = x / (2 * (costRows.length + 1));
        return (
          <>
            <H2>{sec.profit}. 사업성 분석</H2>
            <H3>(a) 총 사업비 구성</H3>
            <View style={styles.frame}>
              {costRows.map(([label, value]) => (
                <View
                  key={label}
                  style={{
                    flexDirection: "row",
                    borderBottomWidth: 1,
                    borderBottomColor: COLORS.LIGHT_GRAY,
                    borderBottomStyle: "solid",
                    paddingVertical: 6 + pad,
                    paddingHorizontal: 10,
                  }}
                >
                  <PdfText style={{ flex: 2, fontSize: 10, fontFamily: T, color: COLORS.GRAY }}>{label}</PdfText>
                  <PdfText style={{ flex: 1, fontSize: 10, textAlign: "right", fontWeight: 500, fontFamily: T }}>{fmtEok(value)}</PdfText>
                </View>
              ))}
              <View style={{ flexDirection: "row", paddingVertical: 8 + pad, paddingHorizontal: 10, backgroundColor: COLORS.CORAL_LIGHT }}>
                <PdfText style={{ flex: 2, fontSize: 11, fontWeight: 700, color: brand.primaryColor, fontFamily: T }}>토지비 포함 총사업비</PdfText>
                <PdfText style={{ flex: 1, fontSize: 12, fontWeight: 700, textAlign: "right", color: brand.primaryColor, fontFamily: T }}>
                  {fmtEok(p.totalProjectCost)}
                </PdfText>
              </View>
            </View>
          </>
        );
      },
    },
    {
      key: "pf-fund",
      stretch: 20,
      render: (x) => (
        <>
          <H3>(b) 자금 조달 구조</H3>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <ProfitMiniCard
              x={x}
              label="자기자본 (Equity)"
              value={fmtEok(p.equity)}
              sub={`총 사업비의 ${((p.equity / Math.max(1, p.totalProjectCost)) * 100).toFixed(0)}%`}
            />
            <ProfitMiniCard
              x={x}
              label={`대출 (LTC ${(p.ltcPct ?? p.ltvRatio).toFixed(0)}% · 이자 제외 사업비 대비)`}
              value={fmtEok(p.loanAmount)}
              sub={`연 ${p.annualInterestRate}% · ${p.loanPeriodYears}년 · ${methodLabel} · 총사업비(이자포함) 대비 ${((p.loanAmount / Math.max(1, p.totalProjectCost)) * 100).toFixed(0)}%`}
            />
          </View>
        </>
      ),
    },
    {
      key: "pf-rev",
      stretch: PANEL_STRETCH,
      render: (x) => (
        <>
          <H3>(c) 예상 수익</H3>
          <View style={{ paddingHorizontal: 12, paddingVertical: 11 + x / 2, backgroundColor: COLORS.CREAM }}>
            <PdfText style={{ fontSize: 10, fontFamily: T }}>{modelLabel} 모델</PdfText>
            <PdfText style={{ fontSize: 9, color: COLORS.GRAY, marginTop: 4, fontFamily: T }}>
              {p.revenueModel === "sales"
                ? `분양 면적 가정(지상 추정 연면적) × 평당 ${p.salesPricePerPyeong.toLocaleString("ko-KR")}만원 × 분양률 ${p.salesRate}%`
                : p.revenueModel === "rent"
                  ? `평당 월세 ${p.monthlyRentPerPyeong}만원 × ${p.loanPeriodYears}년 + 보증금 (가동률 ${p.annualOccupancy}%)`
                  : "분양 + 임대 혼합 (절반씩 가정)"}
            </PdfText>
            <PdfText style={{ fontSize: 18, fontWeight: 700, marginTop: 8, fontFamily: T }}>{fmtEok(p.totalRevenue)}</PdfText>
          </View>
        </>
      ),
    },
    {
      key: "pf-irr",
      stretch: landGate ? (p.landScenarios!.length + 1) * 10 : 20,
      render: (x) => (
        <>
          <H3>(d) 수익률 지표{landGate ? " — 토지가 가정값 미확정 (판정 보류)" : ""}</H3>
          {landGate && p.landScenarios ? (
            <LandScenarioTable scenarios={p.landScenarios} brand={brand} x={x} />
          ) : (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1, paddingHorizontal: 14, paddingVertical: 14 + x / 2, backgroundColor: brand.primaryColor }}>
                <PdfText style={{ fontSize: 9, color: COLORS.CORAL_LIGHT, fontFamily: T }}>자기자본 IRR (단순 2시점)</PdfText>
                <PdfText style={{ fontSize: 22, fontWeight: 700, color: "white", marginTop: 4, fontFamily: T }}>{p.irr.toFixed(1)}%</PdfText>
                <PdfText style={{ fontSize: 8, color: COLORS.CORAL_LIGHT, marginTop: 2, fontFamily: T }}>자기자본 대비 연 수익률</PdfText>
              </View>
              <ProfitMiniCard x={x} label="ROE" value={`${p.roe.toFixed(1)}%`} sub="자기자본 수익률" valueColor={irrColor} />
              <ProfitMiniCard x={x} label="손익분기 분양률" value={`${p.breakEvenSalesRate.toFixed(0)}%`} sub="최소 필요 분양률" />
            </View>
          )}
        </>
      ),
    },
    {
      key: "pf-margin",
      stretch: PANEL_STRETCH,
      render: (x) => (
        <>
          <H3>(e) 평당 마진 분석{landGate ? " (입력 가정값 기준 참고 — 판정 보류)" : ""}</H3>
          <View style={{ paddingHorizontal: 12, paddingVertical: 11 + x / 2, backgroundColor: COLORS.CREAM }}>
            <ProfitRow label="평당 사업비 (분양가능면적 기준)" value={`${Math.round(p.costPerPyeong).toLocaleString("ko-KR")}만원/평`} />
            <ProfitRow label="평당 분양가" value={`${p.salesPricePerPyeong.toLocaleString("ko-KR")}만원/평`} />
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                paddingTop: 6,
                marginTop: 4,
                borderTopWidth: 1,
                borderTopColor: COLORS.LIGHT_GRAY,
                borderTopStyle: "solid",
              }}
            >
              <PdfText style={{ fontSize: 11, fontWeight: 700, color: brand.primaryColor, fontFamily: T }}>평당 마진</PdfText>
              <PdfText style={{ fontSize: 11, fontWeight: 700, color: p.marginPerPyeong < 0 ? "#DC2626" : brand.primaryColor, fontFamily: T }}>
                {p.marginPerPyeong > 0 ? "+" : ""}
                {Math.round(p.marginPerPyeong).toLocaleString("ko-KR")}만원/평 ({p.marginPercent.toFixed(1)}%)
              </PdfText>
            </View>
          </View>
        </>
      ),
    },
  ];

  // (f) 주변 시세·임대료 — 국토부 실거래가
  if (mk && marketRows.length > 0) {
    blocks.push({
      key: "pf-market",
      stretch: PANEL_STRETCH,
      render: (x) => (
        <>
          <H3>
            (f) 주변 시세·임대료 (국토교통부 실거래가 · 최근 {mk.months}개월 · 시군구 단위)
          </H3>
          <View style={{ paddingHorizontal: 12, paddingVertical: 11 + x / 2, backgroundColor: COLORS.CREAM }}>
            {marketRows.map(([k, v]) => (
              <ProfitRow key={k} label={k} value={v} />
            ))}
            <PdfText style={{ fontSize: 8, color: COLORS.GRAY, marginTop: 4, fontFamily: T }}>
              ※ 시군구 단위 통계로 개별 입지·상품에 따라 차이가 큼. 설정 분양가{" "}
              {p.salesPricePerPyeong.toLocaleString("ko-KR")}만원/평의 시장 적정성
              판단 참고용.
            </PdfText>
          </View>
        </>
      ),
    });
  }

  // 판정 — 주요 가정 확인 전에는 보류 (lib/plan/finance 와 같은 규칙)
  const kind = p.verdict?.kind;
  blocks.push({
    key: "pf-verdict",
    stretch: PANEL_STRETCH,
    render: (x) => (
      <Panel
        x={x}
        bar={4}
        color={kind === "loss" ? "#DC2626" : kind === "ok" ? "#16A34A" : "#F59E0B"}
        bg={kind === "loss" ? "#FEF2F2" : kind === "ok" ? "#F0FDF4" : "#FFFBEB"}
      >
        <PdfText style={{ fontSize: 11, fontWeight: 700, color: COLORS.DARK, fontFamily: T }}>
          {p.verdict?.title ?? "사업성 판정 보류"}
        </PdfText>
        {(p.verdict?.reasons ?? []).map((r) => (
          <PdfText key={r} style={{ fontSize: 9.5, color: COLORS.DARK, marginTop: 3, fontFamily: T }}>· {r}</PdfText>
        ))}
      </Panel>
    ),
  });
  if (p.definitions) {
    const d = p.definitions;
    blocks.push({
      key: "pf-defs",
      gap: 8,
      render: () => (
        <>
          {[d.margin, d.irr, d.interest, d.tax, `${AREA_TERMS.saleableArea}: ${d.saleableArea}`].map((t) => (
            <PdfText key={t} style={[styles.smallText, { marginBottom: 2 }]}>※ {t}</PdfText>
          ))}
        </>
      ),
    });
  }
  return blocks;
}

/** C1 — 토지가 가정별 시나리오 비교표. [입력/공시지가/실거래] × [총사업비·세후순이익·ROE·손익분기분양률]. */
function LandScenarioTable({
  scenarios,
  brand,
  x,
}: {
  scenarios: NonNullable<NonNullable<ReportInputs["profit"]>["landScenarios"]>;
  brand: BrandConfig;
  x: number;
}) {
  const W = { label: "22%", price: "18%", cost: "20%", profit: "20%", be: "20%" };
  return (
    <GridTable rows={scenarios.length + 1} x={x}>
      <DetailRow>
        <DetailCell header text="토지가 시나리오" width={W.label} />
        <DetailCell header text="평당 토지가" width={W.price} align="right" />
        <DetailCell header text="총사업비(이자포함)" width={W.cost} align="right" />
        <DetailCell header text="세후 순이익" width={W.profit} align="right" />
        <DetailCell header text="손익분기 분양률" width={W.be} align="right" />
      </DetailRow>
      {scenarios.map((sc, i) => (
        <DetailRow key={sc.key} last={i === scenarios.length - 1}>
          <DetailCell text={sc.label} width={W.label} bold={sc.key === "input"} color={sc.key === "input" ? brand.primaryColor : COLORS.DARK} />
          <DetailCell text={`${Math.round(sc.landPricePerPyeong).toLocaleString("ko-KR")}만원`} width={W.price} align="right" />
          <DetailCell text={fmtEok(sc.totalProjectCost)} width={W.cost} align="right" />
          <DetailCell text={fmtEok(sc.netProfit)} width={W.profit} align="right" color={sc.netProfit < 0 ? "#DC2626" : COLORS.DARK} />
          <DetailCell text={`${sc.breakEvenSalesRate.toFixed(0)}%`} width={W.be} align="right" />
        </DetailRow>
      ))}
    </GridTable>
  );
}

/* ─────────────────────────── 분양·임대 수익 추정 ─────────────────────────── */
function revenueBlocks({ input, brand, sec }: Ctx): FillBlock[] {
  const rev = input.revenue!;
  const s = input.scale;
  const costTotal = input.cost.total;
  const saleTotal = rev.sale?.totalWon ?? 0;
  const diff = saleTotal - costTotal;
  const bars: Array<{ label: string; value: number; color: string }> = [];
  if (rev.sale) {
    bars.push({ label: "분양 총수입", value: saleTotal, color: brand.primaryColor });
    bars.push({ label: "총 사업비 (토지비 제외)", value: costTotal, color: "#5f7a89" });
    bars.push({ label: diff >= 0 ? "차액 (수입 − 사업비)" : "부족액 (사업비 − 수입)", value: Math.abs(diff), color: diff >= 0 ? "#2f8f5b" : "#DC2626" });
  }
  const maxV = Math.max(1, ...bars.map((b) => b.value));
  const BW = 500;
  const planRows: Rows2 = [
    ["건축물 용도", s.usageLabel ?? rev.usage],
    ["세대수 (⑥ 가설계)", `${rev.totalUnits}세대 · 층당 배치는 기준층 개략 배치도 기준`],
    ["세대 전용면적", `${rev.unitExclusiveSqm}㎡ (${rev.exclusivePy.toFixed(1)}평)`],
    ["전용률 · 공급면적", `${rev.efficiencyPct}% · ${rev.supplyPy.toFixed(1)}평`],
    ["시세 기준", `${rev.baseAddress ?? input.address ?? ""} 인근 · 최근 ${rev.periodMonths}개월 국토교통부 실거래 중앙값`],
  ];
  const saleRows: Rows2 = rev.sale
    ? [
        ["적용 단가", `${rev.sale.manPerPy.toLocaleString("ko-KR")}만원/평 (${rev.sale.exclusive ? "전용" : "공급"}면적 기준 · ${rev.sale.label} 매매 ${rev.sale.count}건)`],
        ["세대당 분양가", `${fmtEok(rev.sale.perUnitWon)} = ${rev.sale.manPerPy.toLocaleString("ko-KR")}만원 × ${rev.sale.areaPy.toFixed(1)}평`],
        ["총 분양수입", `${fmtEok(rev.sale.totalWon)} = 세대당 × ${rev.totalUnits}세대`],
      ]
    : [];
  const rentRows: Rows2 = rev.rent
    ? [
        ["적용 월세 단가", `${rev.rent.manPerPy.toLocaleString("ko-KR")}만원/평·월 (${rev.rent.exclusive ? "전용" : "공급"}면적 기준 · ${rev.rent.label} 월세 ${rev.rent.count}건)`],
        ["세대당 월세", `월 ${Math.round(rev.rent.perUnitMonthlyWon / 1e4).toLocaleString("ko-KR")}만원 (보증금 별도)`],
        ["월 합계 / 연 합계", `월 ${Math.round(rev.rent.monthlyWon / 1e4).toLocaleString("ko-KR")}만원 / 연 ${fmtWonSmart(rev.rent.yearlyWon)}`],
        ["표면 임대수익률", rev.grossYieldPct > 0 ? `${rev.grossYieldPct.toFixed(1)}%/년 (연 월세 ÷ 분양 총액)` : "— (분양 표본 없음)"],
      ]
    : [];
  const blocks: FillBlock[] = [
    {
      key: "rv-plan",
      gap: SECTION_GAP,
      stretch: rowsStretch(planRows.length),
      render: (x) => (
        <>
          <H2>{sec.revenue}. 분양·임대 수익 추정</H2>
          <H3>(a) 계획 개요</H3>
          <TwoColTable rows={planRows} x={x} />
        </>
      ),
    },
    {
      key: "rv-sale",
      stretch: rowsStretch(saleRows.length),
      render: (x) => (
        <>
          <H3>(b) 분양(매각) 시나리오</H3>
          {rev.sale ? (
            <>
              <TwoColTable rows={saleRows} x={x} />
              <PdfText style={[styles.muted, { marginTop: 3 }]}>표본: {rev.sale.basis} · 최근 {rev.periodMonths}개월</PdfText>
            </>
          ) : (
            <PdfText style={styles.body}>인근에 비교할 매매 표본이 부족해 분양 시나리오를 산출하지 않았습니다.</PdfText>
          )}
        </>
      ),
    },
    {
      key: "rv-rent",
      stretch: rowsStretch(rentRows.length),
      render: (x) => (
        <>
          <H3>(c) 임대(월세) 시나리오</H3>
          {rev.rent ? (
            <>
              <TwoColTable rows={rentRows} x={x} />
              <PdfText style={[styles.muted, { marginTop: 3 }]}>표본: {rev.rent.basis} · 최근 {rev.periodMonths}개월</PdfText>
            </>
          ) : (
            <PdfText style={styles.body}>인근에 비교할 월세 표본이 부족해 임대 시나리오를 산출하지 않았습니다.</PdfText>
          )}
        </>
      ),
    },
    {
      key: "rv-plain",
      stretch: PANEL_STRETCH,
      render: (x) => (
        <Panel x={x} bar={4} color={brand.primaryColor}>
          <PdfText style={{ fontSize: 10, fontWeight: 700, color: brand.primaryColor, fontFamily: T, marginBottom: 5 }}>
            ■ 한눈에 보는 수익
          </PdfText>
          {rev.sale ? (
            <PdfText style={[styles.body, { marginBottom: 3 }]}>
              1. 이 계획({rev.totalUnits}세대, 전용 {rev.unitExclusiveSqm}㎡)을 인근 시세대로 분양하면 총 약 {fmtEok(rev.sale.totalWon)}이 들어오고, 건축 사업비 {fmtEok(costTotal)}를 빼면 {diff >= 0 ? `약 ${fmtEok(diff)}이 남습니다` : `약 ${fmtEok(-diff)}이 모자랍니다`}(토지비 제외).
            </PdfText>
          ) : null}
          {rev.rent ? (
            <PdfText style={[styles.body, { marginBottom: 3 }]}>
              {rev.sale ? "2" : "1"}. 분양 대신 월세를 놓으면 월 약 {Math.round(rev.rent.monthlyWon / 1e4).toLocaleString("ko-KR")}만원, 연 {fmtWonSmart(rev.rent.yearlyWon)}의 임대수입이 예상됩니다{rev.grossYieldPct > 0 ? ` (분양가 대비 표면수익률 ${rev.grossYieldPct.toFixed(1)}%)` : ""}.
            </PdfText>
          ) : null}
          <PdfText style={styles.body}>
            {rev.sale && rev.rent ? "3" : "2"}. 신축 프리미엄·보증금 구조·공실·층향에 따라 실제 수입은 달라집니다. 감정평가·분양가 산정 자료가 아닌 실거래 통계 기반 참고치입니다.
          </PdfText>
        </Panel>
      ),
    },
  ];
  if (bars.length > 0) {
    blocks.push({
      key: "rv-bars",
      stretch: bars.length * 12,
      render: (x) => {
        const pitch = 22 + x / bars.length;
        const bh = pitch - 5;
        const BH = bars.length * pitch + 4;
        return (
          <>
            <H3>(d) 분양 총수입 vs 총 사업비</H3>
            <View style={[styles.frame, { padding: 8, backgroundColor: "white" }]}>
              <Svg width={BW} height={BH} viewBox={`0 0 ${BW} ${BH}`}>
                {bars.map((b, i) => {
                  const w = Math.max(2, (b.value / maxV) * 300);
                  const y = i * pitch + 2;
                  const ty = y + bh / 2 + 4;
                  return [
                    <SvgText key={`l${i}`} x={118} y={ty} style={{ fontSize: 8, fontFamily: "Pretendard" }} fill={COLORS.GRAY} textAnchor="end">
                      {b.label}
                    </SvgText>,
                    <Rect key={`r${i}`} x={124} y={y} width={w} height={bh} fill={b.color} />,
                    <SvgText key={`v${i}`} x={124 + w + 5} y={ty} style={{ fontSize: 9, fontFamily: "Pretendard" }} fill={COLORS.DARK}>
                      {fmtEok(b.value)}
                    </SvgText>,
                  ];
                })}
              </Svg>
              <PdfText style={[styles.muted, { marginTop: 4 }]}>
                ※ 총 사업비는 {sec.cost ? `${sec.cost}장 ` : ""}비용·부담금 산정값(건축비·부담금, 토지비 제외).{sec.profit ? ` 토지 매입비까지 반영한 IRR·순이익은 ${sec.profit}장 사업성 분석을 보세요.` : ""}
              </PdfText>
            </View>
          </>
        );
      },
    });
  }
  return blocks;
}

/* ─────────────────────────── 부록 ─────────────────────────── */
function appendixBlocks({ input, brand, sec }: Ctx): FillBlock[] {
  const laws = [
    "국토계획법 시행령 제30조 · 84조 · 85조",
    "건축법 제61조① (2026.8.11 개정 · 2026.11.12 이후 신청분 적용 — 10m↓1.5m · 17m↓5m · 초과 h/2) / 개정 전: 시행령 제86조①",
    "건축법 시행령 제119조 (면적 산정 — 총연면적·용적률 산정 연면적 구분)",
    "주차장법 제19조 + 시행령 별표1",
    "농지법 제38조 + 시행령 제53조",
    "산지관리법 제19조 + 시행령 제24조",
    "개발이익환수에 관한 법률 제5조",
  ];
  const formulas = [
    "건폐율 한도: 대지면적 × 건폐율",
    "용적률 한도: 대지면적 × 용적률",
    "농지부담금: 면적 × min(공시지가 × 부과율, 50,000원/㎡) × (1 − 감면) — 부과율: 농업진흥지역 안 30% · 밖 20%",
    "산지조성비: 면적 × [기본 × (1 + 가산율) + min(공시지가 × 0.1%, 8,340원/㎡)] × (1 − 감면) — 2026년 산림청 고시",
    "개발부담금: max(0, 종료지가 − 개시지가 − 정상상승 − 개발비용) × 부담률",
  ];
  return [
    {
      key: "ap-laws",
      gap: SECTION_GAP,
      stretch: laws.length * 7,
      render: (x) => (
        <>
          <H2>{sec.appendix}. 부록</H2>
          <H3>(a) 적용 법령</H3>
          <View style={[styles.frame, { padding: 11 }]}>
            {laws.map((line, i) => (
              <PdfText key={line} style={[styles.body, { marginBottom: (i === laws.length - 1 ? 0 : 3) + x / laws.length }]}>· {line}</PdfText>
            ))}
          </View>
        </>
      ),
    },
    {
      key: "ap-formula",
      stretch: formulas.length * 7,
      render: (x) => (
        <>
          <H3>(b) 산정 공식</H3>
          <View style={{ backgroundColor: COLORS.CREAM, padding: 11 }}>
            {formulas.map((line, i) => (
              <PdfText
                key={line}
                style={{ fontSize: 10, marginBottom: (i === formulas.length - 1 ? 0 : 4) + x / formulas.length, fontFamily: T, color: COLORS.DARK }}
              >
                · {line}
              </PdfText>
            ))}
          </View>
        </>
      ),
    },
    {
      key: "ap-disclaimer",
      stretch: 20,
      render: (x) => (
        <>
          <H3>(c) 면책 조항</H3>
          <View style={[styles.frame, { paddingHorizontal: 12, paddingVertical: 11 + x / 2 }]}>
            <PdfText style={{ fontSize: 9, lineHeight: 1.55, color: COLORS.GRAY, fontFamily: T }}>
              본 보고서는 부동산공법 데이터 분석 도구의 자동 산정 결과
              {input.aiStatus === "done" ? "와 전문 종합 분석" : "(전문 종합 분석 미포함)"}을 기반으로 작성되었으며, 건축사 배치 검토·법률 자문을 거치지 않았습니다. 최종 인허가·부담금·사업성은 관할
              행정청 확인 및 법률·세무 전문가 자문을 받아 결정하시기 바랍니다. 본
              자료는 참고용이며, 본 자료에 기반한 의사결정의 결과에 대해{" "}
              {brand.corporationName}는 책임을 지지 않습니다.
            </PdfText>
          </View>
        </>
      ),
    },
  ];
}

/* ── 한눈에 보는 결론 — 숫자를 문장으로 풀어 비전문가도 바로 읽히게 ── */
function plainSummaryLines(input: ReportInputs): string[] {
  const s = input.scale;
  const py = (sqm: number) => (sqm / 3.305785).toLocaleString("ko-KR", { maximumFractionDigits: 1 });
  const unresolved = s.constraints?.items ?? [];
  const fetched = s.constraints?.fetched ?? false;

  // 확정형 표현 금지 — "입력 조건에서의 이론상 규모" 와 "무엇이 확인되면 그 규모가 가능해지는가" 로 쓴다.
  const lines: string[] = [];
  lines.push(
    `입력 조건(건폐율 ${s.coverRatio}% · 용적률 ${s.floorRatio}%)에서 이론상 규모는 1층 ${py(s.buildingArea)}평, ${s.floorLabel ?? "-"}, 높이 약 ${(s.heightM ?? 0).toFixed(1)}m입니다. 허가 가능 규모가 아닙니다.`,
  );
  if (s.sunlightApplied && s.sunlightLoss > 0.05) {
    lines.push(
      `정북 일조 높이제한(${SUNLIGHT_RULE_META[s.sunlightRule ?? "legacy"].short} 규정)을 반영하면 추정 연면적은 ${py(s.actualFloorArea)}평(용적률 상한 산술값 대비 ${s.sunlightLoss.toFixed(1)}% 감소)입니다.`,
    );
  } else if (!s.sunlightApplied) {
    lines.push(
      `정북 일조 높이제한은 이 용도지역에 적용되지 않습니다. 다만 그것만으로 상한 ${py(s.legalFloorArea)}평을 모두 실현할 수 있다는 뜻은 아닙니다.`,
    );
  }
  if (!fetched) {
    lines.push("토지이용계획을 조회하지 않아 지구단위계획·높이 제한 등 반영 여부를 판단할 수 없습니다.");
  } else {
    const names = (list: typeof unresolved) => list.map((c) => c.label).join(", ");
    const scaleItems = unresolved.filter((c) => !c.pending);
    const otherItems = unresolved.filter((c) => c.pending);
    if (scaleItems.length > 0) lines.push(`다음 항목이 확인되기 전까지 이 규모는 확정할 수 없습니다: ${names(scaleItems)}.`);
    if (otherItems.length > 0) lines.push(`규모와 별도로 취득 절차·세금·행위제한을 확인할 항목: ${names(otherItems)}.`);
  }
  lines.push(
    `법정 주차는 ${s.parkingSpaces}대(면적계수 추정, 배치 검토 전)이며, 건축·부대비 소계는 약 ${(input.cost.total / 1e8).toFixed(1)}억원(토지비·금융비 제외)입니다.`,
  );
  return lines;
}

/* ── 주차장 산정 해설 — 대수·배치가 어떻게 나왔고 무엇을 의미하는지 ── */
function ParkingExplainBox({ input, brand, x }: { input: ReportInputs; brand: BrandConfig; x: number }) {
  const s = input.scale;
  if (!s.parkingSpaces || s.parkingSpaces <= 0) return null;

  const placeTxt =
    s.parkingPlacement === "none"
      ? "주차 배치를 가정하지 않은 검토입니다."
      : s.parkingPlacement === "basement"
        ? `전량 지하 배치(${s.basementSpaces}대) — 지하층 주차장은 용적률 산정 연면적에서 제외되지만(건축법 시행령 제119조①4), 굴착·램프 공사비가 지상보다 큽니다.`
        : s.parkingPlacement === "above"
          ? `전량 지상 배치(${s.groundSpaces}대) — 1층 바닥의 약 ${Math.round(s.groundParkingArea)}㎡를 주차가 차지해 1층 영업 가능 면적이 ${Math.round(s.floor1Indoor)}㎡로 줄어듭니다.`
          : `지상 ${s.groundSpaces}대 + 지하 ${s.basementSpaces}대 혼합 배치 — 1층 일부(${Math.round(s.groundParkingArea)}㎡)를 주차로 쓰고 나머지는 지하로 내립니다.`;

  const pilotiTxt =
    s.groundParkingArea > 0
      ? s.pilotiMode
        ? "지상 주차를 필로티(벽 없는 개방형 기둥 구조)로 하면 그 면적이 연면적 산정에서도 빠져 분양 가능 면적 손실을 줄일 수 있습니다(시행령 제119조①4 요건 충족 시)."
        : "지상 주차를 벽체식(벽으로 둘러싼 구조)으로 하면 그 면적이 연면적에 그대로 산입됩니다 — 필로티 전환 시 연면적 차감 이득이 있는지 검토해 볼 만합니다."
      : null;

  return (
    <Panel x={x} color={brand.primaryColor} pad={10}>
      <PdfText
        style={{
          fontSize: 10,
          fontWeight: 700,
          color: brand.primaryColor,
          fontFamily: "Pretendard",
          marginBottom: 4,
        }}
      >
        ■ 주차장 산정 해설
      </PdfText>
      <PdfText style={{ fontSize: 9.5, lineHeight: 1.55, color: COLORS.DARK, fontFamily: "Pretendard" }}>
        법정 대수 {s.parkingSpaces}대는 「{s.parkingBasisLabel ?? "용도별 설치 기준"}」으로 산정한 값입니다
        ({s.parkingLegalBasis ?? "주차장법 제19조·시행령 별표1, 지자체 주차 조례가 이를 강화할 수 있음"}).
        1대당 {s.parkingUnitArea}㎡는 주차칸(약 12.5㎡)에 차로·회전 공간을 더한 실무 소요 면적입니다.
      </PdfText>
      <PdfText style={{ fontSize: 9.5, lineHeight: 1.55, color: COLORS.DARK, fontFamily: "Pretendard", marginTop: 3 }}>
        {placeTxt}
      </PdfText>
      {pilotiTxt ? (
        <PdfText style={{ fontSize: 9.5, lineHeight: 1.55, color: COLORS.DARK, fontFamily: "Pretendard", marginTop: 3 }}>
          {pilotiTxt}
        </PdfText>
      ) : null}
      <PdfText style={{ fontSize: 8.5, lineHeight: 1.5, color: COLORS.GRAY, fontFamily: "Pretendard", marginTop: 4 }}>
        ※ 장애인·확장형·환경친화적 자동차 전용구획 비율, 기계식 인정 조건 등은 지자체 조례로 별도 확인이 필요합니다.
      </PdfText>
    </Panel>
  );
}

/* ─────────────────────────── 작은 부품 ─────────────────────────── */
function KpiTile({
  label,
  value,
  sub,
  accent,
  accentColor,
  x = 0,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  accentColor?: string;
  x?: number;
}) {
  const acc = accentColor ?? COLORS.CORAL_DARK;
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: accent ? acc : "white",
        borderWidth: 1,
        borderColor: accent ? acc : COLORS.LIGHT_GRAY,
        borderStyle: "solid",
        borderRadius: 4,
        paddingVertical: 9 + x / 2,
        paddingHorizontal: 10,
      }}
    >
      <PdfText style={{ fontSize: 8.5, color: accent ? COLORS.CORAL_LIGHT : COLORS.GRAY, fontFamily: "Pretendard" }}>
        {label}
      </PdfText>
      <PdfText
        style={{
          fontSize: 15,
          fontWeight: 700,
          color: accent ? "white" : COLORS.DARK,
          marginTop: 2,
          fontFamily: "Pretendard",
        }}
      >
        {value}
      </PdfText>
      {sub ? (
        <PdfText style={{ fontSize: 8, color: accent ? COLORS.CORAL_LIGHT : COLORS.GRAY, marginTop: 1, fontFamily: "Pretendard" }}>
          {sub}
        </PdfText>
      ) : null}
    </View>
  );
}

function CoverKpiRow({ input, brand, x }: { input: ReportInputs; brand: BrandConfig; x: number }) {
  const s = input.scale;
  const py = (sqm: number) => Math.round(sqm / 3.305785).toLocaleString("ko-KR");
  const floorsTxt = s.floorCount ? `지상 ${s.floorCount}층` : "-";
  const rev = input.revenue;
  const thirdTile = s.totalUnits
    ? { label: "가설계 세대수", value: `${s.totalUnits}세대`, sub: `전용 ${s.unitExclusiveSqm ?? "-"}㎡ · ${floorsTxt}` }
    : { label: "층수 · 높이 (이론상)", value: floorsTxt, sub: `${s.floorLabel && s.floorLabel.includes("부분층") ? "최상층 부분층 · " : ""}H ${(s.heightM ?? 0).toFixed(1)}m · 법정 주차 ${s.parkingSpaces}대` };
  // C1/B8 — 토지가·분양가가 초기 기본값이라 판정이 보류 상태인데, 표지에서 가장 눈에 띄는
  // 4번째 타일에 큰 금액(총사업비 등)을 확정형으로 보여주면 바로 아래 "미확인 사항"·
  // "전문 한 줄 의견"과 스스로 모순된다(docs/report-trust-audit-20261006.md B8). 이 경우는
  // 금액 대신 판정 상태 자체를 타일로 보여준다.
  const landGateHold =
    rev?.sale === undefined &&
    Boolean(input.profit) &&
    input.profit?.verdict?.kind === "hold" &&
    (input.profit?.landPriceSource === "default" || input.profit?.salesPriceSource === "default");
  const fourth = rev?.sale
    ? { label: "예상 분양 총수입", value: fmtEok(rev.sale.totalWon), sub: `세대당 ${fmtEok(rev.sale.perUnitWon)} · 인근 실거래 기준` }
    : landGateHold
      ? {
          label: "사업성 판정",
          value: "판정 보류",
          sub: input.land?.landTrades
            ? `실거래 추정 토지가 ${(input.land.landTrades.estimatedPrice / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}억원(참고) · 가정값 확인 필요`
            : "토지가·분양가 가정값 확인 필요",
        }
      : input.profit
        ? { label: "토지비 포함 총사업비", value: fmtEok(input.profit.totalProjectCost), sub: `토지 ${fmtEok(input.profit.landCost)} · 금융비 포함` }
        : { label: "건축·부대비 소계", value: fmtEok(input.cost.total), sub: "토지비·금융비 미포함" };
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      <KpiTile x={x} label="대지면적" value={`${fmtNum(s.landAreaSqm, 2)}㎡`} sub={`${(s.landAreaSqm / 3.305785).toFixed(2)}평 · ${s.zoneName}`} />
      <KpiTile
        x={x}
        label={AREA_TERMS.farEstimateGfa}
        value={`${py(s.actualFloorArea)}평`}
        sub={`상한 산술값 ${py(s.legalFloorArea)}평 · 건폐 ${s.coverRatio}% / 용적 ${s.floorRatio}%`}
      />
      <KpiTile x={x} label={thirdTile.label} value={thirdTile.value} sub={thirdTile.sub} />
      <KpiTile
        x={x}
        label={fourth.label}
        value={fourth.value}
        sub={fourth.sub}
        accent
        accentColor={landGateHold ? "#B45309" : brand.primaryColor}
      />
    </View>
  );
}

function FixedHeader({
  input,
  brand,
}: {
  input: ReportInputs;
  brand: BrandConfig;
}) {
  return (
    <View fixed style={styles.pageHeader}>
      <PdfText
        style={[
          styles.brand,
          { color: brand.primaryColor, fontFamily: "Pretendard" },
        ]}
      >
        {brand.companyNameEn} · {brand.brandTagline}
      </PdfText>
      <PdfText style={styles.smallText}>
        {buildReportTitle({ status: input.addressStatus ?? "fetched", address: input.address ?? "" }).title}
      </PdfText>
    </View>
  );
}

function FixedFooter({ input }: { input: ReportInputs }) {
  return (
    <View fixed style={styles.pageFooter}>
      <PdfText style={styles.smallText}>
        부동산 검토 보고서 · {input.reviewDate}
      </PdfText>
      <PdfText
        style={styles.smallText}
        render={({ pageNumber, totalPages }) =>
          `${pageNumber} / ${totalPages}`
        }
      />
    </View>
  );
}

function KpiMini({
  label,
  value,
  valueColor,
}: {
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <View style={{ flex: 1 }}>
      <PdfText
        style={{
          fontSize: 9,
          color: COLORS.GRAY,
          fontFamily: "Pretendard",
        }}
      >
        {label}
      </PdfText>
      <PdfText
        style={{
          fontSize: 18,
          fontWeight: 700,
          marginTop: 2,
          color: valueColor ?? COLORS.DARK,
          fontFamily: "Pretendard",
        }}
      >
        {value}
      </PdfText>
    </View>
  );
}

/** 2x2 KPI 카드 — flex:1로 폭 자동 분배, 긴 한국어 텍스트 잘림 방지. */
function Kpi2({
  label,
  value,
  sub,
  valueFontSize = 22,
  accent,
  accentColor,
  x = 0,
}: {
  label: string;
  value: string;
  sub: string;
  valueFontSize?: number;
  accent?: boolean;
  accentColor?: string;
  x?: number;
}) {
  const acc = accentColor ?? COLORS.CORAL_DARK;
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: accent ? acc : "white",
        borderWidth: 1,
        borderColor: accent ? acc : COLORS.LIGHT_GRAY,
        borderStyle: "solid",
        borderRadius: 4,
        paddingHorizontal: 14,
        paddingVertical: 12 + x / 2,
      }}
    >
      <PdfText
        style={{
          fontSize: 10,
          color: accent ? COLORS.CORAL_LIGHT : COLORS.GRAY,
          marginBottom: 4,
          fontFamily: "Pretendard",
        }}
      >
        {label}
      </PdfText>
      <PdfText
        style={{
          fontSize: valueFontSize,
          fontWeight: 700,
          color: accent ? "white" : COLORS.DARK,
          fontFamily: "Pretendard",
        }}
      >
        {value}
      </PdfText>
      {sub ? (
        <PdfText
          style={{
            fontSize: 10,
            color: accent ? COLORS.CORAL_LIGHT : COLORS.GRAY,
            marginTop: 2,
            fontFamily: "Pretendard",
          }}
        >
          {sub}
        </PdfText>
      ) : null}
    </View>
  );
}

function SunlightDiagram({
  sunlightLoss,
  buildingArea,
  groundParkingArea,
  showParking,
  heightM,
  floorHeightM,
  rule,
  svgHeight,
}: {
  sunlightLoss: number;
  buildingArea: number;
  groundParkingArea: number;
  showParking: boolean;
  heightM: number;
  floorHeightM: number;
  rule: SunlightRule;
  svgHeight: number;
}) {
  // 정북단면 모식도 — 남(좌) → 북(우). 정북 인접 대지경계선 x=400, 지면 y=180.
  // 스케일은 건물 높이와 17m 중 큰 쪽이 110px에 들어오게 잡는다.
  const baseY = 180;
  const xNorth = 400;
  const xSouth = 90;
  const topH = Math.max(heightM, 17);
  const sc = 110 / topH; // px per m
  const floors = Math.min(40, Math.max(1, Math.ceil(heightM / floorHeightM)));

  const prof = envelopeProfile(Math.max(heightM, 17) + 1, rule);
  const envPath = prof
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xNorth - p.d * sc} ${baseY - p.h * sc}`)
    .join(" ");
  const legacyPath =
    rule === "revised"
      ? envelopeProfile(Math.max(heightM, 17) + 1, "legacy")
          .map((p, i) => `${i === 0 ? "M" : "L"} ${xNorth - p.d * sc} ${baseY - p.h * sc}`)
          .join(" ")
      : null;

  // 1F 주차 영역: 남측(좌측) 끝부터 fraction × 1층 폭
  const fraction =
    buildingArea > 0 && showParking
      ? Math.min(1, Math.max(0, groundParkingArea / buildingArea))
      : 0;
  const f1Right = xNorth - requiredSetbackM(floorHeightM, rule) * sc;
  const f1H = Math.min(floorHeightM, heightM) * sc;
  const parkW = fraction * (f1Right - xSouth);

  return (
    <Svg width="100%" height={svgHeight} viewBox="0 0 500 200">
      <Path d="M 50 180 L 450 180" stroke={COLORS.DARK} strokeWidth={1.5} />
      {/* 경계선 */}
      <Path
        d={`M ${xNorth} ${baseY + 6} L ${xNorth} ${baseY - 118}`}
        stroke={COLORS.GRAY}
        strokeWidth={0.8}
        strokeDasharray="2 2"
      />
      {/* 층별 매스 — 층 상단 높이 기준 이격 */}
      {Array.from({ length: floors }).map((_, i) => {
        const fH = (i + 1) * floorHeightM;
        const portion = Math.min(1, heightM / floorHeightM - i);
        if (portion <= 0) return null;
        const right = xNorth - requiredSetbackM(fH, rule) * sc;
        const h = floorHeightM * portion * sc;
        const y = baseY - i * floorHeightM * sc - h;
        if (right <= xSouth) return null;
        return (
          <Rect
            key={i}
            x={xSouth}
            y={y}
            width={right - xSouth}
            height={h}
            fill={COLORS.CORAL}
            stroke={COLORS.CORAL_DARK}
            strokeWidth={0.8}
          />
        );
      })}
      {fraction > 0 && parkW > 0 && (
        <>
          <Rect
            x={xSouth}
            y={baseY - f1H}
            width={parkW}
            height={f1H}
            fill={COLORS.LIGHT_GRAY}
            stroke="#993C1D"
            strokeWidth={1.2}
            strokeDasharray="3 2"
          />
          <SvgText
            x={xSouth + parkW / 2}
            y={baseY - f1H / 2 + 3}
            textAnchor="middle"
            style={{ fontFamily: "Pretendard", fontSize: 8, fontWeight: 700, color: "#993C1D" }}
          >
            1층 주차
          </SvgText>
        </>
      )}
      {legacyPath && (
        <Path d={legacyPath} stroke={COLORS.GRAY} strokeWidth={0.8} strokeDasharray="2 2" fill="none" />
      )}
      <Path d={envPath} stroke={COLORS.CORAL_DARK} strokeWidth={1.2} strokeDasharray="4 3" fill="none" />
      <SvgText x={20} y={193} style={{ fontFamily: "Pretendard", fontSize: 9, color: COLORS.GRAY }}>
        남
      </SvgText>
      <SvgText x={475} y={193} style={{ fontFamily: "Pretendard", fontSize: 9, color: COLORS.GRAY }}>
        북
      </SvgText>
      <SvgText
        x={xNorth + 4}
        y={baseY - 10 * sc + 3}
        style={{ fontFamily: "Pretendard", fontSize: 7, color: COLORS.GRAY }}
      >
        10m
      </SvgText>
      {rule === "revised" && (
        <SvgText
          x={xNorth + 4}
          y={baseY - 17 * sc + 3}
          style={{ fontFamily: "Pretendard", fontSize: 7, color: COLORS.GRAY }}
        >
          17m
        </SvgText>
      )}
      <SvgText
        x={xSouth}
        y={45}
        style={{ fontFamily: "Pretendard", fontSize: 10, fontWeight: 700, color: COLORS.CORAL_DARK }}
      >
        {`일조권 손실 ${sunlightLoss.toFixed(1)}% · ${SUNLIGHT_RULE_META[rule].short}`}
      </SvgText>
      {legacyPath && (
        <SvgText
          x={xSouth}
          y={57}
          style={{ fontFamily: "Pretendard", fontSize: 7.5, color: COLORS.GRAY }}
        >
          회색 점선 = 개정 전 사선 · 코랄 점선 = 개정 후 사선
        </SvgText>
      )}
    </Svg>
  );
}

function ProfitMiniCard({
  label,
  value,
  sub,
  valueColor,
  x = 0,
}: {
  label: string;
  value: string;
  sub: string;
  valueColor?: string;
  x?: number;
}) {
  return (
    <View
      style={{
        flex: 1,
        paddingHorizontal: 14,
        paddingVertical: 14 + x / 2,
        backgroundColor: "white",
        borderWidth: 1,
        borderColor: COLORS.LIGHT_GRAY,
        borderStyle: "solid",
      }}
    >
      <PdfText
        style={{
          fontSize: 9,
          color: COLORS.GRAY,
          fontFamily: "Pretendard",
        }}
      >
        {label}
      </PdfText>
      <PdfText
        style={{
          fontSize: 22,
          fontWeight: 700,
          marginTop: 4,
          color: valueColor ?? COLORS.DARK,
          fontFamily: "Pretendard",
        }}
      >
        {value}
      </PdfText>
      <PdfText
        style={{
          fontSize: 8,
          color: COLORS.GRAY,
          marginTop: 2,
          fontFamily: "Pretendard",
        }}
      >
        {sub}
      </PdfText>
    </View>
  );
}

function ProfitRow({ label, value }: { label: string; value: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        marginBottom: 6,
      }}
    >
      <PdfText style={{ fontSize: 10, fontFamily: "Pretendard" }}>
        {label}
      </PdfText>
      <PdfText
        style={{
          fontSize: 10,
          fontWeight: 500,
          fontFamily: "Pretendard",
        }}
      >
        {value}
      </PdfText>
    </View>
  );
}

function NumberedRow({
  num,
  text,
  accent,
}: {
  num: number;
  text: string;
  accent: string;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 8,
        alignItems: "flex-start",
      }}
    >
      <View
        style={{
          width: 16,
          height: 16,
          borderRadius: 8,
          backgroundColor: accent,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <PdfText
          style={{ fontSize: 9, color: "white", fontWeight: 700, fontFamily: "Pretendard" }}
        >
          {num}
        </PdfText>
      </View>
      <PdfText style={{ ...styles.body, flex: 1, fontFamily: "Pretendard" }}>
        {text}
      </PdfText>
    </View>
  );
}

/** B2 — "미확인 사항" 목록을 만드는 단일 출처. UnverifiedBox(전체)·표지 한 줄 참조가 공유한다. */
function unverifiedExtraNotes(input: ReportInputs): string[] {
  const s = input.scale;
  const extra: string[] = [];
  if (s.roadWidthSource === "assumed") extra.push(`전면도로 폭 ${s.roadWidth}m는 가정값(접도 유무만 확인, 실측 아님)`);
  else if (s.roadWidthSource === "roadside") extra.push(`전면도로 폭 ${s.roadWidth}m는 도로접면 코드 기준 추정값(실측 아님)`);
  if (input.profit?.verdict?.kind === "hold") extra.push("사업성 판정 보류(가정 미확인)");
  return extra;
}

function unverifiedCount(input: ReportInputs): number {
  const s = input.scale;
  const fetched = s.constraints?.fetched ?? false;
  const items = s.constraints?.items ?? [];
  return (fetched ? items.length : 1) + unverifiedExtraNotes(input).length;
}

function UnverifiedBox({ input, x }: { input: ReportInputs; x: number }) {
  const s = input.scale;
  const items = s.constraints?.items ?? [];
  const fetched = s.constraints?.fetched ?? false;
  const always = s.alwaysUnverified ?? [];
  const extra = unverifiedExtraNotes(input);
  return (
    <View
      style={{
        paddingHorizontal: 10,
        paddingVertical: 9 + x / 2,
        borderWidth: 1,
        borderColor: "#B45309",
        borderStyle: "solid",
        backgroundColor: "#FFFBEB",
      }}
    >
      <PdfText style={{ fontSize: 10, fontWeight: 700, color: "#92400E", fontFamily: "Pretendard" }}>
        ■ 미확인 사항 — 아래가 확인되기 전 수치는 입력 조건에 따른 이론상 규모입니다
      </PdfText>
      {!fetched ? (
        <PdfText style={{ fontSize: 9, color: COLORS.DARK, marginTop: 3, fontFamily: "Pretendard" }}>
          · 토지이용계획 미조회 — 지역·지구 규제 반영 여부 판단 불가
        </PdfText>
      ) : items.length === 0 ? (
        <PdfText style={{ fontSize: 9, color: COLORS.DARK, marginTop: 3, fontFamily: "Pretendard" }}>
          · 조회된 지역·지구 중 높이·용적률을 바꾸는 항목 없음
        </PdfText>
      ) : (
        items.map((c) => (
          <PdfText key={c.label} style={{ fontSize: 9, color: COLORS.DARK, marginTop: 3, fontFamily: "Pretendard" }}>
            · {c.label} — {c.effect} (확인: {c.where})
          </PdfText>
        ))
      )}
      {extra.map((t) => (
        <PdfText key={t} style={{ fontSize: 9, color: COLORS.DARK, marginTop: 2, fontFamily: "Pretendard" }}>
          · {t}
        </PdfText>
      ))}
      {always.length > 0 && (
        <PdfText style={{ fontSize: 8.5, color: COLORS.GRAY, marginTop: 4, fontFamily: "Pretendard" }}>
          항상 별도 확인: {always.map((c) => c.label).join(" · ")}
        </PdfText>
      )}
    </View>
  );
}
