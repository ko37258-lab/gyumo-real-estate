"use client";

// 한장 요약 보고서 (A4 가로 1장) — "간단히 보고할 때" 쓰는 브리핑 시트. (2026-09-21)
//
// 값은 전부 buildOnePagerFields(ReportInputs) 에서 온다 = 화면·기존 PDF와 같은 계산원.
// 하단 띠에 작성자 인적사항(ReporterProfile)을 넣고, 확인 전 전제를 같은 장에 남긴다.
//
// 세 열은 각각 덩어리(FillBlock) 목록이고, 높이를 재서 바닥까지 꽉 채운다(lib/pdf/pageFill).
// 줄 수가 달라질 수 있는 칸(확인 전 전제·층별·판정 이유)은 "많이 싣는 안"부터 재 보고
// 한 장에 들어가는 첫 안을 쓴다 — 자료가 적으면 더 보여 주고, 많으면 줄인다.

import { Document, Image as PdfImage, Page, StyleSheet, Text, View, type DocumentProps } from "@react-pdf/renderer";
import type { ReactElement, ReactNode } from "react";
import { ensurePdfFonts } from "@/lib/pdf/fonts";
import { COLORS } from "@/lib/pdf/tokens";
import { FilledPage, planFill, type FillBlock, type FillGroup } from "@/lib/pdf/pageFill";
import type { ReportInputs } from "@/lib/ai/types";
import type { BrandConfig } from "@/lib/branding/types";
import { DEFAULT_BRAND } from "@/lib/branding/defaults";
import { buildOnePagerFields, type OnePagerFields, type OnePagerRow } from "@/lib/report/onePager";
import { EMPTY_REPORTER, hasReporterInfo, type ReporterProfile } from "@/lib/report/reporter";
import { buildReportTitle } from "@/lib/report/dataStatus";

ensurePdfFonts();

const PAGE = { w: 841.89, h: 595.28, side: 22, top: 18, bottom: 78 };
const COL_GAP = 8;

const VERDICT_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
  hold: { bg: "#F1EFEA", fg: "#6B6357", label: "판정 보류" },
  loss: { bg: "#FBE9E4", fg: "#98311B", label: "손실" },
  risk: { bg: "#FBF1E0", fg: "#8A5A12", label: "여유 부족" },
  ok: { bg: "#EAF1EC", fg: "#2F5D3F", label: "이익 발생" },
};

