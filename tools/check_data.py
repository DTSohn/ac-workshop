# -*- coding: utf-8 -*-
"""
check_data.py — docs/data.js의 수치를 엑셀과 다시 대조한다.

  python tools/check_data.py        (불일치가 있으면 종료 코드 1)

make_data.py와 다른 방식으로 읽는다. make_data.py는 열 '이름'으로 값을 찾고,
이 스크립트는 열 이름을 쓰지 않는다.
  [A] 핵심 수치를 엑셀 셀 좌표(D3, J16 …)로 직접 읽어 비교한다. 좌표 옆 이름표 셀도 함께 확인한다.
  [B] 표 전체를 pandas로 머리글 없이 읽어, 열 '위치'로 data.js의 모든 값과 비교한다.
      엑셀 줄 수와 data.js 레코드 수가 같은지도 본다.
  [C] data.js에 들어 있는 모든 숫자가 원천 엑셀 3개의 어느 셀엔가 있는 값인지 본다
      (손으로 적은 숫자가 없음을 확인). 계산값(nOther*)과 Friedman 문장에서 뽑은 값은 따로 검산한다.
  [D] 구조: 영역·문항 수, 이름·문항 내용이 빠진 부호가 없는지.
"""
import io
import json
import math
import re
import sys
from pathlib import Path

import openpyxl
import pandas as pd

HERE = Path(__file__).resolve().parent
SRC_DIR = HERE.parents[3] / "AI역량진단" / "analysis" / "통합_2026-12-09" / "분석"
DATA_JS = HERE.parent / "docs" / "data.js"
F1 = "분석결과_1_수준·집단비교.xlsx"
F2 = "분석결과_2_확인적요인분석.xlsx"
F7 = "분석결과_7_구성원 개인 특성별 차이.xlsx"

problems = []
counts = {}


def note(section, ok, msg):
    counts.setdefault(section, [0, 0])
    counts[section][0] += 1
    if not ok:
        counts[section][1] += 1
        problems.append(f"[{section}] {msg}")


def load_data():
    text = DATA_JS.read_text(encoding="utf-8")
    body = "\n".join(l for l in text.splitlines() if not l.startswith("//")).strip()
    m = re.match(r"^window\.DATA\s*=\s*(.*);\s*$", body, re.S)
    if not m:
        raise SystemExit("[오류] data.js가 'window.DATA = {...};' 꼴이 아닙니다.")
    return json.loads(m.group(1))


def blank(v):
    return v is None or (isinstance(v, float) and math.isnan(v))


def same(a, b):
    """엑셀 값 a와 data.js 값 b가 같은가. 빈 셀 ↔ null."""
    if blank(a) or blank(b):
        return blank(a) and blank(b)
    if isinstance(a, str) or isinstance(b, str):
        return a == b
    return float(a) == float(b)


def get(rec, path):
    cur = rec
    for part in path.split("."):
        if cur is None:
            return None
        if part.isdigit():
            i = int(part)
            cur = cur[i] if i < len(cur) else None
        else:
            cur = cur.get(part)
    return cur


