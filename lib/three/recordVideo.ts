// 🎥 3D 화면을 영상 파일로 — 화면을 비율에 맞춰 자르고 글씨를 얹어 녹화한다. 이 기기에서만 만들고 어디에도 보내지 않는다.
export interface VideoCaption { top: string; sub: string; step: string; detail: string }

export const canRecord = () => typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement !== "undefined" && "captureStream" in HTMLCanvasElement.prototype;

export function recordCanvas(src: HTMLCanvasElement, tall: boolean, caption: () => VideoCaption) {
  const W = tall ? 1080 : 1920, H = tall ? 1920 : 1080;
  const out = document.createElement("canvas"); out.width = W; out.height = H;
  const g = out.getContext("2d")!;
  const font = (px: number, w = 700) => `${w} ${px}px "Noto Sans KR", "Pretendard", sans-serif`;
  const fit = (text: string, px: number, max: number, w = 700) => { let p = px; g.font = font(p, w); while (p > 18 && g.measureText(text).width > max) { p -= 2; g.font = font(p, w); } };
  let raf = 0;
  const draw = () => {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#cfe3f5"); sky.addColorStop(1, "#f5f3ee");
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const k = Math.max(W / src.width, H / src.height), sw = W / k, sh = H / k;
    g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, W, H);
    const c = caption(), pad = 60;
    const shade = (y: number, h: number, up: boolean) => { const s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(up ? 0 : 1, "rgba(10,14,18,.72)"); s.addColorStop(up ? 1 : 0, "rgba(10,14,18,0)"); g.fillStyle = s; g.fillRect(0, y, W, h); };
    shade(0, 260, true); shade(H - 330, 330, false);
    g.textBaseline = "alphabetic"; g.fillStyle = "#fff";
    fit(c.top, 54, W - pad * 2); g.fillText(c.top, pad, 96);
    g.fillStyle = "#ffd98a"; fit(c.sub, 38, W - pad * 2); g.fillText(c.sub, pad, 154);
    g.fillStyle = "#fff"; fit(c.step, 84, W - pad * 2, 900); g.fillText(c.step, pad, H - 170);
    fit(c.detail, 38, W - pad * 2, 500); g.fillText(c.detail, pad, H - 112);
    g.fillStyle = "rgba(255,255,255,.75)"; fit("규모검토 예시 그림입니다. 실제 설계·허가와 다를 수 있습니다. 위성사진: 브이월드", 24, W - pad * 2, 400);
    g.fillText("규모검토 예시 그림입니다. 실제 설계·허가와 다를 수 있습니다. 위성사진: 브이월드", pad, H - 52);
    raf = requestAnimationFrame(draw);
  };
  draw();
  const type = ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
  const rec = new MediaRecorder(out.captureStream(30), { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 12_000_000 });
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  rec.start(1000);
  return {
    stop: () => new Promise<{ blob: Blob; ext: string }>((res) => {
      rec.onstop = () => { cancelAnimationFrame(raf); const mime = rec.mimeType || type || "video/webm"; res({ blob: new Blob(parts, { type: mime }), ext: mime.includes("mp4") ? "mp4" : "webm" }); };
      rec.stop();
    }),
  };
}
