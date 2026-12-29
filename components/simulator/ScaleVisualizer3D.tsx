"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Icon } from '@/components/ui/icon'
import { Html, OrbitControls, Grid, Text, Line, Edges, Billboard, Environment } from "@react-three/drei";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Button } from "@/components/ui/button";
import { useSimulatorStore } from "@/store/simulator";
import { ZONES } from "@/lib/zones";
import { FLOOR_HEIGHT_M } from "@/lib/constants";
import { usePlan, planFromState } from "@/lib/plan/usePlan";
import { GroundImagery, type GroundLayer } from "@/components/three/GroundImagery";
import {
  requiredSetbackM,
  envelopeProfile,
  SUNLIGHT_RULE_META,
  type SunlightRule,
} from "@/lib/calc/sunlight";
import {
  sunPosition,
  sunVector,
  SEASON_LABEL,
  type SunSeason,
} from "@/lib/calc/sunPosition";
import { calculateSchematic, RESIDENTIAL_USAGES } from "@/lib/calc/schematic";
import {
  scalePolygon,
  polygonBounds,
  lonLatToLocal,
  lonLatRingToLocalAt,
  pointInPolygon,
  type ParcelShape,
  type Pt,
} from "@/lib/geo/parcel";
import type { PlanFloor } from "@/lib/plan/computePlan";
import { USE_GROUP_OF, USE_SHORT_LABEL } from "@/lib/building-use";
import { applyForm, blocksView, buildSteps, floorOutlines, FORM_KEYS, southEdge, type FormKey } from "@/lib/three/buildModel";
import { BUILD_STYLES } from "@/lib/three/buildStyles";
import { INTRO_S, newClock, secondsPerStep, type BuildClock } from "@/lib/three/buildClock";
import { takeDrawReturn } from "@/lib/drawOnLand";
import { canRecord, recordCanvas } from "@/lib/three/recordVideo";
import { nearestAspect } from "@/lib/ai/realPhoto";
import { RealPhotoButton, RealPhotoCard } from "@/components/simulator/build3d/RealPhoto";
import { BuildingBuild } from "@/components/simulator/build3d/BuildingBuild";
import { Director } from "@/components/simulator/build3d/Director";
import { BuildPicker } from "@/components/simulator/build3d/BuildPicker";

const DANGER = "#E24B4A";
const ROAD_COLOR = "#8B8D91";
const LOT_COLOR = "#fbfaf6";
/** 터파기 구멍 — 구멍 자리표(스텐실 1)가 있는 곳은 그리지 않는다 */
const HOLE = { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc } as const;
const NEIGHBOR_TINTS = ["#f4f2ec", "#efede6", "#f7f5f0", "#ebe9e2", "#f2efe8"];

type PresetKey = "iso" | "top" | "south" | "north";

/** <Icon name="star" /> 태양 궤적 — 그림자 모드에서 하루 태양 호(弧)와 현재 위치를 그린다. 씬 단위(m). */
interface SunPathData {
  arc: [number, number, number][];
  marks: { hour: number; pos: [number, number, number] }[];
  cur: [number, number, number] | null;
  hourLabel: string;
}
const SUN_PATH_R = 95;

const PRESETS: Record<PresetKey, [number, number, number]> = {
  iso: [40, 35, 40],
  top: [0, 70, 0.5],
  south: [0, 18, 55],
  north: [0, 18, -55],
};

const PRESET_LABEL: Record<PresetKey, string> = {
  iso: "기본",
  top: "위에서(2D)",
  south: "남쪽",
  north: "북쪽",
};
const REST_MS = 1800; // 다 지은 뒤 다음 스타일로 넘어가기 전에 보여 주는 시간

