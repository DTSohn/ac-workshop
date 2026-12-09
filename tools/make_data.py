# -*- coding: utf-8 -*-
"""
make_data.py — 파일럿 분석 결과 엑셀을 읽어 docs/data.js(window.DATA)를 만든다.

  python tools/make_data.py

- 읽는 파일: …/Claude/AI역량진단/analysis/통합_2026-12-09/분석/ 의
    분석결과_1_수준·집단비교.xlsx / 분석결과_2_확인적요인분석.xlsx / 분석결과_7_구성원 개인 특성별 차이.xlsx
  문항 전문(글)만: …/Claude/AI역량진단/REF_요인구조_기업·구성원_진단도구.md
- 설문 원자료(raw 폴더, 원자료 xlsx)는 열지 않는다.
- data.js의 수치는 전부 엑셀 셀에서 읽은 값이다. 손으로 적은 수치는 없다.
  예외 두 종류는 키 이름으로 구분한다.
    · nOther*          : 엑셀 값끼리 뺀 계산값(예: 분석 수 − 두 집단 n)
    · 엑셀에 없는 값    : null (예: 진단 참여 수, 제외 건수)
- 엑셀의 열 이름·범주 이름이 바뀌면 조용히 넘어가지 않고 오류로 멈춘다.
"""
import hashlib
import io
import json
import re
import sys
from datetime import datetime
from pathlib import Path

import openpyxl

HERE = Path(__file__).resolve().parent                 # …\webapp\tools
WEBAPP = HERE.parent                                   # …\webapp
CLAUDE_ROOT = HERE.parents[3]                          # …\Claude
SRC_DIR = CLAUDE_ROOT / "AI역량진단" / "analysis" / "통합_2026-12-09" / "분석"
REF_MD = CLAUDE_ROOT / "AI역량진단" / "REF_요인구조_기업·구성원_진단도구.md"
OUT_JS = WEBAPP / "docs" / "data.js"

F1 = "분석결과_1_수준·집단비교.xlsx"
F2 = "분석결과_2_확인적요인분석.xlsx"
F7 = "분석결과_7_구성원 개인 특성별 차이.xlsx"

# ----------------------------------------------------------------------------
# 이름표 대응(글자만. 수치 없음). 엑셀 표기 → data.js 키
# ----------------------------------------------------------------------------
FIRM_TRAITS = {"지역": "region", "산업": "industry", "규모": "size"}
PERSON_TRAITS = {
    "성별": "gender", "연령대": "age", "주된 직무": "job", "직위": "rank",
    "조직 단위의 장 여부": "leader", "협업 동료 유무": "collab",
    "현 직장 근속": "tenure", "총 경력": "career",
}
BASIS = {
    "전체 참여자": "all",
    "전체 참여자(미사용자 = 최저점)": "all",
    "AI 사용자": "users",
    "AI 미사용자": "nonusers",
}
# 엑셀의 결과 변수 표기 → (키, 화면용 이름, 덧붙임 설명, 단위)
OUTCOMES = {
    "AI 사용자 비율(게이트 있다)": ("gate", "AI 사용자 비율", "업무에 AI를 써 본 적이 있다고 답한 비율", "pct"),
    "U1 AI 활용 행동(빈도·심도 문항 평균)": ("U1", "AI 활용 행동", "빈도·심도 6문항 평균", "mean5"),
    "U1 AI 활용 행동(합성 지수, z)": ("U1z", "AI 활용 행동(합성 지수)", "4개 지표 표준화 합성 지수", "z"),
    "U1 지표: 빈도": ("U1_freq", "AI 활용 행동 지표: 빈도", "", "mean5"),
    "U1 지표: 심도": ("U1_depth", "AI 활용 행동 지표: 심도", "", "mean5"),
    "U1 지표: 침투(결과물 중 AI 도움 비율 5단계)": ("U1_pen", "AI 활용 행동 지표: 침투", "결과물 중 AI 도움 비율 5단계", "mean5"),
    "U1 지표: 범위(담당 업무 중 AI 사용 비율)": ("U1_range", "AI 활용 행동 지표: 범위", "담당 업무 중 AI 사용 비율", "ratio01"),
    "U2 확산·지원 행동": ("U2", "확산·지원 행동", "", "mean5"),
    "U3 업무 재설계 행동": ("U3", "업무 재설계 행동", "", "mean5"),
    "U4 AI 산출물 검증 행동": ("U4", "AI 산출물 검증 행동", "", "mean5"),
    "U5 안전 사용 행동": ("U5", "안전 사용 행동", "", "mean5"),
    "C4-M 제도·풍토(구성원 지각)": ("C4M", "제도·풍토(구성원 지각)", "역문항 포함 5문항 평균", "mean5"),
    "C4-M 제도·풍토(구성원 지각, 역문항 제외 4문항)": ("C4M_noRev", "제도·풍토(구성원 지각)", "역문항 제외 4문항 평균", "mean5"),
    "C6-M AI 업무 정착(구성원 지각)": ("C6M", "AI 업무 정착(구성원 지각)", "역문항 포함 5문항 평균", "mean5"),
    "C6-M AI 업무 정착(구성원 지각, 역문항 제외 4문항)": ("C6M_noRev", "AI 업무 정착(구성원 지각)", "역문항 제외 4문항 평균", "mean5"),
}
# 응답 척도 묶음(REF 문서 §3.1·§2.3). 구성원_영역 간 차이 시트의 '척도 일치' 열과 대조해 검증한다.
SCALE_GROUP = {"U1": "frequency", "U2": "frequency", "U3": "frequency",
               "U4": "degree", "U5": "degree", "C4M": "agreement", "C6M": "agreement"}
