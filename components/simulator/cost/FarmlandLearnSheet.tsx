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

const ACCENT = "#d97757";

export function FarmlandLearnSheet() {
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
          <SheetTitle>농지보전부담금 완전정복</SheetTitle>
          <SheetDescription>
            농지법 제38조 + 시행령 제53조. 농지의 보전·관리와 조성을 위해 농지를 전용하는 사람이 내는 부담금입니다. (2026년 12월 29일 현행 조문 기준) 최종 금액은 관할청 확인이 필요합니다.
          </SheetDescription>
        </SheetHeader>

        <SheetBody>
          <Section
            num={1}
            title="법적 구조"
            summary="농지법 38조 → 시행령 53조 → 한국농어촌공사가 납부 통지·수납."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>농지법 제38조</b> — 농지보전부담금의 근거. 농지전용허가를 받거나, 협의를 거친 농지를 전용하거나, 신고를 하고 전용하는 사람이 냅니다.
              </li>
              <li>
                · <b>농지법 시행령 제53조</b> — 개별공시지가에 <b>농업진흥지역 30% · 농업진흥지역 밖 20%</b>를 곱해 ㎡당 금액을 정합니다.
              </li>
              <li>
                · <b>농지법 시행규칙 제47조의2</b> — ㎡당 상한은 50,000원입니다.
              </li>
              <li>
                · <b>한국농어촌공사</b>가 납부를 통지하고 받습니다. 농지전용허가·신고 <b>전까지</b> 내야 합니다 (법 제38조 제4항).
              </li>
            </ul>
          </Section>

          <Section
            num={2}
            title="적용 대상"
            summary="농지전용허가·협의·신고 모두 부과 대상."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>농지전용허가</b> (제34조 제1항) — 다른 법률로 허가가 의제되는 협의도 포함됩니다.
              </li>
              <li>
                · <b>농지전용협의</b> (제34조 제2항) — 주거·상업·공업지역 지정, 도시·군계획시설 결정, 녹지지역 개발행위허가 등에서 협의를 거친 농지를 전용할 때.
              </li>
              <li>
                · <b>농지전용신고</b> (제35조) — 농업인·어업인 주택, 농축산업용 시설, 농수산물 유통·가공 시설 등.
              </li>
              <li>
                · 신고 대상도 부과 대상이지만, 제35조 시설로 신고한 경우 감면율이 100%입니다 (시행령 별표 2).
              </li>
            </ul>
          </Section>

          <Section
            num={3}
            title="계산 공식 + 예시"
            summary="㎡당 = min(공시지가 × 30%(진흥지역)·20%(밖), 50,000원)."
          >
            <div className="px-3 py-2 rounded bg-secondary font-mono text-[12px] leading-relaxed">
              부담금 = 전용면적(㎡) × ㎡당 금액 × (1 − 감면율)
              <br />
              ㎡당 금액 = min(개별공시지가 × 적용률, 50,000원)
              <br />
              적용률 = 농업진흥지역 30% · 밖 20%
            </div>
            <p className="mt-3 font-medium">예시</p>
            <div className="mt-1 px-3 py-2 rounded bg-card border border-border font-mono text-[12px] leading-relaxed">
              660㎡ · 공시지가 150,000원/㎡ · 감면 없음
              <br />
              → 진흥지역: 150,000 × 30% = 45,000원/㎡
              <br />
              {"  "}660 × 45,000 = 29,700,000원 (2,970만원)
              <br />
              → 진흥지역 밖: 150,000 × 20% = 30,000원/㎡
              <br />
              {"  "}660 × 30,000 = 19,800,000원 (1,980만원)
            </div>
          </Section>

          <Section
            num={4}
            title="단가·요율 (현행 기준)"
            summary="진흥지역 30% · 밖 20%, ㎡당 상한 50,000원."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>적용률</b> — 농업진흥지역 30% · 농업진흥지역 밖 20% (시행령 제53조 제1항). 예전 자료의 &ldquo;일률 30%&rdquo;와 다릅니다.
              </li>
              <li>
                · <b>㎡당 상한</b> — 50,000원 (시행령 제53조 제2항, 시행규칙 제47조의2)
              </li>
              <li>
                · <b>상한에 닿는 공시지가</b> — 진흥지역은 약 166,667원/㎡, 진흥지역 밖은 250,000원/㎡부터
              </li>
              <li>
                · <b>적용하는 공시지가</b> — 부과기준일 현재 가장 최근에 공시된 개별공시지가. 허가는 신청한 날, 신고는 접수한 날이 기준입니다.
              </li>
            </ul>
          </Section>

          <Section
            num={5}
            title="감면·예외"
            summary="시행령 별표 2 — 시설과 진흥지역 여부에 따라 0·50·100%."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>농지전용신고를 한 제35조 시설</b> — 100%
              </li>
              <li>
                · <b>농업인·어업인 주택</b> — 요건을 갖추면 100%. 부지는 원칙적으로 세대당 660㎡ 이하 (시행령 제29조 제4항 제1호)
              </li>
              <li>
                · <b>도로·농어촌도로·임도</b> — 100%
              </li>
              <li>
                · <b>국가·지자체의 공용·공공용 시설</b> — 50%, 제방·사방 등 국토 보존 시설은 100%
              </li>
              <li>
                · <b>산업단지</b> — 진흥지역 밖만 100% (수도권 산업단지와 택지 제외)
              </li>
              <li>
                · <b>공장</b> — 중소기업이라는 이유만으로 감면되지 않습니다. 창업기업의 승인받은 공장, 수도권 외 1천㎡ 미만 소기업 공장 등 별표 2에 정한 경우에 100%
              </li>
            </ul>
            <p className="mt-2 text-[12px] text-muted-foreground/90">
              ※ 신청 시기가 정해진 감면 항목 중에는 이미 기간이 끝난 것이 많습니다. 별표 2의 단서와 기한을 꼭 확인하세요.
            </p>
          </Section>

          <Section
            num={6}
            title="납부 절차"
            summary="허가·신고 전 납부가 원칙, 분할은 30% 먼저."
          >
            <ol className="space-y-1.5 list-decimal pl-5">
              <li>
                농지전용허가 신청 또는 신고
              </li>
              <li>
                한국농어촌공사가 금액·산출근거·기한을 납부 통지 (시행령 제49조)
              </li>
              <li>
                허가·신고 전까지 납부 (법 제38조 제4항)
              </li>
              <li>
                분할납부가 인정되면 30%를 허가·신고 전에 내고, 나머지는 4년 안에 4회 이내로 납부. 마지막 납부일은 준공일 이전 (시행령 제50조, 시행규칙 제45조)
              </li>
              <li>
                기한을 넘기면 체납액의 3% 가산금. 체납액이 100만원 이상이면 1개월마다 1.2%의 중가산금 추가 (법 제38조 제9항·제10항)
              </li>
            </ol>
          </Section>

          <Section
            num={7}
            title="실무 팁 — 공법의 신 인사이트"
            summary="공시지가 시점·진흥지역·주택 요건·분할납부."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>공시지가 시점</b> — 개별공시지가는 매년 5월 31일까지 공시. 신청일이 공시 전인지 후인지에 따라 적용 지가가 달라질 수 있음
              </li>
              <li>
                · <b>진흥지역 여부</b> — 토지이용계획에서 먼저 확인. 진흥지역은 적용률이 높고 감면율이 낮은 시설이 많음
              </li>
              <li>
                · <b>농업인 주택 신고</b> — 진흥지역 밖, 무주택 세대주, 생애 최초, 세대당 660㎡ 이하가 요건 (시행령 별표 1). 일반 단독주택 사업에는 쓸 수 없음
              </li>
              <li>
                · <b>분할납부</b> — 건당 개인 2천만원, 그 밖에는 4천만원 이상이거나 중소기업 공장용지 등에서 한꺼번에 내기 어렵다고 인정될 때 가능
              </li>
            </ul>
          </Section>

          <Section
            num={8}
            title="자주 묻는 질문"
            summary="임야→농지 전환, 미납, 환급."
          >
            <FAQ q="임야를 농지로 만든 후 다시 전용하면?">
              농지가 된 뒤에 전용하면 농지보전부담금 대상이 됩니다. 산지를 농지로
              바꾸는 단계에도 산지전용 절차가 필요하므로 두 단계의 비용을 모두
              확인하세요.
            </FAQ>
            <FAQ q="부담금을 안 내면 어떻게 되나?">
              허가·신고 전에 내야 하므로 전용 절차가 진행되지 않습니다. 분할납부
              잔액 등을 체납하면 가산금이 붙고, 독촉 뒤에도 내지 않으면 체납처분의
              예에 따라 징수될 수 있습니다.
            </FAQ>
            <FAQ q="환급이 되나요?">
              납부했는데 허가를 받지 못한 경우, 허가가 취소된 경우, 사업계획 변경
              등으로 전용 면적이 줄어든 경우 그에 해당하는 금액을 환급합니다(농지법
              제38조 제5항).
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
