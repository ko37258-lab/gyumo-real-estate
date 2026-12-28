"use client";

// 🛰️ 위성 바닥 — VWorld WMTS 타일을 /api/tile 프록시로 받아 로컬 미터 좌표계 위에
// 타일별 평면으로 깐다 (z18 ≈ 0.24m/px). 규모검토 3D와 아파트 일조 보기가 공유한다.
// 좌표 규약: 로컬 x=동(+), y=북(+) → 씬에서는 (x, 높이, -북).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Pt } from "@/lib/geo/parcel";

// ─────────────────────────────────────────────────────────────
// 🛰️ 위성 바닥 — VWorld WMTS 타일을 기존 /api/tile 프록시로 받아
// 필지 로컬 좌표계 위에 타일별 평면으로 깐다 (z18 ≈ 0.24m/px).
// ─────────────────────────────────────────────────────────────

interface GroundTileSpec {
  url: string;
  /** 로컬 미터 — 평면 중심/크기 */
  cx: number;
  cy: number; // 북(+) 기준
  w: number;
  h: number;
}

export type GroundLayer = "Satellite" | "Base";

export function groundTiles(centerLon: number, centerLat: number, halfM: number, Z = 18, layer: GroundLayer = "Satellite"): GroundTileSpec[] {
  const n = 2 ** Z;
  const latR = (centerLat * Math.PI) / 180;
  const xf = ((centerLon + 180) / 360) * n;
  const yf = ((1 - Math.asinh(Math.tan(latR)) / Math.PI) / 2) * n;
  // 타일 한 변의 실거리(m) — 위도 보정
  const tileM = (40075016.686 * Math.cos(latR)) / n;
  const span = Math.ceil(halfM / tileM) + 1;
  const cxTile = Math.floor(xf);
  const cyTile = Math.floor(yf);

  const tile2lon = (x: number) => (x / n) * 360 - 180;
  const tile2lat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  const DEG = Math.PI / 180;
  const R = 6378137;
  const cos = Math.cos(centerLat * DEG);
  const toLocal = (lon: number, lat: number): Pt => [
    (lon - centerLon) * DEG * R * cos,
    (lat - centerLat) * DEG * R,
  ];

  const out: GroundTileSpec[] = [];
  for (let ty = cyTile - span; ty <= cyTile + span; ty++) {
    for (let tx = cxTile - span; tx <= cxTile + span; tx++) {
      const [x1, yTop] = toLocal(tile2lon(tx), tile2lat(ty));
      const [x2, yBot] = toLocal(tile2lon(tx + 1), tile2lat(ty + 1));
      const cx = (x1 + x2) / 2;
      const cy = (yTop + yBot) / 2;
      if (Math.abs(cx) - (x2 - x1) / 2 > halfM || Math.abs(cy) - (yTop - yBot) / 2 > halfM) continue;
      out.push({
        url: `/api/tile/${layer}/${Z}/${ty}/${tx}`,
        cx,
        cy,
        w: x2 - x1,
        h: yTop - yBot,
      });
    }
  }
  // 가운데(대지)부터 받는다
  return out.sort((a, b) => Math.hypot(a.cx, a.cy) - Math.hypot(b.cx, b.cy));
}

export function GroundImagery({
  centerLon,
  centerLat,
  halfM = 190,
  hole = false,
  zoom = 18,
  y = -0.15,
  layer = "Satellite",
  onReady,
}: {
  centerLon: number;
  centerLat: number;
  halfM?: number;
  /** 터파기 구멍(스텐실 1) 자리를 비운다 */
  hole?: boolean;
  /** 확대 단계(19 가 가장 또렷) 와 놓는 높이 */
  zoom?: number;
  y?: number;
  /** 위성사진 또는 일반 지도 */
  layer?: GroundLayer;
  /** 가운데 9장이 다 왔을 때(못 받은 것도 포함) 한 번 */
  onReady?: () => void;
}) {
  const tiles = useMemo(
    () => groundTiles(centerLon, centerLat, halfM, zoom, layer),
    [centerLon, centerLat, halfM, zoom, layer],
  );
  const left = useRef(9);
  const settled = useCallback(() => { left.current -= 1; if (left.current === 0) onReady?.(); }, [onReady]);
  return (
    <group>
      {tiles.map((t, i) => (
        <GroundTile key={t.url} spec={t} hole={hole} y={y} onSettled={onReady && i < 9 ? settled : undefined} />
      ))}
      {/* 사진·지도는 제 색 그대로 두고, 건물 그림자만 위에 얹는다 */}
      {hole && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y + 0.02, 0]} receiveShadow>
          <planeGeometry args={[halfM * 2, halfM * 2]} />
          <shadowMaterial transparent opacity={0.28} depthWrite={false} stencilWrite stencilRef={1} stencilFunc={THREE.NotEqualStencilFunc} />
        </mesh>
      )}
    </group>
  );
}

function GroundTile({ spec, hole, y, onSettled }: { spec: GroundTileSpec; hole: boolean; y: number; onSettled?: () => void }) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const invalidate = useThree((st) => st.invalidate);

  useEffect(() => {
    let alive = true;
    const loader = new THREE.TextureLoader();
    loader.load(spec.url, (t) => {
      if (!alive) {
        t.dispose();
        return;
      }
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      setTex(t);
      invalidate(); // frameloop="demand" — 텍스처 도착 시 다시 그리기
      onSettled?.();
    }, undefined, () => { if (alive) onSettled?.(); });
    return () => {
      alive = false;
    };
  }, [spec.url, invalidate, onSettled]);

  useEffect(() => {
    return () => {
      tex?.dispose();
    };
  }, [tex]);

  if (!tex) return null;
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[spec.cx, y, -spec.cy]}
      receiveShadow
    >
      <planeGeometry args={[spec.w, spec.h]} />
      {hole ? (
        <meshBasicMaterial map={tex} toneMapped={false} stencilWrite stencilRef={1} stencilFunc={THREE.NotEqualStencilFunc} />
      ) : (
        <meshStandardMaterial map={tex} roughness={1} />
      )}
    </mesh>
  );
}
