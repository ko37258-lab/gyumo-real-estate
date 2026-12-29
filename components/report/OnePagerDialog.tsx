"use client";

// 한장 보고서(A4 가로 1장) — 간단 보고용. 작성자 인적사항을 넣고 인쇄/저장한다. (2026-09-21)
//
// 본 보고서(ReportDialog)와의 차이:
//  - AI 분석 없음. 지금 화면 값(buildReportInputs = computePlan 단일 계산원)만 그대로 1장에 담는다.
//  - 작성자 인적사항은 브라우저에 저장(lib/report/reporter) — 사람마다 자기 이름으로 출력.

import { todayYmd } from "@/lib/calc/sunlight";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FileTextIcon,
  Loader2Icon,
  PrinterIcon,
  DownloadIcon,
  AlertTriangleIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildReportInputs } from "@/lib/report/buildInput";
import {
  captureReportImages,
  describeCaptureFailure,
  type ImageCaptureResult,
} from "@/lib/report/captureImages";
import { RealPhotoReportNote } from "@/components/simulator/build3d/RealPhoto";
import { realPhotoForReport } from "@/store/realphoto";
import { warmUpPdfWorker, generateOnePagerInWorker } from "@/lib/pdf/pdfWorkerClient";
import { getBrandConfig } from "@/lib/branding/storage";
import {
  getReporterProfile,
  hasReporterInfo,
  saveReporterProfile,
  type ReporterProfile,
} from "@/lib/report/reporter";
import type { ReportInputs } from "@/lib/ai/types";
import { useSimulatorStore } from "@/store/simulator";

type Status = "idle" | "building" | "image-warning" | "ready" | "error";

const FIELDS: Array<{ key: keyof ReporterProfile; label: string; placeholder: string }> = [
  { key: "officeName", label: "상호 (사무소·회사)", placeholder: "미스터홈즈부동산 부동산중개" },
  { key: "officeBranch", label: "소속·지점", placeholder: "둔촌동역센터" },
  { key: "titles", label: "직함·자격", placeholder: "대표 / 공인중개사 / 토지분석사" },
  { key: "name", label: "이름", placeholder: "홍길동" },
  { key: "phone", label: "연락처", placeholder: "010-0000-0000" },
  { key: "email", label: "이메일", placeholder: "name@example.com" },
  { key: "regNo", label: "등록번호·사업자번호", placeholder: "제11710-2026-00000호" },
  { key: "officeAddress", label: "사무소 주소", placeholder: "서울 강동구 ○○로 00, 0층" },
];

