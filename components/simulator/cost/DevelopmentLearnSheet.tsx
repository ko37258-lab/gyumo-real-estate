"use client";

import { useState, type ReactNode } from "react";
import { Icon } from '@/components/ui/icon'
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

const ACCENT = "#b6573e";

export function DevelopmentLearnSheet() {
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
          <SheetTitle>개발부담금 완전정복</SheetTitle>
          <SheetDescription>
            개발이익 환수에 관한 법률 제5조·제8조·제13조. 개발사업으로 생긴 개발이익의 일부를 환수하는 제도입니다. 대상사업·면적·개발비용이 결과를 좌우합니다. (2026년 12월 29일 현행 조문 기준) 최종 부과는 관할청 확인이 필요합니다.
          </SheetDescription>
        </SheetHeader>

        <SheetBody>
          <Section
            num={1}
            title="법적 구조"
            summary="개발이익환수법 → 시행령·시행규칙 → 시장·군수·구청장 부과."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>개발이익 환수에 관한 법률</b> — 대상사업(제5조), 부과 기준(제8조), 개발비용(제11조), 부담률(제13조)을 정합니다.
              </li>
              <li>
                · <b>시행령</b> — 대상 면적(제4조), 대상사업 목록(별표 1), 개발비용 산정기준(제12조)을 정합니다.
              </li>
              <li>
                · <b>시장·군수·구청장</b>이 부과·징수합니다.
              </li>
              <li>
                · <b>기준 시점</b> — 원칙적으로 개발사업의 인가 등을 받은 날부터 준공인가 등을 받은 날까지입니다 (제9조).
              </li>
            </ul>
          </Section>

          <Section
            num={2}
            title="적용 대상 — 사업 종류와 면적"
            summary="도시지역 660㎡·990㎡, 비도시지역 1,650㎡ 이상."
          >
            <p className="font-medium">① 사업 종류 (법 제5조 제1항)</p>
            <ul className="space-y-1.5">
              <li>
                · 1호 택지개발사업(주택단지조성 포함) · 2호 산업단지개발사업 · 3호 관광단지조성사업
              </li>
              <li>
                · 4호 도시개발·지역개발·도시환경정비사업 · 5호 교통·물류시설 용지조성사업 · 6호 체육시설 부지조성사업(골프장 포함)
              </li>
              <li>
                · <b>7호 지목변경이 수반되는 사업</b> — 건축으로 지목이 바뀌는 경우
              </li>
              <li>
                · 8호 그 밖의 유사 사업 — 창고·공장용지 조성, 개발행위·농지전용·산지전용 허가에 따른 일정한 사업 등
              </li>
            </ul>
            <p className="mt-3 font-medium">② 면적 (시행령 제4조 제1항)</p>
            <ul className="space-y-1.5">
              <li>
                · 특별시·광역시·특별자치시의 도시지역 — <b>660㎡ 이상</b>
              </li>
              <li>
                · 그 밖의 도시지역 — <b>990㎡ 이상</b>
              </li>
              <li>
                · 도시지역 외의 지역 — <b>1,650㎡ 이상</b>
              </li>
              <li>
                · 개발제한구역에서 지정 당시부터 소유한 사람이 하는 사업 — <b>1,650㎡ 이상</b>
              </li>
            </ul>
            <p className="mt-2 text-[12px] text-muted-foreground/90">
              <Icon name="warning" /> 같은 사람이 연접한 토지를 5년 이내에 나눠서 개발하면 면적을 합산합니다. 배우자와 직계존비속도 같은 사람으로 봅니다.
            </p>
            <p className="mt-2 text-[12px] text-muted-foreground/90">
              면적을 1,000·1,500·2,500㎡로 늘린 임시특례는 2017~2019년 인가분과 2023년 9월~2024년 비수도권 인가분에만 적용됩니다.
            </p>
          </Section>

          <Section
            num={3}
            title="계산 공식 + 예시"
            summary="개발이익 = 종료지가 − 개시지가 − 정상상승 − 개발비용."
          >
            <div className="px-3 py-2 rounded bg-secondary font-mono text-[12px] leading-relaxed">
              부담금 = max(0, 개발이익) × 부담률
              <br />
              개발이익 = 종료시점지가 − 개시시점지가 − 정상지가상승분 − 개발비용
            </div>
            <p className="mt-3 font-medium">예시</p>
            <div className="mt-1 px-3 py-2 rounded bg-card border border-border font-mono text-[12px] leading-relaxed">
              종료 120,000 · 개시 80,000 · 정상상승 5,000 · 개발비용 20,000 (만원)
              <br />
              → 개발이익 = 120,000 − 80,000 − 5,000 − 20,000 = 15,000만원
              <br />
              → 지목변경 사업(25%) = 3,750만원
              <br />
              → 택지개발사업 등(20%) = 3,000만원
            </div>
            <p className="mt-2 text-[12px] text-muted-foreground/90">
              개발이익이 0 이하이면 부담금은 없습니다. 감면은 적용하지 않은 예시입니다.
            </p>
          </Section>

          <Section
            num={4}
            title="부담률·감면"
            summary="법 1~6호 사업 20%, 7·8호(지목변경 등) 25%."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>20%</b> — 택지·산업단지·관광단지·도시개발·교통물류·체육시설 (법 제5조 제1항 제1호~제6호)
              </li>
              <li>
                · <b>25%</b> — 지목변경이 수반되는 사업과 그 밖의 유사 사업 (제7호·제8호)
              </li>
              <li>
                · 제7호·제8호라도 개발제한구역 지정 당시부터 소유한 사람이 그 구역에서 시행하면 20%
              </li>
              <li>
                · <b>면제</b> — 수도권 외 산업단지·관광단지·물류단지, 창업기업의 승인받은 공장용지 조성 (제7조 제3항)
              </li>
              <li>
                · <b>50% 경감</b> — 중소기업의 수도권 외 공장용지 조성 등 (제7조 제2항)
              </li>
            </ul>
          </Section>

          <Section
            num={5}
            title="개발비용 — 가장 중요한 변수"
            summary="공사비·설계비·부담금 등. 토지 매입비는 들어가지 않음."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>순공사비·조사비·설계비·일반관리비</b>
              </li>
              <li>
                · <b>기부채납액</b>과 인가 조건 등에 따라 납부한 <b>부담금</b>
              </li>
              <li>
                · <b>토지 개량비</b> — 인가일 이전 3년 이내, 개시시점지가에 반영되지 않은 비용
              </li>
              <li>
                · <b>제세공과금</b> — 토지 취득·보유로 낸 세금은 제외하되 지목변경 취득세는 포함
              </li>
              <li>
                · <b>보상비</b> — 토지 값에 포함되지 않은 건축물·입목·영업권 등의 보상비
              </li>
            </ul>
            <p className="mt-2 text-[12px] text-muted-foreground/90">
              <Icon name="warning" /> <b>토지 매입비는 개발비용이 아닙니다.</b> 토지 값은 개시시점지가로 따로 뺍니다. 경매·입찰 매입 등 법에 정한 경우에는 실제 매입가를 개시시점지가로 쓸 수 있습니다 (제10조 제3항).
            </p>
            <p className="mt-2 text-[12px] text-muted-foreground/90">
              면적 2,700㎡ 이하 사업은 공사비·조사비·설계비·일반관리비에 국토교통부 고시 표준비용을 적용할 수 있습니다.
            </p>
          </Section>

          <Section
            num={6}
            title="신고·납부 절차"
            summary="준공 후 40일 내 명세서 → 5개월 내 부과 → 6개월 내 납부."
          >
            <ol className="space-y-1.5 list-decimal pl-5">
              <li>
                준공인가 등을 받은 날부터 40일 이내에 개발비용 산출명세서 제출 (시행령 제25조의2)
              </li>
              <li>
                부과기준과 금액을 미리 통지. 이의가 있으면 30일 이내에 고지 전 심사 청구 (시행령 제16조)
              </li>
              <li>
                부과 종료 시점부터 5개월 이내에 결정·부과 (법 제14조)
              </li>
              <li>
                부과일부터 6개월 이내 납부 (법 제18조)
              </li>
              <li>
                납부가 곤란하다고 인정되면 3년 범위에서 연기, 5년 범위에서 분할납부 가능 (법 제20조)
              </li>
              <li>
                부과에 이의가 있으면 중앙토지수용위원회에 행정심판 청구 (법 제26조)
              </li>
            </ol>
          </Section>

          <Section
            num={7}
            title="실무 팁 — 공법의 신 인사이트"
            summary="면적 확인·증빙·40일 명세서·30일·90일 시한."
          >
            <ul className="space-y-1.5">
              <li>
                · <b>사업 종류와 면적</b>을 먼저 확인. 둘 중 하나라도 해당하지 않으면 부과 대상이 아님
              </li>
              <li>
                · <b>증빙</b> — 공사 계약서·세금계산서 등을 사업 초기부터 모아 40일 이내 명세서 제출에 대비
              </li>
              <li>
                · <b>종료시점지가</b>는 표준지공시지가를 기준으로 산정하고 감정평가법인등의 검증을 거침. <b>개시시점지가</b>는 개별공시지가가 원칙
              </li>
              <li>
                · <b>정상지가상승분</b>은 시·군·구 평균지가변동률과 고시된 정기예금 이자율 중 높은 비율을 적용 (시행령 제2조 제4항)
              </li>
              <li>
                · <b>분할납부</b> — 부과 금액이 1천만원을 넘고 담보를 제공하는 경우도 신청 사유가 됨
              </li>
              <li>
                · <b>시한</b> — 고지 전 심사는 예정 통지일부터 30일, 행정심판은 처분을 안 날부터 90일 이내(처분일부터 180일이 지나면 원칙적으로 불가)
              </li>
            </ul>
          </Section>

          <Section
            num={8}
            title="자주 묻는 질문"
            summary="대상 외 사업·손실 사업·다른 부담금과 중복."
          >
            <FAQ q="대상사업이 아니면 부담금이 없나?">
              네. 대상사업에 해당하고 면적 기준도 넘어야 부과됩니다. 농지·산지
              부담금은 별개이므로 따로 검토하세요.
            </FAQ>
            <FAQ q="사업이 손실인데도 부담금이 나오나?">
              개발부담금은 사업 손익이 아니라 토지 값의 증가분으로 계산합니다. 분양이
              부진해 손실이 나도 개발이익이 계산되면 부과될 수 있습니다. 개발비용
              자료를 빠짐없이 제출하는 것이 중요합니다.
            </FAQ>
            <FAQ q="다른 부담금과 중복 부과되나?">
              농지·산지 부담금과 개발부담금은 각각 부과됩니다. 관계 법령이나 인가
              조건에 따라 납부한 부담금은 개발비용에 들어갈 수 있으니(법 제11조),
              인정 범위를 관할청에 확인하세요.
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
