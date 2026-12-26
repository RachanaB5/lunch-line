// Finds the smallest timetable change that gets nearly everyone fed.
// It looks on a few practice days, then judges the winner on 40 other days it has never seen.
import { DEFAULTS, average, students } from './queue.js';

export const GOAL = 0.98;                       // this share of students must have time to eat
export const STEP = 5, REACH = 30;              // breaks move in 5 minute steps, by half an hour at most
const PRACTICE = [1, 2, 3], JUDGE = Array.from({ length: 40 }, (_, i) => 101 + i);

const moved = (starts, now) => starts.reduce((n, s, i) => n + (s !== now[i]), 0);
const minutes = (starts, now) => starts.reduce((n, s, i) => n + Math.abs(s - now[i]), 0);
/** Smaller is better: enough students fed first, then fewer groups moved, then fewer minutes. */
export function better(a, b) {
  if (a.enough !== b.enough) return a.enough;
  if (!a.enough) return a.missed < b.missed - 0.5 || (Math.abs(a.missed - b.missed) <= 0.5 && a.cost < b.cost);
  return a.groups !== b.groups ? a.groups < b.groups : a.minutes !== b.minutes ? a.minutes < b.minutes : a.missed < b.missed;
}

export function search(groups, opt = {}) {
  const o = { ...DEFAULTS, ...opt }, now = groups.map((g) => g.start), total = groups.reduce((n, g) => n + g.size, 0), limit = total * (1 - GOAL);
  const practice = PRACTICE.map((s) => students(groups, o, s)), judge = JUDGE.map((s) => students(groups, o, s)); let tried = 0;
  const score = (starts, days = practice, options = o) => { tried++; const m = average(groups, starts, options, days); return { starts, missed: m.missed, enough: m.missed <= limit, groups: moved(starts, now), minutes: minutes(starts, now), cost: moved(starts, now) * 100 + minutes(starts, now) }; };
  const shifts = []; for (let d = STEP; d <= REACH; d += STEP) shifts.push(-d, d);
  let best = score(now), front = [best];
  // Move one group, then a second and a third, carrying on from the most promising ones.
  for (let round = 1; round <= Math.min(3, groups.length) && !best.enough; round++) {
    const seen = new Set(), next = [];
    for (const f of front) for (let g = 0; g < groups.length; g++) { if (f.starts[g] !== now[g] || groups[g].fixed) continue; for (const d of shifts) { const s = [...f.starts]; s[g] = now[g] + d; const key = s.join(); if (seen.has(key)) continue; seen.add(key); next.push(score(s)); } }
    next.sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0)); if (next.length && better(next[0], best)) best = next[0]; front = next.sort((a, b) => a.missed - b.missed || a.cost - b.cost).slice(0, 60);
  }
  const before = average(groups, now, o, judge), after = average(groups, best.starts, o, judge);
  // How many counters would do as well with no change to the timetable?
  let counters = o.counters; while (counters < 40 && average(groups, now, { ...o, counters }, judge.slice(0, 10)).missed > Math.max(after.missed, limit)) counters++;
  return { now, starts: best.starts, before, after, fine: before.missed <= limit, enough: after.missed <= limit * 1.25, counters, tried, total };
}