SCALE_GROUP_LABEL = {
    "frequency": "빈도 척도(전혀 없었다~매우 자주 있었다)",
    "degree": "행동 정도 척도(전혀 그렇지 않았다~항상 그랬다)",
    "agreement": "동의 척도(전혀 그렇지 않다~매우 그렇다)",
}
CFA_KEYS = {"6요인(확정 구조: 예산 문항을 C1 전략·리더십으로)": "main", "5요인(U1은 지표 4개)": "main", "1요인": "oneFactor",
            "2요인(역문항 제외 8문항)": "main"}


# ----------------------------------------------------------------------------
# 엑셀 읽기 도우미
# ----------------------------------------------------------------------------
class Book:
    def __init__(self, filename):
        self.filename = filename
        self.path = SRC_DIR / filename
        if not self.path.exists():
            raise SystemExit(f"[오류] 원천 파일이 없습니다: {self.path}")
        self.wb = openpyxl.load_workbook(self.path, data_only=True, read_only=False)

    def sheet(self, name):
        if name not in self.wb.sheetnames:
            raise SystemExit(f"[오류] '{self.filename}'에 시트 '{name}'가 없습니다. 있는 시트: {self.wb.sheetnames}")
        return self.wb[name]

    def table(self, name, header_row=1):
        """header_row 줄을 열 이름으로 삼아 그 아래 줄을 dict 목록으로 돌려준다."""
        ws = self.sheet(name)
        rows = list(ws.iter_rows(values_only=True))
        header = [h for h in rows[header_row - 1]]
        out = []
        for r in rows[header_row:]:
            if all(v is None for v in r):
                continue
            out.append({h: v for h, v in zip(header, r) if h is not None})
        return out

    def cell(self, name, coord):
        return self.sheet(name)[coord].value

    def sha(self):
        return hashlib.sha256(self.path.read_bytes()).hexdigest()[:16]


def need(row, key):
    if key not in row:
        raise SystemExit(f"[오류] 열 '{key}'가 없습니다. 있는 열: {list(row.keys())}")
    return row[key]


def lookup(mapping, label, what):
    if label not in mapping:
        raise SystemExit(f"[오류] 알 수 없는 {what} 표기: {label!r}")
    return mapping[label]


def org_area(label):
    """'C1 전략·리더십' → ('C1', '전략·리더십'). 총점 줄은 ('TOTAL', 표기 그대로)."""
    m = re.match(r"^(C\d)\s+(.+)$", label)
    if m:
        return m.group(1), m.group(2)
    if label.startswith("기업 도구 총점"):
        return "TOTAL", label
    raise SystemExit(f"[오류] 알 수 없는 기업 영역 표기: {label!r}")


def mem_factor(label):
    """'U2 확산·지원 행동' → ('U2', '확산·지원 행동'), 'C4-M 제도·풍토(구성원 지각)' → ('C4M', '제도·풍토(구성원 지각)')."""
    m = re.match(r"^(U\d)\s+(.+)$", label)
    if m:
        return m.group(1), m.group(2)
    m = re.match(r"^(C\d)-M\s+(.+)$", label)
    if m:
        return m.group(1) + "M", m.group(2)
    raise SystemExit(f"[오류] 알 수 없는 구성원 요인 표기: {label!r}")


def outcome_fields(label, basis):
    key, name, note, unit = lookup(OUTCOMES, label, "결과 변수")
    return {"outcome": key, "outcomeName": name, "outcomeLabel": label,
            "basis": basis, "basisKey": lookup(BASIS, basis, "기준")}


def groups_of(row, max_groups, mean_key="평균", extra=()):
    """집단1~집단N 열을 [{name, n, mean, …}]로 모은다. 비어 있는 집단은 넣지 않는다."""
    out = []
    for i in range(1, max_groups + 1):
        name = row.get(f"집단{i}")
        if name is None:
            continue
        g = {"name": name, "n": need(row, f"n{i}"), "mean": need(row, f"{mean_key}{i}")}
        for src, dst in extra:
            g[dst] = need(row, f"{src}{i}")
        out.append(g)
    return out


# ----------------------------------------------------------------------------
# REF 문서에서 문항 전문(글)만 읽는다. 없으면 null.
# ----------------------------------------------------------------------------
def read_full_texts():
    texts, scales = {}, {}
    if not REF_MD.exists():
        return texts, scales
    code_re = re.compile(r"^(C\d-\d\d|U\d-\d\d|C\d-M\d)\b")
    for line in REF_MD.read_text(encoding="utf-8").splitlines():
        if not line.startswith("|"):
            continue
        cells = [c.strip() for c in line.split("|")]
        for i, c in enumerate(cells):
            if "~~" in c:                       # 삭제 문항(C2-11)
                continue
            m = code_re.match(c.replace("*", "").strip())
            if not m:
                continue
            code = m.group(1)
            off = 2 if re.match(r"^C\d-M\d$", code) else 3
            if i + off < len(cells) and code not in texts:
                texts[code] = cells[i + off]
                if code.startswith("U"):
                    scales[code] = cells[i + 2]   # T/M/P/D
            break
    return texts, scales


