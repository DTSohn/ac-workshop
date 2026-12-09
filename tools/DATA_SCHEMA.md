# data.js 구조 설명 (`window.DATA`)

`docs/data.js`는 `tools/make_data.py`가 분석결과 엑셀에서 읽어 만든다. 손으로 고치지 않는다.

- 다시 만들기: `python tools/make_data.py` → 검수: `python tools/check_data.py`(불일치 0건이어야 함)
- 읽는 법: `<script src="data.js"></script>` 뒤에 `window.DATA`. ES 모듈이 아니다.
- 원천(모두 `AI역량진단/analysis/통합_2026-12-09/분석/`)
  - ① `분석결과_1_수준·집단비교.xlsx`
  - ② `분석결과_2_확인적요인분석.xlsx`
  - ⑦ `분석결과_7_구성원 개인 특성별 차이.xlsx`
- **12-10 재분석 반영**: 기업 도구는 26문항(데이터·인프라에 '주요 업무 처리 절차를 매뉴얼·지침으로 문서화' 문항 포함), 433개 기업이다. 아래 본문에 남아 있는 '25문항', '431'은 26문항, 433으로 읽는다.
  - 문항 전문(`fullText`)만 `AI역량진단/REF_요인구조_기업·구성원_진단도구.md`에서 읽는다. 수치는 읽지 않는다.

## 0. 공통 규칙

| 항목 | 규칙 |
|---|---|
| 정밀도 | 엑셀에 저장된 값 그대로다. 엑셀이 이미 소수 넷째 자리로 반올림해 저장했다(예: 55.4988). 화면에서 다시 반올림한다. |
| p·q가 0 | **0은 .00005 미만이라는 뜻**이다(엑셀 저장 시 반올림). 화면에는 `<.001`로 쓴다. Friedman 검정의 p만 문장에서 읽은 실제 값(8.9e-78)이다. |
| 결측 | `null`. 엑셀의 빈 칸이거나, 엑셀에 없는 값이다(§4). |
| 유의 표시 | `sig…` 필드는 엑셀의 별표 글자 그대로다(`"*"`, `"**"`, `"***"`, 유의하지 않으면 `null`). * p<.05, ** p<.01, *** p<.001. **별표를 p에서 다시 계산하지 말고 이 필드를 쓴다**(엑셀은 반올림 전 p로 별표를 붙였다. 예: 저장된 p가 .001인데 별표는 `***`인 줄이 있다). 각 필드가 어느 p를 따르는지는 §3. |
| 집단 | `groups: [{name, n, mean(또는 pct), sd?}, …]`. 이름은 엑셀 표기 그대로이고 순서도 엑셀의 집단1, 집단2, … 순서다. 차이·효과크기는 집단1 − 집단2 방향이다. |
| 기준 표본 | `basis`는 엑셀 표기 그대로(`"AI 사용자"`, `"전체 참여자"`, `"전체 참여자(미사용자 = 최저점)"`, `"AI 미사용자"`), `basisKey`는 `"users"` / `"all"` / `"nonusers"`. |
| 단위 | `pct` = 0~100의 %. `mean5` = 1~5점 평균. `ratio01` = 0~1 비율. `z` = 표준화 점수. 기업 도구의 영역 점수는 보유율(%), 구성원 도구는 5점 평균이다. |
| 부호와 이름 | 부호(`code`, `areaCode`, `factorCode`, `outcome`)가 있는 곳에는 이름(`name`, `areaName`, `factorName`, `outcomeName`)이나 문항 내용(`text`)이 같은 객체에 함께 있다. 화면에는 이름·문항 내용을 쓴다. |
| 특성 키 | 기업 특성: `region` 지역(수도권 / 비수도권), `industry` 산업(제조업 / 비제조업(금융업 제외)), `size` 규모(300인 이상 / 300인 미만). 개인 특성: `gender` 성별, `age` 연령대, `job` 주된 직무, `rank` 직위, `leader` 조직 단위의 장 여부, `collab` 협업 동료 유무, `tenure` 현 직장 근속, `career` 총 경력. |

### 결과 변수 키 (`outcome`) — 구성원 도구

`meta.mem.outcomes`에 같은 내용이 있다(`key`, `name`, `note`, `unit`, `label`=엑셀 표기).

