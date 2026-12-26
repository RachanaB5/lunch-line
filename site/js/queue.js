// A lunch break as a queue. No dependencies: the page, the search and the tests all run this.
// Times are minutes after midnight. Everyone waits in arrival order for the next free counter.

/** Small, fast, and the same everywhere, so two timetables can face exactly the same students. */
export function random(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Assumptions, not measurements. The page says so, and a visitor can change the first four.
export const DEFAULTS = {
  counters: 4, seconds: 12, minutes: 45, eat: 15,   // counters open, seconds to serve one student, length of the break, minutes needed to eat
  walk: 2, trickle: 4,                              // everyone needs 2 minutes to walk over, then they trickle in, 4 more minutes on average
  latest: 20,                                       // nobody comes later than 20 minutes into the break
  spread: 0.35,                                     // how much serving times vary from one student to the next
};

/** The students of one day: who they are, how long after the bell they arrive, how long they take to serve. */
export function students(groups, opt = {}, seed = 1) {
  const o = { ...DEFAULTS, ...opt }, out = [];
  groups.forEach((g, group) => {
    const r = random(seed * 7919 + group * 104729), exp = () => -Math.log(1 - r());
    for (let i = 0; i < g.size; i++) {
      const after = Math.min(o.latest, o.walk + exp() * o.trickle), z = Math.sqrt(2 * exp()) * Math.cos(2 * Math.PI * r());
      out.push({ group, seat: i, after, need: (o.seconds / 60) * Math.exp(o.spread * z - o.spread ** 2 / 2) });
    }
  });
  return out;
}

/** Play the day. Each group's break begins at starts[group]. Returns arrival, start and end for every student. */
export function play(people, starts, opt = {}) {
  const o = { ...DEFAULTS, ...opt }, n = people.length, at = new Float64Array(n), order = new Uint32Array(n), start = new Float64Array(n), end = new Float64Array(n), counter = new Uint8Array(n), free = new Float64Array(o.counters);
  for (let i = 0; i < n; i++) { at[i] = starts[people[i].group] + people[i].after; order[i] = i; }
  order.sort((a, b) => at[a] - at[b] || a - b);
  for (let k = 0; k < n; k++) {
    const i = order[k]; let c = 0; for (let j = 1; j < free.length; j++) if (free[j] < free[c]) c = j;   // the counter that is free first
    start[i] = Math.max(at[i], free[c]); end[i] = free[c] = start[i] + people[i].need; counter[i] = c;
  }
  return { at, start, end, order, counter };
}

/** Minutes a student has left to eat once they have their food. */
export const left = (person, starts, o, end) => starts[person.group] + o.minutes - end;

/** How the day went, for everyone and for each group. A student "misses out" with less time left than eating takes. */
export function measure(people, starts, day, opt = {}) {
  const o = { ...DEFAULTS, ...opt }, groups = starts.map(() => ({ n: 0, missed: 0, wait: 0 })); let missed = 0, wait = 0, longest = 0;
  people.forEach((p, i) => {
    const w = day.start[i] - day.at[i], out = left(p, starts, o, day.end[i]) < o.eat, g = groups[p.group];
    g.n++; g.wait += w; wait += w; if (w > longest) longest = w; if (out) { missed++; g.missed++; }
  });
  groups.forEach((g) => (g.wait /= g.n || 1));
  return { n: people.length, missed, wait: wait / (people.length || 1), longest, groups };
}

/** The average of several days, each with different luck. */
export function average(groups, starts, opt, days) {
  const sum = { n: 0, missed: 0, wait: 0, longest: 0, groups: groups.map(() => ({ n: 0, missed: 0, wait: 0 })) };
  for (const people of days) { const m = measure(people, starts, play(people, starts, opt), opt); sum.n = m.n; sum.missed += m.missed; sum.wait += m.wait; sum.longest += m.longest; m.groups.forEach((g, i) => { sum.groups[i].n = g.n; sum.groups[i].missed += g.missed; sum.groups[i].wait += g.wait; }); }
  const d = days.length; sum.missed /= d; sum.wait /= d; sum.longest /= d; sum.groups.forEach((g) => { g.missed /= d; g.wait /= d; }); return sum;
}
