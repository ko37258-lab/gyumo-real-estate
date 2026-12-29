"use client";

// 위반건축물 이행강제금 산정 보고서 (PDF, A4 1~2쪽)
// 계산은 lib/calc/enforcementFine.ts 결과를 그대로 싣는다 — 여기서 다시 계산하지 않는다.

import { Text, type DocumentProps } from "@react-pdf/renderer";
import type { ReactElement } from "react";
import { COLORS } from "@/lib/pdf/tokens";
import type { FillBlock } from "@/lib/pdf/pageFill";
import type { BrandConfig } from "@/lib/branding/types";
import type { FineResult } from "@/lib/calc/enforcementFine";
import { createShortReport, Grid, KpiRow, Lines, noticeBlock, type ShortStyles } from "./ShortReport";

export interface FineReportInput {
  address?: string;
  reviewDate: string;
  /** 입력 조건 — 표에 그대로 싣는 [항목, 값] 쌍 */
  conditions: Array<[string, string]>;
  result: FineResult;
}

const won = (v: number) => `${Math.round(v).toLocaleString("ko-KR")}원`;
const eok = (v: number) =>
  Math.abs(v) >= 1e8
    ? `${(v / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 2 })}억원`
    : Math.abs(v) >= 1e4
      ? `${Math.round(v / 1e4).toLocaleString("ko-KR")}만원`
      : won(v);

const LAWS = [
  "건축법 제80조①1호 — 건폐율·용적률 초과, 무허가·무신고 건축: 1㎡ 시가표준액 × 50% × 위반면적 × 시행령 제115조의3① 비율(건폐율 80% · 용적률 90% · 무허가 100% · 무신고 70%, 조례로 낮춰도 60% 이상)",
  "건축법 제80조①2호 · 시행령 별표 15 — 그 밖의 위반: 시가표준액의 10%(미사용승인 2%, 기타 3% 이하 조례)",
  "제80조① 단서 — 연면적(세대 면적) 60㎡ 이하 주거용 등은 각 호 금액의 ½ 범위에서 조례로 정하는 금액",
  "제80조② · 시행령 제115조의3② — 영리 목적·상습 위반 가중(현행 100% 범위 조례 → 2027.2.12 시행 개정: 50% 이상 100% 이하 의무)",
  "제80조의2 · 시행령 제115조의4 — 소유권 변경·임차인·소면적 등 75%(단서 해당 시 50%), 농어업용 1/5, 1992.6.1 이전 주거용 80/60% 감경. 가중 대상은 감경 제외",
  "제80조⑤ — 최초 시정명령일 기준 1년 2회 이내 조례 횟수만큼 반복 부과(2027.2.12부터 의무 + 다음 연도 가중). ⑥ 시정 시 새 부과 즉시 중지, 기부과분 징수",
  "절차: 시정명령(79조①) → 이행기한 → 문서 계고(80조③) → 부과(④) → 미납 시 「지방행정제재·부과금의 징수 등에 관한 법률」로 징수(⑦)",
];

export async function createEnforcementFineDocument({
  input,
  brand,
}: {
  input: FineReportInput;
  brand: BrandConfig;
}): Promise<ReactElement<DocumentProps>> {
  const r = input.result;
  const light = { color: COLORS.CORAL_LIGHT };
  const build = (s: ShortStyles): FillBlock[] => {
    const blocks: FillBlock[] = [
      {
        key: "head",
        render: () => (
          <>
            <Text style={s.h1}>위반건축물 이행강제금 산정 보고서</Text>
            <Text style={s.meta}>
              {input.address ? `대상: ${input.address} · ` : ""}검토일 {input.reviewDate} · 위반 유형: {r.type.label}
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
                    <Text style={[s.kpiLabel, light]}>1회 부과액</Text>
                    <Text style={[s.kpiValue, { color: "white" }]}>{eok(r.perImposition)}</Text>
                    <Text style={[s.kpiLabel, light]}>{won(r.perImposition)}</Text>
                  </>
                ),
              },
              {
                lines: (
                  <>
                    <Text style={s.kpiLabel}>연간 부과액 ({r.timesPerYear}회/년)</Text>
                    <Text style={s.kpiValue}>{eok(r.perYear)}</Text>
                    <Text style={s.kpiLabel}>{won(r.perYear)}</Text>
                  </>
                ),
              },
              {
                lines: (
                  <>
                    <Text style={s.kpiLabel}>{r.years}년 누적 (시정 없이 지속 시)</Text>
                    <Text style={[s.kpiValue, { color: "#B91C1C" }]}>{eok(r.total)}</Text>
                    <Text style={s.kpiLabel}>{won(r.total)}</Text>
                  </>
                ),
              },
            ]}
          />
        ),
      },
      {
        key: "conditions",
        gap: 14,
        stretch: input.conditions.length * 10,
        render: (x) => (
          <>
            <Text style={s.h3}>1. 입력 조건</Text>
            <Grid s={s} x={x} cols={[{ width: "34%" }, { width: "66%" }]} rows={input.conditions} />
          </>
        ),
      },
      {
        key: "steps",
        gap: 14,
        stretch: (r.steps.length + 1) * 10,
        render: (x) => (
          <>
            <Text style={s.h3}>2. 산정 과정</Text>
            <Grid
              s={s}
              x={x}
              cols={[
                { width: "6%" },
                { width: "26%" },
                { width: "34%" },
                { width: "16%", align: "right" },
                { width: "18%" },
              ]}
              head={["#", "단계", "산식", "금액", "근거"]}
              rows={r.steps.map((st, i) => [String(i + 1), st.label, st.formula, won(st.amount), st.basis])}
            />
            <Text style={[s.muted, { marginTop: 3 }]}>
              ※ 기본액 → 주거용 특례(½) → 가중 → 감경 순으로 적용. 연간 = 1회 × 연 부과 횟수, 누적 = 연간 × 연수.
            </Text>
          </>
        ),
      },
    ];
    if (r.warnings.length > 0) {
      blocks.push({
        key: "warnings",
        gap: 14,
        stretch: r.warnings.length * 5,
        render: (x) => (
          <>
            <Text style={s.h3}>3. 유의사항</Text>
            <Lines s={s} x={x} items={r.warnings} color="#991B1B" />
          </>
        ),
      });
    }
    blocks.push(
      {
        key: "laws",
        gap: 14,
        stretch: LAWS.length * 6,
        render: (x) => (
          <>
            <Text style={s.h3}>{r.warnings.length > 0 ? "4" : "3"}. 근거 법령 · 절차</Text>
            <Lines s={s} x={x} items={LAWS} />
          </>
        ),
      },
      noticeBlock(
        s,
        brand,
        `본 보고서는 ${brand.companyName} 부동산공법 시뮬레이터가 건축법령(법제처 2026.9 확인)에 따라 산정한 참고 자료입니다. 실제 부과액은 관할 지방자치단체 조례(비율·횟수·감경)와 「지방세법」 시가표준액, 허가권자의 판단에 따라 달라지며, 법률·세무 자문이나 행정처분의 근거가 아닙니다. 작성: ${brand.brandTagline} ${brand.authorName} · 법률자문: ${brand.legalAdvisor}`,
      ),
    );
    return blocks;
  };
  return createShortReport({
    title: `이행강제금 산정 보고서 ${input.reviewDate}`,
    bandSub: "ENFORCEMENT FINE ESTIMATE · 건축법 제80조",
    footer: `${brand.corporationName} · 이행강제금 산정 보고서 · ${input.reviewDate}`,
    brand,
    blocks: build,
  });
}
