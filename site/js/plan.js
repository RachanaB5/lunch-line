// The visitor's lunch: the example it opens with, the checks on what they type, and the link that carries it.
export const EXAMPLE = {
  college: 'Example college', counters: 4, seconds: 12, minutes: 45, eat: 15,
  groups: [['CSE second year', 240], ['CSE third year', 210], ['ECE second year', 165], ['Mechanical second year', 130], ['Design first year', 95]].map(([name, size]) => ({ name, size, start: 780, fixed: false })),
};
export const LIMITS = { counters: [1, 30, 'Counters'], seconds: [2, 120, 'Seconds for each student'], minutes: [15, 120, 'The break'], eat: [5, 60, 'Time to eat'] };
export const MOST = 8;

/** What is wrong with a plan, as [field, message] pairs. An empty list means it can be played. */
export function problems(p) {
  const out = [];
  for (const [k, [lo, hi, label]] of Object.entries(LIMITS)) if (!Number.isInteger(p[k]) || p[k] < lo || p[k] > hi) out.push([k, `${label} must be a whole number from ${lo} to ${hi}.`]);
  if (p.eat >= p.minutes) out.push(['eat', 'Time to eat must be shorter than the break.']);
  if (!p.groups.length || p.groups.length > MOST) out.push(['groups', `Add between 1 and ${MOST} groups.`]);
  p.groups.forEach((g, i) => { if (!g.name.trim()) out.push([`name${i}`, 'Give this group a name.']); if (!Number.isInteger(g.size) || g.size < 1 || g.size > 1500) out.push([`size${i}`, 'Students must be a whole number from 1 to 1500.']); if (!Number.isInteger(g.start) || g.start < 360 || g.start > 1320) out.push([`start${i}`, 'The break must begin between 6 am and 10 pm.']); });
  if (p.groups.reduce((n, g) => n + (g.size || 0), 0) > 4000) out.push(['groups', 'This page can play up to 4000 students in one go.']);
  return out;
}
export function write(p) { const q = new URLSearchParams({ n: p.college, c: p.counters, s: p.seconds, m: p.minutes, e: p.eat }); p.groups.forEach((g) => q.append('g', [g.name.replace(/~/g, ' '), g.size, g.start, g.fixed ? 1 : 0].join('~'))); return `#${q}`; }
export function read(hash) {
  const q = new URLSearchParams(String(hash).replace(/^#/, '')); if (!q.has('g')) return null;
  const p = { college: (q.get('n') || 'My college').slice(0, 80), counters: Number(q.get('c')), seconds: Number(q.get('s')), minutes: Number(q.get('m')), eat: Number(q.get('e')), groups: q.getAll('g').slice(0, MOST).map((x) => { const [name, size, start, fixed] = x.split('~'); return { name: name.slice(0, 60), size: Number(size), start: Number(start), fixed: fixed === '1' }; }) };
  return problems(p).length ? null : p;
}
export const clock = (m) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(Math.floor(m % 60)).padStart(2, '0')} ${m % 1440 < 720 ? 'am' : 'pm'}`;
export const toInput = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const fromInput = (v) => { const [h, m] = v.split(':').map(Number); return v ? h * 60 + m : NaN; };
export const by = (d) => `${Math.abs(d)} minutes ${d < 0 ? 'earlier' : 'later'}`;
