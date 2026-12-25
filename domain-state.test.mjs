import assert from 'node:assert/strict';
import { FEEL, orbRadius, chargedAt, awaken, reveal, cancel, close, crossing, flight, flightRadius, initial, journey, press, release, step, timing } from './domain-state.js';

const run = (s, seconds) => {
  for (let i = 0; i < Math.round(seconds * 120); i++) s = step(s, 1 / 120);
  return s;
};

const start = awaken();
assert.equal(reveal(start), 0);
const halfway = run(start, FEEL.awaken / 2);
assert.ok(Math.abs(reveal(halfway) - .5) < .01);
assert.equal(press(halfway).phase, 'awakening');
assert.equal(release(halfway).phase, 'awakening');
assert.equal(run(start, FEEL.awaken + .1).phase, 'idle');
assert.equal(reveal(initial()), 1);

const early = release(run(press(initial()), FEEL.chargeTime * FEEL.threshold * 0.8));
assert.equal(early.phase, 'idle', 'let go too early: no domain');
assert.equal(run(early, 1).charge, 0, 'and the charge drains');

assert.equal(release(chargedAt(1.499)).phase, 'idle');
assert.equal(release(chargedAt(1.5)).phase, 'strike');
assert.equal(release(run(press(initial()), 1.5)).phase, 'strike');
assert.equal(press(early).charge, 0, 'no carried charge on a second press');
assert.equal(release(step(press(early), 1.4)).phase, 'idle');
assert.equal(chargedAt(2).charge, .8);
assert.deepEqual(chargedAt(9), chargedAt(2.5));
assert.ok(orbRadius(1) >= 3*.2 && orbRadius(1) <= 4*.2);
assert.equal(orbRadius(0), .164);
for (let i=1; i<=500; i++) assert.ok(orbRadius(i/500)>orbRadius((i-1)/500));

assert.deepEqual([1.5, 2, 2.5, 2.75, 9].map(timing), [0, 50, 100, 75, 0]);

const full = run(press(initial()), 2.5);
assert.equal(full.charge, 1, 'charge is capped');
assert.equal(cancel(full).phase, 'idle', 'a cancelled press never opens');

let s = release(full);
assert.equal(s.phase, 'strike');
assert.equal(journey(s), 0);
for (const amount of [.6,.8,1]) {
  const start = release(chargedAt(FEEL.chargeTime*amount));
  const firstFrame = step(start, 1/60);
  assert.ok(flight(firstFrame) > 0 && journey(firstFrame) > 0);
  for (const aspect of [375/812, 1.6]) {
    const r = orbRadius(amount) * Math.min(1,aspect/1.06);
    assert.equal(flightRadius(amount,aspect,0), r);
    assert.equal(flightRadius(amount,aspect,flight(step(start,.18))), r);
    assert.ok(flightRadius(amount,aspect,.5) < r);
  }
}
s = step(s, FEEL.travel);
assert.equal(s.phase, 'open');
assert.equal(journey(s), 1);
assert.equal(press(s), s);
assert.equal(step(s, .499).phase, 'open');
let w = step(s, .5);
assert.equal(w.phase, 'entering');
assert.equal(crossing(w), 0);
assert.equal(close(w), w);
assert.ok(Math.abs(step(s, .55).t - .05) < 1e-8, 'carry time across frames');
assert.equal(step(release(full), 99).phase, 'void', 'reduced motion skips to the valley');
assert.equal(run(release(full), FEEL.travel + .5 + FEEL.enter + .1).phase, 'void');
w = run(w, FEEL.enter + .1);
assert.equal(w.phase, 'void');
assert.equal(crossing(w), 1);
assert.equal(journey(close(w)), 0, 'leaving the white goes straight home, not back past the gate');
assert.deepEqual(run(close(w), FEEL.close + .1).phase, 'idle');

let last = 0;
for (let f = release(full), i = 0; i < 2000; i++) {
  f = step(f, 1 / 240);
  assert.ok(journey(f) >= last && flight(f) <= 1, 'the camera never moves backwards on the way in');
  last = journey(f);
}
console.log('ok');
