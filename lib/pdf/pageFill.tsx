"use client";

// 보고서 덩어리(FillBlock)를 재고 → 쪽을 나누고 → 꽉 차게 그린다. 나누는 규칙은 pageFillPlan.ts.
//
// 순서: ① 아주 긴 종이 한 장에 덩어리를 늘어놓아 실제 높이를 잰다(그림은 자리만)
//       ② planPages 로 쪽을 나눈다 ③ 쪽마다 정해진 높이로 다시 그린다.
import { Document, Page, View, pdf } from "@react-pdf/renderer";
import { Fragment, type ReactElement, type ReactNode } from "react";
import { fillPage, planPages, type FilledItem, type FillItem } from "./pageFillPlan";

export interface FillBlock {
  key: string;
  /** x = 이 덩어리가 더 차지할 높이(pt). 반드시 자연 높이 + x 만큼 커지게 그린다. */
  render: (x: number) => ReactNode;
  /** 보기 좋게 늘어나는 높이 (기본 0 = 늘어나지 않음). 쪽이 정말 남으면 x 가 1.8배까지 올 수 있다 */
  stretch?: number;
  /** 앞 덩어리와의 기본 간격 (기본 12) */
  gap?: number;
}

/** 덩어리 목록 하나의 배치 결과 */
export interface FillPlan {
  pages: FilledItem[][];
  /** 쪽 높이 − 자연 높이 (single 묶음만). 음수면 한 쪽에 안 들어간다 */
  slack: number;
}

const SHEET_HEIGHT = 40000;

interface LayoutNode {
  type?: string;
  box?: { height?: number };
  children?: LayoutNode[];
}

/** 덩어리들의 자연 높이(pt)를 잰다. */
async function measure(groups: Array<{ blocks: FillBlock[]; width: number }>): Promise<number[][]> {
  let layout: { children?: LayoutNode[] } | null = null;
  const doc = (
    <Document
      onRender={(p: unknown) => {
        layout = (p as { _INTERNAL__LAYOUT__DATA_?: { children?: LayoutNode[] } })._INTERNAL__LAYOUT__DATA_ ?? null;
      }}
    >
      {groups.map((g, i) => (
        <Page key={i} size={[g.width, SHEET_HEIGHT]} wrap={false}>
          {g.blocks.map((b) => (
            <View key={b.key} style={{ fontFamily: "Pretendard" }}>
              {b.render(0)}
            </View>
          ))}
        </Page>
      ))}
    </Document>
  );
  await pdf(doc).toBlob();
  const pages = (layout as { children?: LayoutNode[] } | null)?.children ?? [];
  return groups.map((g, i) => {
    const kids = pages[i]?.children ?? [];
    if (kids.length !== g.blocks.length) throw new Error("보고서 높이를 재지 못했습니다");
    return kids.map((k) => k.box?.height ?? 0);
  });
}

const toItems = (blocks: FillBlock[], heights: number[]): FillItem[] =>
  blocks.map((b, i) => ({ height: heights[i], stretch: b.stretch ?? 0, gap: b.gap ?? 12 }));

export interface FillGroup {
  blocks: FillBlock[];
  /** 본문 폭 */
  width: number;
  /** 본문 높이 — 다른 묶음을 재고 나서 정할 때는 함수(묶음별 자연 높이 합을 받는다) */
  height: number | ((naturalHeights: number[]) => number);
  /** 한 쪽에 모두 담는다(표지) */
  single?: boolean;
  /** 늘어나는 배수 한도 (기본은 pageFillPlan 의 값) */
  maxRatio?: number;
}

/** 여러 묶음(표지·본문)을 한 번에 재고 배치한다. */
export async function planFill(groups: FillGroup[]): Promise<FillPlan[]> {
  const heights = await measure(groups);
  const all = groups.map((g, i) => toItems(g.blocks, heights[i]));
  const natural = all.map((items) => items.reduce((a, it, i) => a + it.height + (i > 0 ? it.gap : 0), 0));
  return groups.map((g, i) => {
    const items = all[i];
    const height = typeof g.height === "function" ? g.height(natural) : g.height;
    if (!g.single) return { pages: planPages(items, height, g.maxRatio), slack: 0 };
    return { pages: [fillPage(items, 0, items.length - 1, height, g.maxRatio)], slack: height - natural[i] };
  });
}

/** 배치 결과의 한 쪽을 그린다. */
export function FilledPage({ blocks, page }: { blocks: FillBlock[]; page: FilledItem[] }): ReactElement {
  return (
    <>
      {page.map((it) => (
        <Fragment key={blocks[it.index].key}>
          <View style={{ marginTop: it.gap, fontFamily: "Pretendard" }}>{blocks[it.index].render(it.extra)}</View>
        </Fragment>
      ))}
    </>
  );
}
