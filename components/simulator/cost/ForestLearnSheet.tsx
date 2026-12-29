"use client";

import { useState, type ReactNode } from "react";
import { BookOpenIcon, ChevronDownIcon } from "lucide-react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

const ACCENT = "#9b6b46";

export function ForestLearnSheet() {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button variant="outline" size="sm" className="gap-1.5">
            <BookOpenIcon className="size-3.5" />
            <span>공부하기</span>
          </Button>
        }
      />
      <SheetContent side="right">
        <SheetHeader>
          <div className="flex items-center gap-2">
            <span
              className="text-[10px] px-2 py-0.5 rounded-full tracking-wide text-white"
              style={{ background: ACCENT }}
            >
              학습 패널 · 공법의 신
            </span>
          </div>
          <SheetTitle>대체산림자원조성비 완전정복</SheetTitle>
          <SheetDescription>
            산지관리법 제19조 + 시행령 제24조. 산지전용 시 훼손되는 산림자원을
            보전하기 위해 부담하는 금액이며, 단위금액은 산림청장이 매년 결정·고시합니다.
            (2026년 12월 29일 현행 조문 기준) 최종 금액은 산림청·자치단체 확인이 필요합니다.
          </SheetDescription>
        </SheetHeader>

        <SheetBody>
          <Section
            num={1}
            title="법적 구조"
            summary="산지관리법 19조 → 시행령 24조 → 산림청 고시 단위금액."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>산지관리법 제19조</b> — 대체산림자원조성비의 근거. 산지전용허가·산지일시사용허가를 받으려는 자가 냅니다.
              </li>
              <li>
                · <b>산지관리법 시행령 제24조 제4항</b> — 산림청장이 단위금액을 매년 결정·고시. 보전산지는 30%, 산지전용·일시사용제한지역은 100%를 가산합니다.
              </li>
              <li>
                · <b>산림청 고시</b> — 2026년도 기준은 제2026-16호(2026년 1월 30일 시행). 부과 시점의 단위금액을 적용하므로 사업 시점이 중요합니다.
              </li>
              <li>
                · 다른 법률에 따라 허가가 의제되거나 배제되는 행정처분을 받을 때도 부과 대상입니다.
              </li>
            </ul>
          </Section>

          <Section
            num={2}
            title="적용 대상"
            summary="산지전용허가·산지일시사용허가 (의제 포함)."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>산지전용허가</b> (제14조) — 부과 대상.
              </li>
              <li>
                · <b>산지일시사용허가</b> (제15조의2 제1항) — 부과 대상. 광해방지사업은 제외됩니다.
              </li>
              <li>
                · <b>의제·배제되는 행정처분</b> — 국토계획법·건축법 등 다른 법률로 위 허가가 의제되는 경우도 부과 대상.
              </li>
              <li>
                · <b>산지전용신고</b> (제15조)·<b>산지일시사용신고</b> (제15조의2 제4항) — 제19조 제1항의 부과 대상에 들어 있지 않습니다. 허가 대상인지 신고 대상인지부터 확인하세요.
              </li>
            </ul>
          </Section>

          <Section
            num={3}
            title="계산 공식 + 예시"
            summary="㎡당 = 기본 × (1 + 가산율) + 공시지가의 0.1% (상한 8,340원)."
          >
            <div className="px-3 py-2 rounded bg-secondary font-mono text-[12px] leading-relaxed">
              부담금 = 허가 면적(㎡) × ㎡당 금액 × (1 − 감면율)
              <br />
              ㎡당 금액 = 기본 단위금액 × (1 + 가산율) + min(공시지가 × 0.1%, 8,340원)
            </div>
            <p className="mt-2">
              가산율은 기본 단위금액에만 곱하고, 공시지가 반영분에는 곱하지 않습니다.
            </p>
            <p className="mt-3 font-medium">예시</p>
            <div className="mt-1 px-3 py-2 rounded bg-card border border-border font-mono text-[12px] leading-relaxed">
              660㎡ · 준보전산지 8,340원 · 공시지가 80,000원/㎡ · 감면 없음
              <br />→ 공시지가 반영분 = 80,000 × 0.1% = 80원
              <br />→ ㎡당 = 8,340 + 80 = 8,420원
              <br />→ 부담금 = 660 × 8,420 = 5,557,200원 ≈ 556만원
            </div>
          </Section>

          <Section
            num={4}
            title="단가·요율 (매년 고시)"
            summary="2026년 고시: 준보전 8,340 · 보전 10,840 · 제한지역 16,680원/㎡."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>기본 단위금액</b> — 준보전산지 8,340원 · 보전산지 10,840원 · 산지전용·일시사용제한지역 16,680원/㎡ (산림청 고시 제2026-16호)
              </li>
              <li>
                · <b>가산율</b> — 보전산지 30% · 산지전용·일시사용제한지역 100% (시행령 제24조 제4항)
              </li>
              <li>
                · 위 10,840원과 16,680원은 <b>가산이 이미 반영된 금액</b>입니다. 이 금액을 쓸 때는 가산율을 0%로 두어야 두 번 더해지지 않습니다.
              </li>
              <li>
                · <b>공시지가 반영분</b> — 개별공시지가의 1000분의 1(0.1%), 최대 8,340원/㎡
              </li>
            </ul>
          </Section>

          <Section
            num={5}
            title="감면·예외"
            summary="시행령 별표 5 — 시설과 산지 구분에 따라 0·50·100%."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>국가·지자체의 공용·공공용 시설</b> — 도로·철도·댐·공용청사 등은 100%, 그 밖의 일부 시설은 50%
              </li>
              <li>
                · <b>농림어업인 주택과 부대시설</b> — 농림어업을 직접 경영하며 실제 거주하려고 자기 소유 산지에 660㎡ 미만으로 지을 때 100%
              </li>
              <li>
                · <b>농림어업용 시설</b> — 농림어업인등이 설치하는 온실·버섯재배시설과 일정한 축사 등 100%
              </li>
              <li>
                · <b>광물의 채굴</b> — 100%
              </li>
              <li>
                · <b>산업단지</b> — 국가산업단지 100%, 그 밖의 산업단지는 준보전산지만 100% (수도권 산업단지와 골프장 제외)
              </li>
              <li>
                · 보전산지와 준보전산지의 감면율이 다른 시설이 많습니다. 신청 전에 별표 5에서 해당 항목을 확인하세요.
              </li>
            </ul>
          </Section>

          <Section
            num={6}
            title="납부 절차"
            summary="미리 내는 것이 원칙, 조건부로 허가 뒤 납부 가능."
          >
            <ol className="space-y-1.5 list-decimal pl-5">
              <li>산지전용허가·산지일시사용허가 신청</li>
              <li>산림청장등이 금액·기한·장소를 정해 납부고지 (시행령 제24조 제1항)</li>
              <li>허가 전에 미리 납부하는 것이 원칙 (법 제19조 제1항)</li>
              <li>
                기한까지 낼 것을 조건으로 허가를 먼저 받을 수도 있음. 이 경우 내기
                전에는 산지전용·일시사용을 할 수 없음 (법 제19조 제2항 제1호)
              </li>
              <li>
                총 납부금액이 1억원 이상이거나 중소기업 공장용지인 경우 등은, 한꺼번에
                내기 어려운 사유가 인정되면 이행보증금을 예치하고 4년 이내로 분할납부
                가능 (시행령 제21조 제2항)
              </li>
            </ol>
          </Section>

          <Section
            num={7}
            title="실무 팁 — 공법의 신 인사이트"
            summary="산지 구분 확인·고시 시점·복구비 별도 검토."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>보전산지 vs 준보전산지</b> — 산지 구분부터 확인. 보전산지 +30%, 산지전용·일시사용제한지역 +100%라 사업비 영향이 큼
              </li>
              <li>
                · <b>고시 변동</b> — 단위금액은 매년 새로 고시되고 부과 시점의 금액이 적용됨. 해를 넘기면 부담금이 달라질 수 있음
              </li>
              <li>
                · <b>산지일시사용허가</b> — 일시 사용이라고 단가가 따로 낮아지지 않음. 고시의 계산식은 산지전용허가와 같음
              </li>
              <li>
                · <b>복구비</b> — 대체산림자원조성비와 별도로 <b>예치</b>하는 비용 (법 제38조). 산지전용 면적이 660㎡ 미만인 경우 등은 예치 대상에서 제외
              </li>
              <li>
                · <b>토지보상감정</b>과 산지 단가는 별개 — 혼동 주의
              </li>
            </ul>
          </Section>

          <Section
            num={8}
            title="자주 묻는 질문"
            summary="농지 전환, 임도, 단가 확인."
          >
            <FAQ q="산지를 농지로 바꾸면 이 부담금은 없나?">
              산지를 농지로 바꾸는 것도 산지전용입니다. 산지전용허가를 받아야 하면
              그 단계에서 부과 대상이 되므로, 별표 5의 감면에 해당하는지 함께
              확인하세요.
            </FAQ>
            <FAQ q="임도(林道) 개설은 부담금 부과?">
              임도 조성은 산지일시사용신고 대상입니다(법 제15조의2 제4항 제7호). 신고는
              법 제19조 제1항의 부과 대상에 들어 있지 않습니다.
            </FAQ>
            <FAQ q="단가를 미리 알 수 있나?">
              국가법령정보센터의 행정규칙에서 &ldquo;대체산림자원조성비
              부과기준&rdquo;으로 검색하세요. 2026년도 고시는 1월 30일에 시행됐습니다.
            </FAQ>
          </Section>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

