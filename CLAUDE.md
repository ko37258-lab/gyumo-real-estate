@AGENTS.md

# 건축가능 규모검토 PJ (gyumo)

> **디벨로퍼·토지투자자의 첫 번째 의사결정 도구**
> 지번 한 줄 → 30초 안에 사업성까지

이 파일은 Claude Code가 매 세션 자동으로 읽는 프로젝트 컨텍스트입니다. 작업 진행에 따라 계속 업데이트하세요.

---

## 1. 프로젝트 개요

### 운영자
- **미스터홈즈 (미스터홈즈) FC** / 고상철 대표 (高相喆)
- 부동산공법 28년 강의 · "공법의 신" 브랜드
- 인하대학교 정책대학원 부동산학과 초빙교수
- 법무법인 윤강 부동산관련법률 고문

### 타깃 사용자 (우선순위)
1. 일반 디벨로퍼·토지투자자 (메인)
2. 미스터홈즈 가맹점 중개사 (가맹가치 강화)
3. 부동산멘토스쿨 수강생 (마케팅 채널)

### 비즈니스 모델 (Freemium)
| 플랜 | 가격 | 혜택 |
|---|---|---|
| Free | 0원 | 일 3건 조회, 기본 시뮬레이션 |
| Pro | 월 19,900원 | 무제한 조회, PDF 리포트, 사업성 분석, 이력 저장 |
| Business | 월 99,000원 | Pro + 팀 5명, 비교분석, API |
| 미스터홈즈 가맹점 | 무료 | Pro 자동 부여 |
| 부동산멘토스쿨 | 3개월 무료 | Pro 체험 |

### 서비스 범위
- 전국 (VWorld 오픈 API 기반)
- 서울/광역시: 도시계획조례 강화 규정 별도 반영

---

## 2. 기술 스택

```
Frontend  : Next.js 16 (App Router, Turbopack) + React 19 + TypeScript
UI        : Tailwind CSS v4 + shadcn/ui (base-ui)
State     : zustand 5
3D        : Three.js (Phase 3)
Backend   : Supabase (Auth + Postgres + Edge Functions)
배포      : Netlify
결제      : 토스페이먼츠
AI        : Anthropic Claude API
지번/지도 : VWorld 오픈 API
보조 데이터: 공공데이터포털 (건축물대장, 공시지가)
```

미스터홈즈 contract system과 동일 스택 — 인증·DB 패턴·UI 컴포넌트 재사용 가능.

---

## 3. 핵심 기능 로드맵

### Phase 1 (v0.1 → v0.3 · 1~2주차) ← **현재 단계**
- [x] 용도지역 13개 프리셋
- [x] 건폐율·용적률·도로폭 조정 슬라이더
- [x] 일조권 사선제한 시각화 (2023.9.12 개정 10m 기준 반영)
- [x] 평면도 + 정북단면 입면도
- [x] `prototype.html`을 Next.js 컴포넌트로 분해 (2026-05-20)
- [x] 주차장 산정 (15개 용도) + 학습 패널 (2026-05-21)
- [x] 일조권 학습 패널 (2026-05-21)
- [x] 주차장 배치 형식(없음/지하/지상/혼합) + 분양 가능 연면적 (2026-05-21)
- [x] 3D 360° 시각화 (Three.js + React Three Fiber + drei) (2026-05-21)
- [x] 5단계 통합 도구 구조(규모/비용/사업성 탭) + 비용·부담금 시뮬레이션 (2026-05-21, Day 4-A)
- [ ] 사업성 분석(IRR·손익분기) — Phase 5
- [x] 지번 조회 → 면적·용도지역(비도시 포함)·공시지가·지목 자동 입력 (VWorld NED, 2026-06-15)
- [ ] 서울/광역시 도시계획조례 강화 적용

### Phase 2 (v0.3 · 3주차)
- [ ] 정북방향 자동 판별 (지적도 좌표)
- [ ] 도로너비 가산 적용 (도로 반대편 인접대지 제외)
- [ ] 채광방향 일조권 (공동주택용)
- [ ] 가각전제 자동 컷팅

### Phase 3 (v0.5)
- [ ] Three.js 3D 매스 모델
- [ ] 사업성 분석 (토지비·공사비·분양가·IRR·손익분기)
- [ ] PDF 리포트 (미스터홈즈 브랜드)

### Phase 4 (v1.0)
- [ ] 회원·즐겨찾기 (Supabase Auth)
- [ ] 비교·공유
- [ ] 법무법인 윤강 자문 신청 연동
- [ ] iOS/Android 앱 (Capacitor)

---

## 4. 용도지역 데이터 (Phase 1)

`lib/zones.ts`에 다음 13개를 데이터로 작성할 것:

| 코드 | 명칭 | 건폐율 최대 | 용적률 범위 | 일조권 |
|---|---|---|---|---|
| `1jeon` | 제1종전용주거지역 | 50% | 50~100% | ✅ |
| `2jeon` | 제2종전용주거지역 | 50% | 100~150% | ✅ |
| `1il` | 제1종일반주거지역 | 60% | 100~200% | ✅ |
| `2il` | 제2종일반주거지역 | 60% | 150~250% | ✅ |
| `3il` | 제3종일반주거지역 | 50% | 200~300% | ✅ |
| `junju` | 준주거지역 | 70% | 200~500% | ✅ |
| `gunin` | 근린상업지역 | 70% | 200~900% | ❌ |
| `ilsang` | 일반상업지역 | 80% | 300~1,300% | ❌ |
| `jungsang` | 중심상업지역 | 90% | 400~1,500% | ❌ |
| `yutong` | 유통상업지역 | 80% | 200~1,100% | ❌ |
| `jongon` | 전용공업지역 | 70% | 150~300% | ❌ |
| `ilbgon` | 일반공업지역 | 70% | 200~350% | ❌ |
| `jungon` | 준공업지역 | 70% | 200~400% | ❌ |

---

## 5. 법령 근거 (UI에 반드시 인용)

- **용도지역별 건폐율**: 국토계획법 시행령 제84조
- **용도지역별 용적률**: 국토계획법 시행령 제85조
- **일조권 사선제한**: 건축법 제61조 제1항 (2026.8.11 개정 · 2026.11.12 시행 — 이격 기준이 시행령 86조에서 법률 본문으로 승격, 3단계)
  - 10m 이하 부분: 인접대지경계선에서 1.5m 이상 이격
  - 10m 초과 17m 이하 부분: 5m 이상 이격 (신설 · 고정값)
  - 17m 초과 부분: 해당 높이의 1/2 이상 이격
  - 개정 전(시행령 86조①, ~2026.11.11): 10m 이하 1.5m / 초과 h/2 — 시뮬레이터 [개정 전 보기]로 비교 가능
- **도시계획조례**: 서울·광역시 강화 규정 별도 반영
- **검증 자문**: 법무법인 윤강 (부동산관련법률 고문)

---

## 6. 폴더 구조 (제안)

```
gyumo/
├── app/
│   ├── (marketing)/
│   │   ├── page.tsx              # 랜딩
│   │   └── pricing/page.tsx
│   ├── (app)/
│   │   ├── simulator/page.tsx    # 메인 시뮬레이터
│   │   ├── history/page.tsx      # 조회 이력 (Pro)
│   │   └── report/[id]/page.tsx  # PDF 리포트
│   ├── api/
│   │   ├── lot/route.ts          # 지번 → 용도지역 조회
│   │   ├── geocode/route.ts      # 주소 → 좌표
│   │   └── webhooks/toss/route.ts
│   └── layout.tsx
├── components/
│   ├── simulator/
│   │   ├── AddressLookup.tsx
│   │   ├── ZoneSelector.tsx
│   │   ├── ControlPanel.tsx
│   │   ├── ScaleVisualizer.tsx
│   │   ├── ResultMetrics.tsx
│   │   └── LegalBasis.tsx
│   └── ui/                       # shadcn/ui
├── lib/
│   ├── zones.ts                  # 용도지역 13개 데이터
│   ├── calc/
│   │   ├── coverage.ts           # 건폐율 계산
│   │   ├── far.ts                # 용적률 계산
│   │   └── sunlight.ts           # 일조권 사선 계산
│   ├── vworld.ts                 # VWorld API 래퍼
│   └── supabase.ts
├── store/
│   └── simulator.ts              # zustand
├── prototype.html                # v0.1 위젯 (분해 대상)
├── CLAUDE.md                     # 이 파일
└── README.md
```

---

## 7. 작업 우선순위 (3주 스프린트)

### Week 1 · 베이스 + 시뮬레이터 (Day 1~7)

**Day 1 (시작)**
```bash
npx create-next-app@latest . --typescript --tailwind --app --eslint
npx shadcn@latest init
npx shadcn@latest add slider select switch button input card label
npm install zustand
```

**Day 2~3**
- `prototype.html`을 읽고 다음 6개 컴포넌트로 분해:
  - `<AddressLookup />` — 지번 입력 + 조회 버튼 (mock으로 시작)
  - `<ZoneSelector />` — 13개 용도지역 Select
  - `<ControlPanel />` — 대지면적·건폐율·용적률·도로·일조권 토글
  - `<ScaleVisualizer />` — SVG 평면도 + 입면도
  - `<ResultMetrics />` — 5개 메트릭 카드
  - `<LegalBasis />` — 법령 근거 박스
- zustand store: `useSimulatorStore` 작성
- `lib/zones.ts`에 13개 용도지역 데이터
- `lib/calc/sunlight.ts`에 일조권 계산 함수

**Day 4~5**
- 랜딩 페이지 (히어로 / 기능 3개 / 가격 / CTA)
- shadcn/ui 일관된 스타일링

**Day 6~7**
- Supabase 프로젝트 생성, 연결
- Netlify 배포, 임시 도메인 공개

### Week 2 · VWorld 연동 (Day 8~14)

**전제**: VWorld 인증키 도착 (Day 1 신청 → Day 5~6 도착)

- `lib/vworld.ts` — 지오코더 + 토지이용계획 API 래퍼
- `app/api/lot/route.ts` — 지번 → {area, zone, road} 응답
- Supabase에 조회 결과 캐싱 테이블
- mock 데이터를 실제 응답으로 교체
- 13개 용도지역 정밀 계산 로직
- 서울/광역시 조례 강화 규정

### Week 3 · 결제 + 사업성 + 베타 (Day 15~21)

- 토스페이먼츠 연동 (정기결제 빌링키)
- 사업성 분석 모듈 (토지비·공사비·IRR)
- React-PDF로 미스터홈즈 브랜드 리포트
- 부동산멘토스쿨 수강생 30명 베타 오픈

---

## 8. 환경변수 (`.env.local`)

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# 외부 API
VWORLD_API_KEY=                  # https://www.vworld.kr 신청
PUBLIC_DATA_API_KEY=             # https://www.data.go.kr 신청
ANTHROPIC_API_KEY=

