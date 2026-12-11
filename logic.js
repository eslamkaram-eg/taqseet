/* Taqseet - installment schedule logic.
   Pure functions, no DOM. Shared by the page and by test.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TaqseetLogic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  function parseDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) throw new Error('bad date: ' + iso);
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) {
      throw new Error('bad date: ' + iso);
    }
    return d;
  }

  function isoDate(d) {
    function p(n) { return String(n).padStart(2, '0'); }
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
  }

  /* Add whole months, keeping the day of month where the month is long enough
     and clamping to its last day where it is not (31 Jan + 1 month = 28/29 Feb). */
  function addMonths(iso, months) {
    var d = parseDate(iso);
    var day = d.getUTCDate();
    var target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
    var lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    target.setUTCDate(Math.min(day, lastDay));
    return isoDate(target);
  }

  /* Split the financed amount over the months. Every installment is the same
     except the last, which takes the rounding difference, so the sum is exact. */
  function buildSchedule(input) {
    var total = round2(Number(input.total));
    var down = round2(Number(input.down || 0));
    var months = Number(input.months);
    if (!(total > 0)) throw new Error('total must be greater than zero');
    if (!(months >= 1) || Math.floor(months) !== months) throw new Error('months must be a whole number of at least 1');
    if (down < 0) throw new Error('down payment cannot be negative');
    if (down >= total) throw new Error('down payment must be less than the total');
    parseDate(input.startDate);

    var financed = round2(total - down);
    var base = Math.floor((financed / months) * 100) / 100;
    var rows = [];
    for (var i = 0; i < months; i++) {
      var amount = i === months - 1 ? round2(financed - base * (months - 1)) : base;
      rows.push({
        n: i + 1,
        dueDate: addMonths(input.startDate, i),
        amount: amount,
        paidDate: null
      });
    }
    return rows;
  }

  var DAY = 86400000;
  function daysBetween(fromIso, toIso) {
    return Math.round((parseDate(toIso) - parseDate(fromIso)) / DAY);
  }

  /* paid | overdue | due-soon | pending */
  function statusOf(row, todayIso) {
    if (row.paidDate) return 'paid';
    var late = daysBetween(row.dueDate, todayIso);
    if (late > 0) return 'overdue';
    if (late >= -7) return 'due-soon';
    return 'pending';
  }

  function summarise(contract, todayIso) {
    var rows = contract.schedule || [];
    var paid = 0, overdue = 0, remaining = 0, nextDue = null, lateDays = 0;
    rows.forEach(function (r) {
      if (r.paidDate) { paid = round2(paid + r.amount); return; }
      remaining = round2(remaining + r.amount);
      var st = statusOf(r, todayIso);
      if (st === 'overdue') {
        overdue++;
        var d = daysBetween(r.dueDate, todayIso);
        if (d > lateDays) lateDays = d;
      }
      if (!nextDue || r.dueDate < nextDue.dueDate) nextDue = r;
    });
    return {
      paid: paid,
      remaining: remaining,
      overdueCount: overdue,
      lateDays: lateDays,
      nextDue: nextDue,
      done: rows.length > 0 && remaining === 0,
      progress: contract.total > 0 ? Math.round((paid / contract.total) * 100) : 0
    };
  }

  function validateContract(c) {
    var errors = [];
    if (!c || !String(c.customer || '').trim()) errors.push('customer name is required');
    if (!(Number(c.total) > 0)) errors.push('total must be greater than zero');
    var down = Number(c.down || 0);
    if (down < 0) errors.push('down payment cannot be negative');
    if (down >= Number(c.total)) errors.push('down payment must be less than the total');
    var months = Number(c.months);
    if (!(months >= 1) || Math.floor(months) !== months) errors.push('months must be a whole number of at least 1');
    try { parseDate(c.startDate); } catch (e) { errors.push('start date is required'); }
    return errors;
  }

  return {
    round2: round2,
    addMonths: addMonths,
    buildSchedule: buildSchedule,
    statusOf: statusOf,
    summarise: summarise,
    validateContract: validateContract,
    daysBetween: daysBetween
  };
});