export function OnePagerDialog() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [reporter, setReporter] = useState<ReporterProfile>(() => getReporterProfile());
  const [headline, setHeadline] = useState("");
  const [comment, setComment] = useState("");
  const [withImages, setWithImages] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageWarningMsg, setImageWarningMsg] = useState("");
  const blobRef = useRef<Blob | null>(null);
  const busyRef = useRef(false);

  // 위치도는 지번 조회(실형상 확인) 전엔 만들 수 없다 — 체크박스 단계에서 미리 안내해
  // "체크했는데 왜 안 들어가지"를 없앤다. 지번 조회가 다이얼로그가 열린 동안 일어나는
  // 경우는 거의 없지만, 그래도 최신 상태를 반영하도록 store를 구독한다.
  const locationMapReady = useSimulatorStore(
    (s) => Boolean(s.parcelShape?.ringLonLat && s.parcelShape.ringLonLat.length >= 3),
  );

  useEffect(() => {
    warmUpPdfWorker();
  }, []);

  // 창을 닫을 때 미리보기 URL 해제 (열려 있는 동안은 iframe이 참조 중)
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const fileName = useMemo(() => {
    const d = todayYmd().replace(/-/g, "");
    return `규모검토_한장보고서_${d}.pdf`;
  }, []);

  const set = <K extends keyof ReporterProfile>(k: K, v: ReporterProfile[K]) =>
    setReporter((p) => ({ ...p, [k]: v }));

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) setReporter(getReporterProfile());
    if (!next) {
      // 창을 닫으면 미리보기 폐기 — 다음에 열면 최신 화면 값으로 다시 만든다
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      blobRef.current = null;
      setImageWarningMsg("");
      setStatus("idle");
    }
  }

  /** 입력 데이터 + (있으면) 캡쳐 이미지로 실제 PDF를 만든다. 캡쳐 성공/실패와 무관하게 호출. */
  async function finishBuild(cap: ImageCaptureResult | null) {
    setStatus("building");
    try {
      const base = buildReportInputs();
      const input: ReportInputs = {
        ...base,
        locationMap: cap?.locationMap ?? undefined,
        visualization3D: cap?.visualization3D?.iso,
        realPhoto: cap ? realPhotoForReport() : undefined,
      };
      const blob = await buildBlob(input);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      blobRef.current = blob;
      setPreviewUrl(URL.createObjectURL(blob));
      setStatus("ready");
    } catch (err) {
      console.error("[한장 보고서] 생성 실패:", err);
      setErrorMsg(err instanceof Error ? err.message : "알 수 없는 오류");
      setStatus("error");
    }
  }

  /** 체크박스가 켜져 있으면 이미지를 먼저 시도 — 실패가 있으면(가능한 경우만) 조용히 넘기지 않고
   *  "다시 시도/이미지 없이 계속"을 먼저 물어본 뒤에만 PDF를 만든다. */
  async function runCaptureAndBuild() {
    setStatus("building");
    setErrorMsg("");
    try {
      // 입력한 인적사항은 이 시점에 브라우저에 저장 — 다음에 열면 그대로 채워져 있다
      saveReporterProfile(reporter);

      if (!withImages) {
        await finishBuild(null);
        return;
      }
      const cap = await captureReportImages({ want3D: true, wantLocation: true });
      const warn = describeCaptureFailure(cap);
      if (warn) {
        setImageWarningMsg(warn);
        setStatus("image-warning");
        return;
      }
      await finishBuild(cap);
    } catch (err) {
      console.error("[한장 보고서] 이미지 캡쳐/생성 실패:", err);
      setErrorMsg(err instanceof Error ? err.message : "알 수 없는 오류");
      setStatus("error");
    }
  }

  function handleBuild() {
    if (busyRef.current) return;
    busyRef.current = true;
    runCaptureAndBuild().finally(() => {
      busyRef.current = false;
    });
  }

  function handleRetryImages() {
    if (busyRef.current) return;
    busyRef.current = true;
    runCaptureAndBuild().finally(() => {
      busyRef.current = false;
    });
  }

  function handleContinueWithoutImages() {
    if (busyRef.current) return;
    busyRef.current = true;
    // 버튼 문구("이미지 없이 계속")대로 — 부분적으로 성공한 캡쳐가 있어도 전부 빼고 만든다.
    finishBuild(null).finally(() => {
      busyRef.current = false;
    });
  }

  /** 워커 우선, 실패 시 메인스레드 폴백 (본 보고서와 같은 패턴) */
  async function buildBlob(input: ReportInputs): Promise<Blob> {
    const brand = getBrandConfig();
    try {
      return await generateOnePagerInWorker(input, brand, reporter, { headline, comment });
    } catch (workerErr) {
      console.warn("[한장 보고서] 워커 실패 — 메인스레드 폴백:", workerErr);
      const { pdf } = await import("@react-pdf/renderer");
      const { createOnePagerDocument } = await import("./OnePagerDocument");
      return await pdf(await createOnePagerDocument({ input, brand, reporter, headline, comment })).toBlob();
    }
  }

  function handleDownload() {
    if (!previewUrl) return;
    const a = document.createElement("a");
    a.href = previewUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function handlePrint() {
    if (!previewUrl) return;
    // 새 탭의 PDF 뷰어에서 인쇄 — iframe 자동 print()는 브라우저별로 막히는 경우가 있어
    // 사용자가 직접 인쇄 버튼을 누를 수 있는 이 방식이 가장 안정적이다.
    window.open(previewUrl, "_blank");
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button size="sm" variant="outline" className="gap-1.5">
            <FileTextIcon className="size-4" />
            한장 보고서
          </Button>
        }
      />
      <DialogContent className="sm:max-w-3xl max-h-[92vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>한장 보고서 (A4 가로)</DialogTitle>
          <DialogDescription>
            지금 화면의 검토 값을 A4 가로 1장으로 정리합니다. 아래 인적사항이 보고서 하단에 들어갑니다.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-1 py-2 space-y-4">
          {/* 제목·코멘트 */}
          <section className="space-y-2">
            <div className="space-y-1.5">
              <Label htmlFor="op-headline" className="text-xs">
                상단 제목 <span className="text-muted-foreground">(비우면 주소가 들어갑니다)</span>
              </Label>
              <Input
                id="op-headline"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="예) 강남구 역삼동 825-3, 119평 · 제3종일반주거 신축 검토"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="op-comment" className="text-xs">
                검토 의견 <span className="text-muted-foreground">(선택, 2~3줄)</span>
              </Label>
              <textarea
                id="op-comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                placeholder="예) 일조 적용 시 최상층이 부분층이라 실사용 면적 확인이 필요합니다."
                className="w-full min-w-0 rounded-md border border-border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              />
            </div>
          </section>

          {/* 인적사항 */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-semibold break-keep">작성자 인적사항</h3>
              <span className="text-[11px] text-muted-foreground break-keep">
                이 브라우저에만 저장 · 만들 때 자동 저장됩니다
              </span>
            </div>
            {!hasReporterInfo(reporter) && (
              <p className="text-[11px] text-amber-700 break-keep">
                비워 두면 보고서 하단에 기본 회사 정보만 들어갑니다.
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 [&>*]:min-w-0">
              {FIELDS.map((f) => (
                <div key={f.key} className="space-y-1">
                  <Label htmlFor={`op-${f.key}`} className="text-[11px] text-muted-foreground">
                    {f.label}
                  </Label>
                  <Input
                    id={`op-${f.key}`}
                    value={reporter[f.key]}
                    onChange={(e) => set(f.key, e.target.value)}
                    placeholder={f.placeholder}
                  />
                </div>
              ))}
            </div>
          </section>

          {/* 옵션 */}
          <div className="space-y-1">
            <label className="flex items-center gap-2 text-xs text-muted-foreground break-keep">
              <input
                type="checkbox"
                checked={withImages}
                onChange={(e) => setWithImages(e.target.checked)}
                className="size-4"
              />
              위치도·3D 매스 이미지 넣기 (3D 탭을 잠깐 열어 캡쳐합니다)
            </label>
            {withImages && <div className="pl-6"><RealPhotoReportNote /></div>}
            {withImages && !locationMapReady && (
              <p className="text-[10.5px] text-amber-700 pl-6 break-keep">
                위치도는 지번 조회(실형상 확인) 후에만 포함됩니다 — 지금은 3D 매스만 들어갑니다.
              </p>
            )}
          </div>

          {status === "image-warning" && (
            <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 space-y-2 break-keep">
              <div className="flex items-start gap-1.5 font-medium">
                <AlertTriangleIcon className="size-3.5 mt-0.5 shrink-0" />
                {imageWarningMsg}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={handleRetryImages}>
                  다시 시도
                </Button>
                <Button
                  size="sm"
                  className="h-7 text-[11px] bg-[#993C1D] hover:bg-[#7A2F16]"
                  onClick={handleContinueWithoutImages}
                >
                  이미지 없이 계속
                </Button>
              </div>
            </div>
          )}

          {status === "error" && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive break-keep">
              만들지 못했습니다: {errorMsg}
            </div>
          )}

          {/* 미리보기 */}
          {previewUrl && (
            <div className="rounded-md border border-border overflow-hidden">
              <iframe
                src={previewUrl}
                title="한장 보고서 미리보기"
                className="w-full h-[420px] bg-white"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
          <Button
            onClick={handleBuild}
            disabled={status === "building" || status === "image-warning"}
            className="gap-1.5 bg-[#993C1D] hover:bg-[#7A2F16]"
            size="sm"
          >
            {status === "building" ? (
              <>
                <Loader2Icon className="size-4 animate-spin" />
                만드는 중...
              </>
            ) : (
              <>
                <FileTextIcon className="size-4" />
                {previewUrl ? "다시 만들기" : "만들기"}
              </>
            )}
          </Button>
          <Button onClick={handlePrint} disabled={!previewUrl} variant="outline" size="sm" className="gap-1.5">
            <PrinterIcon className="size-4" />
            인쇄
          </Button>
          <Button onClick={handleDownload} disabled={!previewUrl} variant="outline" size="sm" className="gap-1.5">
            <DownloadIcon className="size-4" />
            PDF 저장
          </Button>
          <span className="text-[11px] text-muted-foreground ml-auto break-keep">
            인쇄 설정에서 <b>가로 방향 · 배율 100%</b>로 하면 1장에 맞습니다.
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
