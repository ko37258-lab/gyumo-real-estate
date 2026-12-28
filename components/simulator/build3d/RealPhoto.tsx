"use client";

// 3D 화면을 실사 사진으로 — 먼저 묻고, 본인 API 키로 만들고, 보고서에 싣는다
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { buildRealPhotoPrompt, nearestAspect, REAL_PHOTO_PRICE, type RealPhotoSpec } from "@/lib/ai/realPhoto";
import { saveGeminiKey, useGeminiKey } from "@/lib/ai/keys";
import { useBuildingSig, useRealPhotoStore } from "@/store/realphoto";
import { useSimulatorStore } from "@/store/simulator";

const btn = "h-10 rounded-md border border-border bg-card px-3 text-[13px] font-bold whitespace-nowrap disabled:opacity-50";
const main = "h-10 rounded-md bg-[var(--info)] px-4 text-[13px] font-bold whitespace-nowrap text-[var(--info-foreground)] disabled:opacity-50";

export function RealPhotoButton({ className, disabled, spec, title, prepare }: {
  className: string; disabled: boolean; spec: RealPhotoSpec; title: string;
  /** 완성된 모습으로 맞추고(짓는 중·지하 열어보기 상태 정리), 찍기까지 기다릴 ms 를 준다 */
  prepare: () => number;
}) {
  const [shot, setShot] = useState<{ src: string; aspect: string } | null>(null);
  const [draft, setDraft] = useState("");
  const key = useGeminiKey();
  const busy = useRealPhotoStore((s) => Boolean(s.busySince));

  const ask = () => {
    const wait = prepare();
    // 완성된 모습이 한 번 그려진 다음 지금 보는 각도 그대로 찍는다
    setTimeout(() => {
      const src = useSimulatorStore.getState().capture3D?.("now");
      if (!src) return;
      const im = new Image();
      im.onload = () => setShot({ src, aspect: nearestAspect(im.naturalWidth, im.naturalHeight).name });
      im.src = src;
    }, wait);
  };
  const go = () => {
    const k = key || draft.trim();
    if (!shot || !k) return;
    if (!key) saveGeminiKey(k);
    setDraft("");
    void useRealPhotoStore.getState().start({ key: k, image: shot.src, aspect: shot.aspect, prompt: buildRealPhotoPrompt(spec), title });
    setShot(null);
  };

  return (
    <>
      <button type="button" disabled={disabled || busy} className={className} onClick={ask}>{busy ? "실사 만드는 중" : "실사로 바꾸기"}</button>
      <Dialog open={Boolean(shot)} onOpenChange={(o) => { if (!o) setShot(null); }}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto break-keep">
          <DialogHeader>
            <DialogTitle>API 키로 실사화하시겠습니까?</DialogTitle>
            <DialogDescription>지금 보는 이 각도 그대로 실제 사진처럼 바꿉니다. 만든 사진은 보고서에도 들어갑니다.</DialogDescription>
          </DialogHeader>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shot && <img src={shot.src} alt="실사로 바꿀 3D 화면" className="max-h-[38dvh] w-full rounded-md border border-border object-contain" />}
          <ul className="list-disc space-y-1 pl-4 text-[13px] leading-relaxed">
            <li><b>내 제미나이 키</b>로 만들고, 1장에 <b>{REAL_PHOTO_PRICE}</b>가 내 구글 계정으로 청구됩니다.</li>
            <li>그림 만들기는 무료 사용량이 없어, 구글에 결제 등록이 된 키여야 합니다.</li>
            <li>위 그림이 구글로 전송됩니다. 주소는 보내지 않습니다.</li>
          </ul>
          {!key && (
            <div className="rounded-md bg-secondary/60 p-3">
              <label htmlFor="real-photo-key" className="text-[13px] font-bold">제미나이 API 키</label>
              <Input id="real-photo-key" type="password" autoComplete="off" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="발급받은 키를 붙여넣으세요" className="mt-1.5 h-10 bg-card" />
              <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
                이 브라우저에만 저장됩니다. 키가 없으면 <a className="font-bold underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer noopener">구글에서 키 발급받기</a>
              </p>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className={btn} onClick={() => setShot(null)}>취소</button>
            <button type="button" className={main} disabled={!key && !draft.trim()} onClick={go}>실사화하기</button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Elapsed({ since }: { since: number }) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSec(Math.round((Date.now() - since) / 1000)), 1000);
    return () => clearInterval(id);
  }, [since]);
  return <span className="tabular-nums">{sec}초</span>;
}

