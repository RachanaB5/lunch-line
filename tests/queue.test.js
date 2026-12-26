import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, average, left, measure, play, random, students } from '../site/js/queue.js';
import { search } from '../site/js/search.js';
import { read, write } from '../site/js/plan.js';

const near = (a, b, share, what) => assert.ok(Math.abs(a - b) <= Math.abs(b) * share, `${what}: ${a} should be near ${b}`);
const erlangC = (k, load) => { let term = 1, sum = 1; for (let i = 1; i < k; i++) { term *= load / i; sum += term; } const last = (term * load) / k / (1 - load / k); return last / (sum + last); };

// A steady stream of random arrivals has a known answer, so the queue can be checked against it.
function steady(k, perMinute, mean, n, seed, fixed = false) {
  const r = random(seed), exp = () => -Math.log(1 - r()); let t = 0; const people = Array.from({ length: n }, () => ({ group: 0, after: (t += exp() / perMinute), need: fixed ? mean : exp() * mean }));
  const d = play(people, [0], { counters: k }); let w = 0, m = 0; for (let i = 5000; i < n; i++) { w += d.start[i] - d.at[i]; m++; } return w / m;
}
test('one counter matches the known answer for a random queue', () => near(steady(1, 0.8, 1, 400000, 5), 0.8 / (1 - 0.8), 0.06, 'mean wait'));
test('four counters match Erlang C', () => { const load = 3.2; near(steady(4, 3.2, 1, 400000, 9), erlangC(4, load) / (4 - load), 0.06, 'mean wait'); });
test('a fixed serving time halves the wait, as Pollaczek and Khinchine showed', () => near(steady(1, 0.8, 1, 400000, 5, true), 0.8 / (1 - 0.8) / 2, 0.06, 'mean wait'));

const groups = [{ name: 'A', size: 200, start: 780 }, { name: 'B', size: 150, start: 780 }, { name: 'C', size: 120, start: 795 }];
test('nobody is lost, served before arriving, or served twice at one counter', () => {
  const p = students(groups, {}, 3), d = play(p, [780, 780, 795], { counters: 3 }); assert.equal(p.length, 470);
  for (let i = 0; i < p.length; i++) { assert.ok(d.start[i] >= d.at[i]); assert.ok(d.end[i] > d.start[i]); }
  const events = []; p.forEach((_, i) => events.push([d.start[i], 1], [d.end[i], -1])); events.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let busy = 0; for (const [, x] of events) { busy += x; assert.ok(busy <= 3); }
});
test('students are served in the order they arrive, and no counter rests while someone waits', () => {
  const p = students(groups, {}, 4), d = play(p, [780, 780, 795], { counters: 3 }); for (let k = 1; k < d.order.length; k++) assert.ok(d.start[d.order[k]] >= d.start[d.order[k - 1]]);
  const ends = [...d.end].sort((a, b) => a - b); for (let i = 0; i < p.length; i++) if (d.start[i] > d.at[i] + 1e-9) assert.ok(ends.some((e) => Math.abs(e - d.start[i]) < 1e-9));
});
test('two timetables face exactly the same students', () => { assert.deepEqual(students(groups, {}, 8), students(groups, {}, 8)); assert.notDeepEqual(students(groups, {}, 8), students(groups, {}, 9)); });
test('average serving time is what was asked for', () => { const p = students([{ size: 60000, start: 0 }], { seconds: 12 }, 2); near(p.reduce((n, x) => n + x.need, 0) / p.length, 0.2, 0.02, 'serving time'); });
test('missing out means less time left than eating takes', () => { const p = [{ group: 0, after: 0, need: 30 }, { group: 0, after: 0, need: 1 }], o = { ...DEFAULTS, counters: 1, minutes: 45, eat: 15 }, d = play(p, [0], o); assert.equal(left(p[0], [0], o, d.end[0]), 15); assert.equal(measure(p, [0], d, o).missed, 1); });
test('more counters never make it worse', () => { const days = [1, 2, 3].map((s) => students(groups, {}, s)); let last = Infinity; for (let c = 1; c <= 8; c++) { const m = average(groups, [780, 780, 795], { counters: c }, days).missed; assert.ok(m <= last); last = m; } });

const crowd = [240, 210, 165, 130, 95].map((size, i) => ({ name: String(i), size, start: 780 }));
test('the search never makes lunch worse, and stays within its limits', () => { const r = search(crowd, {}); assert.ok(r.after.missed <= r.before.missed); r.starts.forEach((s, i) => { assert.ok(Math.abs(s - r.now[i]) <= 30); assert.equal(Math.abs(s - r.now[i]) % 5, 0); }); });
test('a lunch that already works is left alone', () => { const r = search([{ name: 'A', size: 60, start: 780 }], {}); assert.equal(r.fine, true); assert.deepEqual(r.starts, r.now); });
test('no single move does as well when the search moves two groups', () => {
  const r = search(crowd, { counters: 5, seconds: 11 }); const n = r.starts.filter((s, i) => s !== r.now[i]).length; if (n < 2 || !r.enough) return;
  const days = [1, 2, 3].map((s) => students(crowd, { counters: 5, seconds: 11 }, s)); for (let g = 0; g < crowd.length; g++) for (let d = -30; d <= 30; d += 5) { const s = [...r.now]; s[g] += d; assert.ok(average(crowd, s, { counters: 5, seconds: 11 }, days).missed > r.total * 0.02); }
});
test('a group that cannot move stays where it is', () => { const fixed = crowd.map((g, i) => ({ ...g, fixed: i < 2 })), r = search(fixed, {}); assert.equal(r.starts[0], r.now[0]); assert.equal(r.starts[1], r.now[1]); assert.ok(r.after.missed <= r.before.missed); });
test('a timetable survives the trip into a link and back', () => { const p = { college: 'St. Anne’s & Co', counters: 3, seconds: 14, minutes: 40, eat: 12, groups: [{ name: 'Year 1, maths; and more', size: 80, start: 755, fixed: true }, { name: 'B', size: 9, start: 800, fixed: false }] }; assert.deepEqual(read(write(p)), p); assert.equal(read('#nonsense'), null); assert.equal(read('#c=4&s=12&m=45&e=15&g=A~99999~780~0'), null); });