# ----------------------------------------------------------------------------
# [A] 셀 좌표 직접 대조
# ----------------------------------------------------------------------------
def check_cells(D):
    wbs = {f: openpyxl.load_workbook(SRC_DIR / f, data_only=True) for f in (F1, F2, F7)}

    def find(lst, **kw):
        hit = [x for x in lst if all(x.get(k) == v for k, v in kw.items())]
        return hit[0] if len(hit) == 1 else None

    o3b, o3c, o3d, o3e = D["org-3b"], D["org-3c"], D["org-3d"]["byTrait"], D["org-3e"]["byTrait"]
    m3a, m3b, m3c, m3d = D["mem-3a"], D["mem-3b"], D["mem-3c"], D["mem-3d"]
    m3e, m3f, m3g = D["mem-3e"]["byTrait"], D["mem-3f"]["byTrait"], D["mem-3g"]["byTrait"]
    area = lambda c: find(o3b["areas"], code=c)
    fac = lambda c: find(m3b["factors"], code=c)
    per = lambda k: find(m3b["perception"], outcome=k)
    test = lambda t, o, b: find(m3d["byTrait"][t]["tests"], outcome=o, basisKey=b, main=True)

    # (설명, data.js 값, 파일, 시트, 셀, [(이름표 셀, 기대 글자)…])
    checks = [
        ("org-3a 분석 기업 수", D["org-3a"]["sample"]["nAnalyzed"], F1, "기업_영역별 수준", "C8", [("A8", "기업 도구 총점(26문항)")]),
        ("org-3a 수도권 기업 수", D["org-3a"]["byTrait"][0]["groups"][0]["n"], F1, "기업_특성별 영역", "D8", [("B8", "지역"), ("C8", "수도권")]),
        ("org-3a 제조업 기업 수", D["org-3a"]["byTrait"][1]["groups"][0]["n"], F1, "기업_특성별 영역", "D15", [("B15", "산업"), ("C15", "제조업")]),
        ("org-3a 300인 이상 기업 수", D["org-3a"]["byTrait"][2]["groups"][0]["n"], F1, "기업_특성별 영역", "D22", [("B22", "규모"), ("C22", "300인 이상")]),
        ("org-3a 6요인 CFI", D["org-3a"]["cfa"]["main"]["cfi"], F2, "기업_적합도", "D2", [("A2", "6요인(확정 구조: 예산 문항을 C1 전략·리더십으로)"), ("D1", "CFI")]),
        ("org-3a 1요인 CFI", D["org-3a"]["cfa"]["oneFactor"]["cfi"], F2, "기업_적합도", "D4", [("A4", "1요인")]),
        ("org-3b 데이터·인프라 보유율", area("C2")["mean"], F1, "기업_영역별 수준", "D3", [("A3", "C2 데이터·인프라"), ("D1", "보유율 평균(%)")]),
        ("org-3b 데이터·인프라 CI 하한", area("C2")["ciLo"], F1, "기업_영역별 수준", "F3", [("F1", "95% CI 하한")]),
        ("org-3b 데이터·인프라 CI 상한", area("C2")["ciHi"], F1, "기업_영역별 수준", "G3", [("G1", "95% CI 상한")]),
        ("org-3b 전략·리더십 보유율", area("C1")["mean"], F1, "기업_영역별 수준", "D2", [("A2", "C1 전략·리더십")]),
        ("org-3b AI 사용 규칙·책임 보유율", area("C5")["mean"], F1, "기업_영역별 수준", "D6", [("A6", "C5 AI 사용 규칙·책임")]),
        ("org-3b AI 사용 규칙·책임 1개 이하 비율", area("C5")["pctAtMost25"], F1, "기업_영역별 수준", "J6", [("J1", "25% 이하(%)")]),
        ("org-3b AI 업무 정착 표준편차", area("C6")["sd"], F1, "기업_영역별 수준", "E7", [("A7", "C6 AI 업무 정착"), ("E1", "SD")]),
        ("org-3b 총점 평균", o3b["total"]["mean"], F1, "기업_영역별 수준", "D8", []),
        ("org-3b 제도·풍토–업무 정착 p(Holm)", find(o3b["pairs"], a="C4", b="C6")["pHolm"], F1, "기업_영역 간 차이", "J16", [("A16", "C4 제도·풍토"), ("B16", "C6 AI 업무 정착"), ("J2", "p(Holm 보정)")]),
        ("org-3b 전략·리더십–데이터·인프라 차이", find(o3b["pairs"], a="C1", b="C2")["diff"], F1, "기업_영역 간 차이", "F3", [("A3", "C1 전략·리더십"), ("B3", "C2 데이터·인프라")]),
        ("org-3c AI 활용처 문서 기록", find(o3c["items"], code="C1-01")["pct"], F1, "기업_문항별 수준", "E2", [("B2", "C1-01"), ("E1", "보유율(%)")]),
        ("org-3c AI 사용 규칙 문서·공지", find(o3c["items"], code="C5-01")["pct"], F1, "기업_문항별 수준", "E20", [("B20", "C5-01")]),
        ("org-3c 기밀 입력 금지 공지·교육", find(o3c["items"], code="C5-02")["pct"], F1, "기업_문항별 수준", "E21", [("B21", "C5-02")]),
        ("org-3c 업무 기록 공동 시스템 관리", find(o3c["items"], code="C2-01")["pct"], F1, "기업_문항별 수준", "E7", [("B7", "C2-01")]),
        ("org-3d 지역×전략·리더십 수도권 평균", find(o3d["region"]["rows"], areaCode="C1")["groups"][0]["mean"], F1, "기업_특성별 영역", "E2", [("A2", "C1 전략·리더십"), ("B2", "지역"), ("C2", "수도권")]),
        ("org-3d 지역×전략·리더십 비수도권 평균", find(o3d["region"]["rows"], areaCode="C1")["groups"][1]["mean"], F1, "기업_특성별 영역", "I2", [("G2", "비수도권")]),
        ("org-3d 지역×전략·리더십 p", find(o3d["region"]["rows"], areaCode="C1")["p"], F1, "기업_특성별 영역", "M2", [("M1", "p")]),
        ("org-3d 산업×AI 사용 규칙·책임 p", find(o3d["industry"]["rows"], areaCode="C5")["p"], F1, "기업_특성별 영역", "M13", [("A13", "C5 AI 사용 규칙·책임"), ("B13", "산업")]),
        ("org-3d 규모×제도·풍토 300인 이상 평균", find(o3d["size"]["rows"], areaCode="C4")["groups"][0]["mean"], F1, "기업_특성별 영역", "E19", [("A19", "C4 제도·풍토"), ("B19", "규모")]),
        ("org-3d 규모×제도·풍토 효과크기 d", find(o3d["size"]["rows"], areaCode="C4")["d"], F1, "기업_특성별 영역", "N19", [("N1", "d")]),
        ("org-3e 지역×공식 안건·방침 수도권", find(o3e["region"]["rows"], code="C1-02")["groups"][0]["pct"], F1, "기업_특성별 문항", "G3", [("A3", "지역"), ("C3", "C1-02")]),
        ("org-3e 지역×공식 안건·방침 q", find(o3e["region"]["rows"], code="C1-02")["q"], F1, "기업_특성별 문항", "P3", [("P1", "q(FDR, 26문항)")]),
        ("org-3e 산업×외부 전문가·기관 q", find(o3e["industry"]["rows"], code="C3-05")["q"], F1, "기업_특성별 문항", "P40", [("A40", "산업"), ("C40", "C3-05")]),
        ("org-3e 규모×규칙 문서·공지 300인 미만", find(o3e["size"]["rows"], code="C5-01")["groups"][1]["pct"], F1, "기업_특성별 문항", "J72", [("A72", "규모"), ("C72", "C5-01")]),
        ("mem-3a 훈련생 수", m3a["sample"]["nTrainees"], F1, "구성원_영역별 수준", "C2", [("A2", "AI 사용자 비율(게이트 있다)"), ("B2", "전체 참여자")]),
        ("mem-3a AI 사용자 수", m3a["sample"]["nUsers"], F1, "구성원_영역별 수준", "C14", [("A14", "U2 확산·지원 행동"), ("B14", "AI 사용자")]),
        ("mem-3a 여성 인원", m3a["personTraits"][0]["groups"][0]["nAll"], F7, "집단 구성", "C3", [("A3", "성별"), ("B3", "여성")]),
        ("mem-3a 생산·현장 직무 인원", m3a["personTraits"][2]["groups"][1]["nAll"], F7, "집단 구성", "C12", [("A12", "주된 직무"), ("B12", "생산·현장·품질·설비")]),
        ("mem-3a 50대 이상 AI 사용자", m3a["personTraits"][1]["groups"][3]["nUsers"], F7, "집단 구성", "E9", [("B9", "50대 이상"), ("E2", "n(AI 사용자)")]),
        ("mem-3a 수도권 소속 인원", m3a["firmTraits"][0]["groups"][0]["nAll"], F1, "구성원_특성별 영역", "E2", [("C2", "지역"), ("D2", "수도권")]),
        ("mem-3a 5요인 CFI", m3a["cfa"]["main"]["cfi"], F2, "구성원_적합도", "D2", [("A2", "5요인(U1은 지표 4개)")]),
        ("mem-3a 1요인 CFI", m3a["cfa"]["oneFactor"]["cfi"], F2, "구성원_적합도", "D7", [("A7", "1요인")]),
        ("mem-3b AI 사용자 비율", m3b["gate"]["all"]["mean"], F1, "구성원_영역별 수준", "D2", [("D1", "평균")]),
        ("mem-3b AI 활용 행동 평균(사용자)", fac("U1")["users"]["mean"], F1, "구성원_영역별 수준", "D4", [("A4", "U1 AI 활용 행동(빈도·심도 문항 평균)"), ("B4", "AI 사용자")]),
        ("mem-3b 확산·지원 행동 평균(사용자)", fac("U2")["users"]["mean"], F1, "구성원_영역별 수준", "D14", []),
        ("mem-3b 업무 재설계 행동 평균(사용자)", fac("U3")["users"]["mean"], F1, "구성원_영역별 수준", "D16", [("A16", "U3 업무 재설계 행동"), ("B16", "AI 사용자")]),
        ("mem-3b AI 산출물 검증 행동 평균", fac("U4")["users"]["mean"], F1, "구성원_영역별 수준", "D17", [("A17", "U4 AI 산출물 검증 행동")]),
        ("mem-3b 안전 사용 행동 SD", fac("U5")["users"]["sd"], F1, "구성원_영역별 수준", "E18", [("A18", "U5 안전 사용 행동"), ("E1", "SD")]),
        ("mem-3b 제도·풍토 지각(전체, 역문항 제외)", per("C4M_noRev")["all"]["mean"], F1, "구성원_영역별 수준", "D22", [("A22", "C4-M 제도·풍토(구성원 지각, 역문항 제외 4문항)"), ("B22", "전체 참여자")]),
        ("mem-3b AI 업무 정착 지각(전체, 역문항 제외)", per("C6M_noRev")["all"]["mean"], F1, "구성원_영역별 수준", "D28", [("A28", "C6-M AI 업무 정착(구성원 지각, 역문항 제외 4문항)"), ("B28", "전체 참여자")]),
        ("mem-3b 활용–확산·지원 차이", find(m3b["pairs"], a="U1", b="U2")["diff"], F1, "구성원_영역 간 차이", "G2", [("B2", "U2 확산·지원 행동"), ("G1", "차이(A-B)")]),
        ("mem-3b 확산·지원–업무 재설계 p(Holm)", find(m3b["pairs"], a="U2", b="U3")["pHolm"], F1, "구성원_영역 간 차이", "L8", [("A8", "U2 확산·지원 행동"), ("B8", "U3 업무 재설계 행동"), ("L1", "p(Holm 보정)")]),
        ("mem-3c 필요한 지원 건의 평균", find(m3c["items"], code="U2-10")["mean"], F1, "구성원_문항별 수준", "F13", [("B13", "U2-10"), ("F1", "평균")]),
        ("mem-3c 팀 공통 방식 제안 평균", find(m3c["items"], code="U3-11")["mean"], F1, "구성원_문항별 수준", "F20", [("B20", "U3-11")]),
        ("mem-3c 업무에 AI 도구 사용 평균", find(m3c["items"], code="U1-01")["mean"], F1, "구성원_문항별 수준", "F2", [("B2", "U1-01")]),
        ("mem-3c 범위 지표 평균(사용자)", find(m3c["items"], code="U1-05")["mean"], F1, "구성원_영역별 수준", "D12", [("A12", "U1 지표: 범위(담당 업무 중 AI 사용 비율)"), ("B12", "AI 사용자")]),
        ("mem-3c 자료 조사·검색 AI 사용 비율", find(m3c["tasks"], task="자료 조사·검색")["pctUseAmongResponsible"], F1, "구성원_업무별 AI 사용(범위)", "E4", [("A4", "자료 조사·검색")]),
        ("mem-3c 작업 일정·계획 수립 AI 사용 비율", find(m3c["tasks"], task="작업 일정·계획 수립")["pctUseAmongResponsible"], F1, "구성원_업무별 AI 사용(범위)", "E11", [("A11", "작업 일정·계획 수립")]),
        ("mem-3c 실수해도 불이익 걱정 없음 평균", find(m3c["perceptionItems"], code="C4M1")["mean"], F1, "구성원_문항별 수준", "F29", [("B29", "C4M1")]),
        ("mem-3d 연령대×사용자 비율 50대 이상", test("age", "gate", "all")["groups"][3]["mean"], F7, "영역별 차이", "V16", [("A16", "연령대"), ("B16", "AI 사용자 비율(게이트 있다)"), ("T16", "50대 이상")]),
        ("mem-3d 연령대×검증 50대 이상", test("age", "U4", "users")["groups"][3]["mean"], F7, "영역별 차이", "V20", [("B20", "U4 AI 산출물 검증 행동")]),
        ("mem-3d 연령대×안전 사용 50대 이상", test("age", "U5", "users")["groups"][3]["mean"], F7, "영역별 차이", "V21", [("B21", "U5 안전 사용 행동")]),
        ("mem-3d 직무×사용자 비율 생산·현장", test("job", "gate", "all")["groups"][1]["mean"], F7, "영역별 차이", "J29", [("A29", "주된 직무"), ("H29", "생산·현장·품질·설비")]),
        ("mem-3d 연령대×사용자 비율 군집 보정 p", test("age", "gate", "all")["pCluster"], F7, "영역별 차이", "N16", [("N2", "p(기업 군집 보정)")]),
        ("mem-3d 성별×정착 지각 q", test("gender", "C6M_noRev", "all")["q"], F7, "영역별 차이", "Y10", [("A10", "성별"), ("Y2", "q(FDR, 본문용 전체)")]),
        ("mem-3d 격자 주된 직무×사용자 비율 글자", m3d["grid"]["job"]["gate"]["summaryText"], F7, "요약(군집 보정 p)", "B5", [("A5", "주된 직무"), ("B2", "AI 사용자 비율(게이트 있다)")]),
        ("mem-3d 쌍별 20대 이하–50대 이상 사용자 비율 p(Holm)", find(m3d["byTrait"]["age"]["pairs"], outcome="gate", a="20대 이하", b="50대 이상")["pHolm"], F7, "쌍별 비교", "J5", [("A5", "연령대"), ("C5", "20대 이하"), ("D5", "50대 이상")]),
        ("mem-3e 지역×사용자 비율 수도권", find(m3e["region"]["rows"], outcome="gate")["groups"][0]["mean"], F1, "구성원_특성별 영역", "F2", [("A2", "AI 사용자 비율(게이트 있다)")]),
        ("mem-3e 지역×활용(사용자) 군집 보정 p", find(m3e["region"]["rows"], outcome="U1", basisKey="users")["pCluster"], F1, "구성원_특성별 영역", "P6", [("A6", "U1 AI 활용 행동(빈도·심도 문항 평균)"), ("B6", "AI 사용자"), ("P1", "p(기업 군집 보정)")]),
        ("mem-3e 산업×사용자 비율 군집 보정 p", find(m3e["industry"]["rows"], outcome="gate")["pCluster"], F1, "구성원_특성별 영역", "P25", [("C25", "산업")]),
        ("mem-3f 직무×반복 업무 AI 위임 사무·관리", find(m3f["job"]["rows"], code="U3-01")["groups"][0]["mean"], F7, "문항별 차이", "H93", [("A93", "주된 직무"), ("C93", "U3-01"), ("F93", "사무·관리·기획·영업")]),
        ("mem-3f 직무×반복 업무 AI 위임 생산·현장", find(m3f["job"]["rows"], code="U3-01")["groups"][1]["mean"], F7, "문항별 차이", "K93", [("I93", "생산·현장·품질·설비")]),
        ("mem-3f 직무×반복 업무 AI 위임 연구·개발", find(m3f["job"]["rows"], code="U3-01")["groups"][2]["mean"], F7, "문항별 차이", "U93", [("S93", "연구·개발·기술")]),
        ("mem-3f 성별×업무에 AI 도구 사용 q", find(m3f["gender"]["rows"], code="U1-01")["q"], F7, "문항별 차이", "R3", [("A3", "성별"), ("C3", "U1-01"), ("R2", "q(FDR, 특성 안 38문항)")]),
        ("mem-3g 지역×업무에 AI 도구 사용 수도권", find(m3g["region"]["rows"], code="U1-01")["groups"][0]["mean"], F1, "구성원_특성별 문항", "H2", [("B2", "U1-01"), ("E2", "지역")]),
        ("mem-3g 지역×업무에 AI 도구 사용 q", find(m3g["region"]["rows"], code="U1-01")["q"], F1, "구성원_특성별 문항", "S2", [("S1", "q(FDR, 군집 보정 p)")]),
    ]
    for desc, val, f, sheet, cell, labels in checks:
        ws = wbs[f][sheet]
        xv = ws[cell].value
        ok = same(xv, val)
        note("A 셀 좌표", ok, f"{desc}: data.js={val!r} / {sheet}!{cell}={xv!r}")
        for lc, expect in labels:
            lv = ws[lc].value
            note("A 이름표", lv == expect, f"{desc}: {sheet}!{lc}의 이름표가 {lv!r} (기대 {expect!r})")

    # Friedman 문장과 계산값 검산
    txt = wbs[F1]["기업_영역 간 차이"]["A1"].value
    fr = D["org-3b"]["friedman"]
    note("A 셀 좌표", fr["text"] == txt, "Friedman 문장이 엑셀 A1과 다름")
    nums = re.findall(r"[-+]?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?", txt)
    for k in ("df", "chi2", "p"):
        note("A 셀 좌표", any(float(x) == float(fr[k]) for x in nums), f"Friedman {k}={fr[k]}가 A1 문장에 없음")
    ws = wbs[F1]["기업_특성별 영역"]
    n_org = wbs[F1]["기업_영역별 수준"]["C8"].value
    for i, r in enumerate((8, 15, 22)):
        exp = n_org - ws[f"D{r}"].value - ws[f"H{r}"].value
        note("A 계산값", D["org-3a"]["byTrait"][i]["nOther"] == exp, f"org-3a nOther[{i}] {D['org-3a']['byTrait'][i]['nOther']} ≠ {exp}")
    ws = wbs[F1]["구성원_특성별 영역"]
    for i, (ra, ru) in enumerate(((2, 16), (25, 39), (48, 62))):
        note("A 이름표", ws[f"A{ra}"].value == "AI 사용자 비율(게이트 있다)" and ws[f"B{ra}"].value == "전체 참여자",
             f"구성원_특성별 영역 {ra}행이 사용자 비율(전체 참여자) 줄이 아님")
        note("A 이름표", ws[f"A{ru}"].value == "U2 확산·지원 행동" and ws[f"B{ru}"].value == "AI 사용자",
             f"구성원_특성별 영역 {ru}행이 확산·지원 행동(AI 사용자) 줄이 아님")
        exp_a = wbs[F1]["구성원_영역별 수준"]["C2"].value - ws[f"E{ra}"].value - ws[f"I{ra}"].value
        exp_u = wbs[F1]["구성원_영역별 수준"]["C14"].value - ws[f"E{ru}"].value - ws[f"I{ru}"].value
        t = D["mem-3a"]["firmTraits"][i]
        note("A 계산값", t["nOtherAll"] == exp_a, f"mem-3a firmTraits[{i}].nOtherAll {t['nOtherAll']} ≠ {exp_a}")
        note("A 계산값", t["nOtherUsers"] == exp_u, f"mem-3a firmTraits[{i}].nOtherUsers {t['nOtherUsers']} ≠ {exp_u}")
    for t in D["mem-3a"]["personTraits"]:
        exp = D["mem-3a"]["sample"]["nTrainees"] - sum(g["nAll"] for g in t["groups"])
        note("A 계산값", t["nOtherAll"] == exp, f"mem-3a {t['name']} nOtherAll {t['nOtherAll']} ≠ {exp}")