/** 3D 화면 아래에 나오는 진행 상황과 결과 */
export function RealPhotoCard() {
  const { photo, busySince, error, inReport, setInReport, clear } = useRealPhotoStore();
  const sig = useBuildingSig();
  if (!photo && !busySince && !error) return null;
  const fresh = photo?.sig === sig;
  return (
    <div className="border-t border-border p-2.5 break-keep">
      {busySince && (
        <div role="status" className="rounded-md bg-[var(--info-bg)] px-3 py-2.5 text-[13px] font-semibold">
          실사 사진을 만들고 있습니다 · <Elapsed since={busySince} />
          <div className="text-[12px] font-normal text-muted-foreground">다른 탭을 봐도 계속 만들어집니다. 새로고침하거나 창을 닫으면 결과를 받을 수 없습니다.</div>
        </div>
      )}
      {error && !busySince && <div role="alert" className="rounded-md border border-destructive/40 px-3 py-2.5 text-[13px] text-destructive">{error}</div>}
      {photo && (
        <figure className={busySince || error ? "mt-2.5" : ""}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.src} alt={`${photo.title} 실사 예상 이미지`} className="max-h-[640px] w-full rounded-md bg-secondary object-contain" />
          <figcaption className="mt-2 flex flex-wrap items-center gap-2">
            {fresh ? (
              <label className="flex h-10 cursor-pointer items-center gap-2 text-[13px] font-bold">
                <input type="checkbox" checked={inReport} onChange={(e) => setInReport(e.target.checked)} className="size-4 accent-[var(--info)]" />보고서에 넣기
              </label>
            ) : (
              <span className="text-[12.5px] font-semibold text-destructive">건물 조건이 바뀌어 이 사진은 보고서에 넣지 않습니다. 다시 만들어 주세요.</span>
            )}
            <span className="hidden flex-1 sm:block" />
            <a className={`${btn} inline-flex items-center`} href={photo.src} download={`실사_${photo.title.replace(/[\\/:*?"<>|\s]+/g, "_")}.jpg`}>사진 저장</a>
            <button type="button" className={btn} onClick={clear}>지우기</button>
          </figcaption>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">AI가 그린 예상 이미지입니다. 층수·면적·높이는 규모검토 계산값을 보시고, 마감과 주변 모습은 실제와 다를 수 있습니다.</p>
        </figure>
      )}
    </div>
  );
}

/** 보고서 창에서 실사 사진이 들어가는지 알려 준다 */
export function RealPhotoReportNote() {
  const { photo, inReport, setInReport, busySince } = useRealPhotoStore();
  const fresh = photo?.sig === useBuildingSig();
  if (photo && fresh) {
    return (
      <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold break-keep">
        <input type="checkbox" checked={inReport} onChange={(e) => setInReport(e.target.checked)} className="size-4 accent-[#993C1D]" />실사 사진 넣기 (AI 예상 이미지)
      </label>
    );
  }
  return (
    <p className="text-[11.5px] leading-relaxed text-muted-foreground break-keep">
      {busySince ? "실사 사진을 만들고 있습니다. 다 만든 뒤 보고서를 만들면 함께 들어갑니다."
        : photo ? "건물 조건이 바뀌어 전에 만든 실사 사진은 들어가지 않습니다."
        : "실사 사진도 넣으려면 규모 검토의 3D 빌드에서 「실사로 바꾸기」로 먼저 만들어 주세요."}
    </p>
  );
}
