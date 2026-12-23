/* شيت المستحقات — تطبيق أوفلاين، البيانات على الجهاز فقط */
(function () {
  'use strict';

  var KEY = 'mostahqat_v1';
  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var TYPES = [
    { id:'salary',    name:'راتب',                  short:'راتب',        fixed:12 },
    { id:'tadrees',   name:'حافز تدريس',            short:'تدريس',       fixed:null },
    { id:'sofouf',    name:'حافز صفوف أولى',        short:'صفوف أولى',   fixed:null },
    { id:'thanaweya', name:'مراقبة ثانوية عامة',    short:'ثانوية عامة', fixed:1 },
    { id:'e3dadiya',  name:'مراقبة إعدادية',        short:'إعدادية',     fixed:2 },
    { id:'tasheeh',   name:'تصحيح إعدادية',         short:'تصحيح',       fixed:2 },
    { id:'exam',      name:'مكافأة الامتحانات',      short:'الامتحانات',  fixed:1, window:[5,6] }
  ];
  var DEF_TICK = [8,9,10,11,0,1,2,3,4]; /* سبتمبر … مايو */

  function blank() {
    return {
      v: 2,
      year: new Date().getFullYear(),
      expected: { salary:0, tadrees:0, sofouf:0, thanaweya:0, e3dadiya:0, tasheeh:0, exam:0 },
      months: { tadrees: DEF_TICK.slice(), sofouf: DEF_TICK.slice() },
      payments: [],
      lastAmount: {}
    };
  }

  var st;
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      st = raw ? JSON.parse(raw) : blank();
    } catch (e) { st = blank(); }
    st.expected = st.expected || {}; st.months = st.months || {};
    st.payments = st.payments || []; st.lastAmount = st.lastAmount || {};
    TYPES.forEach(function (t) {
      if (typeof st.expected[t.id] !== 'number') st.expected[t.id] = 0;
    });
    if (!st.months.tadrees) st.months.tadrees = DEF_TICK.slice();
    if (!st.months.sofouf) st.months.sofouf = DEF_TICK.slice();
    st.v = 2; /* الأرقام المسجلة على الجهاز بتفضل زي ما هي */
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  function fmt(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '0';
    var r = Math.round(n * 100) / 100;
    return r.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  function typeById(id) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return TYPES[i];
    return { id:id, name:id, short:id, fixed:1 };
  }
  function countOf(t) {
    if (t.fixed !== null && t.fixed !== undefined) return t.fixed;
    var arr = st.months[t.id] || [];
    return arr.length;
  }
  /* البند السنوي: مش بيتكرر كل شهر، عدده ثابت في السنة */
  function isYearly(t) {
    return t.fixed !== null && t.fixed !== undefined && t.fixed !== 12;
  }
  function countText(t, cnt) {
    if (!isYearly(t)) return cnt === 12 ? '12 شهر' : cnt + ' شهور معلّمة';
    var base = cnt === 1 ? 'مرة واحدة في السنة' : (cnt === 2 ? 'مرتين في السنة' : cnt + ' مرات في السنة');
    if (t.window && t.window.length) {
      base += ' — في ' + t.window.map(function (i) { return MONTHS[i]; }).join(' أو ');
    }
    return base;
  }
  function paidOf(typeId, year) {
    var s = 0;
    st.payments.forEach(function (p) {
      if (p.type === typeId && Number(p.year) === Number(year)) s += Number(p.amount) || 0;
    });
    return s;
  }
  function statsFor(year) {
    var rows = TYPES.map(function (t) {
      var cnt = countOf(t), exp = Number(st.expected[t.id]) || 0;
      var due = exp * cnt, paid = paidOf(t.id, year);
      return { t:t, cnt:cnt, expected:exp, due:due, paid:paid, missing:due - paid };
    });
    var tot = rows.reduce(function (a, r) {
      a.due += r.due; a.paid += r.paid; a.missing += r.missing; return a;
    }, { due:0, paid:0, missing:0 });
    return { rows:rows, total:tot };
  }
  function years() {
    var set = {};
    set[new Date().getFullYear()] = 1;
    st.payments.forEach(function (p) { if (p.year) set[p.year] = 1; });
    set[st.year] = 1;
    return Object.keys(set).map(Number).sort(function (a, b) { return b - a; });
  }
  function byDateDesc(a, b) {
    return (b.date || '').localeCompare(a.date || '');
  }
  function el(id) { return document.getElementById(id); }
  function h(tag, cls, html) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (html !== undefined && html !== null) d.innerHTML = html;
    return d;
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c];
    });
  }

  /* ---------- الرسم ---------- */

  function renderHome() {
    var s = statsFor(st.year), t = s.total;
    el('homeYear').textContent = st.year;
    el('yrbadge').textContent = st.year;
    el('sDue').textContent = fmt(t.due);
    el('sPaid').textContent = fmt(t.paid);
    var pct = t.due > 0 ? Math.min(100, Math.round((t.paid / t.due) * 100)) : 0;
    el('sBar').style.width = pct + '%';
    el('sPct').textContent = pct + '% من المستحق نزل';

    var mb = el('missBox'); mb.innerHTML = '';
    var ok = t.missing <= 0;
    if (t.due === 0) {
      mb.appendChild(h('div', 'miss hint', 'لسه ما كتبتش المتوقع — افتح صفحة «المستحقات» واكتب مبلغ كل بند مرة واحدة.'));
      el('sPct').textContent = 'اكتب المتوقع الأول';
    } else {
    mb.appendChild(h('div', 'miss ' + (ok ? 'ok' : 'no'),
      '<span>' + (ok ? 'كل المستحقات نزلت' : 'ناقصك') + '</span>' +
      '<span class="amt">' + fmt(Math.abs(t.missing)) + '</span>'));
    }

    var list = el('homeItems'); list.innerHTML = '';
    var owed = s.rows.filter(function (r) { return r.missing > 0; })
                     .sort(function (a, b) { return b.missing - a.missing; });
    if (!owed.length) {
      list.appendChild(h('div', 'empty', t.due === 0
        ? 'اكتب المتوقع لكل بند في صفحة «المستحقات»، وبعدها هيقولك ناقصك إيه.'
        : 'تمام، مفيش حاجة ناقصة ✓'));
    } else {
      owed.slice(0, 6).forEach(function (r) {
        var row = h('div', 'row');
        row.appendChild(h('div', '', '<div class="nm">' + esc(r.t.name) +
          (isYearly(r.t) ? ' <span class="tagy">سنوي</span>' : '') + '</div>' +
          '<div class="sm">' + (isYearly(r.t) ? countText(r.t, r.cnt) + ' — ' : '') +
          'المستحق ' + fmt(r.due) + ' — نزل ' + fmt(r.paid) + '</div>'));
        row.appendChild(h('span', 'chip r', 'ناقص ' + fmt(r.missing)));
        list.appendChild(row);
      });
    }

    var last = st.payments.slice().sort(byDateDesc).slice(0, 4);
    var lb = el('homeLast'); lb.innerHTML = '';
    if (!last.length) {
      lb.appendChild(h('div', 'empty', 'لسه مفيش دفعات مسجلة.<br>اضغط «سجّل دفعة» تحت.'));
    } else {
      last.forEach(function (p) {
        var d = p.date ? new Date(p.date + 'T00:00:00') : null;
        var row = h('div', 'row');
        row.appendChild(h('div', '', '<div class="nm">' + esc(typeById(p.type).name) + '</div>' +
          '<div class="sm">' + (d ? d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() : '') + '</div>'));
        row.appendChild(h('span', 'num', fmt(Number(p.amount))));
        lb.appendChild(row);
      });
    }
  }

  function renderLog() {
    var box = el('logYears'); box.innerHTML = '';
    years().forEach(function (y) {
      var b = h('button', y === st.year ? 'on' : '', String(y));
      b.onclick = function () { st.year = y; save(); renderAll(); };
      box.appendChild(b);
    });

    var list = el('logList'); list.innerHTML = '';
    var rows = st.payments.filter(function (p) { return Number(p.year) === Number(st.year); })
                          .sort(byDateDesc);
    if (!rows.length) {
      list.appendChild(h('div', 'card', '<div class="empty">مفيش دفعات في سنة ' + st.year + '.<br>' +
        'اضغط «+ سجّل دفعة».</div>'));
      return;
    }
    var groups = {}, order = [];
    rows.forEach(function (p) {
      var d = p.date ? new Date(p.date + 'T00:00:00') : null;
      var m = d ? MONTHS[d.getMonth()] : 'بدون تاريخ';
      if (!groups[m]) { groups[m] = []; order.push(m); }
      groups[m].push(p);
    });
    order.forEach(function (m) {
      var card = h('div', 'card');
      var sum = groups[m].reduce(function (a, p) { return a + (Number(p.amount) || 0); }, 0);
      card.appendChild(h('h2', '', esc(m) + ' <span class="n">' + fmt(sum) + '</span>'));
      groups[m].forEach(function (p) {
        var d = p.date ? new Date(p.date + 'T00:00:00') : null;
        var row = h('div', 'row');
        row.style.cursor = 'pointer';
        row.appendChild(h('div', '',
          '<div class="nm">' + esc(typeById(p.type).name) + '</div>' +
          '<div class="sm">' + (d ? 'يوم ' + d.getDate() : '') + '</div>'));
        row.appendChild(h('span', 'num', fmt(Number(p.amount))));
        row.onclick = function () { openSheet(p.type, p.id); };
        card.appendChild(row);
      });
      list.appendChild(card);
    });
  }

  function renderDue() {
    var box = el('dueYears'); box.innerHTML = '';
    years().forEach(function (y) {
      var b = h('button', y === st.year ? 'on' : '', String(y));
      b.onclick = function () { st.year = y; save(); renderAll(); };
      box.appendChild(b);
    });

    var s = statsFor(st.year);
    var list = el('dueList'); list.innerHTML = '';
    s.rows.forEach(function (r) {
      var row = h('div', 'row');
      row.style.alignItems = 'flex-start';
      var left = h('div', '', '<div class="nm">' + esc(r.t.name) +
        (isYearly(r.t) ? ' <span class="tagy">سنوي</span>' : '') + '</div>' +
        '<div class="sm">' + fmt(r.expected) + (isYearly(r.t) ? ' للمرة — ' : ' في الشهر — ') +
        countText(r.t, r.cnt) + '</div>');
      var inp = document.createElement('input');
      inp.type = 'number'; inp.inputMode = 'decimal'; inp.value = r.expected;
      inp.style.cssText = 'width:104px;font:inherit;font-size:17px;font-weight:700;text-align:center;' +
        'padding:8px;border:1.6px solid var(--line);border-radius:10px;font-variant-numeric:tabular-nums';
      inp.onchange = function () {
        st.expected[r.t.id] = Number(inp.value) || 0; save(); renderAll();
      };
      row.appendChild(left); row.appendChild(inp);
      list.appendChild(row);

      var chips = h('div', '');
      chips.style.cssText = 'display:flex;gap:7px;flex-wrap:wrap;padding:0 0 11px;border-bottom:1px solid var(--line)';
      chips.appendChild(h('span', 'chip b', 'المستحق ' + fmt(r.due)));
      chips.appendChild(h('span', 'chip b', 'نزل ' + fmt(r.paid)));
      chips.appendChild(h('span', 'chip ' + (r.expected <= 0 ? 'b' : (r.missing <= 0 ? 'g' : 'r')),
        r.expected <= 0 ? 'اكتب المتوقع' : (r.missing <= 0 ? 'خلص ✓' : 'ناقص ' + fmt(Math.abs(r.missing)))));
      list.appendChild(chips);
    });
    el('dueTotal').textContent = fmt(s.total.due);

    [['tadrees', 'mTadrees', 'cTadrees'], ['sofouf', 'mSofouf', 'cSofouf']].forEach(function (pair) {
      var id = pair[0], grid = el(pair[1]), cap = el(pair[2]);
      grid.innerHTML = '';
      var on = st.months[id] || [];
      MONTHS.forEach(function (m, i) {
        var b = h('button', on.indexOf(i) >= 0 ? 'on' : '', m);
        b.onclick = function () {
          var arr = st.months[id] || [];
          var k = arr.indexOf(i);
          if (k >= 0) arr.splice(k, 1); else arr.push(i);
          st.months[id] = arr; save(); renderAll();
        };
        grid.appendChild(b);
      });
      var t = typeById(id);
      cap.textContent = 'معلّم ' + on.length + ' شهر — المستحق ' +
        fmt((Number(st.expected[id]) || 0) * on.length);
    });
  }

  function renderAll() {
    el('yrbadge').textContent = st.year;
    renderHome(); renderLog(); renderDue();
  }

  /* ---------- التنقل ---------- */

  var VIEWS = ['home', 'log', 'due', 'more'];
  function route() {
    var v = (location.hash || '#/home').replace('#/', '');
    if (VIEWS.indexOf(v) < 0) v = 'home';
    VIEWS.forEach(function (x) { el('v-' + x).hidden = (x !== v); });
    Array.prototype.forEach.call(document.querySelectorAll('nav.tabs a'), function (a) {
      a.classList.toggle('on', a.getAttribute('data-v') === v);
    });
    el('ttl').textContent = { home:'شيت المستحقات', log:'سجل الدفعات', due:'المستحقات', more:'تاني' }[v];
    el('actionbar').style.display = (v === 'more') ? 'none' : 'block';
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  /* ---------- تسجيل دفعة ---------- */

  var sh = { type:null, editId:null };

  function pad2(n) { return String(n).padStart(2, '0'); }
  function isoOf(y, m, d) { return y + '-' + pad2(m + 1) + '-' + pad2(d); }
  function todayISO() {
    var d = new Date();
    return isoOf(d.getFullYear(), d.getMonth(), d.getDate());
  }
  function setDateFields(iso) {
    var d = iso ? new Date(iso + 'T00:00:00') : new Date();
    if (isNaN(d.getTime())) d = new Date();
    el('shDay').value = d.getDate();
    el('shMon').value = d.getMonth();
    el('shYear').value = d.getFullYear();
  }
  function readDateFields() {
    var day = Number(el('shDay').value), mon = Number(el('shMon').value), yr = Number(el('shYear').value);
    if (!(day >= 1 && day <= 31)) return null;
    if (!(yr >= 2000 && yr <= 2100)) return null;
    if (isNaN(mon) || mon < 0 || mon > 11) return null;
    var d = new Date(yr, mon, day);
    if (d.getMonth() !== mon) return null; /* يوم مش موجود في الشهر */
    return { iso: isoOf(yr, mon, day), d: d };
  }

  function openSheet(typeId, editId) {
    sh.type = null; sh.editId = editId || null;
    var typesBox = el('shTypes'); typesBox.innerHTML = '';
    el('shForm').hidden = true;
    el('shDel').hidden = true;

    if (editId) {
      var p = st.payments.filter(function (x) { return x.id === editId; })[0];
      if (!p) return;
      sh.type = p.type;
      el('shTitle').textContent = 'تعديل دفعة';
      el('shHint').textContent = 'عدّل المبلغ أو التاريخ، أو امسح الدفعة.';
      typesBox.hidden = true;
      el('shAmt').value = p.amount;
      setDateFields(p.date);
      el('shForm').hidden = false;
      el('shDel').hidden = false;
    } else {
      el('shTitle').textContent = 'سجّل دفعة';
      el('shHint').textContent = 'اختار النوع، عدّل المبلغ لو محتاج، واضغط حفظ.';
      typesBox.hidden = false;
      TYPES.forEach(function (t) {
        var b = h('button', '', esc(t.name) + (isYearly(t) ? ' <span class="tagy">سنوي</span>' : ''));
        b.onclick = function () {
          sh.type = t.id;
          Array.prototype.forEach.call(typesBox.children, function (c) { c.classList.remove('on'); });
          b.classList.add('on');
          var last = st.lastAmount[t.id];
          el('shAmt').value = (typeof last === 'number' && last > 0) ? last : (Number(st.expected[t.id]) || 0);
          setDateFields(todayISO());
          el('shForm').hidden = false;
          el('shAmt').focus();
          el('shAmt').select();
        };
        typesBox.appendChild(b);
      });
    }
    el('sheet').classList.add('on');
  }
  function closeSheet() { el('sheet').classList.remove('on'); }

  function toast(msg) {
    var t = el('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._h); toast._h = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  function savePayment() {
    if (!sh.type) { toast('اختار نوع الحافز الأول'); return; }
    var amt = Number(el('shAmt').value);
    if (!(amt > 0)) { toast('اكتب مبلغ أكبر من صفر'); return; }
    var got = readDateFields();
    if (!got) { toast('راجع اليوم والشهر والسنة'); return; }
    var date = got.iso, d = got.d, year = d.getFullYear();
    if (sh.editId) {
      st.payments.forEach(function (p) {
        if (p.id === sh.editId) { p.amount = amt; p.date = date; p.year = year; }
      });
    } else {
      st.payments.push({
        id: 'p' + Date.now() + Math.floor(Math.random() * 1000),
        type: sh.type, amount: amt, date: date,
        day: d.getDate(), month: d.getMonth(), year: year
      });
    }
    st.lastAmount[sh.type] = amt;
    st.year = year;
    save(); closeSheet(); renderAll();
    toast('تم تسجيل ' + fmt(amt) + ' — ' + typeById(sh.type).name);
  }

  function deletePayment() {
    if (!sh.editId) return;
    if (!confirm('تمسح الدفعة دي؟')) return;
    st.payments = st.payments.filter(function (p) { return p.id !== sh.editId; });
    save(); closeSheet(); renderAll(); toast('اتمسحت');
  }

  /* ---------- تصدير ---------- */

  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  function exportCsv() {
    var rows = st.payments.slice().sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); });
    if (!rows.length) { toast('مفيش دفعات تتصدّر'); return; }
    var lines = ['اليوم,الشهر,السنة,المبلغ,نوع الحافز'];
    rows.forEach(function (p) {
      var d = p.date ? new Date(p.date + 'T00:00:00') : null;
      lines.push([d ? d.getDate() : '', d ? MONTHS[d.getMonth()] : '', d ? d.getFullYear() : '',
        Number(p.amount) || 0, '"' + typeById(p.type).name + '"'].join(','));
    });
    download('سجل_الدفعات_' + st.year + '.csv', '\uFEFF' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
    toast('تم تنزيل الملف');
  }

  function exportJson() {
    download('نسخة_المستحقات_' + new Date().toISOString().slice(0, 10) + '.json',
      JSON.stringify(st, null, 2), 'application/json');
    toast('تم تنزيل النسخة');
  }

  function restoreJson(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var obj = JSON.parse(fr.result);
        if (!obj || !Array.isArray(obj.payments)) throw new Error('bad');
        if (!confirm('هيتم استبدال البيانات الحالية بالنسخة دي. تمام؟')) return;
        st = obj; load0(); save(); renderAll(); toast('تم الاسترجاع');
      } catch (e) { toast('الملف مش نسخة صحيحة'); }
    };
    fr.readAsText(file);
  }
  function load0() {
    st.expected = st.expected || {}; st.months = st.months || {};
    st.payments = st.payments || []; st.lastAmount = st.lastAmount || {};
    TYPES.forEach(function (t) {
      if (typeof st.expected[t.id] !== 'number') st.expected[t.id] = blank().expected[t.id];
    });
    if (!st.months.tadrees) st.months.tadrees = DEF_TICK.slice();
    if (!st.months.sofouf) st.months.sofouf = DEF_TICK.slice();
    if (!st.year) st.year = new Date().getFullYear();
  }

  /* ---------- ربط ---------- */

  el('fab').onclick = function () { openSheet(null, null); };
  el('goLog').onclick = function () { location.hash = '#/log'; };
  el('sheet').onclick = function (e) { if (e.target === el('sheet')) closeSheet(); };
  el('shSave').onclick = savePayment;
  el('shDel').onclick = deletePayment;
  el('shCancel').onclick = closeSheet;
  el('btnCsv').onclick = exportCsv;
  el('btnJson').onclick = exportJson;
  el('btnRestore').onclick = function () { el('fileJson').click(); };
  el('fileJson').onchange = function (e) { if (e.target.files[0]) restoreJson(e.target.files[0]); };
  el('btnWipe').onclick = function () {
    if (!confirm('هتمسح كل الدفعات المسجلة. متأكد؟')) return;
    st.payments = []; save(); renderAll(); toast('اتمسحت كل الدفعات');
  };

  (function fillMonths() {
    var sel = el('shMon');
    MONTHS.forEach(function (m, i) {
      var o = document.createElement('option');
      o.value = i; o.textContent = m; sel.appendChild(o);
    });
  })();

  (function avatar() {
    var av = el('ava');
    if (!av) return;
    function show() { if (av.naturalWidth > 0) av.style.display = 'block'; }
    function hide() { av.style.display = 'none'; }
    av.onload = show;
    av.onerror = hide;
    if (av.complete) { if (av.naturalWidth > 0) show(); else hide(); }
  })();

  load(); route(); renderAll();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();

