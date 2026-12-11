# تقسيط — Installment tracker

A small shop sells a fridge for 24,000 with 4,000 down and eight monthly payments. Nobody writes the eight dates down, so the third payment gets missed and the shop only notices at the end.

This tracks it: a contract, its schedule, and which installment is paid, late, or still ahead. Runs in the browser with no server, no account and no monthly fee.

**Live demo:** https://eslamkaram-eg.github.io/taqseet/

## What it does

- A contract per customer: total, down payment, number of installments, first due date
- The schedule is generated once, with the due date of each installment
- Mark an installment paid (records today's date) or undo it
- Every installment shows its state: **paid**, **overdue**, **due soon** (within a week), **pending**
- Contract totals: collected, remaining, how many are late, and the worst delay in days
- Shop-wide totals at the top: contracts, collected, outstanding, late installments, next due date
- Search by customer or item
- Print the schedule in A4
- Arabic RTL interface with an English switch
- JSON backup and restore, everything stored in the browser

## The two rules that matter

**The schedule adds up to the cent.** 1,000 over three months is not 333.33 three times; it is 333.33, 333.33 and 333.34. Every installment is the same except the last, which takes the difference, so the sum always equals the financed amount.

**A month is a calendar month, not 30 days.** A contract starting on 31 January is due on 28 February (29 in a leap year), not 2 March. The day is kept where the month is long enough and clamped to the last day where it is not.

Both rules are in `logic.js` and both are covered by tests.

## Tests

`logic.js` is pure: no DOM, no storage. `test.js` runs it under Node.

```
$ node test.js
ok   3 months over 900
ok   due dates step by month
ok   333.33 x 2 then 333.34
ok   sum is exact
ok   31 Jan to 28 Feb
ok   31 Jan to 29 Feb in a leap year
ok   31 Mar plus a month
ok   15 Jan plus 12 months
ok   paid when a paid date is set
ok   overdue after the due date
ok   due soon within a week
ok   pending when it is far away
ok   due today counts as due soon, not late
ok   paid so far
ok   remaining
ok   one installment overdue
ok   days late of the worst row
ok   next due is the February row
ok   progress percent
ok   not done while money is left
ok   done when nothing is left
ok   zero total rejected
ok   zero months rejected
ok   fractional months rejected
ok   down payment equal to the total rejected
ok   impossible date rejected
ok   every problem reported at once
ok   a complete contract has no errors

28 passed, 0 failed
```

One of those tests failed the first time it ran: the form validation returns five problems for an empty contract and the test expected four. The test was wrong, the code was right, and the expectation was fixed rather than the assertion deleted.

## Stack

HTML, CSS and plain JavaScript. No framework, no build step, no dependencies. `logic.js` is a small UMD module so the same file runs in the page and in Node.

```
index.html   the page
style.css    layout, states, print stylesheet
logic.js     schedule, status and totals (pure functions)
app.js       state, rendering, storage, backup
test.js      the tests above
```

## Running it

Open `index.html` in a browser. For the tests:

```
node test.js
```

## Why it is built this way

An installment ledger is arithmetic and dates, and both are easy to get subtly wrong. Keeping them in a pure module means they can be tested without a browser, and the page only draws what the module returns.