| 키 | 이름 | 내용 | 단위 | 기본 기준 표본 |
|---|---|---|---|---|
| `gate` | AI 사용자 비율 | 업무에 AI를 써 본 적이 있다고 답한 비율 | pct | 전체 참여자 984명 |
| `U1` | AI 활용 행동 | 빈도·심도 6문항 평균 | mean5 | AI 사용자 861명(전체 참여자 기준 줄도 있음) |
| `U1z` | AI 활용 행동(합성 지수) | 4개 지표 표준화 합성 지수. 화면의 수준 제시에는 쓰지 않는다 | z | |
| `U1_freq` / `U1_depth` / `U1_pen` / `U1_range` | AI 활용 행동 지표: 빈도 / 심도 / 침투 / 범위 | 범위는 담당 업무 중 AI 사용 비율 | mean5(범위만 ratio01) | |
| `U2` | 확산·지원 행동 | 6문항 평균 | mean5 | AI 사용자 |
| `U3` | 업무 재설계 행동 | 6문항 평균 | mean5 | AI 사용자 |
| `U4` | AI 산출물 검증 행동 | 5문항 평균 | mean5 | AI 사용자만 있음 |
| `U5` | 안전 사용 행동 | 3문항 평균 | mean5 | AI 사용자만 있음 |
| `C4M_noRev` | 제도·풍토(구성원 지각) | 역문항 제외 4문항 평균 | mean5 | 전체 참여자 |
| `C6M_noRev` | AI 업무 정착(구성원 지각) | 역문항 제외 4문항 평균 | mean5 | 전체 참여자 |
| `C4M` / `C6M` | 제도·풍토 / AI 업무 정착(구성원 지각) | 역문항 포함 5문항 평균 | mean5 | 전체 참여자 |

'전체 참여자(미사용자 = 최저점)' 기준의 활용·확산·재설계 평균은 AI 미사용자에게 최저점(1점)을 준 값이다.

## 1. 최상위 키

`_info`, `meta`, `org-3a`, `org-3b`, `org-3c`, `org-3d`, `org-3e`, `mem-3a`, `mem-3b`, `mem-3c`, `mem-3d`, `mem-3e`, `mem-3f`, `mem-3g`

키에 `-`가 있으므로 `DATA["org-3b"]`처럼 대괄호로 읽는다.

### `_info`

`generator`, `sourceDir`, `sources[] {file, sha256_16}`(원천 파일의 해시 앞 16자. 엑셀이 바뀌었는지 볼 때 쓴다), `textSource`. 생성 일시는 data.js 머리 주석에만 있다(본문은 엑셀이 같으면 항상 같다).

### `meta` — 영역·요인·문항의 이름

| 경로 | 내용 | 원천 |
|---|---|---|
| `meta.sigLegend`, `meta.pNote` | 유의 표시 범례, p가 0인 칸의 뜻 | — |
| `meta.org.areas[6]` | 기업 도구 6개 영역 `{code, name, label, nItems, items[]}`. 순서는 엑셀 순서(전략·리더십, 데이터·인프라, AI 인력·역량개발 지원, 제도·풍토, AI 사용 규칙·책임, AI 업무 정착). `label`은 엑셀 표기(`"C1 전략·리더십"`) | ① `기업_영역별 수준`, `기업_문항별 수준` |
| `meta.org.items[25]` | 기업 도구 25문항 `{code, areaCode, areaName, text, fullText}`. `text`는 엑셀의 짧은 문항 표기, `fullText`는 문항 전문. '유료 AI 도구 구독 예산' 문항은 부호가 `C2-06`이지만 영역은 전략·리더십이다 | ① `기업_문항별 수준`, REF 문서 |
| `meta.org.total` | 총점 줄의 표기 `{code:"TOTAL", label}` | ① |
| `meta.org.traits[3]` | 기업 특성 `{key, name, groups[]}` | ① `기업_특성별 영역` |
| `meta.mem.factors[5]` | 구성원 도구 5개 요인 `{code, name, label, items[], nItems, scaleGroup, scaleGroupLabel}`. `scaleGroup`: `frequency`(빈도 척도: AI 활용 행동, 확산·지원 행동, 업무 재설계 행동) / `degree`(행동 정도 척도: AI 산출물 검증 행동, 안전 사용 행동). `nItems`는 문항 목록의 길이 | ① `구성원_특성별 문항`. 척도 묶음은 REF 문서 §3.1(엑셀 `구성원_영역 간 차이`의 '척도 일치' 열과 맞는지 스크립트가 확인) |
| `meta.mem.items[28]` | 구성원 28문항 `{code, factorCode, factorName, text, fullText, basis, basisKey, scale, unit}`. `scale`: T 빈도 / M 매트릭스 / P 비율 5단계 / D 행동 정도. 범위 문항(`U1-05`, 담당 업무 중 AI 사용 비율)만 `unit:"ratio01"` | ① `구성원_특성별 문항`, REF 문서 |
| `meta.mem.perceptionFactors[2]`, `meta.mem.perceptionItems[10]` | 구성원 지각 2개 요인(제도·풍토 5문항, AI 업무 정착 5문항). 문항에는 `reversed`(역채점 문항이면 true)가 있다. 역채점 문항의 평균은 역코딩한 뒤의 값이다 | ① `구성원_특성별 문항` |
| `meta.mem.outcomes[15]` | 결과 변수 키 표(§0) | — |
| `meta.mem.firmTraits[3]`, `meta.mem.personTraits[8]` | 특성 `{key, name, groups[]}` | ① `구성원_특성별 영역`, ⑦ `영역별 차이` |

