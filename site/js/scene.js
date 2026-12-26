// One lunch break, drawn. Each dot is one student: they leave their seat in the class, stand in the
// queue, get food at a counter, then fill their seat. A full seat had time to eat. A red ring did not.
import { left, play } from './queue.js';

// The first five stay distinct for people with any type of colour blindness, in every pair. Groups are also named beside their seats.
export const COLOURS = ['#3086e8', '#8f4a22', '#5f9711', '#6818d8', '#d81891', '#0b7a75', '#b07d00', '#1d3f8f'];
const DOT = 8, R = 3, QUEUE_TOP = 48, LABEL = 24, GAP = 12, WALK = 1.2, RED = '#c1271b';
const ease = (x) => 1 - (1 - x) ** 3;

export class Scene {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); }
  load(people, groups, starts, options) {
    Object.assign(this, { people, groups, starts, options }); const d = (this.day = play(people, starts, options)), n = people.length;
    this.ate = new Uint8Array(n); this.rank = new Uint32Array(n); d.order.forEach((i, k) => (this.rank[i] = k)); this.begins = Float64Array.from(d.order, (i) => d.start[i]); this.comes = Float64Array.from(d.order, (i) => d.at[i]); this.ends = Float64Array.from(d.end).sort();
    for (let i = 0; i < n; i++) this.ate[i] = left(people[i], starts, options, d.end[i]) >= options.eat ? 1 : 0;
    this.from = Math.min(...starts); this.to = Math.max(this.ends[n - 1] + WALK, ...starts.map((s) => s + options.minutes)); this.peak = 0; for (let k = 0; k < n; k++) this.peak = Math.max(this.peak, k + 1 - below(this.begins, this.comes[k])); return this;
  }
  /** Height this scene needs at a given width, with room for a queue of `peak` people. */
  layout(width, peak) {
    this.w = width; this.cols = Math.floor((width - 4) / DOT); const rows = Math.ceil(peak / this.cols) || 1; let y = QUEUE_TOP + rows * DOT + 24; this.tops = this.groups.map((g) => { const top = y; y += LABEL + Math.ceil(g.size / this.cols) * DOT + GAP; return top; });
    this.h = y; const r = Math.min(devicePixelRatio || 1, 2); this.canvas.width = width * r; this.canvas.height = this.h * r; this.canvas.style.height = `${this.h}px`; this.g.setTransform(r, 0, 0, r, 0, 0); return this.h;
  }
  seat(p) { return [6 + (p.seat % this.cols) * DOT, this.tops[p.group] + LABEL + 4 + Math.floor(p.seat / this.cols) * DOT]; }
  spot(k) { k = Math.max(0, k); const row = Math.floor(k / this.cols), c = k % this.cols, turn = Math.min(1, Math.max(0, c - (this.cols - 1))); const x = Math.min(c, this.cols - 1); return [6 + (row % 2 ? this.cols - 1 - x : x) * DOT, QUEUE_TOP + (row + turn) * DOT]; }
  desk(c) { const k = this.options.counters, w = Math.min(56, (this.w - (k - 1) * 6) / k); return [c * (w + 6), w]; }
  /** Numbers for the words around the picture. */
  counts(t) { let out = 0; const d = this.day; for (let i = 0; i < this.people.length; i++) if (!this.ate[i] && d.end[i] <= t) out++; return { waiting: Math.max(0, below(this.comes, t) - below(this.begins, t)), out }; }
  draw(t) {
    const { g, day: d, people, options: o } = this; g.clearRect(0, 0, this.w, this.h); g.lineWidth = 1.4;
    const done = below(this.begins, t), last = done ? this.begins[done - 1] : t, next = this.begins[done] ?? t, gone = done - 1 + (next > last ? Math.min(1, (t - last) / (next - last)) : 1);
    for (let c = 0; c < o.counters; c++) { const [x, w] = this.desk(c); g.fillStyle = '#c4ced6'; g.beginPath(); g.roundRect(x, 4, w, 24, 6); g.fill(); }
    g.font = "500 14px 'Geist Variable', sans-serif"; g.textBaseline = 'top';
    this.groups.forEach((grp, i) => { g.fillStyle = '#16202a'; g.textAlign = 'left'; g.fillText(fit(g, grp.name, this.w - 90), 2, this.tops[i]); g.fillStyle = '#4b5863'; g.textAlign = 'right'; g.fillText(this.labels[i], this.w - 2, this.tops[i]); });
    const seats = new Path2D(), rings = new Path2D(), dots = this.groups.map(() => new Path2D()), dot = (p, x, y) => { p.moveTo(x + R, y); p.arc(x, y, R, 0, 7); };
    for (let i = 0; i < people.length; i++) {
      const p = people[i], [sx, sy] = this.seat(p), at = d.at[i], start = d.start[i], end = d.end[i];
      if (t >= end + WALK) { if (this.ate[i]) dot(dots[p.group], sx, sy); else { rings.moveTo(sx + R - 0.5, sy); rings.arc(sx, sy, R - 0.5, 0, 7); } continue; }
      dot(seats, sx, sy); if (t < at - WALK) continue; let x, y;
      if (t < at) { const [qx, qy] = this.spot(this.rank[i] - below(this.begins, at)), k = ease((t - at + WALK) / WALK); x = sx + (qx - sx) * k; y = sy + (qy - sy) * k; }
      else if (t < start) [x, y] = this.spot(this.rank[i] - 1 - gone);
      else { const [cx, w] = this.desk(d.counter[i]); x = cx + w / 2; y = 16; if (t >= end) { const k = ease((t - end) / WALK); x += (sx - x) * k; y += (sy - y) * k; } }
      dot(dots[p.group], x, y);
    }
    g.fillStyle = '#dbe2e8'; g.fill(seats); dots.forEach((p, i) => { g.fillStyle = COLOURS[i]; g.fill(p); }); g.strokeStyle = RED; g.stroke(rings);
  }
}
/** How many numbers in a sorted list are at or below t. */
export function below(list, t) { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m] <= t) a = m + 1; else b = m; } return a; }
function fit(g, text, w) { if (g.measureText(text).width <= w) return text; while (text && g.measureText(`${text}…`).width > w) text = text.slice(0, -1); return `${text}…`; }