const s = StyleSheet.create({
  page: {
    fontFamily: "Pretendard",
    color: COLORS.DARK,
    backgroundColor: COLORS.WHITE,
    paddingTop: PAGE.top,
    // 하단 인적사항 띠(absolute)가 차지하는 높이만큼 비워 둔다 — 본문이 띠 밑으로 깔리면 안 됨
    paddingBottom: PAGE.bottom,
    minHeight: PAGE.h,
    paddingHorizontal: PAGE.side,
  },

  /* 머리말 */
  head: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  title: { fontSize: 17, fontWeight: 700, letterSpacing: -0.3 },
  subtitle: { fontSize: 8.5, color: COLORS.GRAY, marginTop: 3 },
  unverifiedBadge: {
    alignSelf: "flex-start",
    marginBottom: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 3,
    backgroundColor: "#F59E0B",
  },
  unverifiedBadgeText: { fontSize: 7.5, fontWeight: 700, color: COLORS.WHITE },
  addressNote: { fontSize: 7.5, color: "#8A5A12", marginTop: 2 },
  brandBox: { alignItems: "flex-end" },
  brandName: { fontSize: 10, fontWeight: 700, color: COLORS.CORAL_DARK },
  brandSub: { fontSize: 7.5, color: COLORS.GRAY, marginTop: 2 },
  rule: { height: 2.2, backgroundColor: COLORS.CORAL_DARK, marginTop: 7 },
  ruleThin: { height: 0.6, backgroundColor: COLORS.LIGHT_GRAY, marginTop: 1.5 },

  /* KPI */
  kpiRow: { flexDirection: "row", gap: 6, marginTop: 8 },
  kpi: {
    flex: 1,
    backgroundColor: COLORS.CREAM,
    borderLeftWidth: 2.5,
    borderLeftColor: COLORS.CORAL_DARK,
    paddingVertical: 6.5,
    paddingHorizontal: 8,
  },
  kpiLabel: { fontSize: 7.5, color: COLORS.GRAY, letterSpacing: 0.3 },
  kpiValue: { fontSize: 13.5, fontWeight: 700, marginTop: 2 },
  kpiSub: { fontSize: 6.8, color: COLORS.GRAY, marginTop: 2, lineHeight: 1.3 },

  /* 본문 카드 */
  card: {
    borderWidth: 0.8,
    borderTopWidth: 0,
    borderColor: COLORS.LIGHT_GRAY,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  cardHead: {
    fontSize: 8.5,
    fontWeight: 700,
    color: COLORS.WHITE,
    backgroundColor: COLORS.CORAL_DARK,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 0.5,
    borderBottomColor: "#EFEDE9",
    gap: 6,
  },
  rowLabel: { fontSize: 8, color: COLORS.GRAY, width: 74 },
  rowLabelNarrow: { fontSize: 8, color: COLORS.GRAY, width: 44 },
  rowValueBox: { flex: 1, alignItems: "flex-end" },
  rowValue: { fontSize: 8.8, fontWeight: 700, textAlign: "right" },
  rowNote: { fontSize: 6.6, color: "#8C867C", textAlign: "right", marginTop: 1.2, lineHeight: 1.25 },

  /* 판정 */
  verdict: { marginTop: 3, paddingHorizontal: 7, borderRadius: 3 },
  verdictTitle: { fontSize: 8.6, fontWeight: 700 },
  verdictReason: { fontSize: 6.9, marginTop: 2, lineHeight: 1.35 },

  /* 이미지 */
  imgCap: { fontSize: 6.8, color: COLORS.GRAY, marginTop: 3, textAlign: "center" },

  /* 전제 */
  cautionHead: { fontSize: 7.5, fontWeight: 700, color: "#8A5A12", marginBottom: 2 },
  cautionItem: { fontSize: 6.9, color: COLORS.GRAY, lineHeight: 1.4 },

  /* 꼬리말 — 작성자 인적사항 */
  footer: {
    position: "absolute",
    left: 22,
    right: 22,
    bottom: 14,
  },
  footerRule: { height: 1.6, backgroundColor: COLORS.CORAL_DARK },
  footerBody: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingTop: 5,
  },
  office: { fontSize: 9, fontWeight: 700 },
  officeSub: { fontSize: 7, color: COLORS.GRAY, marginTop: 2, lineHeight: 1.35 },
  personRow: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  personTitles: { fontSize: 7.5, color: COLORS.GRAY, paddingBottom: 1.5 },
  personName: { fontSize: 13, fontWeight: 700, letterSpacing: 1 },
  personContact: { fontSize: 9, fontWeight: 700, color: COLORS.CORAL_DARK, paddingBottom: 1 },
  personSub: { fontSize: 7, color: COLORS.GRAY, marginTop: 2, textAlign: "right" },
  disclaimer: { fontSize: 6.2, color: "#9A948B", marginTop: 4, lineHeight: 1.35 },
});

/** 카드 — 늘어난 높이(x)는 모든 줄이 똑같이 나눠 갖는다 */
function RowsCard({
  title,
  rows,
  x,
  narrowLabel,
  omitted = 0,
  children,
}: {
  title: string;
  rows: OnePagerRow[];
  x: number;
  /** 라벨이 짧은 표(예: "1F~13F")용 — 라벨 칸 폭을 줄여 값·비고에 더 넓은 공간을 준다 */
  narrowLabel?: boolean;
  omitted?: number;
  children?: ReactNode;
}) {
  const pad = 2 + x / (2 * Math.max(1, rows.length));
  return (
    <>
      <Text style={s.cardHead}>{title}</Text>
      <View style={s.card}>
        {rows.map((r, i) => (
          <View
            key={`${r.label}-${i}`}
            style={[s.row, { paddingVertical: pad }, i === rows.length - 1 ? { borderBottomWidth: 0 } : {}]}
          >
            <Text style={narrowLabel ? s.rowLabelNarrow : s.rowLabel}>{r.label}</Text>
            <View style={s.rowValueBox}>
              <Text style={s.rowValue}>{r.value}</Text>
              {r.note ? <Text style={s.rowNote}>{r.note}</Text> : null}
            </View>
          </View>
        ))}
        {omitted > 0 ? (
          <Text style={{ fontSize: 6.4, color: COLORS.GRAY, marginTop: 1 }}>
            외 {omitted}개 구간 — 상세 보고서 참조
          </Text>
        ) : null}
        {children}
      </View>
    </>
  );
}

