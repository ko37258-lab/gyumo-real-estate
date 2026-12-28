"use client";

// 🏗️ 땅 위에서 지어지는 건물 — 터파기 → 지하 → 뼈대 → 외벽 → 옥상. (2026-12-28)
//   숫자는 만들지 않는다. 층·면적·높이는 computePlan 값(plan)과 그 값으로 만든 외곽선(outlines)만 쓴다.
import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Edges, Text } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PlanResult } from "@/lib/plan/computePlan";
import { polygonArea, polygonBounds, polygonCentroid, scalePolygon, type Pt } from "@/lib/geo/parcel";
import {
  BASEMENT_DRAW_H, parkingSlots, pilotiColumns, southEdge, splitForParking, stepProgress, windowPanes, type Pane,
} from "@/lib/three/buildModel";
import type { BuildLook } from "@/lib/three/buildStyles";
import type { BuildClock } from "@/lib/three/buildClock";

const SLAB = 0.28;
const ease = (p: number) => 1 - Math.pow(1 - p, 3);

function shapeOf(pts: Pt[], hole?: Pt[]) {
  const path = (s: THREE.Path, a: Pt[]) => { a.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); };
  const s = new THREE.Shape(); path(s, pts);
  if (hole) { const h = new THREE.Path(); path(h, hole); s.holes.push(h); }
  return s;
}
function extrude(pts: Pt[], h: number, hole?: Pt[]) {
  const g = new THREE.ExtrudeGeometry(shapeOf(pts, hole), { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}
function flat(pts: Pt[]) { const g = new THREE.ShapeGeometry(shapeOf(pts)); g.rotateX(-Math.PI / 2); return g; }
/** 창 조각들을 한 덩어리로. out 만큼 바깥으로, grow 만큼 크게(창틀) */
function panesGeo(panes: Pane[], out: number, grow: number) {
  if (!panes.length) return null;
  const m = new THREE.Matrix4(), list = panes.map((p) => {
    const g = new THREE.PlaneGeometry(p.w + grow, p.h + grow);
    m.makeRotationY(p.rotY); g.applyMatrix4(m);
    g.translate(p.x + Math.sin(p.rotY) * out, p.y, p.z + Math.cos(p.rotY) * out);
    return g;
  });
  const g = mergeGeometries(list); list.forEach((x) => x.dispose());
  return g;
}
function boxes(list: { x: number; y: number; z: number; w: number; h: number; d: number; ry?: number }[]) {
  if (!list.length) return null;
  const gs = list.map((b) => { const g = new THREE.BoxGeometry(b.w, b.h, b.d); if (b.ry) g.rotateY(b.ry); g.translate(b.x, b.y, b.z); return g; });
  const g = mergeGeometries(gs); gs.forEach((x) => x.dispose());
  return g;
}

interface FloorGeo { slab: THREE.BufferGeometry; cols: THREE.BufferGeometry | null; wall: THREE.BufferGeometry | null; frame: THREE.BufferGeometry | null; glass: THREE.BufferGeometry | null; extra: THREE.BufferGeometry | null; rail: THREE.BufferGeometry | null }
function floorGeo(pts: Pt[], h: number, look: BuildLook, first: boolean, parkingSqm: number, residential: boolean): FloorGeo {
  const slab = extrude(scalePolygon(pts, 1.012), SLAB); slab.translate(0, h - SLAB, 0);
  const cols = boxes(pilotiColumns(pts).map(([x, y]) => ({ x, y: (h - SLAB) / 2, z: -y, w: 0.5, h: h - SLAB, d: 0.5 })));
  const indoor = first && parkingSqm > 0 ? splitForParking(pts, parkingSqm).indoor : pts;
  if (indoor.length < 3 || polygonArea(indoor) < 3) return { slab, cols, wall: null, frame: null, glass: null, extra: null, rail: null };
  const facade = first && !residential && look.facade !== "sparse" ? "storefront" : look.facade;
  const panes = windowPanes(indoor, h, facade, first);
  let extra: THREE.BufferGeometry | null = null, rail: THREE.BufferGeometry | null = null;
  if (look.balcony && !first) {
    // 발코니 — 남쪽을 보는 창마다
    const south = panes.filter((p) => Math.cos(p.rotY) > 0.5);
    const at = (p: Pane, d: number) => ({ x: p.x + Math.sin(p.rotY) * d, z: p.z + Math.cos(p.rotY) * d, ry: p.rotY });
    extra = boxes(south.map((p) => ({ ...at(p, 0.45), y: 0.12, w: p.w + 0.6, h: 0.16, d: 0.9 })));
    rail = boxes(south.map((p) => ({ ...at(p, 0.87), y: 0.72, w: p.w + 0.6, h: 1.05, d: 0.05 })));
  } else if (first) {
    const s = southEdge(indoor); // 출입구 차양
    if (s) extra = boxes([{ x: s.mid[0] + s.nx * 0.8, y: Math.min(2.9, h - 0.6), z: -(s.mid[1] + s.ny * 0.8), w: 4, h: 0.18, d: 1.6, ry: s.rotY }]);
  }
  return { slab, cols, wall: extrude(indoor, h - SLAB), frame: panesGeo(panes, 0, 0.14), glass: panesGeo(panes, 0.03, 0), extra, rail };
}

function Car({ x, z, y = 0, flip, color }: { x: number; z: number; y?: number; flip: boolean; color: string }) {
  return (
    <group position={[x, y, z]} rotation={[0, flip ? Math.PI : 0, 0]}>
      <mesh position={[0, 0.58, 0]} castShadow><boxGeometry args={[1.75, 0.62, 4.2]} /><meshStandardMaterial color={color} roughness={0.35} metalness={0.25} /></mesh>
      <mesh position={[0, 1.1, 0.2]}><boxGeometry args={[1.5, 0.5, 2.2]} /><meshStandardMaterial color="#35424c" roughness={0.15} metalness={0.4} /></mesh>
    </group>
  );
}
const CARS = ["#c7372f", "#2d5fae", "#eef0f2", "#5f6b75", "#177165", "#c9812a", "#20262d"];

export interface BuildingBuildProps {
  lotPts: Pt[];
  /** 스타일을 입힌 층별 외곽선(아래층부터) */
  outlines: Pt[][];
  plan: PlanResult;
  look: BuildLook;
  residential: boolean;
  /** 단계 번호 — 터파기(없으면 -1), 1층 */
  digAt: number;
  floor1At: number;
  coreSqm: number;
  clock: BuildClock;
  selected: number | null;
  onPick: (floor: number | null) => void;
}

export function BuildingBuild({ lotPts, outlines, plan, look, residential, digAt, floor1At, coreSqm, clock, selected, onPick }: BuildingBuildProps) {
  const floors = plan.floors.slice(0, outlines.length);
  const N = floors.length, B = plan.basement.levels.length;
  const depth = B * BASEMENT_DRAW_H;
  const parkSqm = plan.parking.groundAreaSqm;

  const geos = useMemo(() => {
    const cache = new Map<string, FloorGeo>();
    return outlines.map((pts, i) => {
      const h = plan.floors[i].storyHeightM;
      const key = i === 0 ? "1" : `${h}|${pts.map((p) => p[0].toFixed(2) + "," + p[1].toFixed(2)).join(";")}`;
      const hit = cache.get(key);
      if (hit) return hit;
      const g = floorGeo(pts, h, look, i === 0, i === 0 ? parkSqm : 0, residential);
      cache.set(key, g);
      return g;
    });
  }, [outlines, plan.floors, look, parkSqm, residential]);
  useEffect(() => () => geos.forEach((g) => Object.values(g).forEach((x) => (x as THREE.BufferGeometry | null)?.dispose())), [geos]);

  const top = outlines[N - 1] as Pt[] | undefined;
  const roof = useMemo(() => {
    if (!top) return null;
    const [cx, cy] = polygonCentroid(top), side = Math.sqrt(polygonArea(top));
    const core = Math.max(2, Math.min(coreSqm > 1 ? Math.sqrt(coreSqm) : side * 0.28, side * 0.4));
    return {
      cx, cy, core, side,
      parapet: extrude(top, 1.1, scalePolygon(top, 1 - Math.min(0.2, 0.7 / side))),
      green: flat(scalePolygon(top, 0.86)),
      units: boxes([-1, 0, 1].map((k) => ({ x: cx + k * side * 0.13, y: 0.55, z: -cy + side * 0.3, w: side * 0.09, h: 1.1, d: side * 0.09 }))),
    };
  }, [top, coreSqm]);
  const under = useMemo(() => {
    if (!B) return null;
    const pts = scalePolygon(lotPts, Math.sqrt(Math.min(0.98, plan.basement.levelCapacitySqm / Math.max(1, plan.lotSqm))));
    const pit = scalePolygon(pts, 1.02);
    return { pts, mask: flat(pit), wall: extrude(pit, depth), level: extrude(pts, BASEMENT_DRAW_H - SLAB), slab: extrude(pts, SLAB), slots: parkingSlots(pts, 10), se: southEdge(pts) };
  }, [B, depth, lotPts, plan.basement.levelCapacitySqm, plan.lotSqm]);
  const ground = useMemo(() => {
    const { parking } = outlines[0] ? splitForParking(outlines[0], parkSqm) : { parking: [] as Pt[] };
    return parkSqm > 0 && parking.length >= 3 ? { geo: flat(parking), slots: parkingSlots(parking, Math.min(plan.parking.groundSpaces, 30)) } : null;
  }, [outlines, parkSqm, plan.parking.groundSpaces]);
  const fence = useMemo(() => boxes(lotPts.map((a, i) => {
    const b = lotPts[(i + 1) % lotPts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return { x: (a[0] + b[0]) / 2, y: 1, z: -(a[1] + b[1]) / 2, w: Math.max(0.1, len), h: 2, d: 0.08, ry: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  })), [lotPts]);
  const lotB = useMemo(() => polygonBounds(outlines[0] ?? lotPts), [outlines, lotPts]);

  const struct = useRef<(THREE.Group | null)[]>([]), skin = useRef<(THREE.Group | null)[]>([]), levels = useRef<(THREE.Group | null)[]>([]);
  const upper = useRef<THREE.Group>(null), roofRef = useRef<THREE.Group>(null), coreRef = useRef<THREE.Mesh>(null);
  const pitRef = useRef<THREE.Group>(null), wallRef = useRef<THREE.Mesh>(null), maskRef = useRef<THREE.Mesh>(null);
  const crane = useRef<THREE.Group>(null), mast = useRef<THREE.Mesh>(null), jib = useRef<THREE.Group>(null), fenceRef = useRef<THREE.Mesh>(null);
  const lift = useRef(0);

  useFrame((_, dt) => {
    const t = clock.t, doneP = stepProgress(t, clock.total);
    // 지하 열어보기 — 땅 위 건물을 부드럽게 들어 올린다
    const want = clock.open && B ? depth + 14 : 0;
    lift.current += (want - lift.current) * Math.min(1, dt * 4);
    if (Math.abs(want - lift.current) < 0.02) lift.current = want; else clock.wake();
    if (upper.current) upper.current.position.y = lift.current;

    let topNow = 0;
    for (let i = 0; i < N; i++) {
      const p = ease(stepProgress(t, floor1At + i)), q = ease(stepProgress(t, floor1At + i + 2)); // 외벽은 뼈대보다 두 층 뒤에
      const base = floors[i].topM - floors[i].storyHeightM;
      const s = struct.current[i], k = skin.current[i];
      if (s) { s.visible = p > 0; s.scale.y = Math.max(0.001, p); s.position.y = base; }
      if (k) { k.visible = q > 0; k.scale.y = Math.max(0.001, q); k.position.y = base; }
      topNow += floors[i].storyHeightM * p;
    }
    const f1 = stepProgress(t, floor1At);
    if (coreRef.current) {
      const h = Math.min(plan.heightM + 3, topNow + (f1 > 0 ? 3 : 0)); // 코어가 한 층 먼저 올라간다
      coreRef.current.visible = h > 0.1; coreRef.current.scale.y = Math.max(0.001, h); coreRef.current.position.y = h / 2;
    }
    if (roofRef.current) { const r = ease(stepProgress(t, clock.total)); roofRef.current.visible = r > 0; roofRef.current.scale.y = Math.max(0.001, r); }

    if (B) {
      const dig = ease(stepProgress(t, digAt)), opened = lift.current > 0.3;
      const show = (dig > 0 && f1 < 0.6) || opened;
      if (maskRef.current) maskRef.current.visible = show;
      if (pitRef.current) pitRef.current.visible = show;
      if (wallRef.current) { wallRef.current.scale.y = Math.max(0.001, dig); wallRef.current.position.y = -depth * dig; }
      for (let k = 0; k < B; k++) { // levels[k] = 지하 (k+1)층, 깊은 층부터 짓는다
        const g = levels.current[k], p = ease(stepProgress(t, digAt + (B - k)));
        if (g) { g.visible = p > 0; g.scale.y = Math.max(0.001, p); }
      }
    }
    // 크레인·울타리 — 짓는 동안만
    const start = B ? digAt : floor1At, on = Math.min(1, Math.max(0, (t - start + 0.6) * 1.5)) * (1 - ease(Math.min(1, Math.max(0, t - (clock.total - 1)))));
    if (crane.current && mast.current && jib.current) {
      const h = Math.max(0.01, (topNow + 10) * on);
      crane.current.visible = on > 0.02; mast.current.scale.y = h; mast.current.position.y = h / 2;
      jib.current.position.y = h; jib.current.rotation.y = t * 0.9;
    }
    if (fenceRef.current) { const f = Math.min(1, t * 2) * (1 - doneP); fenceRef.current.visible = f > 0.01; fenceRef.current.scale.y = Math.max(0.001, f); }
  });

  const pick = (i: number) => (e: ThreeEvent<MouseEvent>) => { if (e.delta > 4) return; e.stopPropagation(); onPick(selected === i ? null : i); };
  const jibLen = Math.max(14, (lotB.maxX - lotB.minX) * 1.05);

  return (
    <group>
      {under && (
        <>
          {/* 땅을 뚫어 보이게 하는 자리표 — 위성사진·대지 판이 이 자리를 비우고 그린다(스텐실) */}
          <mesh ref={maskRef} geometry={under.mask} position={[0, 0.02, 0]} renderOrder={-10} visible={false}>
            <meshBasicMaterial colorWrite={false} depthWrite={false} depthTest={false} stencilWrite stencilRef={1} stencilFunc={THREE.AlwaysStencilFunc} stencilZPass={THREE.ReplaceStencilOp} />
          </mesh>
          <group ref={pitRef} visible={false}>
            <mesh ref={wallRef} geometry={under.wall}><meshStandardMaterial color="#8d7258" roughness={1} side={THREE.BackSide} /></mesh>
            {plan.basement.levels.map((l, k) => (
              <group key={l.level} position={[0, -(k + 1) * BASEMENT_DRAW_H, 0]}>
                <group ref={(g) => { levels.current[k] = g; }}>
                  <mesh geometry={under.slab} receiveShadow><meshStandardMaterial color="#b9bdc0" roughness={0.95} /></mesh>
                  <mesh geometry={under.level} position={[0, SLAB, 0]}><meshStandardMaterial color="#9aa1a6" transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} /><Edges color="#4B5563" threshold={30} /></mesh>
                  {under.slots.map((s, c) => <Car key={c} x={s.x} z={s.z} y={SLAB} flip={s.flip} color={CARS[(c + k) % CARS.length]} />)}
                  {under.se && (
                    <Text position={[under.se.mid[0] + under.se.nx * 0.5, BASEMENT_DRAW_H / 2, -(under.se.mid[1] + under.se.ny * 0.5)]} rotation={[0, under.se.rotY, 0]} fontSize={1.3} color="#ffffff" outlineWidth={0.09} outlineColor="#374151" anchorX="center" anchorY="middle">{`B${l.level}`}</Text>
                  )}
                </group>
              </group>
            ))}
          </group>
        </>
      )}

      <group ref={upper}>
        {ground && (
          <>
            <mesh geometry={ground.geo} position={[0, 0.09, 0]} receiveShadow><meshStandardMaterial color="#74797d" roughness={0.95} /></mesh>
            {ground.slots.map((s, i) => <Car key={i} x={s.x} z={s.z} y={0.1} flip={s.flip} color={CARS[i % CARS.length]} />)}
          </>
        )}
        {geos.map((g, i) => (
          <group key={i} onClick={pick(i)}>
            <group ref={(r) => { struct.current[i] = r; }} visible={false}>
              <mesh geometry={g.slab} castShadow receiveShadow><meshStandardMaterial color={look.trim} roughness={0.8} /></mesh>
              {g.cols && <mesh geometry={g.cols} castShadow><meshStandardMaterial color="#b4b2ab" roughness={0.95} /></mesh>}
            </group>
            <group ref={(r) => { skin.current[i] = r; }} visible={false}>
              {g.wall && <mesh geometry={g.wall} castShadow receiveShadow><meshStandardMaterial color={look.wall} roughness={0.82} /></mesh>}
              {g.frame && <mesh geometry={g.frame}><meshStandardMaterial color={look.trim} roughness={0.6} side={THREE.DoubleSide} /></mesh>}
              {g.glass && <mesh geometry={g.glass}><meshStandardMaterial color={look.glass} roughness={0.08} metalness={0.55} side={THREE.DoubleSide} /></mesh>}
              {g.extra && <mesh geometry={g.extra} castShadow><meshStandardMaterial color={look.trim} roughness={0.75} /></mesh>}
              {g.rail && <mesh geometry={g.rail}><meshStandardMaterial color="#cfe4ec" transparent opacity={0.45} roughness={0.1} /></mesh>}
            </group>
            {selected === i && (
              <mesh geometry={g.slab} position={[0, floors[i].topM - floors[i].storyHeightM, 0]} scale={[1.05, 1, 1.05]}><meshBasicMaterial color="#F59E0B" /></mesh>
            )}
          </group>
        ))}
        {roof && (
          <mesh ref={coreRef} position={[roof.cx, 0, -roof.cy]} castShadow visible={false}><boxGeometry args={[roof.core, 1, roof.core]} /><meshStandardMaterial color="#a5a7a6" roughness={0.95} /></mesh>
        )}
        {roof && (
          <group ref={roofRef} position={[0, plan.heightM, 0]} visible={false}>
            <mesh geometry={roof.parapet} castShadow><meshStandardMaterial color={look.wall} roughness={0.85} /></mesh>
            <mesh geometry={roof.green} position={[0, 0.06, 0]} receiveShadow><meshStandardMaterial color="#7f9b6a" roughness={1} /></mesh>
            {roof.units && <mesh geometry={roof.units} castShadow><meshStandardMaterial color="#d5d9db" roughness={0.6} metalness={0.2} /></mesh>}
          </group>
        )}
      </group>

      {fence && <mesh ref={fenceRef} geometry={fence} visible={false}><meshStandardMaterial color="#dfe7ea" roughness={0.7} /></mesh>}
      <group ref={crane} position={[lotB.minX - 1.4, 0, -(lotB.minY + lotB.maxY) / 2]} visible={false}>
        <mesh ref={mast} castShadow><boxGeometry args={[0.9, 1, 0.9]} /><meshStandardMaterial color="#e2a21b" roughness={0.6} /></mesh>
        <group ref={jib}>
          <mesh position={[jibLen / 2 - 3, 0, 0]} castShadow><boxGeometry args={[jibLen + 6, 0.6, 0.6]} /><meshStandardMaterial color="#e2a21b" roughness={0.6} /></mesh>
          <mesh position={[-4.6, -0.9, 0]}><boxGeometry args={[2, 1.6, 1.4]} /><meshStandardMaterial color="#6b7075" roughness={0.9} /></mesh>
          <mesh position={[jibLen * 0.7, -2.6, 0]}><boxGeometry args={[0.07, 4.6, 0.07]} /><meshBasicMaterial color="#333333" /></mesh>
          <mesh position={[jibLen * 0.7, -5.1, 0]} castShadow><boxGeometry args={[3, 0.5, 1.2]} /><meshStandardMaterial color="#a7663b" roughness={0.9} /></mesh>
        </group>
      </group>
    </group>
  );
}
