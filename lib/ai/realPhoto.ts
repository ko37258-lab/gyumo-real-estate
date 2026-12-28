// 3D 빌드 화면을 실사 사진처럼 바꾸기 — 회원 본인 제미나이 키로 브라우저에서 바로 부른다(우리 서버는 키도 그림도 보지 않는다).
import type { BuildLook } from "@/lib/three/buildStyles";

export const REAL_PHOTO_MODEL = "gemini-nano-banana-3";
/** 2K 그림 1장 값 — 구글 가격표 2026-12-29 확인. 그림에는 무료 사용량이 없다 */
export const REAL_PHOTO_PRICE = "약 0.05달러";
export const REAL_PHOTO_LABEL = "AI가 그린 예상 이미지 · 실제와 다를 수 있음";

const ASPECTS: [string, number][] = [["16:9", 16 / 9], ["3:2", 3 / 2], ["4:3", 4 / 3], ["1:1", 1], ["3:4", 3 / 4]];
/** 화면 비율에 가장 가까운, 모델이 받는 비율 */
export function nearestAspect(w: number, h: number): { name: string; ratio: number } {
  const r = Math.log(Math.max(1, w) / Math.max(1, h));
  const [name, ratio] = ASPECTS.reduce((a, b) => (Math.abs(Math.log(b[1]) - r) < Math.abs(Math.log(a[1]) - r) ? b : a));
  return { name, ratio };
}

export interface RealPhotoSpec { usage: string; look: BuildLook; floors: number; heightM: number }

export function buildRealPhotoPrompt({ usage, look, floors, heightM }: RealPhotoSpec): string {
  return [
    "Turn this 3D massing render into one photorealistic architectural photograph taken in South Korea.",
    `The main subject is the finished building inside the lot: ${usage}, exactly ${floors} storeys above ground, ${heightM.toFixed(1)} m tall. Design: ${look.name} — ${look.desc}. Wall colour ${look.wall}, glass ${look.glass}, trim ${look.trim}.`,
    "KEEP EXACTLY: the camera position and framing, the building's outline and proportions, the number of storeys, setbacks and terraces, its position on the lot, and the layout of windows and balconies. Do not add or remove floors.",
    "Plain grey or white boxes around it are existing neighbouring buildings: keep their position, size and height, and render them as ordinary Korean city buildings with realistic facades.",
    "The flat map or aerial picture on the ground is only a guide: replace it with real asphalt roads, sidewalks, parked cars and small trees in the same places. Do not reproduce map colours, icons or lettering.",
    "Natural daylight, clear sky, realistic glass reflections, soft shadows, sharp focus, professional real-estate photography.",
    "No text, letters, numbers, signs, logos, watermarks, dimension lines or outlines anywhere in the picture.",
  ].join("\n");
}

interface GenResponse {
  error?: { code?: number; message?: string; status?: string; details?: { reason?: string }[] };
  promptFeedback?: { blockReason?: string };
  candidates?: { finishReason?: string; content?: { parts?: { thought?: boolean; inlineData?: { mimeType?: string; data?: string } }[] } }[];
}

/** 구글 오류를 회원이 할 일로 바꾼다 */
export function realPhotoError(status: number, body: GenResponse): string {
  const e = body.error;
  if (status === 401 || e?.details?.some((d) => d.reason === "API_KEY_INVALID")) return "API 키가 맞지 않습니다. 키를 다시 확인해 주세요.";
  if (status === 429) return "이 키의 사용량을 넘었습니다. 그림 만들기는 무료 사용량이 없어 구글 AI 스튜디오에서 결제 등록이 필요합니다. 이미 등록했다면 잠시 뒤 다시 해 주세요.";
  if (status === 403) return "이 키로는 그림 모델을 쓸 수 없습니다. 구글 AI 스튜디오에서 키 권한과 결제 등록을 확인해 주세요.";
  if (e?.status === "FAILED_PRECONDITION") return "구글 AI 스튜디오에서 이 키의 결제 등록을 확인해 주세요.";
  if (status >= 500) return "구글 서버가 잠시 붐빕니다. 조금 뒤 다시 해 주세요.";
  return `실사 사진을 만들지 못했습니다 (구글 응답 ${status}).`;
}

/** 응답에서 완성된 그림을 꺼낸다(생각하는 중에 그린 초안은 건너뛴다) */
export function pickImage(body: GenResponse): string | null {
  const imgs = (body.candidates?.[0]?.content?.parts ?? []).filter((p) => p.inlineData?.data && !p.thought);
  const last = imgs[imgs.length - 1]?.inlineData;
  return last ? `data:${last.mimeType || "image/png"};base64,${last.data}` : null;
}

export async function requestRealPhoto(opts: { key: string; image: string; aspect: string; prompt: string }): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${REAL_PHOTO_MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": opts.key },
      signal: AbortSignal.timeout(180_000),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: opts.prompt }, { inlineData: { mimeType: "image/jpeg", data: opts.image.split(",")[1] } }] }],
        generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: opts.aspect, imageSize: "2K" } },
      }),
    });
  } catch (e) {
    throw new Error(e instanceof DOMException && e.name === "TimeoutError" ? "3분이 지나도 그림이 오지 않았습니다. 다시 해 주세요." : "구글에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.");
  }
  const body = (await res.json().catch(() => ({}))) as GenResponse;
  if (!res.ok) throw new Error(realPhotoError(res.status, body));
  const img = pickImage(body);
  if (!img) throw new Error("구글이 그림을 돌려주지 않았습니다. 각도를 조금 바꿔 다시 해 주세요.");
  return img;
}

/** 보고서에 넣기 좋은 크기로 줄이고, AI 그림이라는 표시를 사진 안에 남긴다 */
export async function finishRealPhoto(src: string): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  const g = c.getContext("2d");
  if (!g) return src;
  g.drawImage(img, 0, 0, c.width, c.height);
  const fs = Math.max(14, Math.round(c.width * 0.017));
  g.font = `600 ${fs}px Pretendard, "Malgun Gothic", sans-serif`;
  const w = g.measureText(REAL_PHOTO_LABEL).width + fs * 1.4;
  g.fillStyle = "rgba(0,0,0,.55)";
  g.fillRect(c.width - w, c.height - fs * 2, w, fs * 2);
  g.fillStyle = "#fff";
  g.textBaseline = "middle";
  g.fillText(REAL_PHOTO_LABEL, c.width - w + fs * 0.7, c.height - fs);
  return c.toDataURL("image/jpeg", 0.88);
}