/* ===== موعد الصرف الرسمي — بيقرا paydate.json اللي بيتحدّث من بيان وزارة المالية ===== */
(function () {
  var MNS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var home = document.getElementById('v-home');
  if (!home || document.getElementById('payCard')) return;
  var card = document.createElement('div');
  card.className = 'card';
  card.id = 'payCard';
  card.hidden = true;
  var h = document.createElement('h2');
  h.textContent = 'موعد الصرف الرسمي';
  var line = document.createElement('div');
  line.id = 'payLine';
  var src = document.createElement('div');
  src.id = 'paySrc';
  card.appendChild(h);
  card.appendChild(line);
  card.appendChild(src);
  var big = home.querySelector('.card.big');
  if (big && big.parentNode === home && big.nextSibling) home.insertBefore(card, big.nextSibling);
  else home.insertBefore(card, home.firstChild);
  fetch('paydate.json?t=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.startDay) return;
      var mon = MNS[(d.month || 1) - 1] || '';
      var txt = 'مرتب ' + mon + ' ' + d.year + ': الصرف يبدأ ' + d.startDay + ' ' + mon;
      if (d.days) txt += ' على ' + d.days + ' أيام';
      line.textContent = txt + '.';
      var now = new Date();
      var stale = (d.year < now.getFullYear()) || (d.year === now.getFullYear() && d.month < now.getMonth() + 1);
      if (stale) {
        var st = document.createElement('div');
        st.className = 'note';
        st.style.marginTop = '6px';
        st.textContent = 'ده آخر بيان منشور، وبيان الشهر الحالي لسه مش نازل.';
        line.appendChild(st);
      }
      if (d.source) {
        var a = document.createElement('a');
        a.href = d.source;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = 'بيان وزارة المالية';
        a.style.cssText = 'display:inline-block;margin-top:6px;font-size:13px;font-weight:700;color:#2E5496;text-decoration:none;border-bottom:1px solid #A9C6F0';
        src.appendChild(a);
      }
      card.hidden = false;
    })
    .catch(function () {});
})();

