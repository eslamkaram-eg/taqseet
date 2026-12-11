/* Tests for the installment logic. Run: node test.js */
var L = require('./logic.js');
var passed = 0, failed = 0;

function ok(name, cond, extra) {
  if (cond) { passed++; console.log('ok   ' + name); }
  else { failed++; console.log('FAIL ' + name + (extra ? '  -> ' + extra : '')); }
}

function eq(name, actual, expected) {
  ok(name, JSON.stringify(actual) === JSON.stringify(expected), 'got ' + JSON.stringify(actual) + ' want ' + JSON.stringify(expected));
}

function throws(name, fn) {
  try { fn(); ok(name, false, 'no error thrown'); }
  catch (e) { ok(name, true); }
}

/* 1. the schedule adds up to the financed amount, to the cent */
var s1 = L.buildSchedule({ total: 1000, down: 100, months: 3, startDate: '2026-01-15' });
eq('3 months over 900', s1.map(function (r) { return r.amount; }), [300, 300, 300]);
eq('due dates step by month', s1.map(function (r) { return r.dueDate; }), ['2026-01-15', '2026-02-15', '2026-03-15']);

/* 2. a number that does not divide evenly: the last row takes the difference */
var s2 = L.buildSchedule({ total: 1000, down: 0, months: 3, startDate: '2026-01-01' });
eq('333.33 x 2 then 333.34', s2.map(function (r) { return r.amount; }), [333.33, 333.33, 333.34]);
eq('sum is exact', L.round2(s2.reduce(function (a, r) { return a + r.amount; }, 0)), 1000);

/* 3. month-end clamping: 31 Jan plus a month is the last day of February */
eq('31 Jan to 28 Feb', L.addMonths('2026-01-31', 1), '2026-02-28');
eq('31 Jan to 29 Feb in a leap year', L.addMonths('2028-01-31', 1), '2028-02-29');
eq('31 Mar plus a month', L.addMonths('2026-03-31', 1), '2026-04-30');
eq('15 Jan plus 12 months', L.addMonths('2026-01-15', 12), '2027-01-15');

/* 4. status of an unpaid row */
var row = { n: 1, dueDate: '2026-03-10', amount: 100, paidDate: null };
eq('paid when a paid date is set', L.statusOf({ dueDate: '2026-03-10', amount: 100, paidDate: '2026-03-09' }, '2026-03-20'), 'paid');
eq('overdue after the due date', L.statusOf(row, '2026-03-11'), 'overdue');
eq('due soon within a week', L.statusOf(row, '2026-03-05'), 'due-soon');
eq('pending when it is far away', L.statusOf(row, '2026-02-01'), 'pending');
eq('due today counts as due soon, not late', L.statusOf(row, '2026-03-10'), 'due-soon');

/* 5. contract totals and the next due row */
var c = { customer: 'Test', total: 1000, down: 100, schedule: s1 };
s1[0].paidDate = '2026-01-14';
var sum = L.summarise(c, '2026-02-20');
eq('paid so far', sum.paid, 300);
eq('remaining', sum.remaining, 600);
eq('one installment overdue', sum.overdueCount, 1);
eq('days late of the worst row', sum.lateDays, 5);
eq('next due is the February row', sum.nextDue.dueDate, '2026-02-15');
eq('progress percent', sum.progress, 30);
eq('not done while money is left', sum.done, false);

/* 6. everything paid closes the contract */
s1[1].paidDate = '2026-02-15';
s1[2].paidDate = '2026-03-15';
eq('done when nothing is left', L.summarise(c, '2026-04-01').done, true);

/* 7. bad input is rejected instead of producing a wrong schedule */
throws('zero total rejected', function () { L.buildSchedule({ total: 0, months: 3, startDate: '2026-01-01' }); });
throws('zero months rejected', function () { L.buildSchedule({ total: 500, months: 0, startDate: '2026-01-01' }); });
throws('fractional months rejected', function () { L.buildSchedule({ total: 500, months: 2.5, startDate: '2026-01-01' }); });
throws('down payment equal to the total rejected', function () { L.buildSchedule({ total: 500, down: 500, months: 2, startDate: '2026-01-01' }); });
throws('impossible date rejected', function () { L.buildSchedule({ total: 500, months: 2, startDate: '2026-02-30' }); });

/* 8. form validation collects every problem at once */
var errs = L.validateContract({ customer: '', total: 0, down: -5, months: 0, startDate: '' });
eq('every problem reported at once', errs.length, 5);
eq('a complete contract has no errors', L.validateContract({ customer: 'Ali', total: 900, down: 0, months: 3, startDate: '2026-01-01' }), []);

console.log('');
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed === 0 ? 0 : 1);