# ----------------------------------------------------------------------------
# [B] 표 전체를 열 위치로 대조
# ----------------------------------------------------------------------------
def raw(file, sheet, first_row):
    """머리글 없이 읽어 first_row(1부터)부터의 줄을 list로 돌려준다."""
    df = pd.read_excel(SRC_DIR / file, sheet_name=sheet, header=None, dtype=object)
    rows = [list(r) for r in df.itertuples(index=False)]
    return [r for r in rows[first_row - 1:] if not all(blank(v) for v in r)]


def header(file, sheet, row):
    df = pd.read_excel(SRC_DIR / file, sheet_name=sheet, header=None, dtype=object)
    return list(df.iloc[row - 1])


def compare(section, rows, index, keyfn, colmap, n_records=None):
    """rows: 엑셀 줄 / index: 키 → data.js 레코드 / colmap: 열 위치 → 레코드 경로(또는 함수)."""
    for r in rows:
        key = keyfn(r)
        rec = index.get(key)
        if rec is None:
            note(section, False, f"엑셀 줄 {key}에 해당하는 data.js 레코드 없음")
            continue
        for ci, path in colmap.items():
            xv = r[ci] if ci < len(r) else None
            dv = path(rec) if callable(path) else get(rec, path)
            note(section, same(xv, dv), f"{key} 열{ci + 1}: 엑셀 {xv!r} / data.js {dv!r} ({path if not callable(path) else 'fn'})")
    n_rec = len(index) if n_records is None else n_records
    note(section, n_rec == len(rows), f"줄 수: 엑셀 {len(rows)} / data.js {n_rec}")


