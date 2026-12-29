"use client";

// 아파트 단지 일조 검토 보고서 (PDF, A4)
// 계산은 lib/calc/aptSunlight.ts 결과를 그대로 싣는다 — 여기서 다시 계산하지 않는다.

import { Image as PdfImage, Text, View, type DocumentProps } from "@react-pdf/renderer";
import type { ReactElement } from "react";
import { COLORS } from "@/lib/pdf/tokens";
import type { FillBlock } from "@/lib/pdf/pageFill";
import { chunkRows } from "@/lib/pdf/pageFillPlan";
import type { BrandConfig } from "@/lib/branding/types";
import { createShortReport, Grid, KpiRow, Lines, noticeBlock, type ShortStyles, type GridCol } from "./ShortReport";

export interface AptSunReportInput {
  placeTitle: string;
  address: string;
  reviewDate: string;
  /** 3D 캡처 — 동지 9시·12시·15시 (JPEG data URL) */
  snapshots: Array<{ label: string; dataUrl: string }>;
  rows: Array<{ label: string; floors: number; maxRunH: number; totalH: number; grade: string; color: string }>;
  summary: { pass: number; total: number; avg: number };
  /** 단지 동 판별 방식 설명 */
  selection: string;
  basis: string;
  /** 보고서 하단 표기 — 사무소명·담당 (없으면 브랜드 기본값) */
  office?: { name: string; contact: string };
  /** 선택 동 상세 */
  detail?: {
    label: string;
    floors: number;
    heightM: number;
    bestFace: number;
    faces: Array<{
      orientation: string;
      lengthM: number;
      levels: Array<{
        label: string;
        heightM: number;
        totalH: number;
        maxRunH: number;
        timeline: boolean[];
        blockers: string[];
      }>;
    }>;
    seasons: Array<{ label: string; totalH: number; maxRunH: number }>;
    slots: number[];
  };
}

const GOOD = "#2e7d32";
const BAD = "#B91C1C";

const DONG_COLS: GridCol[] = [
  { width: "22%" },
  { width: "12%", align: "right" },
  { width: "20%", align: "right" },
  { width: "18%", align: "right" },
  { width: "28%" },
];

