"use client";

// 실제 필지가 없을 때 — 이 자리에서 주소를 넣고 실제 땅 위에 그리기
import { useState } from "react";
import { EXAMPLE_ADDRESS } from "@/lib/report/dataStatus";
import { startDrawOnLand } from "@/lib/drawOnLand";
import { useSimulatorStore } from "@/store/simulator";
import { useLandInfoStore } from "@/store/landinfo";

export function DrawOnLand() {
  const saved = useSimulatorStore((s) => s.address);
  const looked = useLandInfoStore((s) => s.data);
  const [text, setText] = useState(saved === EXAMPLE_ADDRESS ? "" : saved);
  const q = text.trim();
  return (
    <form
      className="mb-3 rounded-md border border-[var(--info)] bg-card p-3"
      onSubmit={(e) => { e.preventDefault(); if (q) startDrawOnLand(q); }}
    >
      <label htmlFor="draw-address" className="block text-[14px] font-bold">실제 땅 위에 그려 보기</label>
      <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">
        {looked
          ? "조회한 땅의 지적도 모양을 받지 못해 네모난 땅으로 그렸습니다. 주소를 확인하고 다시 해 보세요."
          : "지금은 네모난 예시 땅입니다. 주소를 넣으면 지도 위 그 땅에 건물이 지어집니다."}
      </p>
      <div className="mt-2 flex gap-1.5">
        <input
          id="draw-address" value={text} onChange={(e) => setText(e.target.value)} placeholder="예: 역삼동 825-3"
          className="h-10 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-[14px]"
        />
        <button type="submit" disabled={!q} className="h-10 shrink-0 rounded-md bg-[var(--info)] px-4 text-[13px] font-bold whitespace-nowrap text-[var(--info-foreground)] disabled:opacity-50">땅 위에 그리기</button>
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">로그인이 필요하고, 지번 조회 1회가 사용됩니다.</p>
    </form>
  );
}