def check_tables(D):
    two = {3: "groups.0.name", 4: "groups.0.n", 5: "groups.0.mean", 6: "groups.0.sd",
           7: "groups.1.name", 8: "groups.1.n", 9: "groups.1.mean", 10: "groups.1.sd"}

    # 1. 기업_영역별 수준
    recs = D["org-3b"]["areas"] + [D["org-3b"]["total"]]
    compare("B 기업_영역별 수준", raw(F1, "기업_영역별 수준", 2), {r["label"]: r for r in recs}, lambda r: r[0],
            {1: "nItems", 2: "n", 3: "mean", 4: "sd", 5: "ciLo", 6: "ciHi", 7: "median", 8: "kr20",
             9: "pctAtMost25", 10: "pctOver75"})
    # 2. 기업_영역 간 차이
    compare("B 기업_영역 간 차이", raw(F1, "기업_영역 간 차이", 3),
            {(f"{p['a']} {p['aName']}", f"{p['b']} {p['bName']}"): p for p in D["org-3b"]["pairs"]},
            lambda r: (r[0], r[1]),
            {2: "n", 3: "meanA", 4: "meanB", 5: "diff", 6: "t", 7: "p", 8: "dz", 9: "pHolm", 10: "sig"})
    # 3. 기업_문항별 수준
    compare("B 기업_문항별 수준", raw(F1, "기업_문항별 수준", 2), {i["code"]: i for i in D["org-3c"]["items"]},
            lambda r: r[1],
            {0: lambda x: f"{x['areaCode']} {x['areaName']}", 2: "text", 3: "n", 4: "pct", 5: "ciLo", 6: "ciHi",
             7: "itemRestCorr"})
    # 4. 기업_특성별 영역
    idx = {}
    for t in D["org-3d"]["byTrait"].values():
        for r in t["rows"]:
            lab = r["areaName"] if r["areaCode"] == "TOTAL" else f"{r['areaCode']} {r['areaName']}"
            idx[(t["name"], lab)] = r
    compare("B 기업_특성별 영역", raw(F1, "기업_특성별 영역", 2), idx, lambda r: (r[1], r[0]),
            {2: "groups.0.name", 3: "groups.0.n", 4: "groups.0.mean", 5: "groups.0.sd",
             6: "groups.1.name", 7: "groups.1.n", 8: "groups.1.mean", 9: "groups.1.sd",
             10: "diff", 11: "t", 12: "p", 13: "d", 14: "sig"})
    # 5. 기업_특성별 문항
    idx = {(t["name"], r["code"]): r for t in D["org-3e"]["byTrait"].values() for r in t["rows"]}
    compare("B 기업_특성별 문항", raw(F1, "기업_특성별 문항", 2), idx, lambda r: (r[0], r[2]),
            {1: lambda x: f"{x['areaCode']} {x['areaName']}", 3: "text",
             4: "groups.0.name", 5: "groups.0.n", 6: "groups.0.pct", 7: "groups.1.name", 8: "groups.1.n",
             9: "groups.1.pct", 10: "diff", 11: "t", 12: "p", 13: "chi2", 14: "pChi2", 15: "q", 16: "sig"})
    # 6. 구성원_영역별 수준
    b = D["mem-3b"]
    idx = {}
    for blk in [b["gate"]] + b["factors"] + b["u1Indicators"] + b["perception"]:
        for bk in ("users", "all", "nonusers"):
            if blk.get(bk):
                idx[(blk["label"], blk[bk]["basis"])] = blk[bk]
    compare("B 구성원_영역별 수준", raw(F1, "구성원_영역별 수준", 2), idx, lambda r: (r[0], r[1]),
            {2: "n", 3: "mean", 4: "sd", 5: "ciLo", 6: "ciHi", 7: "ciLoCluster", 8: "ciHiCluster"})
    # 7. 구성원_영역 간 차이
    compare("B 구성원_영역 간 차이", raw(F1, "구성원_영역 간 차이", 2),
            {(p["aLabel"], p["bLabel"]): p for p in b["pairs"]}, lambda r: (r[0], r[1]),
            {2: "scaleNote", 3: "n", 4: "meanA", 5: "meanB", 6: "diff", 7: "t", 8: "p", 9: "dz",
             10: "pCluster", 11: "pHolm", 12: "sig"})
    # 8. 구성원_문항별 수준 (범위 문항 U1-05는 이 시트에 없으므로 뺀다)
    c = D["mem-3c"]
    idx = {i["code"]: i for i in c["items"] + c["perceptionItems"] if i["code"] != "U1-05"}
    compare("B 구성원_문항별 수준", raw(F1, "구성원_문항별 수준", 2), idx, lambda r: r[1],
            {2: "text", 3: "basis", 4: "n", 5: "mean", 6: "sd", 7: "pctHigh", 8: "pctLow", 9: "itemRestCorr"})
    # 9. 구성원_업무별 AI 사용(범위)
    compare("B 구성원_업무별 AI 사용", raw(F1, "구성원_업무별 AI 사용(범위)", 2), {t["task"]: t for t in c["tasks"]},
            lambda r: r[0], {1: "nUsers", 2: "pctResponsible", 3: "nResponsible", 4: "pctUseAmongResponsible"})
    # 10. 구성원_특성별 영역
    idx = {(t["name"], r["outcomeLabel"], r["basis"]): r for t in D["mem-3e"]["byTrait"].values() for r in t["rows"]}
    compare("B 구성원_특성별 영역", raw(F1, "구성원_특성별 영역", 2), idx, lambda r: (r[2], r[0], r[1]),
            {**two, 11: "diff", 12: "t", 13: "p", 14: "d", 15: "pCluster", 16: "sigT", 17: "sigCluster"})
    # 11. 구성원_특성별 문항
    idx = {(t["name"], r["code"]): r for t in D["mem-3g"]["byTrait"].values() for r in t["rows"]}
    compare("B 구성원_특성별 문항", raw(F1, "구성원_특성별 문항", 2), idx, lambda r: (r[4], r[1]),
            {2: "text", 3: "basis", 5: "groups.0.name", 6: "groups.0.n", 7: "groups.0.mean", 8: "groups.0.sd",
             9: "groups.1.name", 10: "groups.1.n", 11: "groups.1.mean", 12: "groups.1.sd",
             13: "diff", 14: "t", 15: "p", 16: "d", 17: "pCluster", 18: "q", 19: "sigT", 20: "sigCluster"})
    # 12. 집단 구성
    rows = raw(F7, "집단 구성", 3)
    idx_g, idx_m = {}, {}
    for t in D["mem-3a"]["personTraits"]:
        for g in t["groups"]:
            idx_g[(t["name"], g["name"])] = g
        if t["firmsWithMixedGroups"]:
            idx_m[(t["name"], t["firmsWithMixedGroups"]["label"])] = t["firmsWithMixedGroups"]
    compare("B 집단 구성", [r for r in rows if not str(r[1]).startswith("(")], idx_g, lambda r: (r[0], r[1]),
            {2: "nAll", 3: "pct", 4: "nUsers", 5: "nFirms", 6: "pctMetro", 7: "pctManufacturing", 8: "pctLarge"})
    compare("B 집단 구성(함께 있는 기업)", [r for r in rows if str(r[1]).startswith("(")], idx_m,
            lambda r: (r[0], r[1]), {2: "nRespondents", 5: "nFirms"})
    # 13. 영역별 차이
    idx = {(t["name"], r["outcomeLabel"], r["basis"]): r for t in D["mem-3d"]["byTrait"].values() for r in t["tests"]}
    compare("B 영역별 차이", raw(F7, "영역별 차이", 3), idx, lambda r: (r[0], r[1], r[2]),
            {3: lambda x: "Y" if x["main"] else None,
             4: "groups.0.name", 5: "groups.0.n", 6: "groups.0.mean", 7: "groups.1.name", 8: "groups.1.n",
             9: "groups.1.mean", 10: "eta2", 11: "d", 12: "p", 13: "pCluster", 14: "pWithinFirm",
             15: "diffWithinFirm", 16: "groups.2.name", 17: "groups.2.n", 18: "groups.2.mean",
             19: "groups.3.name", 20: "groups.3.n", 21: "groups.3.mean", 22: "trendPerStep", 23: "pTrend",
             24: "q", 25: "sigCluster", 26: "sigWithinFirm"})
    # 14. 요약(군집 보정 p)
    hdr = header(F7, "요약(군집 보정 p)", 2)
    labels = {o["label"]: o["key"] for o in D["meta"]["mem"]["outcomes"]}
    tkey = {t["name"]: t["key"] for t in D["meta"]["mem"]["personTraits"]}
    rows = raw(F7, "요약(군집 보정 p)", 3)
    n_cells = 0
    for r in rows:
        for ci in range(1, len(hdr)):
            cell = D["mem-3d"]["grid"].get(tkey.get(r[0]), {}).get(labels.get(hdr[ci]))
            n_cells += 1
            if cell is None:
                note("B 요약(군집 보정 p)", False, f"격자에 {r[0]} × {hdr[ci]} 없음")
                continue
            note("B 요약(군집 보정 p)", cell["summaryText"] == r[ci], f"{r[0]} × {hdr[ci]}: 엑셀 {r[ci]!r} / data.js {cell['summaryText']!r}")
            num = float(re.match(r"^[0-9.]+", r[ci]).group(0))
            stars = r[ci][len(re.match(r"^[0-9.]+", r[ci]).group(0)):] or None
            note("B 요약(군집 보정 p)", abs(num - cell["pCluster"]) <= 0.00051,
                 f"{r[0]} × {hdr[ci]}: 요약 글자 {r[ci]!r}와 영역별 차이의 군집 보정 p {cell['pCluster']}가 어긋남")
            note("B 요약(군집 보정 p)", stars == cell["sigCluster"],
                 f"{r[0]} × {hdr[ci]}: 요약의 별표 {stars!r}와 영역별 차이의 유의 표시 {cell['sigCluster']!r}가 다름")
    n_grid = sum(len(v) for v in D["mem-3d"]["grid"].values())
    note("B 요약(군집 보정 p)", n_grid == n_cells, f"격자 칸 수: 엑셀 {n_cells} / data.js {n_grid}")
    # 15. 쌍별 비교
    idx = {(t["name"], p["outcomeLabel"], p["a"], p["b"]): p for t in D["mem-3d"]["byTrait"].values() for p in t["pairs"]}
    compare("B 쌍별 비교", raw(F7, "쌍별 비교", 3), idx, lambda r: (r[0], r[1], r[2], r[3]),
            {4: "meanA", 5: "meanB", 6: "diff", 7: "d", 8: "pCluster", 9: "pHolm", 10: "sig"})
    # 16. 문항별 차이
    idx = {(t["name"], r["code"]): r for t in D["mem-3f"]["byTrait"].values() for r in t["rows"]}
    compare("B 문항별 차이", raw(F7, "문항별 차이", 3), idx, lambda r: (r[0], r[2]),
            {3: "text", 4: "basis", 5: "groups.0.name", 6: "groups.0.n", 7: "groups.0.mean",
             8: "groups.1.name", 9: "groups.1.n", 10: "groups.1.mean", 11: "eta2", 12: "d", 13: "p",
             14: "pCluster", 15: "pWithinFirm", 16: "diffWithinFirm", 17: "q",
             18: "groups.2.name", 19: "groups.2.n", 20: "groups.2.mean",
             21: "groups.3.name", 22: "groups.3.n", 23: "groups.3.mean", 24: "trendPerStep", 25: "pTrend",
             26: "sigCluster", 27: "sigFdr"})
    # 17. 원 범주 평균
    hdr = header(F7, "원 범주 평균", 2)
    cm = {2: "nAll", 3: "nUsers"}
    for ci in range(4, len(hdr)):
        cm[ci] = "means." + labels[hdr[ci]]
    compare("B 원 범주 평균", raw(F7, "원 범주 평균", 3),
            {(r["trait"], r["group"]): r for r in D["mem-3d"]["rawCategoryMeans"]["rows"]},
            lambda r: (r[0], r[1]), cm)
    # 18. 적합도
    fit = {1: "chi2", 2: "df", 3: "cfi", 4: "tli", 5: "rmsea", 6: "rmseaLo", 7: "rmseaHi", 8: "srmr"}
    for sheet, models in (("기업_적합도", D["org-3a"]["cfa"]["models"]), ("구성원_적합도", D["mem-3a"]["cfa"]["models"]),
                          ("구성원 지각_적합도", D["mem-3a"]["cfaPerception"]["models"])):
        compare(f"B {sheet}", raw(F2, sheet, 2), {m["model"]: m for m in models}, lambda r: r[0], fit)
    for path, models in (("org-3a.cfa", D["org-3a"]["cfa"]), ("mem-3a.cfa", D["mem-3a"]["cfa"]),
                         ("mem-3a.cfaPerception", D["mem-3a"]["cfaPerception"])):
        for k in ("main", "oneFactor"):
            if k in models:
                note("B 적합도 바로가기", models[k] in models["models"], f"{path}.{k}가 models 안의 줄과 다름")
    # 19. 동시 투입 시트의 응답 수·기업 수(참고값)
    rows = raw(F7, "동시 투입", 3)
    pairs = {(r[1], r[11], r[12]) for r in rows}
    got = {(x["basis"], x["nRespondents"], x["nFirms"]) for x in D["mem-3a"]["sample"]["firmCountRefs"]}
    note("B 동시 투입 n", pairs == got, f"firmCountRefs {got} ≠ 엑셀 {pairs}")


