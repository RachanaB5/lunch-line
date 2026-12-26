import { measure, play, students } from './queue.js';
import { EXAMPLE, LIMITS, MOST, by, clock, fromInput, problems, read, toInput, write } from './plan.js';
import { COLOURS, Scene } from './scene.js';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const copyOf = (p) => ({ ...p, groups: p.groups.map((g) => ({ ...g })) });
const ICON = { play: '<svg class="i" viewBox="0 0 256 256" aria-hidden="true"><path d="M240 128a15.74 15.74 0 0 1-7.6 13.51L88.32 229.65a16 16 0 0 1-16.2.3A15.86 15.86 0 0 1 64 216.13V39.87a15.86 15.86 0 0 1 8.12-13.82 16 16 0 0 1 16.2.3l144.08 88.14A15.74 15.74 0 0 1 240 128Z"/></svg>', pause: '<svg class="i" viewBox="0 0 256 256" aria-hidden="true"><path d="M216 48v160a16 16 0 0 1-16 16h-40a16 16 0 0 1-16-16V48a16 16 0 0 1 16-16h40a16 16 0 0 1 16 16ZM96 32H56a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h40a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16Z"/></svg>' };

let plan = read(location.hash) || copyOf(EXAMPLE), result = null, ask = 0, timer = 0, t = 0, playing = false, last = 0;
const scenes = [new Scene($('#now')), new Scene($('#new'))], worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
const options = () => ({ counters: plan.counters, seconds: plan.seconds, minutes: plan.minutes, eat: plan.eat });

/* ---- the form ---- */
function drawForm() {
  for (const k of [...Object.keys(LIMITS), 'college']) $(`#${k}`).value = plan[k];
  $('.groups').innerHTML = plan.groups.map((g, i) => `<div class="group" data-i="${i}"><i class="chip" style="background:${COLOURS[i]}"></i>
    <div class="field name"><label class="caption-1 soft" for="name${i}">Group</label><input id="name${i}" type="text" maxlength="60" value="${esc(g.name)}"></div>
    <div class="field"><label class="caption-1 soft" for="size${i}">Students</label><input id="size${i}" type="number" inputmode="numeric" min="1" max="1500" value="${g.size}"></div>
    <div class="field"><label class="caption-1 soft" for="start${i}">Break begins</label><input id="start${i}" type="time" value="${toInput(g.start)}"></div>
    <label class="fix body-6"><input type="checkbox" id="fixed${i}" ${g.fixed ? 'checked' : ''}>Cannot move</label>
    <button class="btn plain button-sm" type="button" data-remove aria-label="Remove ${esc(g.name)}" ${plan.groups.length === 1 ? 'disabled' : ''}>Remove</button><p class="err caption-1" data-err="g${i}"></p></div>`).join('');
  $('[data-add]').disabled = plan.groups.length >= MOST;
}
const whole = (v) => (v.trim() === '' ? NaN : Number(v));
document.addEventListener('input', ({ target: e }) => {
  if (e.id === 'time') { playing = false; t = from() + (e.value / 1000) * (to() - from()); return drawPlayer(); }
  const g = e.closest('.group'); if (g) { const x = plan.groups[g.dataset.i]; if (e.id.startsWith('name')) x.name = e.value; else if (e.id.startsWith('size')) x.size = whole(e.value); else if (e.id.startsWith('start')) x.start = fromInput(e.value); else if (e.id.startsWith('fixed')) x.fixed = e.checked; }
  else if (e.id === 'college') { plan.college = e.value; save(); return result && drawSheet(); } else if (LIMITS[e.id]) plan[e.id] = whole(e.value); else return; changed(300);
});
$('.groups').addEventListener('click', (e) => { if (!e.target.matches('[data-remove]')) return; plan.groups.splice(e.target.closest('.group').dataset.i, 1); drawForm(); changed(0); });
$('[data-add]').onclick = () => { const at = plan.groups.at(-1); plan.groups.push({ name: `Group ${plan.groups.length + 1}`, size: 60, start: Number.isInteger(at.start) ? at.start : 780, fixed: false }); drawForm(); $(`#name${plan.groups.length - 1}`).select(); changed(0); };
$('[data-example]').onclick = () => { plan = copyOf(EXAMPLE); drawForm(); changed(0); };

