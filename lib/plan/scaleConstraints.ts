// 규모에 영향을 주지만 이 도구가 자동 반영하지 못하는 규제 — "미확인" 목록 (2026-09-18)
//
// 원칙: 목록에 하나라도 있으면 규모·사업성 결론을 확정형으로 쓰지 않는다.
//       "없음"은 조회 결과 규제가 안 나온 경우에만. 조회 자체를 안 했으면 "토지이용계획 미조회".

export interface ScaleConstraint {
  key: string;
  label: string;
  /** 무엇이 바뀔 수 있는지 */
  effect: string;
  /** 어디서 확인하는지 */
  where: string;
  /** 규모가 아니라 취득 절차·세금 등에 걸리는 규제 — 확인 전에 무엇이 달라지는지. 없으면 규모가 바뀔 수 있는 규제다. */
  pending?: string;
}

const PATTERNS: Array<{ re: RegExp; c: ScaleConstraint }> = [
  { re: /지구단위계획/, c: { key: "dup", label: "지구단위계획구역", effect: "기준·허용·상한용적률, 건축선·벽면선, 용도·높이 지침이 규모를 바꿀 수 있음", where: "결정도·시행지침(관할 구청)" } },
  { re: /가로구역별\s*최고높이|최고높이/, c: { key: "street-height", label: "가로구역별 최고높이 제한", effect: "층수·높이 상한이 입력 조건보다 낮을 수 있음", where: "가로구역별 최고높이 고시" } },
  { re: /고도지구|최고고도/, c: { key: "altitude", label: "고도지구", effect: "건축물 높이 상한", where: "도시관리계획 결정도" } },
  { re: /대공방어|비행안전|군사/, c: { key: "military", label: "대공방어협조구역·군사 관련 구역", effect: "일정 높이 이상 협의 필요", where: "관할 부대 협의" } },
  { re: /경관지구/, c: { key: "view", label: "경관지구", effect: "높이·형태·색채 제한", where: "도시계획 조례" } },
  { re: /문화[유재]|역사문화/, c: { key: "heritage", label: "문화유산 관련 구역", effect: "앙각·높이 제한, 현상변경 허가", where: "국가유산청·지자체" } },
  { re: /개발제한구역/, c: { key: "gb", label: "개발제한구역", effect: "건축 원칙적 제한", where: "관할 지자체" } },
  // "(한강)폐기물매립시설 설치제한지역(저촉)" 같은 제한지역·권역은 대지 축소와 무관 → 제외
  { re: /^(?!.*(제한지역|권역)).*(도로|[소중대광]로|공원|녹지|광장|주차장|학교|하천|철도|시설).*\(저촉\)/, c: { key: "conflict", label: "도시계획시설 등 저촉", effect: "저촉 부분 대지면적·건축 가능 범위 축소", where: "토지이음 도면" } },
  { re: /집단취락지구/, c: { key: "settlement-group", label: "집단취락지구", effect: "개발제한구역법령을 따름 — 건폐율·용적률 자동 계산에 넣지 않음", where: "관할 지자체" } },
  { re: /자연취락지구\(저촉\)/, c: { key: "settlement-partial", label: "자연취락지구 일부 저촉", effect: "필지 일부만 걸쳐 건폐율·용적률이 면적에 따라 달라짐(국토계획법 제84조) — 자동 계산에 넣지 않음", where: "토지이용계획확인서 · 관할 지자체" } },
  { re: /^자연취락지구$/, c: { key: "settlement-floors", label: "자연취락지구 층수·용도 제한", effect: "건축물 4층 이하, 지을 수 있는 용도 제한 — 건폐율·용적률만 자동 반영하고 층수·용도는 계산에 넣지 않음", where: "국토계획법 시행령 별표 23 · 도시계획 조례" } },
  { re: /정비구역|재정비촉진/, c: { key: "renewal", label: "정비구역", effect: "정비계획에 따른 규모·용도", where: "정비계획 고시" } },
  // 아래 3종은 "대지 축소·건축 가능 범위"가 아니라 취득·보유 단계의 비용·절차에 영향을 준다
  // (docs/report-trust-audit-20261006.md B7 — 규모 산정엔 안 빠졌지만 사업성·취득 리스크에서
  // 누락되면 안 되는 항목).
  { re: /토지거래계약에\s*관한\s*허가구역|토지거래허가구역/, c: { key: "land-trade-permit", label: "토지거래계약에관한허가구역", effect: "일정 면적을 넘으면 계약 전 시·군·구 허가 필요 · 허가받은 목적대로 이용할 의무", where: "부동산 거래신고 등에 관한 법률 제11조·제17조 · 관할 시·군·구", pending: "허가 여부와 이용의무에 따라 취득 일정·활용이 달라질 수 있습니다" } },
  { re: /과밀억제권역/, c: { key: "overconcentration", label: "과밀억제권역", effect: "법인 설립·지점 설치·전입에 따른 취득이나 본점용 신축 등은 취득세 중과 가능 — 토지 취득부대비에 반영 필요", where: "지방세법 제13조 · 수도권정비계획법", pending: "취득세 중과 대상이면 취득 비용이 늘 수 있습니다" } },
  { re: /폐기물매립시설\s*설치제한지역/, c: { key: "waste-facility", label: "폐기물매립시설 설치제한지역(저촉)", effect: "폐기물처리시설 관련 입지 제한 — 저촉 범위·행위제한 확인 필요", where: "폐기물시설촉진법 · 한강수계법 등 해당 법령", pending: "저촉 범위와 행위제한 확인이 필요합니다" } },
];

/** 조회 여부와 무관하게 이 도구가 확인하지 않는 설계 제약 */
export const ALWAYS_UNVERIFIED: ScaleConstraint[] = [
  { key: "setback", label: "건축선·대지 안의 공지", effect: "건축 가능 영역 축소", where: "건축 조례·지구단위계획" },
  { key: "access", label: "접도·차량 출입 위치", effect: "주차 램프·출입구 배치", where: "현황측량·도로관리청" },
  { key: "core", label: "코어·피난·설비·조경·공개공지", effect: "전용 가능 면적·1층 배치", where: "건축사 배치 검토" },
];

/** 사업성 판정 보류 사유에 넣는 미확인 규제 문장 — 화면·PDF 공용 */
export function unresolvedNotes(cons: { fetched: boolean; items: ScaleConstraint[] }): string[] {
  if (!cons.fetched) return ["토지이용계획 미조회 — 규모 자체가 바뀔 수 있습니다."];
  return cons.items.map((c) => `${c.label} — ${c.pending ?? "규모 자체가 바뀔 수 있습니다"}.`);
}

export function scaleConstraintsFrom(useAttrs: string[] | undefined | null): {
  fetched: boolean;
  items: ScaleConstraint[];
} {
  if (!useAttrs) return { fetched: false, items: [] };
  const out: ScaleConstraint[] = [];
  const seen = new Set<string>();
  for (const a of useAttrs) {
    if (a.includes("(접함)")) continue; // 경계만 맞닿음 — 지정된 것이 아니다
    for (const { re, c } of PATTERNS) {
      if (re.test(a) && !seen.has(c.key)) {
        seen.add(c.key);
        out.push(c);
      }
    }
  }
  return { fetched: true, items: out };
}
