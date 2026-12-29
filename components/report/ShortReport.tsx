"use client";

// 짧은 보고서(이행강제금·아파트 일조) 공통 틀 — 상단 브랜드 띠·꼬리말·표·상자.
// 본문은 덩어리(FillBlock) 목록으로 받아 쪽마다 바닥까지 채운다(lib/pdf/pageFill).
import { Document, Page, StyleSheet, Text, View, type DocumentProps } from "@react-pdf/renderer";
import { type ReactElement, type ReactNode } from "react";
import { ensurePdfFonts } from "@/lib/pdf/fonts";
import { COLORS } from "@/lib/pdf/tokens";
import { FilledPage, planFill, type FillBlock } from "@/lib/pdf/pageFill";
import type { BrandConfig } from "@/lib/branding/types";

ensurePdfFonts();

const F = "Pretendard";
const PAGE = { w: 595.28, h: 841.89, side: 28, bottom: 34, band: 54, top: 14 };

/** 글자 크기 배율 z 를 곱한 글꼴 모음 */
function makeStyles(z: number) {
  return {
    z,
    ...StyleSheet.create({
      h1: { fontSize: 18 * z, fontWeight: 700, marginBottom: 4, fontFamily: F },
      meta: { fontSize: 9 * z, color: COLORS.GRAY, fontFamily: F },
      h3: { fontSize: 11 * z, fontWeight: 700, marginBottom: 5, fontFamily: F },
      h4: { fontSize: 9 * z, fontWeight: 700, marginBottom: 4, fontFamily: F },
      table: { borderWidth: 1, borderColor: COLORS.LIGHT_GRAY, borderStyle: "solid" },
      cell: { fontSize: 8.5 * z, fontFamily: F },
      kpi: {
        flex: 1,
        borderWidth: 1,
        borderColor: COLORS.LIGHT_GRAY,
        borderStyle: "solid",
        borderRadius: 4,
        paddingHorizontal: 10,
      },
      kpiLabel: { fontSize: 8.5 * z, color: COLORS.GRAY, fontFamily: F },
      kpiValue: { fontSize: 16 * z, fontWeight: 700, marginTop: 3, fontFamily: F },
      muted: { fontSize: 8 * z, color: COLORS.GRAY, lineHeight: 1.5, fontFamily: F },
      body: { fontSize: 9 * z, lineHeight: 1.55, fontFamily: F },
    }),
  };
}
export type ShortStyles = ReturnType<typeof makeStyles>;

/** 시험해 볼 글자 크기 — 앞에 있을수록 먼저 고른다 */
const SCALES = [1, 1.06, 0.95, 1.12, 1.18, 1.25, 1.32];
/** 덩어리 사이가 이만큼(pt)보다 벌어지지 않는 첫 크기를 쓴다 */
const GOOD_GAP = 32;

/** 숫자 카드 한 줄 */
export function KpiRow({
  s,
  x,
  cards,
}: {
  s: ShortStyles;
  x: number;
  cards: Array<{ lines: ReactNode; bg?: string }>;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {cards.map((c, i) => (
        <View
          key={i}
          style={[s.kpi, { paddingVertical: 10 + x / 2 }, c.bg ? { backgroundColor: c.bg, borderColor: c.bg } : {}]}
        >
          {c.lines}
        </View>
      ))}
    </View>
  );
}

export interface GridCol {
  width: string;
  align?: "left" | "right";
}

/** 줄 높이가 함께 늘어나는 표. head 가 없으면 머리줄 없이, 첫 칸을 제목 칸으로 칠한다. */
export function Grid({
  s,
  x,
  cols,
  head,
  rows,
}: {
  s: ShortStyles;
  x: number;
  cols: GridCol[];
  head?: string[];
  rows: ReactNode[][];
}) {
  const pad = x / (2 * (rows.length + (head ? 1 : 0)));
  const cell = (c: ReactNode, i: number, header: boolean) => (
    <View
      key={i}
      style={{
        width: cols[i].width,
        paddingVertical: 5 + pad,
        paddingHorizontal: 6,
        justifyContent: "center",
        backgroundColor: header || (!head && i === 0) ? COLORS.CREAM : undefined,
      }}
    >
      {typeof c === "string" ? (
        <Text style={[s.cell, { fontWeight: header ? 700 : 400, textAlign: cols[i].align ?? "left" }]}>{c}</Text>
      ) : (
        c
      )}
    </View>
  );
  const line = (last: boolean) => ({
    flexDirection: "row" as const,
    borderBottomWidth: last ? 0 : 1,
    borderBottomColor: COLORS.LIGHT_GRAY,
    borderBottomStyle: "solid" as const,
  });
  return (
    <View style={s.table}>
      {head ? <View style={line(rows.length === 0)}>{head.map((h, i) => cell(h, i, true))}</View> : null}
      {rows.map((r, k) => (
        <View key={k} style={line(k === rows.length - 1)}>
          {r.map((c, i) => cell(c, i, false))}
        </View>
      ))}
    </View>
  );
}

