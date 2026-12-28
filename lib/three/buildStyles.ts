// 용도군마다 추천하는 스타일 3가지 — 모양(form)과 마감. 층수·면적·높이는 셋 다 같다.
import type { FacadeStyle, UseGroup } from "@/lib/building-use";
import type { FormKey } from "@/lib/three/buildModel";

export interface BuildLook { form: FormKey; name: string; desc: string; wall: string; glass: string; trim: string; facade: FacadeStyle; balcony?: boolean }

export const BUILD_STYLES: Record<UseGroup, [BuildLook, BuildLook, BuildLook]> = {
  residential: [
    { form: "basic", name: "반듯한 벽돌", desc: "네모반듯해 방 배치가 쉬운 모양", wall: "#b9694c", glass: "#7f9fb3", trim: "#efe6d8", facade: "punched", balcony: true },
    { form: "curve", name: "둥근 모서리", desc: "모서리를 굴려 부드러운 띠창 모양", wall: "#f2eee6", glass: "#86aabd", trim: "#d8c8ac", facade: "band" },
    { form: "step", name: "엇갈린 테라스", desc: "몇 층씩 엇갈려 입체감이 큰 모양", wall: "#d9d3c7", glass: "#6f8fa3", trim: "#8a6a4c", facade: "punched", balcony: true },
  ],
  office: [
    { form: "basic", name: "유리 커튼월", desc: "면이 반듯한 유리 오피스", wall: "#4b5b68", glass: "#8fc1dc", trim: "#dfe6ea", facade: "grid" },
    { form: "curve", name: "곡면 띠창", desc: "모서리를 굴리고 창을 띠처럼 두른 모양", wall: "#f1f1ee", glass: "#5f93b1", trim: "#cfd6da", facade: "band" },
    { form: "step", name: "엇갈린 상자", desc: "상자를 어긋나게 쌓은 듯한 모양", wall: "#8b8f92", glass: "#a7cfe2", trim: "#3d4448", facade: "grid" },
  ],
  retail: [
    { form: "basic", name: "쇼윈도 상가", desc: "1층은 통유리, 위층은 반듯한 창", wall: "#e9dfcf", glass: "#8fb8c9", trim: "#a9744f", facade: "storefront" },
    { form: "curve", name: "둥근 코너 상가", desc: "모서리를 굴려 길에서 잘 보이는 모양", wall: "#f4efe6", glass: "#7ba9bd", trim: "#c98a4b", facade: "band" },
    { form: "step", name: "엇갈린 상자 상가", desc: "층을 엇갈려 눈에 띄는 모양", wall: "#5b5550", glass: "#a9cddb", trim: "#d9a765", facade: "grid" },
  ],
  lodging: [
    { form: "basic", name: "반듯한 객실", desc: "창이 고르게 놓인 반듯한 모양", wall: "#e6ddcf", glass: "#7d9fb0", trim: "#8d6d4a", facade: "punched" },
    { form: "curve", name: "곡면 띠창", desc: "모서리를 굴리고 창을 길게 두른 모양", wall: "#f5f1ea", glass: "#6c9ab0", trim: "#c4a878", facade: "band" },
    { form: "step", name: "엇갈린 테라스", desc: "몇 층씩 엇갈려 발코니가 돋보이는 모양", wall: "#a5846a", glass: "#8fb3c2", trim: "#f0e8da", facade: "punched", balcony: true },
  ],
  civic: [
    { form: "basic", name: "단정한 석재", desc: "돌 마감에 가로 창을 낸 단정한 모양", wall: "#ded8cb", glass: "#7fa5b8", trim: "#a39b8b", facade: "storefront" },
    { form: "curve", name: "부드러운 곡면", desc: "모서리를 굴린 밝은 모양", wall: "#f6f4ef", glass: "#74a4b8", trim: "#b9c9c4", facade: "band" },
    { form: "step", name: "엇갈린 상자", desc: "상자를 어긋나게 쌓은 듯한 모양", wall: "#c9b79f", glass: "#96bccb", trim: "#6d6256", facade: "grid" },
  ],
  industrial: [
    { form: "basic", name: "반듯한 패널", desc: "판재 벽에 높은 창을 낸 기본 모양", wall: "#cfd4d6", glass: "#8aa7b4", trim: "#6b7a80", facade: "sparse" },
    { form: "curve", name: "둥근 띠창", desc: "모서리를 굴리고 사무동처럼 창을 두른 모양", wall: "#eceeee", glass: "#7da2b3", trim: "#d08a3e", facade: "band" },
    { form: "step", name: "엇갈린 유리", desc: "지식산업센터처럼 유리를 많이 쓴 모양", wall: "#6f7a80", glass: "#a2c6d5", trim: "#e0b04c", facade: "grid" },
  ],
};