const rowsCard = (key: string, title: string, rows: OnePagerRow[], narrowLabel = false, omitted = 0): FillBlock => ({
  key,
  gap: 6,
  stretch: rows.length * 10,
  render: (x) => <RowsCard title={title} rows={rows} x={x} narrowLabel={narrowLabel} omitted={omitted} />,
});

/** 왼쪽 열 — 토지 개요 · 검토 의견 · 확인 전 전제 */
function landColumn(f: OnePagerFields, comment: string, cautionCount: number): FillBlock[] {
  const out: FillBlock[] = [rowsCard("land", "토지 개요", f.landRows)];
  if (comment) {
    out.push({
      key: "comment",
      gap: 6,
      stretch: 10,
      render: (x) => (
        <>
          <Text style={s.cardHead}>검토 의견</Text>
          <View style={[s.card, { paddingVertical: 5 + x / 2 }]}>
            <Text style={{ fontSize: 7.8, lineHeight: 1.5, color: COLORS.DARK }}>{comment}</Text>
          </View>
        </>
      ),
    });
  }
  const shown = f.cautions.slice(0, cautionCount);
  const rest = f.cautions.length - shown.length;
  if (shown.length > 0) {
    out.push({
      key: "cautions",
      gap: 6,
      stretch: shown.length * 4,
      render: (x) => (
        <View
          style={{
            backgroundColor: "#FAF8F4",
            borderWidth: 0.6,
            borderColor: "#EDE9E1",
            borderRadius: 3,
            paddingHorizontal: 8,
            paddingVertical: 4,
          }}
        >
          <Text style={s.cautionHead}>확인 전 전제 — 바뀌면 규모·사업성이 달라집니다</Text>
          {shown.map((c, i) => (
            <Text key={i} style={[s.cautionItem, { marginBottom: x / shown.length }]}>
              · {c}
            </Text>
          ))}
          {rest > 0 ? <Text style={s.cautionItem}>· 외 {rest}건 — 상세 보고서 참조</Text> : null}
        </View>
      ),
    });
  }
  return out;
}

/** 가운데 열 — 건축 가능 규모 · 층별 개요 */
function scaleColumn(f: OnePagerFields, floorCount: number): FillBlock[] {
  const out = [rowsCard("scale", "건축 가능 규모 (입력 조건 기준 추정)", f.scaleRows)];
  if (f.floorRows.length > 0)
    out.push(
      rowsCard("floors", "층별 개요 (요약)", f.floorRows.slice(0, floorCount), true, f.floorRows.length - floorCount),
    );
  return out;
}

interface Shot {
  src: string;
  cap: string;
}