function Section({
  num,
  title,
  summary,
  children,
}: {
  num: number;
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <details className="group rounded-lg border border-border bg-card mb-2.5 open:bg-secondary/40">
      <summary className="list-none cursor-pointer flex items-start gap-3 px-4 py-3 hover:bg-secondary/50 rounded-lg">
        <span
          className="text-[11px] font-medium mt-0.5 tabular-nums min-w-[18px]"
          style={{ color: ACCENT }}
        >
          {String(num).padStart(2, "0")}
        </span>
        <span className="flex-1">
          <span className="block text-sm font-medium leading-snug">
            {title}
          </span>
          <span className="block text-[12px] text-muted-foreground mt-0.5 leading-snug">
            {summary}
          </span>
        </span>
        <ChevronDownIcon className="size-4 text-muted-foreground mt-1 transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-4 pt-1 pb-4 pl-[42px] text-[13px] leading-relaxed text-foreground/90">
        {children}
      </div>
    </details>
  );
}

function FAQ({ q, children }: { q: string; children: ReactNode }) {
  return (
    <div className="mt-3 first:mt-0">
      <div className="font-medium text-sm">Q. {q}</div>
      <div className="mt-1 text-[12.5px] text-muted-foreground leading-relaxed">
        {children}
      </div>
    </div>
  );
}
