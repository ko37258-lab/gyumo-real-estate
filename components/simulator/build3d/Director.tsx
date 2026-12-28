"use client";
/* eslint-disable react-hooks/immutability -- clock 은 매 프레임 바뀌는 재생 상태라 React 밖에서 일부러 고쳐 쓴다 */

// 🎬 재생 감독 — 시간을 흐르게 하고, 재생 중에는 카메라가 건물을 천천히 돌며 따라 올라간다.
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { BuildClock } from "@/lib/three/buildClock";

const FOV_T = Math.tan((35 / 2) * (Math.PI / 180));

export function Director({ clock, heightM, lotSide, floor1At, onTime, onEnd }: {
  clock: BuildClock; heightM: number; lotSide: number; floor1At: number;
  onTime: (t: number) => void; onEnd: () => void;
}) {
  const { camera, invalidate, size } = useThree();
  const controls = useThree((s) => s.controls) as unknown as (THREE.EventDispatcher<{ start: object }> & { target: THREE.Vector3; update: () => void }) | null;
  const last = useRef(0), shown = useRef(-1);

  useEffect(() => { clock.wake = invalidate; invalidate(); return () => { clock.wake = () => {}; }; }, [clock, invalidate]);
  useEffect(() => { // 손으로 돌리면 카메라는 손에 맡기고 짓기만 이어 간다
    if (!controls) return;
    const stop = () => { clock.cine = false; };
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls, clock]);

  useFrame(({ clock: c }, dt) => {
    if (clock.playing) {
      clock.t = Math.min(clock.total, clock.t + Math.min(dt, 0.1) / clock.per);
      invalidate();
      if (clock.cine) {
        const k = clock.t / clock.total, s = k * k * (3 - 2 * k);
        const up = Math.min(1, Math.max(0, (clock.t - floor1At + 1) / Math.max(1, clock.total - floor1At - 1)));
        const top = heightM * up, aspect = clock.crop ?? size.width / Math.max(1, size.height);
        // 자르는 영상 비율이 화면보다 넓으면 위아래가 잘린다
        const tv = clock.crop && clock.crop > size.width / size.height ? (FOV_T * (size.width / size.height)) / clock.crop : FOV_T;
        const see = Math.max(10, top + 8);
        const dist = Math.max((see * 0.62) / tv, (lotSide * 0.85) / (tv * aspect), 30);
        const az = 0.55 + s * 1.75, el = 0.75 - s * 0.38;
        const ty = top * 0.46;
        camera.position.set(Math.sin(az) * Math.cos(el) * dist, ty + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
        if (controls) { controls.target.set(0, ty, 0); controls.update(); } else camera.lookAt(0, ty, 0);
      }
      if (clock.t >= clock.total) { clock.playing = false; onTime(clock.t); onEnd(); }
    }
    if (clock.t !== shown.current && c.elapsedTime - last.current > 0.1) { last.current = c.elapsedTime; shown.current = clock.t; onTime(clock.t); }
  });
  return null;
}
