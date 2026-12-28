"use client";

// 지을 수 있는 용도 → 추천 스타일 3가지. 고르면 아래 3D 가 지도 위에 다시 지어진다.
import type { ZoneCode } from "@/lib/zones";
import { ZONES } from "@/lib/zones";
import type { ParkingUsageCode } from "@/lib/parking-standards";
import type { PlanResult } from "@/lib/plan/computePlan";
import { USE_GROUP_OF, USE_SHORT_LABEL } from "@/lib/building-use";
import { useIn, usesOf, useWarnings, VERDICT_LABEL, ZONE_USES, ZONE_USES_CHECKED, type UseVerdict } from "@/lib/plan/zoneUses";
import type { FormKey } from "@/lib/three/buildModel";
import type { BuildLook } from "@/lib/three/buildStyles";

const TONE: Record<UseVerdict, string> = {
  ok: "text-emerald-800 dark:text-emerald-300",
  cond: "text-sky-800 dark:text-sky-300",
  ordinance: "text-amber-800 dark:text-amber-300",
  no: "text-red-700 dark:text-red-300",
};

/** 스타일 모양을 비스듬히 본 작은 그림 */
function FormSketch({ look }: { look: BuildLook }) {
  const n = 5, h = 11, r = look.form === "curve" ? 7 : 0;
  return (
    <svg viewBox="0 0 88 74" className="h-16 w-full" aria-hidden="true">
      {Array.from({ length: n }, (_, k) => {
        const y = 66 - (k + 1) * h, dx = look.form === "step" && k > 0 ? (Math.floor((k - 1) / 2) % 2 ? -7 : 7) : 0;
        return (
          <g key={k} transform={`translate(${dx} 0)`}>
            <path d={`M58 ${y} l12 -6 v${h} l-12 6 z`} fill={look.wall} stroke={look.trim} strokeWidth=".6" style={{ filter: "brightness(.72)" }} />
            <rect x="20" y={y} width="38" height={h} rx={r / 3} fill={look.wall} stroke={look.trim} strokeWidth=".6" />
            {look.facade === "band"
              ? <rect x="20" y={y + 3} width="38" height="5" rx={r / 3} fill={look.glass} />
              : Array.from({ length: look.facade === "grid" ? 7 : 4 }, (_, i) => {
                const w = look.facade === "grid" ? 4.4 : 5.4, step = look.facade === "grid" ? 5.2 : 9.2;
                return <rect key={i} x={22 + i * step} y={y + 2.6} width={w} height={look.facade === "grid" ? 7 : 5.6} fill={look.glass} />;
              })}
          </g>
        );
      })}
    </svg>
  );
}

export function BuildPicker({ zone, usage, form, looks, plan, disabled, onUse, onForm }: {
  zone: ZoneCode;
  usage: ParkingUsageCode;
  form: FormKey;
  looks: BuildLook[];
  plan: PlanResult;
  disabled: boolean;
  onUse: (c: ParkingUsageCode) => void;
  onForm: (f: FormKey) => void;
}) {
  const uses = usesOf(zone), can = uses.filter((u) => u.verdict !== "no"), cannot = uses.filter((u) => u.verdict === "no");
  const cur = useIn(zone, usage), warns = useWarnings(zone, usage, plan);
  const noUnits = USE_GROUP_OF[usage] === "residential" && plan.parking.requiredSpaces === 0;
  return (
    <div className="border-b border-border px-2.5 py-3">
      <h4 className="text-[13px] font-bold">1. {ZONES[zone].name}에 지을 수 있는 용도</h4>
      <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-5" role="group" aria-label="건물 용도 고르기">
        {can.map((u) => (
          <button
            key={u.code} type="button" disabled={disabled} aria-pressed={u.code === usage} onClick={() => onUse(u.code)}
            className={`min-h-11 rounded-md border px-1 py-1.5 text-center disabled:opacity-50 ${u.code === usage ? "border-[var(--info)] bg-[var(--info-bg)]" : "border-border bg-card hover:bg-secondary"}`}
          >
            <span className="block text-[12px] font-bold leading-tight break-keep">{USE_SHORT_LABEL[u.code]}</span>
            <span className={`block text-[10.5px] font-semibold ${TONE[u.verdict]}`}>{VERDICT_LABEL[u.verdict]}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12px] leading-relaxed break-keep">
        <b>{USE_SHORT_LABEL[usage]}</b>: <span className={`font-semibold ${TONE[cur.verdict]}`}>{cur.verdict === "no" ? "이 용도지역에는 지을 수 없습니다" : VERDICT_LABEL[cur.verdict]}</span>
        {cur.note ? ` · ${cur.note}` : ""}
      </p>
      {warns.map((w) => <p key={w} className="text-[12px] font-semibold leading-relaxed text-red-700 dark:text-red-300 break-keep">{w}</p>)}
      {noUnits && <p className="text-[11.5px] leading-relaxed text-muted-foreground break-keep">주택은 주차 산정 칸에 세대수(또는 면적)를 넣어야 주차장과 지하층이 그려집니다.</p>}
      {cannot.length > 0 && (
        <details className="mt-1 text-[11.5px] text-muted-foreground">
          <summary className="cursor-pointer">지을 수 없는 용도 {cannot.length}개</summary>
          <p className="mt-1 leading-relaxed break-keep">{cannot.map((u) => USE_SHORT_LABEL[u.code] + (u.note ? `(${u.note})` : "")).join(", ")}</p>
        </details>
      )}
      <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground break-keep">
        근거: 국토계획법 시행령 제71조 제1항, 별표 {ZONE_USES[zone].annex} ({ZONE_USES_CHECKED} 현행 확인). 시·군 조례, 지구단위계획과 다른 법의 제한은 들어 있지 않으니 허가 전에 확인하세요. 용도를 바꾸면 주차 계산도 함께 바뀝니다.
      </p>

      <h4 className="mt-3 text-[13px] font-bold">2. 추천 스타일 3가지</h4>
      <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label="스타일 고르기">
        {looks.map((l) => (
          <button
            key={l.form} type="button" disabled={disabled} aria-pressed={l.form === form} onClick={() => onForm(l.form)}
            className={`rounded-md border p-1.5 text-center disabled:opacity-50 ${l.form === form ? "border-[var(--info)] bg-[var(--info-bg)]" : "border-border bg-card hover:bg-secondary"}`}
          >
            <FormSketch look={l} />
            <span className="mt-1 block text-[12px] font-bold leading-tight break-keep">{l.name}</span>
            <span className="mt-0.5 hidden text-[10.5px] leading-snug text-muted-foreground break-keep sm:block">{l.desc}</span>
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted-foreground">세 스타일은 층수·면적·높이가 같고 모양과 마감만 다릅니다.</p>
    </div>
  );
}
