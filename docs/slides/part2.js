/* =====================================================================
 * 진행자 화면 — 표지·마무리와 2부(입력 장, AI 유형 결과, 난관별 결과, 4점 척도 집계)
 * 장을 그리는 함수는 (root, ctx) 를 받는다. ctx 는 presenter.html 이 만든다.
 * ===================================================================== */
(function () {
  var K = window.RENDER_KIND = window.RENDER_KIND || {};
  var TIMEOUT = 90000;   // 정리 결과를 기다리는 한도(90초). 넘으면 원문을 그대로 보여 준다

  function uniq(rows) { var s = {}; rows.forEach(function (r) { s[r.nick] = 1; }); return Object.keys(s).length; }
  function cmHtml(ctx, c) {
    return '<div class="cm"><span class="nk">' + ctx.esc(c.nick) + '</span>' +
      (c.meta && c.meta.otherTopic ? '<span class="otp">[' + ctx.esc(c.meta.otherTopic) + ']</span>' : '') + ctx.esc(c.text) + '</div>';
  }

  /* 쪽 나누기: host 안에 cols 개의 단을 두고, 넘치지 않게 항목을 채운다. 반환: { pages, show(p) } */
  function pager(host, items, cols) {
    host.innerHTML = '';
    host.style.display = 'grid'; host.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)'; host.style.columnGap = '30px'; host.style.columnCount = 'auto';
    var colEls = [];
    for (var i = 0; i < cols; i++) { var d = document.createElement('div'); d.style.cssText = 'min-height:0;height:100%;overflow:hidden'; host.appendChild(d); colEls.push(d); }
    var pages = [[]], ci = 0;
    colEls.forEach(function (c) { c.innerHTML = ''; });
    var cur = []; for (i = 0; i < cols; i++) cur.push([]);
    items.forEach(function (html) {
      for (;;) {
        var col = colEls[ci], tmp = document.createElement('div'); tmp.innerHTML = html; var node = tmp.firstChild;
        col.appendChild(node);
        if (col.scrollHeight > col.clientHeight + 1 && col.childNodes.length > 1) {
          col.removeChild(node); ci++;
          if (ci >= cols) { pages[pages.length - 1] = cur; pages.push([]); cur = []; for (var j = 0; j < cols; j++) cur.push([]); colEls.forEach(function (c) { c.innerHTML = ''; }); ci = 0; }
          continue;
        }
        cur[ci].push(html); break;
      }
    });
    pages[pages.length - 1] = cur;
    return {
      pages: pages.length,
      show: function (p) { p = Math.max(0, Math.min(pages.length - 1, p)); colEls.forEach(function (c, k) { c.innerHTML = (pages[p][k] || []).join(''); }); return p; }
    };
  }

  /* 카드 안의 의견 목록이 넘치면 뒤쪽을 접고 "+n건" 을 단다 */
  function clampLists(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.area'), function (a) {
      var al = a.querySelector('.al'), more = a.querySelector('.more'); if (!al) return;
      var hidden = 0, kids = al.children;
      for (var i = 0; i < kids.length; i++) {
        if (kids[i].offsetTop + kids[i].offsetHeight > al.clientHeight + 2 && i > 0) { kids[i].style.display = 'none'; hidden++; }
      }
      if (more) { more.style.display = hidden ? '' : 'none'; more.textContent = '+' + hidden + '건 더 보기'; }
    });
  }
  function gridCols(n) { return n <= 4 ? n : Math.ceil(n / 2); }

  /* 난관 유형 목록을 확보한다: 확정본(topics/D) → 없으면 AI 결과 → 그것도 없으면 예시 6개 */
  function topicsFromAreas(areas) {
    var list = [];
    (areas || []).forEach(function (a, i) { if (a.name !== '기타') list.push({ id: a.tid || ('t' + (i + 1)), name: a.name, summary: a.summary || '' }); });
    return list;
  }
  function ensureTopics(ctx, cb) {
    var made = false;
    ctx.sub(ctx.store.watchDoc('topics', 'D', function (t) {
      if (t && t.list && t.list.length) { cb(t.list, t.source); return; }
      if (made) return; made = true;
      var un = ctx.store.watchDoc('structured', 'D', function (st) {
        setTimeout(function () { try { un(); } catch (e) {} }, 0);
        var list = st && st.status === 'done' ? topicsFromAreas(st.areas) : [];
        if (list.length) ctx.store.setDoc('topics', 'D', { list: list, source: 'ai', reqId: st.reqId || '' });
        else ctx.store.setDoc('topics', 'D', { list: ctx.C.corners.D.exampleTopics.map(function (x, i) { return { id: 't' + (i + 1), name: x.name, summary: x.summary }; }), source: 'examples', reqId: '' });
      });
    }));
  }

  /* ---------------- 표지 · 마무리 ---------------- */
  K.cover = function (root, ctx) {
    var u = ctx.joinUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
    root.innerHTML = '<div class="cover"><div class="qrbig" id="qrCover"></div><div><h2>' + (window.APP_TITLE_LINES || [window.APP_TITLE]).map(ctx.esc).join('<br>') + '</h2>' +
      '<div class="how">휴대폰 카메라로 QR을 찍거나 주소를 입력해 주세요</div><div class="u">' + ctx.esc(u) + '</div>' +
      '<div class="sub">닉네임을 입력하고 입장하면 발표에 따라 화면이 자동으로 바뀝니다. QR은 모든 화면의 오른쪽에 계속 떠 있습니다.</div></div></div>';
    ctx.makeQR(root.querySelector('#qrCover'), 440);
  };
  K.end = function (root, ctx) {
    root.innerHTML = '<div class="endwrap"><div class="msg">' + ctx.esc(ctx.C.thanks) + '</div><div class="nums">' +
      '<div class="num"><b id="eD">0</b><span>현장 난관 의견(건)</span></div><div class="num"><b id="eS">0</b><span>전략·지원방안 의견(건)</span></div>' +
      '<div class="num"><b id="eT">0</b><span>유형 구분 응답(명)</span></div><div class="num"><b id="eY">0</b><span>청년코치 역할 의견(건)</span></div></div></div>';
    var set = function (id, n) { var e = root.querySelector('#' + id); if (e) e.textContent = n; };
    ctx.sub(ctx.store.watchComments('D', function (r) { set('eD', r.length); }));
    ctx.sub(ctx.store.watchComments('S', function (r) { set('eS', r.length); }));
    ctx.sub(ctx.store.watchVotes(function (r) { set('eT', r.length); }));
    ctx.sub(ctx.store.watchComments('Y', function (r) { set('eY', r.length); }));
  };

  /* ---------------- 입력 장 ---------------- */
  K.ask = function (root, ctx) {
    var item = ctx.slide.item, Q = ctx.C.corners[item], esc = ctx.esc;
    var live = '<div class="live" id="live"><h4>들어오는 의견 (L 키로 닫기)</h4><div id="liveList"></div></div>';
    if (item === 'D') {
      root.innerHTML = '<div class="ask"><div class="exlabel">이런 난관이 있을 수 있습니다 (예시)</div><div class="exgrid">' +
        Q.examples.map(function (t, i) { return '<div class="ex"><span class="no">' + (i + 1) + '</span><span>' + esc(t) + '</span></div>'; }).join('') +
        '</div><div class="hint">' + esc(Q.hint) + '</div>' + live + '</div>';
    } else if (item === 'Y') {
      root.innerHTML = '<div class="ask"><div class="lead">' + esc(Q.intro) + '</div><div class="exlabel" style="margin-top:14px">생각의 실마리</div><div class="cues">' +
        Q.cues.map(function (t) { return '<div class="cue">' + esc(t) + '</div>'; }).join('') + '</div>' +
        '<div class="bignum"><b id="bn">0</b><span>건의 의견이 들어왔습니다</span></div><div class="hint">' + esc(Q.hint) + '</div>' + live + '</div>';
    } else if (item === 'S') {
      root.innerHTML = '<div class="ask"><div class="exlabel">앞에서 정리한 난관 유형</div><div class="topicgrid" id="tg"></div><div class="hint">' + esc(Q.hint) + '</div>' + live + '</div>';
    } else if (item === 'T') {
      root.innerHTML = '<div class="ask"><div class="typegrid">' + Q.types.map(function (t) {
        return '<div class="ty"><h3>' + esc(t.name) + '</h3><div><div class="k">이런 기업</div><div class="firm">' + esc(t.firm) + '</div></div><div><div class="k">연계 훈련</div><div class="train">' + esc(t.train) + '</div></div></div>';
      }).join('') + '</div><div class="hint">휴대폰에서 네 가지 중 하나를 골라 주세요. 화면이 열려 있는 동안 바꿀 수 있습니다.</div></div>';
    }
    var rows = [], topics = [];
    function drawLive() {
      var el = root.querySelector('#liveList'); if (!el) return;
      el.innerHTML = rows.slice(-14).reverse().map(function (c) { return '<div class="it"><span class="nk">' + esc(c.nick) + '</span>' + esc(c.text) + '</div>'; }).join('') || '<div class="muted">아직 없습니다</div>';
    }
    function drawTopics() {
      var tg = root.querySelector('#tg'); if (!tg) return;
      tg.className = 'topicgrid' + (topics.length <= 4 ? ' n4' : '');
      tg.innerHTML = topics.map(function (t) {
        var a = rows.filter(function (c) { return c.meta.topic === t.id && c.meta.kind === 'strategy'; }).length;
        var b = rows.filter(function (c) { return c.meta.topic === t.id && c.meta.kind === 'support'; }).length;
        return '<div class="tp"><h3>' + esc(t.name) + '</h3><div class="sm">' + esc(t.summary) + '</div><div class="ct"><span>전략 <b>' + a + '</b>건</span><span>지원방안 <b>' + b + '</b>건</span></div></div>';
      }).join('');
    }
    if (item === 'T') {
      ctx.sub(ctx.store.watchVotes(function (v) { ctx.rail('open', '<div class="n">응답 <b>' + v.length + '</b>명</div>'); }));
      ctx.rail('open', '<div class="n">응답 <b>0</b>명</div>');
      return;
    }
    if (item === 'S') ensureTopics(ctx, function (list) { topics = list; drawTopics(); });
    ctx.sub(ctx.store.watchComments(item, function (r) {
      rows = r;
      if (item === 'S') {
        var a = r.filter(function (c) { return c.meta.kind === 'strategy'; }).length, b = r.filter(function (c) { return c.meta.kind === 'support'; }).length;
        ctx.rail('open', '<div class="n">전략 <b>' + a + '</b>건<br>지원방안 <b>' + b + '</b>건<br>작성자 ' + uniq(r) + '명</div>');
        drawTopics();
      } else {
        ctx.rail('open', '<div class="n">의견 <b>' + r.length + '</b>건<br>작성자 ' + uniq(r) + '명</div>');
        var bn = root.querySelector('#bn'); if (bn) bn.textContent = r.length;
      }
      drawLive();
    }));
    ctx.onKey(function (k) { if (k === 'l' || k === 'L' || k === 'ㅣ') { root.querySelector('#live').classList.toggle('on'); drawLive(); return true; } return false; });
  };

  /* ---------------- AI 유형 결과 (난관 D · 청년코치 역할 Y) ---------------- */
  K.cluster = function (root, ctx) {
    var item = ctx.slide.item, Q = ctx.C.corners[item], esc = ctx.esc, isD = item === 'D';
    root.innerHTML = '<div class="res"><div class="bar"><button class="btn" id="btnRe">다시 정리 (R)</button><button class="btn" id="btnRaw">원문 그대로 보기 (O)</button>' +
      (isD ? '<button class="btn" id="btnEdit">유형 손보기</button><button class="btn primary" id="btnConfirm">유형 확정</button>' : '') +
      '<span class="st" id="st"></span><span class="sp"></span><span class="muted" id="pg"></span></div><div class="areas" id="areas"></div></div>';
    var $ = function (id) { return root.querySelector('#' + id); };
    var comments = null, st, loadedSt = false, topics, loadedTp = !isD, called = false, showRaw = false, edit = false, zoom = -1, zoomPager = null, zoomPage = 0;
    var work = null, workReq = null, dirty = false, timer = null, rawPager = null, rawPage = 0, enterAt = Date.now();

    function byId() { var m = {}; (comments || []).forEach(function (c) { m[c.id] = c; }); return m; }
    function buildWork() {
      // 저장된 결과(st.areas) → 화면용 유형 목록. 없는 번호는 버리고, 빠진 의견은 '기타'로
      var m = byId(), used = {}, areas = [], etc = [];
      (st.areas || []).forEach(function (a, i) {
        var ids = (a.ids || []).filter(function (id) { if (m[id] && !used[id]) { used[id] = 1; return true; } return false; });
        if (a.name === '기타') { etc = etc.concat(ids); return; }
        areas.push({ tid: 't' + (i + 1), name: a.name, summary: a.summary || '', ids: ids });
      });
      comments.forEach(function (c) { if (!used[c.id]) etc.push(c.id); });
      // 확정본이 같은 정리 결과에서 나온 것이면 그 이름·순서·삭제를 따른다
      if (isD && topics && topics.reqId && topics.reqId === st.reqId && topics.list) {
        var map = {}; areas.forEach(function (a) { map[a.tid] = a; });
        var kept = [];
        topics.list.forEach(function (t) { var a = map[t.id]; if (a) { a.name = t.name; a.summary = t.summary; kept.push(a); delete map[t.id]; } });
        Object.keys(map).forEach(function (k) { etc = etc.concat(map[k].ids); });
        areas = kept;
      }
      areas = areas.filter(function (a) { return a.ids.length || (isD && edit); });
      if (etc.length) areas.push({ tid: 'etc', name: '기타', summary: '', ids: etc, etc: true });
      work = areas; workReq = st.reqId; dirty = false;
    }
    function setSt(html, err) { var e = $('st'); if (e) { e.className = 'st' + (err ? ' err' : ''); e.innerHTML = html; } }
    function call() {
      if (!comments || !comments.length) return;
      called = true; work = null;
      ctx.cluster({ doc: item, kind: 'cluster', question: Q.question, min: Q.clusterMin, max: Q.clusterMax,
        comments: comments.map(function (c) { return { id: c.id, text: c.text }; }) });
    }
    function confirmTopics(source) {
      if (!isD || !work) return Promise.resolve();
      var list = work.filter(function (a) { return !a.etc; }).map(function (a) { return { id: a.tid, name: a.name, summary: a.summary }; });
      if (!list.length) return Promise.resolve();
      dirty = false;
      return ctx.store.setDoc('topics', 'D', { list: list, source: source, reqId: workReq || '', confirmedAt: Date.now() });
    }
    function drawRaw() {
      var host = $('areas'); host.className = 'areas'; host.style.gridTemplateColumns = '';
      rawPager = pager(host, comments.map(function (c) { return cmHtml(ctx, c).replace('class="cm"', 'class="cm" style="font-size:21px;line-height:1.38;padding:8px 0;border-top:1px solid #e7e7e7"'); }), 3);
      rawPage = rawPager.show(rawPage);
      $('pg').textContent = rawPager.pages > 1 ? '원문 ' + (rawPage + 1) + ' / ' + rawPager.pages + '쪽 (↑ ↓)' : '원문 ' + comments.length + '건';
    }
    function draw() {
      clearTimeout(timer);
      if (!comments || !loadedSt || !loadedTp) return;
      var host = $('areas'); $('pg').textContent = '';
      ctx.rail('closed', '<div class="n">의견 <b>' + comments.length + '</b>건<br>작성자 ' + uniq(comments) + '명</div>');
      $('btnRaw').textContent = showRaw ? '정리 결과 보기 (O)' : '원문 그대로 보기 (O)';
      if (!comments.length) { host.className = 'areas'; host.style.display = 'block'; host.innerHTML = '<div class="wait">받은 의견이 없습니다.</div>'; setSt(''); return; }
      if (!called && (!st || (st.status === 'done' && st.n !== comments.length))) { call(); return; }
      if (st && st.status === 'pending') {
        var age = Date.now() - Math.max(enterAt, st.at && st.at.toDate ? st.at.toDate().getTime() : 0);
        if (age < TIMEOUT && !showRaw) {
          host.className = 'areas'; host.style.display = 'block'; host.innerHTML = '<div class="wait"><span><span class="spinner"></span>의견 ' + comments.length + '건을 정리하고 있습니다</span></div>'; setSt('');
          timer = setTimeout(draw, TIMEOUT - age + 200); return;
        }
        setSt('정리 결과가 아직 오지 않았습니다. 원문을 그대로 보여 줍니다. [다시 정리]로 다시 시도할 수 있습니다.', true);
        drawRaw(); return;
      }
      if (st && st.status === 'error') { setSt('정리 실패 — 원문을 그대로 보여 줍니다. (' + esc(st.message || '') + ')', true); drawRaw(); return; }
      if (!st) { drawRaw(); return; }
      if (!work || workReq !== st.reqId) buildWork();
      if (showRaw) { setSt(''); drawRaw(); return; }
      setSt((isD ? (topics && topics.reqId === st.reqId && topics.source === 'manual' ? '유형 확정됨 · ' : (dirty ? '고친 내용이 아직 확정되지 않았습니다 · ' : '')) : '') +
        '정리: ' + esc(st.model || '') + (st.at && st.at.toDate ? ' · ' + st.at.toDate().toLocaleTimeString('ko-KR') : ''));
      var m = byId(), n = work.length;
      host.className = 'areas'; host.style.gridTemplateColumns = 'repeat(' + gridCols(n) + ',minmax(0,1fr))'; host.style.gridAutoRows = 'minmax(0,1fr)'; host.style.display = 'grid';
      host.innerHTML = work.map(function (a, i) {
        var tools = (isD && edit && !a.etc) ? '<div class="tools"><button data-act="ren" data-i="' + i + '">이름 고치기</button><button data-act="up" data-i="' + i + '">◀</button><button data-act="dn" data-i="' + i + '">▶</button><button data-act="del" data-i="' + i + '">지우기</button></div>' : '';
        return '<div class="area' + (a.etc ? ' etc' : '') + '"><div class="ah" data-zoom="' + i + '"><div class="nm"><span class="nmt">' + esc(a.name) + '</span><span class="c">' + a.ids.length + '건</span></div>' +
          (a.summary ? '<div class="sm">' + esc(a.summary) + '</div>' : '') + tools + '</div>' +
          '<div class="al">' + a.ids.map(function (id) { return cmHtml(ctx, m[id]); }).join('') + '</div><div class="more" data-zoom="' + i + '" style="display:none"></div></div>';
      }).join('');
      clampLists(host);
      if (zoom >= 0 && work[zoom]) drawZoom();
    }
    function drawZoom() {
      var a = work[zoom], m = byId(), z = root.querySelector('.zoom');
      if (!z) { z = document.createElement('div'); z.className = 'zoom'; root.querySelector('.res').style.position = 'relative'; root.querySelector('.res').appendChild(z); }
      z.innerHTML = '<div class="zh"><div class="t"><div class="nm">' + esc(a.name) + ' <span class="muted" style="font-size:22px;font-weight:600">' + a.ids.length + '건</span></div><div class="sm">' + esc(a.summary) + '</div></div><button class="btn" id="zClose">닫기 (Esc)</button></div><div class="zl" id="zl"></div><div class="zf"><span id="zpg"></span><span>↑ ↓ 쪽 넘김</span></div>';
      zoomPager = pager(z.querySelector('#zl'), a.ids.map(function (id) { return cmHtml(ctx, m[id]); }), 2);
      zoomPage = zoomPager.show(zoomPage);
      z.querySelector('#zpg').textContent = (zoomPage + 1) + ' / ' + zoomPager.pages + '쪽';
      z.querySelector('#zClose').onclick = closeZoom;
    }
    function closeZoom() { zoom = -1; zoomPage = 0; var z = root.querySelector('.zoom'); if (z) z.remove(); }

    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (b && work) {
        var i = +b.dataset.i, a = work[i], act = b.dataset.act; e.stopPropagation();
        if (act === 'ren') {
          var nm = b.closest('.ah').querySelector('.nm'); nm.innerHTML = '<input maxlength="24" value="' + esc(a.name) + '">';
          var inp = nm.querySelector('input'); inp.focus(); inp.select();
          var done = function () { var v = inp.value.trim(); if (v && v !== a.name) { a.name = v; dirty = true; } draw(); };
          inp.onkeydown = function (ev) { if (ev.key === 'Enter') done(); else if (ev.key === 'Escape') draw(); ev.stopPropagation(); }; inp.onblur = done; inp.onclick = function (ev) { ev.stopPropagation(); };
          return;
        }
        var last = work.length - 1 - (work[work.length - 1].etc ? 1 : 0);
        if (act === 'up' && i > 0) { work[i] = work[i - 1]; work[i - 1] = a; dirty = true; }
        else if (act === 'dn' && i < last) { work[i] = work[i + 1]; work[i + 1] = a; dirty = true; }
        else if (act === 'del') {
          var etc = work[work.length - 1]; if (!etc.etc) { etc = { tid: 'etc', name: '기타', summary: '', ids: [], etc: true }; work.push(etc); }
          etc.ids = etc.ids.concat(a.ids); work.splice(i, 1); dirty = true;
        }
        draw(); return;
      }
      var z = e.target.closest('[data-zoom]');
      if (z && work && !e.target.closest('input')) { zoom = +z.dataset.zoom; zoomPage = 0; drawZoom(); }
    });
    $('btnRe').onclick = function () { if (comments && comments.length) { showRaw = false; closeZoom(); enterAt = Date.now(); call(); } };
    $('btnRaw').onclick = function () { showRaw = !showRaw; rawPage = 0; closeZoom(); draw(); };
    if (isD) {
      $('btnEdit').onclick = function () { edit = !edit; $('btnEdit').textContent = edit ? '손보기 끝' : '유형 손보기'; draw(); };
      $('btnConfirm').onclick = function () { confirmTopics('manual').then(function () { ctx.toast('유형을 확정했습니다. 다음 장의 보기가 됩니다.'); }); };
    }
    ctx.onKey(function (k) {
      if (zoom >= 0) {
        if (k === 'Escape') { closeZoom(); return true; }
        if (k === 'ArrowDown' || k === 'ArrowUp') { zoomPage = zoomPager.show(zoomPage + (k === 'ArrowDown' ? 1 : -1)); root.querySelector('#zpg').textContent = (zoomPage + 1) + ' / ' + zoomPager.pages + '쪽'; return true; }
      } else if (rawPager && (showRaw || !work) && (k === 'ArrowDown' || k === 'ArrowUp')) { rawPage += (k === 'ArrowDown' ? 1 : -1); draw(); return true; }
      if (k === 'r' || k === 'R' || k === 'ㄱ') { $('btnRe').click(); return true; }
      if (k === 'o' || k === 'O' || k === 'ㅐ') { $('btnRaw').click(); return true; }
      return false;
    });
    ctx.sub(ctx.store.watchComments(item, function (r) { comments = r; draw(); }));
    ctx.sub(ctx.store.watchDoc('structured', item, function (d) { st = d; loadedSt = true; draw(); }));
    if (isD) ctx.sub(ctx.store.watchDoc('topics', 'D', function (t) { topics = t; loadedTp = true; if (work && !dirty) work = null; draw(); }));
    // 확정 단추를 누르지 않고 다음 장으로 가면 화면에 보이던 결과가 그대로 확정된다
    ctx.sub(function () { clearTimeout(timer); if (isD && work && st && st.status === 'done' && (dirty || !topics || topics.reqId !== st.reqId)) confirmTopics(dirty ? 'manual' : 'ai'); });
  };

  /* ---------------- 난관별 전략·지원방안 결과 (S) ---------------- */
  K.cluster2 = function (root, ctx) {
    var Q = ctx.C.corners.S, esc = ctx.esc;
    root.innerHTML = '<div class="res"><div class="tabs" id="tabs"></div><div class="topicline" id="tl"></div><div class="two" id="two"></div></div>';
    var $ = function (id) { return root.querySelector('#' + id); };
    var topics = null, comments = null, docs = {}, watching = {}, called = {}, order = [], timer = null, enterAt = Date.now();
    function group(tid) { return comments.filter(function (c) { return c.meta.topic === tid; }); }
    function call(t, rows) {
      called[t.id] = true;
      ctx.cluster({ doc: 'S__' + t.id, kind: 'cluster2', question: Q.question, topic: { name: t.name, summary: t.summary }, min: 1, max: 4,
        comments: rows.map(function (c) { return { id: c.id, text: c.text, kind: c.meta.kind }; }) });
    }
    function colHtml(kind, rows, st, pending) {
      var f = Q.fields.filter(function (x) { return x.kind === kind; })[0], mine = rows.filter(function (c) { return c.meta.kind === kind; });
      var m = {}; mine.forEach(function (c) { m[c.id] = c; });
      var head = '<div class="colh ' + (kind === 'strategy' ? 'st' : 'su') + '"><span>' + esc(f.short) + '</span><span>' + mine.length + '건</span></div>', body;
      if (!mine.length) body = '<div class="muted" style="padding:14px;font-size:22px">받은 의견이 없습니다.</div>';
      else if (pending) body = '<div class="wait" style="font-size:28px"><span><span class="spinner"></span>정리하고 있습니다</span></div>';
      else {
        var areas = null;
        if (st && st.status === 'done' && st[kind]) {
          var used = {}; areas = [];
          st[kind].forEach(function (a) { var ids = (a.ids || []).filter(function (id) { if (m[id] && !used[id]) { used[id] = 1; return true; } return false; }); if (ids.length) areas.push({ name: a.name, summary: a.summary || '', ids: ids }); });
          var rest = mine.filter(function (c) { return !used[c.id]; }).map(function (c) { return c.id; });
          if (rest.length) areas.push({ name: '기타', summary: '', ids: rest, etc: true });
        }
        if (!areas || !areas.length) areas = [{ name: '의견 원문', summary: '', ids: mine.map(function (c) { return c.id; }), etc: true }];
        var cols = areas.length >= 3 ? 2 : 1;
        body = '<div class="areas" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))">' + areas.map(function (a) {
          return '<div class="area' + (a.etc ? ' etc' : '') + '"><div class="ah" style="cursor:default"><div class="nm"><span>' + esc(a.name) + '</span><span class="c">' + a.ids.length + '건</span></div>' + (a.summary ? '<div class="sm">' + esc(a.summary) + '</div>' : '') + '</div>' +
            '<div class="al">' + a.ids.map(function (id) { return cmHtml(ctx, m[id]); }).join('') + '</div><div class="more" style="display:none;cursor:default"></div></div>';
        }).join('') + '</div>';
      }
      return '<div class="col">' + head + body + '</div>';
    }
    function draw() {
      clearTimeout(timer);
      if (!topics || !comments) return;
      var a = comments.filter(function (c) { return c.meta.kind === 'strategy'; }).length, b = comments.length - a;
      ctx.rail('closed', '<div class="n">전략 <b>' + a + '</b>건<br>지원방안 <b>' + b + '</b>건</div>');
      var all = topics.map(function (t) { return { t: t, rows: group(t.id) }; });
      var known = {}; topics.forEach(function (t) { known[t.id] = 1; });
      var other = comments.filter(function (c) { return !known[c.meta.topic]; });
      all.sort(function (x, y) { return y.rows.length - x.rows.length; });
      if (other.length) all.push({ t: { id: 'other', name: Q.otherTitle, summary: '참가자가 직접 적은 난관' }, rows: other });
      order = all; ctx.tabs(all.length);
      if (!comments.length) { $('tabs').innerHTML = ''; $('tl').textContent = ''; $('two').innerHTML = '<div class="wait" style="grid-column:1/3">받은 의견이 없습니다.</div>'; return; }
      // 의견이 5건 이상인 난관만 정리 호출. 저장된 결과가 없거나 의견 수가 달라졌으면 다시 부른다
      all.forEach(function (x) {
        var id = x.t.id; if (id === 'other' || x.rows.length < Q.minForCluster) return;
        if (!watching[id]) { watching[id] = true; ctx.sub(ctx.store.watchDoc('structured', 'S__' + id, function (d) { docs[id] = d || null; draw(); })); return; }
        if (docs[id] === undefined) return;
        if (!called[id] && (!docs[id] || (docs[id].status === 'done' && docs[id].n !== x.rows.length))) call(x.t, x.rows);
      });
      var cur = Math.min(ctx.tab, all.length - 1), x = all[cur], st = docs[x.t.id], pending = false;
      $('tabs').innerHTML = all.map(function (y, i) { return '<button data-tab="' + i + '" class="' + (i === cur ? 'on' : '') + '">' + esc(y.t.name) + '<span class="c">' + y.rows.length + '</span></button>'; }).join('');
      var note = '';
      if (x.t.id !== 'other' && x.rows.length >= Q.minForCluster) {
        if (st === undefined || !st || st.status === 'pending') {
          var age = Date.now() - enterAt;
          if (age < TIMEOUT) { pending = true; timer = setTimeout(draw, TIMEOUT - age + 200); } else note = ' · 정리 결과가 오지 않아 원문을 보여 줍니다 (R: 다시 정리)';
        } else if (st.status === 'error') note = ' · 정리 실패, 원문을 보여 줍니다 (R: 다시 정리)';
      } else if (x.t.id !== 'other') note = ' · 의견이 ' + Q.minForCluster + '건 미만이라 원문 그대로';
      $('tl').textContent = (x.t.summary || '') + note;
      $('two').innerHTML = colHtml('strategy', x.rows, st, pending) + colHtml('support', x.rows, st, pending);
      clampLists($('two'));
    }
    ctx.onKey(function (k) {
      if (k === 'r' || k === 'R' || k === 'ㄱ') { var x = order[Math.min(ctx.tab, order.length - 1)]; if (x && x.t.id !== 'other' && x.rows.length >= Q.minForCluster) { enterAt = Date.now(); call(x.t, x.rows); } return true; }
      return false;
    });
    ensureTopics(ctx, function (list) { topics = list; draw(); });
    ctx.sub(ctx.store.watchComments('S', function (r) { comments = r; draw(); }));
    ctx.sub(function () { clearTimeout(timer); });
    return { onTab: function () { draw(); } };
  };

  /* ---------------- 4점 척도 집계 (T) — AI 없음, 의견은 원문 그대로 ---------------- */
  K.tally = function (root, ctx) {
    var Q = ctx.C.corners.T, esc = ctx.esc, COLORS = { 1: '#dc3c3d', 2: '#f0a3a3', 3: '#84b9f3', 4: '#257de0' };
    root.innerHTML = '<div class="tal"><div class="l" id="tl"></div><div class="r"><h3><span style="font-size:24px;font-weight:800;color:#191919">유형 구분에 대한 의견 (원문 그대로)</span><span id="pg"></span></h3><div class="ops" id="ops"></div></div></div>';
    var votes = [], ops = [], pg = null;
    function drawL() {
      var cnt = { 1: 0, 2: 0, 3: 0, 4: 0 }, sum = 0, n = 0;
      votes.forEach(function (v) { var s = +v.score; if (s >= 1 && s <= 4) { cnt[s]++; sum += s; n++; } });
      var max = Math.max(1, cnt[1], cnt[2], cnt[3], cnt[4]), fit = cnt[3] + cnt[4];
      root.querySelector('#tl').innerHTML = '<div class="agree"><b>' + (n ? Math.round(fit / n * 100) + '%' : '—') + '</b><span>적합 + 매우 적합<br>' + fit + '명 / 응답 ' + n + '명</span></div>' +
        Q.scale.slice().reverse().map(function (s) {
          var c = cnt[s.v]; return '<div class="row"><span class="lab">' + esc(s.label) + '</span><div class="trk"><i style="width:' + Math.round(c / max * 100) + '%;background:' + COLORS[s.v] + '"></i></div><span class="v">' + c + '명' + (n ? ' · ' + Math.round(c / n * 100) + '%' : '') + '</span></div>';
        }).join('') + '<div class="sub">응답 ' + n + '명' + (n ? ' · 평균 ' + (sum / n).toFixed(2) + ' / 4점' : '') + "<br>의견은 '매우 부적합'이나 '부적합'을 고른 분만 적었습니다.</div>";
      ctx.rail('closed', '<div class="n">응답 <b>' + n + '</b>명<br>의견 ' + ops.length + '건</div>');
    }
    function drawR() {
      var host = root.querySelector('#ops');
      if (!ops.length) { host.style.display = 'block'; host.innerHTML = '<div class="muted" style="font-size:22px;padding:20px 0">적힌 의견이 없습니다.</div>'; root.querySelector('#pg').textContent = ''; ctx.tabs(1); return; }
      var lab = {}; Q.scale.forEach(function (s) { lab[s.v] = s.label; });
      pg = pager(host, ops.map(function (c) { return '<div class="op" style="margin-bottom:12px"><div class="hd"><span>' + esc(c.nick) + '</span><span class="sc">' + esc(lab[c.meta.score] || '') + '</span></div>' + esc(c.text) + '</div>'; }), 1);
      ctx.tabs(pg.pages);
      var p = pg.show(ctx.tab);
      root.querySelector('#pg').textContent = ops.length + '건' + (pg.pages > 1 ? ' · ' + (p + 1) + ' / ' + pg.pages + '쪽 (↑ ↓)' : '');
    }
    ctx.sub(ctx.store.watchVotes(function (v) { votes = v; drawL(); }));
    ctx.sub(ctx.store.watchComments('T', function (r) { ops = r.filter(function (c) { return (c.text || '').trim(); }); drawL(); drawR(); }));
    return { onTab: function () { drawR(); } };
  };
})();