/** 오른쪽 열 — 그림 · 사업비·사업성 */
function visualColumn(f: OnePagerFields, input: ReportInputs, reasonCount: number): FillBlock[] {
  const map: Shot | null = input.locationMap ? { src: input.locationMap, cap: "위치도 (위성)" } : null;
  const mass: Shot | null = input.visualization3D
    ? { src: input.visualization3D, cap: "배치 매스 (입력 조건 기준 추정 형상)" }
    : null;
  const photo: Shot | null = input.realPhoto
    ? { src: input.realPhoto, cap: "실사 예상 이미지 (AI 그림, 실제와 다를 수 있음)" }
    : null;
  const pair = [map, mass].filter((v): v is Shot => v !== null);
  const hasCost = f.costRows.length > 0;
  // 사업비 칸이 있으면 위치도·3D 를 나란히, 없으면 위아래로 크게
  const shotRows: Shot[][] = [
    ...(photo ? [[photo]] : []),
    ...(hasCost || photo ? (pair.length ? [pair] : []) : pair.map((p) => [p])),
  ];
  const out: FillBlock[] = shotRows.map((shots, k) => ({
    key: `shots-${k}`,
    gap: 6,
    stretch: 70,
    render: (x) => (
      <View style={{ flexDirection: "row", gap: 5 }}>
        {shots.map((im) => (
          <View key={im.cap} style={{ flex: 1 }}>
            <PdfImage src={im.src} style={{ width: "100%", height: 74 + x, objectFit: "cover", borderRadius: 3 }} />
            <Text style={s.imgCap}>{im.cap}</Text>
          </View>
        ))}
      </View>
    ),
  }));
  if (hasCost) {
    const v = f.verdict ? VERDICT_STYLE[f.verdict.kind] : null;
    out.push({
      key: "cost",
      gap: 6,
      stretch: f.costRows.length * 10,
      render: (x) => (
        <RowsCard title="사업비 · 사업성" rows={f.costRows} x={x}>
          {v && f.verdict ? (
            <View style={[s.verdict, { backgroundColor: v.bg, paddingVertical: 5 }]}>
              {/* 배지(판정 종류)와 제목을 한 번씩만 — "판정 보류 — 사업성 판정 보류…" 처럼
                  같은 말이 중복 출력되던 문제를 막기 위해 제목 문구에 배지 라벨을 섞지 않는다. */}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <Text
                  style={{
                    fontSize: 6.8,
                    fontWeight: 700,
                    color: COLORS.WHITE,
                    backgroundColor: v.fg,
                    paddingHorizontal: 5,
                    paddingVertical: 1.5,
                    borderRadius: 2,
                  }}
                >
                  {v.label}
                </Text>
                <Text style={[s.verdictTitle, { color: v.fg, flex: 1 }]}>{f.verdict.title}</Text>
              </View>
              {f.verdict.reasons.slice(0, reasonCount).map((r) => (
                <Text key={r} style={[s.verdictReason, { color: v.fg }]}>
                  {reasonCount > 1 ? "· " : ""}
                  {r}
                </Text>
              ))}
            </View>
          ) : null}
        </RowsCard>
      ),
    });
  }
  return out;
}

export interface OnePagerProps {
  input: ReportInputs;
  brand?: BrandConfig;
  reporter?: ReporterProfile;
  /** 상단 제목 대신 쓸 사용자 문구 (선택) */
  headline?: string;
  /** 한 줄 코멘트 (선택) */
  comment?: string;
}

/** n, n-1, … , min */
const countdown = (n: number, min: number) =>
  Array.from({ length: Math.max(1, n - min + 1) }, (_, i) => Math.max(n - i, Math.min(n, min)));