/* ===== إشعار يوم الصرف (اختياري — OneSignal) ===== */
(function () {
  var home = document.getElementById('v-home');
  if (!home) return;

  var card = document.createElement('div');
  card.className = 'card';
  card.id = 'notifCard';
  var h = document.createElement('h2');
  h.textContent = 'إشعار يوم الصرف';
  var msg = document.createElement('div');
  msg.id = 'notifMsg';
  var diagEl = document.createElement('div');
  diagEl.id = 'notifDiag';
  diagEl.style.cssText = 'margin-top:8px;font-size:12px;color:#5C6B87;line-height:1.6;word-break:break-word';
  var btn = document.createElement('button');
  btn.className = 'btn';
  btn.id = 'notifBtn';
  btn.style.marginTop = '10px';
  btn.textContent = 'فعّل الإشعارات';
  card.appendChild(h);
  card.appendChild(msg);
  card.appendChild(btn);
  card.appendChild(diagEl);
  home.insertBefore(card, home.firstChild);

  var OS = null;
  var subId = null;
  var lastErr = '';
  var polling = null;

  function supported() {
    return ('Notification' in window) && ('serviceWorker' in navigator) && (window.isSecureContext !== false);
  }

  function setHelp(txt) {
    var old = document.getElementById('notifHelp');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    if (!txt) return;
    var d = document.createElement('div');
    d.id = 'notifHelp';
    d.className = 'note';
    d.style.marginTop = '8px';
    d.style.whiteSpace = 'pre-line';
    d.style.lineHeight = '1.7';
    d.textContent = txt;
    card.insertBefore(d, btn);
  }

  function state() {
    if (!supported()) return 'unsupported';
    if (Notification.permission === 'denied') return 'blocked';
    if (Notification.permission === 'granted') return subId ? 'ready' : 'granted';
    return 'idle';
  }

  function diag(extra) {
    if (extra !== undefined) lastErr = extra || '';
    var parts = ['إذن: ' + (supported() ? Notification.permission : 'غير مدعوم')];
    try {
      parts.push('SDK: ' + (OS ? 'محمل' : 'لسه'));
      if (OS && OS.Notifications && OS.Notifications.isPushSupported) {
        parts.push('مدعوم: ' + (OS.Notifications.isPushSupported() ? 'نعم' : 'لا'));
      }
    } catch (e) {}
    parts.push('sub: ' + (subId || 'لا'));
    if (lastErr) parts.push('خطأ: ' + lastErr);
    diagEl.textContent = parts.join(' · ');
    probeWorker(parts);
  }

  function probeWorker(parts) {
    if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistrations) return;
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      var ours = regs.filter(function (r) { return r.scope.indexOf('/mostahqat/push/') > -1; });
      var more = ['worker: ' + (ours.length ? 'متسجل' : 'مش متسجل')];
      if (!ours.length) { diagEl.textContent = parts.concat(more).join(' · '); return; }
      var reg = ours[0];
      if (!reg.pushManager || !reg.pushManager.getSubscription) { diagEl.textContent = parts.concat(more).join(' · '); return; }
      reg.pushManager.getSubscription().then(function (ps) {
        more.push('اشتراك المتصفح: ' + (ps ? 'موجود' : 'مفقود'));
        diagEl.textContent = parts.concat(more).join(' · ');
      }).catch(function (e) {
        more.push('اشتراك المتصفح: خطأ ' + (e && e.message ? e.message : ''));
        diagEl.textContent = parts.concat(more).join(' · ');
      });
    }).catch(function () {});
  }

  function render() {
    var s = state();
    btn.hidden = false;
    btn.disabled = false;
    setHelp('');
    if (s === 'unsupported') {
      msg.textContent = 'المتصفح ده مش بيدعم الإشعارات. افتح التطبيق من كروم على أندرويد عشان تشتغل.';
      btn.hidden = true;
      diag();
      return;
    }
    if (s === 'ready') {
      msg.textContent = 'الإشعارات مفعّلة ✓ هيوصلك تنبيه يوم الصرف حتى لو التطبيق مقفول.';
      btn.textContent = 'الإشعارات مفعّلة';
      btn.disabled = true;
      diag();
      return;
    }
    if (s === 'granted') {
      msg.textContent = 'الإذن متاح، بس الاشتراك لسه ما اكتملش. اضغط «إعادة المحاولة».';
      btn.textContent = 'إعادة المحاولة';
      diag();
      return;
    }
    if (s === 'blocked') {
      msg.textContent = 'الإشعارات محظورة للموقع ده في المتصفح. لازم تسمح بيها من إعدادات كروم مرة واحدة، وبعدها الزرار هيشتغل لوحده.';
      setHelp('من كروم على أندرويد:\n١) اضغط النقط الثلاثة ⋮ فوق يمين.\n٢) «عناصر التحكّم في الموقع» ← «الأذونات».\n٣) «الإشعارات» ← «السماح».\n\nأو من إعدادات كروم: ⋮ ← الإعدادات ← إعدادات المواقع الإلكترونية ← الإشعارات ← دوّر على dawai-eg-app.github.io ← السماح.\n\nولو التطبيق متثبت على الشاشة: إعدادات أندرويد ← التطبيقات ← المستحقات ← الإشعارات ← اسمح.\n\nبعد ما تسمح، ارجع هنا واضغط «تحقّق من الإذن».');
      btn.textContent = 'تحقّق من الإذن';
      diag();
      return;
    }
    msg.textContent = 'فعّل الإشعارات، وهيوصلك تنبيه على الموبايل يوم ما المرتب ينزل — حتى لو التطبيق مقفول. اختياري، وتقدر تقفله في أي وقت.';
    btn.textContent = 'فعّل الإشعارات';
    diag();
  }

  function readSub() {
    try {
      if (OS && OS.User && OS.User.PushSubscription) subId = OS.User.PushSubscription.id || null;
    } catch (e) {}
    return subId;
  }

  function waitForSub() {
    if (polling) clearInterval(polling);
    var n = 0;
    readSub();
    render();
    if (subId) return;
    if (OS && OS.User && OS.User.PushSubscription && OS.User.PushSubscription.optedIn === false) {
      Promise.resolve().then(function () { return OS.User.PushSubscription.optIn(); }).catch(function (e) {
        lastErr = 'optIn: ' + (e && e.name ? e.name + ': ' : '') + (e && e.message ? e.message : String(e));
        render();
      });
    }
    polling = setInterval(function () {
      n++;
      readSub();
      if (subId || n > 12) {
        clearInterval(polling);
        polling = null;
        if (!subId) lastErr = lastErr || 'مفيش subscription بعد 12 ثانية';
        render();
        return;
      }
      render();
    }, 1000);
  }

  function recheck() {
    if (Notification.permission === 'granted' && OS) waitForSub();
    else render();
  }

  btn.addEventListener('click', function () {
    if (state() === 'blocked') { recheck(); return; }
    if (!OS || !OS.Notifications) { lastErr = 'SDK لسه بيحمّل'; render(); return; }
    btn.disabled = true;
    btn.textContent = 'بيتفعّل...';
    Promise.resolve(OS.Notifications.requestPermission()).then(function (ok) {
      if (!ok) { lastErr = 'requestPermission رجع لا'; render(); return; }
      lastErr = '';
      waitForSub();
    }).catch(function (e) {
      lastErr = 'requestPermission: ' + (e && e.message ? e.message : String(e));
      render();
    });
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) setTimeout(recheck, 600);
  });

  try {
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'notifications' }).then(function (st) {
        st.onchange = function () { recheck(); };
      }).catch(function () {});
    }
  } catch (e) {}

  var sc = document.createElement('script');
  sc.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
  sc.defer = true;
  document.head.appendChild(sc);
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(function (OneSignal) {
    OS = OneSignal;
    try {
      OneSignal.init({
        appId: '44fa973d-bd65-439e-8eca-7cb2b22c7350',
        serviceWorkerPath: '/mostahqat/OneSignalSDKWorker.js',
        serviceWorkerParam: { scope: '/mostahqat/push/' },
        notifyButton: { enable: false }
      }).then(function () {
        try {
          var dev = null;
          try { dev = localStorage.getItem('mq_device'); } catch (e) {}
          if (!dev) {
            dev = 'mq-' + (Date.now().toString(36)) + '-' + Math.random().toString(36).slice(2, 10);
            try { localStorage.setItem('mq_device', dev); } catch (e) {}
          }
          Promise.resolve().then(function () { return OneSignal.login(dev); }).catch(function (e) {
            lastErr = 'login: ' + (e && e.message ? e.message : String(e));
          });
        } catch (e) {}
        try {
          OneSignal.Notifications.addEventListener('permissionChange', function () { recheck(); });
        } catch (e) {}
        if (Notification.permission === 'granted') waitForSub();
        else render();
      }).catch(function (e) {
        lastErr = 'init: ' + (e && e.message ? e.message : String(e));
        render();
      });
    } catch (e) {
      lastErr = 'init: ' + (e && e.message ? e.message : String(e));
      render();
    }
  });

  render();
})();
