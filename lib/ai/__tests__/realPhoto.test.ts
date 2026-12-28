import { describe, expect, it } from "vitest";
import { buildRealPhotoPrompt, nearestAspect, pickImage, realPhotoError } from "@/lib/ai/realPhoto";
import { BUILD_STYLES } from "@/lib/three/buildStyles";
import { buildingSig, realPhotoForReport, useRealPhotoStore } from "@/store/realphoto";
import { useSimulatorStore } from "@/store/simulator";

describe("실사 사진", () => {
  it("층수·높이를 그대로 지키라고 적고 주소는 보내지 않는다", () => {
    const p = buildRealPhotoPrompt({ usage: "업무시설", look: BUILD_STYLES.office[0], floors: 14, heightM: 49 });
    expect(p).toContain("exactly 14 storeys");
    expect(p).toContain("49.0 m");
  });
  it("화면 비율에 가까운 비율을 고른다", () => {
    expect(nearestAspect(900, 560).name).toBe("3:2");
    expect(nearestAspect(355, 420).name).toMatch(/1:1|3:4/);
  });
  it("초안(thought)은 건너뛰고 완성 그림을 꺼낸다", () => {
    const part = (data: string, thought?: boolean) => ({ thought, inlineData: { mimeType: "image/png", data } });
    expect(pickImage({ candidates: [{ content: { parts: [part("AA", true), part("BB")] } }] })).toBe("data:image/png;base64,BB");
    expect(pickImage({ candidates: [{ finishReason: "NO_IMAGE" }] })).toBeNull();
  });
  it("오류를 할 일로 바꾼다", () => {
    expect(realPhotoError(400, { error: { details: [{ reason: "API_KEY_INVALID" }] } })).toContain("키가 맞지 않");
    expect(realPhotoError(429, {})).toContain("결제 등록");
  });
  it("건물 조건이 바뀌거나 빼기로 하면 보고서에 싣지 않는다", () => {
    const sig = buildingSig(useSimulatorStore.getState());
    useRealPhotoStore.setState({ photo: { src: "X", sig, title: "t" }, inReport: true });
    expect(realPhotoForReport()).toBe("X");
    useRealPhotoStore.setState({ inReport: false });
    expect(realPhotoForReport()).toBeUndefined();
    useRealPhotoStore.setState({ inReport: true });
    useSimulatorStore.setState({ address: "다른 땅 1" });
    expect(realPhotoForReport()).toBeUndefined();
  });
});