export async function createAptSunlightDocument({
  input,
  brand,
}: {
  input: AptSunReportInput;
  brand: BrandConfig;
}): Promise<ReactElement<DocumentProps>> {
  const { summary } = input;
  const office = input.office
    ? `${input.office.name}${input.office.contact ? ` · ${input.office.contact}` : ""}`
    : null;
  const build = (s: ShortStyles): FillBlock[] => {
    let no = 0;
    const blocks: FillBlock[] = [
      {
        key: "head",
        render: () => (
          <>
            <Text style={s.h1}>아파트 단지 일조 검토 보고서</Text>
            <Text style={s.meta}>
              대상: {input.placeTitle}
              {input.address ? ` (${input.address})` : ""} · 검토일 {input.reviewDate}
            </Text>
          </>
        ),
      },
      {
        key: "kpi",
        stretch: 24,
        render: (x) => (
          <KpiRow
            s={s}
            x={x}
            cards={[
              {
                bg: brand.primaryColor,
                lines: (
                  <>
                    <Text style={[s.kpiLabel, { color: COLORS.CORAL_LIGHT }]}>검토 동 수</Text>
                    <Text style={[s.kpiValue, { color: "white" }]}>{summary.total}동</Text>
                  </>
                ),
              },
              {
                lines: (
                  <>
                    <Text style={s.kpiLabel}>연속 2시간 이상 (판례 수인한도)</Text>
                    <Text style={s.kpiValue}>
                      {summary.pass} / {summary.total}동
                    </Text>
                    <Text style={s.kpiLabel}>
                      {summary.total ? Math.round((summary.pass / summary.total) * 100) : 0}%
                    </Text>
                  </>
                ),
              },
              {
                lines: (
                  <>
                    <Text style={s.kpiLabel}>동별 최장 연속 일조 평균</Text>
                    <Text style={[s.kpiValue, { color: summary.avg >= 2 ? GOOD : BAD }]}>
                      {summary.avg.toFixed(1)}시간
                    </Text>
                    <Text style={s.kpiLabel}>동지 09~15시 · 1층 기준</Text>
                  </>
                ),
              },
            ]}
          />
        ),
      },
    ];

    if (input.snapshots.length > 0) {
      const n = ++no;
      blocks.push({
        key: "shots",
        gap: 14,
        stretch: 70,
        render: (x) => (
          <>
            <Text style={s.h3}>{n}. 시간대별 햇빛 · 그림자 (동지)</Text>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {input.snapshots.map((sn) => (
                <View key={sn.label} style={{ flex: 1 }}>
                  <PdfImage
                    src={sn.dataUrl}
                    style={{ width: "100%", height: 112 + x, objectFit: "cover", borderRadius: 3 }}
                  />
                  <Text style={[s.muted, { marginTop: 2, textAlign: "center" }]}>{sn.label}</Text>
                </View>
              ))}
            </View>
            <Text style={[s.muted, { marginTop: 3 }]}>
              건물 색 = 동별 등급(진녹 4h 이상 · 녹 2h 이상 · 주황 1h 이상 · 빨강 1h 미만). 흰색은 단지 밖 건물. 상단 N
              = 정북.
            </Text>
          </>
        ),
      });
    }

    const dongNo = ++no;
    const parts = chunkRows(input.rows, 10);
    parts.forEach((part, pi) =>
      blocks.push({
        key: `dong-${pi}`,
        gap: pi === 0 ? 14 : 6,
        stretch: (part.length + 1) * 9,
        render: (x) => (
          <>
            {pi === 0 ? <Text style={s.h3}>{dongNo}. 동별 동지 일조 (09~15시, 1층 창 높이)</Text> : null}
            <Grid
              s={s}
              x={x}
              cols={DONG_COLS}
              head={[pi === 0 ? "동" : "동 (계속)", "층수", "최장 연속 일조", "총 일조", "등급"]}
              rows={part.map((r) => [
                <Text key="l" style={{ fontSize: 8.5 * s.z, fontWeight: 700 }}>
                  {r.label}
                </Text>,
                `${r.floors}층`,
                <Text key="m" style={{ fontSize: 8.5 * s.z, fontWeight: 700, textAlign: "right" }}>
                  {r.maxRunH.toFixed(2)}h
                </Text>,
                `${r.totalH.toFixed(2)}h`,
                <View key="g" style={{ flexDirection: "row", alignItems: "center" }}>
                  <View style={{ width: 8, height: 8, borderRadius: 2, marginRight: 4, backgroundColor: r.color }} />
                  <Text style={{ fontSize: 8.5 * s.z }}>{r.grade}</Text>
                </View>,
              ])}
            />
            {pi === parts.length - 1 ? (
              <Text style={[s.muted, { marginTop: 3 }]}>
                ※ 각 동의 외벽면 중 가장 유리한 면(보통 남향) 기준. 연속 = 그림자 없이 이어진 최장 시간, 총 = 9~15시 중
                햇빛이 든 시간 합계.
              </Text>
            ) : null}
          </>
        ),
      }),
    );

    if (input.detail) blocks.push(...detailBlocks(s, input.detail, ++no));

    const methods = [
      `단지 동 판별: ${input.selection}`,
      "건물 형상: 국토정보 건물 폴리곤 + 지상 층수 × 3.0m(아파트 층고 근사). 위성 바닥은 VWorld.",
      "태양 위치: 동지 적위 −23.44°, 한국표준시 기준 경도 보정, 균시차 생략(±15분).",
      `일조 판정: ${input.basis}.`,
      "기준: 대법원 판례가 확립한 수인한도(동짓날 9~15시 사이 연속 2시간, 또는 8~16시 사이 총 4시간) 중 연속 2시간을 등급의 기준선으로 삼았다. 건축법 시행령 제86조 제3항 제2호도 같은 시간대를 인용한다.",
    ];
    const methodNo = ++no;
    blocks.push(
      {
        key: "method",
        gap: 14,
        stretch: methods.length * 6,
        render: (x) => (
          <>
            <Text style={s.h3}>{methodNo}. 검토 조건 · 방법</Text>
            <Lines s={s} x={x} items={methods} />
          </>
        ),
      },
      noticeBlock(
        s,
        brand,
        `본 보고서는 ${brand.companyName} 부동산공법 시뮬레이터가 공개 공간정보로 산정한 참고 자료입니다. 지형·수목·발코니·창 위치·실제 층고를 반영하지 않으며, 일조권 분쟁·인허가·감정의 근거가 아닙니다. 정밀 판단은 전문 일조 시뮬레이션과 현장 측정이 필요합니다. ${
          office
            ? `작성: ${office} (분석 도구: ${brand.brandTagline})`
            : `작성: ${brand.brandTagline} ${brand.authorName} · 법률자문: ${brand.legalAdvisor}`
        }`,
      ),
    );
    return blocks;
  };
  return createShortReport({
    title: `아파트 일조 검토 보고서 ${input.placeTitle}`,
    bandSub: "APARTMENT SUNLIGHT REVIEW · 동지 9~15시 연속 일조",
    footer: `${office ?? brand.corporationName} · 아파트 일조 검토 보고서 · ${input.reviewDate}`,
    brand,
    blocks: build,
  });
}

