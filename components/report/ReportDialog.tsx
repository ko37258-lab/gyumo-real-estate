"use client";

import { todayYmd } from "@/lib/calc/sunlight";
import Link from "next/link";
import { Icon } from '@/components/ui/icon'
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckIcon,
  FileTextIcon,
  Loader2Icon,
  PrinterIcon,
  RefreshCcwIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  analyzeReport,
  fetchServerKeys,
  type ServerKeyStatus,
} from "@/lib/ai/analyze";
import { formatEok } from "@/lib/calc/cost";
import {
  getActiveProvider,
  getClaudeKey,
  getGeminiKey,
  maskKey,
  useActiveProvider,
  type AIProvider,
} from "@/lib/ai/keys";
import { buildReportInputs } from "@/lib/report/buildInput";
import {
  captureReportImages,
  describeCaptureFailure,
  type ImageCaptureResult,
} from "@/lib/report/captureImages";
import { RealPhotoReportNote } from "@/components/simulator/build3d/RealPhoto";
import { realPhotoForReport } from "@/store/realphoto";
import { warmUpPdfWorker, generatePdfInWorker } from "@/lib/pdf/pdfWorkerClient";
import { getBrandConfig } from "@/lib/branding/storage";
import { useLandInfoStore } from "@/store/landinfo";
import { useUsePricesStore } from "@/store/useprices";
import { useProfitStore } from "@/store/profit";
import { useMarketStore } from "@/store/market";
import type { AIAnalysis, ReportInputs } from "@/lib/ai/types";
import { ReportDocument } from "./ReportDocument";

/** 보고서 수록 항목 선택 (운영자 피드백 2026-07-17: "필요한 것만 체크해서 넣게") */
type ReportSections = {
  land: boolean; // 토지 정보·시세
  usePrices: boolean; // 용도별 분양가·임대료 표
  cost: boolean; // 비용·부담금 페이지
  profit: boolean; // 사업성 분석
  market: boolean; // 주변 시세·임대료
  viz3d: boolean; // 3D 매스 캡쳐
};

type ReportStatus = "idle" | "analyzing" | "image-warning" | "ready" | "error";
type PdfStatus = "idle" | "generating" | "error";