def ref_code(code):
    """엑셀 문항 부호 → REF 문서 부호. 'C4M8r' → 'C4-M8'."""
    m = re.match(r"^(C\d)M(\d)r?$", code)
    return f"{m.group(1)}-M{m.group(2)}" if m else code


# ----------------------------------------------------------------------------
# 조립
# ----------------------------------------------------------------------------
def build():
    b1, b2, b7 = Book(F1), Book(F2), Book(F7)
    full_texts, item_scales = read_full_texts()
    D = {}

    # ---------- 원천 표 ----------
    t_org_area = b1.table("기업_영역별 수준")
    t_org_pair = b1.table("기업_영역 간 차이", header_row=2)
    t_org_item = b1.table("기업_문항별 수준")
    t_org_tarea = b1.table("기업_특성별 영역")
    t_org_titem = b1.table("기업_특성별 문항")
    t_mem_area = b1.table("구성원_영역별 수준")
    t_mem_pair = b1.table("구성원_영역 간 차이")
    t_mem_item = b1.table("구성원_문항별 수준")
    t_mem_task = b1.table("구성원_업무별 AI 사용(범위)")
    t_mem_tarea = b1.table("구성원_특성별 영역")
    t_mem_titem = b1.table("구성원_특성별 문항")
    t_grp = b7.table("집단 구성", header_row=2)
    t_p_area = b7.table("영역별 차이", header_row=2)
    t_p_sum = b7.table("요약(군집 보정 p)", header_row=2)
    t_p_pair = b7.table("쌍별 비교", header_row=2)
    t_p_item = b7.table("문항별 차이", header_row=2)
    t_p_raw = b7.table("원 범주 평균", header_row=2)

    # ---------- meta ----------
    org_areas, org_items = [], []
    for r in t_org_area:
        code, name = org_area(need(r, "영역"))
        if code == "TOTAL":
            continue
        org_areas.append({"code": code, "name": name, "label": r["영역"],
                          "nItems": need(r, "문항 수"), "items": []})
    area_by_code = {a["code"]: a for a in org_areas}
    for r in t_org_item:
        code, name = org_area(need(r, "영역"))
        icode = need(r, "문항")
        area_by_code[code]["items"].append(icode)
        org_items.append({"code": icode, "areaCode": code, "areaName": name,
                          "text": need(r, "내용"), "fullText": full_texts.get(icode)})
    for a in org_areas:
        if len(a["items"]) != a["nItems"]:
            raise SystemExit(f"[오류] 기업 영역 {a['label']}의 문항 수가 시트끼리 다릅니다.")

    first_trait = need(t_mem_titem[0], "특성")
    mem_factors, per_factors, mem_items, per_items = [], [], [], []
    fac_index = {}
    for r in t_mem_titem:
        if r["특성"] != first_trait:
            continue
        fcode, fname = mem_factor(need(r, "영역"))
        is_per = fcode.endswith("M")
        if fcode not in fac_index:
            f = {"code": fcode, "name": fname, "label": r["영역"], "items": [],
                 "scaleGroup": SCALE_GROUP[fcode], "scaleGroupLabel": SCALE_GROUP_LABEL[SCALE_GROUP[fcode]]}
            fac_index[fcode] = f
            (per_factors if is_per else mem_factors).append(f)
        icode = need(r, "문항")
        fac_index[fcode]["items"].append(icode)
        item = {"code": icode, "factorCode": fcode, "factorName": fname, "text": need(r, "내용"),
                "fullText": full_texts.get(ref_code(icode)), "basis": need(r, "기준"),
                "basisKey": lookup(BASIS, r["기준"], "기준")}
        if is_per:
            item["reversed"] = icode.endswith("r")
            per_items.append(item)
        else:
            item["scale"] = item_scales.get(icode)       # T 빈도 / M 매트릭스 / P 비율 / D 행동 정도
            item["unit"] = "ratio01" if icode == "U1-05" else "mean5"
            mem_items.append(item)
    for f in mem_factors + per_factors:
        f["nItems"] = len(f["items"])

    def trait_meta(mapping, rows, max_groups):
        out, seen = [], set()
        for r in rows:
            t = need(r, "특성")
            if t in seen:
                continue
            seen.add(t)
            out.append({"key": lookup(mapping, t, "특성"), "name": t,
                        "groups": [r[f"집단{i}"] for i in range(1, max_groups + 1) if r.get(f"집단{i}") is not None]})
        return out

    outcomes_meta = [{"key": k, "name": nm, "note": note, "unit": unit, "label": lab}
                     for lab, (k, nm, note, unit) in OUTCOMES.items()]
    D["meta"] = {
        "sigLegend": "* p<.05, ** p<.01, *** p<.001",
        "pNote": "엑셀의 p·q 값은 소수 넷째 자리까지 반올림되어 저장돼 있다. 0은 .00005 미만이라는 뜻이다.",
        "org": {"areas": org_areas, "items": org_items,
                "total": {"code": "TOTAL", "label": [r["영역"] for r in t_org_area if org_area(r["영역"])[0] == "TOTAL"][0]},
                "traits": trait_meta(FIRM_TRAITS, t_org_tarea, 2)},
        "mem": {"factors": mem_factors, "items": mem_items,
                "perceptionFactors": per_factors, "perceptionItems": per_items,
                "outcomes": outcomes_meta,
                "firmTraits": trait_meta(FIRM_TRAITS, t_mem_tarea, 2),
                "personTraits": trait_meta(PERSON_TRAITS, t_p_area, 4)},
    }

    # ---------- 확인적 요인분석 ----------
    def fit_models(sheet):
        out = []
        for r in b2.table(sheet):
            out.append({"model": need(r, "모형"), "key": CFA_KEYS.get(r["모형"]),
                        "chi2": need(r, "χ²(보정)"), "df": need(r, "df"),
                        "cfi": need(r, "CFI"), "tli": need(r, "TLI"), "rmsea": need(r, "RMSEA"),
                        "rmseaLo": need(r, "RMSEA 90% 하한"), "rmseaHi": need(r, "RMSEA 90% 상한"),
                        "srmr": need(r, "SRMR")})
        return out

    def pick(models, key):
        hit = [m for m in models if m["key"] == key]
        if len(hit) != 1:
            raise SystemExit(f"[오류] 적합도 표에서 '{key}' 모형을 하나로 찾지 못했습니다.")
        return hit[0]

    notes = [r["주석"] for r in b2.table("주석")]
    org_fit = fit_models("기업_적합도")
    mem_fit = fit_models("구성원_적합도")
    per_fit = fit_models("구성원 지각_적합도")

    # ---------- org-3a ----------
    total_area = [r for r in t_org_area if org_area(r["영역"])[0] == "TOTAL"][0]
    n_org = need(total_area, "n")
    org_traits = []
    for t in D["meta"]["org"]["traits"]:
        r = [x for x in t_org_tarea if x["특성"] == t["name"] and org_area(x["영역"])[0] == "TOTAL"][0]
        org_traits.append({"trait": t["key"], "name": t["name"],
                           "groups": [{"name": r["집단1"], "n": r["n1"]}, {"name": r["집단2"], "n": r["n2"]}],
                           "nOther": n_org - r["n1"] - r["n2"]})
    D["org-3a"] = {
        "sample": {"nAnalyzed": n_org, "nParticipated": None, "nExcluded": None,
                   "nExcludedAllYes": None, "nExcludedAllNo": None,
                   "missingNote": "진단 참여 수와 제외 사유별 건수는 분석결과 엑셀에 없다(null). nAnalyzed는 '기업_영역별 수준'의 n."},
        "byTrait": org_traits,
        "nOtherNote": "nOther = 분석 수 − 두 집단 n 의 계산값. 집단 비교에 들어가지 않은 기업 수이며, 엑셀에 그 범주의 이름과 건수가 따로 적혀 있지는 않다.",
        "cfa": {"main": pick(org_fit, "main"), "oneFactor": pick(org_fit, "oneFactor"),
                "models": org_fit, "note": notes[0]},
    }

    # ---------- org-3b ----------
    def area_row(r):
        code, name = org_area(r["영역"])
        return {"code": code, "name": name, "label": r["영역"], "nItems": need(r, "문항 수"), "n": need(r, "n"),
                "mean": need(r, "보유율 평균(%)"), "sd": need(r, "SD"),
                "ciLo": need(r, "95% CI 하한"), "ciHi": need(r, "95% CI 상한"),
                "median": need(r, "중앙값"), "kr20": need(r, "KR-20"),
                "pctAtMost25": need(r, "25% 이하(%)"), "pctOver75": need(r, "75% 초과(%)")}

    fr_text = b1.cell("기업_영역 간 차이", "A1")
    m = re.search(r"χ²\((\d+)\)\s*=\s*([0-9.]+),\s*p\s*=\s*([0-9.eE+-]+?)\.?(?=\s|$)", fr_text or "")
    if not m:
        raise SystemExit(f"[오류] Friedman 검정 문장을 읽지 못했습니다: {fr_text!r}")
    org_pairs = []
    for r in t_org_pair:
        ca, na = org_area(need(r, "영역 A"))
        cb, nb = org_area(need(r, "영역 B"))
        org_pairs.append({"a": ca, "aName": na, "b": cb, "bName": nb, "n": need(r, "n"),
                          "meanA": need(r, "평균 A"), "meanB": need(r, "평균 B"), "diff": need(r, "차이(A-B)"),
                          "t": need(r, "t"), "p": need(r, "p"), "dz": need(r, "dz"),
                          "pHolm": need(r, "p(Holm 보정)"), "sig": need(r, "유의")})
    D["org-3b"] = {
        "areas": [area_row(r) for r in t_org_area if org_area(r["영역"])[0] != "TOTAL"],
        "total": area_row(total_area),
        "friedman": {"text": fr_text, "df": int(m.group(1)), "chi2": float(m.group(2)), "p": float(m.group(3))},
        "pairs": org_pairs,
    }

    # ---------- org-3c ----------
    D["org-3c"] = {"items": [
        {"code": r["문항"], "areaCode": org_area(r["영역"])[0], "areaName": org_area(r["영역"])[1],
         "text": r["내용"], "n": need(r, "n"), "pct": need(r, "보유율(%)"),
         "ciLo": need(r, "95% CI 하한"), "ciHi": need(r, "95% CI 상한"),
         "itemRestCorr": need(r, "문항-나머지 상관")} for r in t_org_item]}

    # ---------- org-3d ----------
    d3d = {}
    for t in D["meta"]["org"]["traits"]:
        rows = []
        for r in t_org_tarea:
            if r["특성"] != t["name"]:
                continue
            code, name = org_area(r["영역"])
            rows.append({"areaCode": code, "areaName": name,
                         "groups": groups_of(r, 2, extra=(("SD", "sd"),)),
                         "diff": need(r, "차이(1-2)"), "t": need(r, "t"), "p": need(r, "p"),
                         "d": need(r, "d"), "sig": need(r, "유의")})
        d3d[t["key"]] = {"name": t["name"], "groups": t["groups"], "rows": rows}
    D["org-3d"] = {"byTrait": d3d}

    # ---------- org-3e ----------
    d3e = {}
    for t in D["meta"]["org"]["traits"]:
        rows = []
        for r in t_org_titem:
            if r["특성"] != t["name"]:
                continue
            code, name = org_area(r["영역"])
            rows.append({"code": r["문항"], "areaCode": code, "areaName": name, "text": r["내용"],
                         "groups": [{"name": r["집단1"], "n": need(r, "n1"), "pct": need(r, "보유율1(%)")},
                                    {"name": r["집단2"], "n": need(r, "n2"), "pct": need(r, "보유율2(%)")}],
                         "diff": need(r, "차이(%p)"), "t": need(r, "t"), "p": need(r, "p(t 검정)"),
                         "chi2": need(r, "χ²"), "pChi2": need(r, "p(χ² 검정)"),
                         "q": need(r, "q(FDR, 26문항)"), "sig": need(r, "유의")})
        d3e[t["key"]] = {"name": t["name"], "groups": t["groups"], "rows": rows}
    D["org-3e"] = {"byTrait": d3e}

    # ---------- 구성원: 영역별 수준 표를 (결과 변수, 기준)으로 찾기 ----------
    def level(r):
        return {"basis": r["기준"], "n": need(r, "n"), "mean": need(r, "평균"), "sd": need(r, "SD"),
                "ciLo": need(r, "95% CI 하한"), "ciHi": need(r, "95% CI 상한"),
                "ciLoCluster": need(r, "95% CI 하한(군집 보정)"), "ciHiCluster": need(r, "95% CI 상한(군집 보정)")}

    lv = {}
    for r in t_mem_area:
        key = lookup(OUTCOMES, need(r, "영역"), "결과 변수")[0]
        lv.setdefault(key, {})[lookup(BASIS, need(r, "기준"), "기준")] = level(r)

    def level_block(key):
        lab = [l for l, v in OUTCOMES.items() if v[0] == key][0]
        _, name, note, unit = OUTCOMES[lab]
        blk = {"outcome": key, "name": name, "note": note, "unit": unit, "label": lab}
        for bk in ("users", "all", "nonusers"):
            blk[bk] = lv.get(key, {}).get(bk)
        return blk

    # ---------- mem-3a ----------
    gate_all = lv["gate"]["all"]
    n_all = gate_all["n"]
    n_users = lv["U2"]["users"]["n"]
    n_non = lv["C4M"]["nonusers"]["n"]
    person = []
    for t in D["meta"]["mem"]["personTraits"]:
        groups, mixed = [], None
        for r in t_grp:
            if r["특성"] != t["name"]:
                continue
            if str(r["집단"]).startswith("("):
                mixed = {"label": r["집단"], "nRespondents": r["n(전체 참여자)"], "nFirms": r["n 기업"]}
                continue
            groups.append({"name": r["집단"], "nAll": need(r, "n(전체 참여자)"), "pct": need(r, "비율(%)"),
                           "nUsers": need(r, "n(AI 사용자)"), "nFirms": need(r, "n 기업"),
                           "pctMetro": need(r, "수도권(%)"), "pctManufacturing": need(r, "제조업(%)"),
                           "pctLarge": need(r, "300인 이상(%)")})
        if [g["name"] for g in groups] != t["groups"]:
            raise SystemExit(f"[오류] '{t['name']}'의 집단 이름이 '집단 구성'과 '영역별 차이'에서 다릅니다.")
        person.append({"trait": t["key"], "name": t["name"], "groups": groups,
                       "nOtherAll": n_all - sum(g["nAll"] for g in groups), "firmsWithMixedGroups": mixed})
    firm = []
    for t in D["meta"]["mem"]["firmTraits"]:
        ra = [x for x in t_mem_tarea if x["특성"] == t["name"] and OUTCOMES[x["영역"]][0] == "gate"][0]
        ru = [x for x in t_mem_tarea if x["특성"] == t["name"] and OUTCOMES[x["영역"]][0] == "U2"
              and BASIS[x["기준"]] == "users"][0]
        firm.append({"trait": t["key"], "name": t["name"],
                     "groups": [{"name": ra["집단1"], "nAll": ra["n1"], "nUsers": ru["n1"]},
                                {"name": ra["집단2"], "nAll": ra["n2"], "nUsers": ru["n2"]}],
                     "nOtherAll": n_all - ra["n1"] - ra["n2"], "nOtherUsers": n_users - ru["n1"] - ru["n2"]})
    firm_refs = []
    for r in b7.table("동시 투입", header_row=2):
        ref = {"basis": need(r, "기준"), "basisKey": lookup(BASIS, r["기준"], "기준"),
               "nRespondents": need(r, "n 응답"), "nFirms": need(r, "n 기업")}
        if ref not in firm_refs:
            firm_refs.append(ref)
    D["mem-3a"] = {
        "sample": {"nTrainees": n_all, "nUsers": n_users, "nNonUsers": n_non, "nFirms": None,
                   "missingNote": "전체 참여자의 소속 기업 수는 분석결과 엑셀에 직접 적힌 셀이 없다(null). "
                                  "nTrainees·nUsers·nNonUsers는 '구성원_영역별 수준'의 n. "
                                  "firmCountRefs는 분석결과_7 '동시 투입' 시트의 다층모형에 들어간 응답 수와 기업 수로, "
                                  "개인 특성 무응답자를 뺀 표본의 값이다.",
                   "firmCountRefs": firm_refs},
        "personTraits": person,
        "personTraitsNote": b7.cell("집단 구성", "A1"),
        "firmTraits": firm,
        "nOtherNote": "nOther* = 전체(또는 AI 사용자) 수 − 집단 n 합계의 계산값. 그 비교에 들어가지 않은 인원이다.",
        "cfa": {"main": pick(mem_fit, "main"), "oneFactor": pick(mem_fit, "oneFactor"),
                "models": mem_fit, "note": notes[1]},
        "cfaPerception": {"main": pick(per_fit, "main"), "models": per_fit, "note": notes[2]},
    }

    # ---------- mem-3b ----------
    mem_pairs = []
    for r in t_mem_pair:
        ka, kb = OUTCOMES[need(r, "영역 A")], OUTCOMES[need(r, "영역 B")]
        same = need(r, "척도 일치")
        if (SCALE_GROUP[ka[0]] == SCALE_GROUP[kb[0]]) != (same == "같은 척도"):
            raise SystemExit(f"[오류] 척도 묶음이 엑셀의 '척도 일치'와 어긋납니다: {r['영역 A']} / {r['영역 B']}")
        mem_pairs.append({"a": ka[0], "aName": ka[1], "aLabel": r["영역 A"],
                          "b": kb[0], "bName": kb[1], "bLabel": r["영역 B"],
                          "sameScale": same == "같은 척도", "scaleNote": same, "n": need(r, "n"),
                          "meanA": need(r, "평균 A"), "meanB": need(r, "평균 B"), "diff": need(r, "차이(A-B)"),
                          "t": need(r, "t"), "p": need(r, "p"), "dz": need(r, "dz"),
                          "pCluster": need(r, "p(기업 군집 보정)"), "pHolm": need(r, "p(Holm 보정)"),
                          "sig": need(r, "유의")})
    factors_b = []
    for f in mem_factors:
        blk = level_block(f["code"])
        blk["code"] = f["code"]
        blk["scaleGroup"] = f["scaleGroup"]
        blk["scaleGroupLabel"] = f["scaleGroupLabel"]
        factors_b.append(blk)
    D["mem-3b"] = {
        "gate": level_block("gate"),
        "factors": factors_b,
        "u1Indicators": [level_block(k) for k in ("U1_freq", "U1_depth", "U1_pen", "U1_range")],
        "perception": [level_block(k) for k in ("C4M_noRev", "C6M_noRev", "C4M", "C6M")],
        "pairs": mem_pairs,
    }

    # ---------- mem-3c ----------
    lvl_item = {r["문항"]: r for r in t_mem_item}

    def item_level(meta):
        r = lvl_item.get(meta["code"])
        base = {"code": meta["code"], "factorCode": meta["factorCode"], "factorName": meta["factorName"],
                "text": meta["text"]}
        if r is None:
            if meta["code"] != "U1-05":
                raise SystemExit(f"[오류] '구성원_문항별 수준'에 문항 {meta['code']}가 없습니다.")
            u = lv["U1_range"]["users"]            # 범위 지표는 '구성원_영역별 수준'에만 있다
            base.update({"basis": u["basis"], "n": u["n"], "mean": u["mean"], "sd": u["sd"],
                         "pctHigh": None, "pctLow": None, "itemRestCorr": None, "unit": "ratio01",
                         "source": "구성원_영역별 수준 / U1 지표: 범위(담당 업무 중 AI 사용 비율), AI 사용자"})
            return base
        if r["내용"] != meta["text"]:
            raise SystemExit(f"[오류] 문항 {meta['code']}의 내용 표기가 시트끼리 다릅니다.")
        base.update({"basis": r["기준"], "n": need(r, "n"), "mean": need(r, "평균"), "sd": need(r, "SD"),
                     "pctHigh": need(r, "4~5점 비율(%)"), "pctLow": need(r, "1~2점 비율(%)"),
                     "itemRestCorr": need(r, "문항-나머지 상관"), "unit": "mean5", "source": "구성원_문항별 수준"})
        return base

    D["mem-3c"] = {
        "items": [item_level(m_) for m_ in mem_items],
        "tasks": [{"task": need(r, "업무"), "nUsers": need(r, "AI 사용자 수"),
                   "pctResponsible": need(r, "담당 업무라고 답한 비율(%)"),
                   "nResponsible": need(r, "담당자 수"),
                   "pctUseAmongResponsible": need(r, "담당자 중 AI 사용 비율(%)")} for r in t_mem_task],
        "perceptionItems": [dict(item_level(m_), reversed=m_["reversed"]) for m_ in per_items],
    }

    # ---------- mem-3d ----------
    sum_cols = [c for c in t_p_sum[0].keys() if c != "특성"]
    grid_outcomes = [OUTCOMES[c][0] for c in sum_cols]
    by_trait_d, grid = {}, {}
    for t in D["meta"]["mem"]["personTraits"]:
        tests = []
        for r in t_p_area:
            if r["특성"] != t["name"]:
                continue
            row = outcome_fields(need(r, "영역"), need(r, "기준"))
            row.update({"main": r.get("본문용") == "Y",
                        "groups": groups_of(r, 4),
                        "eta2": need(r, "η²"), "d": need(r, "d(집단1-집단2)"),
                        "p": need(r, "p"), "pCluster": need(r, "p(기업 군집 보정)"),
                        "pWithinFirm": need(r, "p(같은 기업 안)"),
                        "diffWithinFirm": need(r, "차이(같은 기업 안, 집단1-집단2)"),
                        "trendPerStep": need(r, "단계당 변화(선형 추세)"),
                        "pTrend": need(r, "p(선형 추세, 군집 보정)"),
                        "q": need(r, "q(FDR, 본문용 전체)"),
                        "sigCluster": need(r, "유의(군집 보정)"), "sigWithinFirm": need(r, "유의(같은 기업 안)")})
            tests.append(row)
        pairs = []
        for r in t_p_pair:
            if r["특성"] != t["name"]:
                continue
            k = OUTCOMES[need(r, "영역")]
            pairs.append({"outcome": k[0], "outcomeName": k[1], "outcomeLabel": r["영역"],
                          "a": need(r, "집단 A"), "b": need(r, "집단 B"),
                          "meanA": need(r, "평균 A"), "meanB": need(r, "평균 B"), "diff": need(r, "차이(A-B)"),
                          "d": need(r, "d"), "pCluster": need(r, "p(기업 군집 보정)"),
                          "pHolm": need(r, "p(Holm 보정)"), "sig": need(r, "유의")})
        by_trait_d[t["key"]] = {"name": t["name"], "groups": t["groups"], "tests": tests, "pairs": pairs}
        srow = [x for x in t_p_sum if x["특성"] == t["name"]]
        if len(srow) != 1:
            raise SystemExit(f"[오류] 요약 시트에서 '{t['name']}' 줄을 찾지 못했습니다.")
        cells = {}
        for col in sum_cols:
            ok = OUTCOMES[col][0]
            main = [x for x in tests if x["main"] and x["outcome"] == ok]
            if len(main) != 1:
                raise SystemExit(f"[오류] 영역별 차이에서 본문용 줄을 찾지 못했습니다: {t['name']} / {col}")
            cells[ok] = {"summaryText": srow[0][col], "pCluster": main[0]["pCluster"], "q": main[0]["q"],
                         "sigCluster": main[0]["sigCluster"]}
        grid[t["key"]] = cells
    raw_cats = []
    for r in t_p_raw:
        means = {OUTCOMES[c][0]: r[c] for c in r if c in OUTCOMES}
        raw_cats.append({"trait": need(r, "특성"), "group": need(r, "집단"),
                         "nAll": need(r, "n(전체 참여자)"), "nUsers": need(r, "n(AI 사용자)"), "means": means})
    D["mem-3d"] = {
        "note": b7.cell("영역별 차이", "A1"),
        "summaryNote": b7.cell("요약(군집 보정 p)", "A1"),
        "pairsNote": b7.cell("쌍별 비교", "A1"),
        "gridTraits": [t["key"] for t in D["meta"]["mem"]["personTraits"]],
        "gridOutcomes": grid_outcomes,
        "grid": grid,
        "byTrait": by_trait_d,
        "rawCategoryMeans": {"note": b7.cell("원 범주 평균", "A1"), "rows": raw_cats},
    }

    # ---------- mem-3e ----------
    d_e = {}
    for t in D["meta"]["mem"]["firmTraits"]:
        rows = []
        for r in t_mem_tarea:
            if r["특성"] != t["name"]:
                continue
            row = outcome_fields(need(r, "영역"), need(r, "기준"))
            row.update({"groups": groups_of(r, 2, extra=(("SD", "sd"),)),
                        "diff": need(r, "차이(1-2)"), "t": need(r, "t"), "p": need(r, "p"), "d": need(r, "d"),
                        "pCluster": need(r, "p(기업 군집 보정)"),
                        "sigT": need(r, "유의(t 검정)"), "sigCluster": need(r, "유의(군집 보정)")})
            rows.append(row)
        d_e[t["key"]] = {"name": t["name"], "groups": t["groups"], "rows": rows}
    D["mem-3e"] = {"byTrait": d_e}

    # ---------- mem-3f ----------
    d_f = {}
    for t in D["meta"]["mem"]["personTraits"]:
        rows = []
        for r in t_p_item:
            if r["특성"] != t["name"]:
                continue
            fcode, fname = mem_factor(need(r, "영역"))
            rows.append({"code": need(r, "문항"), "factorCode": fcode, "factorName": fname, "text": need(r, "내용"),
                         "basis": need(r, "기준"), "basisKey": lookup(BASIS, r["기준"], "기준"),
                         "groups": groups_of(r, 4),
                         "eta2": need(r, "η²"), "d": need(r, "d(집단1-집단2)"),
                         "p": need(r, "p"), "pCluster": need(r, "p(기업 군집 보정)"),
                         "pWithinFirm": need(r, "p(같은 기업 안)"),
                         "diffWithinFirm": need(r, "차이(같은 기업 안, 집단1-집단2)"),
                         "q": need(r, "q(FDR, 특성 안 38문항)"),
                         "trendPerStep": need(r, "단계당 변화(선형 추세)"),
                         "pTrend": need(r, "p(선형 추세, 군집 보정)"),
                         "sigCluster": need(r, "유의(군집 보정)"), "sigFdr": need(r, "유의(FDR)")})
        d_f[t["key"]] = {"name": t["name"], "groups": t["groups"], "rows": rows}
    D["mem-3f"] = {"note": b7.cell("문항별 차이", "A1"), "byTrait": d_f}

    # ---------- mem-3g ----------
    d_g = {}
    for t in D["meta"]["mem"]["firmTraits"]:
        rows = []
        for r in t_mem_titem:
            if r["특성"] != t["name"]:
                continue
            fcode, fname = mem_factor(need(r, "영역"))
            rows.append({"code": need(r, "문항"), "factorCode": fcode, "factorName": fname, "text": need(r, "내용"),
                         "basis": need(r, "기준"), "basisKey": lookup(BASIS, r["기준"], "기준"),
                         "groups": groups_of(r, 2, extra=(("SD", "sd"),)),
                         "diff": need(r, "차이(1-2)"), "t": need(r, "t"), "p": need(r, "p"), "d": need(r, "d"),
                         "pCluster": need(r, "p(기업 군집 보정)"), "q": need(r, "q(FDR, 군집 보정 p)"),
                         "sigT": need(r, "유의(t 검정)"), "sigCluster": need(r, "유의(군집 보정)")})
        d_g[t["key"]] = {"name": t["name"], "groups": t["groups"], "rows": rows}
    D["mem-3g"] = {"byTrait": d_g}

    info = {
        "generator": "tools/make_data.py",
        "sourceDir": "AI역량진단/analysis/통합_2026-12-09/분석",
        "sources": [{"file": b.filename, "sha256_16": b.sha()} for b in (b1, b2, b7)],
        "textSource": "AI역량진단/REF_요인구조_기업·구성원_진단도구.md (문항 전문 fullText만)",
    }
    return {"_info": info, **D}


