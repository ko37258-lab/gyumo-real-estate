// PDF 를 만들면서 react-pdf 의 배치 결과(상자 좌표)를 함께 받아 "빈칸 없음·안 깨짐"을 검사한다.
// 글자 좌표만 보면 그림으로 끝나는 쪽을 빈 쪽으로 오해하므로 상자로 잰다.
import { cloneElement, type ReactElement } from "react";

interface LayoutBox {
  top: number;
  left: number;
  width: number;
  height: number;
}
export interface LayoutNode {
  type: string;
  value?: string;
  style?: { position?: string };
  box?: LayoutBox;
  children?: LayoutNode[];
  lines?: Array<{ string: string; xAdvance?: number; box?: { width: number; height: number } }>;
}

export async function renderWithLayout(doc: ReactElement): Promise<{ buf: Buffer; pages: LayoutNode[] }> {
  const { pdf } = await import("@react-pdf/renderer");
  let layout: LayoutNode | null = null;
  const el = cloneElement(doc as ReactElement<{ onRender?: (p: unknown) => void }>, {
    onRender: (p: unknown) => {
      layout = (p as { _INTERNAL__LAYOUT__DATA_: LayoutNode })._INTERNAL__LAYOUT__DATA_;
    },
  });
  const blob = await pdf(el as never).toBlob();
  return {
    buf: Buffer.from(await blob.arrayBuffer()),
    pages: (layout as LayoutNode | null)?.children ?? [],
  };
}

export function textOf(n: LayoutNode): string {
  return (n.value ?? "") + (n.children ?? []).map(textOf).join("");
}

const isFlow = (n: LayoutNode) => n.style?.position !== "absolute" && Boolean(n.box);

/** 상자 밖으로 삐져나온 것(겹침·잘림의 원인)을 모두 찾는다. */
function overflows(n: LayoutNode, path: string, out: string[]) {
  if (n.type === "SVG") return;
  for (const c of n.children ?? []) {
    if (!isFlow(c) || !n.box || !c.box) continue;
    if (n.type !== "TEXT" && c.box.top + c.box.height > n.box.height + 0.6)
      out.push(`${path} 아래로 넘침 ${(c.box.top + c.box.height - n.box.height).toFixed(1)}pt: "${textOf(c).slice(0, 30)}"`);
    if (n.type !== "TEXT" && c.box.left + c.box.width > n.box.width + 0.6)
      out.push(`${path} 옆으로 넘침 ${(c.box.left + c.box.width - n.box.width).toFixed(1)}pt: "${textOf(c).slice(0, 30)}"`);
    overflows(c, path, out);
  }
}

/** 문제 목록을 돌려준다 — 비어 있으면 모든 쪽이 바닥까지 차고 넘친 것이 없다. */
export function checkPages(
  pages: LayoutNode[],
  opts: { bottomOf: (page: number) => number; maxGap?: number; tolerance?: number; pageHeight?: number; nested?: boolean },
): string[] {
  const out: string[] = [];
  const pageHeight = opts.pageHeight ?? 841.89;
  pages.forEach((p, i) => {
    const flow = (p.children ?? []).filter(isFlow);
    const name = `${i + 1}쪽`;
    if (Math.abs((p.box?.height ?? 0) - pageHeight) > 0.5) out.push(`${name} 종이 높이 ${p.box?.height}`);
    const last = flow[flow.length - 1];
    if (!last?.box) return void out.push(`${name} 비어 있음`);
    // 표지처럼 본문이 한 상자 안에 들어 있으면 그 안의 마지막 덩어리로 본다
    const end = last.box.top + last.box.height;
    const goal = opts.bottomOf(i);
    if (Math.abs(end - goal) > (opts.tolerance ?? 2)) out.push(`${name} 바닥까지 ${(goal - end).toFixed(1)}pt 남음/넘침`);
    const blocks = opts.nested || (i === 0 && flow.length <= 2) ? (last.children ?? []) : flow;
    blocks.forEach((b, k) => {
      if (k === 0 || !b.box) return;
      const prev = blocks[k - 1].box!;
      const gap = b.box.top - (prev.top + prev.height);
      if (gap > (opts.maxGap ?? 45)) out.push(`${name} 덩어리 사이 ${gap.toFixed(0)}pt 벌어짐: "${textOf(b).slice(0, 24)}"`);
      if (gap < -0.6) out.push(`${name} 덩어리 겹침: "${textOf(b).slice(0, 24)}"`);
    });
    overflows(p, name, out);
  });
  return out;
}

/** 여러 열로 된 한 쪽 — 열마다 바닥까지 찼는지, 넘친 것이 없는지 */
export function checkColumns(page: LayoutNode, opts: { bottom: number; pageHeight: number; maxGap?: number }): string[] {
  const out: string[] = [];
  if (Math.abs((page.box?.height ?? 0) - opts.pageHeight) > 0.5) out.push(`종이 높이 ${page.box?.height}`);
  const flow = (page.children ?? []).filter(isFlow);
  const cols = flow[flow.length - 1];
  (cols?.children ?? []).forEach((col, i) => {
    const kids = (col.children ?? []).filter(isFlow);
    const last = kids[kids.length - 1];
    if (!last?.box || !cols.box || !col.box) return void out.push(`${i + 1}열 비어 있음`);
    const end = cols.box.top + col.box.top + last.box.top + last.box.height;
    if (Math.abs(end - opts.bottom) > 2.5) out.push(`${i + 1}열 바닥까지 ${(opts.bottom - end).toFixed(1)}pt`);
    kids.forEach((k, n) => {
      if (n === 0 || !k.box) return;
      const prev = kids[n - 1].box!;
      const gap = k.box.top - (prev.top + prev.height);
      if (gap > (opts.maxGap ?? 40)) out.push(`${i + 1}열 사이 ${gap.toFixed(0)}pt 벌어짐`);
    });
  });
  overflows(page, "한장", out);
  return out;
}