/** 선택 동 상세 — 요약 카드 · 층별 타임라인 · 면별 표 · 계절 비교 */
function detailBlocks(s: ShortStyles, d: NonNullable<AptSunReportInput["detail"]>, no: number): FillBlock[] {
  const bf = d.faces[d.bestFace];
  const title = (
    <Text style={s.h3}>
      {no}. 선택 동 상세 — {d.label} ({d.floors}층 · 높이 약 {d.heightM.toFixed(0)}m)
    </Text>
  );
  const out: FillBlock[] = [];
  if (bf) {
    out.push(
      {
        key: "dt-kpi",
        gap: 14,
        stretch: 20,
        render: (x) => (
          <>
            {title}
            <KpiRow
              s={s}
              x={x}
              cards={[
                {
                  lines: (
                    <>
                      <Text style={s.kpiLabel}>가장 유리한 면</Text>
                      <Text style={s.kpiValue}>{bf.orientation}</Text>
                      <Text style={s.kpiLabel}>길이 {bf.lengthM.toFixed(0)}m</Text>
                    </>
                  ),
                },
                {
                  lines: (
                    <>
                      <Text style={s.kpiLabel}>1층 동지 연속 일조</Text>
                      <Text style={[s.kpiValue, { color: bf.levels[0].maxRunH >= 2 ? GOOD : BAD }]}>
                        {bf.levels[0].maxRunH.toFixed(2)}h
                      </Text>
                      <Text style={s.kpiLabel}>총 {bf.levels[0].totalH.toFixed(2)}h</Text>
                    </>
                  ),
                },
                {
                  lines: (
                    <>
                      <Text style={s.kpiLabel}>그림자 원인 (1층)</Text>
                      <Text style={[s.body, { marginTop: 3 }]}>
                        {bf.levels[0].blockers.length ? bf.levels[0].blockers.join(", ") : "없음 — 9~15시 내내 햇빛"}
                      </Text>
                    </>
                  ),
                },
              ]}
            />
          </>
        ),
      },
      {
        key: "dt-timeline",
        stretch: bf.levels.length * 12,
        render: (x) => {
          const more = x / bf.levels.length;
          return (
            <>
              <Text style={s.h4}>층별 타임라인 (최적면 · 동지 09~15시, 15분 단위 · 노랑=햇빛 회색=그림자)</Text>
              <View style={{ flexDirection: "row", marginLeft: 46 * s.z, marginRight: 36 * s.z, marginBottom: 2 }}>
                {[9, 10, 11, 12, 13, 14, 15].map((h) => (
                  <Text key={h} style={[s.muted, h === 15 ? { width: (539.28 - 98 * s.z) / 25 + 16 * s.z } : { flex: 4 }]}>
                    {h}시
                  </Text>
                ))}
              </View>
              {bf.levels.map((lv) => (
                <View key={lv.label} style={{ flexDirection: "row", alignItems: "center", height: 17 * s.z + more }}>
                  <Text style={[s.body, { width: 46 * s.z }]}>{lv.label}</Text>
                  <View style={{ flex: 1, flexDirection: "row", gap: 1 }}>
                    {lv.timeline.map((lit, i) => (
                      <View
                        key={i}
                        style={{
                          flex: 1,
                          height: 10 + more * 0.7,
                          borderRadius: 1,
                          backgroundColor: lit ? "#f5b431" : "#94a3b8",
                        }}
                      />
                    ))}
                  </View>
                  <Text style={[s.body, { width: 52 * s.z, textAlign: "right" }]}>{lv.maxRunH.toFixed(2)}h</Text>
                </View>
              ))}
            </>
          );
        },
      },
    );
  }
  chunkRows(
    d.faces.map((f, i) => ({ f, best: i === d.bestFace })),
    12,
  ).forEach((part, pi) =>
    out.push({
      key: `dt-faces-${pi}`,
      gap: pi === 0 ? 12 : 6,
      stretch: (part.length + 1) * 9,
      render: (x) => (
        <>
          {pi === 0 && !bf ? title : null}
          {pi === 0 ? <Text style={s.h4}>면(방향)별 최장 연속 일조 — 1층 / 중간층 / 최상층</Text> : null}
          <Grid
            s={s}
            x={x}
            cols={[
              { width: "28%" },
              { width: "16%", align: "right" },
              { width: "18%", align: "right" },
              { width: "19%", align: "right" },
              { width: "19%", align: "right" },
            ]}
            head={[pi === 0 ? "면" : "면 (계속)", "길이", "1층", "중간층", "최상층"]}
            rows={part.map(({ f, best }) => {
              // 낮은 건물은 층 구분이 셋보다 적을 수 있다
              const at = (label: string) => {
                const lv = f.levels.find((l) => l.label.startsWith(label));
                return lv ? `${lv.maxRunH.toFixed(2)}h` : "—";
              };
              return [
                best ? (
                  <Text key="b" style={{ fontSize: 8.5 * s.z, fontWeight: 700 }}>
                    {f.orientation} (최적면)
                  </Text>
                ) : (
                  f.orientation
                ),
                `${f.lengthM.toFixed(0)}m`,
                at("1층"),
                at("중간"),
                at("최상"),
              ];
            })}
          />
        </>
      ),
    }),
  );
  out.push({
    key: "dt-seasons",
    stretch: 20,
    render: (x) => (
      <>
        <Text style={s.h4}>계절 비교 (1층 최적면 · 09~15시)</Text>
        <KpiRow
          s={s}
          x={x}
          cards={d.seasons.map((sn) => ({
            lines: (
              <>
                <Text style={s.kpiLabel}>{sn.label}</Text>
                <Text style={[s.kpiValue, { fontSize: 13 * s.z }]}>연속 {sn.maxRunH.toFixed(2)}h</Text>
                <Text style={s.kpiLabel}>총 {sn.totalH.toFixed(2)}h</Text>
              </>
            ),
          }))}
        />
        <Text style={[s.muted, { marginTop: 3 }]}>
          ※ 면 = 건물 외곽선의 각 변, 값은 그 면 중앙의 창 높이에서 본 최장 연속 일조. 중간층·최상층은 같은 면의 높이만
          바꾼 값.
        </Text>
      </>
    ),
  });
  return out;
}
