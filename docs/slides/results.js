/* =====================================================================
 * 진행자 화면 — 실태조사 결과 12장 (기업 도구 org-3a~e, 구성원 도구 mem-3a~g)
 * 수치는 전부 data.js(window.DATA) 에서 읽는다. 엑셀에 없는 표본 수만 content.js 의 sampleFacts.
 * 제목은 content.js 의 SLIDES 에서만 정한다(여기서 바꾸지 않는다).
 * 집단 비교의 숫자는 유의한 차이가 있는 줄에서만 가장 높은 값을 파란색, 가장 낮은 값을 붉은색 글씨로 쓴다(CH.hilo 의 둘째 인자).
 * 유의 표시는 data.js 의 sig… 필드를 그대로 쓴다(p 에서 다시 계산하지 않는다). tools/DATA_SCHEMA.md §3 참고.
 * ===================================================================== */
(function () {
  var R = window.RENDER = window.RENDER || {}, CH = window.CH, esc = CH.esc;
  var G2 = ['var(--s1)', 'var(--s2)'], OTHER = '#c2c2c2';
  var GN = ['#55606c', '#b3bac2'];   /* 두 집단 막대: 숫자의 파랑·빨강과 겹치지 않게 무채색 */
  var orgFoot = function (ctx) { var F = ctx.C.sampleFacts; return esc(CH.fill(ctx.C.foot.org, { n: ctx.D['org-3a'].sample.nAnalyzed, k: ctx.D.meta.org.items.length, x: F.orgExcluded })); };
  var hiloNote = function (ctx) { return ' ' + esc(ctx.C.foot.hilo); };
  var SIGNOTE = '* p<.05, ** p<.01, *** p<.001';
  var cfi = function (v) { return v.toFixed(3).replace(/^0/, ''); };
  var tabsHtml = function (labels, cur) { return '<div class="tabs">' + labels.map(function (l, i) { return '<button data-tab="' + i + '" class="' + (i === cur ? 'on' : '') + '">' + esc(l) + '</button>'; }).join('') + '</div>'; };
  var need = function (root, ctx) { if (ctx.D) return true; root.innerHTML = '<div class="wait" style="font-size:28px">data.js 가 없습니다. tools/make_data.py 를 먼저 실행해 주세요.</div>'; return false; };
  var clean = function (t) { return String(t).replace(/^(침투|범위): /, '').replace(/\(0~1\)|\(1 전혀 없다~5 75% 이상\)/g, ''); };
  var by = function (arr, key) { var m = {}; arr.forEach(function (x) { m[x[key]] = x; }); return m; };

  /* ================= 기업 도구 ================= */

  /* 4-3-A 응답 기업의 일반적 특성 */
  R['org-3a'] = function (root, ctx) {
    if (!need(root, ctx)) return;
    var d = ctx.D['org-3a'], F = ctx.C.sampleFacts, n = d.sample.nAnalyzed, k = ctx.D.meta.org.items.length;
    var strips = d.byTrait.map(function (t) {
      var segs = t.groups.map(function (g, i) { return { name: CH.short(g.name), n: g.n, color: G2[i] }; });
      if (t.nOther) segs.push({ name: F.orgOtherIndustry, n: t.nOther, color: OTHER, dark: true });
      return '<div class="trow"><div class="tn">' + esc(t.name) + '</div><div>' + CH.strip(segs, '개') + '</div></div>';
    }).join('');
    root.innerHTML = '<div class="r3a"><div class="pn"><h3>표본</h3><div class="hero"><b>' + n + '</b><span>개 기업</span></div>' +
      '<div class="who">' + esc(F.orgWho) + ' 응답</div>' +
      '<div class="fl"><div>진단 참여 <b>' + F.orgParticipated + '</b>개 기업</div><div class="mn">− ' + k + '문항을 한 값으로만 답한 ' + F.orgExcluded + '건 제외<br><span>전부 그렇다 ' + F.orgExcludedAllYes + '건, 전부 아니다 ' + F.orgExcludedAllNo + '건</span></div><div>= 분석 <b>' + n + '</b>개 기업</div></div></div>' +
      '<div class="pn"><h3>응답 기업의 특성</h3>' + strips + '</div>' +
      '<div class="pn"><h3>도구의 요인 구조 확인</h3><div class="tiles"><div class="tile on"><span>6요인 모형(확정 구조)</span><b>CFI ' + cfi(d.cfa.main.cfi) + '</b><em>RMSEA ' + cfi(d.cfa.main.rmsea) + '</em></div>' +
      '<div class="tile"><span>1요인 모형</span><b>CFI ' + cfi(d.cfa.oneFactor.cfi) + '</b><em>RMSEA ' + cfi(d.cfa.oneFactor.rmsea) + '</em></div></div>' +
      '<p>' + k + '문항을 6개 영역으로 나눈 모형이 한 덩어리로 본 모형보다 응답 자료에 잘 맞음</p><p class="sm">' + esc(F.orgCfaNote) + '</p></div></div>';
    ctx.foot(orgFoot(ctx) + ' ' + esc(F.orgOtherIndustry) + ' ' + d.byTrait[1].nOther + '개사는 산업 비교에서만 제외.');
  };

  /* 4-3-B 영역별 수준과 영역 간 차이 */
  R['org-3b'] = function (root, ctx) {
    if (!need(root, ctx)) return;
    var d = ctx.D['org-3b'], areas = d.areas.slice().sort(function (a, b) { return b.mean - a.mean; });
    var ns = d.pairs.filter(function (p) { return !p.sig; }), nsOf = {};
    ns.forEach(function (p) { nsOf[p.a] = p.bName; nsOf[p.b] = p.aName; });
    root.innerHTML = '<div class="r3b"><div class="hd"><span></span><span>보유율 (평균, 선은 95% 신뢰구간)</span><span></span><span>문항을 1개 이하만 보유한 기업의 비율</span><span></span></div>' +
      areas.map(function (a) {
        return '<div class="rw"><div class="nm"><b style="background:' + CH.color(a.code) + '"></b>' + esc(a.name) + (nsOf[a.code] ? '<em>' + esc(CH.wa(nsOf[a.code])) + ' 차이 없음</em>' : '') + '</div>' +
          CH.bar(a.mean, 0, 100, CH.color(a.code), { lo: a.ciLo, hi: a.ciHi, tip: a.name + ' 보유율 ' + CH.f1(a.mean) + '% (95% 신뢰구간 ' + CH.f1(a.ciLo) + '~' + CH.f1(a.ciHi) + ', ' + a.nItems + '문항, n=' + a.n + ')' }) +
          '<div class="v">' + CH.pct(a.mean) + '</div>' +
          CH.bar(a.pctAtMost25, 0, 100, '#8b929a', { cls: 'thin', tip: a.name + ': ' + a.nItems + '문항 중 0~1개만 보유한 기업 ' + CH.f1(a.pctAtMost25) + '%' }) +
          '<div class="v2">' + CH.pct(a.pctAtMost25) + '</div></div>';
      }).join('') + '<div class="ax"><span></span><div class="tk"><i>0</i><i>25</i><i>50</i><i>75</i><i>100%</i></div><span></span><div class="tk"><i>0</i><i>50</i><i>100%</i></div><span></span></div></div>';
    var sigN = d.pairs.filter(function (p) { return p.sig; }).length;
    ctx.foot(orgFoot(ctx) + ' 영역 간 차이 유의(Friedman χ²(' + d.friedman.df + ')=' + d.friedman.chi2 + ', p<.001). 영역 ' + d.pairs.length + '쌍 중 ' + sigN + '쌍에서 차이 유의(Holm 보정). 문항 1개 이하 = 보유율 25% 이하.');
  };

  /* 4-3-C 문항별 수준 */
  R['org-3c'] = function (root, ctx) {
    if (!need(root, ctx)) return;
    var d = ctx.D['org-3c'], areas = ctx.D.meta.org.areas, lvl = by(ctx.D['org-3b'].areas, 'code');
    var sorted = d.items.slice().sort(function (a, b) { return b.pct - a.pct; }), rank = {};
    sorted.slice(0, 6).forEach(function (x) { rank[x.code] = 'top'; }); sorted.slice(-6).forEach(function (x) { rank[x.code] = 'low'; });
    var block = function (a) {
      return '<div class="blk"><div class="bh"><b style="background:' + CH.color(a.code) + '"></b>' + esc(a.name) + '<span>영역 보유율 ' + CH.pct(lvl[a.code].mean) + '</span></div>' +
        d.items.filter(function (x) { return x.areaCode === a.code; }).map(function (x) {
          return '<div class="ir"><div class="t">' + esc(x.text) + '</div>' + CH.bar(x.pct, 0, 100, CH.color(a.code), { cls: 'mid', tip: x.text + ": '그렇다' " + CH.f1(x.pct) + '% (95% 신뢰구간 ' + CH.f1(x.ciLo) + '~' + CH.f1(x.ciHi) + ')' }) +
            '<div class="v">' + CH.pct(x.pct) + '</div><div class="bd">' + (rank[x.code] === 'top' ? '<span class="top">▲ 상위 6</span>' : (rank[x.code] === 'low' ? '<span class="low">▼ 하위 6</span>' : '')) + '</div></div>';
        }).join('') + '</div>';
    };
    root.innerHTML = '<div class="r3c"><div>' + areas.slice(0, 3).map(block).join('') + '</div><div>' + areas.slice(3).map(block).join('') + '</div></div>';
    ctx.foot(orgFoot(ctx) + " 막대는 '그렇다'로 답한 기업의 비율. 상위·하위 표시는 " + d.items.length + '문항 중 순위.');
  };

  /* 두 집단 × 영역 막대 판 (기업 특성별 영역: 4-3-D, 5-3-E 공용) */
  function panel(t, rows, o) {
    var g = t.groups, lg = CH.legend(g.map(function (x, i) { return { name: CH.short(typeof x === 'string' ? x : x.name), color: GN[i], n: o.n ? o.n[i] : null }; }));
    return '<div class="pn2"><h3>' + esc(t.name) + '</h3>' + lg + (o.top || '') + rows.map(function (r) {
      var cls = CH.hilo(r.groups.map(function (x) { return o.fmt(x.mean); }), r.sig);
      return '<div class="pr"><div class="nm">' + esc(r.name) + '</div><div class="bs">' + r.groups.map(function (x, i) {
        return '<div class="b1">' + CH.bar(x.mean, o.min, o.max, GN[i], { cls: 'thin', tip: r.name + ' — ' + x.name + ': ' + o.fmt(x.mean) + ' (n=' + x.n + ')' }) + '<span class="' + cls[i] + '">' + o.fmt(x.mean) + '</span></div>';
      }).join('') + '</div><div class="sg0">' + CH.star(r.sig) + '</div></div>';
    }).join('') + '</div>';
  }

  /* 4-3-D 기업 특성별 영역 수준 */
  R['org-3d'] = function (root, ctx) {
    if (!need(root, ctx)) return;
    var d = ctx.D['org-3d'].byTrait;
    root.innerHTML = '<div class="r3d">' + ['region', 'industry', 'size'].map(function (k) {
      var t = d[k], rows = t.rows.filter(function (r) { return r.areaCode !== 'TOTAL'; }).map(function (r) { return { name: r.areaName, groups: r.groups, sig: r.sig }; });
      return panel(t, rows, { min: 0, max: 100, fmt: CH.pct, n: t.rows[0].groups.map(function (x) { return x.n; }) });
    }).join('') + '</div>';
    ctx.foot(orgFoot(ctx) + ' 막대는 영역 보유율(%). 두 집단 평균의 차이는 t 검정, ' + SIGNOTE + '. 금융업은 산업 비교에서만 제외.' + hiloNote(ctx));
  };

  /* 문항 × (집단1, 집단2, 차이) 표. cols: [{name, groups, rowsByCode}] */
  function itemTable(items, traits, o) {
    var head = '<tr><th rowspan="2" class="t">' + esc(o.head || '문항') + '</th>' + traits.map(function (t) { return '<th colspan="3" class="gh">' + esc(t.name) + '</th>'; }).join('') + '</tr><tr>' +
      traits.map(function (t) { return t.groups.map(function (g) { return '<th>' + esc(CH.short(typeof g === 'string' ? g : g.name)) + '</th>'; }).join('') + '<th>차이</th>'; }).join('') + '</tr>';
    var last = null;
    return '<table class="it">' + head + items.map(function (it) {
      var sep = it.group !== last ? ' class="sep"' : ''; last = it.group;
      return '<tr' + sep + '><td class="t"><b style="background:' + it.color + '"></b>' + esc(it.text) + '</td>' + traits.map(function (t) {
        var r = t.rows[it.code], hit = o.hit(r), shown = r.groups.map(function (g) { return o.fmt(o.val(g), it); }), cls = CH.hilo(shown, hit);
        return shown.map(function (v, i) { return '<td class="' + cls[i] + '">' + v + '</td>'; }).join('') + '<td class="df' + (hit ? ' hit' : '') + '">' + o.dfmt(r.diff, it) + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</table>';
  }

  /* 4-3-E 기업 특성별 문항 수준 */
  R['org-3e'] = function (root, ctx) {
    if (!need(root, ctx)) return;
    var d = ctx.D['org-3e'].byTrait, keys = ['region', 'industry', 'size'];
    var traits = keys.map(function (k) { return { name: d[k].name, groups: d[k].groups, rows: by(d[k].rows, 'code') }; });
    var cnt = keys.map(function (k) { return d[k].rows.filter(function (r) { return r.q != null && r.q < 0.05; }).length; });
    var items = ctx.D.meta.org.items.map(function (x) { return { code: x.code, text: x.text, group: x.areaCode, color: CH.color(x.areaCode) }; });
    var o = { val: function (g) { return g.pct; }, fmt: function (v) { return CH.f0(v); }, dfmt: function (v) { return CH.signed(v, 0); }, hit: function (r) { return r.q != null && r.q < 0.05; }, head: "문항 ('그렇다' 비율, %)" };
    var areaLg = CH.legend(ctx.D.meta.org.areas.map(function (a) { return { name: a.name, color: CH.color(a.code) }; }));
    var cap = '<div class="cap">다중비교 보정 뒤에도 남는 차이: ' + keys.map(function (k, i) { return esc(d[k].name) + ' ' + cnt[i] + '문항'; }).join(' · ') + '</div>';
    root.innerHTML = '<div class="r3e"><div class="lgrow">' + areaLg + cap + '</div><div class="twin"><div>' + itemTable(items.slice(0, 13), traits, o) + '</div><div>' + itemTable(items.slice(13), traits, o) + '</div></div></div>';
    ctx.foot(orgFoot(ctx) + ' 차이 = 앞 집단 − 뒤 집단(%p). 색칠한 칸은 다중비교(FDR) 보정 뒤에도 유의한 차이(q<.05).' + hiloNote(ctx));
  };

  /* ================= 구성원 도구 ================= */

  /* 5-3-A 응답 구성원과 소속 기업의 일반적 특성 */
  R['mem-3a'] = function (root, ctx) {
    if (!need(root, ctx)) return;
    var d = ctx.D['mem-3a'], F = ctx.C.sampleFacts, s = d.sample, RAMP = ['#1757ac', '#519ced', '#9dc8f7', '#cce3fd', '#e7e7e7'];
    var pt = by(d.personTraits, 'trait');
    var person = ['gender', 'age', 'job', 'rank', 'leader'].map(function (k) {
      var t = pt[k], segs = t.groups.map(function (g, i) { return { name: g.name, n: g.nAll, color: RAMP[i], dark: i >= 2 }; });
      return '<div class="trow"><div class="tn">' + esc(t.name.replace(' 여부', '')) + '</div><div>' + CH.strip(segs, '명') + '</div></div>';
    }).join('');
    var firm = d.firmTraits.map(function (t) {
      var segs = t.groups.map(function (g, i) { return { name: CH.short(g.name), n: g.nAll, color: G2[i] }; });
      if (t.nOtherAll) segs.push({ name: F.orgOtherIndustry, n: t.nOtherAll, color: OTHER, dark: true });
      return '<div class="trow"><div class="tn">' + esc(t.name) + '</div><div>' + CH.strip(segs, '명') + '</div></div>';
    }).join('');
    root.innerHTML = '<div class="m3a"><div class="pn"><h3>응답 구성원의 특성 <span>' + s.nTrainees + '명</span></h3>' + person + '</div>' +
      '<div class="pn"><h3>소속 기업의 특성 <span>' + F.memFirms + '개 기업 · 구성원 수 기준</span></h3>' + firm +
      '<div class="cau">' + esc(F.memCaution) + '</div>' +
      '<div class="cf"><b>도구의 요인 구조 확인</b> 5요인 모형 CFI ' + cfi(d.cfa.main.cfi) + ' · 1요인 모형 CFI ' + cfi(d.cfa.oneFactor.cfi) + '<br><span>28문항을 5개 요인으로 나눈 모형이 한 덩어리로 본 모형보다 자료에 잘 맞음 (AI 사용자 ' + s.nUsers + '명)</span></div></div></div>';
    var g = pt.gender, r = pt.rank;
    ctx.foot(esc(ctx.C.foot.mem) + ' 성별은 응답하지 않음 ' + g.nOtherAll + '명, 직위는 생산직 반장급 ' + r.nOtherAll + '명을 뺀 구성비.');
  };

  /* 5-3-B 영역별 수준과 영역 간 차이 */
  R['mem-3b'] = function (root, ctx) {
    if (!need(root, ctx)) return;
    var d = ctx.D['mem-3b'], s = ctx.D['mem-3a'].sample, F = ctx.C.sampleFacts;
    ctx.tabs(2);
    var row = function (f, blk, color) {
      return '<div class="rw"><div class="nm"><b style="background:' + color + '"></b>' + esc(f.name) + '</div>' +
        CH.bar(blk.mean, 1, 5, color, { lo: blk.ciLoCluster, hi: blk.ciHiCluster, tip: f.name + ' 평균 ' + CH.f2(blk.mean) + ' (95% 신뢰구간 ' + CH.f2(blk.ciLoCluster) + '~' + CH.f2(blk.ciHiCluster) + ', n=' + blk.n + ')' }) + '<div class="v">' + CH.f2(blk.mean) + '</div></div>';
    };
    var axis = '<div class="rw ax"><span></span><div class="tk"><i>1</i><i>2</i><i>3</i><i>4</i><i>5점</i></div><span></span></div>';
    var right;
    if (ctx.tab === 0) {
      var grp = function (key, title) {
        var fs = d.factors.filter(function (f) { return f.scaleGroup === key; }), codes = fs.map(function (f) { return f.code; });
        var prs = d.pairs.filter(function (p) { return p.sameScale && codes.indexOf(p.a) >= 0 && codes.indexOf(p.b) >= 0; });
        return '<div class="grp"><h4>' + esc(title) + '</h4>' + fs.map(function (f) { return row(f, f.users, CH.color(f.code)); }).join('') + axis +
          '<div class="pw">' + prs.map(function (p) { return '<span>' + esc(p.aName) + ' − ' + esc(p.bName) + ' <b>' + CH.signed(p.diff, 2) + '</b> ' + (p.sig ? CH.star(p.sig) : '<em>차이 없음</em>') + '</span>'; }).join('') + '</div></div>';
      };
      right = grp('frequency', '얼마나 자주 했는가 — 빈도 척도 (1 전혀 없었다 ~ 5 매우 자주 있었다)') + grp('degree', 'AI를 쓸 때 얼마나 그랬는가 — 행동 정도 척도 (1 전혀 그렇지 않았다 ~ 5 항상 그랬다)');
    } else {
      var pc = d.perception.filter(function (p) { return /_noRev$/.test(p.outcome); });
      right = '<div class="grp"><h4>(참고) 구성원이 느끼는 회사의 상태 — 동의 척도 (1 전혀 그렇지 않다 ~ 5 매우 그렇다), 전체 참여자 ' + s.nTrainees + '명</h4>' +
        pc.map(function (p, i) { return row(p, p.all, i === 0 ? CH.color('C4') : CH.color('C6')); }).join('') + axis +
        '<div class="pw"><span>타당화를 거치지 않은 문항이므로 HR 담당자 응답을 보완하는 참고 정보로만 봄. 역문항을 뺀 4문항 평균.</span></div></div>';
    }
    root.innerHTML = '<div class="m3b"><div class="lf"><div class="k">AI 사용자 비율</div><div class="hero"><b>' + CH.f1(d.gate.all.mean) + '</b><span>%</span></div>' +
      '<div class="sub">훈련 참여 구성원 ' + s.nTrainees + '명 중 ' + s.nUsers + '명이<br>지난 3개월간 업무에 AI를 써 봄</div><div class="cau">' + esc(F.memCaution) + '</div></div>' +
      '<div class="rt">' + tabsHtml(['5개 요인의 수준', '(참고) 구성원이 느끼는 제도·풍토와 AI 업무 정착'], ctx.tab) + right + '</div></div>';
    ctx.foot(esc(ctx.C.foot.mem) + ' 선은 기업 군집을 보정한 95% 신뢰구간. AI 활용 행동의 수준은 빈도·심도 6문항 평균. 척도가 다른 묶음끼리는 직접 비교하지 않음. ' + SIGNOTE + '(Holm 보정).');
  };

  /* 5-3-C 문항별 수준 */
  R['mem-3c'] = function (root, ctx) {
    if (!need(root, ctx)) return;
    var d = ctx.D['mem-3c'], fac = ctx.D.meta.mem.factors, lvl = by(ctx.D['mem-3b'].factors, 'code');
    ctx.tabs(3);
    var tabs = tabsHtml(['28문항의 수준', '담당 업무별 AI 사용 비율', '(참고) 구성원 지각 10문항'], ctx.tab), body, foot = esc(ctx.C.foot.mem);
    var itemRow = function (x, color, badge) {
      return '<div class="ir"><div class="t">' + esc(clean(x.text)) + '</div>' + CH.bar(x.mean, 1, 5, color, { cls: 'mid', tip: x.text + ': 평균 ' + CH.f2(x.mean) + ' (n=' + x.n + (x.pctHigh != null ? ', 4~5점 응답 ' + CH.f0(x.pctHigh) + '%' : '') + ')' }) + '<div class="v">' + CH.f2(x.mean) + '</div><div class="bd">' + (badge || '') + '</div></div>';
    };
    if (ctx.tab === 0) {
      var five = d.items.filter(function (x) { return x.unit !== 'ratio01'; }), range = d.items.filter(function (x) { return x.unit === 'ratio01'; })[0];
      var low = five.slice().sort(function (a, b) { return a.mean - b.mean; }).slice(0, 2).map(function (x) { return x.code; });
      var block = function (f) {
        var extra = (f.code === 'U1' && range) ? '<div class="ir nt"><div class="t">담당 업무 중 AI를 쓴 업무의 비율(범위)</div><div class="rg">평균 ' + Math.round(range.mean * 100) + '% — 업무별 비율은 두 번째 탭</div></div>' : '';
        return '<div class="blk"><div class="bh"><b style="background:' + CH.color(f.code) + '"></b>' + esc(f.name) + '<span>요인 평균 ' + CH.f2(lvl[f.code].users.mean) + '</span></div>' +
          five.filter(function (x) { return x.factorCode === f.code; }).map(function (x) { return itemRow(x, CH.color(f.code), low.indexOf(x.code) >= 0 ? '<span class="low">▼ 가장 낮음</span>' : ''); }).join('') + extra + '</div>';
      };
      body = '<div class="r3c m">' + '<div>' + fac.slice(0, 2).map(block).join('') + '</div><div>' + fac.slice(2).map(block).join('') + '</div></div>';
      foot += ' 막대는 5점 척도 평균(1~5). AI 사용자 기준.';
    } else if (ctx.tab === 1) {
      var tasks = d.tasks.slice().sort(function (a, b) { return b.pctUseAmongResponsible - a.pctUseAmongResponsible; });
      body = '<div class="tk10"><div class="hd"><span>담당 업무</span><span>그 업무 담당자 중 AI를 쓴 비율</span><span></span><span>담당자 수</span></div>' + tasks.map(function (t) {
        return '<div class="ir"><div class="t">' + esc(t.task) + '</div>' + CH.bar(t.pctUseAmongResponsible, 0, 100, 'var(--s1)', { cls: 'mid', tip: t.task + ': 담당자 ' + t.nResponsible + '명 중 ' + CH.f1(t.pctUseAmongResponsible) + '%가 AI 사용' }) + '<div class="v">' + CH.pct(t.pctUseAmongResponsible) + '</div><div class="n">' + t.nResponsible + '명</div></div>';
      }).join('') + '</div>';
      foot += ' 분모는 그 업무를 담당한다고 답한 AI 사용자.';
    } else {
      var pf = ctx.D.meta.mem.perceptionFactors;
      body = '<div class="r3c m one">' + pf.map(function (f, i) {
        var color = i === 0 ? CH.color('C4') : CH.color('C6');
        return '<div class="blk"><div class="bh"><b style="background:' + color + '"></b>' + esc(f.name) + '</div>' + d.perceptionItems.filter(function (x) { return x.factorCode === f.code; }).map(function (x) { return itemRow(x, color, ''); }).join('') + '</div>';
      }).join('') + '</div>';
      foot = '전체 참여자 984명 기준, 동의 5점 척도 평균. 역채점 문항은 뒤집은 값(높을수록 바람직). 타당화를 거치지 않은 참고 문항.'.replace('984', ctx.D['mem-3a'].sample.nTrainees);
    }
    root.innerHTML = '<div class="m3c">' + tabs + body + '</div>';
    ctx.foot(foot);
  };

  /* 5-3-D 개인 특성별 영역 수준 */
  var TRAIT_ORDER = ['job', 'age', 'rank', 'tenure', 'career', 'leader', 'collab', 'gender'];
  var GC = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)'];
  R['mem-3d'] = function (root, ctx) {
    if (!need(root, ctx)) return;
    var d = ctx.D['mem-3d'], outs = d.gridOutcomes, om = by(ctx.D.meta.mem.outcomes, 'key');
    var order = TRAIT_ORDER.filter(function (k) { return d.byTrait[k]; });
    ctx.tabs(order.length);
    var cur = order[Math.min(ctx.tab, order.length - 1)], t = d.byTrait[cur];
    var short = function (k) { return om[k].name.replace('(구성원 지각)', ' 지각').replace(' 행동', '').replace('AI 사용자 비율', 'AI 사용자 비율'); };
    var grid = '<table class="gd"><tr><th></th>' + outs.map(function (k) { return '<th><span>' + esc(short(k)) + '</span></th>'; }).join('') + '</tr>' + order.map(function (k, i) {
      return '<tr data-tab="' + i + '" class="' + (k === cur ? 'on' : '') + '"><td class="t">' + esc(d.byTrait[k].name.replace(' 여부', '').replace(' 유무', '')) + '</td>' + outs.map(function (o) {
        var c = d.grid[k][o]; return '<td class="' + (c.sigCluster ? 's' + c.sigCluster.length : '') + '" data-tip="' + esc(d.byTrait[k].name + ' × ' + om[o].name + ': 군집 보정 p ' + CH.p(c.pCluster)) + '">' + (c.sigCluster || '·') + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</table>';
    var names = t.groups.map(function (g) { return typeof g === 'string' ? g : g.name; });
    var tests = by(t.tests.filter(function (x) { return x.main; }), 'outcome');
    var rows = outs.map(function (o) {
      var x = tests[o], isPct = o === 'gate', min = isPct ? 50 : 2.5, max = isPct ? 100 : 4.5, fm = isPct ? CH.pct : CH.f2;
      var pos = function (v) { return Math.max(0, Math.min(100, (v - min) / (max - min) * 100)); };
      return '<div class="dr"><div class="lab">' + esc(om[o].name) + ' ' + CH.star(x.sigCluster) + '<em>' + esc(x.basis.replace(/\(.*\)/, '')) + '</em></div>' +
        '<div class="axl"><span class="e">' + (isPct ? '50%' : '2.5') + '</span><div class="ln">' + x.groups.map(function (g, i) {
          return g.mean == null ? '' : '<b style="left:' + pos(g.mean) + '%;background:' + GC[i] + '" data-tip="' + esc(om[o].name + ' — ' + g.name + ': ' + fm(g.mean) + ' (n=' + g.n + ')') + '"></b>';
        }).join('') + '</div><span class="e">' + (isPct ? '100%' : '4.5') + '</span></div>' +
        '<div class="vals">' + (function () { var shown = x.groups.map(function (g) { return fm(g.mean); }), cls = CH.hilo(shown, x.sigCluster); return x.groups.map(function (g, i) { return '<span class="' + cls[i] + '"><i style="background:' + GC[i] + '"></i>' + shown[i] + '</span>'; }).join(''); })() + '</div></div>';
    }).join('');
    var nAll = tests.gate.groups.map(function (g) { return g.n; });
    root.innerHTML = '<div class="m3d"><div class="lf"><h3>어디서 차이가 나는가 <span>행을 누르거나 ↑ ↓</span></h3>' + grid + '<div class="nt">' + SIGNOTE + ' (기업 군집 보정) · 점(·)은 유의한 차이 없음</div></div>' +
      '<div class="rt"><h3>' + esc(t.name) + '별 평균</h3>' + CH.legend(names.map(function (n, i) { return { name: n, color: GC[i], n: nAll[i] }; })) + rows + '</div></div>';
    ctx.foot('훈련생 984명 기준(행동 요인은 AI 사용자). 두 집단은 t 검정, 세 집단 이상은 분산분석, 결론은 기업 군집을 보정한 p. 한 시점의 조사이므로 연령 차이를 세대 차이로 단정하지 않음. 범례의 n은 전체 참여자 수.'.replace('984', ctx.D['mem-3a'].sample.nTrainees) + hiloNote(ctx));
  };

  /* 5-3-E 기업 특성별 영역 수준 */
  var OUT8 = [['gate', 'all'], ['U1', 'users'], ['U2', 'users'], ['U3', 'users'], ['U4', 'users'], ['U5', 'users'], ['C4M_noRev', 'all'], ['C6M_noRev', 'all']];
  R['mem-3e'] = function (root, ctx) {
    if (!need(root, ctx)) return;
    var d = ctx.D['mem-3e'].byTrait;
    root.innerHTML = '<div class="r3d m">' + ['region', 'industry', 'size'].map(function (k) {
      var t = d[k], pick = function (o) { return t.rows.filter(function (r) { return r.outcome === o[0] && r.basisKey === o[1]; })[0]; };
      var gate = pick(OUT8[0]);
      var gs = gate.groups.map(function (g) { return CH.pct(g.mean); }), gc = CH.hilo(gs, gate.sigCluster);
      var top = '<div class="gt"><span class="nm">AI 사용자 비율</span>' + gate.groups.map(function (g, i) { return '<span class="gv ' + gc[i] + '"><i style="background:' + GN[i] + '"></i>' + gs[i] + '</span>'; }).join('') + '<span class="sg0">' + CH.star(gate.sigCluster) + '</span></div>';
      var rows = OUT8.slice(1).map(function (o) { var r = pick(o); return { name: r.outcomeName.replace('(구성원 지각)', ' 지각'), groups: r.groups, sig: r.sigCluster }; });
      return panel(t, rows, { min: 1, max: 5, fmt: CH.f2, top: top, n: gate.groups.map(function (g) { return g.n; }) });
    }).join('') + '</div>';
    ctx.foot(esc(ctx.C.foot.mem) + ' 막대는 5점 척도 평균(1~5). ' + SIGNOTE + '(기업 군집 보정). 범례의 n은 전체 참여자 수. 금융업 소속은 산업 비교에서만 제외.' + hiloNote(ctx));
  };

  /* 구성원 문항 목록(행동 28 + 지각 10)을 표의 줄로 */
  function memItems(ctx, rows) {
    return rows.map(function (r) {
      var per = r.factorCode.charAt(0) !== 'U';
      return { code: r.code, text: clean(r.text), group: r.factorCode, ratio: r.code === 'U1-05',
        color: per ? (/^C4/.test(r.factorCode) ? CH.color('C4') : CH.color('C6')) : CH.color(r.factorCode) };
    });
  }
  var mfmt = function (v, it) { return v == null ? '—' : (it.ratio ? Math.round(v * 100) + '%' : CH.f2(v)); };
  var mdf = function (v, it) { return v == null ? '—' : (it.ratio ? CH.signed(v * 100, 0) : CH.signed(v, 2)); };

  /* 5-3-F 개인 특성별 문항 수준 */
  R['mem-3f'] = function (root, ctx) {
    if (!need(root, ctx)) return;
    var d = ctx.D['mem-3f'].byTrait, order = TRAIT_ORDER.filter(function (k) { return d[k]; });
    ctx.tabs(order.length);
    var cur = order[Math.min(ctx.tab, order.length - 1)], t = d[cur], items = memItems(ctx, t.rows), rows = by(t.rows, 'code');
    var hits = t.rows.filter(function (r) { return r.sigFdr; }).length, tname = t.name.replace(' 여부', '').replace(' 유무', '');
    var names = t.groups.map(function (g) { return typeof g === 'string' ? g : g.name; });
    var table = function (list) {
      var last = null;
      return '<table class="it f"><tr><th class="t">문항 (평균)</th>' + names.map(function (n) { return '<th>' + esc(CH.short(n)) + '</th>'; }).join('') + '<th></th></tr>' + list.map(function (it) {
        var r = rows[it.code], sep = it.group !== last ? 'sep' : ''; last = it.group;
        return '<tr class="' + sep + (r.sigFdr ? ' hitrow' : '') + '"><td class="t"><b style="background:' + it.color + '"></b>' + esc(it.text) + '</td>' + (function () { var shown = r.groups.map(function (g) { return mfmt(g.mean, it); }), cls = CH.hilo(shown, r.sigFdr); return shown.map(function (v, i) { return '<td class="' + cls[i] + '">' + v + '</td>'; }).join(''); })() + '<td class="st">' + CH.star(r.sigFdr) + '</td></tr>';
      }).join('') + '</table>';
    };
    var fl = ctx.D.meta.mem.factors.map(function (f) { return { name: f.name, color: CH.color(f.code) }; }).concat([{ name: '제도·풍토 지각', color: CH.color('C4') }, { name: 'AI 업무 정착 지각', color: CH.color('C6') }]);
    root.innerHTML = '<div class="r3e">' + tabsHtml(order.map(function (k) { return d[k].name.replace(' 여부', '').replace(' 유무', ''); }), order.indexOf(cur)) + '<div class="lgrow">' + CH.legend(fl) + '<div class="cap">' + esc(tname) + '에 따라 차이가 나는 문항: ' + t.rows.length + '문항 중 ' + hits + '문항</div></div>' +
      '<div class="twin"><div>' + table(items.slice(0, 20)) + '</div><div>' + table(items.slice(20)) + '</div></div></div>';
    ctx.foot('행동 28문항은 AI 사용자, 지각 10문항은 전체 참여자 기준. 색칠한 줄은 기업 군집 보정과 다중비교(FDR) 보정 뒤에도 유의한 문항(' + SIGNOTE + ').' + hiloNote(ctx));
  };

  /* 5-3-G 기업 특성별 문항 수준 */
  R['mem-3g'] = function (root, ctx) {
    if (!need(root, ctx)) return;
    var d = ctx.D['mem-3g'].byTrait, keys = ['region', 'industry', 'size'];
    ctx.tabs(2);
    var hit = function (r) { return r.q != null && r.q < 0.05; };
    var cnt = keys.map(function (k) { return d[k].rows.filter(hit).length; }), tot = d.region.rows.length;
    var traits = keys.map(function (k) { return { name: d[k].name, groups: d[k].groups, rows: by(d[k].rows, 'code') }; });
    var all = memItems(ctx, d.region.rows), beh = all.filter(function (x) { return x.group.charAt(0) === 'U'; }), per = all.filter(function (x) { return x.group.charAt(0) !== 'U'; });
    var o = { val: function (g) { return g.mean; }, fmt: mfmt, dfmt: mdf, hit: hit, head: '문항 (평균)' };
    var body = ctx.tab === 0 ? '<div class="twin"><div>' + itemTable(beh.slice(0, 14), traits, o) + '</div><div>' + itemTable(beh.slice(14), traits, o) + '</div></div>'
      : '<div class="twin one"><div>' + itemTable(per, traits, o) + '</div></div>';
    var cap = '<div class="cap">보정 뒤에도 남는 차이(' + tot + '문항 중): ' + keys.map(function (k, i) { return esc(d[k].name) + ' ' + cnt[i] + '문항'; }).join(' · ') + '</div>';
    root.innerHTML = '<div class="r3e"><div class="lgrow">' + tabsHtml(['행동 28문항', '(참고) 구성원 지각 10문항'], ctx.tab) + cap + '</div>' + body + '</div>';
    ctx.foot('행동 문항은 AI 사용자, 지각 문항은 전체 참여자 기준. 차이 = 앞 집단 − 뒤 집단. 색칠한 칸은 기업 군집 보정과 다중비교(FDR, ' + tot + '문항) 보정 뒤에도 유의한 차이(q<.05).' + hiloNote(ctx));
  };
})();