function changed(wait) {
  const bad = problems(plan); $$('[data-err]').forEach((p) => (p.textContent = '')); $$('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
  for (const [field, text] of bad) { const row = field.match(/^(?:name|size|start)(\d)$/), p = $(`[data-err="${row ? `g${row[1]}` : field}"]`); if (p && !p.textContent) p.textContent = text; document.getElementById(field)?.setAttribute('aria-invalid', 'true'); }
  clearTimeout(timer); if (bad.length) return; save(); $$('#finding, #short').forEach((x) => x.classList.add('busy')); timer = setTimeout(() => worker.postMessage({ id: ++ask, groups: plan.groups, options: options() }), wait);
}
const save = () => history.replaceState(null, '', write(plan));
worker.onmessage = ({ data }) => { if (data.id !== ask) return; result = data.result; show(); };
worker.onerror = () => { $('#finding').classList.remove('busy'); $('#finding').innerHTML = '<p class="body-1">The search could not start</p><p class="body-3 soft">Reload the page and try again.</p>'; };

/* ---- the answer ---- */
const moves = () => plan.groups.map((g, i) => ({ g, i, d: result.starts[i] - result.now[i] })).filter((m) => m.d);
const listed = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const sentence = () => `Move ${listed(moves().map((m) => `${m.g.name} ${by(m.d)}`))}`;
function show() {
  const f = $('#finding'), b = Math.round(result.before.missed), a = Math.round(result.after.missed), n = moves(), extra = result.counters - plan.counters; $$('#finding, #short').forEach((x) => x.classList.remove('busy'));
  const pair = `<p class="pair num"><span><b class="heading-2">${b}</b><span class="body-6 soft">miss lunch today</span></span><span><b class="heading-2">${a}</b><span class="body-6 soft">after the change</span></span></p>`;
  const more = extra > 0 ? `<p class="body-6 soft">Without moving anyone, it would take ${result.counters} counters instead of ${plan.counters}.</p>` : '';
  f.innerHTML = result.fine ? `<p class="heading-5">This timetable already works</p><p class="body-3 soft">On an average day ${b ? `about ${some(b, 'student')} of ${result.total} run` : `nobody of ${result.total} runs`} out of time. There is no need to change it.</p>`
    : !n.length ? `<p class="heading-5">Moving breaks does not help here</p><p class="body-3 soft">${b} of ${result.total} students miss lunch on an average day.</p>${more}`
    : `<p class="heading-5">${esc(sentence())}</p>${pair}${result.enough ? '' : '<p class="body-6">This is the best three moves can do. The line is still too long.</p>'}${more}`;
  $('#short').innerHTML = `<p class="title-3">${n.length ? esc(sentence()) : result.fine ? 'This timetable already works' : 'Moving breaks does not help here'}</p><p class="body-6 soft num">${b} miss lunch today${n.length ? `, ${a} after the change` : ''}</p><button class="btn plain button-sm" type="button">Watch it play</button>`;
  $('#short button').onclick = () => { t = from(); playing = !still; last = 0; drawPlayer(); $('.floor').scrollIntoView(); };
  typical(); drawSheet();
}
/** Play the day that is closest to the average, so the picture and the numbers agree. */
function typical() {
  let best = null; for (let s = 101; s <= 300 && !(best && best.off < 0.6); s++) { const p = students(plan.groups, options(), s), m = [result.now, result.starts].map((x) => measure(p, x, play(p, x, options()), options()).missed), off = Math.abs(m[0] - result.before.missed) + 3 * Math.abs(m[1] - result.after.missed); if (!best || off < best.off) best = { p, off }; }
  const same = !moves().length; [result.now, result.starts].forEach((starts, i) => { scenes[i].load(best.p, plan.groups, starts, options()); scenes[i].labels = starts.map((s, g) => (i && s !== result.now[g] ? `${clock(s)}, ${by(s - result.now[g]).replace('minutes', 'min')}` : clock(s))); });
  $('#new').closest('figure').hidden = same; $('.floor').classList.toggle('one', same); size(); t = still ? to() : from(); playing = !still; last = 0; drawPlayer();
}
const from = () => Math.min(...scenes.map((s) => s.from)), to = () => Math.max(...scenes.map((s) => s.to));
function size() { if (!result) return; const peak = Math.max(...scenes.map((s) => s.peak)); scenes.forEach((s) => { const w = Math.floor(s.canvas.parentElement.clientWidth - 48); if (w > 0) s.layout(w, peak); }); }
function drawPlayer() {
  if (!result) return; scenes.forEach((s, i) => { if (s.canvas.closest('figure').hidden) return; s.draw(t); const c = s.counts(t); $(`[data-live="${i}"]`).innerHTML = `<span>${c.waiting} in line</span><span class="${c.out ? 'bad' : ''}">${c.out} ran out of time</span>`; s.canvas.setAttribute('aria-label', `${i ? 'With the change' : 'Today'}: at ${clock(t)}, ${c.waiting} students are in line and ${c.out} have run out of time.`); });
  $('[data-clock]').textContent = clock(t); $('#time').value = Math.round(((t - from()) / (to() - from())) * 1000); $('#time').setAttribute('aria-valuetext', clock(t)); $('#time').style.setProperty('--p', `${((t - from()) / (to() - from())) * 100}%`);
  const b = $('[data-play]'), name = playing ? 'Pause' : 'Play'; if (b.getAttribute('aria-label') !== name || !b.innerHTML) { b.innerHTML = playing ? ICON.pause : ICON.play; b.setAttribute('aria-label', name); }
}
$('[data-play]').onclick = () => { if (!result) return; if (!playing && t >= to()) t = from(); playing = !playing; last = 0; drawPlayer(); };
let seen = true; new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; }).observe($('.floor'));
requestAnimationFrame(function frame(now) { if (playing && seen && result) { if (last) { t = Math.min(to(), t + ((now - last) / 1000) * ((to() - from()) / 18)); if (t >= to()) playing = false; drawPlayer(); } last = now; } requestAnimationFrame(frame); });
new ResizeObserver(() => { if (result && Math.floor(scenes[0].canvas.parentElement.clientWidth - 48) !== scenes[0].w) { size(); drawPlayer(); } }).observe($('.floor'));