# 결제
TOSS_CLIENT_KEY=
TOSS_SECRET_KEY=
```

---

## 9. 참고 자료

- VWorld 개발자센터: https://www.vworld.kr/dev/v4dv_intro_s001.do
- 공공데이터포털: https://www.data.go.kr
- 토스페이먼츠 문서: https://docs.tosspayments.com
- 미스터홈즈 contract system: 동일 조직 내 참고용 레포

---

## 10. 작업 로그

- **2026-12-29** — **모든 PDF 보고서를 「빈칸 없이 꽉 차게, 위아래가 깨지지 않게」** (대표님 원칙 지시). 상세·한장·이행강제금·아파트 일조 4종 전부.
  - `lib/pdf/pageFillPlan.ts`(숫자 계산) + `lib/pdf/pageFill.tsx`(`FillBlock`·`planFill`·`FilledPage`): 덩어리 높이를 먼저 재고 쪽을 나눈 뒤, 남는 높이를 그림·표 줄·상자가 나눠 갖는다. 덩어리는 쪽 경계에서 잘리지 않는다. 문서는 `async createXxxDocument()` 로 만든다(높이를 재야 해서 비동기).
  - 이행강제금·일조는 `components/report/ShortReport.tsx` 공통 틀 — 글자 크기를 0.95~1.32배로 바꿔 보고 가장 잘 차는 것을 고른다. 한장 보고서는 세 열을 따로 채우고, 자리가 남으면 전제·층별 줄을 더 싣는다(말줄임 「…」 없앰).
  - 글꼴을 woff → otf 로: PDF 계산 69초 → 1.4초(Node 실측).
  - 실제 주소(서교동 395-166) 운영 확인 뒤 보완: 3D 매스 칸은 그림(4:3)+옆 핵심값 네 줄로 양옆 빈칸을 없앴고, 칸이 더 길어지면 그림을 자르지 않고 바닥에 붙이고 위를 하늘색으로 잇는다. 지번 조회 지목 칸에 아이콘 이름이 글자로 찍히던 것(`house`)도 고침.
  - ① 탭(`TabsContent value="land"`)은 `keepMounted` — 보고서 만들기·탭 이동 뒤에도 조회 결과 카드가 남는다. 숨은 동안 크기가 바뀔 수 있어 두 지도 엔진 모두 `ResizeObserver` 로 다시 맞춘다. 카카오맵은 숨은 동안 창 크기가 바뀌면 중심이 반 화면 밀리므로 숨는 순간의 중심을 따로 들고 있는다.
  - 시험: `reportLayout`·`onePagerPdf`·`shortReports`·`pageFillPlan` 이 표본 PDF 를 실제로 그려 쪽마다 바닥까지 찼는지·겹침·넘침을 검사한다. 결과 PDF 는 `tmp/report-check/`(커밋 안 함).

- **2026-11-04** — **VWorld 키 장애 복구 + 키 오류를 자료 없음으로 삼키지 않기 + 취락지구 건폐율·용적률 반영** (대표님 지시, 계기: 제주시 한경면 조수리 364-3).
  - **장애 원인**: 운영 VWORLD_KEY 가 2026-10-19 무렵부터 VWorld 에서 `INVALID_KEY`(등록되지 않은 인증키)로 거절됐다. 도메인 문제(`INCORRECT_KEY`)나 서버 지역 문제가 아니다. Vercel 값은 6월 이후 수정 없음. 이유는 VWorld 콘솔을 봐야 안다. `fetchVworldLandChar` 가 이 오류를 "해당 필지 없음"으로 처리해 "나대지이거나 미등록"으로 안내하고 24시간 캐시했다. 건강검진 메일은 17일간 왔지만 「응답 없음」이라 원인을 알 수 없었고 읽히지 않았다. 조회 전에 크레딧을 먼저 차감해 빈 결과에도 차감됐다.
  - **판별법**: `/api/wms` 프록시는 VWorld 오류 XML 을 그대로 내주므로 운영 키 상태를 가려진 값 없이 확인할 수 있다. 로컬 대조 — 없는 키·BOM 붙은 키 = `INVALID_KEY`, 맞는 키+틀린 도메인 = `INCORRECT_KEY`.
  - **키 오류 처리** `lib/vworld-fail.ts`(`VworldKeyError`, `vworldKeyFailCode`): `lib/vworld-data.ts` 의 지적·NED·도로·건물 조회가 키·한도 오류를 던진다. `/api/landarea` 는 캐시하지 않고 `keyError` 로 알린다(자료가 하나도 없으면 503, 건축물대장 값이 있으면 200). `/api/vworld` 는 503. 빈 결과·지역지구 누락 결과 캐시는 24시간 → 10분. 건강검진에 토지이용계획 항목 추가, 실패 사유에 코드 표시, 키 오류면 메일 제목을 「토지 조회 장애」로.
  - **크레딧**: `LandLookup` 이 토지 자료를 받은 뒤에 차감한다. 키 장애·일시 장애·주소 변환 실패는 차감하지 않는다.
  - **접함**: `getLandUseAttr` 의 `cnflcAtNm` 은 포함/저촉/접함이다. `(접함)` 으로 표기하고 규제 판정(`scaleConstraints`·`regulation-checklist`)에서 뺀다.
  - **취락지구** `lib/settlement.ts` + `lib/data/settlement-density.json`(372law `src/data/settlementDensity.js` 와 같은 표, 184개 코드, 조례가 바뀌면 함께 갱신): 필지 전체 포함이면 상한을 바꾸고, 일부 저촉·합필은 값을 두고 시나리오 안내, 접함은 무시, 집단취락지구는 자동 적용 안 함, 하남·포항은 시행령 60%+확인 필요. store `parcelRegulation`·`settlement`, 공용 `resolveLimits`. 상한을 읽는 곳은 전부 `limitsWithSettlement` 를 거친다(ControlPanel·EnforcementFineSheet·buildInput). 보고서·AI 근거는 `ordinanceSource` 에 덧붙는다. 4층 이하·용도 제한은 계산에 넣지 않고 미확인 목록과 안내로 표시. 건축 가능 용도 판정표, 개발진흥지구 등 다른 지구는 미반영.
  - 조수리 364-3 전후: 건폐율 40→60%, 용적률 80→100%, 건축면적 294.4→441.6㎡, 용적률 산정 연면적 588.8→736㎡.
  - 함께 고침: 지역·지구 목록을 못 받으면 `[]`(규제 없음) 대신 「토지이용계획 미조회」로 표시. 서울 외 필지에 「출처: 서울특별시 도시계획 조례」 문구가 나오던 것.
  - 검증: tsc 0 / eslint 0 / vitest 137(신규 35, 1건은 기존처럼 폰트 네트워크 시간 초과 시 건너뜀) / 개발 서버 실조회(조수리 364-3 값·안내·체크리스트, 375px 넘침 0, 키 오류 응답 흉내 시 안내 표시·차감 요청 0회). 운영 실측은 키 교체·배포 후.

- **2026-09-23** — **등급별 이용 규칙 정비: 무제한 등급 + 월 15회 자동 지급** (대표님 지시).
  - 증상: 등급은 '정회원'인데 "크레딧이 부족합니다 — 정회원 신청" 이 뜬다(7명). 원인은 **등급과 크레딧이 따로**였기 때문 — gyumo 는 `allowed = credits > 0` 로만 판단하고 무제한은 관리자·스텝뿐이었는데, 유료 등급 12명 중 입금 승인으로 크레딧이 나간 건 2건뿐이고 나머지는 등급만 올려 둔 상태였다(잔액 0인 10명 전원 "가입 보너스 3개만 쓰고 0").
  - 규칙(단일 출처 = DB `gyumo_role_unlimited`/`gyumo_role_monthly_credits` + `lib/membership.ts` `UNLIMITED_ROLES`/`MONTHLY_CREDIT_ROLES`, **둘을 항상 같이 고칠 것**):
    · 무제한 — VIP · **평생회원(신설)** · 미스터홈즈센터 · 스텝 · 관리자
    · 매달 15개(그 달 한도, 이월 없음) — 정회원 · 멘토스쿨
    · 일반회원 — 가입 3개 + 충전분
  - 구현: `supabase/schema_monthly_credits.sql`. 월 지급은 `source='monthly:YYYY-MM'` + 유니크 인덱스로 한 달 1회만, 만료는 그 달 말일(KST) → 자동 초기화. `gyumo_credit_balance_ensured`/`gyumo_consume_credit` 이 조회·차감 직전에 그달 분을 채우므로 **크론이 필요 없다**. 소비 순서는 만료 임박 우선이라 월 지급분이 구매분보다 먼저 쓰인다(구매분 보존).
  - 화면: 월 지급 등급에는 "이번 달 15회를 모두 사용했습니다 — 다음 달 1일에 다시 채워집니다"로 문구 분기(예전엔 정회원에게도 "정회원 신청하세요"), 관리자 회원표 등급 버튼에 `무제한/매달 15회/충전분만` 표기.
  - 검증: DB 롤백 테스트 — 정회원 15회 후 16번째 `-1`(차단), 센터 consume `9999`(배치 불변), 일반회원 5→4, 월 배치 중복 지급 0. tsc 0 / next build ✓ / vitest 49. 적용 후 정회원 9명·센터 2명·멘토스쿨 1명에게 이번 달분 지급됨.
  - ⚠ 로컬은 `DEV_BYPASS_USAGE=1` 이라 /api/usage 가 항상 스텝으로 응답 — 등급 로직은 DB 테스트나 운영에서 확인해야 한다.

- **2026-09-23 (2)** — **AI 분석 키는 회원 본인 키 — 발급 바로가기·절차 안내** (대표님 지시 "api 키는 각자 자기가 넣는걸로").
  - 구조 확인: **지번·지도·실거래·건축물대장은 회사 키**(VWORLD_KEY·DATAGO_KEY·KAKAO_KEY, 운영 등록됨) / **AI 종합 분석만 BYOK**(브라우저 LocalStorage) + 서버 키 폴백. 운영에 `GEMINI_API_KEY`·`ANTHROPIC_API_KEY` **미등록** → 실제로 지금도 회원 키로만 동작(회사 AI 비용 0). 폴백 코드는 남겨 둔다(운영자가 나중에 켤 수 있게).
  - `/settings`: 제목 "AI 분석 키 설정 (회원 본인 키)", 3단계 안내 카드(로그인 → Create API key → 붙여넣고 저장·테스트), 카드마다 **[키 발급받기] 버튼**(Gemini: aistudio.google.com/apikey 무료 / Claude: console.anthropic.com 유료) + 사이트별 실제 버튼 이름을 적은 한 줄 절차. "이 키는 보고서 AI 분석에만 쓰고 지번·지도 자료는 회사 제공" 명시.
  - 보고서 창: 키 없을 때 "본인 키를 한 번만 등록하면 됩니다" + **[무료 키 발급받기(Gemini)]** + [발급받은 키 등록] 두 버튼.
  - 검증: tsc 0 / next build ✓ / 로컬 /settings 렌더 — 발급 링크 2개 정상(aistudio, console.anthropic), 375px 넘침 0.

- **2026-09-22** — **이모지 전면 제거 → 우리 아이콘 72종(힉스필드 벡터 SVG)** (브랜치 `feature/own-icons`, 372law 와 같은 세트).
  - `lib/icons/svg/*.svg` 72종 → `lib/icons/build.py` 가 `icons.generated.ts`(name→svg 문자열)로 굽는다(Next/Turbopack 은 import.meta.glob 없음). `components/ui/icon.tsx` `<Icon name="house" />`, `app/globals.css .ico`. 남색은 currentColor·금색 고정·흰 판은 `--icon-bg`.
  - 코드모드 `scripts/emoji-to-icon.py`(매핑 `lib/icons/emojiIcons.ts`): JSX 텍스트 124곳 → `<Icon>`, 문자열 안 59곳 삭제, 이모지 하나짜리 문자열 38곳 → 아이콘 이름(`{x.emoji}`/`{x.icon}` 렌더 8곳은 `<Icon name={…}/>`). `.ts` 파일은 태그 대신 삭제.
  - ⚠ react-pdf 문서(`components/report/*Document.tsx`)에는 `<Icon>`(span innerHTML) 을 못 넣는다 → PDF 안 이모지는 그냥 지움. 템플릿 문자열(`${s.icon}`)에 태그가 끼면 글자로 찍히니 코드모드 후 `\$<Icon` 검색으로 확인할 것. 3D 라벨은 drei `<Html>` 안이라 `<Icon>` 가능.
  - 검증: tsc 0 / next build ✓ / vitest 38 / 로컬 4개 탭 아이콘 4·17·7·8개 렌더, 빈 아이콘 0, 잔여 이모지 0, `<Icon` 글자 노출 0.
- **2026-09-21** — **한장 보고서(A4 가로 1장) + 작성자 인적사항 인쇄** (브랜치 `feature/one-pager-report`, 미배포). 운영자 요청: "간단하게 보고할 때 쓰는 한장짜리, 만든 사람 인적사항 넣고 인쇄".
  - 시뮬레이터 헤더 [한장 보고서] → 제목·검토 의견·인적사항 입력 → 미리보기(iframe) → [인쇄]/[PDF 저장]. 값은 전부 `buildReportInputs`(=computePlan 단일 계산원) 것만 쓴다 — 본 보고서와 숫자가 갈리지 않음.
  - `lib/report/onePager.ts`(표시용 순수 변환: 핵심 4칸·토지·규모·사업비·판정·확인 전 전제) / `components/report/OnePagerDocument.tsx`(A4 landscape) / `components/report/OnePagerDialog.tsx` / `lib/report/reporter.ts`(인적사항 8필드, localStorage `gyumo_reporter_profile` — 브랜드와 분리해 사람마다 자기 이름으로, 게이트 없음) / `lib/report/capture3d.ts`(ReportDialog에서 추출해 공용) / 워커에 `generate-onepager` 메시지 추가(폰트 캐시 공유, 실패 시 메인스레드 폴백).
  - 표기 원칙 유지: 연면적은 "입력 조건 기준 추정", 도로 폭·대지면적 출처 표기, 미확인 규제·항상 미확인 항목은 좌측 열 "확인 전 전제" 카드, 하단 면책 고정.
  - **1장 유지가 핵심 제약**: 전제 박스를 전폭으로 두면 2장으로 넘어감 → 좌측 열 안으로. 주차 대수+배치를 한 줄로 합치고 토지비는 총사업비 설명줄로 접어 세전이익까지 넣음. 본문 `paddingBottom: 78`로 absolute 꼬리말 자리 확보.
  - **여백 없이 꽉 채우기**(운영자 피드백): 본문(cols)·카드·행에 flexGrow — 남는 세로 공간을 카드가 나눠 갖고, 행은 균등 높이로 벌어져 바닥까지 찬다. 자료가 적어도 아래가 비지 않는다. ⚠ react-pdf 에서 **Image 에 flexGrow 나 height "100%" 를 주면 "VIEW can't wrap between pages" 로 장수가 늘어남** — 사진은 고정 높이(152)로 두고 바깥 칸만 grow + justifyContent center.
  - 검증: vitest 49개(신규 11개 — 추정 표기·전제 목록·판정 전달·공시지가 총액·억/만원 포맷) / tsc 0 / eslint 0 / next build ✓ / Node 렌더 — 풀데이터(이미지 2장 포함) 1장·최소데이터 1장, pdf.js로 페이지 텍스트 확인 / 로컬 브라우저 — 다이얼로그에서 실제 생성 성공(blob 미리보기·인쇄·저장 버튼 활성), 393px 가로 넘침 0. ⚠ 브라우저 패널이 백그라운드라 3D 캡쳐는 미등록으로 건너뜀(위치도·3D 없는 2열 레이아웃으로 정상 생성) — 실화면 3D 포함 캡쳐는 운영자 확인 필요.

- **2026-09-18** — **규모·주차·비용·사업성·PDF 단일 계산원 + 미확인 표시** (브랜치 `fix/scale-consistency`, 미배포 · 외부 검토 보고서: 역삼동 825-3).
  - **원인 확인**: ① 조회 면적을 `Math.round(㎡/3.305785)` 정수 평으로 저장 후 다시 ㎡ 로 환산(394.8→119평→393.39㎡) ② 주차면적 계수가 2D·3D·규모 탭 25㎡ 상수 / PDF 30㎡ ③ 비용 탭 주차 8대·지하 0평이 초기값 그대로(규모검토와 미연결) ④ 높이 = 환산층수×층고(13.3×3.5=46.7m) ⑤ 2D 지하 박스가 viewBox 끝에서 잘려 B1·B2만 표시 ⑥ 3D 카메라 프리셋이 고정 좌표라 고층 상부 잘림 ⑦ 사업성 탭 `/api/nearby-landprice` 가 UA 없음·실패 무시·면적 필드 `landAr`(실제 `dealArea`) 로 항상 "거래 없음" ⑧ 건축물대장 실패·빈 응답을 "나대지"로 표시.
  - **단일 계산원** `lib/plan/computePlan.ts`(원본 ㎡ → 층별 계획(1층·기준층 층고 분리, 실제 층수/환산층수) → 주차(법정 대수·끝수·배치 가정·경고) → 지하층) + `lib/plan/finance.ts`(비용 수량 연결·총사업비·사업성 판정 보류 규칙) + `lib/plan/scaleConstraints.ts`(규모에 영향 주는 미확인 규제). 화면(`usePlan`/`useSnapshots`)·2D·3D·PDF(`buildReportInputs`) 모두 이 결과만 읽는다.
  - **store**: `lotSqm`(정밀 원본)·`lotAreaSource`·`officialLotSqm`·`floor1HeightM`·`typicalFloorHeightM`·`permitDate`·`roadMSource`. 비용 store `linked`(지상·지하·주차 대수 규모검토 연동, 수동 변경 시 끊김+되돌리기). 사업성 store `sources`(값 출처 — 기본값이면 판정 보류).
  - **법령(법제처 MCP 원문 2026-09-18)**: 건축법 시행령 119조①3호 다목(필로티 바닥면적 불산입 요건)·①4호 가·나목(용적률 산정 시 지하층·지상 부속주차 제외 — 벽체식도 제외, 기존 "벽체식 연면적 산입" 표기 오류). 일조 규칙 기본값은 기준일(신청 예정일, 없으면 검토일) 기준 — 2026.11.12 이후 신청분부터 개정 후(부칙), 그 전은 개정 전.
  - **PDF**: 표지·요약에 미확인 사항 박스, 결론 문장 비확정형, "토지비 포함 총사업비" / "건축·부대비 소계" 분리, 일조 미적용 필지는 단면도·후퇴 문구 숨김, 섹션 번호 자동(1..N), 층별표는 동일층 묶음(1F~13F × 13개 층)으로 한 쪽, 제목 고아 방지(첫 블록과 wrap=false), 검수 상태·AI 실행 여부 표기, LTV→LTC, IRR·마진·이자·세금 정의 수록. ⚠ react-pdf `fixed` 표 머리글은 다음 쪽 첫 행과 겹침 — 쓰지 말 것.
  - **검증**: vitest 38개(`npm test`, 면적 왕복·층수/높이·주차 경계·지하/비용 연결·일조 기준일·판정 보류·미확인 규제) / tsc 0 / eslint 신규 0 / next build ✓ / 로컬 실조회(역삼동 825-3) 화면 KPI·비용·사업성 일치 / Node 렌더 PDF(업무·일반상업 10쪽, 주거 9쪽) 텍스트·이미지 확인. ⚠ 브라우저 패널이 숨김 상태라 3D 캔버스 미초기화 — 3D 화면·캡처는 미검증.
  - **미리보기 검증(2026-09-18, 커밋 840d74f)**: 브랜치 push → Vercel 미리보기(target=preview) 자동 생성. 미리보기에서 역삼동 조건 수동 입력 → KPI 동일, 3D 전체 매스 표시, 브라우저 [분석 없이 PDF만]→[PDF 다운로드] 경로로 10쪽 PDF 생성(워커, 약 2분) 확인. 이 과정에서 두 가지 추가 수정: ① 3D 카메라가 세로형(좁은) 화면에서 상부를 자르던 것 → 화면비 보정 ② PDF 캡처가 4:3 중앙 크롭 + 목표 높이 14m 상한 때문에 고층 상부가 잘리고 투명 배경이 검정 → 크롭 시야 기준 거리·목표 0.45h·옅은 하늘색 배경, 보고서 3D 이미지 objectFit contain. ⚠ 미리보기는 로그인 없이 지번 조회 불가라 조회 경로는 로컬에서만 확인.
  - 역삼동 825-3 전후: 대지 393.39→394.8㎡ · 건축면적 236.03→236.88㎡ · 연면적 3,147.11→3,158.4㎡ · 13.3층/46.7m→지상 14층(최상층 부분층 33%)/49.0m · 주차 31→32대(31.58, 비고 6) · 주차면적 775/930→960㎡ · 지하 0→960㎡(5개 층) · 건축·부대비 91.71→132.42억 · 사업성 "양호"→"판정 보류".

- **2026-09-09** — **3D 도로를 실제 지적 도로 필지 모양으로** (운영자: "도로 위치좀 봐줘 이상해"). 전에는 대지 외곽상자 남쪽에 직사각형 도로를 고정으로 붙여 회전·비정형 실형상에서 옆 건물 위에 떠 보였다. `fetchVworldRoadParcels`(연속지적도 지목 '도' 필지, geometry=true) + `/api/vworld?kind=roadpolys` → `RoadSurfaces`(ShapeGeometry, y=0.02, 라벨은 대지에 가장 가까운 조각 무게중심). 도로 필지를 받으면 남쪽 합성 도로·인도·중앙선은 숨김(박스 모드·조회 실패 시만 표시). 검증: 역삼동 825-3 캡처(capture3D)에서 실제 도로선과 일치.
- **2026-09-06** — **① 토지가치분석 지도 카카오맵 우선** (운영자: "지도가 카카오맵을 먼저 사용하고 안되면 무료 지도로"). `MapPickerAuto`(probeKakaoDetail) → `KakaoMapPicker`(ROADMAP/HYBRID, 지적편집도는 카카오 내장 USE_DISTRICT 오버레이, 폴리곤 클릭도 지도 클릭으로 전달) / 실패 시 기존 `MapPicker`(leaflet+VWorld). 클릭 확정(`resolveParcelAt`)·선택 상태(`useParcelPick`)·토글+하단 바(`MapPickerChrome`)는 `mapPickerShared.tsx` 로 빼서 두 엔진이 공유. 우측 상단에 엔진 라벨(카카오맵/브이월드). 로컬은 revgeocode 가 카카오 REST 키 placeholder 라 401→클릭 확정이 안 되니 운영에서 검증.
- **2026-09-05** — **☀️ 아파트 일조 보기 `/sunlight`** (운영자: "아파트를 검색해서 아파트단지 햇빛이 드는 것을 시간대별로 보여줘"). 크레딧 차감 없음, 게이트 없음.
  - 검색: `GET /api/sunlight/search?q=&size=` → `lib/vworld-data.ts searchVworldPlaces`(VWorld search type=place, 아파트 우선 정렬, 없으면 address). VWorld 는 "래미안대치팰리스1단지아파트/112동" 처럼 **동별 POI 좌표**를 주므로 단지 선택 후 size=60 재검색 → 건물 폴리곤(pointInRing, 없으면 30m 최근접)에 동 번호를 붙인다. 국토정보 건물 이름(buld_nm)은 "래미안 대치 팰리스"처럼 동 번호가 없다.
  - 3D: `/api/vworld?kind=buildings r=300` 압출(아파트 층고 3.0m) + `components/three/GroundImagery.tsx`(ScaleVisualizer3D 에서 분리한 위성 바닥, 두 곳 공유) + sunPosition 태양광 그림자(4096 섀도맵 ±340m). 계절 3종 × 06~19시 슬라이더·재생.
  - 동별 진단 `lib/calc/aptSunlight.ts`(순수): 변 중점 수광점(1층 1.5m, 0.8m 바깥) → 동지 9~15시 15분 스캔, 다른 건물 프리즘 광선 교차(bbox 기각). 등급 4/2/1h. 단지 동 = 동별 POI ∪ 이름 일치, 없으면 반경(100~250m 선택)·5층 이상.
  - 🏢 동 선택 상세(표·3D·지도 클릭): `computeBuildingDetail` — 면(변)별 방향(8방위)×1층/중간층/최상층 타임라인(25칸)·그림자 원인 동·계절 비교. PDF 3장으로 실림(`detail`). 보고서 하단 표기(사무소명·담당)는 localStorage `gyumo_sunlight_office` → PDF 푸터·면책 작성 줄 치환.
  - 🗺️ 지도 엔진: 카카오맵 우선(`lib/kakaoMap.ts` probeKakao, mrk-realestate 와 같은 로더) → 실패(키 없음·도메인 미등록·한도·크롤러) 시 VWorld leaflet. `SunMapAuto` 가 고른다. **NEXT_PUBLIC_KAKAO_JS_KEY**(Vercel Config, Production·Preview 2026-09-05 등록, mrk 와 같은 카카오 앱 JS 키) — 카카오 콘솔 Web 도메인에 `https://gyumo.vercel.app` 등록돼야 운영에서 카카오맵이 뜬다(미등록이면 조용히 VWorld 폴백).
  - 🗺️ 3D 아래 지도 `components/sunlight/SunMap.tsx`(react-leaflet, dynamic ssr:false): VWorld 위성/일반 + 건물 폴리곤을 동별 등급 색·동 라벨(Tooltip permanent)로, 지도 클릭 → /api/revgeocode 주소로 새 검색 지점(단지명 검색 안 될 때 우회). 브라우저 패널은 스크롤한 상태 캡처가 깨지므로 DOM(폴리곤·라벨·타일 수)으로 검증.
  - 📄 PDF: `components/report/AptSunlightDocument.tsx`(A4 1~2쪽 — KPI 3·동지 9/12/15시 3D 캡처 3컷·동별 표·조건·면책). 캡처는 Canvas `preserveDrawingBuffer` + 시각 바꾸고 450ms 뒤 `toDataURL`(r3f advance 불필요, frameloop always). 동별 표·요약은 useMemo 없이 계산(React 컴파일러 preserve-manual-memoization 에러 회피).
  - 검증: tsc/eslint 0, 래미안대치팰리스1단지 17동(101~113동 라벨) 9시/15시 그림자 방향 확인. ⚠ 브라우저 도구의 Enter 키가 폼 제출을 못 해 requestSubmit 로 검증.
- **2026-09-04 (3)** — **구글 가입자 "자기이름 등록" 게이트 + 동일 전화번호 계정 묶음** (운영자: "구글계정으로 들어온 사람은 이름·전화번호·아이디를 자기이름 등록으로 넣게 하고… 등록 안 되면 사용 불가… 전화번호 동일하면 한 계정처럼").
  - **DB(`supabase/schema_linked_accounts.sql`, 멱등)**: `gyumo_profiles.name_registered_at`(구글은 full_name 이 자동으로 채워져 이름 유무로 판별 불가 → 등록 시각 컬럼) · `phone_norm` 생성 컬럼+인덱스 · 백필(이메일 가입자·전화 있는 구글 가입자는 등록 완료) · `gyumo_linked_user_ids(uid)`(전화 9자리+ 동일 **AND** 이름(공백 제거) 동일 — 남의 번호로 크레딧 끌어쓰기 방지) · 크레딧 RPC 3종(balance/next_expiry/consume)을 묶음 단위로 교체(시그니처 동일, consume 은 묶음 전체 profiles.credits 갱신). ⚠ MCP apply_migration 이 권한 분류기에 막혀 **운영자가 SQL Editor 에서 직접 실행 필요** — 실행 전에도 코드는 안전(컬럼 없으면 proxy·관리자 페이지가 agreed_terms 만 재조회, RPC 없으면 연결 계정 카드 생략).
  - **코드**: `proxy.ts` 동의 게이트 다음에 구글+`name_registered_at` NULL → `/register-name?next=` · `app/(auth)/register-name/page.tsx`(이름·전화·아이디(이메일 읽기전용), "이름이 등록되지 않으면 사용이 불가능합니다.") + `registerName` 액션 · `saveProfileInfo` 가 최초 1회 `name_registered_at` 기록(3크레딧 보너스 그대로) · 동의 화면 구글 가입자 이름·전화 **필수**(agreeTerms 서버 검증) · `lib/linkedAccounts.ts`(DB 규칙과 동일한 순수 함수) → 관리자 회원목록 "👥 N계정" 배지+함께 묶인 이메일·"다계정" 필터·전화 검색 하이픈 무시·"구글 · 이름 미등록(이용 불가)" 배지 · 마이페이지 "연결된 계정" 카드(서버 키로 이메일 조회).
- **2026-09-04 (2)** — **💡 Tip: 위반건축물 이행강제금 계산기** (운영자: "이행강제금 계산하는 것… Tip으로 하나 넣자").
  - **법령(법제처 MCP 원문)**: 법 80조①1호(1㎡ 시가표준액×50%×위반면적×영 115조의3① 비율 — 건폐율 80/용적률 90/무허가 100/무신고 70, 조례로 낮춰도 60% 이상)·2호(별표15: 대수선·용도변경·조경·건축선·구조·피난·내화·방화지구·마감·높이·일조·설비 10%, 미사용승인 2%, 기타 3%)·단서(60㎡ 이하 주거 + 영 115조의2① 유형 주거 → ½ 범위 조례). 가중 80조②/영 115조의3②(영리 용도변경·신증축 >50㎡, 영리 세대 5↑, 3년 2회) 현행 100% 범위 → **2027.2.12 시행(법률 21880호) 50~100% 의무 + 반복부과 의무 + 다음 연도 가중**. 감경 80조의2/영 115조의4(소유권변경·임차인·30㎡·집합 5㎡·사용승인 당시 75%, 단서 해당 시 50%, 농어업 1/5, 1992 이전 주거 80/60%) — 가중 대상은 감경 제외.
  - `lib/calc/enforcementFine.ts`(순수·무의존, node 10케이스 검산) + `EnforcementFineSheet.tsx`(② 탭 법령근거 아래 팁 카드 + 우측 시트: 유형·시가표준액·면적·조례비율·주거특례·가중(현행/2027 토글)·감경·연 횟수·연수 → 1회/연간/누적 + 단계별 산식·근거·경고). 시뮬레이터 건폐율·용적률이 상한 초과면 팁에 초과면적 표시 + 시트 열 때 유형·면적 프리셋. 건축물대장 시가표준액 조회값 있으면 [적용] 버튼.
  - 검증: tsc 0 / eslint 0 / 브라우저 DOM — 무허가 50㎡×80만 → 2,000만, 미사용승인 3억 주거 → 300만, 용적률 320% 프리셋 793㎡.
  - **📄 계산결과 보고서 PDF**(운영자 추가 요청): `components/report/EnforcementFineDocument.tsx` — A4 1쪽(브랜드 띠·KPI 3·입력 조건표·산정 과정표·유의사항·근거 법령·절차·면책). 시트 결과 아래 [계산결과 보고서 PDF 다운로드] → `pdf().toBlob()` 즉시 생성·해제(ReportDialog 패턴). 실측 38KB·1쪽, 용적률 초과 793.4㎡+3년내 2회 가중 → 1회 5.71억·3년 17.14억 확인.

- **2026-09-04** — **일조 높이제한 2026.8.11 건축법 개정 반영 (개정 후 원칙 + 개정 전 비교) + 보고서 여백 정리** (운영자: "일조제한 바뀌었어… 개정전 클릭하면 비교해서 무엇이 좋아졌는지 확인").
  - **법령 확인(법제처 MCP)**: 건축법 제61조① 개정(2026.8.11 공포 제21880호, **2026.11.12 시행**) — 이격 기준이 시행령 86조①에서 법률 본문으로 올라오며 **3단계**: 10m 이하 1.5m / **10m 초과 17m 이하 5m 고정(신설)** / 17m 초과 h/2. 정북 인접대지가 전용·일반주거 아니면 제외 규정도 법 단서로 승격. 두 규칙은 17m에서 만나(8.5m) 차이는 10~17m 구간(층고 3.5m 기준 3F·4F)뿐이며 개정 후가 불리해지는 높이는 없음.
  - **단일 출처**: `lib/calc/sunlight.ts` — `SunlightRule("revised"|"legacy")`, `requiredSetbackM(h, rule)`(절대 이격)·`extraSetbackM`(1.5 대비 추가)·`envelopeProfile(topH, rule)`(2D/3D 사선면 꼭짓점)·`compareRulesByFloor`·`SUNLIGHT_RULE_META`. 2D 입면·3D 박스/실형상 envelope·floorTable·shadowCheck·보고서가 전부 이 함수만 사용(기존엔 `fH/2-1.5` 같은 식이 8곳에 흩어져 있었고 2D 사선과 층 후퇴가 서로 안 맞았음 — 이번에 정합).
  - **store** `sunlightRule`(기본 revised) + `ControlPanel` `SunlightRulePicker`: [개정 후(원칙) | 개정 전 보기] 세그먼트 + 3단 요약. 개정 전 선택 시 시뮬레이터 전체(2D·3D·KPI·PDF)가 개정 전으로 바뀌고 **비교 카드**(개정 전/후 실제 연면적·차이·층별 이격표·완화 문구) 표시. 실측(200평·60%·200%·3.3층): 개정 전 1,211㎡ → 후 1,229㎡(+18㎡), 3F 5.25→5.00 / 4F 7.00→5.00.
  - **보고서**: `ReportInputs.scale.sunlightRule`·`sunlightCompare`(buildInput이 반대 규칙으로 한 번 더 계산). `SunlightDiagram`을 규칙별 실제 계단으로 다시 그림(개정 후일 때 개정 전 사선을 회색 점선으로 병기), `(c-1) 일조 규칙 개정 전·후 비교` 블록(3 KPI + 층별표) 신설, 법규 검토표·부록 법령·AI 프롬프트에 규칙 명시. 학습시트 2번 섹션 신설(개정표·수혜 규모·조례 위임·시행일 안내). `LegalBasis`·CLAUDE.md §5 현행화.
  - **PDF 여백**: 공백 원인은 h2 `minPresenceAhead={300}`·h3 `{130}`(다음 내용 105mm/46mm 확보 못 하면 섹션 통째로 다음 장) → 110/60으로 완화, 3D 블록(기본뷰+남북 2컷 ≈330pt 한 덩어리)을 두 wrap 블록으로 분리, section 여백 26→18. 
  - ⚠ 시행일 전(2026.11.11까지) 접수 인허가는 개정 전 기준 — UI·시트·보고서에 명시. 조례가 더 큰 거리를 정할 수 있어 관할 확인 문구 유지.
  - 검증: tsc 0 / eslint 신규 0(3D 2141 set-state-in-effect는 다른 세션의 이웃건물 fetch, ReportDocument 미사용 변수 3건 기존) / next build ✓ / 순수함수 스모크(3.5~21m 8개 높이·프로필·GFA) / 브라우저 — 픽커·비교카드·2D 사선·3D 라벨 "일조 · 10m↓1.5m / 17m↓5m / 초과 h½" / PDF pdf.js 렌더로 페이지 여백 확인.

- **2026-09-03** — **3D 렌더 고도화 + 플렉시티급 보고서(표지·사업개요·3컷·수익 페이지) + 지오코딩 폴백 + 키 가드 보완** (운영자: "3D 스타일 고도화 · 실제 사례로 보고서를 플렉시티처럼").
  - **3D**: 환경광(three RoomEnvironment→PMREM, 외부 HDR 없음)·반구광·안개, PCF+radius 그림자, 층 번호(남측 외벽선 중점에 부착 — 비정형 필지 대응 `southEdge`)·지붕 슬래브·📏 치수선(폭·깊이·높이·정북 이격)·흰색 도시 컨텍스트(Edges)·☀️ 태양 궤적(호+9/12/15시+태양 구체). **⚠ drei `SoftShadows`(PCSS)는 three 0.184와 비호환**(unpackRGBAToDepth 제거 → 모든 표준 재질 검게) — 절대 쓰지 말 것. troika 폰트에 `↑ ☀` 글리프 없음 → 텍스트로.
  - **PDF 캡처**: `capture3D(view)` 3컷(iso/south/north) + **캡처 프레임에서만 주변 건물 숨김**(`scene.getObjectByName("neighborhood")`; 도심 밀집지는 이웃이 카메라를 가림 — 성내동 실측).
  - **보고서**: 페이지 번호 재정렬(1 사업개요(신설)·2 요약·3/3-1 규모·4 주차·5 비용·6 사업성·7 수익추정(신설)/7-1 시세표·8 분석·9 부록). 표지 = 3D 히어로+위치도+KPI 4타일. 사업개요 = 토지표·규모 KPI·층별 면적 스택(SVG)·수익 요약·3컷. 수익 페이지 = 분양/월세 시나리오·총수입 vs 사업비 막대·결론 3문장. 화면 💰카드와 PDF는 `lib/report/revenue.ts` 단일 계산원. **PDF 글리프**: Pretendard에 ⚖·☐·📌·🚗 없음(fontTools cmap 확인) → ※·□·■·제거. SvgText는 `style.fontFamily:"Pretendard"` 필수(없으면 한글·㎡ 깨짐). TwoColTable 줄무늬.
  - **지오코딩 폴백**: `/api/geocode` 카카오 실패/키없음 → VWorld 지오코더(type=parcel). `level4LC`가 19자리 VWorld PNU(산 1/2)라 건축물대장 규약(0/1)으로 변환. **`domain` 파라미터 붙이면 500** — 붙이지 말 것. 로컬은 카카오 키가 Secret이라 이 폴백으로 E2E.
  - **키 가드 버그 수정**: data.go.kr는 키 오류를 **HTTP 403 + 오류 XML**로 주는데 `!r.ok → 본문 버림`이라 판정 불가였음(로컬 재현). 본문 항상 읽고, `okCalls===0`이면 사유 없어도 503. 죽은 키로 use-prices·land-trades 503 실측.
  - **로컬 E2E 장치**: `/api/usage` DEV_BYPASS(`NODE_ENV=development` + `.env.local DEV_BYPASS_USAGE=1`) — 프로덕션 불가. 로컬 DATAGO_KEY도 새 키로 교체. PDF 검증은 브라우저 `URL.createObjectURL` 훅으로 blob 회수 → PyMuPDF 페이지 이미지.
  - 검증: 성내동 562 실사례 — 조회→다세대 3세대→💰 16.86억/월 214만→12쪽 PDF(표지·개요·3컷·수익 페이지 이미지 확인). tsc 0 / eslint 기존 1건 외 0.

- **2026-07-20** — **지적도 폴리곤 근사 면적 최후 폴백 (행정구역 개편 필지 대응)** (운영자: "운북동 1257-78 실거래 추정가 안 나옴").
  - **원인**: 2026.7.1 인천 행정구역 개편(중구 영종도 → **영종구 신설**, 시군구코드 28155)으로 카카오 지오코딩은 새 PNU를 주는데 **VWorld NED 토지특성이 새 PNU를 모름**(구 중구 코드로도 없음 — DB 미갱신) → 면적·공시지가·지목 전부 빈값 → 추정가(중앙값×면적) 계산 불가. RTMS 실거래는 신코드로 이미 조회됨(표본 49건 존재).
  - **수정**: `/api/landarea`에 3번째 폴백 `fromCadastralPolygon` — 건축물대장·NED 모두 면적 없으면 연속지적도 폴리곤(`fetchVworldParcelPolygon`)의 shoelace 면적(`buildParcelShape`) + 지번 접미 지목(`normalizeJimok`). `source:"cadastral"` + "지적도 근사" 라벨 + 등록 면적과 다를 수 있음 message. LandLookup `LandArea.source` 타입·라벨 확장.
  - 검증: 프로덕션 — 운북동 1257-78 `{area:1350.5, source:"cadastral", jimok:"대"}` + land-trades 추정가 **7.29억**(같은 법정동·건축지목 49건) 계산 확인. tsc 0 / build ✓.
  - ⚠ NED가 영종구·제물포구 PNU를 갱신하면 자동으로 NED 우선으로 복귀(폴백은 면적 없을 때만). 공시지가는 여전히 미제공 — 배수(ratioToJiga)만 생략됨.

- **2026-08-17** — **고도화 1~3순위: 전국 조례 자동 적용 + 규제 체크리스트 카드 + 승강기 검증** (운영자 요청: "1순위부터 3순위 순서대로").
  - **[1순위] 전국 지자체 도시계획조례 자동 적용**: 그동안 서울 조례값을 전국에 적용 — 지방 땅이 서울 기준으로 검토돼 규모가 틀리게 나왔음. `lib/data/ordinance-density.json`(mrk-realestate/공법규제분석 앱, 대표 감수, 전국 184개 시·도/시·군·구) 채택 — 건축이야기 조례 데이터는 "자동추출-검증필요" 상태라 미채택. `lib/ordinance-db.ts`가 법정동코드로 지자체 조례를 찾아 store에 override(서울은 zones.ts 정본 유지, CBD 특례 보존). ControlPanel에 "○○ 도시계획조례 자동 적용" 배지+원문링크. ⚠ 184개 중 광역시급 9곳만 조문 링크 정확, 나머지 175곳은 수치만 검증됨(링크는 검색 안내로 대체) — 정직하게 명시.
  - **[2순위] 규제 체크리스트 카드**: 지번 조회 직후 추가 API 호출 없이 "이 땅의 걸림돌"을 즉시 요약. `lib/regulation-checklist.ts` — 토지이용계획 위험 키워드(개발제한구역 등 danger/농업진흥구역 등 warning) + 농지·산지 부담금 간이 추정(1순위 이전 법령정합 작업의 현행 공식 재사용) + 정북 일조권 대상 안내. `RegulationChecklist` 컴포넌트, LandLookup ① 탭 최상단 삽입.
  - **[3순위] 가설계 법정 승강기 검증**: 세대수만 뽑고 승강기 자리가 있는지 확인 안 하던 것을 보완. `lib/calc/elevator.ts` — 건축법 64조 + 「건축물의 설비기준 등에 관한 규칙」 별표1의2(법제처 원문 확인) 그대로 구현, 15개 용도를 3개 그룹에 매핑. `calculateSchematic`에 usage 파라미터 추가 → 법정 대수×개략면적이 코어 면적에 들어가는지 검증, SchematicPlanner에 충족/부족 카드.
  - 검증: 3개 기능 모두 tsc 0/eslint 0/build 0 + 순수 함수 노드 스크립트 검증(1순위 9항목/2순위 9항목/3순위 12항목) + 브라우저 임시 렌더 확인 후 정리. 프로덕션 배포 5건 전부 READY, 주요 페이지 200 확인.

- **2026-08-16** — **시뮬레이터 법령 정합 전수검증 — 현행 법령 대조 6건 교정** (운영자 요청: "값이 법령에 어긋난 것 없는지 하나씩 확인").
  - 법제처 MCP로 현행 원문 대조: 건축법 시행령 86조 / 주차장법 시행령 별표1 / 서울 주차 조례(2026.7.13) 20조·별표2 / 농지법 시행령 53조·시행규칙 47조의2 / 산림청 고시 제2026-16호 / 개발이익환수법 13조 / 국토계획법 시행령 84조.
  - **교정 6건**: ① 정북 일조는 전용·일반주거만 — 준주거 적용 제거(`Zone.sunlight` 플래그 분리, 규모 과소 해소) ② 공장 350㎡당(별표1 7호)·창고 400㎡당(8호) 분리 + 위락(1호 100㎡당) 신설 ③ 서울 조례 실값 공장 233·창고 267 (지역 DB class100~400 재편, 부산·인천·대구 세분값은 시행령 폴백 명시) ④ 다가구 = 주택건설기준 27조 준용(세대 기준)으로 전환 ⑤ 주차 끝수는 0.5 반올림·1대 미만 0대(비고 6호) — `legalRoundSpaces` (기존 무조건 올림 과대) ⑥ 농지부담금 진흥지역 안 30%/밖 20% 차등 + 산지 공시지가 가산 0.1%(기존 1% — 10배 과대)·상한 8,340원·보전 배율은 기본단가에만.
  - UI: 농지 안/밖 프리셋 칩, 산지구분 3단가 프리셋(준보전 8,340/보전 10,840/제한 16,680 — 2026 고시), 준주거 일조 자동 OFF 안내, 학습시트 문구 현행화.
  - **수기 검산 30항목 통과** (scratchpad smoke.ts — 일조 층별 합계, 주차 반올림 경계 10.1/10.5/0.67, 부담금 상한 캡, 41.06억 회귀).
  - ⚠ 남은 확인: 부산·인천·대구 조례 공장/창고 세분값 원문 재확인(현재 시행령 350/400 폴백), 2026 고시 보전산지 단가 10,840원은 배율(130%) 파생값 — 고시 원표(이미지) 대조 권장.

- **2026-08-08** — **조회 이력 서버 저장(기기 간 유지) + 내 자료 CSV 다운로드** (운영자 요청: "자기가 실행했던 자료를 다운받고, 나중에 또 들어왔을 때 저장되게").
  - **서버 저장 전환**: 기존 이력은 LocalStorage 뿐(브라우저 단위) → `gyumo_history` DB가 정본. `/api/history` GET/POST/DELETE — 세션 쿠키 + RLS(own_*), 서버 키 미사용. 같은 필지 재조회는 `(user_id,pnu)` 유니크 인덱스 위 upsert(행 증식 없음, created_at 갱신으로 최근순 반영).
  - **다운로드**: `/api/history/export` — 본인 이력 CSV(조회일·주소·PNU·용도지역·면적㎡/평·지목·추정가·공시지가, BOM). ProjectHistory 헤더에 [📥 자료 다운로드].
  - **이중 기록**: LandLookup 조회 성공 시 로컬(즉시 표시) + 서버 POST(fire-and-forget). ProjectHistory 는 서버+로컬 병합(pnu 최신 우선), **예전 브라우저 저장분 최초 1회 자동 이관**(upsert 라 재실행 무해). 삭제는 서버+로컬 동시.
  - **DB 마이그레이션 `gyumo_history_server_sync`**: own delete/update 정책 추가(기존 read/insert 뿐 — 본인 삭제 불가였음) + 유니크·최근순 인덱스.
  - 검증: tsc 0 / eslint 0 / build 0. 로그인 흐름(이력 표시·이관·다운로드)은 프로덕션 운영자 확인 필요.

- **2026-07-19** — **크레딧 신청 즉시 알림 + 구매자 분류 + 구글 가입자 프로필 완성 보너스(+3크레딧)**.
  - **신청 즉시 인지**: `/api/credits` POST 성공 시 관리자 메일(`lib/notify/credit-request.ts`, 입금자·플랜·금액·[승인하러 가기] 버튼) + 관리자 대시보드 최상단 초록 배너 "입금 확인 대기 N건"(pending 신청, admin RLS로 조회).
  - **구매자 별도 관리**: 구매자 = `gyumo_credit_batches.source='purchase'` 보유자. 회원명단에 💳 구매자 배지 + 분류 select(전체/구매자/구글 전체/구글·정보 확인/구글·정보 미입력), 관리자 CSV·구글시트 CSV에 가입경로·크레딧구매 열 추가.
  - **구글 가입자 보너스**: `app/actions/profile.ts` `saveProfileInfo` — 이름·전화 저장 + 구글 가입자에 한해 1회 3크레딧(source `profile_bonus`, 무기한). 이중 지급 방어 2중(존재 확인 + DB 유니크 인덱스 `gyumo_credit_batches_once_per_source`, 23505는 기지급 처리). 지급 RPC가 service_role 전용이라 서버 키로 호출. 노출 지점: ① `/consent`(구글·전화 미입력 시 선택 입력란+안내) ② `/account`(미입력 시 입력 카드, 저장 결과 배너).
  - **⚠ 핵심 발견**: 구글 가입자 16명 **전원 이름 자동 보유** — 가입 트리거가 구글 프로필 이름을 가져옴. 따라서 "본인 확인" 판별은 이름이 아니라 **전화번호 입력 여부**(우리 폼으로만 채워짐)로 함. 분류 라벨도 "정보 확인(전화 입력)"으로.
  - **DB 마이그레이션 `gyumo_signup_provider_and_bonus_guard`**: `gyumo_profiles.signup_provider` 추가 + auth.users에서 백필(구글16/이메일35/미기록0) + `gyumo_handle_new_user` 트리거가 provider 기록하도록 갱신 + 1회성 보너스 유니크 인덱스.
  - 검증: tsc 0 / eslint 0 / build 0 / DB 스모크(백필·인덱스·구매자 2명 집계). 로그인 필요 화면(관리자 배지·보너스 흐름)은 프로덕션에서 운영자 확인 필요.
  - ⚠ 참고: `"use server"` 파일은 async 함수만 export 가능 — 상수는 `lib/credits.ts`로(PROFILE_BONUS_CREDITS).

- **2026-07-18 (4)** — **등급 토글 + 등급 저장 버그 수정 + 가입 알림·시트 연동 + 반응형 깨짐 수정**.
  - **🐛 VIP·미스터홈즈센터·멘토스쿨 등급 저장 실패**: DB CHECK 제약(`일반회원/정회원/미스터홈즈/스텝`)과 앱 `ALL_ROLES`(`일반회원/정회원/VIP/미스터홈즈센터/멘토스쿨/스텝`)가 어긋나 3개 등급이 거부됨(정회원·스텝만 성공). **크레딧 승인과의 충돌 아님** — 승인은 `role='일반회원'`일 때만 정회원으로 승격. 마이그레이션 `gyumo_align_role_check_with_app`로 제약을 앱 목록과 일치(사용 0건 `미스터홈즈`는 `미스터홈즈센터`로 이관 후 제거). **재발 방지**: 관리자 대시보드·마이페이지·회원표가 각자 들고 있던 등급 표(셋 다 구버전 4개)를 제거하고 `lib/membership.ts`의 `ROLE_META`·`PAID_ROLES`·`roleColor()`·`roleDesc()` 단일 출처로 통합. 대시보드 "정회원 이상" 집계가 VIP·멘토스쿨·미스터홈즈센터를 누락하던 것도 수정.
  - **등급 토글**: 배지+드롭다운+[저장] 3단계 → 6등급 세그먼트 토글, 클릭 즉시 저장(낙관적 갱신, 실패 시 이전 등급 복구).
  - **가입 알림**: `lib/notify/email.ts`(Resend HTTP 직접 호출, 패키지 없음 — 키 미설정·실패를 전부 삼켜 가입을 막지 않음) + `lib/notify/new-signup.ts`(`gyumo_profiles.signup_notified_at`으로 중복 방지, **먼저 도장 찍고 발송**해 동시 요청 이중 발송 차단). 이메일 가입·구글 콜백 양쪽 연결. 관리자 대시보드에 최근 7일 신규 가입 배지.
  - **구글 시트 연동**: `/api/sheet/members?token=` CSV(IMPORTDATA 전용, 시트는 세션 불가라 토큰 인증, `no-store`). 프로덕션 검증 — 토큰 없음·오답 401, 정답 시 8열 CSV 정상.
  - **⚠ Resend 제약**: 도메인 인증 전에는 **계정 주소(ko37258@gmail.com)로만 발송 가능** → `scko@mrhomes.co.kr` 수신 403. `ADMIN_NOTIFY_EMAIL`을 ko37258@gmail.com으로 설정. 회사 도메인 수신을 원하면 resend.com/domains에서 mrhomes.co.kr 인증 필요. 발송 키는 `Sending access` 권한이라 `GET /domains`는 401(정상).
  - **환경변수 등록 완료**(Vercel CLI, Production): `SHEET_TOKEN`·`RESEND_API_KEY`·`ADMIN_NOTIFY_EMAIL`.
  - **🐛 반응형 깨짐 2건**: ① 마케팅 Nav가 375px에서 항목이 눌려 **글자가 세로로 한 자씩** 쪼개짐 → `whitespace-nowrap`+`shrink-0`, 모바일 2행(브랜드/메뉴)+메뉴만 가로 스크롤, 여백 축소, CTA 라벨 단축(모바일 "시작하기"). ② 건축이야기가 **761~980px 구간에 CSS 규칙이 없어** 문서폭 954px로 가로 스크롤 발생(원본 CSS는 ≤760·≥980만 처리) → 해당 구간만 보정. 검증: 8개 페이지 × 360/768/1280px + 건축이야기 8개 폭 — 가로스크롤·글자잘림·세로쪼개짐 0건.

- **2026-07-18 (3)** — **크레딧 E2E 검증 완료 + 미동의 상시 차단 + 오픈 리다이렉트 취약점 수정**.
  - **크레딧 E2E는 이미 통과**(운영자가 선행 테스트): `ko3725858@gmail.com` — 신청(30회·25,000원·김경민/4321) 06:04 → 승인 06:06 → **36크레딧 지급**, 만료 2026-09-18(승인 **+2개월** 정확), **일반회원 → 정회원 자동 승격**, 조회 1건 차감 시 **가입분(무기한 3) 아닌 구매분(36→35)에서 먼저 차감**(만료 임박 우선 설계대로). 신청→승인→지급→승격→차감 전 구간 정상.
  - **🐛 미동의 원인**: 동의 검사가 `/auth/callback` **한 곳뿐** → ① 이메일 로그인은 미검사 ② 구글도 한 번 건너뛰면 재노출 없음. 실제로 회원 7명 중 **6명 agreed_terms=false**. **수정**: `proxy.ts`에 상시 게이트 — 로그인 사용자가 `GATED_PREFIXES`(/simulator·/credits·/account·/settings·/admin) 접근 시 미동의면 `/consent?next=`로. 마케팅 경로(/, /pricing, /building-law)·/consent·/login·/api는 게이트 밖(무한 루프 없음). 프로필 조회 실패는 **fail-open**(장애가 서비스 잠금으로 번지지 않게).
  - **🔒 오픈 리다이렉트 (신규 발견)**: `next`·`redirect` 쿼리를 검증 없이 `redirect()`에 전달 → `?next=https://악성사이트`로 **로그인 직후 외부 피싱 유도 가능**했음. `lib/auth/safe-next.ts` 신규(`/`로 시작 + `//` 아닌 내부 경로만 허용) → 콜백·signIn·agreeTerms·consent 페이지 4곳 적용. **프로덕션 검증**: `https://evil…`·`//evil…`·`/%2f%2fevil…` 3종 전부 `/login?redirect=%2Fsimulator`로 무력화, 정상 경로 `/account`는 그대로 보존.
  - 동의 화면 문구를 소셜·이메일 양쪽에 맞게 수정(기존 이메일 회원도 이 화면을 보게 되므로 "구글 계정 제공분" 한정 표현 제거).
  - 검증: tsc 0 / eslint 0 / build 33 라우트 / 프로덕션 비로그인 회귀 없음(/, /pricing, /building-law, /simulator, /credits, /login 전부 200 · /consent만 로그인 유도 307).
  - ⚠ **로컬 .env.local은 Supabase placeholder라 로그인 상태 검증 불가** — 미동의 계정 로그인 시 동의 화면 노출은 운영자 확인 필요.

- **2026-07-18 (2)** — **건축이야기(MR.K의 건축규제 이해하기)를 gyumo 내부로 편입** (운영자 요청: "별도 사이트로 하지 말고 gyumo 안에서 돌게").
  - **원본 분석**(mrk-building-law.netlify.app): `index.html`(18KB)+`script.js`(78KB)+`styles.css`(61KB)+`ordinance-data.js`(2MB, `window.ORDINANCE_DATA`) + 이미지 1장. **순수 HTML/CSS/바닐라JS — 프레임워크·빌드도구 없음, fetch/API/폼 전송 0건, 링크 전부 내부 앵커.** 자체 헤더·내비 + 테마 4종(토스·클로드·스트라이프·다크)·글씨체 4종 전환기 보유.
  - **방식 선택**: ① **정적 클론(채택)** — `public/building-law/`에 그대로 + 리라이트. 원본 100% 보존·변환 리스크 0·CDN 정적 서빙(함수 비용 0). ② iframe — 이중 스크롤 + 앵커(`#top` 등) 전면 의존이라 깨짐, 헤더 2중. ③ React 이식 — 자체 테마 4종이 gyumo 테마 5종과 충돌, 사실상 재설계라 실익 없음.
  - **구현**: `next.config.ts` rewrite `/building-law` → `/building-law/index.html`. **⚠ 함정**: 끝 슬래시 없는 `/building-law`에서 상대경로가 루트로 풀려 css/js/데이터 전부 404 → **index.html 자산 경로를 `/building-law/...` 절대경로로 고정**해 해결. 상단에 gyumo 복귀 띠(`.gyumo-backbar`, 테마 무관하게 네이비 #020425 + 골드 #FFCF0D 고정) 추가. Nav "건축이야기" 외부 링크 → `/building-law`.
  - 검증: tsc 0 / eslint 0 / build 33 라우트 / **프로덕션(`edacc75`) — ORDINANCE_DATA 로드(용도지역 21·시도 10), 경기 선택 시 결과 10,108자 출력, 용도 29종·개념 6종 렌더, 복귀 띠 클릭 → `/` 이동, 콘솔 에러 0.**
  - ⚠ 남은 건: ① 원본의 히어로 이미지 `assets/mrk-interview.jpg`가 **넷리파이 원본에서 이미 404**(클론 문제 아님) — 파일 확보 시 `public/building-law/assets/`에 투입 ② 같은 콘텐츠가 넷리파이·gyumo 2곳에 존재 → **넷리파이를 `gyumo.vercel.app/building-law`로 리다이렉트해 원본 일원화 권고**(운영자 결정 대기).

- **2026-07-18** — **랜딩·요금제를 현행 크레딧 제도로 재작성 + 입금 계좌 확정** (운영자 요청: "현재 우리 제도로 다시 설명하는 칸 + 내용 고도화 + UI 도 AI 스타일 안 나게").
  - **입금 계좌 확정**: `lib/credits.ts` BANK_INFO = **카카오뱅크 3333-37-3784694 / 예금주 고상철**. (운영자 조치 3건 중 마지막 항목 완료 — 환경변수 `NEXT_PUBLIC_BANK_*` 미설정 시 이 값 사용.)
  - **랜딩(`app/(marketing)/page.tsx`) 전면 재작성**: 없어진 제도(일 3건 무료 / Pro 월 19,900 / Business 월 99,000 / 가맹점·멘토스쿨 특별플랜)를 설명하던 PRICING TEASER·FINAL CTA 문구를 폐기. 신설 — ① **크레딧 제도 섹션**(네이비 풀블리드: 가입 3크레딧 / 10회 1만원 12크레딧 / 30회 2.5만원 36크레딧(골드 강조) + 송금→신청→3시간 내 지급→정회원 전환 4단계 + 승인 후 2개월 유효 안내 + 계좌 표시) ② **기능 소개를 현재 4단계 도구**(토지가치분석·규모검토·비용·사업성)로 갱신 — 조회/계산/검증 3등분 카드 → 번호(01~04) 매긴 세로 스텝 + 태그 칩. 헤드라인 "지번 한 줄로 땅값부터 사업성까지", CTA는 `/signup`(무료 3회)로.
  - **요금제(`pricing/page.tsx`) 재작성**: Free/Pro/Business + 토스 정기결제·환불 FAQ 폐기 → 크레딧 3종 + 충전 절차 4단계 + FAQ 6종(차감 시점·재조회 차감·만료 우선순위·계좌이체 한정·법령 근거·감정평가 아님).
  - **AI 티 제거**: SCROLL 힌트, `# SCALE REVIEW ·` 섹션 아이브로, ⚖️ 등 이모지 장식, 3등분 균등 카드 제거. 레이아웃 계열을 섹션마다 다르게(히어로 / 세로 스텝 / 네이비 타일+절차 / 정의목록 split / CTA). 브랜드 네이비 #020425 + 골드 #FFCF0D와 자동차 애니메이션은 유지.
  - `privacy/page.tsx` 기존 react/no-unescaped-entities 오류 2건 동시 수정.
  - 검증: tsc 0 / eslint 0 / `next build` 0 오류 / 로컬 렌더 확인 / **프로덕션(`3e4ba7c` → READY) 검증 — 계좌·크레딧 섹션·무료 3회 CTA 노출, "일 3건"·"19,900"·"SCROLL" 전부 사라짐 확인**.
  - ⚠ 남은 확인: 정회원 신청 → 관리자 승인 → 크레딧 지급·정회원 승격 E2E(운영자가 신청, 관리자 화면에서 승인 확인 필요).

- **2026-07-17 (17)** — **크레딧 과금 시스템 + 구글 로그인 + 정회원 신청·승인** (운영자 요청).
  - **정책 확정**: 1회 조회 = 1크레딧 / 10회 신청 1만원 → 12크레딧 / 30회 신청 2.5만원 → **36크레딧**(운영자 확정, 원문 "3크레딧"은 오타) / 유효기간 **승인(지급) 후 2개월** / 가입 시 **무료 3크레딧 1회**(이후 활동 보고 관리자 지급). 기존 "일 3건 리셋" 모델 폐기.
  - **DB `supabase/schema_credits.sql`**(멱등, 추가 마이그레이션): `gyumo_credit_batches`(배치별 만료), `gyumo_credit_requests`(입금 신청), profiles에 `credits`·`region` 추가. RPC — `gyumo_credit_balance`/`gyumo_credit_next_expiry`/`gyumo_consume_credit`(만료 임박 배치 우선 원자적 차감)/`gyumo_grant_credits`. `handle_new_user` 트리거 교체(프로필 + 가입 3크레딧, 이메일·구글 공통) + 기존 회원 소급 3크레딧.
  - **구글 로그인**: `components/auth/GoogleButton.tsx`(signInWithOAuth → `/auth/callback`) — 로그인·가입 페이지 상단에 배치, 가입 페이지에 무료 3크레딧 안내 배너.
  - **`/api/usage` 크레딧 기반 재작성**: 비로그인 allowed=false, 관리자·스텝 무제한(차감 없음), 그 외 잔액 기반. 응답에 `credits`·`nextExpiry`·`unlimited` 추가(기존 필드 호환 유지).
  - **신청 흐름**: `/credits` 페이지(잔액 → 안내 4문구 원문 → 요금제 선택 → 입금 계좌 → 입금자 성함·전화 뒤4자리 + 정회원 정보(회사·관심지역) → 신청, 내 신청 내역) + `/api/credits`(pending 중복 방지, service role insert).
  - **관리자 승인**: `/admin/credits` + `/api/admin/credits` — 승인 시 크레딧 지급(승인+2개월 만료) + 일반회원 → **정회원 자동 승격**, 반려 지원. 관리자 네비에 "크레딧 신청" 추가.
  - **UI 연동**: LandLookup 배지 "크레딧 N개"(3개 이하 주황·0개 빨강) + [+ 충전] + 소진 시 정회원 신청 CTA, 마이페이지 크레딧 잔액·만료일·충전 버튼.
  - 검증: tsc 0 / eslint 0 / `next build` 0 오류(신규 라우트 4종 포함).
  - ⚠ **운영자 조치 3건**: ① Supabase SQL Editor에서 `supabase/schema_credits.sql` 실행 ② Supabase → Authentication → Providers → **Google 활성화** + 리디렉션 URL에 `https://gyumo.vercel.app/auth/callback` 등록 ③ `lib/credits.ts`의 `BANK_INFO`를 실제 계좌로 교체(또는 `NEXT_PUBLIC_BANK_NAME`/`_ACCOUNT`/`_HOLDER` 환경변수 설정).

- **2026-07-17 (16)** — **㎡↔평 표시 단위 토글 + 원 단위 가독성** (운영자 피드백).
  - `store/unit.ts`(persist `gyumo_area_unit`) + ① 지번 조회 헤더에 [⇄ ㎡ 기준/평 기준] 토글 칩 — 플렉시티 [⇄ 평] 대응.
  - 단위 연동 표시: 기본정보 면적(순서 스왑)·합필 합계/행·공시지가(원/㎡↔원/평 환산)·추정가 보드 서브·토지 실거래 행(면적·단가·헤더)·신축 시세(중앙값·괄호에 반대 단위 병기)·실거래 사례 행·프로젝트 이력.
  - 원 단위 가독성: 공시지가 `6,061,000원/㎡ (약 606만원/㎡ · 2026년)` 콤마+괄호 병기. `lib/utils/area.ts`에 `AreaUnit`·`formatAreaBy`·`formatAreaShortBy`·`formatManPerBy`·`formatManPerShortBy`·`formatWonSmart` 추가.
  - 프로덕션 검증(성내동 562): 토글 후 61평 (201.6㎡) / 20,036,363원/평 (약 2,004만원/평) / 거래행 3평·9,311만 / 신축 4,110만/평(㎡당 1,243만) — 환산 수치 전부 수기 일치.

- **2026-07-17 (15)** — **전체 오류 점검 + 탭 스타일 회귀 수정**.
  - 점검 범위: `next build`(0 오류·33 라우트) / tsc 0 / eslint(신규 0 — 기존 3건: privacy 따옴표 escape, MarketInsight·NearbyLandPrice set-state-in-effect) / 프로덕션 API 17종 전부 200 / 브라우저 E2E(성내동 562 조회 8요소·4탭 순회·3D 캔버스·용도별 팝업·이력·보고서 체크박스·PDF 생성) / 콘솔 에러 0.
  - **🐛 발견·수정: 탭 트리거 스타일 회귀** — base-ui Tabs가 `data-state` 대신 **`data-active`(활성 시 존재) + `aria-selected`**를 쓰는데 StepTrigger가 `data-[state=active|inactive]` 변형 사용 → 죽은 선택자(카드·배지·활성 강조 전멸). TabsList 내장 `group-data-horizontal/tabs:h-8`(32px, 변형 셀렉터라 `h-auto`보다 우선)이 4탭 개편 후 탭 줄을 본문 위로 겹치게 함. **수정**: `data-active:`/`aria-[selected=false]:`/`group-data-active:`/`group-aria-[selected=false]:`로 교체 + `h-auto!`(important). 프로덕션 검증 — list 높이 자동(2줄 134px), 활성 코랄 보더·그라디언트, 비활성 0.6 투명+회색 배지, 겹침 없음.
  - ⚠ 참고: 커스텀 Tabs 트리거 스타일링 시 `data-[state=...]` 금지 — 이 프로젝트 base-ui 버전은 `data-active`(presence)·`aria-selected`만 노출.
  - ⚠ PDF 생성(토지정보+용도별시세 포함 7~8페이지)이 헤드리스 테스트에서 메인스레드 1분+ 블로킹 후 정상 완료 — 실기기 체감 확인 필요, 느리면 신규 페이지 경량화/워커 검토.

- **2026-07-17 (14)** — **용도별 분양가·임대료 팝업 + 보고서 수록 항목 체크 + 프로젝트 이력** (운영자 피드백 3종).
  - **`/api/use-prices` 신규**: RTMS 9종 12개월 집계 — 매매(단독·다가구 SHTrade/다세대연립 RHTrade/아파트 AptTrade/오피스텔 OffiTrade) + 월세(각 Rent, 평당 월세 중앙값) + 상업 층별(NrgTrade). **SHTrade·SHRent·OffiTrade도 계정에 승인돼 있음 확인**(역삼동 단독 4,039만/평 4건 등 전 카테고리 실데이터). 서비스×월 108호출 → 동시성 20 제한 + lawdCd 6h 캐시.
  - **UsePricesDialog**: 플렉시티식 표 3개(분양가/임대료/상가 층별) 팝업 — 면적기준·표본수·법정동/시군구 근거 표기, 공급면적 전환(⑥ 가설계 전용률 연동, 기본 78%). 결과는 useUsePricesStore 캐시 → 보고서 주입.
  - **보고서 수록 항목 선택**: ReportDialog에 📑 체크 6종(토지 정보·용도별 시세표·비용 페이지·사업성·주변 시세·3D 캡쳐) — 미조회 항목 자동 비활성+사유 표기, 해제 시 PDF·AI 프롬프트에서 제외(`applySections`, `includeCostPage`). ReportDocument에 UsePricesPage(선택 수록) + CostPage 게이트.
  - **📁 프로젝트 이력**: store/history(zustand persist, LocalStorage `gyumo_project_history`, 최대 100건) — 조회 성공 시 자동 기록(주소·면적·용도지역·추정가·일시), ① 탭 하단 카드에서 최근순/지번순 정렬·클릭 재조회(딥링크 ?address=)·개별/전체 삭제.
  - 프로덕션 E2E(역삼동 825-3): 팝업 표 — 아파트 7,402만/평(356건)→공급전환 5,774만, 다가구 월세 8만/평(1,430건), 상가 1층 6,128만/평 등 전 행 표시 ✓ / 이력 카드 1건 기록 ✓ / 보고서 체크박스 — 조회된 항목(토지·용도별) 활성, 미조회(사업성·주변시세) 비활성 ✓.

- **2026-07-17 (13)** — **신축 시세 실거래 사례 목록 + 테마 드롭다운 지도 가림 수정** (운영자 피드백: "플렉시티처럼 실제 거래금액을 보여줘야 이해가 됨" + "잘리는 현상").
  - `/api/newbuild-price`: 집계(중앙값)에 더해 **실제 거래 사례 최신순 10건씩** — `residential.tradeSamples`(단지명 mhouseNm·계약연월·층·전용㎡·거래가·㎡당·준공연도), `jeonseSamples`(보증금), `commercial.samples`(층·용도·건물㎡). LandLookup 신축 시세 카드에 [매매]/[전세]/[상가] 배지 행(기본 매매3·전세2·상가2 → [N건 더보기 ∨] 시 각 10건).
  - **ThemeQuickToggle 드롭다운 z-50 → z-[1200]**: ① 탭 신설로 지도(leaflet pane 400·컨트롤 1000)가 헤더 바로 아래에 오면서 드롭다운이 지도에 덮여 잘리던 현상 해결.
  - 프로덕션 E2E(역삼동 825-3): 사례 행 "매매 2026.06 · S클레스4차 3층 · 29.86㎡ (2023년식) — 7.20억 (2,411만)" 등 + [23건 더보기] → 30행 전체 펼침·접기 확인. 드롭다운 elementFromPoint 검사 — 지도 위에서 5개 테마 전부 노출·비가림 확인.

- **2026-07-17 (12)** — **실거래 사례 더보기 + 중복 신고 제거(배수 정확도)** (운영자 피드백: "비교 대상을 더 보고 싶으면 클릭해서 더 볼 수 있게, 배수를 더 정확하게").
  - LandLookup 거래 리스트: 기본 4건 → [N건의 거래 사례 더보기 ∨]/[접기 ∧] 토글(API 최대 20건). 표본 > 표시 건수면 "추정가·배수는 전체 표본 중앙값 기준" 안내.
  - `/api/land-trades`: **같은 계약연월·일·지번·면적·금액 중복 신고 dedup** — 동일 거래 2~3중 신고가 중앙값·배수를 왜곡(역삼동 825-3 실측: 207억 거래 중복 포함 시 표본 10건·0.7배 → 제거 후 8건·**1.02배**, 추정 250.7억 → 364.2억).
  - 프로덕션 E2E(역삼동 825-3): 카드 8건 표본 표기 + 더보기 클릭 → 8건 전체 + 접기 버튼 확인.

- **2026-07-17 (11)** — **① 토지가치분석 탭 신설(플렉시티 흐름) + AI 보고서에 토지 데이터 주입 + 서버 내장 분석 키 폴백**.
  - **[A] 시뮬레이터 4단계 재구성**: ① 토지가치분석(지도 기본 펼침 + 지번 조회 + 추정가·실거래·건축물대장·신축시세) → ② 규모 검토 → ③ 비용 → ④ 사업성. Tabs controlled(`useState`)로 전환, ① 하단에 [🏗️ 규모검토 하기 →] CTA(플렉시티 [기획설계 하기] 대응, landinfo store 조회 완료 시 자동 반영 안내). MapPicker `autoLookup` — 단일 모드에서 **필지 클릭 = 즉시 조회**(확인 버튼 생략, "조회 1회 차감" 안내). LandLookup `defaultShowMap`.
  - **[B] NED 토지특성 확장**: `fetchVworldLandChar`에 도로접면(roadSideCodeNm)·형상(tpgrphFrmCodeNm)·지세(tpgrphHgCodeNm)·이용상황(ladUseSittnNm) + `fetchVworldLandUseAttr`(getLandUseAttr, 토지이용계획 지역·지구 목록, 저촉 표기) 신규. `/api/landarea` pass-through(`roadSide/landShape/landHeight/landUse/useAttrs`). LandLookup에 "🧭 토지특성·토지이용계획" 카드(칩 + 지역·지구 배지 12개 제한). ⚠ getLandUseAttr 응답 필드는 로컬 placeholder 키라 미검증 — 프로덕션 실키로 확인 필요.
  - **[C] 보고서 주입**: `store/landinfo.ts` 신규(조회 스냅샷 — 토지특성·추정가·신축시세·건물추정가·인허가 3건). `ReportInputs.land`(`ReportLandInfo`) + buildInput(주소 일치 시만 포함) + prompts.ts `buildLandSection`([토지 정보·시세 분석] 섹션 + 토지 매입가 적정성·지역지구 저촉 리스크 지시) + ReportDocument SummaryPage `LandInfoBox`(TwoColTable + 감정평가 아님 면책).
  - **[D] AI 분석 서버 키 폴백** ("분석 도구가 설정되지 않았습니다" = BYOK 키 미등록이 원인): `/api/ai/analyze`에 GET(serverGemini/serverClaude 가용 여부) + POST 폴백(apiKey 없으면 `GEMINI_API_KEY`→`ANTHROPIC_API_KEY` 순 서버 환경변수 자동 선택, BYOK는 그대로 우선). analyze.ts `fetchServerKeys` + provider 없으면 `{input}`만 POST. ReportDialog — 열 때 GET 1회, 서버 키 있으면 "✓ 분석 준비 완료 — 별도 설정 없이 바로 분석됩니다" + 버튼 활성, 디버그 패널에 서버 키 상태. **Claude 모델 `claude-3-5-sonnet-20241022`(2025-10 은퇴, 404) → `claude-sonnet-5` 교체**(thinking disabled — JSON 추출 작업, content에서 text 블록 탐색으로 견고화). ⚠ **운영자 조치: Vercel gyumo 프로젝트에 `GEMINI_API_KEY`(권장, 무료 티어) 또는 `ANTHROPIC_API_KEY` 환경변수 등록해야 서버 분석 작동**.
  - 검증: tsc 0 / eslint(신규 에러 0 — privacy·MarketInsight·NearbyLandPrice는 기존 건) / 로컬 — 4탭 렌더·지도 기본 펼침·클릭 즉시 조회 안내·CTA→② 전환·ReportDialog GET 200 + 게이팅 확인. 실키 필요한 항목(NED 신규 필드·getLandUseAttr·서버 분석)은 배포 후 프로덕션 확인.

- **2026-07-17 (10)** — **Phase D 심화(가설계→사업성 원클릭 + 3D 세대·코어) + real-estate-infographic 연동 버튼**.
  - store: `schematicUnitSqm`/`schematicEfficiencyPct`(⑥↔3D 공유) + `newbuildResUnitWon`(지번 조회 시 신축 주거 ㎡당 시세 자동 저장). SchematicPlanner 로컬 state → store 승격.
  - **⑥ 세대 수익 자동 산출 + 사업성 원클릭**: 세대당 분양가 = 시세(전용㎡당)×전용면적, 총 분양수입 = ×세대수, 평당(공급) = 시세×전용률×3.3058. [📊 사업성 탭에 세대 수익 반영] → `revenueModel=sales`+`salesPricePerPyeong`. 미조회 시 안내문.
  - **3D**: 매스 라벨 세대수 병기(`massLabel`) + `CoreTower`(기준층 코어면적 정사각 근사, 옥탑 +1.2m, "코어 N㎡" 라벨) — 주거계 자동. `RESIDENTIAL/TIERED_USAGES` schematic.ts로 승격.
  - 프로덕션 E2E(성내동 562·다세대·전용59): 세대당 7.34억(=1,243만×59㎡ ✓)·총 22.0억(3세대 ✓)·평당 3,206만(=1,243×0.78×3.3058 ✓) → 반영 클릭 → 사업성 탭 input 3206 확인 ✓. (3D Html 라벨은 헤드리스 DOM 프로브에 안 잡히나 기존 검증된 동일 패턴 — 실화면 확인.)
  - **real-estate-infographic**: `LandInfo` 카드에 [🏗️ 규모검토 3D] 딥링크 버튼(`gyumo.vercel.app/simulator?address=…`, 코랄 그라디언트) + CSS. vite build ✓. **`mobile-polish` 브랜치에 커밋·푸시(bfe0652)** — 그 레포는 프로덕션 반영에 Vercel Promote 필요. 참고: 로컬 main은 origin/main보다 behind 4 — main 반영하려면 별도 체리픽 필요.

- **2026-07-17 (9)** — **플렉시티 벤치마킹 2종: 토지가격 보드 완성형 + ⑥ 가설계(기획설계 개요)**.
  - **[A] 💹 토지가격 3분할 보드** (플렉시티 실거래 탭 대응): 추정 토지가(공시 대비 배수) / 공시지가(총액+㎡당) / **기존 건물 추정가**. 거래 테이블에 헤더 + **배수 컬럼**(거래 ㎡당가 ÷ 대상 공시지가 — 각주로 정의 명시).
  - **기존 건물 추정가 2단**: ① 건축물대장 시가표준액(`/api/building` priceHistory 최신연도 합) ② 없으면(집합건물 등 흔함) **연식 감가 추정** = 연면적 × 구조별 재조달원가(RC 110/조적 80/목 60/기타 90만원·㎡) × 잔가율 max(0.1, 1−경과/40) — 국세청 건물 기준시가 방식 근사. `buildingPrice: {value, method}` 로 방식 라벨 표시. 검증: 성내동 562(2013 RC 403㎡) → 3.0억 "연식 감가 추정"(수기 2.99억 일치).
  - **[B] ⑥ 가설계 신설** (플렉시티 기획설계 v1): `lib/calc/schematic.ts`(공급면적=전용/전용률, 층당=⌊기준층/공급⌋, 총=층당×주거층수(필로티 시 −1)) + `SchematicPlanner.tsx` — 유닛 프리셋(29/49/59/84㎡)+전용면적·전용률 SliderInputPair → 4-KPI(총세대/공급면적/전용합/코어) + **기준층 개략 배치도 SVG**(판상형 중앙코어, 유닛 분할+북측 표기) + **[⑤ 주차 산정에 N세대 자동 반영]**(tieredHousehold 용도로 전환+전용면적 티어에 배정, 비티어 용도면 다세대연립로 전환). 주거계 5용도에서 활성, 비주거는 안내문. page.tsx ⑤와 ⑥ 사이 삽입.
  - 검증: 로컬 — 다세대연립·200평·건폐60·용적200·전용59·전용률78 → 층당 5×3개층=15세대(수기 일치), 주차 반영 15×0.8=12대 ✓ / 프로덕션 — 성내동 562 보드(추정 53.4억/공시 12.2억/건물 3.0억+배수 4.6·4.1배) + ⑥ 렌더 ✓.
  - base-ui Select 자동화 팁: 합성 pointer 이벤트 불안정 — **keydown(ArrowDown→Home→ArrowDown×n→Enter) 키보드 시퀀스가 안정적**.

- **2026-07-17 (8)** — **합필 실형상 union 2D/3D** (운영자 피드백: "합쳤을 때 2D/3D 모양이 안 나옴").
  - `polygon-clipping` 설치. `lib/geo/parcel.ts`: `buildMergedParcelShape(parcels)` — 구성 필지 링 union, **연접 단일 폴리곤일 때만 성공**(비연접=2개 이상 폴리곤이면 null → 정사각형 근사 유지 — 합필은 지적법상 연접만 가능하므로 의도된 동작). `ParcelShape.members`(구성 링+라벨)·`isMerged` 추가. `buildParcelShape` centerLon/Lat을 무게중심 경위도로 보정 + `lonLatToLocal` 헬퍼(공통 좌표계 변환).
  - LandLookup: 합필 extras 조회 시 필지 폴리곤도 병렬 수집(`MergedParcelRow.ring`) → 전 필지 링 확보 시 union을 `parcelShape`로 세팅.
  - 2D: union 대지경계선 + 구성 필지 파란 점선 경계 + "A 지번" 라벨(멤버 무게중심), 배지 "📐 합필 N필지 실형상 (union면적)", 기존 정사각형 합필 스트립은 실형상 모드에서 숨김. 3D: ParcelLot에 구성 필지 경계선(파란 점선) — 매스는 union 자동.
  - DevParcelMock `?mockParcel=2` = 연접 2필지 union 모드.
  - **검증**: 로컬 mock union 542.57㎡ 2D 렌더 ✓ / **프로덕션 E2E: 역삼동 825-3 + 825-4(진짜 연접, 공유정점 0.00m) 합필 → 배지 "합필 2필지 실형상 (796.78㎡)" vs 등록면적 합 795.4㎡(0.2% 오차) + A/B 라벨** ✓.
  - **디버깅 노트**: 첫 E2E(825-3+825-30)는 union 실패 — 코드 버그가 아니라 **실제 4m 떨어진 비연접**(사이 도로). 연접 검증 스크립트로 825-2·825-4가 진짜 이웃(0.00m) 확인. 도로 필지(825-32 도)는 대지를 둘러싸 union=1 되는 점 유의(도로 합필은 비현실 — 추후 지목 필터 고려).

- **2026-07-17 (7)** — **합필 지도 다중 선택 UX** (운영자 피드백: "선택하고 또 선택하고 전체 합치기 방식으로").
  - MapPicker `multiSelect` 모드: 합필 모드에서 지도 클릭 = **즉시 선택 토글**(파란 하이라이트, 재클릭·배지 ✕=해제, pnu 기준 중복 방지). 하단 바에 대표(코랄)+선택(파랑) 지번 배지 목록 + **[🔗 전체 합치기 조회 (대표+N필지)]** + [전체 해제]. 필지당 재조회 제거 — **몇 필지든 조회 1회만 소모**.
  - LandLookup `onMergeAllFromMap`: 기존 조회된 대표 자동 포함(중복 제거), 없으면 첫 선택이 대표. `key={mergeMode ? "multi" : "single"}`로 모드 전환 시 MapPicker 선택 상태 리셋(remount — set-state-in-effect 회피 패턴).
  - 프로덕션 E2E(usage 스텁): 역삼동 825-3 조회 → 합필 ON → 지도에서 825-22·1374 연속 클릭(배지 2개) → [전체 합치기 (대표+2필지)] 1클릭 → **"합필 3필지 검토, 합계 27,185㎡"** + 용도지역 다름 경고 정상.
  - **git push hang 근본 해결**: 원인은 Windows credential manager(간헐 GUI 대기) — `git config credential.helper '!gh auth git-credential'` 레포 고정(즉시 push 성공). http.lowSpeedLimit/Time도 설정.

- **2026-07-17 (6)** — **합필 모드 × 지도 클릭 연동 fix** (운영자 피드백: "옆 필지 클릭하면 합쳐지지 않고 교체됨").
  - 원인: 지도 [이 필지 조회]가 합필 모드를 무시하고 항상 `setAddress + 단독 onLookup` — 기존 선택 교체.
  - **LandLookup `onMapPick`** 신규: 합필 모드 + 대표 지번 존재 시 클릭 필지를 `extraAddresses`에 합류 → `onLookup(undefined, next)`로 **대표 지번 유지 + 합필 재조회**. 가드 2종 — 대표 지번 재클릭 무시(리셋 방지), 중복 지번 무시. `onLookup(overrideAddr?, overrideExtras?)`로 확장(setState 직후 stale closure 방지).
  - MapPicker `confirmLabel` prop — 합필 모드에선 칩 버튼이 "➕ 합필에 추가"로 표시. 지도 아래 "🔗 합필 모드 — 옆 필지 클릭하면 대표 지번(N)에 합쳐집니다" 안내 추가.
  - 검증: tsc 0 / eslint 0 / 로컬 UI — 합필 ON + 지도 열기 → 안내 문구·라벨 정상. 실제 합류 재조회는 로그인 필요 — 운영자 확인 요.

- **2026-07-17 (5)** — **지도 필지 선택 정밀도 개선** (운영자 피드백: "손바닥 커서라 정확히 선택 안 됨").
  - 커서: crosshair(십자)로 교체 — `.parcel-map .leaflet-grab { cursor: crosshair !important }`, 드래그 중엔 grabbing.
  - 정확도: 카카오 역지오코딩 단독(인근 대표주소 스냅 오차) → **VWorld 연속지적도 point-in-polygon 질의**(`fetchVworldParcelAtPoint`, `/api/vworld?kind=parcelat&x&y`)로 클릭 좌표가 속한 필지를 정확히 확정. 지번은 지적 데이터 우선 — 역지오코딩 주소의 행정구역 + 지적 `jibun`(지목 접미 제거, 산지는 pnu 11번째=2 → "산" 접두) 결합.
  - UX: 클릭 즉시 조회(오클릭=한도 소모) → **후보 필지 파란 점선 미리보기 + 지번 확인 칩 + [이 필지 조회] 버튼** 2단계로 변경.
  - 프로덕션 검증: parcelat API — 성내동 좌표 → 580-1(도) 링 포함 정확 반환 / UI — 서울시청 클릭 → 칩 "서울 중구 태평로1가 31" + 미리보기 폴리곤 1개 + crosshair 확인.

- **2026-07-17 (4)** — **Phase C: 지도 필지 선택 + real-estate-infographic 연동 준비**.
  - **leaflet + react-leaflet@5 설치** (React 19 호환).
  - **타일 프록시 3종 신규** (VWorld·카카오 키 비노출 원칙 유지):
    - `app/api/tile/[layer]/[z]/[y]/[x]/route.ts` — VWorld WMTS(Base/Satellite/Hybrid/gray/midnight) 프록시, `s-maxage=604800` CDN 캐시로 함수 호출 최소화.
    - `app/api/wms/route.ts` — VWorld WMS `lp_pa_cbnd_bubun`(지적편집도) 파라미터 화이트리스트 패스스루.
    - `app/api/revgeocode/route.ts` — 카카오 coord2address (좌표→지번주소).
  - **components/simulator/MapPicker.tsx 신규**: react-leaflet 지도(320px) — 배경(일반/위성 토글) + 지적도 오버레이(opacity 0.65, 토글) + 지도 클릭→revgeocode→`onPick(주소)`→자동 조회 + 조회 성공 시 `parcelShape.ringLonLat` 폴리곤 하이라이트(코랄) + flyTo(zoom 18). leaflet은 window 필수라 next/dynamic ssr:false 필수.
  - **lib/geo/parcel.ts**: `ParcelShape.ringLonLat` 필드 추가 (지도 하이라이트용 원본 경위도 링).
  - **LandLookup**: [🗺️ 지도에서 필지 선택] 토글(합필 토글과 한 줄), `onLookup(overrideAddr?)`로 리팩터(지도 클릭·딥링크의 stale closure 방지, `onClick={() => onLookup()}` 수정 주의), **딥링크 `/simulator?address=...`** — 주소 자동 채움 + 로그인 상태면 자동 조회(usage 로드 후 1회, setTimeout으로 effect 내 동기 setState 회피).
  - **CORS (next.config.ts)**: `/api/:path*`에 `Access-Control-Allow-Origin: https://real-estate-infographic.vercel.app` — 공법규제분석 앱에서 gyumo 데이터 API(landarea·permits·land-trades·newbuild-price 등) 직접 fetch 가능. 연동 진입점 2개: ① CORS fetch ② 딥링크 `?address=`.
  - 검증: tsc 0 / eslint 0 (딥링크 effect는 onLookup 선언 뒤로 이동 + setTimeout 필요했음 — react-hooks 신규 컴파일러 룰) / 로컬 leaflet 마운트·토글·타일/WMS 프록시 요청 확인(이미지는 로컬 키 placeholder라 프로덕션에서 확인).

- **2026-07-17 (3)** — **신축 시세 자동 제안 + Phase A/B 프로덕션 배포·검증 완료**.
  - **app/api/newbuild-price/route.ts 신규**: 연립다세대 매매(`RTMSDataSvcRHTrade`)·전월세(`RTMSDataSvcRHRent`, 월세0=전세만)·상업업무용(`RTMSDataSvcNrgTrade`) 최근 6개월 병렬 집계(~3.2s). 주거 매매는 준공 5년 이내 신축급 우선(3건 미만 시 전체 연식), 표본은 같은 법정동 3건 이상→시군구 완화. 상가는 층별(1층/2층/3층+/지하) ㎡당 중앙값 — 플렉시티 `/building/price/` 대응.
  - **LandLookup**: "🏘️ 신축 시세 참고" 카드(주거 매매/전세 + 상가 층별) + **원클릭 사업성 연동 버튼 2종** — [평당 토지가로 적용](추정가→`landPricePerPyeong` 만원/평), [평당 분양가로 적용](주거 매매 ㎡당×3.3058→`salesPricePerPyeong`). 적용 후 ✓ 표시, 재조회 시 리셋.
  - 실측(성내동 562): 주거 매매(신축급) 1,243만/㎡×21건→평당 분양가 4,110만 제안, 전세 657만/㎡×270건, 상가 1층 628만/2층 306만/3층+ 277만.
  - **배포**: `9aeeb06` push → GitHub 자동배포가 **프로덕션 직행**(gyumo.vercel.app alias 자동, Promote 불필요 — 이 프로젝트는 real-estate-infographic과 다름). 프로덕션 검증 3종 그린: ① `kind=parcel` 실키로 성내동 562 실제 지적 링 반환(Phase A 실형상 완전 작동) ② permits 정상(**Vercel DATAGO_KEY = 승인 키와 동일 계정, 교체 불필요**) ③ land-trades 정상.
  - git push가 credential manager 프롬프트로 hang → `GIT_TERMINAL_PROMPT=0` 필요 (gh 키링 인증 존재).

- **2026-07-17 (2)** — **Phase B: 건축 인허가 이력 + 토지 실거래·추정가** (운영자 data.go.kr 활용신청 승인 완료 — 인허가 15136267·토지 15126466·연립다세대 매매/전월세·상업업무용).
  - **app/api/permits/route.ts 신규**: 건축HUB 건축인허가 기본개요(`ArchPmsHubService/getApBasisOulnInfo`) — PNU 분해(시군구5+법정동5+platGb1+bun4+ji4) → 허가일·실착공일·사용승인일·건축구분·주용도·연면적·세대수, 최신 허가일 desc. 라이브 검증: 성내동 562 → 2건(2013-08-30 허가, 신축 공동주택 연면적 403.15㎡).
  - **app/api/land-trades/route.ts 신규**: 토지 매매 실거래(`RTMSDataSvcLandTrade`, XML) — 최근 12개월 병렬 조회(~4.7s) 후 플렉시티 방법론 재현: 같은 법정동→같은 용도지역(3건 미만 시 동전체→시군구 단계 완화) + 지분거래 제외 + **특수지목(도로·구거·하천·제방·묘지) 무조건 제외**(도로 683만 vs 대 2,816만/㎡ 중앙값 붕괴 실측) + <15㎡ 자투리 제외(2건 이상 남을 때만). ㎡당 중앙값 × 면적 = 추정가, 공시지가 총액 대비 배수(`ratioToJiga`). 표본 0건이면 추정가 미제공(정직 우선). 검증: 성내동 562 → 대 2건 중앙값 2,649만/㎡ → 53.4억(공시 4.54배), basis "같은 법정동 (용도지역 무관) · 건축지목" 투명 표시.
  - **⚠ data.go.kr 실거래 API는 UA 없는 요청을 WAF가 차단**("Request Blocked") — fetch에 User-Agent 헤더 필수 (실측).
  - **LandLookup**: 조회 Promise.all에 `/api/permits` 추가, 조회 후 `/api/land-trades`(동명은 refined 주소에서 추출, zone·면적·공시지가 전달). 카드 2종 신규 — "📋 건축 인허가 이력"(상태 배지 사용승인/착공/허가 + 허가일·구분·주용도·연면적, 최근 3건) + "💹 토지 실거래 기반 추정가"(추정가·공시 대비 배수·㎡당 중앙값·근거·최근 거래 4건 + 감정평가 아님 면책).
  - 키: data.go.kr 계정 공통키 1개로 5종 모두 커버(대표님 승인, 기존 DATAGO_KEY와 동일 여부는 Vercel 대시보드에서 확인 — 다르면 교체 필요). 로컬 `.env.local` DATAGO_KEY 실키로 교체(gitignore).
  - 검증: tsc 0 / eslint 0 / `next build` ✓ 17 routes(+permits, +land-trades) / permits·land-trades 로컬 라이브 200. UI 카드는 지번 조회가 로그인 게이트라 브라우저 미확인 — 배포 후 운영자 확인 필요.
  - 미착수(다음): 연립다세대 매매/전월세·상업업무용 → 신축 분양가·임대료 자동 제안(사업성 탭 연동), 토지이용계획 전체 표시, 지도 필지 클릭(Phase C).

- **2026-07-17** — 플렉시티 벤치마크 분석 + **Phase A: 필지 실형상(연속지적도 폴리곤) 2D/3D**.
  - **벤치마크**: flexity.app 실측 분석 → `docs/flexity-benchmark.md`. 핵심 발견 — 단일 lot API(`/api/lot/{PNU}/`)에 필지 GeoJSON·건축물대장·토지특성(형상/도로접면/지세)·토지이용계획 그룹·조례/법정 상한 분리·건축가능용도·둘 이상 용도지역 가중평균·주차상한 포함. 토지 추정가 = 공시지가 × 인근 실거래 배율(`ratio_price_to_jiga`), 신축 시세 테이블(`/building/price/`)로 분양가 자동화. 지도=네이버, 3D=VWorld. 갭 분석 + Phase A~E 로드맵 + 운영자 API 신청 목록(인허가 15136267, 토지실거래 15126466 등) 문서화.
  - **lib/geo/parcel.ts 신규**: 경위도 링→로컬 미터(x=동+, y=북+, 원점=무게중심) equirectangular 변환, shoelace 면적, bounds, centroid, `clipPolygonBelowY`(일조권 북측 후퇴 half-plane 클리핑), `scalePolygon`(√건폐율 footprint 근사), `buildParcelShape`.
  - **데이터 파이프라인**: `fetchVworldParcelPolygon`(LP_PA_CBND_BUBUN attrFilter=pnu, geometry=true) → `/api/vworld?kind=parcel` → `lib/vworld.ts fetchParcelPolygon` → `store.parcelShape` (LandLookup 조회 시 자동 세팅, 합필은 v1 미지원=null).
  - **2D ScaleVisualizer**: parcelShape 있으면 평면도가 실형상 — 대지경계선 폴리곤 path + 일조권 해칭(clipPath 폴리곤 클리핑, 후퇴선=최북단−이격) + footprint(√cov 축소) + 주차 띠(남측, fp 클리핑) + 헤더 "📐 실제 지적 형상 반영 (N㎡)" 배지. 입면 northDepth도 fp bounds 기준.
  - **3D ScaleVisualizer3D**: `ParcelLot`(ShapeGeometry 대지 + 점선 외곽), `ParcelMass`/`ExtrudedFloor`(층별 ExtrudeGeometry, 일조권은 층높이별 `clipPolygonBelowY` 후퇴, 유리 밴드 1.015 스케일, rotateX(-π/2)로 y_north→−z 매핑), 도로/인도/정북화살표 위치를 폴리곤 bounds 기준(southZ/northZ)으로. 실형상 모드에선 사각 envelope 생략.
  - **DevParcelMock**: `?mockParcel=1` + NODE_ENV=development에서 사다리꼴 mock(311.54㎡) 주입 — 로컬 VWorld 키 placeholder(실키는 Vercel Production 전용, sensitive라 pull 불가) 우회 검증용.
  - 검증: tsc 0 / eslint 0(신규·수정 파일) / 로컬 브라우저 — 2D 실형상 사다리꼴+일조 해칭+사선이격 4.3m 라벨 ✓, 3D 실형상 압출+"업무시설 · 실형상" 라벨 ✓, 콘솔 에러 0. ⚠️ 실 PNU 폴리곤은 프로덕션(키 있는 환경) 배포 후 확인 필요.
  - 미해결: `attrFilter pnu` 실키 검증(로컬 placeholder라 INVALID_KEY), MarketInsight.tsx 기존 lint 에러(set-state-in-effect, 이번 작업 무관).

- **2026-06-15** — 비도시 용도지역 + 토지데이터 NED 통합 + **Netlify→Vercel 이전**.
  - **Fix A — 비도시 용도지역 5종 + 지목 약어 매핑** (`1d05b8b`):
    - `lib/zones.ts`: 계획관리(건폐 40%/용적 100%)·생산관리·보전관리·농림·자연환경보전(나머지 20%/80%) 추가. 국토계획법 시행령 제84·85조 상한. `ZoneCategory`에 `"management"` 추가, ZoneSelector 드롭다운 자동 노출(16→21종).
    - `lib/jimok.ts`: `JIMOK_ALIAS`(지적법 부호 28종) + `normalizeJimok()` — VWorld jibun 단축어 환원(임→임야, 장→공장용지, 차→주차장 등). `getJimokInfo`/`isBuiltJimok`/`fetchVworldLandChar`가 정규화 거침.
  - **토지데이터 NED 통합** (`b698dca`): 면적·용도지역·공시지가·지목을 VWorld **NED `getLandCharacteristics`** 단일 호출로 통합(`lib/vworld-data.ts` `fetchVworldLandChar` 재작성). 응답 필드 `lndpclAr`(면적)·`pblntfPclnd`(공시지가)·`lndcgrCodeNm`(지목)·`prposArea1Nm`(용도지역, 비도시 포함). stdrYear 생략→최신연도 행. PNU는 `toVworldPnu`로 변환(평지 0→1/산 1→2). 폐기: `LT_C_UQ111`(비도시 NOT_FOUND)·폴리곤 면적 근사계산. `/api/landarea`는 건축물대장+NED 병합(면적은 건축물대장 우선→NED 폴백, 용도지역·공시지가·지목은 NED). `LandLookup`은 용도지역을 NED 우선→좌표기반 폴백.
    - **조사 결론**: 토지특성·개별공시지가는 2024.1 data.go.kr→VWorld 이전(data.go.kr는 LINK만). 토지이용규제 15058410은 DATAGO_KEY로 `Unexpected errors`(미구독) — 미사용. getLandCharacteristics는 **VWorld API**(VWORLD_KEY 전용, DATAGO_KEY는 `INVALID_KEY`).
    - 로컬 5종 검증: 성내동(제2종일반주거)·역삼동(일반상업)·파주(계획관리)·춘천 산1(임야/계획관리)·순천(자연녹지) 면적·용도지역·공시지가(2026) 정상.
  - **Netlify→Vercel 이전** (`49ff431`): Netlify 벨로쉬 팀 크레딧 소진으로 배포 중단 → Vercel 이전. **핵심: `vercel.json` `regions:["icn1"]`(서울)** — API route가 한국 IP(AWS ap-northeast-2)에서 실행돼 VWorld NED 해외 IP 차단 우회(Netlify는 서울 리전 없어 막혔던 것). **프록시 불필요.** 라이브 **https://gyumo.vercel.app** (`kosangchuls-projects/gyumo`, GitHub 자동배포 연결). production 실측: 파주→계획관리지역 624㎡, 역삼동 나대지→일반상업 394.8㎡·공시지가 90,770,000(2026). 환경변수 4종(DATAGO_KEY·KAKAO_KEY·VWORLD_KEY·VWORLD_DOMAIN) Production 등록. ⚠️ Vercel env는 PowerShell 파이프 시 BOM(U+FEFF) 혼입 → bash `printf '%s'`로 등록. VWORLD_DOMAIN은 `gyumo-mr-k.netlify.app` 유지(VWorld는 domain 파라미터 값만 검증). 구 Netlify 사이트는 미사용.
  - 검증: tsc 0 / eslint 0 / `next build` 13 routes. (909F1919 키 테스트 보류.)

- **2026-06-09** — 면적 조회 장애 진단 + VWorld 토지특성정보(나대지 면적·공시지가) 통합.
  - **진단 (라이브 호출)**: "면적 안 들어옴" 증상의 원인은 **건축물대장 API가 아님** — getBrTitleInfo는 `resultCode:"00" NORMAL SERVICE`로 완전 정상(성내동 562 PNU `1174010800005620000` → platArea **201.6㎡** 라이브 확인, Node/undici 3/3). 트래픽 한도(`LIMITED_NUMBER_OF_SERVICE_REQUESTS`)·키 미인가 아님. 성내동 562가 0건이던 건 법정동코드 오해(성내동=`1174010800`, `1174010100` 아님)였고, 역삼동 825-3은 표제부가 **진짜 0건(나대지)**. data.go.kr이 헤더 최소 요청(urllib)엔 **빈 200 응답**을 반환하는 현상 재현 → 현 코드가 이를 "면적없음"으로 조용히 삼킴(= production "200인데 빈 값" 증상). `/api/landuse`·`/api/landprice` 503은 LandUseService·NSDI 개별공시지가가 이 키에 **미승인**("Unexpected errors" 500) — 토지특성정보가 VWorld로 이전된 배경과 일치.
  - **lib/vworld-data.ts 신규 (서버사이드 전용)**: VWorld 데이터 API 래퍼. `LP_PA_CBND_BUBUN`(면적·개별공시지가 `jiga`·지목 `jibun`) + `LT_C_UQ111`(용도지역 `uname`). 면적은 속성에 없어 `geometry=true` 폴리곤을 위도보정 평면근사로 계산(성내동 562 201.6㎡ 일치, 역삼 825-3 394.8㎡). **VWorld PNU는 11번째 자리 1=일반토지/2=산**(건축물대장 PNU의 0/1과 다름) → `toVworldPnu()` 변환 필수. 키 `VWORLD_DATA_KEY`(신규) → 없으면 `VWORLD_KEY` fallback. 502 회피 위해 `Referer: VWORLD_DOMAIN` 헤더. `callVworldData`가 전송실패·빈응답=throw(transient), status!=OK=null(데이터없음)로 구분.
  - **app/api/vworld/route.ts 신규**: VWorld 서버 프록시 — `?kind=landchar&pnu=` / `?kind=zone&x&y` / `?kind=roads&x&y`. **브라우저 직접 호출(CORS) 제거**.
  - **lib/vworld.ts 전면 교체**: api.vworld.kr 직접 호출 + JSONP + `NEXT_PUBLIC_VWORLD_KEY` 전부 삭제 → `/api/vworld` 서버 프록시만 호출하는 얇은 래퍼. 콘솔 CORS 에러(LP_PA_C·LT_C_UQ) 잔재 해소.
  - **app/api/landarea/route.ts 강화**: 캐시 TTL **6h→24h**, 소스에 **VWorld 토지특성정보 추가**(우선순위 건축물대장→VWorld, 나대지 면적+공시지가 자동 입력). 빈/비정상 응답을 "나대지(정상 0건)"와 구분해 **transient 재시도(2회 백오프)** + 마지막 성공 캐시 stale 제공 + `transient:true`+"잠시 후 다시" 메시지(200평 기본값 회피). 응답에 `price`(공시지가)·`priceYear`·`jimok` 추가.
  - **components/simulator/LandLookup.tsx**: 모든 조회를 서버 경유로 — 죽은 `/api/landuse`·`/api/landprice` 호출 제거, 면적·공시지가·지목은 `/api/landarea`, 용도지역·도로는 `/api/vworld`. 공시지가 카드(VWorld·연도 표시), transient 시 "⏳ 잠시 후 다시" 안내.
  - **환경변수**: `.env.local`·`.env.local.example`에 `VWORLD_DATA_KEY=`(신규 키 자리, 비면 VWORLD_KEY fallback) 추가. (둘 다 `.env*`로 gitignore — 커밋 안 됨.) ⚠️ **운영자 조치**: 발급받은 새 VWorld 키를 `.env.local`과 Netlify 환경변수에 `VWORLD_DATA_KEY`로 등록.
  - 검증: tsc 0 / eslint 0 / `next build` 13 routes ✓. `next start` 스모크 — 성내동562=201.6(building)·역삼825-3=394.8(vworld)+공시지가 85,100,000·용도지역 제2종일반주거지역·캐시 `cached:true`·미등록 PNU graceful "면적 정보 없음" 모두 확인.

- **2026-05-22** — Day 14 stellar(real-estate-infographic) 통합 1단계 — Option C 데이터 레이어 이식.
  - **빌드 사전 점검 (TS 에러 3건 fix)**:
    - `components/ui/button.tsx`: `asChild` prop 지원 추가 — base-ui `render` prop으로 위임 (Slot 패턴). 마케팅 페이지·Nav·ReportDialog 등 6곳에서 사용 중이라 일괄 호환.
    - `components/simulator/cost/CostResults.tsx`: recharts `formatter` 타입 가드 (`(v) => formatEok(typeof v === "number" ? v : Number(v))`).
    - `store/simulator.ts`: `PARKING_STANDARDS[code]` union narrowing 명시 (`if (s.mode !== "area" || danok.mode !== "progressive" || gongdong.mode !== "tieredHousehold") throw`).
  - **API Route 4개** stellar netlify functions → Next.js App Router:
    - `app/api/geocode/route.ts` — 카카오 로컬 API (주소 → x, y, PNU). `KAKAO_KEY` 환경변수.
    - `app/api/landuse/route.ts` — data.go.kr 토지이용규제 (PNU → 용도지역명). `DATAGO_KEY`.
    - `app/api/landprice/route.ts` — NSDI 개별공시지가 (5년 fallback). `DATAGO_KEY`.
    - `app/api/building/route.ts` — 건축HUB 건축물대장 (표제부 + 층별 + 시가표준). `DATAGO_KEY`.
    - 변환 패턴: `event.queryStringParameters` → `new URL(request.url).searchParams`, Netlify `{statusCode, body}` → `NextResponse.json(data, {status})`, CJS → ESM, TypeScript.
  - **lib/jimok.ts 신규** — stellar `LandRiskCheck.jsx`에서 추출. `JIMOK_INFO` (28 지목) + `BUILT_JIMOK` (건축물 존재 추정 지목 10개) + `getJimokInfo`/`isBuiltJimok` 헬퍼. `JimokValue`/`JimokRisk` 타입.
  - **lib/zones.ts 확장** — `findZoneCodeByName(apiZoneName)` 추가. `ZONE_NAME_MAP` 13 매핑 (도시지역만, 비도시 4종은 null 반환 → UI에서 경고). 정확 일치 → 부분 일치 fallback.
  - **lib/vworld.ts 신규** — stellar `lib/vworld.js` JSONP 패턴 그대로 TypeScript 포팅. `fetchParcelInfo`/`fetchNearbyRoads`/`fetchZoneByCoord` + `hasVworldKey`. `NEXT_PUBLIC_VWORLD_KEY` (build 시 인라인). `domain=${window.location.hostname}` 파라미터 (반드시 client component에서 호출).
  - **components/simulator/LandLookup.tsx 신규** — `AddressLookup.tsx` 교체. 흐름: 주소 → `/api/geocode` → (x,y,PNU) → 클라이언트에서 `fetchParcelInfo`/`fetchNearbyRoads`/`fetchZoneByCoord` + 서버에서 `/api/landuse`/`/api/landprice` 동시 호출 → UI 카드 3종 (기본 정보·지목·도로 판정) + 공시지가 박스 + zone 매핑 시 `applyLotInfo`로 store 자동 채움. 부분 실패는 errors[] 누적 후 노란 경고. `hasVworldKey()` false면 키 설정 안내 박스.
  - **도로 판정 로직** (LandRiskCheck.jsx에서 추출): `directRoad || (isBuiltJimok && hasBuilding 추정)` = 접면 / `!accessible && totalParcels >= 8` = 맹지 / 나머지 = 확인 필요. 4 상태 색상: ok 초록/warn 빨강/uncertain 호박.
  - **시뮬레이터 페이지**: `app/(app)/simulator/page.tsx`의 `<AddressLookup />` → `<LandLookup />` 교체. 기존 mock fallback은 lotInfo.source==='mock'일 때만 보이도록 유지.
  - **환경 변수**: stellar 클론 폴더에 `.env*` 파일 없음(Netlify 대시보드 관리). `gyumo/.env.local.example` 생성 — 3 키 placeholder. 실제 값은 stellar Netlify 사이트(siteId 68f55019-f48d-4e9a-ab64-2eaa18db25b5)에서 가져와야 함.
  - **stellar에서 안 가져온 것** (Option C 원칙 준수): 자체 Auth/Admin/Payment 모달, useFavorites/useHistory/useMembership hooks, InvestmentAnalysis/InvestmentGrade/BuildingMatrix 컴포넌트, 자체 useTheme(gyumo 5 테마와 충돌), MapView, Google Translate 위젯 (gyumo는 자체 차단), Vite 빌드 시스템.
  - 검증: `npm run build` ✓ 11 라우트 (4 신규 API + 기존 7), `npm run lint` 0 errors. 기존 모든 기능(시뮬레이션·비용·사업성·PDF·5 테마·🎨 토글·탭 ①②③)은 미변경.
- **2026-05-22** — Day 13 후속: 슬라이더 마커·탭 카드 분리·헤더 테마 토글.
  - **[A] 슬라이더 스케일 정상화** — `SliderInputPair`에 `markers?: { position, label, color }[]` + `shadeAboveMarker?: boolean` 추가. 건폐율 슬라이더 `max={100}`(이전 `z.maxCov`)로 통일, 법정 한도는 빨강 세로 마커 + `법정 60%` 호버 라벨로 표시. 마커 position 초과 영역은 `linear-gradient(rgba(239,68,68,0.18) → rgba(220,38,38,0.55))`로 음영 처리. 용적률도 동일 — `max={1500}` + 법정 한도 마커. 초과 시 hint에 `⚠ 법정 한도 N% 초과 — 인허가 불가 (시뮬레이션 전용)` 빨강.
  - **[B] 탭 시각 분리 강화** — `TabsList`의 `bg-[var(--info-bg)] p-1.5 rounded-xl`를 `bg-transparent gap-3 p-0`로 교체 (코랄 가로 라인 제거). `StepTrigger` 리뉴얼: 비활성 `opacity-60` + 회색 번호 배지(`bg-muted-foreground/60`), 활성 `bg-gradient-to-br from-card to-[var(--info-bg)]` + `border-[var(--info)] shadow-lg` + 코랄 번호 배지. 각 탭이 독립 카드처럼 보이고 단계감 시각화.
  - **[C] 헤더 ThemeQuickToggle 드롭다운** — `components/theme/ThemeQuickToggle.tsx` 신규. useState 기반 controlled open + useEffect로 click-outside/Esc 처리 (set-state-in-effect 회피, 이벤트 핸들러에서만 setState). 트리거: 🎨 + 현재 테마명 (md 이상). 드롭다운(z-50): 5 테마 ul + 각 항목에 3색 점 + 이름·설명 + ✓ 활성 마크. 하단에 ⚙️ 자세한 설정(/settings) 링크. 클릭 시 `setActiveThemeId(id)` + open=false. `app/(app)/simulator/page.tsx` 헤더에 `<ReportDialog /> <ThemeQuickToggle /> <Link href="/settings">⚙️</Link>` 순으로 배치.
  - 검증: lint 0 errors / `/simulator` SSR: "법정 60%" ×1, "법정 250%" ×1, `#DC2626` ×6, `linear-gradient` ×2 (마커 + 음영), `data-[state=inactive]:opacity-60` ×6 + `bg-gradient-to-br` ×6 (3 탭), "화면 색상 테마 선택" ×1, `aria-haspopup` ×6, `ThemeQuickToggle` ×2.
- **2026-05-22** — Day 13 탭 단계 번호 + 건폐율/용적률 추천 알림 + 5 화면 테마.
  - **[A] 탭 ①②③ 배지** — `app/(app)/simulator/page.tsx`의 `TabsList`를 grid-cols-3 + `bg-[var(--info-bg)] rounded-xl`로 리뉴얼. 신규 `StepTrigger` 헬퍼: 원형 코랄 배지(w-7 h-7, `bg-[var(--info)]`) + 라벨 + 부제(`hidden md:block`) + 활성 시 `bg-card`, `border-[var(--info)]`, `shadow-sm`. 3 단계 카피: 규모 검토(건폐율·용적률·일조) / 비용·부담금(건축비·농지·산지·개발) / 사업성 분석(IRR·수익률·대출).
  - **[B] ControlPanel 추천 알림** — `RegulationHint` 헬퍼 신규. 건폐율 < `z.maxCov × 0.8` 또는 용적률 < `z.farMax × 0.8`일 때 호박색 박스 자동 등장 — "법정 최대 X% 대비 Y%로 설정됨" + "현재 N평 / 법정 최대 사용 시 M평" + "법정 최대 X%로 설정 →" 버튼(즉시 setter 호출). 슬라이더 hint도 "법정 최대 X% (1층 N평)" / "법정 …% (연면적 M평)"로 평수 노출.
  - **[C-1] 테마 시스템 인프라**: `lib/theme/themes.ts` (5 테마 × 11 색상 토큰 — mrhomes/forest/midnight/lightclean/premium), `lib/theme/storage.ts` (`useActiveThemeId` = useSyncExternalStore + `gyumo:theme-changed` 이벤트), `components/theme/ThemeBootstrap.tsx` (`<head>` inline script로 LocalStorage → `<html data-theme>` 즉시 설정 — FOUC 방지), `app/layout.tsx` `<html data-theme="mrhomes">` 기본.
  - **[C-2] globals.css 테마별 CSS 변수** — `[data-theme="X"] { --background; --foreground; --card; --secondary; --muted; --border; --info; --info-foreground; --info-bg; ... }` 5 selector. mrhomes는 코랄(#993C1D + #FAECE7 + #F5F3EE) 명시, midnight는 `--primary`/`--popover`까지 dark 변환.
  - **[C-3] /settings 테마 카드** — `components/settings/ThemeCard.tsx` 신규, `grid-cols-2 md:grid-cols-5` 5 옵션. 각 옵션이 자기 테마 색으로 미리보기 — 3색 점(primary/Dark/accent) + 이모지+이름 + 설명. 활성 시 scale-[1.02] + "✓ 사용 중" 배지. 클릭 즉시 `setActiveThemeId(id)` → `<html data-theme>` 갱신 → 모든 CSS 변수 자동 전환 → 새로고침 후에도 LocalStorage 유지.
  - **PDF 색상은 별도**: 화면 테마는 UI만, PDF 보고서는 Day 7 `BrandConfig.primaryColor` 우선 (사용자 명세대로 분리).
  - 검증: lint 0 errors / `/simulator` SSR: `data-theme` ×4, 탭 부제 각 ×2, `rounded-full` ×16(원형 배지) / `/settings` SSR: "🎨 화면 색상 테마" ×1, 5 테마 라벨 모두 노출, "✓ 사용 중" 배지 ×1.
- **2026-05-20** — 프로젝트 시작. v0.1 위젯 프로토타입 완성 (`prototype.html`). claude.ai 채팅에서 PRD·디자인·로드맵 확정 → Claude Code로 이전.
- **2026-05-20** — Day 1 부트스트랩 완료. Next.js 16.2.6 + React 19 + Tailwind 4 + Turbopack. shadcn/ui (`base-nova` preset, base color `neutral`, `@base-ui/react` 기반) + 7개 컴포넌트(slider/select/switch/button/input/card/label). zustand 5 설치. CNA가 생성한 `AGENTS.md`(Next 16 경고)는 보존, CNA `README.md`는 `README.nextjs.md`로 보관. shadcn CLI v4 모델 변경으로 `new-york + stone` 직접 선택 불가 → globals.css 톤 조정은 Day 2 작업으로 미룸.
- **2026-05-20** — Day 2~3 완료. `next.config.ts`에 `turbopack.root` 명시(상위 lockfile 경고 해소). `globals.css` 색 토큰을 프로토타입의 warm cream(`oklch(0.937 0.013 88)` 등) + info(blue)/success(green)/destructive(red)로 재정의. `lib/zones.ts`(13개 용도지역), `lib/calc/{coverage,far,sunlight}.ts`(일조권 사선제한 계산), `store/simulator.ts`(zustand) 작성. `components/simulator/`에 6개 컴포넌트(`AddressLookup`/`ZoneSelector`/`ControlPanel`/`ScaleVisualizer`/`ResultMetrics`/`LegalBasis`) 분해. `app/(app)/simulator/page.tsx` 조립, `app/page.tsx`는 `/simulator`로 redirect. base-ui `<SelectValue>`가 raw value를 렌더링하는 이슈는 render prop으로 해결. lint 통과, `/simulator` HTTP 200 확인.
- **2026-05-20** — Day 4 완료. `app/(marketing)/page.tsx` 랜딩 페이지(Hero + 기능 3개 + 권위/신뢰 섹션 + 요금제 티저 + Final CTA). `app/(marketing)/pricing/page.tsx` 상세 요금제(Free/Pro/Business + 가맹점/멘토스쿨 + FAQ 4개). `components/marketing/{Nav,Footer}.tsx` + `app/(marketing)/layout.tsx`로 공통 헤더·푸터. 라우트 충돌 회피를 위해 `app/page.tsx` 삭제(`/`는 (marketing) 그룹의 page.tsx로 해석). 모든 라우트(`/`, `/pricing`, `/simulator`) HTTP 200, lint 통과. 운영자 인용(고상철 高相喆, 공법의 신, 28년 강의, 인하대 정책대학원, 법무법인 윤강) 모든 페이지 반영.
- **2026-05-21** — 슬라이더 버그 fix & 용적률 1500% 통일. (1) base-ui Slider `onValueChange` 시그니처 양쪽 처리(`Array.isArray(v) ? v[0] : v`) + store setter에 `Number.isFinite` 가드. (2) 용적률 슬라이더 max를 zone과 무관하게 1500% 고정, hint는 법정 범위 그대로, 법정 초과 시 값 아래에 빨강 `⚠ 법정 한계(N%) 초과` 노출. (3) `ScaleVisualizer`의 `mPx`를 `phPx/FLOOR_HEIGHT_M`로 연동해서 sunlight 사선·치수선까지 모두 한 번에 축소 — 1500%/낮은 covPct(최대 150층 케이스까지) viewBox 안에 들어옴.
- **2026-05-21** — 주차장 산정 ⑤ 섹션 + 학습 패널 추가. `lib/parking-standards.ts`에 15개 용도(단독·공동·다세대연립·다가구·도시형생활·오피스텔·근린1·근린2·판매·업무·의료·운동문화·숙박·종교·공장창고), 3가지 mode(area / progressive 단독 / tieredHousehold 공동·오피스텔), 시행령 + 서울조례 강화값. `lib/calc/parking.ts`에 `calcArea`/`calcProgressive`/`calcTieredHousehold` + 25㎡/대 + 지하 권장 로직(>60%). `store/simulator.ts`에 `parkingUsage`/`parkingAreaPerSpace`/`parkingProgressiveSpec`/`parkingHouseholds`/`parkingTierRatios` + 용도 변경 시 서울값으로 user-editable 필드 리셋. `components/ui/sheet.tsx`(base-ui Dialog 기반 자작, shadcn CLI 사용 못해서 직접 작성). `components/simulator/ParkingLearnSheet.tsx` 8개 섹션(주차장법 3단 구조 / 19조+별표1 / 용도별 표 비교 / 산정방법 / 면제·완화 / 실무 팁 / FAQ / 법령 원문) — 부동산공법 28년 강의 톤. `components/simulator/ParkingCalculator.tsx` 시행령(읽기전용) vs 적용기준(편집) 카드 + mode별 UI 자동 전환 + 필요 주차면적/1층 대비/지하 권장 요약 카드. `LegalBasis`에 주차장법 항목 2줄 추가. 검증: 업무/1,652.89㎡/100㎡당 → 17대 ✓ / 134㎡당 → 13대 ✓ / 시행령 150㎡당 → 12대 ✓ / 단독주택 누진(120→1, 250→2, 350→3, 30→0) ✓ / 공동주택 가중합 ✓. lint 통과.
- **2026-05-21** — 시뮬레이터 3 작업(A/B/C).
  - **[A] 일조권 9m → 10m 개정 반영.** `lib/calc/sunlight.ts`에 `SUNLIGHT_THRESHOLD_M = 10` 상수 도입, 건축법 시행령 86조 1항 (2023.9.12 개정). `ScaleVisualizer.tsx`의 정북 사선 vertical leg + plan view maxSetback 모두 10m 기준으로 재계산. 일반적인 3.5m 층고 건물에서는 fH=9~10 구간 층이 없어 수치적 변화는 미미하지만 SVG의 vertical leg는 +5px 만큼 위로 이동.
  - **[B] 일조권 학습 Sheet.** `components/simulator/SunlightLearnSheet.tsx` (주차장 학습과 동일 패턴) 8개 섹션 — 법적 구조(헌법 35조→61조→86조+환경권 판례) / 2023.9.12 개정 / 정북 86조 1항 / 채광 86조 3항(인동거리·회전배치) / 적용 제외 86조 2항(도로·공원·철도·비주거·2m 이하) / 정남 특례 86조 4항 / 실무 팁 / FAQ + 법령 원문 링크. `ControlPanel`의 일조권 토글 옆에 [📚 일조권 공부하기] 트리거 + 텍스트에 "2023.9.12 개정 10m 기준" 명시.
  - **[C] 주차장 배치 형식 토글 + 분양 가능 연면적.** `parkingMode` (none/basement/ground/mixed) + `parkingGroundRatio` 0~100 store 추가. `lib/calc/parking.ts`에 `groundParkingSqm`/`basementParkingSqm`/`salableGfaSqm` (건축법 시행령 119조 1항 4호: 지하 연면적 제외) 추가. `ParkingCalculator`에 4-buttons segmented `ModeToggle` + 혼합 모드의 지상 비율 슬라이더, 메트릭 카드 3→4개로 확장(필요/1층 대비/**분양 가능(녹색)**/**차이**). `ScaleVisualizer`에 `parking-h` pattern + 필로티 오버레이 (1F~ 위쪽 회색 해칭) + 지하 박스 (baseY 아래 N층 회색 박스). `LegalBasis`에 일조권 줄을 "2023.9.12 개정, 10m 기준"으로 갱신 + 지하 119조 1항 4호 한 줄 추가.
  - **검증**: lint 통과 / SSR에 "2023.9.12 개정 ×3, 일조권 공부하기 ×1, 주차장 배치 형식 ×1, 분양 가능 연면적 ×1, 법정 vs 분양 차이 ×1, 119조 1항 4호 ×2, parking-h pattern ×3, 필로티 ×1" 모두 노출. 분양 가능 연면적 계산: 지하 1,653㎡(법정 그대로) / 지상 1,228㎡ (1,653 − 17대×25㎡ = 1,228, 사용자 기대치 1,253은 16대 기준이고 17대×25=425 차감 시 1,228이 정확) / 혼합 30% 지상 1,525㎡.