## 2. 장별 구조

### `org-3a` 기업 도구 — 일반적 특성

| 경로 | 의미 | 단위·기준 | 원천 |
|---|---|---|---|
| `sample.nAnalyzed` | 분석 기업 수 | 개 | ① `기업_영역별 수준` 총점 줄의 n |
| `sample.nParticipated`, `nExcluded`, `nExcludedAllYes`, `nExcludedAllNo` | 진단 참여 수, 제외 건수(사유별) | **null — 엑셀에 없음** | — |
| `byTrait[3] {trait, name, groups[{name, n}], nOther}` | 지역·산업·규모별 기업 수. `nOther`는 분석 수 − 두 집단 n의 계산값(산업에서만 0이 아님) | 개 | ① `기업_특성별 영역`의 n1·n2 |
| `cfa.main` / `cfa.oneFactor` | 6요인(수정 구조) / 1요인 모형 `{model, chi2, df, cfi, tli, rmsea, rmseaLo, rmseaHi, srmr}` | n=431 | ② `기업_적합도` |
| `cfa.models[4]`, `cfa.note` | 시트의 모형 전체, 추정 방법 주석 | | ② `기업_적합도`, `주석` |

### `org-3b` 기업 도구 — 영역별 수준 (431개 기업)

| 경로 | 의미 | 단위 | 원천 |
|---|---|---|---|
| `areas[6] {code, name, label, nItems, n, mean, sd, ciLo, ciHi, median, kr20, pctAtMost25, pctOver75}` | 영역별 보유율 평균, 표준편차, 95% 신뢰구간, 중앙값, KR-20. 순서는 엑셀 순서이므로 '높은 순'은 화면에서 정렬한다 | 보유율 % | ① `기업_영역별 수준` |
| `areas[].pctAtMost25` | 보유율 25% 이하인 기업의 비율 = '문항 1개 이하만 보유한 기업 비율'(전략·리더십은 5문항 중 0~1개, 나머지는 4문항 중 0~1개) | % | 같은 시트 '25% 이하(%)' |
| `areas[].pctOver75` | 보유율 75% 초과 기업의 비율 | % | 같은 시트 '75% 초과(%)' |
| `total` | 총점(25문항) 줄. 구조는 같다. `pctAtMost25`는 총점 25% 이하 비율이라 '문항 1개 이하'가 아니다 | | 같은 시트 |
| `friedman {text, df, chi2, p}` | 6개 영역 간 차이의 Friedman 검정. `text`는 엑셀 문장 그대로, 수치는 그 문장에서 읽은 값 | | ① `기업_영역 간 차이` A1 |
| `pairs[15] {a, aName, b, bName, n, meanA, meanB, diff, t, p, dz, pHolm, sig}` | 영역 쌍별 대응표본 t 검정. `sig`가 `null`인 쌍이 '차이 없음'(제도·풍토 – AI 업무 정착 1쌍) | | ① `기업_영역 간 차이` |

### `org-3c` 기업 도구 — 문항별 수준 (431개 기업)

`items[25] {code, areaCode, areaName, text, n, pct, ciLo, ciHi, itemRestCorr}` — `pct`는 '그렇다' 비율(%), 신뢰구간은 95%. 순서는 영역별 엑셀 순서. 상위·하위 6개는 화면에서 `pct`로 정렬해 고른다. 원천 ① `기업_문항별 수준`.