# ----------------------------------------------------------------------------
# [C] data.js의 모든 숫자가 엑셀에 있는 값인가
# ----------------------------------------------------------------------------
DERIVED_KEYS = {"nOther", "nOtherAll", "nOtherUsers"}


def check_all_numbers(D):
    pool = set()
    for f in (F1, F2, F7):
        wb = openpyxl.load_workbook(SRC_DIR / f, data_only=True)
        for ws in wb.worksheets:
            for row in ws.iter_rows(values_only=True):
                for v in row:
                    if isinstance(v, (int, float)) and not isinstance(v, bool):
                        pool.add(float(v))
    n = [0]

    def walk(o, path):
        if isinstance(o, dict):
            for k, v in o.items():
                if path == "" and k == "_info":
                    continue
                if k in DERIVED_KEYS or path.endswith("org-3b.friedman"):
                    continue          # [A]에서 따로 검산
                if k == "nItems" and path.startswith("meta.mem."):
                    continue          # 문항 목록의 길이를 센 값. [D]에서 검산
                walk(v, f"{path}.{k}" if path else k)
        elif isinstance(o, list):
            for i, v in enumerate(o):
                walk(v, f"{path}[{i}]")
        elif isinstance(o, bool):
            return
        elif isinstance(o, (int, float)):
            n[0] += 1
            note("C 모든 숫자", float(o) in pool, f"{path} = {o!r}: 원천 엑셀 어디에도 없는 숫자")

    walk(D, "")
    return n[0]