- **2026-05-21** — 3D 360° 시각화 추가. `three@0.184` + `@react-three/fiber@9.6` + `@react-three/drei@10.7` + `@types/three` 설치 (R3F v9는 React 19 호환). `components/ui/tabs.tsx` shadcn CLI로 추가(base-ui Tabs 기반). `components/simulator/ScaleVisualizer3D.tsx` 신규 — `<Canvas>` 480px(데스크탑)/360px(모바일), `OrbitControls`로 마우스 회전·줌·이동, 4 카메라 프리셋(`기본 뷰`/`위에서`/`남쪽 정면`/`북쪽 정면`) + 자동 회전 토글, `useFrame`+`Vector3.lerp(0.08)` 부드러운 보간. 요소: 흰색 대지 plane + 점선 외곽선(drei `Line` dashed), 회색 도로 plane, 층별 `BoxGeometry` 매스(일조권 setback만큼 정북깊이 감소), 정북 화살표+한글 "N"·"정북"(drei `Text`), 일조권 사선 envelope(수직 plane + tilted plane custom BufferGeometry, opacity 0.15 빨강), 지상 필로티(1F 회색 transparent 0.7) + 지하 박스(B1·B2 라벨), `Grid` 옅게(모바일은 끔). 조명: ambient 0.55 + directional 1.0 남동+보조 0.25 북서. `dpr={[1,2]}` 고해상도. 카메라 fov=35, 거리 10~500 제한. `ScaleVisualizer.tsx`에 shadcn Tabs 추가(2D 도면 / 3D 360°), 3D는 `next/dynamic` + `ssr:false`로 lazy 로드. 검증: lint 통과(0 errors 0 warnings) / `/simulator` 200 / SSR에 Tabs 마크업 `data-slot=tabs/list/trigger×2/content` 정상 / `2D 도면`·`3D 360°` ×1 / 모든 store 값 그대로 사용(별도 3D state 없음, 일조권·주차 형식 슬라이더 변경 시 3D도 즉시 반영). 노이즈: `THREE.Clock deprecated` (R3F 9.6 upstream, 무해) · 브라우저 확장 `data-hwp-extension` 하이드레이션 mismatch(외부 확장 원인).
- **2026-05-21** — Day 4-A 비용·부담금 시뮬레이션. `recharts` 설치. `lib/calc/cost.ts` (`CostInputs` 26개 필드 / `calculateCost` / `formatWon`·`formatEok`). `store/cost.ts` (zustand, `enabled` 3개 기본 `false`로 41.06억 일치). `components/simulator/cost/`에 7개 파일: `SliderInputRow`(Slider+Input 페어, 양방향 동기), `FeeSection`(부담금 공통 헤더+체크박스), `BasicCostInputs` 7필드 / `FarmlandFee` 5필드 / `ForestFee` 6필드 / `DevelopmentFee` 5필드, `CostResults`(총비용 보드 + 7카드 + Recharts 수평막대 + 3 학습 탭 + 3 details), `CostSimulator`(2-col 반응형, 우측 sticky 결과). `app/(app)/simulator/page.tsx` 최상위 Tabs 3개(🏗️ 규모 검토 / 💰 비용·부담금 / 📊 사업성 분석 — 마지막은 `disabled` + "곧 출시" placeholder). 검증: 기본값 SSR 마크업에 **41.06억원 ×1 정확 일치** ✓ (`direct 36.66 + soft 4.40`, enabled 3개 모두 off). 모든 enabled on 시 41.80억. lint 0 errors 0 warnings. Tabs 3 trigger, panel은 active만 lazy 렌더 (base-ui 기본 동작).
- **2026-05-21** — Day 4-B 부담금 3종 학습 Sheet. `components/simulator/cost/`에 `FarmlandLearnSheet.tsx` (액센트 `#d97757`, 농지법 38조+시행령 53조), `ForestLearnSheet.tsx` (액센트 `#9b6b46`, 산지관리법 19조+시행령 24조), `DevelopmentLearnSheet.tsx` (액센트 `#b6573e`, 개발이익환수법 5조) 추가. 각각 일조권·주차장 Sheet와 동일한 8섹션 native `<details>` 패턴 (법적구조·적용대상·계산공식+예시·단가요율·감면예외·신고납부·실무팁·FAQ + 법령 원문 톤). `FeeSection`에 `learnSheet`와 `accentColor` slot 추가 — 헤더 좌측 (제목 옆)에 트리거 버튼, 부담금별 액센트 컬러로 보더·배경 동적 적용 (기존 단일 `#D97757`에서 3색으로 분기). 3 fee 컴포넌트에서 `accentColor`와 `learnSheet` prop 전달. 검증: lint 0 errors / SSR에 "공부하기" ×3, 각 부담금 액센트 컬러(#d97757/#9b6b46/#b6573e) ×2씩(border+background), 41.06억 기본값 영향 없음 ✓. Sheet 콘텐츠는 닫힘 상태에서 portal 미마운트(base-ui 기본 동작)이므로 SSR에는 없고 클릭 시 슬라이드 인.
- **2026-05-21** — Day 12-B 사업성 데이터를 PDF + AI 프롬프트에 통합.
  - **타입**: `ReportInputs.profit?` 옵셔널 필드 추가 (입력값 14 + 결과 19, 총 33 필드).
  - **store/profit.ts**: `touched: boolean` 플래그 추가 — 어떤 setter라도 호출 시 자동 true, `reset()`은 false로. 사용자가 사업성 탭을 한 번도 안 조작하면 false 유지.
  - **buildReportInputs**: `useProfitStore.getState()` 호출 → `touched`가 true일 때만 `calculateProfit` 실행 + `ReportInputs.profit`에 합성. 미조작 시 `undefined`로 PDF에서 자동 생략.
  - **PDF 신규 ProfitPage** (`input.profit` 있을 때 AppendixPage 직전 삽입, 페이지 4가 됨):
    - (a) 총 사업비 구성 — 4행 표(토지/건축/부담금/대출이자) + 코랄 합계 박스
    - (b) 자금 조달 — 자기자본 + 대출 (LTV·금리·기간·방식) 2 미니카드
    - (c) 예상 수익 — 수익 모델(분양/임대/혼합) 박스 + 큰 금액
    - (d) 수익률 지표 — IRR(코랄 풀필 큰 박스) + ROE + 손익분기 분양률 3 카드
    - (e) 평당 마진 — 평당 사업비/분양가/마진(코랄 강조, 음수 빨강)
    - 경고 박스 — isLoss 빨강 / isHighRisk 노랑 / OK 초록 ✅
  - **PDF SummaryPage**: 핵심 수치 표 아래에 `<ProfitKpiBox>` 추가 — IRR·순이익·ROE·손익분기 4 미니 KPI. IRR/순이익 색상 동적.
  - **AI 시스템 프롬프트**: "사업성 평가 가이드" 섹션 추가 (IRR 15~25%·ROE 30~80%·BE 70/90%·마진 30/15% 기준) + "사업성 데이터 있을 때 분석 항목 가중치" 섹션 (summary/risks/recommendations/nextSteps/oneLiner에 사업성 비중 명시).
  - **AI 유저 프롬프트**: `buildProfitSection(p)` 헬퍼 추가 → `input.profit` 있을 때 17줄 사업성 데이터 블록 (토지·수익·대출·이자·총사업비·자기자본·순이익·IRR·ROE·ROIC·BE·평당사업비/마진·분양시점) + `isLoss`/`isHighRisk` 플래그 자동 마킹.
  - **ReportDialog ready view**: 전문 한 줄 의견 박스 아래에 📊 사업성 핵심 3-grid 박스 (IRR·순이익·BE) — input.profit 있을 때만.
  - 검증: lint 0 errors / `/simulator` 200 / profit.touched=false 기본 상태에서 buildReportInputs.profit === undefined → PDF에서 ProfitPage·KpiBox 자동 생략, AI 프롬프트에 사업성 섹션 미포함. 사용자가 사업성 탭에서 슬라이더 한 번이라도 조작 → touched=true → PDF 4번 페이지 등장.
- **2026-05-21** — Day 12-A Phase 5 사업성 분석 모듈 구현 (📊 탭 활성화).
  - **계산 라이브러리** 신규: `lib/calc/irr.ts` (Newton-Raphson, 발산 시 -99%/1000% 클램프) · `lib/calc/loan.ts` (`bullet`/`amortized`/`graceThenAmortized` 3 방식 월 상환액 + 사업기간 동안 총 이자) · `lib/calc/profit.ts` (`calculateProfit({landAreaPyeong, totalBuildingCost, totalFees, salesAvailableAreaPyeong, ...사용자입력}) → {landCost, buildingCost, feesTotal, loanInterest, totalProjectCost, equity, loanAmount, monthlyLoanPayment, totalRevenue, annualRevenue, profitBeforeTax, tax(22%), netProfit, roe, roic, irr, breakEvenSalesRate, costPerPyeong, marginPerPyeong, marginPercent, isLoss, isHighRisk}`). 수익 모델 3가지: `sales`/`rent`/`mixed`.
  - **store/profit.ts**: 14필드 + `loanAmountOverride: number|null` 패턴(null이면 LTV×base 자동, number면 사용자 직접). 기본값 (landPricePerPyeong 4000, salesPricePerPyeong 4500, salesRate 90, ltvRatio 60, annualInterestRate 6, loanPeriodYears 3, repaymentMethod 'bullet', projectDurationMonths 18).
  - **6 컴포넌트** `components/simulator/profit/`:
    - `LandCostInputs` — 평당 토지가(slider 100~30,000 / input 0~200,000), 부대비(0~20%, input 0~50%) + "기본 토지비 / 총 토지비" 자동 박스.
    - `SalesRevenueInputs` — 수익 모델 3-button(sales/rent/mixed) + 모델별 슬라이더 동적 표시 (분양가·분양률 또는 월세·보증금·가동률).
    - `LoanCalculator` — LTV ↔ loanAmount **양방향 동기화**: LTV 변경 → override=null로 리셋, loanAmount 변경 → override 설정 + LTV 표시값 재계산. 상환방식 3-button + 금리 안내 "💰 한국은행 기준금리 3.25% (2026.5)".
    - `ScheduleInputs` — 사업 기간(6~48개월) + 분양 시작 시점(±12개월, 음수=선분양/양수=후분양 hint 동적).
    - `ProfitResults` — 4 핵심 카드(총사업비/예상수익/순이익/IRR), 6 세부, 경고 박스(isLoss → 빨강·breakEven>90% 또는 isHighRisk → 노랑·OK → 초록), 대출 요약. IRR 색상 동적: <0 빨강, <10 회색, <20 코랄, ≥20 코랄 bold.
    - `ProfitAnalyzer` — 메인 컨테이너. simulator(`lotPy`) + cost(`abovePyeong`, `calculateCost`)에서 자동 연동. 좌(입력 4) / 우(sticky 결과) 반응형. "기본값으로" 리셋 버튼.
  - **모든 입력 = Day 11 `SliderInputPair`** (슬라이더+키보드 입력 양방향, clamp, border flash). inputMin/Max로 슬라이더 5~10배 확장 (예: 평당 토지가 100~200,000 만원).
  - **simulator/page.tsx**: `<TabsTrigger value="profit" disabled>...곧 출시</TabsTrigger>` → `<TabsTrigger value="profit">📊 사업성 분석</TabsTrigger>`. TabsContent stub 제거하고 `<ProfitAnalyzer />`.
  - 검증: lint 0 errors / 토지비 200평×4000×1.05 = **84.00억** ✓ / IRR 100만→110만 1년 = **10.00%** ✓, 2년 121만 = 10%, 200만 1년 = 100% ✓ / SSR(defaultValue를 잠시 profit으로): "사업성 분석 (Phase 5)" ×1, 4 카드 헤더 ×1 each, "총 사업비"·"예상 수익"·"순이익"·"IRR (연)"·"ROE"·"손익분기 분양률" 노출, 84 ×4(토지비), 기본값으로 손실 케이스라 "⚠️ 손실 예상" 박스 노출. defaultValue 원복.
- **2026-05-21** — Day 11 슬라이더+Input 페어 통합 (키보드 직접 입력 강화).
  - **공통 컴포넌트** `components/ui/slider-input-pair.tsx` 신규 — `SliderInputPair { value, onChange, min, max, step, unit, label, tooltip, hint, conversion, disabled, inputMin, inputMax, inputWidthClass }`. 핵심 동작: 슬라이더 드래그는 controlled (즉시 onChange), Input은 로컬 editing 상태(`useState<string|null>`)로 타이핑 중에는 유지 → blur/Enter 시 commit. parseFloat + clamp(effectiveMin..effectiveMax) + 범위 밖이면 input border `border-amber-500 ring-2 ring-amber-200` 1초 깜빡. Escape 시 editing 취소. ⓘ 툴팁은 native `<abbr title>`. layout — 라벨+Input 한 줄(우측 unit/conversion stack), 슬라이더 단독 줄, hint는 슬라이더 아래.
  - **ControlPanel.tsx** — 자체 인라인 `Row` 제거하고 SliderInputPair로 4개(대지면적·건폐율·용적률·전면도로) 교체. inputMin/Max로 슬라이더 범위의 2~25배 확장 (예: 대지 0~5만 평, 용적률 0~3000%, 전면도로 0~100m). 용적률의 법정 초과 경고는 hint 영역에 `text-destructive`로 표시.
  - **BasicCostInputs** (7필드) / **FarmlandFee** (5) / **ForestFee** (6) / **DevelopmentFee** (5) — SliderInputRow를 모두 SliderInputPair로 교체 + 각 항목 inputMin/Max 확장. 큰 숫자 필드(공시지가·만원 단위 지가)는 `inputWidthClass="w-28"`로 폭 확보.
  - **ParkingCalculator** 인라인 슬라이더 2개(혼합 지상 비율, 1대당 점유 면적)도 SliderInputPair로 교체. 1대당 점유 면적은 inputMin=10/inputMax=50(슬라이더 25~35)으로 자유도 ↑.
  - **평당 공사비 (aboveUnit)** 특별 처리 — `tooltip="공사비 시세 참고: 일반 800~1,200, 고급 1,500~2,000, 특수 2,500+ 만원/평"` + `hint="💡 일반 5~10층 건물 기준 시장 평균 800~1,200만원/평. 고급·특수 자재 시 더 높음."` + `inputMin=100/inputMax=10000` (대표 강조).
  - **cost/SliderInputRow.tsx** 는 backward-compat re-export로 변경 (`export { SliderInputPair as SliderInputRow } from "@/components/ui/slider-input-pair"`).
  - 검증: lint 0 errors / `/simulator` 200, 4개 라벨(대지면적·건폐율·용적률·전면도로) + Input `type="number"` ×5 SSR 노출. ESLint set-state-in-effect 회피 — useEffect 없이 `editing=null` 패턴으로 외부 value 변경 자동 반영. Input `inputMode="decimal"` 추가로 모바일 숫자 키보드 + 소수점 지원.
- **2026-05-21** — Day 10 개정: 필로티 의미 정정 + 1층 영업 가능 면적 KPI 카드.
  - **모델 변경** (사용자 새 명세 따름):
    - 1층 영업 가능 면적 = 1층 건축면적 − 지상주차 점유면적 (필로티 무관, 주차로 잠긴 만큼 영업 불가)
    - **필로티 효과는 별개**: 시행령 119조 1항 4호 — 필로티 활성 시 연면적에서 1층 주차면적 추가 차감
    - 벽체식: 영업 면적은 동일하게 줄지만 연면적은 그대로
  - **계산**: `calculateFloor1Indoor(building, parking)`에서 pilotiMode 인자 제거(항상 차감). 새 `applyPilotiDeduction(floorArea, parking, isActive)` 헬퍼 추가. `buildInput`이 `actualGfa`에 필로티 차감 적용 → `actualFloorArea` 필드는 필로티 반영값으로 출력. `ResultMetrics`에도 같은 보정 직접 호출.
  - **UI**: 슬라이더 범위 25~35(이전 20~50), 안내 "자주식 평행 28~32, 직각 25~30, 기계식 15~20㎡ 참고". 필로티 토글 라벨 "필로티 (연면적 제외)" / "벽체식 (연면적 산입)", 안내 "벽 없는 개방형 + 주차 외 다른 용도 없을 때 적용 가능 (건축법 시행령 119조 1항 4호)". 필로티 활성 시 결과 박스 "✓ 필로티 적용 — 연면적에서 N㎡ 추가 차감".
  - **Floor1BreakdownCard**: 라벨 "1층 실내 가용면적" → "1층 영업 가능 면적", 주차 행 항상 차감(필로티 무관), 0일 때 빨강 박스 + "1층 전체 주차 — 영업 공간 없음" + "주차대수 또는 1대당 면적 조정 검토" 안내, 필로티 적용 시 코랄 강조 "✓ 필로티 적용: 연면적에서 추가 N㎡ 제외".
  - **ResultMetrics**: 새 KPI 카드 "**1층 영업 가능 면적**" — 정상 시 info 톤·"주차 N대 (X㎡) 제외" 부가, 0일 때 destructive 톤·"1층 전체 주차 — 영업 공간 없음" 부가. "실제 가능 연면적" 카드 값은 필로티 보정 적용된 `actualGfaShown` 표시, sub는 필로티 활성 시 "일조권+필로티 차감 (1층 주차 N㎡ 제외)" 안내.
  - **PDF**: 산정 결과 표 라벨 "1층 실내 가용면적" → "1층 영업 가능 면적" (0일 때 ⚠️ prefix), 주차 행은 항상 차감(필로티 무관). 산정 결과 표 직후 필로티 활성 시 코랄 박스 — "✓ 필로티 구조 적용: 1층 주차 N㎡가 연면적에서 추가 제외됩니다 (시행령 119조 1항 4호 — 벽 없는 개방형 주차 전용 구조 조건 충족 시)".
  - **2D 평면도(top view) 1층 분리** (입면도 분리는 기존 유지): 건축면적 box가 day10ParkingFraction > 0이면 두 영역으로 — 북측(상단) 영업 가능 코랄 + 남측(도로쪽 하단) 주차 사선 패턴 + "🚗 주차 N대 · X㎡" 라벨. 미배치 시 기존 단일 box.
  - **AI 프롬프트**: 시스템 프롬프트에 "1층 영업 가능 면적이 매우 작거나 0인 경우 영업·임대 수익 손실 리스크로 반드시 지적할 것" + "필로티 적용 시 연면적 차감 효과(시행령 119조 1항 4호)와 그에 따른 분양 가능 면적 감소도 고려할 것" 추가. 유저 프롬프트 라벨 "1층 실내 가용면적" → "1층 영업 가능 면적", 0이면 "⚠ 1층 전체 주차 — 영업 공간 없음" 마크, 필로티 적용 별도 행 "필로티 적용: 예/아니오 (연면적에서 N㎡ 추가 제외, 시행령 119조 1항 4호)".
  - 검증: lint 0 errors / `/simulator` 200, "1층 영업 가능 면적" KPI 카드 SSR 노출 + "주차 미배치 — 전체 1층 사용" 부가 (기본 mode=basement 상태).
- **2026-05-21** — Day 10 1층 지상주차 분리 + 1층 실내 가용면적 산출 + 시각화·PDF 반영 (초안).
  - **근거**: 건축법 시행령 제119조 제1항 제2호 가목 (4) — 필로티 구조 주차장은 건축면적 산정에서 제외.
  - **lib/calc/groundParking.ts** 신규 — `calculateGroundParking({placement, spaces, unitArea, pilotiMode, groundRatioPct})` → `{groundSpaces, basementSpaces, groundParkingArea, isReducingFloor1, legalBasis}`. `calculateFloor1Indoor(building, groundParking, isReducing)` — 필로티 모드면 building−parking, 벽체식이면 building 그대로 (사용자 명세).
  - **store**: `parkingUnitArea`(기본 30, 서울 표준), `parkingPilotiMode`(기본 true) 추가 + setter. 기존 25㎡/대(`SQM_PER_SPACE`)는 일반 footprint 추정용으로 유지하고 30㎡는 1층 layout 전용.
  - **ParkingCalculator UI**: 주차 배치 형식 토글 아래에 🚗 1층 지상주차 면적 산정 카드 (mode=ground/mixed일 때만). 1대당 면적 슬라이더(20~50, 기본 30) + 1대당 정보 ("주차칸 12.5 + 차로·회전 17.5"). 필로티/벽체식 2-button 토글 + 시행령 119조 1항 2호 가목 (4) 인용. 실시간 결과 박스: 지상 N대 (Xm² = Y평) · 지하 N대 + 필로티/벽체 안내. `Floor1BreakdownCard` 신규(같은 파일 helper): 법정 건축면적 / └ 1층 지상주차 면적 / ✓ 1층 실내 가용면적 (vs 벽체식: 차감 안 됨 hint) + ⚖️ legalBasis.
  - **ReportInputs.scale** 확장: `groundSpaces`/`basementSpaces`/`groundParkingArea`/`floor1Indoor`/`isReducingFloor1`/`parkingUnitArea`/`pilotiMode` 7개 필드. `buildInput.ts`가 `calculateGroundParking` + `calculateFloor1Indoor`로 채움. AI 프롬프트(`buildUserPrompt`)에 1층 분해 3줄(법정 건축면적 / 지상주차 + 필로티/벽체 / 1층 실내 가용 + 119조 인용) + 주차 배치 3분할(지상 N + 지하 M, 총 X) 추가.
  - **PDF (ReportDocument.ScalePage)** — (b) 산정 결과 표에 `groundParkingArea > 0` 시 2행 추가: `└ 1층 지상주차 (N대 × 30㎡, 필로티/벽체식)` + `✓ 1층 실내 가용면적`. `SunlightDiagram`에 buildingArea/groundParkingArea/showParking props 추가 — 1층 남측에 사선 패턴 + 점선 보더 + 🚗 1층 주차 라벨 (parkingFraction × 290px 폭). 하단 주석에 필로티/벽체식 구분 노출.
  - **3D ScaleVisualizer3D.BuildingMass**: 1F(i=0)에서 `day10ParkingFraction > 0`이면 단일 박스 대신 **분리 렌더** — 북측 실내(코랄, fully opaque) + 남측 주차(`PARKING_COLOR` transparent 0.25(필로티)/0.55(벽체식)) + `BoxEdges` 점선 보더 + drei `<Html>` 라벨 "🚗 1층 주차 N대 (필로티/벽체식)". 기존 pilotisFloors 오버레이는 Day 10 분리 활성 시 1F에서 스킵 (중복 회피). 2층 이상은 그대로.
  - **2D ScaleVisualizer**(정북단면도): `day10ParkingFraction > 0`이면 기존 `pilotisRect` 스킵, 대신 `day10ParkingRect` (남측 끝부터 1F 높이만큼) 사선 패턴 + 빨강 점선 보더 + 🚗 라벨.
  - 검증: lint **0 errors, 0 warnings** / `/simulator` HTTP 200 / 기본 mode=basement 상태라 Day 10 UI는 클라이언트 모드 토글 후 노출 (인터랙티브). buildInput·prompts·ReportDocument TypeScript 모두 컴파일 통과 = 데이터 흐름 정상.
- **2026-05-21** — Day 9 브랜딩 톤 통일 ("AI" → "전문/종합") + 분석 엔진 표시 제거 + 대기 UX 강화.
  - **PDF 텍스트**: 표지 부제 "AI 종합 분석" → "종합 분석", 표지 박스 "AI 한 줄 의견" → "전문 한 줄 의견", 1.검토 요약 박스 "AI 종합 의견" → "전문 종합 의견", 4번 페이지 제목 "4. AI 종합 분석" → "4. 부동산 IT 전문 종합 분석", 4번 페이지 하단 "분석 엔진: Google Gemini 2.5 Flash · 날짜" 메타블록 **완전 삭제**, 부록 면책 조항 "공법의 신 시뮬레이터의 자동 산정 결과와 AI 분석을 기반으로" → "부동산공법 데이터 분석 도구의 산정 결과와 전문 종합 분석을 기반으로".
  - **ReportDialog UI**: DialogDescription에서 "AI가" 주어 제거 → "현재 입력 데이터를 종합 분석하여...". IdleView 카드는 provider별 엔진명("Google Gemini 2.5 Flash 사용" 등) 제거하고 **단순화**: 키 등록 시 "✓ 분석 준비 완료", 미등록 시 "분석 도구가 설정되지 않았습니다". 시작 버튼 "🤖 AI 분석 시작" → "📊 전문 분석 시작", "AI 없이 PDF만" → "분석 없이 PDF만". 진행 단계 텍스트 "3/4 Gemini 2.5 Flash 분석 중..." → "3/4 전문 종합 분석 중...". ReadyView "AI 한 줄 의견" → "전문 한 줄 의견", 메타정보 "분석 엔진: Google Gemini 2.5 Flash · 날짜시각" → "분석일: 날짜"(엔진명 + 시각 제거).
  - **대기 UX 강화 (AnalyzingView)**: `useState` + `useEffect`로 1초마다 elapsed 카운트. 단계별 누적 진행률 (각 단계 25%, 3단계는 elapsed에 비례 0~25%) — `progressPercent = (stepNum-1)*25 + stepProgress`, 최대 95%로 캡. 진행률 바: `linear-gradient(90deg, #F0997B, #993C1D)` + `transition: 700ms`. 단계별 안심 메시지 (4단): <10s "입력 데이터 정밀 검토" / <25s "부동산공법 데이터 종합 분석" / <40s "결과 생성 중" / >=40s "곧 완료". 경과 시간 카운터 `경과 N초 · 평균 15~30초 소요`.
  - **백엔드는 변경 없음** — Gemini/Claude 호출 그대로, 사용자 표면에서만 엔진명·"AI" 표현 제거. /settings 페이지의 "AI API 키 설정" 헤더는 키 관리 기능 컨텍스트로 의도적으로 유지 (이번 작업 범위 외).
  - 검증: lint 0 errors / `/simulator` SSR에 "보고서 생성" trigger ×1, "AI"/"Gemini"/"Claude" 단어 **0회** 노출 ✓. Dialog 내부 카피는 닫힘 상태에서 base-ui Portal 미마운트라 SSR 비노출 — 인터랙티브 확인 필요.
- **2026-05-21** — Day 8 KPI 잘림 fix + 3D 매스 PDF 임베드.
  - **[A] SummaryPage KPI 2x2 그리드**: 기존 고정 폭 78pt × 4카드는 긴 한국어 ("제2종일반주거지역" 등)가 옆 카드를 침범. `Kpi2` 컴포넌트 신규 (flex:1 자동 분배, padding 14, 텍스트 22pt 기본 + valueFontSize prop으로 16pt 다운스케일). 4열 1행 → 2행 2카드 구조로 재구성, 카드 폭 ~78mm로 2배 확보. 용도지역 카드는 valueFontSize=15로 긴 명칭 수용 + sub에 `건폐율 60% · 용적률 250%` 부가 정보. 미사용된 기존 `KpiCard` 컴포넌트 삭제. accentColor 그대로 brand.primaryColor 전달.
  - **[B] 3D 매스 PDF 임베드**: `store/simulator.ts`에 `capture3D: (() => string) | null` + `setCapture3D` 추가. `ScaleVisualizer3D.tsx`의 `<Canvas>`에 `gl={{ preserveDrawingBuffer: true, antialias: true }}` 추가(toDataURL 활성) + `<CaptureRegistrar />` 자식 컴포넌트(useThree → gl.domElement.toDataURL("image/png") 함수를 mount 시 store에 등록, unmount 시 null로 해제). `lib/ai/types.ts`의 `ReportInputs`에 `visualization3D?: string` (base64 PNG dataURL) 추가. `ReportDialog`의 `handleStart`를 4단계로 확장: ① 3D 매스 캡쳐(`tryCapture3D` — `activateTabByText(["규모 검토"])` → 150ms 대기 → `activateTabByText(["3D 360°"])` → 700ms Canvas 마운트·첫 프레임 대기 → `useSimulatorStore.getState().capture3D?.()` 호출) ② 데이터 수집 ③ AI 분석(이미지는 AI에 전달 안 함 — `built` 그대로 사용, 본문 가벼움 유지) ④ 결과 + visualization3D를 input에 주입. `handleSkip`도 동일하게 캡쳐 후 PDF만. 캡쳐 실패는 `console.warn`만 출력하고 graceful — PDF에 (d) 섹션이 안 들어감. `ReportDocument`의 `ScalePage`에 `(d) 3D 매스 시각화` 섹션 — `input.visualization3D ? <View wrap={false}>...<PdfImage src={...} height=180 objectFit=contain />...</View> : null`. PDF 임포트에 `Image as PdfImage` 추가. IdleView 본문에 💡 안내 추가 ("현재 화면의 3D 매스 모습이 함께 캡쳐됩니다. 분석 전에 원하는 각도로 회전해 두세요").
  - 검증: lint 0 errors / `/simulator` 200, "보고서 생성"·"규모 검토"·"3D 360°" Tabs SSR 정상 / Node 스모크는 JSX·alias 컴파일 비용으로 생략(기존 6페이지 toBuffer는 Day 6에서 확인). 인터랙티브 검증(2x2 잘림 해결·캡쳐 이미지·4단계 진행·캡쳐 실패시 graceful)은 사용자 브라우저에서 확인.
- **2026-05-21** — Day 7 화이트라벨 + PDF 메모리 누수 fix.
  - **화이트라벨**: `lib/branding/{types,defaults,storage}.ts` 신규 — `BrandConfig` 10필드(companyName/Tagline KR·EN, reportSubtitle, authorName, legalAdvisor, corporationName, ceoTitle, primaryColor) + LocalStorage + `gyumo:brand-changed` 이벤트로 같은 탭 동기화 + `useBrandConfig`(useSyncExternalStore). `components/settings/BrandCard.tsx`(10 필드 입력 + 색상 picker + 저장/리셋, dirty 표시). `/settings` 페이지 하단에 카드 추가. `ReportDocument.tsx`는 prop으로 `brand?: BrandConfig` 받고, 미제공 시 `getBrandConfig()` 호출. 6개 페이지 함수(`CoverPage`/`SummaryPage`/`ScalePage`/`CostPage`/`AIPage`/`AppendixPage`)와 `FixedHeader`에 brand 전파. 하드코딩 텍스트 교체: 표지 상단 띠("MR. HOMES · 공법의 신" → `${companyNameEn} · ${brandTaglineEn}`), 표지 부제(`reportSubtitle`), 표지 푸터 2줄(`brandTagline + authorName + legalAdvisor`, `corporationName + ceoTitle`), 모든 페이지 헤더(`companyNameEn · brandTagline`), 부록 면책 조항(`corporationName`). primaryColor 적용: 표지 상단 띠 배경, 표지 정보 박스 좌측 보더, oneLiner 박스 라벨 색, 페이지 헤더 브랜드 텍스트 색, KPI accent 카드 배경/보더, AI 종합 의견 박스 좌측 보더, 핵심 리스크 번호 배지, 총 사업비 박스 배경, 다음 단계 ☐ 아이콘 색.
  - **PDF 메모리 누수 fix**: 증상 — PDF 다운로드/인쇄 후 시뮬레이터 페이지 멈춤. 원인 — `PDFDownloadLink`가 React 트리에 영구 마운트되어 입력 변경 시마다 PDF 컨텍스트를 재생성·메모리 점유. 해결: `PDFDownloadLink`를 완전 제거하고 `handleDownload`/`handlePrint`를 이벤트 콜백 안에서 `await import("@react-pdf/renderer")` → `pdf().toBlob()` → `URL.createObjectURL` → `<a>` 클릭/`window.open` → `finally`에서 `setTimeout(URL.revokeObjectURL, ...)` + blob/url 참조 null. 다운로드는 500ms, 인쇄는 30초(미리보기 시간 확보) 후 revoke. `pdfStatus` state 추가로 버튼 disabled 처리, 에러 시 `console.error` + alert.
  - 검증: lint 0 errors / `/settings` 200, 브랜드 카드 SSR(10 필드 + 색상 + "기본값(미스터홈즈)으로" 버튼 + #993C1D ×4 노출, 모든 기본값 placeholder·initial value 표시) / `/simulator` 200, "PDFDownloadLink" 마크업 사라짐 확인. 인터랙티브 검증: PDF 다운로드 후 시뮬레이터 페이지 응답성·메모리 변화는 사용자 브라우저에서 확인 필요.
- **2026-05-21** — Day 6 후속 수정 (면적 단위 통일 + 다이얼로그 무반응 fix).
  - **면적 단위 통일**: `lib/utils/area.ts` 신규 — `formatArea(sqm)` "661.16㎡ (200평)", `formatPyeongAsArea(py)` "991.7㎡ (300평)", `pyeongToSqmDisplay`/`sqmToPyeongDisplay`로 input 옆 라이브 변환. PDF `ReportDocument` — 표지/요약 KPI/규모 검토(입력·산정)/비용(지상·지하 평수)/총 사업비 박스 모두 ㎡ (평) 포맷. AI 프롬프트 `buildUserPrompt`도 동일 포맷 + ㎡당 사업비 추가. 시뮬레이터 `ResultMetrics` 카드 4개(대지/건축/법정/실제) `formatArea`로 교체. `SliderInputRow`에 `conversion` slot 추가 — `BasicCostInputs`의 abovePyeong·basementPyeong은 `(991.7㎡)` 보조 표시, `Farmland/ForestFee`의 farmArea·forestArea는 `(200평)` 보조. `CostResults` 총 연면적 줄도 `formatPyeongAsArea`로 갱신.
  - **다이얼로그 무반응 버그**: 원인 — `ReportDialogTrigger`가 trigger를 별도 `<Dialog>` root에 넣고 content를 다른 `<Dialog>` root에 넣은 구조. base-ui Dialog Root는 자체 컨텍스트로 trigger·content를 묶기 때문에 분리 root는 trigger 클릭이 content를 열지 못함(또는 비활성 버튼 상태로 표시). 수정: `ReportDialog`를 단일 컴포넌트로 합쳐 trigger와 content를 같은 `<Dialog open onOpenChange>` root 안에 통합. `useActiveProvider` hook(`useSyncExternalStore` 기반)으로 키 상태를 SSR-safe 구독. `useEffect` 대신 `onOpenChange` 이벤트 핸들러에서 에러→idle 초기화(set-state-in-effect 회피). `handleStart`는 즉시 `setStatus("analyzing")` + 200ms 대기로 UI 갱신 보장, 모든 단계에 `console.log("[ReportDialog] ...")` 추가, Dialog 하단에 항상 표시되는 디버그 details 패널(현재 상태·활성 provider·키 마스킹·최근 에러) 추가. 검증: lint 0 errors / `/simulator` 200 / 단일 button 마크업으로 trigger 렌더(이중 Dialog root 제거 확인) / "200평" ×3, "㎡ (" ×4 SSR 노출.
- **2026-05-21** — Day 6 컨설팅 PDF 출력 + AI 종합 분석. `@react-pdf/renderer` + `@google/generative-ai` + `@anthropic-ai/sdk` + shadcn `dialog`/`sonner` 설치. `lib/ai/keys.ts` LocalStorage 키 관리 + `useSyncExternalStore` 기반 SSR-safe hooks(`useGeminiKey`/`useClaudeKey`/`useActiveProvider`) + 변경 시 `gyumo:keys-changed` 이벤트로 같은 탭 동기화. `lib/ai/types.ts` (`ReportInputs` 규모+비용 합산, `AIAnalysis` summary/risks[3]/recommendations[3]/costAdequacy/nextSteps[3]/oneLiner). `lib/ai/prompts.ts` 시스템 프롬프트("부동산공법 28년 경력 컨설턴트") + JSON 스키마 강제 + buildUserPrompt(현재 store 값을 풀어 자연어 prompt로). `app/api/ai/analyze/route.ts` 서버 API — Gemini는 `gemini-2.5-flash` + `responseMimeType:application/json` + `systemInstruction`, Claude는 `claude-3-5-sonnet-20241022`. 키 보안 위해 모든 외부 호출이 본 서버 경유, 본 서버는 키를 로그에 남기지 않음. `lib/ai/analyze.ts` 클라이언트 analyzeReport + testKey (Gemini는 브라우저 직접, Claude는 서버 경유). `app/(app)/settings/page.tsx` 2 카드 (Gemini 1순위 + Claude 2순위) + 입력/저장/삭제/테스트 + 발급 링크 + 마스킹 표시. `lib/pdf/fonts.ts` Pretendard woff 등록 (jsdelivr CDN) + hyphenation 비활성. `lib/pdf/tokens.ts` 색·치수. `components/report/ReportDocument.tsx` 7페이지(표지+요약+규모+비용+AI(있을때)+부록) — 모든 표/박스/차트/카드에 `wrap={false}`, 표지 외 모든 페이지 fixed 헤더·푸터 + `pageNumber/totalPages`. SVG 직접 렌더: 일조권 사선 정북단면도, 비용 분해 수평 막대 차트(부담금 비활성시 자동 제외), 코랄 풀블리드 표지 띠. `lib/report/buildInput.ts` store→ReportInputs 합성. `components/report/ReportDialog.tsx` 4 상태(idle/analyzing/ready/error) + 키 상태 카드 + 단계 표시 + AI 결과 미리보기 + PDFDownloadLink(`next/dynamic` ssr:false) + 인쇄(`pdf().toBlob() → window.open`). 시뮬레이터 헤더 우측에 `보고서 생성` 버튼 + ⚙️ → `/settings` 링크. 검증: lint 0 errors / `/settings` `/simulator` 모두 HTTP 200 / Node에서 `@react-pdf/renderer.renderToBuffer`로 6페이지 미니멀 문서 정상 생성(4.4KB) — PDF 툴체인 동작 확인. 7페이지 실문서·페이지 잘림 여부·AI 호출 결과는 사용자 브라우저에서 API 키 등록 후 인터랙티브 검증 필요.

---

## 11. Claude Code 작업 시 주의사항

0. **🔑 DATAGO_KEY는 3개 앱 공유** — data.go.kr 키를 교체하면 **real-estate-infographic · gyumo · mrk-realestate(Supabase app_config.DATA_GO_KR_KEY)** 를 반드시 함께 바꿀 것. 2026-08-31 gyumo만 누락돼 시세 전 기능이 몇 주간 "자료 없음"으로 위장 실패했다. 키 상태는 `GET /api/health`로 즉시 확인 가능(매일 07시 크론이 실패 시 관리자 메일 발송).

0-1. **🔑 VWORLD_KEY 는 도메인에 묶여 있다** — 운영 키와 `VWORLD_DOMAIN` 은 짝으로 맞아야 한다. `INVALID_KEY` = 키 자체가 등록 안 됨(만료·삭제), `INCORRECT_KEY` = 키와 도메인 불일치. 환경변수를 바꾸면 재배포해야 반영된다. 상태는 `GET /api/health`, 원인 코드는 `/api/wms` 응답으로 확인.

1. **`prototype.html`을 절대 수정하지 말 것** — v0.1 참고 원본. React 컴포넌트는 `app/(app)/simulator/`에 새로 작성.
2. **법령 인용은 정확하게** — 운영자가 "공법의 신" 브랜드이므로 부정확한 조문 인용은 신뢰도 치명타.
3. **"Mr. Holmes" 금지** — 브랜드명은 항상 **"미스터홈즈 (미스터홈즈)"**.
4. **고상철 한자**는 **高相喆** (相, 尙 아님).
5. 모든 UI 텍스트는 한국어 우선, 영문 보조.
6. 결제·개인정보 다루는 부분은 Supabase RLS 정책 필수.
7. **보고서는 빈칸 없이 꽉 차게, 쪽 위아래가 깨지지 않게** (2026-12-29 대표님 원칙). 새 보고서·새 섹션은 `FillBlock` 으로 만들고, `render(x)` 는 정확히 x 만큼 커져야 한다. react-pdf 의 자동 쪽 넘김(`wrap`)·`minPresenceAhead` 로 쪽을 나누지 말 것. 바꾼 뒤에는 `reportLayout`·`onePagerPdf`·`shortReports` 시험을 돌리고 PDF 를 눈으로 본다.