def check_counts(D):
    """구조가 설계와 맞는지 최소한으로 확인한다. 어긋나면 파일을 쓰지 않는다."""
    exp = [
        ("기업 영역", len(D["meta"]["org"]["areas"]), 6),
        ("기업 문항", len(D["meta"]["org"]["items"]), 26),
        ("구성원 요인", len(D["meta"]["mem"]["factors"]), 5),
        ("구성원 문항", len(D["meta"]["mem"]["items"]), 28),
        ("구성원 지각 문항", len(D["meta"]["mem"]["perceptionItems"]), 10),
        ("개인 특성", len(D["meta"]["mem"]["personTraits"]), 8),
        ("기업 영역 쌍", len(D["org-3b"]["pairs"]), 15),
        ("업무", len(D["mem-3c"]["tasks"]), 10),
    ]
    for t in D["org-3e"]["byTrait"].values():
        exp.append((f"org-3e {t['name']}", len(t["rows"]), 26))
    for t in D["mem-3f"]["byTrait"].values():
        exp.append((f"mem-3f {t['name']}", len(t["rows"]), 38))
    for t in D["mem-3g"]["byTrait"].values():
        exp.append((f"mem-3g {t['name']}", len(t["rows"]), 38))
    bad = [e for e in exp if e[1] != e[2]]
    if bad:
        raise SystemExit("[오류] 개수가 맞지 않습니다: " + "; ".join(f"{n} {a}(기대 {b})" for n, a, b in bad))


