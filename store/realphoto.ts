"use client";

// 실사 사진 — 값이 드는 일이라 탭을 옮겨도 결과를 잃지 않게 화면이 아니라 여기서 만든다.
import { create } from "zustand";
import { finishRealPhoto, requestRealPhoto } from "@/lib/ai/realPhoto";
import { planFromState } from "@/lib/plan/usePlan";
import { useSimulatorStore } from "@/store/simulator";

const KEY = "gyumo_real_photo";
interface Photo { src: string; sig: string; title: string }

/** 어떤 땅·건물의 사진인가 — 조건이 바뀌면 옛 사진이 보고서에 섞이지 않게 견준다 */
export function buildingSig(s: ReturnType<typeof useSimulatorStore.getState>): string {
  const p = planFromState(s);
  return [s.address, s.parkingUsage, s.buildForm, Math.round(p.lotSqm * 10), Math.round(p.footprintSqm * 10), p.floors.length, p.heightM.toFixed(1)].join("|");
}
export const useBuildingSig = () => useSimulatorStore(buildingSig);

function load(): Photo | null {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(sessionStorage.getItem(KEY) || "null") as Photo | null; } catch { return null; }
}
function keep(p: Photo | null) {
  try { if (p) sessionStorage.setItem(KEY, JSON.stringify(p)); else sessionStorage.removeItem(KEY); } catch { /* 저장 공간이 모자라면 이 화면에서만 */ }
}

interface RealPhotoState {
  photo: Photo | null;
  busySince: number | null;
  error: string;
  inReport: boolean;
  setInReport: (v: boolean) => void;
  clear: () => void;
  start: (job: { key: string; image: string; aspect: string; prompt: string; title: string }) => Promise<void>;
}

export const useRealPhotoStore = create<RealPhotoState>()((set, get) => ({
  photo: load(),
  busySince: null,
  error: "",
  inReport: true,
  setInReport: (v) => set({ inReport: v }),
  clear: () => { keep(null); set({ photo: null, error: "" }); },
  start: async ({ title, ...job }) => {
    if (get().busySince) return;
    const sig = buildingSig(useSimulatorStore.getState());
    set({ busySince: Date.now(), error: "" });
    try {
      const photo = { src: await finishRealPhoto(await requestRealPhoto(job)), sig, title };
      keep(photo);
      set({ photo, inReport: true });
    } catch (e) {
      set({ error: e instanceof Error ? e.message : "실사 사진을 만들지 못했습니다." });
    } finally {
      set({ busySince: null });
    }
  },
}));

/** 보고서에 실을 사진 — 넣기로 했고 지금 건물과 같은 사진일 때만 */
export function realPhotoForReport(): string | undefined {
  const { photo, inReport } = useRealPhotoStore.getState();
  return photo && inReport && photo.sig === buildingSig(useSimulatorStore.getState()) ? photo.src : undefined;
}
