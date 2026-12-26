# Lunch Line

Colleges give everyone the same lunch break, so the canteen gets a whole day's crowd in ten minutes. Lunch Line plays your college's queue and finds the smallest timetable change that gets nearly everyone fed.

Live site: https://lunch-line-tool.vercel.app

Demo video: https://youtu.be/x61wsI_G3Go

1. Enter each group, how many students it has and when its break begins.
2. Watch the same lunch played twice: with today's timetable, and with the change.
3. Print one page for the office, or send a link that opens with your numbers.

No AI, no server, no sign up and no dependencies. Your numbers stay in your browser.

## The example

840 students, 5 groups, 4 counters, 12 seconds to serve each student, a 45 minute break that begins at 1:00 pm for everyone, and 15 minutes needed to eat. These numbers are made up.

| | Today | With the change |
|---|---|---|
| Students with too little time left to eat | 280 | 8 |
| Average wait | 17 minutes | 7 minutes |

The change: one group goes 15 minutes earlier and one goes 5 minutes earlier. Without moving anyone, the canteen would need 6 counters instead of 4.

## How it works

* [`queue.js`](site/js/queue.js) plays one lunch break. Students walk over, join one line and take the next free counter.
* [`search.js`](site/js/search.js) moves breaks in 5 minute steps, by up to half an hour. It tries one group, then two, then three, and stops at the smallest change that feeds 98 of every 100. It carries on from the 60 best candidates of each round, so with two or three groups it can miss a slightly smaller change.
* It searches on 3 simulated days. The numbers on the page come from 40 other days, so a lucky day cannot win.
* [`scene.js`](site/js/scene.js) draws every student as a dot on a canvas. It plays the day closest to the average.

## Why the queue can be trusted

For simple queues the right answer is known. The tests compare the simulator with it:

* one counter, against the M/M/1 formula
* four counters, against Erlang C
* one counter with a fixed serving time, against Pollaczek and Khinchine

`npm run accuracy` averages five long runs of each. These are mean waits, with the serving time as the unit:

| | Formula | Simulator |
|---|---|---|
| One counter | 4.00 | 4.05 |
| Four counters | 0.75 | 0.76 |
| One counter, fixed serving time | 2.00 | 1.99 |

Other tests check that nobody is lost, that students are served in the order they arrive, that no counter rests while someone waits, that more counters never make lunch worse, and that the search never makes lunch worse.

## Run it

You need Node 22 or newer.

```bash
npm test
npm run dev    # http://localhost:8081
```

## Limits

* How students arrive is an assumption: 2 minutes to walk over, then about 4 more on average, and nobody later than 20 minutes in. Serving times vary by about a third. None of it is data from a college.
* Everyone waits for the next free counter, and nobody gives up and leaves.
* It does not know your labs, rooms or teachers. Tick "Cannot move" for a group that has to stay.
* It is an estimate. Try a change for a week and count again.

## Earlier work

Made for Cosmo Hacks 2026, for college students. The random number function and the idea of testing a queue against known formulas come from my [Triage Lab](https://github.com/RachanaB5/triage-lab), an emergency room simulator. Everything else was written for this project, with an AI coding assistant.

## Licence

MIT. The Geist font has its own licence in [`site/fonts`](site/fonts/LICENSE-geist.txt).