def main():
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
    D = build()
    check_counts(D)
    body = json.dumps(D, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    header = (
        "// 이 파일은 tools/make_data.py가 생성한다. 손으로 고치지 않는다(고칠 것이 있으면 스크립트를 고쳐 다시 만든다).\n"
        f"// 생성 일시: {stamp}\n"
        f"// 원천: {F1}, {F2}, {F7} (AI역량진단/analysis/통합_2026-12-09/분석)\n"
        "// 구조 설명: tools/DATA_SCHEMA.md\n"
    )
    OUT_JS.parent.mkdir(parents=True, exist_ok=True)
    OUT_JS.write_text(header + "window.DATA = " + body + ";\n", encoding="utf-8", newline="\n")
    n_full = sum(1 for i in D["meta"]["org"]["items"] + D["meta"]["mem"]["items"] + D["meta"]["mem"]["perceptionItems"]
                 if i["fullText"])
    print(f"data.js 작성: {OUT_JS}")
    print(f"  크기 {OUT_JS.stat().st_size:,} bytes / 본문 sha256 {hashlib.sha256(body.encode('utf-8')).hexdigest()[:16]}")
    print(f"  최상위 키: {', '.join(D.keys())}")
    print(f"  기업 {len(D['meta']['org']['areas'])}개 영역 {len(D['meta']['org']['items'])}문항 / "
          f"구성원 {len(D['meta']['mem']['factors'])}개 요인 {len(D['meta']['mem']['items'])}문항 + "
          f"지각 {len(D['meta']['mem']['perceptionItems'])}문항 / 문항 전문 {n_full}개 연결")


if __name__ == "__main__":
    main()