# ----------------------------------------------------------------------------
# [D] 구조
# ----------------------------------------------------------------------------
def check_structure(D):
    m = D["meta"]
    for name, got, exp in (("기업 영역", len(m["org"]["areas"]), 6), ("기업 문항", len(m["org"]["items"]), 26),
                           ("구성원 요인", len(m["mem"]["factors"]), 5), ("구성원 문항", len(m["mem"]["items"]), 28),
                           ("구성원 지각 요인", len(m["mem"]["perceptionFactors"]), 2),
                           ("구성원 지각 문항", len(m["mem"]["perceptionItems"]), 10),
                           ("개인 특성", len(m["mem"]["personTraits"]), 8), ("기업 특성", len(m["org"]["traits"]), 3),
                           ("org-3c 문항", len(D["org-3c"]["items"]), 26), ("mem-3c 문항", len(D["mem-3c"]["items"]), 28),
                           ("mem-3c 업무", len(D["mem-3c"]["tasks"]), 10),
                           ("mem-3c 지각 문항", len(D["mem-3c"]["perceptionItems"]), 10)):
        note("D 구조", got == exp, f"{name} {got}개 (기대 {exp})")
    for ch in ("org-3a", "org-3b", "org-3c", "org-3d", "org-3e",
               "mem-3a", "mem-3b", "mem-3c", "mem-3d", "mem-3e", "mem-3f", "mem-3g"):
        note("D 구조", ch in D, f"장 키 {ch} 없음")
    for t in D["org-3e"]["byTrait"].values():
        note("D 구조", len(t["rows"]) == 26, f"org-3e {t['name']} {len(t['rows'])}줄")
    for ch in ("mem-3f", "mem-3g"):
        for t in D[ch]["byTrait"].values():
            note("D 구조", len(t["rows"]) == 38, f"{ch} {t['name']} {len(t['rows'])}줄")
            note("D 구조", sum(1 for r in t["rows"] if r["factorCode"].startswith("U")) == 28, f"{ch} {t['name']} 행동 문항 수")
    for t in D["mem-3d"]["byTrait"].values():
        note("D 구조", sum(1 for r in t["tests"] if r["main"]) == 8, f"mem-3d {t['name']} 본문용 검정 수")
    # 부호만 있고 이름·문항 내용이 없는 곳이 없는지
    for a in m["org"]["areas"] + m["mem"]["factors"] + m["mem"]["perceptionFactors"]:
        note("D 이름", bool(a.get("name")), f"{a['code']}에 이름 없음")
        note("D 구조", a["nItems"] == len(a["items"]), f"{a['code']}의 nItems {a['nItems']} ≠ 문항 목록 길이 {len(a['items'])}")
    for i in m["org"]["items"] + m["mem"]["items"] + m["mem"]["perceptionItems"]:
        note("D 이름", bool(i.get("text")), f"{i['code']}에 문항 내용 없음")
        note("D 이름", bool(i.get("fullText")), f"{i['code']}에 문항 전문 없음(REF 문서에서 찾지 못함)")

    def walk(o, path):
        if isinstance(o, dict):
            if "code" in o and re.match(r"^(C\d|U\d)", str(o["code"])):
                note("D 이름", bool(o.get("text") or o.get("name")), f"{path}: 부호 {o['code']}에 이름·내용 없음")
            for k, v in o.items():
                walk(v, f"{path}.{k}")
        elif isinstance(o, list):
            for i, v in enumerate(o):
                walk(v, f"{path}[{i}]")
    walk(D, "DATA")


def main():
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
    D = load_data()
    check_cells(D)
    check_tables(D)
    n_num = check_all_numbers(D)
    check_structure(D)
    print(f"data.js 검수: {DATA_JS}")
    total = bad = 0
    for sec, (n, b) in counts.items():
        total += n
        bad += b
        print(f"  {sec:<28} 비교 {n:>6}건  불일치 {b}건")
    print(f"  (data.js 안의 숫자 {n_num:,}개를 모두 원천 엑셀 값과 대조)")
    print(f"합계: 비교 {total:,}건, 불일치 {bad}건")
    for p in problems[:60]:
        print("  -", p)
    if len(problems) > 60:
        print(f"  … 외 {len(problems) - 60}건")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