### `org-3d` 기업 도구 — 기업 특성별 영역 (t 검정)

`byTrait.region | industry | size = {name, groups[2], rows[7]}`

`rows[] {areaCode, areaName, groups[{name, n, mean, sd}], diff, t, p, d, sig}` — 6개 영역 + 총점(`areaCode:"TOTAL"`). `mean`은 보유율 %, `diff`는 %p(집단1 − 집단2), `d`는 Cohen의 d. 산업은 n 204 / 222(금융업 제외). 원천 ① `기업_특성별 영역`.

### `org-3e` 기업 도구 — 기업 특성별 문항

`byTrait.<특성> = {name, groups[2], rows[25]}`

`rows[] {code, areaCode, areaName, text, groups[{name, n, pct}], diff, t, p, chi2, pChi2, q, sig}` — `pct`는 '그렇다' 비율(%), `diff`는 %p. `p`는 t 검정, `pChi2`는 χ² 검정, `q`는 그 특성의 25문항에 대한 FDR 보정값. **색칠 기준은 `q < 0.05`다. `sig`는 보정 전 t 검정 p의 별표이므로 색칠에 쓰지 않는다.** 원천 ① `기업_특성별 문항`.

### `mem-3a` 구성원 도구 — 일반적 특성

| 경로 | 의미 | 단위·기준 | 원천 |
|---|---|---|---|
| `sample.nTrainees`, `nUsers`, `nNonUsers` | 훈련생 수, AI 사용자 수, 미사용자 수 | 명 | ① `구성원_영역별 수준`의 n |
| `sample.nFirms` | 소속 기업 수 | **null — 엑셀에 직접 적힌 셀 없음** | — |
| `sample.firmCountRefs[2] {basis, basisKey, nRespondents, nFirms}` | 참고: 개인 특성을 함께 넣은 다층모형에 들어간 응답 수와 기업 수(개인 특성 무응답자를 뺀 표본). 전체 표본의 기업 수가 아니다 | 명, 개 | ⑦ `동시 투입`의 'n 응답', 'n 기업' |
| `personTraits[8] {trait, name, groups[], nOtherAll, firmsWithMixedGroups}` | 개인 특성 8개의 집단 구성 | | ⑦ `집단 구성` |
| `personTraits[].groups[] {name, nAll, pct, nUsers, nFirms, pctMetro, pctManufacturing, pctLarge}` | 집단별 전체 참여자 수, 구성 비율(%), AI 사용자 수, 기업 수, 그 집단 중 수도권·제조업·300인 이상 소속 비율(%). `pct`의 분모는 그 특성의 집단 n 합계다(성별은 응답하지 않음 8명을 뺀 976명, 직위는 생산직 반장급 7명을 뺀 977명, 나머지는 984명) | 명, % | 같은 시트 |
| `personTraits[].nOtherAll` | 984 − 집단 n 합계의 계산값(성별 8 = 응답하지 않음, 직위 7 = 생산직 반장급) | 명 | 계산값 |
| `personTraits[].firmsWithMixedGroups {label, nRespondents, nFirms}` | 두 집단 이상이 함께 있는 기업의 응답 수와 기업 수('같은 기업 안' 비교의 정보원) | | 같은 시트 |
| `personTraitsNote` | 집단을 묶은 방식 설명(엑셀 문장) | | ⑦ `집단 구성` A1 |
| `firmTraits[3] {trait, name, groups[{name, nAll, nUsers}], nOtherAll, nOtherUsers}` | 소속 기업 특성별 인원. `nOther*`는 계산값(산업에서만 0이 아님) | 명 | ① `구성원_특성별 영역`의 n1·n2(사용자 비율 줄, 확산·지원 행동 AI 사용자 줄) |
| `cfa.main` / `cfa.oneFactor` / `cfa.models[6]` / `cfa.note` | 5요인(AI 활용 행동은 지표 4개) / 1요인 모형 적합도 | AI 사용자 861명 | ② `구성원_적합도`, `주석` |
| `cfaPerception.main` / `.models[4]` / `.note` | 구성원 지각 2요인(역문항 제외 8문항) 적합도 | 전체 984명 | ② `구성원 지각_적합도` |

### `mem-3b` 구성원 도구 — 영역별 수준