export default function ScaleVisualizer3D() {
  const [preset, setPreset] = useState<{ key: PresetKey; n: number }>({ key: "iso", n: 0 });
  const [autoRotate, setAutoRotate] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const rootShape = useSimulatorStore((st) => st.parcelShape);
  const hasShape = Boolean(rootShape);
  const [showNeighbors, setShowNeighbors] = useState(true);
  const [ground, setGround] = useState<GroundLayer | null>("Base");
  const [touched, setTouched] = useState(false);
  const [showDims, setShowDims] = useState(true);
  const [selected, setSelected] = useState<number | null>(null);

  const zone = useSimulatorStore((s) => s.zone);
  const usage = useSimulatorStore((s) => s.parkingUsage);
  const form = useSimulatorStore((s) => s.buildForm);
  const address = useSimulatorStore((s) => s.address);
  const plan = usePlan();
  const steps = useMemo(() => buildSteps(plan), [plan]);
  const total = steps.length + 1; // 외벽이 뼈대보다 두 층 늦게 따라 올라가므로 끝을 조금 늘린다
  const B = plan.basement.levels.length;
  const floor1At = B ? B + 2 : 1;
  const looks = BUILD_STYLES[USE_GROUP_OF[usage]];
  const look = looks.find((l) => l.form === form) ?? looks[0];

  // ── 재생 ──
  const [clock] = useState<BuildClock>(newClock);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(false);
  const queue = useRef<FormKey[]>([]);
  const rest = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recording = useRef<ReturnType<typeof recordCanvas> | null>(null);
  const [recBusy, setRecBusy] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const canvasBox = useRef<HTMLDivElement>(null);
  const done = t >= total;

  const play = useCallback((from: number) => {
    if (rest.current) { clearTimeout(rest.current); rest.current = null; }
    clock.set({ total, per: secondsPerStep(total), t: from, playing: true, intro: from === 0 && useSimulatorStore.getState().parcelShape ? INTRO_S : 0, cine: true, open: false });
    setOpen(false); setSelected(null); setAutoRotate(false); setT(from); setPlaying(true);
    clock.wake();
  }, [clock, total]);
  const seek = useCallback((v: number) => {
    clock.set({ t: v, playing: false, intro: 0 });
    queue.current = [];
    setPlaying(false); setT(v); clock.wake();
  }, [clock]);

  const finishRecording = useCallback(async () => {
    const r = recording.current;
    if (!r) return;
    recording.current = null;
    const { blob, ext } = await r.stop();
    clock.set({ crop: null });
    setRecBusy(false);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `3D빌드_${(address || "규모검토").replace(/[\\/:*?"<>|\s]+/g, "_")}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }, [clock, address]);

  const onEnd = useCallback(() => {
    const next = queue.current.shift();
    if (next) {
      rest.current = setTimeout(() => { useSimulatorStore.getState().setBuildForm(next); play(Math.max(0, floor1At - 1)); }, REST_MS);
      return;
    }
    setPlaying(false);
    if (recording.current) rest.current = setTimeout(() => void finishRecording(), REST_MS);
  }, [play, floor1At, finishRecording]);

  // 처음 열면 한 번 지어 보인다(움직임을 줄이는 설정이면 완성된 모습). 값이 바뀌면 완성된 모습을 유지한다
  // 화면에 들어왔을 때 시작한다 — 위쪽 입력칸을 보는 동안 혼자 다 지어지지 않게
  const started = useRef(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = canvasBox.current;
    if (!el) return;
    if (takeDrawReturn()) el.scrollIntoView({ block: "center" }); // 주소를 넣고 돌아온 사람에게 바로 보여 준다
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const id = setTimeout(() => {
      if (!started.current) {
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          if (!seen) return;
          started.current = true; play(0); return;
        }
        started.current = true;
      }
      if (clock.total !== total || !clock.playing) {
        const keep = clock.playing;
        clock.set({ total, per: secondsPerStep(total) });
        if (!keep) { clock.set({ t: total }); setT(total); clock.wake(); }
      }
    }, 0);
    return () => clearTimeout(id);
  }, [total, clock, play, seen]);
  useEffect(() => () => { if (rest.current) clearTimeout(rest.current); if (recording.current) { void recording.current.stop(); recording.current = null; } }, []);

  // 위에서 고르면 그려지는 곳이 화면에 들어오게 한다
  const show = () => canvasBox.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  const pickForm = (f: FormKey) => { show(); queue.current = []; useSimulatorStore.getState().setBuildForm(f); play(Math.max(0, floor1At - 1)); };
  const playThree = () => { queue.current = FORM_KEYS.slice(1); useSimulatorStore.getState().setBuildForm(FORM_KEYS[0]); play(0); };

  // 녹화 글씨는 그리는 순간의 값을 읽는다
  const caption = useRef(() => ({ top: "", sub: "", step: "", detail: "" }));
  const onLand = playing && t === 0 && rootShape;
  const stepNow = onLand
    ? { label: "실제 땅 위치", detail: `대지 ${plan.lotSqm.toLocaleString("ko-KR", { maximumFractionDigits: 1 })}㎡ · 지적도 경계` }
    : steps[Math.min(steps.length - 1, Math.max(0, Math.ceil(t - 1e-6)))];
  const headline = `${USE_SHORT_LABEL[usage]} · ${look.name}`;
  useEffect(() => {
    caption.current = () => ({ top: address || "건축 가능 규모 검토", sub: headline, step: stepNow.label, detail: stepNow.detail });
  }, [address, headline, stepNow]);
  const save = (tall: boolean, three: boolean) => {
    const el = canvasBox.current?.querySelector("canvas");
    if (!el || recording.current) return;
    setSaveOpen(false); setRecBusy(true);
    clock.set({ crop: tall ? 9 / 16 : 16 / 9 });
    if (three) playThree(); else { queue.current = []; play(0); }
    recording.current = recordCanvas(el, tall, () => caption.current());
  };
  const cancelSave = () => { const r = recording.current; recording.current = null; clock.set({ crop: null }); setRecBusy(false); void r?.stop(); seek(total); };
  const toggleOpen = () => { clock.set({ open: !open }); setOpen(!open); if (!done) seek(total); clock.wake(); };

  // ☀️ 그림자 시뮬레이션 — 절기·시각별 태양 위치로 조명을 움직인다.
  // 기준일이 동지인 이유: 일조 분쟁 판례·시행령 86조③2호 모두 동지 9~15시가 기준.
  const [shadowMode, setShadowMode] = useState(false);
  const [season, setSeason] = useState<SunSeason>("winter");
  const [hour, setHour] = useState(12);
  const sunLat = rootShape?.centerLat ?? 37.5665;
  const sunLon = rootShape?.centerLon ?? 126.978;
  const sunPos = useMemo(
    () => sunPosition({ latDeg: sunLat, lonDeg: sunLon, season, hourKST: hour }),
    [sunLat, sunLon, season, hour],
  );
  const sun = useMemo(() => (shadowMode ? { vec: sunVector(sunPos), altitudeDeg: sunPos.altitudeDeg } : null), [shadowMode, sunPos]);
  const sunPath = useMemo<SunPathData | null>(() => {
    if (!shadowMode) return null;
    const at = (h: number) => {
      const p = sunPosition({ latDeg: sunLat, lonDeg: sunLon, season, hourKST: h });
      const v = sunVector(p);
      return {
        up: p.altitudeDeg > 0,
        pos: [v[0] * SUN_PATH_R, v[1] * SUN_PATH_R, v[2] * SUN_PATH_R] as [number, number, number],
      };
    };
    const arc: [number, number, number][] = [];
    for (let h = 5; h <= 19.001; h += 0.25) {
      const r = at(h);
      if (r.up) arc.push(r.pos);
    }
    const marks = [9, 12, 15]
      .map((h) => ({ hour: h, ...at(h) }))
      .filter((m) => m.up)
      .map((m) => ({ hour: m.hour, pos: m.pos }));
    const c = at(hour);
    const hh = Math.floor(hour);
    const mm = Math.round((hour - hh) * 60);
    return { arc, marks, cur: c.up ? c.pos : null, hourLabel: `${hh}:${String(mm).padStart(2, "0")}` };
  }, [shadowMode, sunLat, sunLon, season, hour]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const handler = () => setIsMobile(mq.matches);
    handler();
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const sel = selected != null ? plan.floors[selected] : null;
  const chip = "h-9 rounded-md border border-border bg-card px-2 text-[12px] font-semibold whitespace-nowrap disabled:opacity-50";
  const on = "border-[var(--info)] bg-[var(--info-bg)]";

  return (
    <div className="rounded-md overflow-hidden border border-border bg-card">
      <BuildPicker
        zone={zone}
        usage={usage}
        form={form}
        looks={looks}
        plan={plan}
        disabled={recBusy}
        onUse={(c) => { show(); queue.current = []; useSimulatorStore.getState().setParkingUsage(c); play(0); }}
        onForm={pickForm}
      />

      <div
        ref={canvasBox}
        className="relative scroll-my-3 cursor-grab active:cursor-grabbing"
        onPointerDown={() => setTouched(true)}
        style={{
          height: isMobile ? 420 : 560,
          background: "linear-gradient(180deg, #cfe3f5 0%, #e8eee6 55%, #f5f3ee 100%)",
        }}
      >
        <Canvas
          frameloop="demand"
          shadows={{ type: THREE.PCFShadowMap }}
          dpr={[1, 2]}
          performance={{ min: 0.5 }}
          camera={{ position: PRESETS.iso, fov: 35, near: 0.5, far: 2000 }}
          gl={{ antialias: true, preserveDrawingBuffer: true, stencil: true }}
        >
          <Suspense fallback={null}>
            <Scene
              preset={preset.key}
              presetTick={preset.n}
              autoRotate={autoRotate}
              showGrid={!isMobile}
              showNeighbors={showNeighbors}
              ground={ground}
              sun={sun}
              sunPath={sunPath}
              quality={isMobile ? "low" : "high"}
              clock={clock}
              done={done && !open && !recBusy}
              showDims={showDims}
              selected={selected}
              onPick={setSelected}
              onTime={setT}
              onEnd={onEnd}
            />
            <CaptureRegistrar clock={clock} total={total} />
          </Suspense>
        </Canvas>
        {/* 지금 짓는 층 */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 max-w-[calc(100%-20px)] rounded-md bg-black/60 px-3 py-2 text-white">
          <div className="text-[11px] font-semibold text-[#ffd98a]">{headline}</div>
          <div className="text-[17px] font-extrabold leading-snug">{sel ? `${sel.floor}층` : stepNow.label}</div>
          <div className="text-[11.5px] leading-snug tabular-nums">
            {sel ? `바닥 ${Math.round(sel.areaSqm).toLocaleString("ko-KR")}㎡ · 층고 ${sel.storyHeightM}m · 이 층까지 높이 ${sel.topM.toFixed(1)}m` : stepNow.detail}
          </div>
        </div>
        {/* 바닥 바꾸기 — 실제 필지가 있을 때 */}
        {hasShape && !recBusy && (
          <div className="absolute bottom-2.5 left-2.5 flex overflow-hidden rounded-md border border-black/15 bg-white text-[12px] font-bold text-neutral-800 shadow">
            {([["Base", "지도"], ["Satellite", "위성사진"]] as [GroundLayer, string][]).map(([k, label]) => (
              <button key={k} type="button" aria-pressed={ground === k} onClick={() => setGround(ground === k ? null : k)} className={`h-9 px-3 ${ground === k ? "bg-neutral-800 text-white" : ""}`}>{label}</button>
            ))}
          </div>
        )}
        {!recBusy && (
          <button type="button" aria-pressed={autoRotate}
            onClick={() => { clock.set({ cine: false }); setAutoRotate((v) => !v); }}
            className={`absolute bottom-2.5 right-2.5 flex h-9 items-center gap-1 rounded-md border border-black/15 px-3 text-[12px] font-bold shadow ${autoRotate ? "bg-neutral-800 text-white" : "bg-white text-neutral-800"}`}>
            <Icon name="refresh" /> {autoRotate ? "그만 돌리기" : "돌려 보기"}
          </button>
        )}
        {!touched && !recBusy && (
          <div className="pointer-events-none absolute bottom-14 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap text-white">끌면 돌아갑니다</div>
        )}
        {recBusy && (
          <div className="absolute right-2.5 bottom-2.5 flex items-center gap-2 rounded-md bg-red-700 px-3 py-2 text-[12px] font-bold text-white">
            영상 만드는 중
            <button type="button" onClick={cancelSave} className="rounded bg-white/25 px-2 py-0.5">그만두기</button>
          </div>
        )}
      </div>

      {/* 재생 줄 */}
      <div className="border-t border-border px-2.5 pt-2.5 pb-2">
        <input
          type="range" min={0} max={total} step={0.01} value={Math.min(t, total)} disabled={recBusy}
          onChange={(e) => seek(Number(e.target.value))}
          className="block w-full accent-[var(--info)]" aria-label="짓는 순서 옮기기" aria-valuetext={stepNow.label}
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" disabled={recBusy} className="h-9 rounded-md bg-[var(--info)] px-3 text-[12px] font-bold whitespace-nowrap text-[var(--info-foreground)] disabled:opacity-50 sm:px-5"
            onClick={() => { if (playing) seek(clock.t); else play(t >= total ? 0 : t); }}>
            {playing ? "멈춤" : t >= total ? "다시 짓기" : "이어 짓기"}
          </button>
          <button type="button" disabled={recBusy} className={chip} onClick={playThree}>3가지 이어 보기</button>
          {canRecord() && <button type="button" disabled={recBusy} className={`${chip} ${saveOpen ? on : ""}`} aria-expanded={saveOpen} onClick={() => setSaveOpen((v) => !v)}>영상으로 저장</button>}
          <RealPhotoButton className={chip} disabled={recBusy} title={`${address || "규모검토"} ${headline}`}
            spec={{ usage: USE_SHORT_LABEL[usage], look, floors: plan.floors.length, heightM: plan.heightM }}
            prepare={() => {
              const midway = !done || playing;
              setSelected(null); setAutoRotate(false); setOpen(false); clock.set({ open: false, cine: false });
              if (midway) { seek(total); setPreset((p) => ({ ...p, n: p.n + 1 })); } // 짓던 중이면 다 지은 모습이 보이게 맞춘다
              return midway ? 1400 : 120;
            }} />
        </div>
        {saveOpen && (
          <div className="mt-2 rounded-md bg-secondary/60 p-2">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              <button type="button" className={chip} onClick={() => save(false, false)}>가로 · 이 스타일</button>
              <button type="button" className={chip} onClick={() => save(false, true)}>가로 · 3가지</button>
              <button type="button" className={chip} onClick={() => save(true, false)}>세로 · 이 스타일</button>
              <button type="button" className={chip} onClick={() => save(true, true)}>세로 · 3가지</button>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
              처음부터 지어지는 모습을 그대로 녹화해 이 기기에 저장합니다. 약 {Math.round(total * secondsPerStep(total) + 2 + (hasShape ? INTRO_S : 0))}초(3가지는 더 길게) 걸리니 이 화면을 켜 두세요.
            </p>
          </div>
        )}
      </div>

      <RealPhotoCard />

      {/* 보기 줄 */}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-border bg-secondary/40 px-2.5 py-1.5">
        {(["iso", "south", "north", "top"] as PresetKey[]).map((k) => (
          <Button key={k} size="xs" variant={preset.key === k ? "secondary" : "ghost"} disabled={recBusy} className="text-[11px]"
            onClick={() => { clock.set({ cine: false }); setPreset((p) => ({ key: k, n: p.n + 1 })); }}>
            {PRESET_LABEL[k]}
          </Button>
        ))}
        <span className="hidden flex-1 sm:block" />
        {B > 0 && <Button size="xs" variant={open ? "secondary" : "ghost"} disabled={recBusy} onClick={toggleOpen} className="text-[11px]">지하 열어보기</Button>}
        <Button size="xs" variant={showDims ? "secondary" : "ghost"} onClick={() => setShowDims((v) => !v)} className="text-[11px]"><Icon name="ruler" /> 치수</Button>
        {hasShape && (
          <>
            <Button size="xs" variant={showNeighbors ? "secondary" : "ghost"} onClick={() => setShowNeighbors((v) => !v)} className="text-[11px]"><Icon name="neighborhood" /> 주변 건물</Button>
          </>
        )}
        <Button size="xs" variant={shadowMode ? "secondary" : "ghost"} onClick={() => setShadowMode((v) => !v)} className="text-[11px]"><Icon name="star" /> 그림자</Button>
      </div>
      {shadowMode && (
        <div className="flex flex-wrap items-center gap-2 px-2.5 py-1.5 border-t border-border bg-amber-50/60 dark:bg-amber-950/20">
          {(["winter", "equinox", "summer"] as SunSeason[]).map((k) => (
            <Button key={k} size="xs" variant={season === k ? "secondary" : "ghost"} onClick={() => setSeason(k)} className="text-[11px]">{SEASON_LABEL[k]}</Button>
          ))}
          <input type="range" min={7} max={17} step={0.25} value={hour} onChange={(e) => setHour(Number(e.target.value))} className="w-36 accent-amber-600" aria-label="시각" />
          <span className="text-[11px] font-bold tabular-nums">
            {String(Math.floor(hour)).padStart(2, "0")}:{String(Math.round((hour % 1) * 60)).padStart(2, "0")}
          </span>
          <span className="text-[10.5px] text-muted-foreground tabular-nums">
            {sunPos.altitudeDeg > 0 ? `고도 ${sunPos.altitudeDeg.toFixed(1)}° · 방위 ${Math.round(sunPos.azimuthDeg)}°` : "해 뜨기 전 / 진 후"}
          </span>
          <span className="text-[10px] text-muted-foreground">· 판례 일조 기준: 동지 9~15시 연속 2시간</span>
        </div>
      )}
      <p className="border-t border-border bg-secondary/40 px-2.5 py-1.5 text-[10.5px] leading-relaxed text-muted-foreground">
        끌면 돌아가고, 층을 누르면 그 층의 면적과 높이가 나옵니다. 층수·면적·높이는 위 규모검토 계산값이고, 창·마감·지하 모양과 자동차 배치는 예시 그림입니다.
      </p>
    </div>
  );
}

const Scene = memo(function Scene({
  preset,
  presetTick,
  autoRotate,
  showGrid,
  showNeighbors,
  ground,
  sun,
  sunPath,
  quality,
  clock,
  done,
  showDims,
  selected,
  onPick,
  onTime,
  onEnd,
}: {
  preset: PresetKey;
  presetTick: number;
  autoRotate: boolean;
  showGrid: boolean;
  showNeighbors: boolean;
  ground: GroundLayer | null;
  sun: { vec: [number, number, number]; altitudeDeg: number } | null;
  sunPath: SunPathData | null;
  quality: "high" | "low";
  clock: BuildClock;
  done: boolean;
  showDims: boolean;
  selected: number | null;
  onPick: (floor: number | null) => void;
  onTime: (t: number) => void;
  onEnd: () => void;
}) {
  const zone = useSimulatorStore((s) => s.zone);
  const roadM = useSimulatorStore((s) => s.roadM);
  const mapReady = useCallback(() => clock.set({ mapReady: true }), [clock]);
  // 실형상일 때 연속지적도 도로 필지(지목 도)를 실제 모양대로 깔면, 남쪽 고정 직사각형 도로는 숨긴다
  const [roadPolyCount, setRoadPolyCount] = useState(0);
  const sunOnRaw = useSimulatorStore((s) => s.sunOn);
  const sunlightRule = useSimulatorStore((s) => s.sunlightRule);
  const parkingUsage = useSimulatorStore((s) => s.parkingUsage);
  const parkingMode = useSimulatorStore((s) => s.parkingMode);
  const parkingPilotiMode = useSimulatorStore((s) => s.parkingPilotiMode);
  const mergedParcels = useSimulatorStore((s) => s.mergedParcels);
  const parcelShape = useSimulatorStore((s) => s.parcelShape);
  const schematicUnitSqm = useSimulatorStore((s) => s.schematicUnitSqm);
  const schematicEfficiencyPct = useSimulatorStore((s) => s.schematicEfficiencyPct);

  const z = ZONES[zone];
  const sunOn = sunOnRaw && z.sunlight;

  // 단일 계산원 — 층수·높이·주차·지하층이 화면 KPI·2D·PDF 와 같은 값
  const plan = usePlan();
  const lotSqm = plan.lotSqm;
  const bldArea = plan.footprintSqm;
  const floors = plan.floorsEquivalent;
  const heightM = plan.heightM;

  const lotSide = Math.sqrt(lotSqm); // 정사각형 대지 단순화
  const bldSide = Math.sqrt(bldArea);

  // 건물 위치: 대지 내부에서 남쪽으로 60% 오프셋 (정북에 여유 두기)
  const bldOffsetZ = (lotSide - bldSide) * 0.1; // +z = 남쪽

  // ⑥ 가설계 — 주거계 용도면 세대수·코어를 3D에 반영
  const schematic = RESIDENTIAL_USAGES.includes(parkingUsage)
    ? calculateSchematic({
        floorAreaSqm: bldArea,
        floors,
        exclusiveUnitSqm: schematicUnitSqm,
        efficiencyPct: schematicEfficiencyPct,
        groundPiloti:
          (parkingMode === "ground" || parkingMode === "mixed") &&
          parkingPilotiMode,
      })
    : null;
  // 스타일 3가지 — 층·면적은 plan 그대로, 외곽선 모양만 다르다
  const form = useSimulatorStore((s) => s.buildForm);
  const group = USE_GROUP_OF[parkingUsage];
  const look = BUILD_STYLES[group].find((l) => l.form === form) ?? BUILD_STYLES[group][0];
  const { lotPts, base, outlines, northY } = useMemo(() => {
    const sq = (side: number, cy: number): Pt[] => [[-side / 2, cy - side / 2], [side / 2, cy - side / 2], [side / 2, cy + side / 2], [-side / 2, cy + side / 2]];
    const lot = parcelShape ? parcelShape.pts : sq(lotSide, 0);
    const fp = parcelShape ? scalePolygon(lot, Math.sqrt(Math.max(bldArea, 1) / Math.max(lotSqm, 1))) : sq(bldSide, -bldOffsetZ);
    // 정북 이격의 기준선 — 실형상은 대지 북쪽 끝, 네모 근사는 건물 북쪽 변(floorAreas 와 같은 약속)
    const north = parcelShape ? parcelShape.bounds.maxY : polygonBounds(fp).maxY;
    const list = floorOutlines(fp, north, plan.floors, sunOn ? (h) => requiredSetbackM(h, sunlightRule) : null);
    return { lotPts: lot, base: list, outlines: applyForm(list, form, lot), northY: north };
  }, [parcelShape, lotSide, bldSide, bldOffsetZ, bldArea, lotSqm, plan.floors, sunOn, sunlightRule, form]);
  const controlsTarget = useMemo<[number, number, number]>(() => [0, heightM * LOOK_AT, 0], [heightM]);
  const digAt = plan.basement.levels.length ? 1 : -1;
  const floor1At = plan.basement.levels.length ? plan.basement.levels.length + 2 : 1;
  const viewSide = parcelShape ? Math.max(parcelShape.bounds.maxX - parcelShape.bounds.minX, parcelShape.bounds.maxY - parcelShape.bounds.minY) : lotSide;

  // 실형상 폴리곤 있으면 남/북 경계를 폴리곤 bounds 기준으로 (z = -y_north)
  const pb = parcelShape ? parcelShape.bounds : null;
  const southZ = pb ? -pb.minY : lotSide / 2;
  const northZ = pb ? -pb.maxY : -lotSide / 2;

  // 도로: 대지 남쪽
  const roadDepth = Math.min(roadM, 25);
  const roadZ = southZ + roadDepth / 2;

  return (
    <>
      {/* 분위기 — 환경광(내장 스튜디오 큐브맵, 네트워크 불필요)·하늘/지면 반구광·거리 안개.
          <Icon name="warning" /> drei SoftShadows(PCSS)는 three 0.184의 depth-texture 그림자와 호환되지 않아(셰이더 컴파일 실패 → 전부 검게)
          쓰지 않는다. 부드러운 그림자는 Canvas shadows="variance"(VSM) + 광원 shadow-radius로. */}
      <EnvLighting />
      <fog attach="fog" args={["#dfe7ee", 170, 520]} />
      <hemisphereLight args={["#dfefff", "#cfc7b8", sun ? 0.45 : 0.85]} />
      {/* 그림자 모드: 태양 방향으로 광원 이동. 고도가 낮을수록 색온도를 낮춰 저녁빛 느낌 */}
      <ambientLight intensity={sun ? 0.3 : 0.45} color="#fff7ec" />
      <directionalLight
        position={
          sun && sun.altitudeDeg > 0
            ? [sun.vec[0] * 60, Math.max(sun.vec[1] * 60, 2), sun.vec[2] * 60]
            : [28, 42, 20]
        }
        intensity={sun ? (sun.altitudeDeg > 0 ? 2.3 : 0.05) : 2.1}
        color={sun && sun.altitudeDeg < 15 ? "#ffd9a0" : "#ffffff"}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-80}
        shadow-camera-right={80}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
        shadow-camera-far={200}
        shadow-bias={-0.0004}
        shadow-radius={quality === "high" ? 5 : 2}
        shadow-blurSamples={quality === "high" ? 14 : 6}
      />
      <directionalLight position={[-15, 20, -15]} intensity={0.22} />
      {sunPath && <SunPath data={sunPath} />}

      <Director clock={clock} heightM={heightM} lotSide={viewSide} floor1At={floor1At} onTime={onTime} onEnd={onEnd} />
      <CameraRig preset={preset} tick={presetTick} autoRotate={autoRotate} heightM={heightM} lotSide={viewSide} clock={clock} />

      {showGrid && !(ground && parcelShape) && (
        <Grid
          args={[200, 200]}
          cellSize={1}
          cellThickness={0.5}
          cellColor="#d4d0c4"
          sectionSize={10}
          sectionThickness={1}
          sectionColor="#b0aa9a"
          fadeDistance={120}
          fadeStrength={1}
          position={[0, -0.02, 0]}
          infiniteGrid={false}
        />
      )}

      {/* 주변 지반 (그림자 수신) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.7, 0]} receiveShadow>
        <planeGeometry args={[240, 240]} />
        <meshStandardMaterial color="#e9ebe0" roughness={1} {...HOLE} />
      </mesh>

      {/* <Icon name="globe" /> 위성 바닥 + <Icon name="neighborhood" /> 주변 건물 — 실형상(경위도 중심)이 있을 때만 */}
      {parcelShape && ground && (
        <>
          {/* 가까운 곳은 더 또렷한 사진을 겹친다. 못 받으면 아래 사진이 보인다 */}
          <GroundImagery centerLon={parcelShape.centerLon} centerLat={parcelShape.centerLat} halfM={ground === "Base" ? 135 : 90} hole zoom={19} y={-0.08} layer={ground} onReady={mapReady} />
          <GroundImagery centerLon={parcelShape.centerLon} centerLat={parcelShape.centerLat} halfM={190} hole y={-0.35} layer={ground} />
        </>
      )}
      {parcelShape && showNeighbors && <Neighborhood shape={parcelShape} heightM={heightM} clock={clock} />}
      {/* <Icon name="road" /> 실제 도로면 — 지목 도 필지 폴리곤 (실형상일 때만) */}
      {parcelShape && <RoadSurfaces shape={parcelShape} roadM={roadM} onLoaded={setRoadPolyCount} />}

      {/* 대지 — 실형상 폴리곤 있으면 실제 지적 모양으로 */}
      {parcelShape ? (
        <ParcelLot shape={parcelShape} />
      ) : (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
            <planeGeometry args={[lotSide, lotSide]} />
            <meshStandardMaterial color={LOT_COLOR} roughness={1} {...HOLE} />
          </mesh>
          <LotBoundary side={lotSide} />
        </>
      )}

      {/* 합필 필지 경계 (지면 점선 + 라벨) */}
      {mergedParcels.length >= 2 && (() => {
        const total = mergedParcels.reduce((s, p) => s + p.areaSqm, 0);
        if (total <= 0) return null;
        const items: React.ReactNode[] = [];
        let acc = 0;
        mergedParcels.forEach((p, i) => {
          const x0 = -lotSide / 2 + (acc / total) * lotSide;
          acc += p.areaSqm;
          const x1 = -lotSide / 2 + (acc / total) * lotSide;
          if (i < mergedParcels.length - 1) {
            items.push(
              <Line
                key={`mb-${i}`}
                points={[
                  [x1, 0.03, -lotSide / 2],
                  [x1, 0.03, lotSide / 2],
                ]}
                color="#2563EB"
                lineWidth={1.8}
                dashed
                dashSize={0.9}
                gapSize={0.6}
              />,
            );
          }
          if (x1 - x0 > lotSide * 0.12) {
            items.push(
              <Text
                key={`mt-${i}`}
                position={[(x0 + x1) / 2, 0.04, lotSide / 2 - 1.6]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={Math.min(1.3, lotSide * 0.045)}
                color="#2563EB"
                anchorX="center"
                anchorY="middle"
              >
                {`${String.fromCharCode(65 + i)} ${p.label}`}
              </Text>,
            );
          }
        });
        items.push(
          <Text
            key="mbadge"
            position={[0, 0.04, -lotSide / 2 + 1.5]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={Math.min(1.5, lotSide * 0.05)}
            color="#2563EB"
            anchorX="center"
            anchorY="middle"
          >
            {`합필 ${mergedParcels.length}필지`}
          </Text>,
        );
        return <group>{items}</group>;
      })()}

      {/* 남쪽 합성 도로 — 실형상 도로 필지를 못 받았을 때(박스 모드·조회 실패)만 */}
      {!(parcelShape && roadPolyCount > 0) && (
        <>
      {/* 인도 (대지-도로 사이) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, southZ + 0.7]} receiveShadow>
        <planeGeometry args={[lotSide + 6, 1.4]} />
        <meshStandardMaterial color="#d8d5ca" roughness={1} />
      </mesh>

      {/* 도로 (남쪽) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.03, roadZ + 1.4]}
        receiveShadow
      >
        <planeGeometry args={[lotSide + 6, roadDepth]} />
        <meshStandardMaterial color={ROAD_COLOR} roughness={0.95} />
      </mesh>
      {/* 도로 중앙선 (황색 점선) */}
      {roadDepth >= 5 && (
        <Line
          points={[
            [-(lotSide + 6) / 2 + 0.5, 0.06, roadZ + 1.4],
            [(lotSide + 6) / 2 - 0.5, 0.06, roadZ + 1.4],
          ]}
          color="#F2C744"
          lineWidth={2.5}
          dashed
          dashSize={1.4}
          gapSize={1.0}
        />
      )}
      <RoadLabel side={lotSide} z={roadZ + 1.4} text={`전면도로 ${roadM}m`} />
        </>
      )}

      {/* 가로수 */}
      {!parcelShape && lotSide > 10 && (
        <>
          <TreeMesh position={[-lotSide / 2 - 3, 0, -lotSide / 2 + 2]} scale={Math.min(1.5, lotSide / 16)} />
          <TreeMesh position={[lotSide / 2 + 3, 0, -lotSide / 2 + 4]} scale={Math.min(1.3, lotSide / 18)} />
          <TreeMesh position={[-lotSide / 2 - 3.4, 0, 1]} scale={Math.min(1.4, lotSide / 17)} />
          <TreeMesh position={[lotSide / 2 + 3.2, 0, lotSide / 4]} scale={Math.min(1.5, lotSide / 16)} />
          <TreeMesh position={[-lotSide / 2 - 2.8, 0, lotSide / 2 - 1.5]} scale={Math.min(1.2, lotSide / 19)} />
        </>
      )}

      {/* 정북 표시 */}
      <NorthArrow z={northZ - 4} />

      {/* 건물 — 터파기부터 옥상까지 순서대로 지어진다. 층·면적·높이는 전부 plan 값 */}
      {outlines.length > 0 && (
        <BuildingBuild
          lotPts={lotPts}
          outlines={outlines}
          plan={plan}
          look={look}
          residential={group === "residential"}
          digAt={digAt}
          floor1At={floor1At}
          coreSqm={schematic?.feasible ? schematic.corePerFloorSqm : 0}
          clock={clock}
          selected={selected}
          onPick={onPick}
        />
      )}
      {done && showDims && outlines.length > 0 && (
        <Annotations outlines={outlines} base={base} floors={plan.floors} heightM={heightM} northY={northY} sunOn={sunOn} rule={sunlightRule} />
      )}

      <OrbitControls
        makeDefault
        regress
        enableDamping
        dampingFactor={0.08}
        autoRotate={autoRotate}
        autoRotateSpeed={1.0}
        target={controlsTarget}
        minDistance={10}
        maxDistance={500}
        maxPolarAngle={Math.PI / 2 - 0.02}
      />
    </>
  );
});

/** 완성된 건물 위에만 얹는 치수·층 번호·일조 한계면 */
function Annotations({ outlines, base, floors, heightM, northY, sunOn, rule }: {
  outlines: Pt[][]; base: Pt[][]; floors: PlanFloor[]; heightM: number; northY: number; sunOn: boolean; rule: SunlightRule;
}) {
  const b = polygonBounds(base[0]);
  const w = b.maxX - b.minX, d = b.maxY - b.minY, n = outlines.length;
  const step = floorLabelStep(n);
  const topNorthY = polygonBounds(base[n - 1]).maxY;
  const need = sunOn ? requiredSetbackM(floors[n - 1].topM, rule) : 0;
  return (
    <group name="guides">
      {outlines.map((pts, i) => {
        if (i % step !== 0 && i !== n - 1) return null;
        const s = southEdge(pts);
        if (!s) return null;
        return (
          <Text key={i} position={[s.mid[0] + s.nx * 1.1, floors[i].topM - floors[i].storyHeightM / 2, -(s.mid[1] + s.ny * 1.1)]} rotation={[0, s.rotY, 0]} fontSize={0.95} color="#ffffff" anchorX="center" anchorY="middle" outlineWidth={0.08} outlineColor="#1f2937">
            {`${floors[i].floor}F`}
          </Text>
        );
      })}
      {w > 3 && <Dimension from={[b.minX, 0.12, -b.minY + 2]} to={[b.maxX, 0.12, -b.minY + 2]} tickDir={[0, 0, 1]} label={`${w.toFixed(1)}m`} flat fontSize={Math.min(1.2, Math.max(0.8, w * 0.06))} />}
      {d > 3 && <Dimension from={[b.maxX + 2, 0.12, -b.minY]} to={[b.maxX + 2, 0.12, -b.maxY]} tickDir={[1, 0, 0]} label={`${d.toFixed(1)}m`} flat fontSize={Math.min(1.2, Math.max(0.8, d * 0.06))} />}
      {heightM > 2 && <Dimension from={[b.maxX + 3.2, 0, -b.minY + 1.2]} to={[b.maxX + 3.2, heightM, -b.minY + 1.2]} tickDir={[1, 0, 0]} label={`H ${heightM.toFixed(1)}m · ${n}층`} fontSize={Math.min(1.6, Math.max(1, heightM * 0.045))} />}
      {need >= 1.5 && (
        <Dimension from={[(b.minX + b.maxX) / 2, heightM + 1.8, -northY]} to={[(b.minX + b.maxX) / 2, heightM + 1.8, -topNorthY]} tickDir={[1, 0, 0]} label={`정북 이격 ${(northY - topNorthY).toFixed(1)}m (법정 ${need.toFixed(1)}m 이상)`} color={DANGER} fontSize={Math.min(1.2, Math.max(0.8, w * 0.05))} />
      )}
      {sunOn && heightM > 0 && <SunlightEnvelopeParcel northY={northY} minY={b.minY} xMin={b.minX} xMax={b.maxX} massH={heightM} rule={rule} />}
    </group>
  );
}

/** Canvas 마운트 시 toDataURL 캡쳐 함수를 simulator store에 등록, 언마운트 시 해제.
 *  dpr=2라 원본 캔버스가 크고(뷰포트 최대 ~1920px), 이를 무손실 PNG로 그대로
 *  PDF에 박으면 용량이 수 MB로 커져 react-pdf 인코딩·임베드가 오래 걸린다
 *  (PDF 생성 중 "페이지 응답 없음" 원인 중 하나). PDF에는 큰 해상도가 필요 없으므로
 *  최대 900px 폭으로 축소 + JPEG(품질 0.85)로 낮춰 용량·인코딩 시간을 크게 줄인다. */
const CAPTURE_DIRS: Record<"iso" | "south" | "north", [number, number, number]> = {
  iso: [1, 0.68, 1],
  south: [0.18, 0.42, 1], // 남쪽(도로 쪽)에서 살짝 위·동측으로 — 정면 입면
  north: [-0.18, 0.42, -1], // 북쪽에서 — 일조사선 후퇴 계단이 보이는 면
};

function CaptureRegistrar({ clock, total }: { clock: BuildClock; total: number }) {
  const { gl, camera, scene, advance, get } = useThree();
  useEffect(() => {
    const fn = (view: "iso" | "south" | "north" | "now" = "iso") => {
      // 짓는 영상이 바꿔 둔 '바라보는 곳'이 남아 있으면 한 프레임 그릴 때 그쪽을 다시 봐서 꼭대기가 잘린다
      const aim = (get().controls as unknown as { target: THREE.Vector3 } | null)?.target;
      const aimWas = aim?.clone();
      // 실사 사진의 밑그림 — 지금 보는 각도 그대로, 치수·글자·선만 빼고 찍는다
      if (view === "now") {
        const hidden: THREE.Object3D[] = [];
        scene.traverse((o) => {
          const guide = o.name === "guides" || "isLine2" in o || "isLineSegments2" in o || ("text" in o && "sync" in o);
          if (guide && o.visible) { o.visible = false; hidden.push(o); }
        });
        const el = gl.domElement;
        const { ratio } = nearestAspect(el.clientWidth, el.clientHeight);
        const box = Math.min(el.clientWidth, el.clientHeight * ratio);
        // 건물이 다 들어올 때까지 같은 방향으로만 물러난다 — 꼭대기가 잘리면 층수가 틀린 사진이 된다
        const st = useSimulatorStore.getState();
        const top = planFromState(st).heightM;
        const side = Math.sqrt(Math.max(st.lotSqm, 1)) / 2;
        const lot = st.parcelShape?.bounds ?? { minX: -side, maxX: side, minY: -side, maxY: side };
        const from = camera.position.clone(), look = new THREE.Vector3(0, top * LOOK_AT, 0);
        const fits = () => [lot.minX, lot.maxX].every((x) => [lot.minY, lot.maxY].every((y) => [0, top + 3].every((z) => {
          const p = new THREE.Vector3(x, z, -y).project(camera);
          return p.z < 1 && Math.abs(p.x) < (0.94 * box) / el.clientWidth && Math.abs(p.y) < (0.94 * box) / ratio / el.clientHeight;
        })));
        for (let i = 0; i < 40; i++) {
          camera.lookAt(look); camera.updateMatrixWorld();
          if (fits()) break;
          camera.position.sub(look).multiplyScalar(1.07).add(look);
        }
        aim?.copy(look);
        clock.set({ snap: true });
        // 작은 폰 화면에서도 밑그림은 또렷하게
        const pr = gl.getPixelRatio();
        gl.setPixelRatio(Math.min(5, Math.max(pr, 1600 / box)));
        advance(performance.now(), true);
        const w = Math.min(el.width, el.height * ratio), h = w / ratio;
        const c = document.createElement("canvas");
        c.width = Math.round(Math.min(1600, w));
        c.height = Math.round(c.width / ratio);
        const g = c.getContext("2d");
        if (g) {
          g.fillStyle = "#cfe3f5";
          g.fillRect(0, 0, c.width, c.height);
          g.drawImage(el, (el.width - w) / 2, (el.height - h) / 2, w, h, 0, 0, c.width, c.height);
        }
        gl.setPixelRatio(pr);
        hidden.forEach((o) => { o.visible = true; });
        clock.set({ snap: false });
        camera.position.copy(from);
        if (aim && aimWas) aim.copy(aimWas);
        camera.lookAt(aimWas ?? look);
        advance(performance.now(), true);
        return c.toDataURL("image/jpeg", 0.92);
      }
      // ── 1) 캡쳐 직전, 매스가 화면을 채우도록 카메라를 잠시 맞춘다 ──
      // 사용자가 멀리 줌아웃해 둔 상태로 캡쳐하면 PDF에 빈 하늘·바닥만 크게
      // 실린다. 건물 크기에서 적정 거리를 계산해 강제 1프레임을 그린 뒤
      // 캡쳐하고, 카메라는 원위치로 되돌린다. gl.render는 동기 호출이라
      // rAF가 멈춘 숨은 탭에서도 확실히 찍힌다.
      const st = useSimulatorStore.getState();
      const lotSqm = st.lotSqm;
      const ps = st.parcelShape;
      const lotSide = ps
        ? Math.max(ps.bounds.maxX - ps.bounds.minX, ps.bounds.maxY - ps.bounds.minY)
        : Math.sqrt(Math.max(lotSqm, 1));
      const hM = planFromState(st).heightM;
      // 출력은 캔버스 가운데 4:3 영역만 잘라 쓴다(아래 2단계). 세로형 캔버스면 위·아래가 잘리므로
      // "잘린 뒤 보이는 시야"로 거리를 잡아야 고층 상부가 PDF에서 잘리지 않는다.
      const cw = gl.domElement.clientWidth || 1;
      const ch = gl.domElement.clientHeight || 1;
      const canvasAspect = cw / ch;
      const CROP = 4 / 3;
      const fovDeg = (camera as THREE.PerspectiveCamera).fov ?? 35;
      const t = Math.tan(((fovDeg / 2) * Math.PI) / 180);
      const tv = canvasAspect >= CROP ? t : t * (canvasAspect / CROP); // 잘린 영역의 세로 반시야
      const th = canvasAspect >= CROP ? t * CROP : t * canvasAspect; // 잘린 영역의 가로 반시야
      const dist = Math.max((hM * 0.62) / tv, (lotSide * 0.9) / th, 28) * (view === "iso" ? 1.0 : 1.08);

      const prevPos = camera.position.clone();
      // 짓는 중에 캡처해도 보고서에는 완성된 건물이 실린다
      // 3D를 아직 보지 않았으면 clock.total 이 초기값이라 지붕만 찍힌다 — 실제 단계 수를 넣는다
      const prev = { t: clock.t, total: clock.total, playing: clock.playing, open: clock.open };
      clock.set({ t: total, total, playing: false, open: false });
      const target = new THREE.Vector3(0, hM * 0.45, 0);
      const dir = new THREE.Vector3(...CAPTURE_DIRS[view]).normalize();
      camera.position.copy(target.clone().add(dir.multiplyScalar(dist)));
      camera.lookAt(target);
      aim?.copy(target);
      // 도심 밀집지는 이웃 건물이 카메라를 가려 대상 매스가 안 보인다(성내동 실측) —
      // 캡처 프레임에서만 주변 건물을 숨기고, 화면에서는 그대로 둔다.
      const neighborhood = scene.getObjectByName("neighborhood");
      const neighborhoodWasVisible = neighborhood ? neighborhood.visible : true;
      if (neighborhood) neighborhood.visible = false;
      // ⚠ gl.render만 하면 useFrame이 안 돌아 Billboard 라벨이 이전 카메라 방향을 향한 채 찍힌다
      //   (북측 컷에서 치수 글자가 거울상으로 보였음). advance()로 한 프레임을 정식으로 돌린다.
      advance(performance.now(), true);

      const src = gl.domElement;

      // ── 2) 중앙 4:3 크롭 — 와이드 캔버스의 양옆 빈 공간 제거 ──
      const ASPECT = 4 / 3;
      let cropW = src.width;
      let cropH = src.height;
      let cx = 0;
      let cy = 0;
      if (src.width / src.height > ASPECT) {
        cropW = src.height * ASPECT;
        cx = (src.width - cropW) / 2;
      } else {
        cropH = src.width / ASPECT;
        cy = (src.height - cropH) / 2;
      }
      const MAX_W = 900;
      const outW = Math.round(Math.min(MAX_W, cropW));
      const outH = Math.round(outW / ASPECT);
      const out = document.createElement("canvas");
      out.width = outW;
      out.height = outH;
      const ctx = out.getContext("2d");
      // 투명 배경이 JPEG 에서 검정으로 찍혀 인쇄 잉크가 많이 들던 것 — 옅은 하늘색으로 채운다
      if (ctx) {
        ctx.fillStyle = "#E8EEF4";
        ctx.fillRect(0, 0, outW, outH);
      }
      const data = ctx
        ? (ctx.drawImage(src, cx, cy, cropW, cropH, 0, 0, outW, outH),
          out.toDataURL("image/jpeg", 0.85))
        : src.toDataURL("image/jpeg", 0.85);

      // ── 3) 카메라·주변 건물 원복 ──
      if (neighborhood) neighborhood.visible = neighborhoodWasVisible;
      clock.set(prev);
      camera.position.copy(prevPos);
      if (aim && aimWas) aim.copy(aimWas);
      camera.lookAt(aimWas ?? target);
      advance(performance.now(), true);
      return data;
    };
    useSimulatorStore.getState().setCapture3D(fn);
    return () => {
      useSimulatorStore.getState().setCapture3D(null);
    };
  }, [gl, camera, scene, advance, get, clock, total]);
  return null;
}

/** 환경광 — three 내장 RoomEnvironment를 PMREM으로 구워 scene.environment에 건다.
 *  외부 HDR 파일 없이(오프라인) 유리·금속 밴드에 반사가 생기고 매스 음영이 부드러워진다. */
function EnvLighting() {
  const gl = useThree((st) => st.gl);
  const rt = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const out = pmrem.fromScene(new RoomEnvironment(), 0.04);
    pmrem.dispose();
    return out;
  }, [gl]);
  useEffect(() => () => rt.dispose(), [rt]);
  return <Environment map={rt.texture} environmentIntensity={0.42} />;
}

/** <Icon name="star" /> 태양 궤적 — 하루 태양 호(점선) + 9·12·15시 눈금 + 현재 시각 태양 구체 */
function SunPath({ data }: { data: SunPathData }) {
  return (
    <group name="guides">
      {data.arc.length >= 2 && (
        <Line
          points={data.arc}
          color="#F59E0B"
          lineWidth={1.4}
          dashed
          dashSize={2.2}
          gapSize={1.4}
          transparent
          opacity={0.85}
        />
      )}
      {data.marks.map((m) => (
        <group key={m.hour} position={m.pos}>
          <mesh>
            <sphereGeometry args={[0.9, 12, 12]} />
            <meshBasicMaterial color="#F59E0B" />
          </mesh>
          <Billboard position={[0, 2.6, 0]}>
            <Text fontSize={2.2} color="#B45309" anchorX="center" anchorY="middle" outlineWidth={0.12} outlineColor="#ffffff">
              {`${m.hour}시`}
            </Text>
          </Billboard>
        </group>
      ))}
      {data.cur && (
        <group position={data.cur}>
          <mesh>
            <sphereGeometry args={[2.6, 20, 20]} />
            <meshBasicMaterial color="#FFB300" toneMapped={false} />
          </mesh>
          <mesh>
            <sphereGeometry args={[4.2, 20, 20]} />
            <meshBasicMaterial color="#FFD166" transparent opacity={0.28} toneMapped={false} depthWrite={false} />
          </mesh>
          <Billboard position={[0, 6.5, 0]}>
            <Text fontSize={2.6} color="#92400E" anchorX="center" anchorY="middle" outlineWidth={0.14} outlineColor="#ffffff">
              {`태양 ${data.hourLabel}`}
            </Text>
          </Billboard>
        </group>
      )}
    </group>
  );
}

/** 치수선 — 양 끝 눈금 + 라벨. flat=true면 라벨을 바닥에 눕힘(남쪽에서 읽는 방향), 아니면 카메라를 향함. */
function Dimension({
  from,
  to,
  label,
  tickDir,
  flat = false,
  color = "#374151",
  fontSize = 1.0,
}: {
  from: [number, number, number];
  to: [number, number, number];
  label: string;
  tickDir: [number, number, number];
  flat?: boolean;
  color?: string;
  fontSize?: number;
}) {
  const A = new THREE.Vector3(...from);
  const B = new THREE.Vector3(...to);
  if (A.distanceTo(B) < 0.5) return null;
  const t = new THREE.Vector3(...tickDir).normalize().multiplyScalar(0.7);
  const mid = A.clone().add(B).multiplyScalar(0.5);
  const lab = mid.clone().add(t.clone().multiplyScalar(flat ? 2.2 : 4.5));
  const arr = (v: THREE.Vector3) => [v.x, v.y, v.z] as [number, number, number];
  return (
    <group>
      <Line points={[arr(A), arr(B)]} color={color} lineWidth={1.1} />
      <Line points={[arr(A.clone().sub(t)), arr(A.clone().add(t))]} color={color} lineWidth={1.1} />
      <Line points={[arr(B.clone().sub(t)), arr(B.clone().add(t))]} color={color} lineWidth={1.1} />
      {flat ? (
        <Text
          position={arr(lab)}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={fontSize}
          color={color}
          anchorX="center"
          anchorY="middle"
          outlineWidth={fontSize * 0.06}
          outlineColor="#ffffff"
        >
          {label}
        </Text>
      ) : (
        <Billboard position={arr(lab)}>
          <Text fontSize={fontSize} color={color} anchorX="center" anchorY="middle" outlineWidth={fontSize * 0.06} outlineColor="#ffffff">
            {label}
          </Text>
        </Billboard>
      )}
    </group>
  );
}

/** 층이 많으면 층 번호를 띄엄띄엄 */
function floorLabelStep(n: number): number {
  return n <= 12 ? 1 : n <= 30 ? 2 : 5;
}
/** 바라보는 높이 = 건물 높이 × 이 값 — 완성된 건물이 화면 가운데에 온다 */
const LOOK_AT = 0.44;
/** 프리셋 위치를 건물 높이·대지 크기에 맞춰 늘린다 — 고층일 때 상부가 화면 밖으로 잘리던 문제.
 *  fov 35° 기준: 높이 h 를 여유 있게 담으려면 거리 ≈ 1.9h, 대지 폭 w 는 ≈ 1.7w. */
function fittedPreset(preset: PresetKey, heightM: number, lotSide: number, aspect = 1.6): [number, number, number] {
  const [x, y, z] = PRESETS[preset];
  const base = Math.hypot(x, y, z);
  // 세로로 긴(좁은) 화면은 가로 시야가 좁아 같은 거리에서도 잘린다 → 화면비로 보정
  const narrow = Math.max(1, 1.2 / Math.max(aspect, 0.3));
  const need = Math.max(2.25 * heightM, 2.0 * lotSide * narrow, base);
  const k = need / base;
  return [x * k, y * k + heightM * LOOK_AT, z * k];
}

function CameraRig({
  preset,
  autoRotate,
  heightM,
  lotSide,
  clock,
  tick,
}: {
  preset: PresetKey;
  tick: number;
  autoRotate: boolean;
  heightM: number;
  lotSide: number;
  clock: BuildClock;
}) {
  const { camera, invalidate, size } = useThree();
  const controls = useThree((st) => st.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  const aspect = size.height > 0 ? size.width / size.height : 1.6;
  const target = useRef(new THREE.Vector3(...fittedPreset(preset, heightM, lotSide, aspect)));
  const lerping = useRef(false);

  useEffect(() => {
    target.current.set(...fittedPreset(preset, heightM, lotSide, aspect));
    lerping.current = true;
    invalidate(); // frameloop="demand" 모드에서 lerp 시작 트리거
  }, [preset, tick, heightM, lotSide, aspect, invalidate]);

  useFrame((_, dt) => {
    if (autoRotate) return; // OrbitControls가 회전 중일 때는 우리가 손대지 않음
    if (clock.playing && clock.cine) { lerping.current = false; return; } // 지어지는 영상 중에는 감독이 카메라를 움직인다
    if (!lerping.current) return;
    // 지어지는 영상이 바꿔 놓은 '바라보는 곳'도 함께 되돌린다 — 안 그러면 꼭대기가 잘린다
    const lookY = heightM * LOOK_AT;
    // 프레임 수가 아니라 시간 기준 — 느린 폰에서도 1초 남짓이면 도착한다
    const a = 1 - Math.exp(-5 * Math.min(dt, 0.25));
    camera.position.lerp(target.current, a);
    controls?.target.lerp(new THREE.Vector3(0, lookY, 0), a);
    controls?.update();
    if (camera.position.distanceTo(target.current) < 0.5) {
      camera.position.copy(target.current);
      controls?.target.set(0, lookY, 0);
      controls?.update();
      lerping.current = false;
    } else {
      invalidate(); // lerp가 끝날 때까지 매 프레임 요청
    }
  });
  return null;
}

function LotBoundary({ side }: { side: number }) {
  const half = side / 2;
  const pts = useMemo(
    () => [
      [-half, 0.01, -half],
      [half, 0.01, -half],
      [half, 0.01, half],
      [-half, 0.01, half],
      [-half, 0.01, -half],
    ] as [number, number, number][],
    [half],
  );
  return (
    <Line
      points={pts}
      color="#666"
      lineWidth={1.4}
      dashed
      dashSize={0.8}
      gapSize={0.5}
    />
  );
}

function RoadLabel({
  side,
  z,
  text,
}: {
  side: number;
  z: number;
  text: string;
}) {
  return (
    <Text
      position={[0, 0.02, z]}
      rotation={[-Math.PI / 2, 0, 0]}
      fontSize={Math.min(2, side * 0.06)}
      color="#5a5a5a"
      anchorX="center"
      anchorY="middle"
    >
      {text}
    </Text>
  );
}

function NorthArrow({ z }: { z: number }) {
  return (
    <group name="guides" position={[0, 0.05, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[1.6, 24]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <Line
        points={[
          [0, 0.06, 1.2],
          [0, 0.06, -1.2],
          [-0.5, 0.06, -0.6],
          [0, 0.06, -1.2],
          [0.5, 0.06, -0.6],
        ]}
        color={DANGER}
        lineWidth={2.5}
      />
      <Text
        position={[0, 0.07, 0.4]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={1.0}
        color={DANGER}
        anchorX="center"
        anchorY="middle"
      >
        N
      </Text>
      <Text
        position={[0, 0.07, 2.6]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.8}
        color="#5a5a5a"
        anchorX="center"
        anchorY="middle"
      >
        정북
      </Text>
    </group>
  );
}

/**
 * 정북 일조 envelope 공통 렌더러 — 박스 매스·실형상 매스가 같은 계단 모양을 그린다.
 *   z = northZ + d  (경계선에서 남쪽으로 d만큼)
 *   수직 구간(d 동일) → planeGeometry, 수평 구간(h 동일) → 눕힌 plane, 사선 → TiltedPlane
 */
function EnvelopeSurfaces({
  width,
  cx,
  northZ,
  topH,
  rule,
  label = true,
}: {
  width: number;
  cx: number;
  northZ: number;
  topH: number;
  rule: SunlightRule;
  label?: boolean;
}) {
  const prof = envelopeProfile(topH, rule);
  const mat = (
    <meshBasicMaterial
      color={DANGER}
      transparent
      opacity={0.14}
      side={THREE.DoubleSide}
      depthWrite={false}
    />
  );
  const segs: React.ReactNode[] = [];
  for (let i = 0; i < prof.length - 1; i++) {
    const a = prof[i];
    const b = prof[i + 1];
    const za = northZ + a.d;
    const zb = northZ + b.d;
    if (Math.abs(a.d - b.d) < 1e-6 && b.h > a.h) {
      // 수직면
      segs.push(
        <mesh key={i} position={[cx, (a.h + b.h) / 2, za]}>
          <planeGeometry args={[width, b.h - a.h]} />
          {mat}
        </mesh>,
      );
    } else if (Math.abs(a.h - b.h) < 1e-6 && b.d > a.d) {
      // 수평 캡
      segs.push(
        <mesh
          key={i}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[cx, a.h, (za + zb) / 2]}
        >
          <planeGeometry args={[width, zb - za]} />
          {mat}
        </mesh>,
      );
    } else if (b.h > a.h) {
      segs.push(
        <group key={i} position={[cx, 0, 0]}>
          <TiltedPlane width={width} fromY={a.h} toY={b.h} fromZ={za} toZ={zb} />
        </group>,
      );
    }
  }
  const outline = prof.map(
    (p) => [0, p.h, northZ + p.d] as [number, number, number],
  );
  const half = width / 2;
  const meta = SUNLIGHT_RULE_META[rule];
  return (
    <group>
      {segs}
      {[-half, half].map((x) => (
        <Line
          key={x}
          points={outline.map(([, y, z]) => [cx + x, y, z] as [number, number, number])}
          color={DANGER}
          lineWidth={1.6}
          dashed
          dashSize={0.5}
          gapSize={0.3}
        />
      ))}
      {label && (
        <Html
          position={[cx, Math.min(topH, 10) + 1.2, northZ + 1.5]}
          center
          distanceFactor={40}
          style={{ pointerEvents: "none" }}
        >
          <div
            style={{
              background: "rgba(255,255,255,0.9)",
              border: `1px solid ${DANGER}`,
              borderRadius: 4,
              padding: "1px 6px",
              fontSize: 10,
              fontWeight: 700,
              whiteSpace: "nowrap",
              color: DANGER,
            }}
          >
            {rule === "revised"
              ? "일조 · 10m↓1.5m / 17m↓5m / 초과 h½"
              : "일조(개정 전) · 10m↓1.5m / 초과 h½"}
            <span style={{ fontWeight: 400, marginLeft: 4, opacity: 0.8 }}>
              {meta.short}
            </span>
          </div>
        </Html>
      )}
    </group>
  );
}

function TiltedPlane({
  width,
  fromY,
  toY,
  fromZ,
  toZ,
}: {
  width: number;
  fromY: number;
  toY: number;
  fromZ: number;
  toZ: number;
}) {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const w = width / 2;
    const verts = new Float32Array([
      -w, fromY, fromZ,
       w, fromY, fromZ,
       w, toY,   toZ,
      -w, toY,   toZ,
    ]);
    g.setAttribute("position", new THREE.BufferAttribute(verts, 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    return g;
  }, [width, fromY, toY, fromZ, toZ]);
  return (
    <mesh geometry={geom}>
      <meshBasicMaterial
        color={DANGER}
        transparent
        opacity={0.15}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

function TreeMesh({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.2, 1.2, 8]} />
        <meshStandardMaterial color="#8B5E3C" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.7, 0]} castShadow>
        <coneGeometry args={[1.0, 1.8, 8]} />
        <meshStandardMaterial color="#3E7C4F" roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.7, 0]} castShadow>
        <coneGeometry args={[0.7, 1.3, 8]} />
        <meshStandardMaterial color="#4C9160" roughness={0.9} />
      </mesh>
    </group>
  );
}

/* ───────── 실형상 (연속지적도 폴리곤) 렌더 — Phase A ─────────
   좌표 규약: 로컬 미터 (x=동+, y=북+) → three (x, -z). 압출은 +y(상공).
   Shape를 XY평면에 만들고 rotateX(-π/2)하면 y_north → -z(북), 압출 z → +y. */

function shapeFromPts(pts: Pt[]): THREE.Shape {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

/** 대지: 실제 지적 폴리곤 평면 + 점선 외곽 */
function ParcelLot({ shape }: { shape: ParcelShape }) {
  const geom = useMemo(() => {
    const g = new THREE.ShapeGeometry(shapeFromPts(shape.pts));
    g.rotateX(-Math.PI / 2);
    return g;
  }, [shape]);
  const outline = useMemo(
    () =>
      [...shape.pts, shape.pts[0]].map(
        ([x, y]) => [x, 0.06, -y] as [number, number, number],
      ),
    [shape],
  );
  return (
    <group>
      <mesh geometry={geom} position={[0, 0.015, 0]} receiveShadow>
        <meshStandardMaterial color={LOT_COLOR} roughness={1} {...HOLE} />
      </mesh>
      <Line
        points={outline}
        color="#d6402b"
        lineWidth={3}
      />
      {/* 합필 구성 필지 경계선 (union 형상일 때만, 파란 점선) */}
      {shape.members?.map((m, i) => (
        <Line
          key={`member-${i}`}
          points={[...m.ring, m.ring[0]].map((p) => {
            const [x, y] = lonLatToLocal(shape, p);
            return [x, 0.08, -y] as [number, number, number];
          })}
          color="#2563EB"
          lineWidth={1.4}
          dashed
          dashSize={0.9}
          gapSize={0.6}
        />
      ))}
    </group>
  );
}

// ─────────────────────────────────────────────────────────────
// 🏘️ 주변 건물 3D 컨텍스트
//
// 대상 필지 매스만 있으면 규모감이 안 잡힌다. 도로명주소 건물 레이어의
// 외곽 폴리곤 + 지상층수를 회색 매스로 압출해 동네 맥락을 만든다.
// 대상 필지 위에 서 있는 기존 건물은 제외한다 — 새 매스와 겹쳐 보이므로.
// ─────────────────────────────────────────────────────────────

interface NeighborLocal {
  pts: Pt[];
  floors: number;
}

// ─────────────────────────────────────────────────────────────
// 🛣️ 실제 도로면 — 연속지적도에서 지목이 '도'인 필지 폴리곤을 대상 필지 좌표계에 깔아
// 도로가 실제 위치·방향·폭 그대로 보이게 한다. (전에는 대지 외곽상자 남쪽에 직사각형을
// 고정으로 붙여, 회전·비정형 필지에서는 옆 건물 위에 떠 보였다 — 2026-09-09 운영자 지적)
// 라벨 "전면도로 Nm" 은 대지에 가장 가까운 도로 조각 위에 놓는다.
// ─────────────────────────────────────────────────────────────
function RoadSurfaces({
  shape,
  roadM,
  onLoaded,
}: {
  shape: ParcelShape;
  roadM: number;
  onLoaded: (count: number) => void;
}) {
  const [items, setItems] = useState<Array<{ pts: Pt[]; near: number }> | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/vworld?kind=roadpolys&x=${shape.centerLon}&y=${shape.centerLat}&r=140`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { roads?: Array<{ ring: Array<[number, number]> }> } | null) => {
        if (!alive) return;
        const out: Array<{ pts: Pt[]; near: number }> = [];
        for (const rd of d?.roads ?? []) {
          const pts = lonLatRingToLocalAt(rd.ring, shape.centerLon, shape.centerLat);
          // 대지 외곽선과의 최단 거리(꼭짓점 기준 근사) — 라벨 위치·먼 조각 제외용
          let near = Infinity;
          for (const [x, y] of pts) {
            for (const [px, py] of shape.pts) near = Math.min(near, Math.hypot(x - px, y - py));
          }
          if (near > 150) continue;
          out.push({ pts, near });
        }
        setItems(out);
        onLoaded(out.length);
      })
      .catch(() => {
        if (alive) {
          setItems([]);
          onLoaded(0);
        }
      });
    return () => {
      alive = false;
    };
  }, [shape.centerLon, shape.centerLat, shape.pts, onLoaded]);

  const geoms = useMemo(() => {
    if (!items) return [];
    return items.map((r) => {
      let signed = 0;
      for (let i = 0; i < r.pts.length; i++) {
        const [x1, y1] = r.pts[i];
        const [x2, y2] = r.pts[(i + 1) % r.pts.length];
        signed += x1 * y2 - x2 * y1;
      }
      const pts = signed < 0 ? [...r.pts].reverse() : r.pts;
      const sh = new THREE.Shape();
      pts.forEach(([x, y], i) => (i === 0 ? sh.moveTo(x, y) : sh.lineTo(x, y)));
      return new THREE.ShapeGeometry(sh);
    });
  }, [items]);
  useEffect(() => () => geoms.forEach((g) => g.dispose()), [geoms]);

  // 라벨: 대지에 가장 가까운 도로 조각의 무게중심
  const label = useMemo(() => {
    if (!items || items.length === 0) return null;
    const best = items.reduce((a, c) => (c.near < a.near ? c : a));
    if (best.near > 40) return null;
    let cx = 0;
    let cy = 0;
    for (const [x, y] of best.pts) {
      cx += x;
      cy += y;
    }
    cx /= best.pts.length;
    cy /= best.pts.length;
    return { x: cx, z: -cy };
  }, [items]);

  if (!items || items.length === 0) return null;
  return (
    <group name="roads">
      {geoms.map((g, i) => (
        // Shape(x=동, y=북) → X축 -90° 회전 = 씬 (x, 높이, -북). 위성 바닥(-0.15)보다 살짝 위에 깔아 z-fighting 방지
        <mesh key={i} geometry={g} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
          <meshStandardMaterial color={ROAD_COLOR} roughness={0.95} transparent opacity={0.4} />
        </mesh>
      ))}
      {label && (
        <Text
          position={[label.x, 0.05, label.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={1.6}
          color="#f4f4f4"
          outlineWidth={0.08}
          outlineColor="#3a3a3a"
          anchorX="center"
          anchorY="middle"
        >
          {`전면도로 ${roadM}m`}
        </Text>
      )}
    </group>
  );
}

function Neighborhood({ shape, heightM, clock }: { shape: ParcelShape; heightM: number; clock: BuildClock }) {
  const [items, setItems] = useState<NeighborLocal[] | null>(null);

  useEffect(() => {
    let alive = true;
    setItems(null);
    fetch(
      `/api/vworld?kind=buildings&x=${shape.centerLon}&y=${shape.centerLat}&r=170`,
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { buildings?: Array<{ ring: Array<[number, number]>; floors: number }> } | null) => {
        if (!alive || !d?.buildings) return;
        const out: NeighborLocal[] = [];
        for (const b of d.buildings) {
          const pts = lonLatRingToLocalAt(b.ring, shape.centerLon, shape.centerLat);
          // 무게중심이 대상 필지(합필 포함) 안이면 제외
          let cx = 0;
          let cy = 0;
          for (const [x, y] of pts) {
            cx += x;
            cy += y;
          }
          cx /= pts.length;
          cy /= pts.length;
          if (pointInPolygon([cx, cy], shape.pts)) continue;
          // 반경 170m 밖(모서리 과다 포함분)은 버려 장면을 가볍게
          if (Math.hypot(cx, cy) > 175) continue;
          out.push({ pts, floors: b.floors });
        }
        setItems(out.slice(0, 320));
      })
      .catch(() => {
        /* 컨텍스트는 장식 — 실패해도 본 기능(매스 검토)엔 지장 없음 */
      });
    return () => {
      alive = false;
    };
  }, [shape.centerLon, shape.centerLat, shape.pts]);

  const geoms = useMemo(() => {
    if (!items) return [];
    return items.map((b) => {
      // 감김방향 통일(CCW) — 시계방향 링은 압출면 법선이 뒤집혀 검게 보인다
      let signed = 0;
      for (let i = 0; i < b.pts.length; i++) {
        const [x1, y1] = b.pts[i];
        const [x2, y2] = b.pts[(i + 1) % b.pts.length];
        signed += x1 * y2 - x2 * y1;
      }
      const pts = signed < 0 ? [...b.pts].reverse() : b.pts;
      const sh = new THREE.Shape();
      pts.forEach(([x, y], i) => (i === 0 ? sh.moveTo(x, y) : sh.lineTo(x, y)));
      const g = new THREE.ExtrudeGeometry(sh, {
        depth: b.floors * FLOOR_HEIGHT_M,
        bevelEnabled: false,
      });
      g.computeVertexNormals();
      return g;
    });
  }, [items]);

  // 지오메트리 정리 (필지 변경 시 GPU 메모리 누수 방지)
  useEffect(() => {
    return () => {
      geoms.forEach((g) => g.dispose());
    };
  }, [geoms]);

  // 카메라와 우리 건물 사이를 막는 이웃 건물은 옅게 비친다
  const spots = useMemo(() => (items ?? []).map((b) => {
    const q = polygonBounds(b.pts);
    return { x: (q.minX + q.maxX) / 2, z: -(q.minY + q.maxY) / 2, r: Math.hypot(q.maxX - q.minX, q.maxY - q.minY) / 2, h: b.floors * FLOOR_HEIGHT_M };
  }), [items]);
  const targetR = Math.max(shape.bounds.maxX - shape.bounds.minX, shape.bounds.maxY - shape.bounds.minY) / 2;
  const box = useRef<THREE.Group>(null);
  useFrame(({ camera, invalidate }, dt) => {
    let moving = false;
    box.current?.children.forEach((c, i) => {
      const spot = spots[i], mesh = c as THREE.Mesh;
      if (!spot) return;
      const m = mesh.material as THREE.MeshStandardMaterial;
      const want = blocksView(camera.position.toArray(), [0, heightM * 0.45, 0], targetR, spot) ? 0.07 : 1;
      mesh.visible = !(clock.snap && want < 1); // 사진을 찍을 때는 가리는 건물을 흐리게 두지 않고 뺀다
      if (clock.snap && want === 1) m.opacity = 1;
      if (Math.abs(m.opacity - want) < 0.01) { m.opacity = want; } else { m.opacity += (want - m.opacity) * Math.min(1, dt * 6); moving = true; }
      const clear = m.opacity < 0.98;
      if (m.transparent !== clear) { m.transparent = clear; m.depthWrite = !clear; m.needsUpdate = true; }
      if (mesh.children[0]) mesh.children[0].visible = m.opacity > 0.5;
    });
    if (moving) invalidate();
  });

  if (!items) return null;
  return (
    <group name="neighborhood" ref={box}>
      {geoms.map((g, i) => (
        // Shape(x=동, y=북) 평면을 X축 -90° 회전 → (x, 높이, -북) = 씬 좌표 규약
        <mesh
          key={i}
          geometry={g}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        >
          {/* 플렉시티식 흰색 도시 컨텍스트 — 건물마다 미세한 톤 차 + 연한 외곽선으로 대상 매스(코랄)만 튀게 */}
          <meshStandardMaterial color={NEIGHBOR_TINTS[i % NEIGHBOR_TINTS.length]} roughness={0.92} />
          <Edges color="#b9b3a6" threshold={20} />
        </mesh>
      ))}
    </group>
  );
}