/** 글줄 묶음 — 늘어난 높이를 줄 사이에 고르게 넣는다 */
export function Lines({ s, x, items, color }: { s: ShortStyles; x: number; items: string[]; color?: string }) {
  return (
    <>
      {items.map((t, i) => (
        <Text key={i} style={[s.body, { marginBottom: x / items.length }, color ? { color } : {}]}>
          · {t}
        </Text>
      ))}
    </>
  );
}

export function noticeBlock(s: ShortStyles, brand: BrandConfig, text: string): FillBlock {
  return {
    key: "notice",
    stretch: 16,
    render: (x) => (
      <View
        style={{
          paddingHorizontal: 10,
          paddingVertical: 9 + x / 2,
          backgroundColor: COLORS.CREAM,
          borderLeftWidth: 3,
          borderLeftColor: brand.primaryColor,
          borderLeftStyle: "solid",
        }}
      >
        <Text style={s.muted}>{text}</Text>
      </View>
    ),
  };
}

export async function createShortReport(p: {
  title: string;
  bandSub: string;
  footer: string;
  brand: BrandConfig;
  blocks: (s: ShortStyles) => FillBlock[];
}): Promise<ReactElement<DocumentProps>> {
  const { brand } = p;
  // 글자 크기별로 쪽을 나눠 보고, 빈 간격 없이 차는 것 가운데 기본 크기에 가장 가까운 것을 고른다
  const tries = SCALES.map((z) => p.blocks(makeStyles(z)));
  const plans = await planFill(
    tries.map((blocks) => ({
      blocks,
      width: PAGE.w - PAGE.side * 2,
      height: PAGE.h - PAGE.band - PAGE.top - PAGE.bottom - 1,
      maxRatio: 2.4,
    })),
  );
  const worst = plans.map((plan) => Math.max(...plan.pages.flat().map((it) => it.gap)));
  const ok = worst.findIndex((g) => g <= GOOD_GAP);
  const pick = ok >= 0 ? ok : worst.indexOf(Math.min(...worst));
  const blocks = tries[pick];
  const plan = plans[pick];
  const s = makeStyles(1);
  return (
    <Document title={p.title} author={`${brand.brandTagline} 시뮬레이터`}>
      {plan.pages.map((page, i) => (
        <Page key={i} size="A4" wrap={false} style={{ minHeight: PAGE.h, fontFamily: F, color: COLORS.DARK }}>
          <View
            style={{
              height: PAGE.band,
              backgroundColor: brand.primaryColor,
              paddingHorizontal: PAGE.side,
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "white", fontSize: 10, letterSpacing: 1.5, fontFamily: F }}>
              {brand.companyNameEn} · {brand.brandTaglineEn}
            </Text>
            <Text style={{ color: COLORS.CORAL_LIGHT, fontSize: 8, marginTop: 3, fontFamily: F }}>{p.bandSub}</Text>
          </View>
          <View style={{ paddingHorizontal: PAGE.side, paddingTop: PAGE.top }}>
            <FilledPage blocks={blocks} page={page} />
          </View>
          <View
            style={{
              position: "absolute",
              bottom: 10,
              left: PAGE.side,
              right: PAGE.side,
              flexDirection: "row",
              justifyContent: "space-between",
              borderTopWidth: 1,
              borderTopColor: COLORS.LIGHT_GRAY,
              paddingTop: 4,
            }}
          >
            <Text style={s.muted}>{p.footer}</Text>
            <Text style={s.muted}>{`${i + 1} / ${plan.pages.length}`}</Text>
          </View>
        </Page>
      ))}
    </Document>
  );
}
