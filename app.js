/* Taqseet app: state, rendering and events. Logic lives in logic.js. */
(function () {
  'use strict';
  var L = window.TaqseetLogic;
  var STORE = 'taqseet.v1';

  var TEXT = {
    ar: {
      appTitle: 'تقسيط', appSub: 'متابعة أقساط العملاء — كل حاجة على الجهاز',
      newContract: 'عقد جديد', customer: 'اسم العميل', phone: 'رقم الموبايل', item: 'السلعة',
      total: 'الإجمالي', down: 'المقدم', months: 'عدد الأقساط', firstDue: 'أول قسط',
      add: 'إضافة العقد', contracts: 'العقود', empty: 'مفيش عقود لسه. أضف أول عقد من الفورم فوق.',
      search: 'ابحث بالاسم', n: '#', due: 'الاستحقاق', amount: 'القيمة', status: 'الحالة',
      action: 'إجراء', print: 'طباعة', close: 'إغلاق', backup: 'نسخة احتياطية', restore: 'استرجاع',
      footNote: 'البيانات محفوظة في المتصفح بس. اعمل نسخة احتياطية كل فترة.',
      markPaid: 'تسجيل السداد', unmark: 'إلغاء السداد',
      paid: 'مسدد', overdue: 'متأخر', dueSoon: 'قريب', pending: 'لسه',
      financed: 'الممول', collected: 'المحصّل', outstanding: 'المتبقي', lateCount: 'أقساط متأخرة',
      contractsCount: 'عقود', nextDue: 'أول قسط مستحق', ofTotal: 'من',
      contractAdded: 'تم إضافة العقد', nothingLeft: 'خلص', lateDays: 'يوم',
      badFile: 'الملف مش نسخة تقسيط صالحة'
    },
    en: {
      appTitle: 'Taqseet', appSub: 'Customer installment tracking — everything on this device',
      newContract: 'New contract', customer: 'Customer', phone: 'Phone', item: 'Item',
      total: 'Total', down: 'Down payment', months: 'Installments', firstDue: 'First due date',
      add: 'Add contract', contracts: 'Contracts', empty: 'No contracts yet. Add the first one above.',
      search: 'Search by name', n: '#', due: 'Due', amount: 'Amount', status: 'Status',
      action: 'Action', print: 'Print', close: 'Close', backup: 'Backup', restore: 'Restore',
      footNote: 'Data lives in this browser only. Take a backup now and then.',
      markPaid: 'Mark paid', unmark: 'Undo payment',
      paid: 'Paid', overdue: 'Overdue', dueSoon: 'Due soon', pending: 'Pending',
      financed: 'Financed', collected: 'Collected', outstanding: 'Outstanding', lateCount: 'Late installments',
      contractsCount: 'Contracts', nextDue: 'Next due', ofTotal: 'of',
      contractAdded: 'Contract added', nothingLeft: 'clear', lateDays: 'days late',
      badFile: 'That file is not a Taqseet backup'
    }
  };

  var state = { contracts: [], lang: 'ar', openId: null, search: '' };

  function t(key) { return (TEXT[state.lang] || TEXT.ar)[key] || key; }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function money(n) {
    var v = L.round2(Number(n) || 0);
    var s = v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return s + ' ' + (state.lang === 'ar' ? 'جنيه' : 'EGP');
  }
  function fmtDate(iso) {
    if (!iso) return '-';
    var p = iso.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(id) { return document.getElementById(id); }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify({ contracts: state.contracts, lang: state.lang })); }
    catch (e) { /* storage full or blocked: the page still works for this session */ }
  }
  function load() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (Array.isArray(data.contracts)) state.contracts = data.contracts;
      if (data.lang === 'en' || data.lang === 'ar') state.lang = data.lang;
    } catch (e) { /* ignore a broken store and start clean */ }
  }

  function applyLang() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    $('appTitle').textContent = t('appTitle');
    $('appSub').textContent = t('appSub');
    $('langBtn').textContent = state.lang === 'ar' ? 'EN' : 'ع';
    document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) { el.placeholder = t(el.getAttribute('data-i18n-ph')); });
  }

  function stats() {
    var now = today();
    var totalFinanced = 0, collected = 0, outstanding = 0, late = 0, next = null;
    state.contracts.forEach(function (c) {
      var s = L.summarise(c, now);
      totalFinanced = L.round2(totalFinanced + Number(c.total));
      collected = L.round2(collected + s.paid);
      outstanding = L.round2(outstanding + s.remaining);
      late += s.overdueCount;
      if (s.nextDue && (!next || s.nextDue.dueDate < next.dueDate)) next = s.nextDue;
    });
    return { totalFinanced: totalFinanced, collected: collected, outstanding: outstanding, late: late, next: next };
  }

  function renderStats() {
    var s = stats();
    var box = $('stats');
    box.innerHTML = '';
    var cards = [
      { k: t('contractsCount'), v: String(state.contracts.length), cls: '' },
      { k: t('collected'), v: money(s.collected), cls: 'good' },
      { k: t('outstanding'), v: money(s.outstanding), cls: '' },
      { k: t('lateCount'), v: String(s.late), cls: s.late ? 'bad' : '' },
      { k: t('nextDue'), v: s.next ? fmtDate(s.next.dueDate) : '-', cls: '' }
    ];
    cards.forEach(function (c) {
      var d = document.createElement('div');
      d.className = 'stat ' + c.cls;
      d.innerHTML = '<div class="k">' + esc(c.k) + '</div><div class="v">' + esc(c.v) + '</div>';
      box.appendChild(d);
    });
  }

  function renderList() {
    var now = today();
    var box = $('list');
    var q = state.search.trim().toLowerCase();
    box.innerHTML = '';
    var rows = state.contracts.filter(function (c) {
      return !q || String(c.customer).toLowerCase().indexOf(q) !== -1 || String(c.item || '').toLowerCase().indexOf(q) !== -1;
    });
    $('empty').hidden = rows.length > 0;
    rows.forEach(function (c) {
      var s = L.summarise(c, now);
      var el = document.createElement('div');
      el.className = 'row';
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      var badge = s.done ? 'paid' : (s.overdueCount ? 'overdue' : 'due-soon');
      var badgeText = s.done ? t('paid') : (s.overdueCount ? t('overdue') + ' · ' + s.lateDays + ' ' + t('lateDays') : t('dueSoon'));
      el.innerHTML =
        '<div>' +
          '<div class="who">' + esc(c.customer) + ' <span class="badge ' + badge + '">' + esc(badgeText) + '</span></div>' +
          '<div class="sub">' + esc(c.item || '-') + ' · ' + money(c.total) + ' · ' + esc(String(c.schedule.length)) + ' ' + t('months') +
          (s.nextDue ? ' · ' + t('nextDue') + ': ' + fmtDate(s.nextDue.dueDate) : '') + '</div>' +
          '<div class="bar"><i style="width:' + s.progress + '%"></i></div>' +
        '</div>' +
        '<div class="nums">' + t('collected') + ' <b>' + money(s.paid) + '</b><br>' + t('outstanding') + ' <b>' + money(s.remaining) + '</b></div>';
      el.addEventListener('click', function () { openDetail(c.id); });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter') openDetail(c.id); });
      box.appendChild(el);
    });
  }

  function find(id) {
    for (var i = 0; i < state.contracts.length; i++) if (state.contracts[i].id === id) return state.contracts[i];
    return null;
  }

  function openDetail(id) {
    state.openId = id;
    var c = find(id);
    if (!c) return;
    var now = today();
    var s = L.summarise(c, now);
    $('detail').hidden = false;
    $('detailTitle').textContent = c.customer;
    $('detailMeta').innerHTML =
      '<span>' + t('total') + ': <b>' + money(c.total) + '</b></span>' +
      '<span>' + t('down') + ': <b>' + money(c.down) + '</b></span>' +
      '<span>' + t('collected') + ': <b>' + money(s.paid) + '</b></span>' +
      '<span>' + t('outstanding') + ': <b>' + money(s.remaining) + '</b></span>' +
      (c.phone ? '<span>' + t('phone') + ': <b>' + esc(c.phone) + '</b></span>' : '');
    var body = $('detailRows');
    body.innerHTML = '';
    c.schedule.forEach(function (r) {
      var st = L.statusOf(r, now);
      var tr = document.createElement('tr');
      if (st === 'overdue') tr.className = 'overdue';
      tr.innerHTML =
        '<td class="num">' + r.n + '</td>' +
        '<td>' + fmtDate(r.dueDate) + '</td>' +
        '<td class="num">' + money(r.amount) + '</td>' +
        '<td><span class="badge ' + st + '">' + t(st === 'due-soon' ? 'dueSoon' : st) + '</span>' +
          (r.paidDate ? ' <span class="sub">' + fmtDate(r.paidDate) + '</span>' : '') + '</td>' +
        '<td></td>';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = r.paidDate ? t('unmark') : t('markPaid');
      btn.addEventListener('click', function () {
        r.paidDate = r.paidDate ? null : today();
        save(); renderAll();
        if (state.openId) openDetail(state.openId);
      });
      tr.lastElementChild.appendChild(btn);
      body.appendChild(tr);
    });
    $('detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderAll() { renderStats(); renderList(); }

  function onAdd(e) {
    e.preventDefault();
    var f = e.target;
    var input = {
      customer: f.customer.value.trim(),
      phone: f.phone.value.trim(),
      item: f.item.value.trim(),
      total: Number(f.total.value),
      down: Number(f.down.value || 0),
      months: Number(f.months.value),
      startDate: f.startDate.value
    };
    var errors = L.validateContract(input);
    var box = $('formError');
    if (errors.length) { box.hidden = false; box.textContent = errors.join(' · '); return; }
    box.hidden = true;
    var contract = {
      id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      customer: input.customer, phone: input.phone, item: input.item,
      total: L.round2(input.total), down: L.round2(input.down), months: input.months,
      startDate: input.startDate,
      createdAt: today(),
      schedule: L.buildSchedule(input)
    };
    state.contracts.unshift(contract);
    save(); renderAll();
    f.reset();
    f.months.value = 6; f.down.value = 0;
    openDetail(contract.id);
  }

  function onBackup() {
    var data = JSON.stringify({ app: 'taqseet', version: 1, exportedAt: new Date().toISOString(), contracts: state.contracts }, null, 2);
    var blob = new Blob([data], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'taqseet-backup-' + today() + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function onRestore(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        if (!data || !Array.isArray(data.contracts)) throw new Error('bad');
        state.contracts = data.contracts;
        save(); renderAll();
      } catch (err) {
        alert(t('badFile'));
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  }

  function init() {
    load();
    applyLang();
    renderAll();
    $('contractForm').addEventListener('submit', onAdd);
    $('langBtn').addEventListener('click', function () {
      state.lang = state.lang === 'ar' ? 'en' : 'ar';
      save(); applyLang(); renderAll();
      if (state.openId) openDetail(state.openId);
    });
    $('search').addEventListener('input', function (e) { state.search = e.target.value; renderList(); });
    $('backupBtn').addEventListener('click', onBackup);
    $('restoreInput').addEventListener('change', onRestore);
    $('printBtn').addEventListener('click', function () { window.print(); });
    $('closeDetail').addEventListener('click', function () { $('detail').hidden = true; state.openId = null; });
    var f = $('contractForm');
    f.startDate.value = today();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
