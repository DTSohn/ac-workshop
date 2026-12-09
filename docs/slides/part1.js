/* =====================================================================
 * 진행자 화면 — 1부 발표 장 (한계 · 도구 3종 · 체크리스트 · 요인 구성 · 활용 방법)
 * 문구는 content.js 에서만 가져온다.
 * ===================================================================== */
(function () {
  var R = window.RENDER = window.RENDER || {};
  var COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];

  /* ---------------- 슬라이드 1: 기존 AI훈련 판정의 한계 ---------------- */
  R.limit = function (root, ctx) {
    var L = ctx.C.limit, esc = ctx.esc;
    var dimChip = function (k) { var d = L.dims[k]; return '<span class="dim ' + d.group + '">' + esc(d.name) + '</span>'; };
    var count = {}; L.items.forEach(function (it) { count[it.dim] = (count[it.dim] || 0) + 1; });
    var nLevel = L.items.filter(function (it) { return L.dims[it.dim].group === 'level'; }).length, nCond = L.items.length - nLevel;
    var sq = function (n, cls) { var s = ''; for (var i = 0; i < n; i++) s += '<i class="' + cls + '"></i>'; return s; };
    var rows = [['use', 'skill'], ['lead'], ['hr'], ['data'], ['task']].map(function (ks) {
      var n = ks.reduce(function (a, k) { return a + (count[k] || 0); }, 0), g = L.dims[ks[0]].group;
      var name = ks.length > 1 ? '활용·역량 수준' : L.dims[ks[0]].name;
      return '<div class="brow"><span class="lab">' + (g === 'level' ? '<b style="color:var(--accent)">' + esc(name) + '</b>' : esc(name)) + '</span><span class="sq">' + sq(n, g) + '<span class="num">' + n + '문항</span></span></div>';
    }).join('');
    root.innerHTML = '<div class="lim"><div>' +
      '<table class="tbl"><tr><th></th><th>' + esc(L.tableTitle) + '</th><th style="text-align:right">문항이 보는 차원</th></tr>' +
      L.items.map(function (it) { return '<tr class="' + L.dims[it.dim].group + '"><td class="n">' + it.n + '</td><td>' + esc(it.text) + '</td><td class="d">' + dimChip(it.dim) + '</td></tr>'; }).join('') + '</table>' +
      '<div class="method"><span class="mt">' + esc(L.method.title) + '</span>' +
      L.method.steps.map(function (s) { return '<span class="stp">' + esc(s) + '</span><span class="arr">→</span>'; }).join('') + '<span style="flex-basis:100%;height:0"></span><span class="mt" style="visibility:hidden">' + esc(L.method.title) + '</span>' +
      L.method.types.map(function (t) { return '<span class="ty' + (t.hi ? ' hi' : '') + '">' + esc(t.name) + '<b>' + esc(t.level) + '</b></span>'; }).join('') + '</div>' +
      '<div class="mnote">' + esc(L.method.note) + '</div></div>' +
      '<div><h3>' + esc(L.barTitle) + '</h3><div class="split"><span class="a">' + esc(L.barLevel) + ' ' + nLevel + '문항</span><span>' + esc(L.barCond) + ' ' + nCond + '문항</span></div>' +
      '<div class="sq">' + sq(nLevel, 'level') + sq(nCond, '') + '</div><div style="height:10px"></div>' + rows +
      '<div class="cases"><h3>' + esc(L.casesTitle) + '</h3>' + L.cases.map(function (c) {
        return '<div class="case"><span class="au">자동 판정 ' + esc(c.auto) + '</span><span class="ne">≠</span><span class="co"><b>AI 훈련코치의 서술</b>“' + esc(c.coach) + '”</span></div>';
      }).join('') + '</div></div>' +
      '<div class="closing">' + esc(L.closing) + '</div></div>';
    ctx.foot(esc(L.foot));
  };

  /* ---------------- 슬라이드 2: 도구 3종 개발 ---------------- */
  R.tools = function (root, ctx) {
    var T = ctx.C.tools, esc = ctx.esc;
    root.innerHTML = '<div class="tools"><div class="cards">' + T.cards.map(function (c, i) {
      return '<div class="tc"><div class="no">도구 ' + (i + 1) + '</div><h3>' + esc(c.name) + '</h3><div class="of">' + (c.official ? '공식 명칭: ' + esc(c.official) : '') + '</div>' +
        '<div class="q">“' + esc(c.q) + '”</div><div class="tg">' + c.tags.map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join('') + '</div></div>';
    }).join('') + '</div><div class="flow"><h4>' + esc(T.flowTitle) + '</h4><div class="steps">' + T.flow.map(function (s, i) {
      return '<div class="st' + (i === T.flow.length - 1 ? ' last' : '') + '"><div class="hd"><i>' + s.n + '</i><b>' + esc(s.name) + '</b></div><div class="wn">' + esc(s.when) + '</div><div class="wt">' + esc(s.what) + '</div></div>';
    }).join('') + '</div><div class="panel">' + esc(T.panel) + '</div></div></div>';
  };

  /* ---------------- 슬라이드 3: 체크리스트 (여섯 문항 전문을 한 장에. 행 = 업무의 경계, 열 = AI 활용 방식) ---------------- */
  R.chk = function (root, ctx) {
    var K = ctx.C.chk, esc = ctx.esc;
    var cell = function (q) {
      return '<div class="qc"><div class="hd"><span class="no">' + q.no + '</span><b>' + esc(q.type) + '</b></div>' +
        '<div class="stem">' + esc(q.stem) + '</div>' + (q.cue ? '<div class="cue">' + esc(q.cue) + '</div>' : '') +
        '<ul>' + q.opts.map(function (o) { return '<li><i></i><span>' + esc(o) + '</span></li>'; }).join('') +
        '<li class="sub"><i></i><span>' + esc(q.other) + '</span><i></i><span>' + esc(K.none) + '</span></li></ul></div>';
    };
    root.innerHTML = '<div class="chk6"><div class="grid"><div class="corner"><span class="c">' + esc(K.axisCol) + ' →</span><span class="r">' + esc(K.axisRow) + ' ↓</span></div>' +
      K.cols.map(function (c) { return '<div class="ch">' + esc(c) + '</div>'; }).join('') +
      K.rows.map(function (r) {
        return '<div class="rh"><b>' + esc(r.name) + '</b><span>' + esc(r.sub) + '</span></div>' + K.questions.filter(function (q) { return q.page === r.page; }).map(cell).join('');
      }).join('') + '</div><div class="useline">' + esc(K.useLine) + '</div></div>';
    ctx.foot(esc(K.foot));
  };

  /* ---------------- 요인 표 (4-1 기업 도구 · 5-1 구성원 도구): 이름 – 정의 – 문항 전문. 요인마다 다른 바탕색 ---------------- */
  function facTable(root, ctx, list, items, key, cols, cls) {
    var esc = ctx.esc, hl = ctx.hl;
    root.innerHTML = '<div class="ft ' + cls + '"><table><thead><tr>' + cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      list.map(function (f, i) {
        var its = items.filter(function (x) { return x[key] === f.code; });
        return its.map(function (x, j) {
          return '<tr class="a' + (i + 1) + (j === 0 ? ' first' : '') + '">' +
            (j === 0 ? '<td class="nm" rowspan="' + its.length + '">' + esc(f.name) + '<span>' + its.length + '문항</span></td><td class="df" rowspan="' + its.length + '">' + hl(f.def) + '</td>' : '') +
            '<td class="it">' + esc(x.fullText || x.text) + '</td></tr>';
        }).join('');
      }).join('') + '</tbody></table></div>';
  }
  var noData = function (root) { root.innerHTML = '<div class="wait" style="font-size:28px">data.js 가 없습니다. tools/make_data.py 를 먼저 실행해 주세요.</div>'; };
  R['org-1'] = function (root, ctx) {
    if (!ctx.D) return noData(root);
    var items = ctx.D.meta.org.items;
    facTable(root, ctx, ctx.C.orgAreas, items, 'areaCode', ctx.C.org1.cols, 'org');
    ctx.foot(esc0(ctx.C.org1.foot.replace('{n}', items.length)));
  };
  R['mem-1'] = function (root, ctx) {
    if (!ctx.D) return noData(root);
    facTable(root, ctx, ctx.C.memFactors, ctx.D.meta.mem.items, 'factorCode', ctx.C.mem1.cols, 'mem');
    ctx.foot(esc0(ctx.C.mem1.foot));
  };
  function esc0(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------------- 슬라이드 4-2: 기업 도구의 활용 방법 ---------------- */
  R['org-2'] = function (root, ctx) {
    var U = ctx.C.org2, esc = ctx.esc, areas = {}, color = {};
    ctx.C.orgAreas.forEach(function (a, i) { areas[a.key] = a; color[a.key] = COLORS[i]; });
    ctx.tabs(U.order.length);
    root.innerHTML = '<div class="use"><div class="main"><h3>' + esc(U.mainTitle) + '</h3><div class="sb">' + esc(U.mainSub) + ' · 보기 셋 중 하나를 고름</div>' +
      '<div class="stages" id="stg"></div></div>' +
      '<div class="sub"><h3>' + esc(U.subTitle) + '</h3><div class="sb">' + esc(U.subSub) + '</div><div class="rows" id="rows"></div>' +
      '<div class="notes">' + esc(U.orderNote) + '<br>' + esc(U.lowNote) + '</div></div></div>';
    function draw() {
      var sel = U.order[Math.min(ctx.tab, U.order.length - 1)];
      var stage = U.stages.filter(function (s) { return s.areas.indexOf(sel) >= 0; })[0];
      root.querySelector('#stg').innerHTML = U.stages.map(function (s) {
        return '<div class="sg' + (s === stage ? ' on' : '') + '" data-stage="' + s.key + '"><div class="nm">' + esc(s.name) + '<span class="chip">먼저 볼 영역: ' + s.areas.map(function (k) { return esc(areas[k].name); }).join(', ') + '</span></div>' +
          '<div class="q">“' + esc(s.q) + '”</div><div class="tr">→ ' + esc(s.train) + '</div></div>';
      }).join('');
      root.querySelector('#rows').innerHTML = U.order.map(function (k, i) {
        var a = areas[k], ad = U.advice[k], st = U.stages.filter(function (s) { return s.areas.indexOf(k) >= 0; })[0];
        return '<div class="ar' + (k === sel ? ' on' : '') + (st === stage ? ' stg' : '') + '" style="--c:' + color[k] + '" data-tab="' + i + '"><div class="hd"><span class="o">' + (i + 1) + '</span><span>' + esc(a.name) + '</span><span class="chip">' + esc(st.name) + ' 단계에서 먼저 확인</span></div>' +
          '<div class="bd"><div><div class="k">' + esc(U.colCoach) + '</div><div class="v">' + esc(ad.coach) + '</div></div><div><div class="k">' + esc(U.colFirm) + '</div><div class="v">' + esc(ad.firm) + '</div></div>' + '</div></div>';
      }).join('');
    }
    root.addEventListener('click', function (e) {
      var s = e.target.closest('[data-stage]'); if (!s) return;
      var st = U.stages.filter(function (x) { return x.key === s.dataset.stage; })[0];
      ctx.setTab(U.order.indexOf(st.areas[0]));
    });
    draw();
    ctx.foot(esc(U.foot));
    return { onTab: draw };
  };

  /* ---------------- 슬라이드 5-2: 구성원 도구의 활용 방법 ---------------- */
  R['mem-2'] = function (root, ctx) {
    var M = ctx.C.mem2, esc = ctx.esc, s = M.steps;
    var bx = function (x) { return '<div class="bx ' + x.kind + '"><b>' + esc(x.name) + '</b><span>' + esc(x.sub) + '</span></div>'; };
    root.innerHTML = '<div class="gap"><span class="tagnote">' + esc(M.tag) + '</span><div class="line">' + bx(s[0]) + '<div class="aw">→</div>' + bx(s[1]) + '<div class="aw">→</div>' + bx(s[2]) + '</div>' +
      '<div class="brk"><div class="b"></div></div><div class="gp"><b>' + esc(M.gap) + '</b><span>' + esc(M.gapSub) + '</span></div><div class="msg">' + esc(M.message) + '</div></div>';
  };
})();
