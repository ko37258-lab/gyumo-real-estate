import { Font } from "@react-pdf/renderer";

let registered = false;

export function ensurePdfFonts() {
  if (registered) return;
  // ⚠ otf 를 쓴다. woff 는 글자를 꺼낼 때마다 압축을 다시 풀어 같은 글을 그리는 데
  //   otf 1.4초 : woff 69초였다(2026-12-29 실측) — 보고서 생성이 1~2분 걸리던 원인.
  Font.register({
    family: "Pretendard",
    fonts: [
      {
        src: "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/public/static/Pretendard-Regular.otf",
        fontWeight: 400,
      },
      {
        src: "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/public/static/Pretendard-Medium.otf",
        fontWeight: 500,
      },
      {
        src: "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/public/static/Pretendard-Bold.otf",
        fontWeight: 700,
      },
    ],
  });
  // 한글 단어 분리 비활성화 — 자동 줄바꿈 시 자모 깨짐 방지.
  Font.registerHyphenationCallback((word) => [word]);
  registered = true;
}
