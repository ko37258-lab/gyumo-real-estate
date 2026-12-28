// 규모 검토 화면에서 주소를 넣으면 ① 지번 조회를 거쳐 다시 돌아와 실제 땅 위에 그린다.
// 로그인하러 갔다 와도 이어지게 이 탭의 저장소에 표시를 남긴다.
import { activateTabByText } from "@/lib/report/capture3d";

const KEY = "gyumo_draw_on_land";
const get = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
const put = (v: string | null) => { try { if (v) sessionStorage.setItem(KEY, v); else sessionStorage.removeItem(KEY); } catch { /* 저장이 막힌 창 */ } };

/** 주소를 들고 ① 탭으로 — LandLookup 이 ?address= 를 읽어 조회한다 */
export function startDrawOnLand(address: string) {
  put("go");
  window.history.replaceState(window.history.state, "", `${window.location.pathname}?address=${encodeURIComponent(address)}`);
  activateTabByText(["토지가치분석"]);
}
export const isDrawPending = () => get() === "go";
export const cancelDraw = () => put(null);
/** 조회가 끝나면 규모 검토로 되돌아간다 */
export function finishDrawOnLand() {
  if (!isDrawPending()) return;
  put("back");
  activateTabByText(["규모 검토"]);
}
/** 돌아온 직후 한 번만 참 */
export function takeDrawReturn() {
  if (get() !== "back") return false;
  put(null);
  return true;
}