/** 시뮬레이터 헤더에 박는 단일 컴포넌트. trigger + content를 같은 Dialog root에 통합. */
export function ReportDialog() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<ReportStatus>("idle");
  const [step, setStep] = useState<string>("");
  const [analysis, setAnalysis] = useState<AIAnalysis | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [input, setInput] = useState<ReportInputs | null>(null);
  const [pdfStatus, setPdfStatus] = useState<PdfStatus>("idle");
  const [imageWarningMsg, setImageWarningMsg] = useState("");
  // 이미지 캡쳐가 실패해 잠시 멈췄을 때, "다시 시도"가 이어서 할 작업(분석/분석 없이)을 기억
  const [pendingAction, setPendingAction] = useState<"analyze" | "skip" | null>(null);
  // useSyncExternalStore로 LocalStorage 키 상태를 SSR-safe하게 구독.
  const provider: AIProvider = useActiveProvider();
  // 서버 내장 분석 키 (GEMINI_API_KEY/ANTHROPIC_API_KEY 환경변수) 가용 여부 — 열 때 1회 확인.
  const [serverKeys, setServerKeys] = useState<ServerKeyStatus | null>(null);
  const serverReady = Boolean(serverKeys?.serverGemini || serverKeys?.serverClaude);
  // 수록 항목 선택 + 데이터 가용 여부 (미조회 항목은 체크해도 자동 생략됨)
  const [sections, setSections] = useState<ReportSections>({
    land: true,
    usePrices: true,
    cost: true,
    profit: true,
    market: true,
    viz3d: true,
  });
  const landAvailable = useLandInfoStore((s) => Boolean(s.data));
  const usePricesAvailable = useUsePricesStore((s) => Boolean(s.data));
  const profitAvailable = useProfitStore((s) => s.touched);
  const marketAvailable = useMarketStore((s) => Boolean(s.data));

  // 시뮬레이터 페이지 진입 시점(=보고서 버튼이 화면에 뜬 시점)에 미리 폰트를 데워둔다.
  // "생성" 버튼을 누르기까지 사용자가 슬라이더를 조작하는 시간이 곧 워밍업 시간이 되어,
  // 실제 PDF 생성 시점엔 이미 캐시가 준비돼 있다(첫 렌더가 오래 걸리는 근본 원인 제거).
  useEffect(() => {
    warmUpPdfWorker();
  }, []);

  /** 체크 해제된 섹션을 입력에서 제거 — ReportDocument·AI 프롬프트가 자동 생략 */
  const applySections = (built: ReportInputs): ReportInputs => ({
    ...built,
    includeCostPage: sections.cost,
    land: sections.land ? built.land : undefined,
    usePrices: sections.usePrices ? built.usePrices : undefined,
    profit: sections.profit ? built.profit : undefined,
    market: sections.market ? built.market : undefined,
  });

  // Dialog open 토글 — 에러 상태에서 다시 열면 idle로 초기화 (ready는 보존).
  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next && serverKeys === null) {
      void fetchServerKeys().then(setServerKeys);
    }
    if (next && (status === "error" || status === "image-warning")) {
      setStatus("idle");
      setErrorMsg("");
      setImageWarningMsg("");
      setPendingAction(null);
    }
  };

  const fileName = useMemo(() => {
    const d = todayYmd().replace(/-/g, "");
    return `미스터홈즈_검토보고서_${d}.pdf`;
  }, []);

  // 생성 중 중복 요청 방지 — 버튼 연타·두 버튼 동시 클릭 모두 막는다
  const busyRef = useRef(false);

  async function handleStart() {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      await runStart();
    } finally {
      busyRef.current = false;
    }
  }

  async function runStart() {
    console.log("[ReportDialog] AI 분석 시작 클릭됨");

    const activeProvider = getActiveProvider();
    if (!activeProvider && !serverReady) {
      setErrorMsg(
        "분석 키가 없습니다. 설정에서 본인 API 키를 등록해주세요 (Gemini 무료 키로 충분합니다).",
      );
      setStatus("error");
      return;
    }
    setPendingAction("analyze");
    await captureThenProceed("analyze");
  }

  async function handleSkip() {
    if (busyRef.current) return;
    busyRef.current = true;
    setPendingAction("skip");
    try {
      await captureThenProceed("skip");
    } finally {
      busyRef.current = false;
    }
  }

  /**
   * 이미지(3D·위치도)를 먼저 캡쳐 — 체크했는데 조용히 빠지지 않게, 실패가 있으면
   * "다시 시도/이미지 없이 계속"을 먼저 물어본 뒤에만 분석·PDF 데이터 고정으로 넘어간다.
   */
  async function captureThenProceed(action: "analyze" | "skip") {
    setStatus("analyzing");
    setStep(action === "analyze" ? "1/4 3D 매스 캡쳐 중..." : "보고서 데이터를 고정하는 중... (분석 없음)");
    setErrorMsg("");
    try {
      const cap = await captureReportImages({ want3D: sections.viz3d, wantLocation: true });
      console.log(
        "[3D Capture]",
        cap.visualization3D ? `성공 (${Math.round(cap.visualization3D.iso.length / 1024)}KB)` : "건너뜀/실패",
      );
      const warn = describeCaptureFailure(cap);
      if (warn) {
        setImageWarningMsg(warn);
        setStatus("image-warning");
        return;
      }
      await proceedWithImages(cap, action);
    } catch (err) {
      console.error("[ReportDialog] 이미지 캡쳐 실패:", err);
      setErrorMsg(err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다.");
      setStatus("error");
    }
  }

  /** 캡쳐 결과(또는 null = 이미지 없이)로 분석·PDF 데이터 고정까지 마친다. */
  async function proceedWithImages(cap: ImageCaptureResult | null, action: "analyze" | "skip") {
    setStatus("analyzing");
    try {
      // ★ 입력 스냅샷 — 이 시점 값으로 고정. 이후 화면을 바꿔도 이 보고서(PDF·인쇄)엔 섞이지 않는다.
      const built0 = applySections(buildReportInputs());
      const built = cap?.locationMap ? { ...built0, locationMap: cap.locationMap } : built0;
      const realPhoto = cap ? realPhotoForReport() : undefined; // 「이미지 없이 계속」이면 뺀다
      const withImages = (status: "done" | "skipped"): ReportInputs =>
        cap?.visualization3D
          ? { ...built, aiStatus: status, realPhoto, visualization3D: cap.visualization3D.iso, visualization3DViews: cap.visualization3D }
          : { ...built, aiStatus: status, realPhoto };

      if (action === "skip") {
        setInput(withImages("skipped"));
        setAnalysis(null);
        setStatus("ready");
        return;
      }

      setStep("3/4 전문 종합 분석 중... (약 10~30초)");
      // ★ AI 호출은 이미지 없이 — 본문 가벼움 유지
      const result = await analyzeReport(built);
      console.log("[ReportDialog] result:", result);

      setStep("4/4 보고서 생성 중...");
      await new Promise((r) => setTimeout(r, 300));
      setInput(withImages("done"));
      setAnalysis(result);
      setStatus("ready");
    } catch (err) {
      console.error("[ReportDialog] 분석 실패:", err);
      const message =
        err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다.";
      setErrorMsg(message);
      setStatus("error");
    }
  }

  function handleRetryImages() {
    if (busyRef.current || !pendingAction) return;
    busyRef.current = true;
    captureThenProceed(pendingAction).finally(() => {
      busyRef.current = false;
    });
  }

  function handleContinueWithoutImages() {
    if (busyRef.current || !pendingAction) return;
    busyRef.current = true;
    proceedWithImages(null, pendingAction).finally(() => {
      busyRef.current = false;
    });
  }

  function handleReset() {
    setStatus("idle");
    setAnalysis(null);
    setInput(null);
    setErrorMsg("");
    setImageWarningMsg("");
    setPendingAction(null);
  }

  /**
   * PDF Blob 생성 — 워커 스레드에서 우선 시도(탭이 멈추지 않음). 워커 생성·통신이
   * 어떤 이유로든 실패하면(구형 브라우저·CSP 등) 기존 메인스레드 방식으로 폴백해
   * 기능 자체는 항상 동작하도록 한다.
   */
  async function buildPdfBlob(): Promise<Blob> {
    if (!input) throw new Error("입력 데이터 없음");
    try {
      return await generatePdfInWorker(input, analysis, getBrandConfig());
    } catch (workerErr) {
      console.warn("[PDF] 워커 생성 실패 — 메인스레드로 폴백:", workerErr);
      const { pdf } = await import("@react-pdf/renderer");
      return await pdf(
        <ReportDocument input={input} analysis={analysis} />,
      ).toBlob();
    }
  }

  /**
   * 수동 blob 다운로드 — PDFDownloadLink는 React 트리에 PDF 생성 컨텍스트를 영구 유지해서
   * 시뮬레이터 페이지가 멈추는 원인. 이벤트 콜백 안에서 즉시 생성·즉시 해제하는 패턴.
   */
  async function handleDownload() {
    if (!input) return;
    setPdfStatus("generating");
    let blob: Blob | null = null;
    let url: string | null = null;
    try {
      blob = await buildPdfBlob();
      url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      setPdfStatus("idle");
    } catch (err) {
      console.error("[PDF] 생성 실패:", err);
      setPdfStatus("error");
      alert("PDF 생성에 실패했습니다. 디버그 패널을 확인하세요.");
    } finally {
      // ★ 메모리 즉시 해제 — Blob/URL 참조 끊기 + revokeObjectURL.
      setTimeout(() => {
        if (url) URL.revokeObjectURL(url);
        blob = null;
        url = null;
      }, 500);
    }
  }

  /**
   * 인쇄 — 새 탭에 PDF 열기. URL은 인쇄 후 일정 시간 뒤 해제 (사용자가 인쇄 미리보기를
   * 완료하기 전 revoke되면 안 됨).
   */
  async function handlePrint() {
    if (!input) return;
    setPdfStatus("generating");
    let blob: Blob | null = null;
    let url: string | null = null;
    try {
      blob = await buildPdfBlob();
      url = URL.createObjectURL(blob);
      window.open(url, "_blank");
      setPdfStatus("idle");
    } catch (err) {
      console.error("[PDF] 인쇄 준비 실패:", err);
      setPdfStatus("error");
      alert("PDF 인쇄 준비에 실패했습니다.");
    } finally {
      // 인쇄 미리보기를 사용자가 충분히 다룰 시간 (30초) 후 해제.
      setTimeout(() => {
        if (url) URL.revokeObjectURL(url);
        blob = null;
        url = null;
      }, 30000);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button size="sm" className="gap-1.5 bg-[#993C1D] text-white hover:bg-[#7A2F16]">
            <FileTextIcon className="size-4" />
            보고서 생성
          </Button>
        }
      />
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>컨설팅 보고서 생성</DialogTitle>
          <DialogDescription>
            현재 입력 데이터를 종합 분석하여 컨설팅 수준의 PDF 보고서를 생성합니다.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-1 py-2">
          {status === "idle" && (
            <IdleView
              provider={provider}
              serverReady={serverReady}
              serverChecking={serverKeys === null}
              sections={sections}
              onToggleSection={(key) =>
                setSections((prev) => ({ ...prev, [key]: !prev[key] }))
              }
              availability={{
                land: landAvailable,
                usePrices: usePricesAvailable,
                profit: profitAvailable,
                market: marketAvailable,
              }}
              onStart={handleStart}
              onSkip={handleSkip}
            />
          )}
          {status === "analyzing" && (
            <AnalyzingView step={step} provider={provider} />
          )}
          {status === "image-warning" && (
            <ImageWarningView
              message={imageWarningMsg}
              onRetry={handleRetryImages}
              onContinue={handleContinueWithoutImages}
            />
          )}
          {status === "ready" && (
            <ReadyView analysis={analysis} input={input} />
          )}
          {status === "error" && (
            <ErrorView
              errorMsg={errorMsg}
              onRetry={handleStart}
              onBack={handleReset}
            />
          )}

          <DebugDetails
            status={status}
            provider={provider}
            serverKeys={serverKeys}
            errorMsg={errorMsg}
          />
        </div>

        <DialogFooter className="border-t border-border pt-3 flex-col sm:flex-col sm:justify-start items-stretch gap-2">
          {status === "ready" && input && pdfStatus === "generating" && (
            <div className="flex items-start gap-2 rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-[11.5px] text-amber-900 leading-relaxed">
              <Loader2Icon className="size-3.5 mt-0.5 shrink-0 animate-spin" />
              <span>
                PDF를 만드는 중입니다. 수록 항목이 많으면 <b>1~2분</b> 정도 걸릴 수 있지만
                뒤에서 계산하는 동안 <b>이 화면은 계속 정상적으로 쓰실 수 있어요</b>
                (다른 탭·창은 이동하지 말아 주세요 — 창을 닫으면 처음부터 다시 만들어야 해요).
                드물게 브라우저에 <b>&ldquo;응답 없음&rdquo;</b> 창이 뜨면 <b>[대기]</b>를
                눌러 주세요. 급하시면 위에서 필요 없는 항목의 체크를 해제하면 더 빨라져요.
              </span>
            </div>
          )}
          {status === "ready" && input ? (
            <div className="grid grid-cols-3 gap-2 w-full">
              <Button
                onClick={handleDownload}
                disabled={pdfStatus === "generating"}
                className="w-full bg-[#993C1D] hover:bg-[#7A2F16]"
              >
                <FileTextIcon className="size-3.5 mr-1" />
                {pdfStatus === "generating" ? "생성 중..." : "PDF 다운로드"}
              </Button>
              <Button
                variant="outline"
                onClick={handlePrint}
                disabled={pdfStatus === "generating"}
              >
                <PrinterIcon className="size-3.5 mr-1" />
                인쇄
              </Button>
              <Button
                variant="outline"
                onClick={handleReset}
                disabled={pdfStatus === "generating"}
              >
                <RefreshCcwIcon className="size-3.5 mr-1" />
                다시 분석
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              닫기
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── idle ─────────────────────────────────────────────── */
function IdleView({
  provider,
  serverReady,
  serverChecking,
  sections,
  onToggleSection,
  availability,
  onStart,
  onSkip,
}: {
  provider: AIProvider;
  serverReady: boolean;
  serverChecking: boolean;
  sections: ReportSections;
  onToggleSection: (key: keyof ReportSections) => void;
  availability: { land: boolean; usePrices: boolean; profit: boolean; market: boolean };
  onStart: () => void;
  onSkip: () => void;
}) {
  const canAnalyze = Boolean(provider) || serverReady;
  const items: Array<{
    key: keyof ReportSections;
    label: string;
    available: boolean;
    note?: string;
  }> = [
    { key: "land", label: "토지 정보·시세 (지번 조회)", available: availability.land, note: "① 토지가치분석에서 지번 조회 필요" },
    { key: "usePrices", label: "용도별 분양가·임대료 표", available: availability.usePrices, note: "① 탭 [용도별 분양가·임대료] 팝업에서 조회 필요" },
    { key: "cost", label: "비용·부담금 상세 페이지", available: true },
    { key: "profit", label: availability.profit ? "사업성 분석 (IRR·수익률)" : "사업성 분석 — 기본값(미검증), 판정 보류로 수록", available: true },
    { key: "market", label: "주변 시세·임대료 (아파트·오피스텔)", available: availability.market, note: "④ 사업성 탭에서 시세 조회 필요" },
    { key: "viz3d", label: "3D 매스 캡쳐 이미지", available: true },
  ];
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground leading-relaxed">
        규모·비용·부담금 입력값 전체를 받아 사업성 종합 평가, 핵심 리스크 3, 추천 검토 3, 평당 사업비 적정성, 다음 단계 권고 3을 생성합니다. 그 결과를 PDF에 함께 수록합니다.
      </p>

      {/* 수록 항목 선택 */}
      <div className="rounded-md border border-border p-3">
        <div className="text-[11px] font-bold mb-2"><Icon name="document" /> 보고서에 넣을 항목 선택</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
          {items.map((it) => (
            <label
              key={it.key}
              className={`flex items-start gap-2 text-[12px] cursor-pointer ${
                it.available ? "" : "opacity-50"
              }`}
              title={it.available ? undefined : it.note}
            >
              <input
                type="checkbox"
                checked={sections[it.key] && it.available}
                disabled={!it.available}
                onChange={() => onToggleSection(it.key)}
                className="mt-0.5 accent-[#993C1D]"
              />
              <span className="leading-tight">
                {it.label}
                {!it.available && (
                  <span className="block text-[10px] text-muted-foreground">
                    미조회 — {it.note}
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>
        <div className="mt-2 border-t border-border pt-2"><RealPhotoReportNote /></div>
        <div className="mt-1.5 text-[10px] text-muted-foreground">
          ※ 규모 검토·검토 요약은 항상 수록됩니다. 체크 해제 항목은 PDF와 분석에서 제외됩니다.
        </div>
      </div>

      {sections.viz3d && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900 leading-relaxed">
          <Icon name="idea" /> 보고서에는 현재 화면의 <b>3D 매스 모습</b>이 함께 캡쳐됩니다. 분석 전에 원하는 각도로 회전해 두세요. (시뮬레이터 → 규모 검토 → 3D 빌드 탭)
        </div>
      )}

      <Card
        className={`p-4 ${
          canAnalyze ? "border-[var(--success)]/60" : "border-amber-500/60"
        }`}
      >
        {provider ? (
          <div className="flex items-center gap-2 text-[var(--success)] text-[13px] font-medium">
            <CheckIcon className="size-4" /> ✓ 분석 준비 완료 (내 API 키)
          </div>
        ) : serverReady ? (
          <div className="flex items-center gap-2 text-[var(--success)] text-[13px] font-medium">
            <CheckIcon className="size-4" /> ✓ 분석 준비 완료 — 별도 설정 없이 바로 분석됩니다
          </div>
        ) : serverChecking ? (
          <div className="flex items-center gap-2 text-muted-foreground text-[13px] font-medium">
            <Loader2Icon className="size-4 animate-spin" /> 분석 환경 확인 중...
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-amber-700 text-[13px] font-medium">
              <AlertCircleIcon className="size-4" />
              AI 분석 키가 없습니다 — 본인 키를 한 번만 등록하면 됩니다
            </div>
            {/* 회원 각자 키 정책 (2026-09-23) — 발급처로 바로 보내 준다 */}
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" asChild style={{ background: "#993C1D", color: "#fff" }}>
                <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer noopener">
                  <Icon name="external" /> 무료 키 발급받기 (Gemini)
                </a>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/settings"><Icon name="gear" /> 발급받은 키 등록</Link>
              </Button>
            </div>
            <div className="text-[11px] text-muted-foreground leading-relaxed">
              구글 계정으로 로그인 → <b>Create API key</b> → 나온 키를 복사해 설정에 붙여넣으면 끝입니다.
              분석 없이 PDF만 받으시려면 아래 &ldquo;분석 없이 PDF만&rdquo;을 쓰세요.
            </div>
          </div>
        )}
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button
          onClick={onStart}
          disabled={!canAnalyze}
          size="lg"
          className="flex-1 bg-[#993C1D] hover:bg-[#7A2F16] disabled:bg-secondary disabled:text-muted-foreground"
        >
          <Icon name="chart-bar" /> 전문 분석 시작
        </Button>
        <Button onClick={onSkip} size="lg" variant="outline">
          분석 없이 PDF만
        </Button>
      </div>
    </div>
  );
}

/* ── analyzing ────────────────────────────────────────── */
function AnalyzingView({ step }: { step: string; provider: AIProvider }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // 단계별 누적 진행률 (시각적 안정감) — 각 단계 25%씩, 3단계는 elapsed에 비례.
  const stepNumber = parseInt(step.match(/(\d+)\/4/)?.[1] ?? "1", 10);
  const stepProgress = stepNumber === 3 ? Math.min(25, (elapsed / 30) * 25) : 25;
  const progressPercent = Math.min(95, (stepNumber - 1) * 25 + stepProgress);

  const reassurance =
    elapsed < 10
      ? "입력 데이터를 정밀 검토하는 중입니다..."
      : elapsed < 25
        ? "부동산공법 데이터를 종합 분석 중입니다..."
        : elapsed < 40
          ? "조금만 더 기다려주세요. 결과를 생성 중입니다..."
          : "잠시만요. 곧 완료됩니다...";

  return (
    <div className="py-8 space-y-4">
      <div className="flex justify-center">
        <Loader2Icon className="size-12 animate-spin text-[#993C1D]" />
      </div>

      <p className="text-center font-medium text-[14px]">{step}</p>

      {/* 진행률 바 */}
      <div className="w-full bg-secondary rounded-full h-2 overflow-hidden">
        <div
          className="h-2 rounded-full transition-all duration-700"
          style={{
            width: `${progressPercent}%`,
            background:
              "linear-gradient(90deg, #F0997B 0%, #993C1D 100%)",
          }}
        />
      </div>

      <div className="text-center space-y-1">
        <p className="text-[11px] text-muted-foreground tabular-nums">
          경과 {elapsed}초 · 평균 15~30초 소요
        </p>
        <p className="text-[11px] text-muted-foreground">{reassurance}</p>
      </div>
    </div>
  );
}

/* ── 이미지 캡쳐 실패 — 조용히 넘어가지 않고 다시 시도/이미지 없이 계속을 물어본다 ─── */
function ImageWarningView({
  message,
  onRetry,
  onContinue,
}: {
  message: string;
  onRetry: () => void;
  onContinue: () => void;
}) {
  return (
    <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-3 text-[12.5px] text-amber-900 space-y-2.5">
      <div className="flex items-start gap-2 font-medium">
        <AlertTriangleIcon className="size-4 mt-0.5 shrink-0" />
        {message}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={onRetry}>
          다시 시도
        </Button>
        <Button size="sm" className="bg-[#993C1D] hover:bg-[#7A2F16]" onClick={onContinue}>
          이미지 없이 계속
        </Button>
      </div>
    </div>
  );
}

/* ── ready ────────────────────────────────────────────── */
function ReadyView({
  analysis,
  input,
}: {
  analysis: AIAnalysis | null;
  input: ReportInputs | null;
}) {
  if (!analysis) {
    return (
      <div className="rounded-md border border-border bg-secondary/40 p-3 text-[12.5px] leading-relaxed">
        AI 분석 없이 보고서가 준비됐습니다. 하단 버튼으로 PDF를 다운로드하거나 인쇄하세요.
        {input?.address ? <div className="mt-2 text-muted-foreground">대상: {input.address}</div> : null}
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="rounded-md border border-[#993C1D]/30 bg-[#FAECE7] p-3">
        <div className="text-[10px] text-[#993C1D] font-bold tracking-widest mb-1">
          전문 한 줄 의견
        </div>
        <div className="text-[14px] italic">&ldquo;{analysis.oneLiner}&rdquo;</div>
      </div>
      {input?.profit && (
        <div className="rounded-md border-l-4 border-[#993C1D] bg-[#FAECE7]/60 p-3">
          <div className="text-[11px] font-bold text-[#993C1D] mb-2">
            <Icon name="chart-bar" /> 사업성 핵심
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="text-[10px] text-muted-foreground">IRR</div>
              <div
                className={`font-bold text-lg tabular-nums ${
                  input.profit.irr < 0
                    ? "text-red-600"
                    : input.profit.irr < 10
                      ? "text-foreground/70"
                      : "text-[#993C1D]"
                }`}
              >
                {input.profit.irr.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">순이익</div>
              <div
                className={`font-bold text-lg tabular-nums ${
                  input.profit.netProfit < 0 ? "text-red-600" : ""
                }`}
              >
                {formatEok(input.profit.netProfit)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">손익분기</div>
              <div className="font-bold text-lg tabular-nums">
                {input.profit.breakEvenSalesRate.toFixed(0)}%
              </div>
            </div>
          </div>
        </div>
      )}
      <Section title="사업성 종합 평가">{analysis.summary}</Section>
      <Section title="핵심 리스크 3가지">
        <ol className="space-y-1 list-decimal pl-5">
          {analysis.risks.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ol>
      </Section>
      <Section title="추천 검토 3가지">
        <ol className="space-y-1 list-decimal pl-5">
          {analysis.recommendations.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ol>
      </Section>
      <Section title="평당 사업비 적정성">{analysis.costAdequacy}</Section>
      <Section title="다음 단계 권고">
        <ol className="space-y-1 list-decimal pl-5">
          {analysis.nextSteps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </Section>
      <div className="text-[10.5px] text-muted-foreground pt-1">
        분석일: {new Date(analysis.generatedAt).toLocaleDateString("ko-KR")}
      </div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-border p-3">
      <div className="text-[10.5px] text-muted-foreground font-medium mb-1">
        {title}
      </div>
      <div className="text-[12.5px] leading-relaxed">{children}</div>
    </div>
  );
}

/* ── error ────────────────────────────────────────────── */
function ErrorView({
  errorMsg,
  onRetry,
  onBack,
}: {
  errorMsg: string;
  onRetry: () => void;
  onBack: () => void;
}) {
  return (
    <div className="space-y-4">
      <Card className="border-destructive/40 bg-destructive/5 p-4 space-y-2">
        <div className="flex items-center gap-2 text-destructive font-medium text-[13px]">
          <AlertCircleIcon className="size-4" /> 분석 실패
        </div>
        <p className="text-[12.5px] break-words">{errorMsg}</p>
        <div className="text-[11px] text-muted-foreground mt-2 leading-relaxed">
          <Icon name="idea" /> 자주 발생하는 원인:
          <br />· API 키가 잘못되었거나 만료됨 → /settings에서 재등록
          <br />· 일일 호출 한도 초과 → 잠시 후 재시도
          <br />· 네트워크 오류 → 인터넷 연결 확인
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={onBack} variant="outline">
          ← 처음으로
        </Button>
        <Button
          onClick={onRetry}
          className="bg-[#993C1D] hover:bg-[#7A2F16]"
        >
          <Icon name="refresh" /> 재시도
        </Button>
      </div>
    </div>
  );
}

/* ── 디버그 details (베타 동안 임시) ───────────────────── */
function DebugDetails({
  status,
  provider,
  serverKeys,
  errorMsg,
}: {
  status: ReportStatus;
  provider: AIProvider;
  serverKeys: ServerKeyStatus | null;
  errorMsg: string;
}) {
  return (
    <details className="text-[11px] text-muted-foreground mt-4 pt-2 border-t border-border">
      <summary className="cursor-pointer"><Icon name="gear" /> 디버그 정보 (문제 발생 시 클릭)</summary>
      <div className="mt-2 space-y-1 font-mono">
        <div>현재 상태: {status}</div>
        <div>활성 제공자: {provider || "없음"}</div>
        <div>
          서버 내장 키:{" "}
          {serverKeys === null
            ? "미확인"
            : `Gemini ${serverKeys.serverGemini ? "✓" : "✗"} · Claude ${serverKeys.serverClaude ? "✓" : "✗"}`}
        </div>
        <div>
          Gemini 키:{" "}
          {getGeminiKey() ? maskKey(getGeminiKey()) : "미등록"}
        </div>
        <div>
          Claude 키:{" "}
          {getClaudeKey() ? maskKey(getClaudeKey()) : "미등록"}
        </div>
        <div>최근 에러: {errorMsg || "없음"}</div>
        <div className="text-[10px] text-muted-foreground/70 mt-1">
          ※ 클릭 동작에 문제가 있으면 브라우저 콘솔(F12) 탭에서{" "}
          <code>[ReportDialog]</code> 로그를 확인해 주세요.
        </div>
      </div>
    </details>
  );
}