수준 블록의 공통 꼴: `{outcome, name, note, unit, label, users, all, nonusers}`이고 `users`·`all`·`nonusers`는 각각 `{basis, n, mean, sd, ciLo, ciHi, ciLoCluster, ciHiCluster}` 또는 `null`(그 기준의 줄이 엑셀에 없음). `ciLo`·`ciHi`는 95% 신뢰구간, `ci…Cluster`는 기업 군집을 보정한 95% 신뢰구간. 원천 ① `구성원_영역별 수준`.

| 경로 | 의미 | 단위·기준 |
|---|---|---|
| `gate.all` | AI 사용자 비율. `mean`이 %다 | pct, 전체 참여자 984명 |
| `factors[5]` | 5개 요인. 블록에 `code`, `scaleGroup`, `scaleGroupLabel`이 더 있다. `users` = AI 사용자 861명 기준(화면의 막대). `all` = 전체 참여자 기준(미사용자 = 최저점). AI 산출물 검증 행동·안전 사용 행동은 `all`이 `null` | mean5 |
| `u1Indicators[4]` | AI 활용 행동의 지표 4개(빈도, 심도, 침투, 범위). 범위는 0~1 비율이고 n이 다르다(AI 사용자 830명) | mean5 / ratio01 |
| `perception[4]` | 구성원 지각. 순서: 제도·풍토(역문항 제외 4문항), AI 업무 정착(역문항 제외 4문항), 제도·풍토(5문항), AI 업무 정착(5문항). 탭 2의 참고 수치는 앞의 두 블록의 `all.mean` | mean5, 전체 984명 / AI 사용자 861명 / 미사용자 123명 |
| `pairs[21] {a, aName, aLabel, b, bName, bLabel, sameScale, scaleNote, n, meanA, meanB, diff, t, p, dz, pCluster, pHolm, sig}` | 요인 쌍별 대응표본 t 검정(AI 사용자 861명). `sameScale`이 true인 쌍만 직접 비교한다(활용–확산·지원, 활용–업무 재설계, 확산·지원–업무 재설계, 검증–안전 사용, 지각 두 요인). false인 쌍은 응답 척도가 달라 참고용이다. 이 표의 지각 요인은 역문항 포함 5문항(`C4M`, `C6M`), AI 사용자 기준이다 | 원천 ① `구성원_영역 간 차이` |

### `mem-3c` 구성원 도구 — 문항별 수준

| 경로 | 의미 | 단위·기준 | 원천 |
|---|---|---|---|
| `items[28] {code, factorCode, factorName, text, basis, n, mean, sd, pctHigh, pctLow, itemRestCorr, unit, source}` | 28문항 평균. `pctHigh` = 4~5점 응답 비율(%), `pctLow` = 1~2점 응답 비율(%). 순서는 요인별 엑셀 순서 | mean5, AI 사용자 861명 | ① `구성원_문항별 수준` |
| `items[]` 중 `code:"U1-05"` | 범위 문항(담당 업무 중 AI 사용 비율). **0~1 비율이고 n=830**이라 다른 27문항과 같은 축에 그리면 안 된다(`unit:"ratio01"`). `pctHigh`·`pctLow`·`itemRestCorr`는 `null`. 내용은 `tasks`가 풀어서 보여 준다 | ratio01 | ① `구성원_영역별 수준`의 '범위' 지표 줄 |
| `tasks[10] {task, nUsers, pctResponsible, nResponsible, pctUseAmongResponsible}` | 담당 업무 10개. `pctResponsible` = AI 사용자 중 그 업무를 담당한다고 답한 비율, `pctUseAmongResponsible` = 그 업무 담당자 중 AI를 쓴 비율(화면의 막대) | %, AI 사용자 861명 / 업무별 담당자 수 | ① `구성원_업무별 AI 사용(범위)` |
| `perceptionItems[10]` | 구성원 지각 10문항. 구조는 `items`와 같고 `reversed`가 더 있다 | mean5, 전체 984명 | ① `구성원_문항별 수준` |

### `mem-3d` 구성원 도구 — 개인 특성별 영역

두 집단은 Welch t 검정, 세 집단 이상은 일원분산분석. 결론은 기업 군집 보정 p(`pCluster`) 기준.

