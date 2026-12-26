// Compares the simulator with three results from queueing theory. Mean waits, in serving times.
import { play, random } from '../site/js/queue.js';

const erlangC = (k, load) => {
  let term = 1, sum = 1;
  for (let i = 1; i < k; i++) { term *= load / i; sum += term; }
  const last = (term * load) / k / (1 - load / k);
  return last / (sum + last);
};

function meanWait(counters, perMinute, seed, fixed = false) {
  const n = 400000, r = random(seed), exp = () => -Math.log(1 - r());
  let t = 0;
  const people = Array.from({ length: n }, () => ({ group: 0, after: (t += exp() / perMinute), need: fixed ? 1 : exp() }));
  const day = play(people, [0], { counters });
  let sum = 0;
  for (let i = 5000; i < n; i++) sum += day.start[i] - day.at[i];
  return sum / (n - 5000);
}

const average = (f) => [5, 9, 13, 17, 21].map(f).reduce((a, b) => a + b) / 5;
const rows = [
  ['One counter', 4, average((s) => meanWait(1, 0.8, s))],
  ['Four counters', erlangC(4, 3.2) / 0.8, average((s) => meanWait(4, 3.2, s))],
  ['One counter, fixed serving time', 2, average((s) => meanWait(1, 0.8, s, true))],
];
for (const [name, formula, simulated] of rows) {
  const apart = (Math.abs(simulated - formula) / formula) * 100;
  console.log(`${name}: formula ${formula.toFixed(3)}, simulator ${simulated.toFixed(3)}, ${apart.toFixed(1)}% apart`);
}