// ─────────────────────────────────────────────────────────────
// 실형상 매스용 일조사선 envelope — 건축법 시행령 제86조 제1항
// (현행본 법령 MCP 확인 2026-08-30: 10m 이하 1.5m / 초과부 h·½)
//
// 허용 영역의 경계면 세 장을 반투명으로 그려 "왜 위층이 깎였는지"를 보여준다.
//   ① 수직면: 경계선에서 1.5m, 지면→10m
//   ② 수평면: 높이 10m, 경계선에서 1.5m→5m (h/2=10/2)
//   ③ 사선면: h = 2d (경계선 기준), 10m→매스 상단(+한 층 여유)
// ─────────────────────────────────────────────────────────────
function SunlightEnvelopeParcel({
  northY,
  minY,
  xMin,
  xMax,
  massH,
  rule,
}: {
  northY: number;
  minY: number;
  xMin: number;
  xMax: number;
  massH: number;
  rule: SunlightRule;
}) {
  const width = Math.max(2, (xMax - xMin) * 0.98);
  const cx = (xMin + xMax) / 2;
  // 사선 끝을 필지 깊이 너머로 그리지 않게 상한 — 이격 d ≤ (필지 깊이 + 6m) → 높이 2d
  const maxDepth = northY - minY + 6;
  const topH = Math.min(Math.max(massH + FLOOR_HEIGHT_M, 10), maxDepth * 2);
  // 로컬 y(북+) → three z(남+): z = -y. 경계선 z = -northY.
  return (
    <EnvelopeSurfaces width={width} cx={cx} northZ={-northY} topH={topH} rule={rule} />
  );
}