| 경로 | 의미 | 원천 |
|---|---|---|
| `gridTraits[8]`, `gridOutcomes[8]` | 격자의 행(특성 키)과 열(결과 변수 키: `gate`, `U1`, `U2`, `U3`, `U4`, `U5`, `C4M_noRev`, `C6M_noRev`) 순서 | ⑦ `요약(군집 보정 p)` |
| `grid[특성][결과 변수] {summaryText, pCluster, q, sigCluster}` | 유의성 격자. `summaryText`는 요약 시트의 글자(`"0.000***"`), `pCluster`·`q`·`sigCluster`는 `영역별 차이`의 본문용 줄 값. `q`는 64개 검정 전체에 대한 FDR 보정값 | ⑦ `요약(군집 보정 p)`, `영역별 차이` |
| `byTrait[특성] {name, groups[], tests[13], pairs[]}` | 특성별 상세 | |
| `…tests[] {outcome, outcomeName, outcomeLabel, basis, basisKey, main, groups[{name, n, mean}], eta2, d, p, pCluster, pWithinFirm, diffWithinFirm, trendPerStep, pTrend, q, sigCluster, sigWithinFirm}` | 집단별 평균과 검정. **`main:true`인 8줄이 화면용**(격자와 같은 8개 결과 변수). `main:false` 5줄은 참고(합성 지수, 전체 참여자 기준 활용·확산·재설계)이고 `q`가 `null`이다 | ⑦ `영역별 차이` |
| 　`p` / `pCluster` | 원 p / 기업 군집 보정 p | |
| 　`eta2`, `d` | η², Cohen의 d(집단1 − 집단2). `d`는 두 집단일 때만 있고 세 집단 이상이면 `null` | |
| 　`pWithinFirm`, `diffWithinFirm` | 같은 기업 안 비교(기업 고정효과)의 p와 차이. 차이는 두 집단일 때만 | |
| 　`trendPerStep`, `pTrend` | 집단 단계당 변화와 선형 추세의 군집 보정 p. 세 집단 이상일 때만 | |
| 　`groups[].mean` | `gate`는 %, 나머지는 5점 평균. `gate`·지각 요인의 n은 전체 참여자, 행동 요인의 n은 AI 사용자 | |
| `…pairs[] {outcome, outcomeName, outcomeLabel, a, b, meanA, meanB, diff, d, pCluster, pHolm, sig}` | 쌍별 비교. **세 집단 이상이고 군집 보정 p<.05인 조합에만 있다**(성별·조직 단위의 장 여부·협업 동료 유무는 빈 배열, 그 밖에도 유의하지 않은 결과 변수는 없음). `pCluster`는 쌍의 군집 보정 p, `pHolm`은 Holm 보정 p, `sig`는 Holm 보정 기준 | ⑦ `쌍별 비교` |
| `rawCategoryMeans {note, rows[13] {trait, group, nAll, nUsers, means{…}}}` | 묶기 전 범주(연령대 5범주, 직위 8범주)의 평균. 검정 없음, 참고. 인원이 적은 범주는 해석하지 않는다 | ⑦ `원 범주 평균` |
| `note`, `summaryNote`, `pairsNote` | 각 시트 첫 줄의 설명 문장 | ⑦ |

### `mem-3e` 구성원 도구 — 기업 특성별 영역

`byTrait.region | industry | size = {name, groups[2], rows[23]}`

`rows[] {outcome, outcomeName, outcomeLabel, basis, basisKey, groups[{name, n, mean, sd}], diff, t, p, d, pCluster, sigT, sigCluster}` — 원천 ① `구성원_특성별 영역`.

- 한 특성에 23줄이 있다(결과 변수 15개 × 기준). 같은 요인이 기준을 달리해 두 번 나오므로 **`outcome`과 `basisKey`로 골라 쓴다.** `mem-3d`와 같은 8개로 맞추려면: `gate`/`all`, `U1`/`users`, `U2`/`users`, `U3`/`users`, `U4`/`users`, `U5`/`users`, `C4M_noRev`/`all`, `C6M_noRev`/`all`.
- 유의 표시는 `sigCluster`(군집 보정 p 기준)를 쓴다. `sigT`는 보정 전 t 검정 기준이다.
- 산업은 금융업 소속을 뺀 인원(전체 341 / 626, AI 사용자 315 / 532)이다.

### `mem-3f` 구성원 도구 — 개인 특성별 문항

`byTrait[특성] = {name, groups[], rows[38]}`, `note`(시트 설명 문장). 원천 ⑦ `문항별 차이`.

