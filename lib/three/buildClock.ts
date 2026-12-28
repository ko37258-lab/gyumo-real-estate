// 3D 빌드 재생 상태 — 매 프레임 바뀌므로 React 상태가 아니라 하나의 객체로 나눠 쓴다.
export interface BuildClock {
  /** 지금 시각(단계 단위). total 이면 완성 */
  t: number;
  total: number;
  /** 한 단계에 걸리는 초 */
  per: number;
  playing: boolean;
  /** 짓기 전에 위에서 본 지도를 보여 주다가 기울이는 남은 초(실제 필지가 있을 때만) */
  intro: number;
  /** 땅 둘레 지도가 다 떴는가 — 뜰 때까지 첫 장면을 붙잡아 둔다 */
  mapReady: boolean;
  /** 재생 중 카메라가 저절로 움직이는가 — 손으로 돌리면 꺼진다 */
  cine: boolean;
  /** 땅 위 건물을 들어 올려 지하를 보는가 */
  open: boolean;
  /** 영상 비율(가로/세로) — 저장할 때 잘리지 않게 카메라 거리를 맞춘다 */
  crop: number | null;
  /** 실사 밑그림을 찍는 한 프레임 */
  snap: boolean;
  wake: () => void;
  set: (patch: Partial<Omit<BuildClock, "set">>) => void;
}
export function newClock(): BuildClock {
  const c: BuildClock = { t: 0, total: 1, per: 0.6, playing: false, intro: 0, mapReady: false, cine: true, open: false, crop: null, snap: false, wake: () => {}, set: (patch) => { Object.assign(c, patch); } };
  return c;
}
/** 위에서 본 지도 → 비스듬히 기울이기까지 걸리는 초. 뒤쪽 TILT_S 초 동안 기운다 */
export const INTRO_S = 4.2;
export const TILT_S = 2.4;
/** 지도가 오지 않아도 이만큼만 기다린다 */
export const MAP_WAIT_S = 6;
/** 전체가 10~22초에 들어오게 한 단계 시간을 정한다 */
export const secondsPerStep = (total: number) => Math.min(22, Math.max(10, total * 0.75)) / Math.max(1, total);