/** 한장 보고서 문서를 만든다 — 높이를 먼저 재야 하므로 비동기. */
export async function createOnePagerDocument({
  input,
  brand = DEFAULT_BRAND,
  reporter = EMPTY_REPORTER,
  headline,
  comment,
}: OnePagerProps): Promise<ReactElement<DocumentProps>> {
  const f: OnePagerFields = buildOnePagerFields(input);
  const hasReporter = hasReporterInfo(reporter);
  // 제목 — 조회 전(예시값·미조회 입력)이면 주소를 제목으로 쓰지 않고, 사용자가 상단 제목을
  // 직접 입력했어도 "예시 조건 검토" 배지는 그대로 남긴다(단일 판정원: lib/report/dataStatus).
  const titleInfo = buildReportTitle({
    status: input.addressStatus ?? f.addressStatus,
    address: input.address ?? "",
    userHeadline: headline,
  });
  const headBlock: FillBlock = {
    key: "head",
    render: () => (
      <>
        {/* 머리말 */}
        <View style={s.head}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            {!titleInfo.isVerified && titleInfo.badgeLabel ? (
              <View style={s.unverifiedBadge}>
                <Text style={s.unverifiedBadgeText}>※ {titleInfo.badgeLabel}</Text>
              </View>
            ) : null}
            <Text style={s.title}>{titleInfo.title}</Text>
            {titleInfo.addressNote ? <Text style={s.addressNote}>{titleInfo.addressNote}</Text> : null}
            <Text style={s.subtitle}>{f.subtitle}</Text>
          </View>
          <View style={s.brandBox}>
            <Text style={s.brandName}>
              {brand.companyName} · {brand.brandTagline}
            </Text>
            <Text style={s.brandSub}>건축가능 규모검토 요약 · 검토일 {f.reviewDate}</Text>
          </View>
        </View>
        <View style={s.rule} />
        <View style={s.ruleThin} />

        {/* 핵심 4칸 */}
        <View style={s.kpiRow}>
          {f.kpis.map((k) => (
            <View key={k.label} style={s.kpi}>
              <Text style={s.kpiLabel}>{k.label}</Text>
              <Text style={s.kpiValue}>{k.value}</Text>
              {k.sub ? <Text style={s.kpiSub}>{k.sub}</Text> : null}
            </View>
          ))}
        </View>
      </>
    ),
  };

  // 열마다 "많이 싣는 안"부터 차례로 — 자연 높이가 들어가는 첫 안을 고른다
  const candidates: FillBlock[][][] = [
    countdown(Math.min(f.cautions.length, 14), 1).map((n) => landColumn(f, comment?.trim() ?? "", n)),
    countdown(Math.min(f.floorRows.length, 14), 3).map((n) => scaleColumn(f, n)),
    countdown(Math.min(f.verdict?.reasons.length ?? 0, 6), 1).map((n) => visualColumn(f, input, n)),
  ].filter((c) => c[0].length > 0);
  const inner = PAGE.w - PAGE.side * 2;
  const colW = (inner - COL_GAP * (candidates.length - 1)) / candidates.length;
  const colH = (natural: number[]) => PAGE.h - PAGE.top - PAGE.bottom - natural[0] - COL_GAP - 1;
  const groups: FillGroup[] = [
    { blocks: [headBlock], width: inner, height: 0, single: true },
    ...candidates.flatMap((c) =>
      c.map((blocks) => ({ blocks, width: colW, height: colH, single: true, maxRatio: Infinity })),
    ),
  ];
  const plans = await planFill(groups);
  let at = 1;
  const columns = candidates.map((c) => {
    const mine = c.map((blocks, i) => ({ blocks, plan: plans[at + i] }));
    at += c.length;
    return mine.find((m) => m.plan.slack >= 0) ?? mine[mine.length - 1];
  });

  return (
    <Document
      title={`${titleInfo.title} 규모검토 요약`}
      author={reporter.name || brand.authorName}
      creator="MR.K 건축가능 규모검토"
    >
      <Page size="A4" orientation="landscape" style={s.page} wrap={false}>
        {headBlock.render(0)}
        <View style={{ flexDirection: "row", gap: COL_GAP, marginTop: COL_GAP }}>
          {columns.map((c, i) => (
            <View key={i} style={{ width: colW }}>
              <FilledPage blocks={c.blocks} page={c.plan.pages[0]} />
            </View>
          ))}
        </View>

        {/* 꼬리말 — 작성자 인적사항 */}
        <View style={s.footer} fixed>
          <View style={s.footerRule} />
          <View style={s.footerBody}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={s.office}>
                {reporter.officeName || brand.corporationName}
                {reporter.officeBranch ? `  ${reporter.officeBranch}` : ""}
              </Text>
              <Text style={s.officeSub}>
                {[reporter.officeAddress, reporter.regNo ? `등록번호 ${reporter.regNo}` : ""]
                  .filter(Boolean)
                  .join("  ·  ") || "설정에서 사무소 정보를 입력하면 이 줄에 표시됩니다."}
              </Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <View style={s.personRow}>
                {reporter.titles ? <Text style={s.personTitles}>{reporter.titles}</Text> : null}
                <Text style={s.personName}>{reporter.name || brand.authorName}</Text>
                {reporter.phone ? <Text style={s.personContact}>{reporter.phone}</Text> : null}
              </View>
              {reporter.email ? <Text style={s.personSub}>{reporter.email}</Text> : null}
              {!hasReporter ? <Text style={s.personSub}>작성자 정보 미입력 — 한장 보고서 창에서 입력</Text> : null}
            </View>
          </View>
          <Text style={s.disclaimer}>
            본 요약은 입력 조건에 따른 추정치이며 인허가 가능 규모를 보장하지 않습니다. 지구단위계획·건축선·조례 등 개별
            규제와 현황 측량 결과에 따라 달라질 수 있어, 실제 사업 판단 전 건축사 검토가 필요합니다.
          </Text>
        </View>
      </Page>
    </Document>
  );
}
