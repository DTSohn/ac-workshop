/* =====================================================================
 * 그래프·표 공통 도구 (결과 장이 쓴다). 수치는 data.js 값만 쓰고, 반올림은 여기서 한다.
 * 색: 범주 색은 고정 순서(--s1 ~ --s6). 영역·요인의 색은 순위가 아니라 영역 자체를 따른다.
 * ===================================================================== */
(function () {
  var S = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var CH = window.CH = {
    S: S, esc: esc,
    /* 영역(C1~C6)·요인(U1~U5) 부호 → 색 */
    color: function (code) { var n = +String(code).replace(/^[A-Z]+/, '').charAt(0); return S[(n - 1) % S.length] || '#888'; },
    f0: function (v) { return v == null ? '—' : String(Math.round(v)); },
    f1: function (v) { return v == null ? '—' : v.toFixed(1); },
    f2: function (v) { return v == null ? '—' : v.toFixed(2); },
    pct: function (v) { return v == null ? '—' : Math.round(v) + '%'; },
    /* p 값 표기. 0 은 .00005 미만(엑셀 저장 시 반올림)이므로 <.001 */
    p: function (p) { return p == null ? '—' : (p < 0.001 ? '<.001' : p.toFixed(3).replace(/^0/, '')); },
    signed: function (v, d) { if (v == null) return '—'; var t = Math.abs(v).toFixed(d == null ? 1 : d); return (+t === 0 ? '' : (v > 0 ? '+' : '−')) + t; },
    /* 받침에 따라 '과/와' 를 붙인다 */
    wa: function (word) { var c = word.charCodeAt(word.length - 1); return word + ((c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? '과' : '와'); },
    short: function (name) { return String(name).replace('(금융업 제외)', '').replace('(혼자 담당)', ''); },
    /* 집단 비교: 화면에 찍힌 값끼리 견주어 가장 높은 값은 'vhi'(파란 글씨), 가장 낮은 값은 'vlo'(붉은 글씨). 모두 같으면 표시하지 않는다.
     * sig: 그 줄의 차이가 유의한지(data.js 의 유의 표시 필드나 q<.05 판정). 유의하지 않으면 색을 붙이지 않는다.
     * shown: 화면에 찍는 글자 배열('64%', '3.25', '—'). 돌려주는 값: 같은 길이의 class 이름 배열 */
    hilo: function (shown, sig) {
      if (!sig) return shown.map(function () { return ''; });
      var v = shown.map(function (t) { var x = parseFloat(String(t).replace('−', '-')); return isNaN(x) ? null : x; });
      var ok = v.filter(function (x) { return x != null; });
      if (ok.length < 2) return v.map(function () { return ''; });
      var mx = Math.max.apply(null, ok), mn = Math.min.apply(null, ok);
      return v.map(function (x) { return (x == null || mx === mn) ? '' : (x === mx ? 'vhi' : (x === mn ? 'vlo' : '')); });
    },
    /* '{n}개 기업' 같은 문구의 { } 자리를 채운다 */
    fill: function (t, o) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); },
    star: function (sig) { return sig ? '<span class="sg">' + esc(sig) + '</span>' : ''; },
    /* 가로 막대. o: {lo, hi (신뢰구간), tip, cls} */
    bar: function (v, min, max, color, o) {
      o = o || {};
      var pos = function (x) { return Math.max(0, Math.min(100, (x - min) / (max - min) * 100)); };
      var ci = (o.lo != null && o.hi != null) ? '<s style="left:' + pos(o.lo) + '%;width:' + (pos(o.hi) - pos(o.lo)) + '%"></s>' : '';
      return '<div class="hb ' + (o.cls || '') + '"' + (o.tip ? ' data-tip="' + esc(o.tip) + '"' : '') + '><i style="width:' + (v == null ? 0 : pos(v)) + '%;background:' + color + '"></i>' + ci + '</div>';
    },
    /* 100% 띠(구성비). segs: [{name, n, color}] */
    strip: function (segs, unit) {
      var tot = segs.reduce(function (a, s) { return a + s.n; }, 0);
      return '<div class="strip">' + segs.map(function (s) {
        var p = s.n / tot * 100;
        return '<i style="width:' + p + '%;background:' + s.color + (s.dark ? ';color:#191919' : '') + '" data-tip="' + esc(s.name + ' ' + s.n + unit + ' (' + p.toFixed(1) + '%)') + '">' + (p >= 9 ? Math.round(p) + '%' : '') + '</i>';
      }).join('') + '</div><div class="striplg">' + segs.map(function (s) {
        return '<span><b style="background:' + s.color + '"></b>' + esc(s.name) + ' ' + s.n + unit + ' <em>' + Math.round(s.n / tot * 100) + '%</em></span>';
      }).join('') + '</div>';
    },
    legend: function (items) {
      return '<div class="lg">' + items.map(function (x) { return '<span><b style="background:' + x.color + '"></b>' + esc(x.name) + (x.n != null ? ' <em>n=' + x.n + '</em>' : '') + '</span>'; }).join('') + '</div>';
    }
  };

  /* 마우스를 올리면 값이 뜨는 말풍선. 캔버스가 확대·축소되어 있으므로 화면 좌표를 캔버스 좌표로 바꾼다 */
  var tipEl = null;
  document.addEventListener('mousemove', function (e) {
    var t = e.target.closest ? e.target.closest('[data-tip]') : null, canvas = document.getElementById('canvas');
    if (!canvas) return;
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'tip'; canvas.appendChild(tipEl); }
    if (!t) { tipEl.style.display = 'none'; return; }
    var r = canvas.getBoundingClientRect(), k = r.width / 1920;
    tipEl.textContent = t.getAttribute('data-tip'); tipEl.style.display = 'block';
    var x = (e.clientX - r.left) / k + 16, y = (e.clientY - r.top) / k + 18;
    tipEl.style.left = Math.min(x, 1920 - tipEl.offsetWidth - 10) + 'px'; tipEl.style.top = Math.min(y, 1080 - tipEl.offsetHeight - 10) + 'px';
  });
})();