/* ---- the page for the office ---- */
function drawSheet() {
  const b = Math.round(result.before.missed), a = Math.round(result.after.missed), n = moves(), o = plan, r = (x) => Math.round(x);
  $('#sheet').innerHTML = `<h3 class="heading-6">${esc(plan.college.trim() || 'My college')}: a better lunch timetable</h3>
    <p class="body-3">${n.length ? `<b>${esc(sentence())}.</b> On an average day, students who have less than ${o.eat} minutes left to eat fall from ${b} to ${a}, out of ${result.total}. The average wait falls from ${r(result.before.wait)} to ${r(result.after.wait)} minutes.` : `The current timetable is the best one found. On an average day, ${b} of ${result.total} students have less than ${o.eat} minutes left to eat.`}</p>
    <div class="scroll"><table class="body-6 num"><thead><tr><th scope="col">Group</th><th scope="col">Students</th><th scope="col">Break now</th>${n.length ? '<th scope="col">Proposed</th>' : ''}<th scope="col">Miss lunch now</th>${n.length ? '<th scope="col">After</th>' : ''}</tr></thead><tbody>${plan.groups.map((g, i) => `<tr><th scope="row">${esc(g.name)}</th><td>${g.size}</td><td>${clock(result.now[i])}</td>${n.length ? `<td>${result.starts[i] !== result.now[i] ? `<mark>${clock(result.starts[i])}</mark>` : 'No change'}</td>` : ''}<td>${r(result.before.groups[i].missed)}</td>${n.length ? `<td>${r(result.after.groups[i].missed)}</td>` : ''}</tr>`).join('')}</tbody></table></div>
    ${result.counters > o.counters ? `<p class="body-6">To do the same without changing the timetable, the canteen would need ${result.counters} counters instead of ${o.counters}.</p>` : ''}
    <p class="body-6 soft">How this was worked out: a simulation of ${some(o.counters, 'open counter')}, ${o.seconds} seconds to serve each student and a ${o.minutes} minute break, averaged over 40 simulated days. Students are assumed to arrive over the first 20 minutes. It is an estimate, so try it for a week and count again.</p><p class="body-6 soft printed">${esc(location.href)}</p>`;
}
$('[data-print]').onclick = () => print();
$('[data-link]').onclick = async () => { save(); const s = $('[data-linked]'); try { await navigator.clipboard.writeText(location.href); s.textContent = 'Link copied. It opens with your numbers.'; } catch { s.textContent = 'The link is in your address bar. Copy it from there.'; } };

/* ---- timing a real counter ---- */
let taps = []; const box = $('.timer');
$('[data-timer]').onclick = (e) => { box.hidden = !box.hidden; taps = []; $('[data-taps]').textContent = ''; $('[data-use]').disabled = true; e.currentTarget.setAttribute('aria-expanded', String(!box.hidden)); };
$('[data-tap]').onclick = () => { taps.push(performance.now()); const n = taps.length - 1, s = n ? (taps.at(-1) - taps[0]) / 1000 / n : 0; $('[data-taps]').textContent = n ? `${some(n, 'student')}, ${s.toFixed(1)} seconds each${n < 5 ? `. ${5 - n} more to go` : ''}` : 'Started. Tap for the next student.'; $('[data-use]').disabled = n < 5; };
$('[data-use]').onclick = () => { const s = (taps.at(-1) - taps[0]) / 1000 / (taps.length - 1); plan.seconds = Math.min(120, Math.max(2, Math.round(s))); drawForm(); box.hidden = true; changed(0); };

/* ---- the rest of the page ---- */
$$('[data-go]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); $(a.getAttribute('href')).scrollIntoView(); }));
$$('.faq summary').forEach((s) => s.insertAdjacentHTML('beforeend', '<svg class="i" viewBox="0 0 256 256" aria-hidden="true"><path d="m213.66 101.66-80 80a8 8 0 0 1-11.32 0l-80-80a8 8 0 0 1 11.32-11.32L128 164.69l74.34-74.35a8 8 0 0 1 11.32 11.32Z"/></svg>'));
const p = $('.tag p'); p.innerHTML = p.innerHTML.split('<br>').map((l) => l.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' ')).join('<br>'); const ws = $$('.w', p); let queued = false;
const paint = () => { queued = false; const b = p.getBoundingClientRect(), k = (innerHeight * 0.85 - b.top) / (innerHeight * 0.42 + b.height * 0.5); ws.forEach((w, i) => w.classList.toggle('on', k * ws.length > i)); };
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true }); paint();
addEventListener('hashchange', () => { const n = read(location.hash); if (n) { plan = n; drawForm(); changed(0); } });
drawForm(); $('#finding').classList.add('busy'); worker.postMessage({ id: ++ask, groups: plan.groups, options: options() }); document.fonts?.ready.then(drawPlayer);