`rows[] {code, factorCode, factorName, text, basis, basisKey, groups[{name, n, mean}], eta2, d, p, pCluster, pWithinFirm, diffWithinFirm, q, trendPerStep, pTrend, sigCluster, sigFdr}`

- 38줄 = 행동 28문항(AI 사용자 기준) + 구성원 지각 10문항(전체 참여자 기준). 28문항만 쓰려면 `factorCode`가 `U`로 시작하는 줄을 고른다.
- `q`는 그 특성 안 38문항에 대한 FDR 보정값. **색칠 기준은 `sigFdr`가 `null`이 아닌 줄**(q<.05). `sigCluster`는 보정 전 군집 보정 p 기준이다.
- 범위 문항(`U1-05`)은 0~1 비율이다.
- 나머지 필드의 뜻은 `mem-3d`의 `tests`와 같다.

### `mem-3g` 구성원 도구 — 기업 특성별 문항

`byTrait.region | industry | size = {name, groups[2], rows[38]}`. 원천 ① `구성원_특성별 문항`.

`rows[] {code, factorCode, factorName, text, basis, basisKey, groups[{name, n, mean, sd}], diff, t, p, d, pCluster, q, sigT, sigCluster}`

- 38줄 = 행동 28문항(AI 사용자) + 구성원 지각 10문항(전체 참여자). 탭 1은 `factorCode`가 `U`로 시작하는 28줄, 탭 2는 나머지 10줄.
- `q`는 군집 보정 p를 그 특성의 38문항에 대해 FDR 보정한 값. **색칠 기준은 `q < 0.05`다.** 이 시트에는 FDR 기준 별표 열이 없다. `sigCluster`는 보정 전 군집 보정 p, `sigT`는 t 검정 기준이다.

## 3. 유의성 판정에 쓸 필드

| 장 | 화면의 표시 | 쓸 필드 | 쓰지 않을 필드 |
|---|---|---|---|
| `org-3b` | 영역 쌍 '차이 없음' | `pairs[].sig`(Holm 보정) | |
| `org-3d` | 별표 | `rows[].sig`(t 검정 p) | |
| `org-3e` | 색칠 | `rows[].q < 0.05` | `sig`(보정 전 p) |
| `mem-3b` | 묶음 안의 차이 | `pairs[].sig`(Holm 보정), `sameScale:true`인 쌍만 | |
| `mem-3d` | 격자, 별표 | `grid[..][..].sigCluster`, `tests[].sigCluster`, `pairs[].sig` | `tests[].p`(원 p) |
| `mem-3e` | 별표 | `rows[].sigCluster` | `sigT` |
| `mem-3f` | 색칠 | `rows[].sigFdr` | `sigCluster` |
| `mem-3g` | 색칠 | `rows[].q < 0.05` | `sigT`, `sigCluster` |

`q`가 정확히 .05 근처인 줄은 `mem-3f`의 직위 × '써 보지 않은 AI 기능·도구를 업무에 시험' 한 줄(저장된 q = 0.05, `sigFdr`는 `null`)뿐이다. `org-3e`와 `mem-3g`에는 경계에 걸린 q가 없다.

## 4. 엑셀에 없는 값과 계산값

| 경로 | 상태 |
|---|---|
| `org-3a.sample.nParticipated`, `nExcluded`, `nExcludedAllYes`, `nExcludedAllNo` | `null`. 진단 참여 수와 제외 건수는 분석결과 엑셀에 없다 |
| `mem-3a.sample.nFirms` | `null`. 전체 참여자의 소속 기업 수는 엑셀에 직접 적힌 셀이 없다(`firmCountRefs`는 다른 표본의 참고값) |
| `org-3a.byTrait[].nOther`, `mem-3a.firmTraits[].nOtherAll`·`nOtherUsers`, `mem-3a.personTraits[].nOtherAll` | 엑셀 값끼리 뺀 계산값. 그 범주의 이름(금융업 등)은 엑셀 표에 없다 |
| `meta.mem.factors[].nItems`, `meta.mem.perceptionFactors[].nItems` | 문항 목록의 길이를 센 값 |
| `org-3b.friedman.df`·`chi2`·`p` | 엑셀 셀의 문장에서 읽은 값(χ²는 소수 첫째 자리까지만 있음) |

이 밖의 숫자는 모두 엑셀 셀 값이다(`check_data.py`의 [C]가 전수 확인).
