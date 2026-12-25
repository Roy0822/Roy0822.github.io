// Five shadow-puppet animals of the Kiso valley. Every one is drawn from joints,
// facing right, with its feet at (0,0) and y pointing down.
const { sin, cos, PI, min, max, abs, hypot, atan2 } = Math;
const INK = '#15171d', SUN = '#c2412c';
const mix = (a, b, t) => a + (b - a) * t;
const part = x => x - Math.floor(x);
const ease = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (p, q, t) => [mix(p[0], q[0], t), mix(p[1], q[1], t)];

// A closed soft outline through the points.
function form(c, pts) {
  const n = pts.length, at = i => pts[(i + n) % n];
  c.beginPath();
  c.moveTo(...pts[0]);
  for (let i = 0; i < n; i++) {
    const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]);
  }
  c.fill();
}
function sharp(c, pts) {
  c.beginPath();
  pts.forEach(p => c.lineTo(...p));
  c.fill();
}
// A tapered limb: round joints, straight bones.
function limb(c, pts, r) {
  c.beginPath();
  pts.forEach(([x, y], i) => {
    c.moveTo(x + r[i], y);
    c.arc(x, y, r[i], 0, 2 * PI);
    if (!i) return;
    const [u, v] = pts[i - 1], d = hypot(x - u, y - v) || 1, nx = (v - y) / d, ny = (x - u) / d, s = r[i - 1], e = r[i];
    c.moveTo(u + nx * s, v + ny * s);
    c.lineTo(u - nx * s, v - ny * s);
    c.lineTo(x - nx * e, y - ny * e);
    c.lineTo(x + nx * e, y + ny * e);
    c.closePath();
  });
  c.fill('nonzero');
}
// The same along a cubic curve, with the thickness given as a function of 0..1.
function tube(c, [p, q, r, s], thick, n = 14) {
  const pts = [], rs = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    pts.push([0, 1].map(k => w[0] * p[k] + w[1] * q[k] + w[2] * r[k] + w[3] * s[k]));
    rs.push(thick(t));
  }
  limb(c, pts, rs);
}
function placed(c, [x, y], angle, draw) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  draw();
  c.restore();
}

// One leg: the hoof follows the gait, the cannon bone leans with it, and the
// two bones above are solved so the joints bend the way they do in life.
function leg(c, { x, y, a, b, cannon, rest, r, toe }, hind, foot, fold) {
  const reach = (x - (foot[0] - rest)) / -y;
  const lean = hind ? -.1 + reach * .8 + fold * .7 : reach * .9 + fold * .9;
  const top = [foot[0] + cannon * sin(lean), foot[1] - cannon * cos(lean)];
  const dx = top[0] - x, dy = top[1] - y, d = min(hypot(dx, dy), a + b - .01);
  const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(max(0, a * a - along * along)) * (hind ? 1 : -1);
  const len = hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
  limb(c, [[x, y], [x + ux * along + uy * out, y + uy * along - ux * out], top, foot], r);
  placed(c, foot, fold * (hind ? .5 : .9), () => sharp(c, toe));
}
const WALK = [0, .5, .25, .75], TROT = [0, .5, .5, 0]; // hind, hind, front, front
function legs(c, kind, cycle, amount, order = WALK, duty = .62, lifted) {
  order.forEach((shift, i) => {
    if (i === lifted) return;
    const hind = i < 2, spec = hind ? kind.hind : kind.front, p = part(cycle + shift);
    const swing = max(0, (p - duty) / (1 - duty)), air = sin(PI * swing) * amount;
    const x = p < duty ? .5 - p / duty : -.5 + ease(0, 1, swing);
    const stand = (i % 2 ? 1 : -1) * kind.stance * (1 - amount);
    leg(c, spec, hind, [spec.x + spec.rest + x * kind.stride * amount + stand, -air * kind.lift], air);
  });
}
// Distance covered by one full cycle, so planted hooves do not slide.
const pace = (kind, duty = .62) => kind.stride / duty;

const HOOF = s => [[-1.5 * s, 0], [2.7 * s, 0], [1.2 * s, -3.6 * s], [-1.3 * s, -3.6 * s]];

const DEER = {
  stance: 2.2, stride: 26, lift: 7,
  front: { x: 17, y: -49, a: 12, b: 17.4, cannon: 21, rest: 1.5, r: [7, 4.6, 1.9, 1.25], toe: HOOF(.9) },
  hind: { x: -20, y: -50, a: 13, b: 17.5, cannon: 23.5, rest: -5, r: [9.4, 6, 2.1, 1.3], toe: HOOF(.9) },
};
function stag(c, { time, clock, alert }) {
  const round = part(clock / 17);
  const up = max(alert, 1 - ease(.32, .42, round) * (1 - ease(.74, .84, round)));
  const breath = sin(time * 1.6) * .5, chew = (1 - up) * sin(time * 5) * .05;
  const paw = alert * max(0, sin(time * 3.2));
  legs(c, DEER, 0, 0, WALK, .62, 3);
  leg(c, DEER.front, false, [20.7 + paw * 7, -paw * 9], paw * .8);
  form(c, [[-30, -51], [-25, -59.5], [-11, -60 - breath], [4, -59.5 - breath], [15, -62], [25, -56], [26, -45], [18, -36.5], [4, -35 + breath], [-10, -38.5], [-18, -42], [-29, -42]]);
  tube(c, [[-28, -56], [-31, -54.5], [-32, -51], [-32 + sin(time * 7) * max(0, sin(time * .9)) * 2.4, -46]], t => 2.6 * (1 - t * .8));
  const a = mix(.86, -1.07, up) + sin(time * .8) * .025, n = [17, -51.5], h = [n[0] + 38 * cos(a), n[1] + 38 * sin(a)];
  const bow = mix(-3, 4, up);
  tube(c, [n, [n[0] + 11 * cos(a) + bow, n[1] + 11 * sin(a) + bow * .4], [h[0] - 9 * cos(a) + bow * .6, h[1] - 9 * sin(a)], h], t => mix(10.4, 4.5, t ** .8));
  placed(c, h, mix(1.12, .16, up) + chew, () => {
    form(c, [[-4, -2.5], [1, -4.6], [7, -3.6], [13, -1.6], [17.5, -.4], [18.6, 1.8], [17, 3.5], [11, 4.1], [5, 5.6], [-1, 5.4]]);
    const flick = max(0, sin(time * 1.3)) ** 14 * .5;
    placed(c, [-2, -3], -2.75 + flick, () => form(c, [[0, 1.6], [5, 2.9], [11.5, .2], [5, -2.1], [0, -1.4]]));
    for (const [shift, k] of [[2.6, .88], [0, 1]]) placed(c, [shift, -3.6], -mix(1.12, .16, up) * .55, () => {
      c.scale(k, k);
      tube(c, [[0, 0], [-9, -9], [-12, -22], [-4, -38]], t => 1.75 - t * 1.25);
      tube(c, [[-2, -3], [3, -5], [8, -8], [9, -14]], t => 1.25 - t * .85, 8);
      tube(c, [[-8, -15], [-2, -17], [3, -21], [3.5, -28]], t => 1.2 - t * .8, 8);
      tube(c, [[-8.6, -26], [-12, -29], [-14, -33], [-13.5, -39]], t => 1.05 - t * .7, 8);
    });
  });
}

const FOX = {
  stance: 1.4, stride: 19, lift: 4.6,
  front: { x: 12.5, y: -19, a: 7, b: 8, cannon: 8.4, rest: 1, r: [4.1, 2.7, 1.45, 1.15], toe: [[-1.2, 1], [3, 1], [2.2, -1.2], [-1, -1.6]] },
  hind: { x: -12.5, y: -20, a: 6.6, b: 7.6, cannon: 9.4, rest: -2.5, r: [5.6, 3.6, 1.4, 1.15], toe: [[-1.2, 1], [3, 1], [2.2, -1.2], [-1, -1.6]] },
};
// Trot out, listen, leap nose first into the snow, dig, then trot home.
function foxAt(clock) {
  const t = clock % 19, step = 88 / 3.6, out = min(t, 3.6) * step;
  const home = min(3.9, max(0, t - 13)) * (114 / 3.9);
  const leap = ease(0, 1, (t - 6.6) / .85);
  return {
    x: t < 13 ? out + leap * 26 : 114 - home,
    dist: t < 13 ? out : home, moving: t < 3.6 || (t > 13 && t < 16.9),
    face: t < 12.2 ? 1 : t < 13 ? 1 - 2 * ease(12.2, 13, t) : t < 18.2 ? -1 : -1 + 2 * ease(18.2, 19, t),
    listen: ease(3.6, 4.1, t) * (1 - ease(6.5, 6.7, t)), crouch: ease(5.6, 6.4, t) * (1 - ease(6.5, 6.7, t)),
    air: t > 6.6 && t < 7.45 ? (t - 6.6) / .85 : -1,
    dig: ease(7.35, 7.5, t) * (1 - ease(10.6, 11.4, t)), since: t - 7.42,
  };
}
function fox(c, { time, clock, alert }) {
  const s = foxAt(clock), going = s.moving ? 1 - alert : 0, cycle = s.dist / pace(FOX, .5);
  const flying = s.air >= 0, h = flying ? s.air : 0;
  const height = flying ? 36 * 4 * h * (1 - h) : 0, pitch = flying ? mix(-.62, 1.05, ease(.1, 1, h)) : s.dig * .5;
  c.save();
  if (s.dig) { c.beginPath(); c.rect(-80, -90, 170, 91); c.clip(); } // what is in the snow stays in the snow
  c.translate(0, -height + s.crouch * 4.5 + s.dig * 1.5 - going * abs(sin(cycle * 2 * PI)) * 1.4);
  c.translate(-6 * s.dig, -10);
  c.rotate(pitch);
  c.translate(6 * s.dig, 10);
  if (flying) { // stretched out, front paws together
    leg(c, FOX.front, false, [20, -3 - 7 * h], .55); leg(c, FOX.front, false, [22, -5 - 7 * h], .5);
    leg(c, FOX.hind, true, [-23, -3], .1); leg(c, FOX.hind, true, [-20, -1], .1);
  } else legs(c, FOX, cycle, going, TROT, .5);
  const b = sin(time * 2.4) * .25;
  form(c, [[-18, -21], [-14.5, -26.6], [-4, -27.4 - b], [8, -27.2 - b], [15.5, -27.6], [20.5, -22], [17.5, -15], [6, -13.6 + b], [-6, -15.6], [-16, -15]]);
  const wag = sin(time * (s.dig ? 9 : 2.1)) * (s.dig ? 6 : 2.2), lift = flying ? -10 : s.dig * -18 + going * -4;
  tube(c, [[-15, -23], [-25, -26 + lift * .3], [-34, -18 + lift + wag * .4], [-45, -15 + lift + wag]], t => .4 + 5.7 * sin(PI * min(1, .12 + t * .88)) ** .8, 18);
  const down = max(s.dig, s.listen * .55) * (1 - alert * (1 - s.dig)), look = [mix(27, 27.5, down), mix(-31, -18, down)];
  limb(c, [[15, -22], look], [6.6, 4.6]);
  placed(c, look, mix(.1, .95, down) + s.listen * sin(time * 3) * .05, () => {
    form(c, [[-5, 0], [-2.5, -4.8], [3, -4.2], [7.5, -1.1], [13.6, .8], [14, 2.2], [8, 3.4], [2, 5], [-4, 4.6]]);
    sharp(c, [[-4.8, -1], [-4.4, -11], [.6, -4]]);
    sharp(c, [[-1.4, -3.4], [1.2, -11.2], [4, -3]]);
  });
  c.restore();
  if (s.since > 0 && s.since < 1.1) { // snow thrown up by the dive
    c.fillStyle = '#fffdf6';
    for (let i = 0; i < 16; i++) {
      const a = -PI * (.12 + .76 * part(i * .618)), v = 20 + 26 * part(i * .37), t = s.since;
      c.globalAlpha = 1 - t / 1.1;
      c.beginPath();
      c.arc(25 + cos(a) * v * t, -1 + sin(a) * v * t * 1.7 + 44 * t * t, 1 + 1.9 * part(i * .73), 0, 2 * PI);
      c.fill();
    }
    c.globalAlpha = 1;
    c.fillStyle = INK;
  }
}

const HORSE = {
  stance: 2.6, stride: 32, lift: 7,
  front: { x: 23, y: -55, a: 15, b: 20.5, cannon: 21, rest: 1.5, r: [10, 6.6, 3.1, 2.4], toe: HOOF(1.45) },
  hind: { x: -25, y: -57, a: 16, b: 20, cannon: 25, rest: -5, r: [13, 8.6, 3.4, 2.5], toe: HOOF(1.45) },
};
// Back and forth over the bridge, with a rest and a turn at each end.
function horseAt(clock, length) {
  const walk = length / 15, t = clock % (2 * walk + 7), back = t > walk + 3.5, u = back ? t - walk - 3.5 : t;
  const gone = min(walk, u) * 15, turn = ease(walk + 2.4, walk + 3.5, u);
  return { x: back ? length - gone : gone, dist: gone, going: ease(0, .35, u) * (1 - ease(walk - .35, walk, u)), face: (back ? -1 : 1) * (1 - 2 * turn) };
}
function horse(c, { time, clock, alert, length }) {
  const s = horseAt(clock, length), going = s.going * (1 - alert * .55), cycle = s.dist / pace(HORSE);
  const nod = sin(cycle * 4 * PI) * going, up = alert * .3;
  legs(c, HORSE, cycle, going);
  c.save();
  c.translate(0, nod * .6);
  form(c, [[-40, -60], [-34, -72], [-19, -74.5], [-3, -70.5], [13, -72.5], [26, -73], [35, -60], [31, -47], [15, -41], [-5, -39.5], [-21, -43], [-37, -48]]);
  const sway = sin(time * 1.5) * 2.4 + nod;
  tube(c, [[-38, -69], [-51, -69], [-49 + sway * .4, -42], [-50 + sway, -17]], t => t < .8 ? mix(3.2, 5.6, t / .8) : 5.6 * (1 - (t - .8) / .21), 18);
  // bundles for the road, tied over a blanket
  form(c, [[-25, -66], [-25, -79], [-18, -86], [-7, -84.5], [5, -86], [12, -79], [11, -64], [4, -50], [-16, -50]]);
  limb(c, [[-15, -89], [2, -89]], [4.4, 4.4]);
  const a = -.86 - up + nod * .035, n = [25, -61], h = [n[0] + 34 * cos(a), n[1] + 34 * sin(a)];
  tube(c, [n, [33, -73], [h[0] - 8, h[1] + 4], h], t => mix(15, 7.4, t ** .8));
  form(c, [[13, -72], [19, -81.5], [29, -90 - up * 8], [h[0] - 7, h[1] - 10], [h[0] + 2, h[1] - 7], [h[0] - 4, h[1] + 2], [28, -72]]); // the mane stands along the crest
  for (let i = 0; i < 6; i++) placed(c, lerp([15, -74], [h[0] - 6, h[1] - 8], i / 5), 2.62 + sin(time * 1.7 + i * .6) * .1, () => form(c, [[-4, -3], [5, -2], [9.5, 1], [3, 3], [-4, 3]]));
  placed(c, h, mix(.86, .5, alert) + nod * .05, () => {
    form(c, [[-7, -3], [-2, -7.6], [6, -7], [14, -4.6], [22, -3.2], [27, -1], [27.6, 3.6], [24, 6], [16, 5.6], [8, 8.6], [0, 9.6], [-6, 6]]);
    const flick = max(0, sin(time * 1.1 + 2)) ** 16 * .5;
    placed(c, [-3, -6], -1.72 + flick, () => form(c, [[-1, 2.4], [4, 2.8], [10, .2], [4, -2.4], [-1, -2.2]]));
    placed(c, [1, -6.4], -1.36, () => form(c, [[-1, 2], [4, 2.4], [9, .2], [4, -2.2], [-1, -2]]));
    sharp(c, [[-3, -7], [4, -8.4], [11, -2.5], [4, -4]]); // forelock
  });
  c.restore();
}

// A wing as a fan of separate quills, closed at 0 and spread at 1.
function wing(c, [x, y], from, to, long, n) {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = mix(from, to, t), len = long * (1 - .52 * t ** 1.5) * (i ? 1 : .96);
    placed(c, [x, y], a, () => form(c, [[-2, 0], [len * .4, -3.6], [len * .86, -2.5], [len, .6], [len * .8, 2.7], [len * .36, 4.2]]));
  }
}
function crane(c, { time, clock, alert }) {
  const t = part(clock / 13), dip = (ease(.3, .42, t) * (1 - ease(.68, .8, t))) * (1 - alert);
  const peck = dip * max(0, sin(time * 4.2)) ** 3, sway = sin(time * .9) * .8;
  const lift = -46 - alert * 2 + dip * 1.5;
  limb(c, [[-4, lift - 4], [-7.5, -25], [-4.5, 0]], [2.5, 1.35, .85]);
  const raised = ease(.02, .1, t) * (1 - ease(.2, .27, t)) * (1 - alert); // rests on one leg now and then
  limb(c, [[1, lift - 4], [mix(-1.5, 6, raised), mix(-25, -31, raised)], [mix(2.5, -5, raised), mix(0, -24, raised)]], [2.5, 1.35, .85]);
  for (const [x, up] of [[-4.5, 0], [mix(2.5, -5, raised), mix(0, -24, raised)]]) limb(c, [[x - 2.4, up], [x, up - .4], [x + 6, up + .3]], [.6, .9, .5]);
  c.save();
  c.translate(sway * .4, lift + 46);
  c.translate(-3, -56);
  c.rotate(dip * .2 - alert * .16);
  c.translate(3, 56);
  form(c, [[14, -64], [15, -57], [9, -49], [-3, -46], [-15, -48], [-23, -53], [-16, -62], [-3, -68], [8, -68.5]]);
  for (let i = 0; i < 6; i++) placed(c, [-15 + i * .8, -57 + i * .9], PI - .1 - i * .19 + sin(time * 1.1 + i) * .025, () => form(c, [[-4, -3], [8, -3], [18 - i * 1.1, .4], [8, 3.2], [-4, 3]])); // the plume over the tail
  if (alert > .01) {
    const beat = sin(time * 4.6) * .3 * alert;
    wing(c, [6, -64], mix(-2.9, -1.52 + beat * .8, alert), mix(-3.2, -2.5 + beat * .5, alert), mix(26, 58, alert), 9);
    wing(c, [0, -64], mix(-3, -2.3 - beat * .5, alert), mix(-3.3, -3.02 - beat * .3, alert), mix(26, 60, alert), 9);
  }
  const base = [11, -61], high = [[26, -66], [9, -84], [17 + sway, -99]], low = [[25, -62], [31, -38], [35, -21 + peck * 5]];
  const [p, q, h] = high.map((v, i) => lerp(v, low[i], dip));
  tube(c, [base, p, q, h], t => mix(5.4, 1.75, min(1, t * 1.7)), 20);
  placed(c, h, mix(.05 - alert * .5, 1.12, dip), () => {
    form(c, [[-2.4, .4], [-.6, -2.7], [3, -2.5], [5.4, -.7], [4.4, 1.6], [0, 2.4]]);
    sharp(c, [[4, -1.5], [17, 1.1], [4, 1.5]]);
  });
  c.restore();
}

// A black kite seen from above, wheeling on the air under the ridge.
function kiteAt(clock) {
  const a = clock * .42;
  return { x: 118 * cos(a), y: 40 * sin(a), heading: atan2(40 * cos(a), -118 * sin(a)) };
}
function kite(c, { time, clock, alert }) {
  const { heading } = kiteAt(clock), beat = sin(time * 7.5) * max(alert, ease(.72, .8, part(clock / 9)) * (1 - ease(.92, 1, part(clock / 9))));
  c.save();
  c.scale(1, .72);
  c.rotate(heading);
  form(c, [[19, 0], [14.5, -3.4], [5, -5], [-8, -4], [-14, -2.2], [-14, 2.2], [-8, 4], [5, 5], [14.5, 3.4]]);
  sharp(c, [[17, -1.4], [22.4, .4], [17, 1.6]]);
  sharp(c, [[-9, -3], [-31, -9.5], [-28, 0], [-31, 9.5], [-9, 3]]);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(1, side * (1 - .3 * max(0, beat) - .12 * max(0, -beat)));
    c.translate(beat * 2, 0);
    form(c, [[9, 2], [13, 14], [14.5, 27], [9, 40], [0, 41], [-4, 30], [-8, 18], [-8, 3]]);
    for (let i = 0; i < 6; i++) placed(c, [7 - i * 2, 35 - i * .6], 1.32 + i * .17, () => form(c, [[-3, -2.2], [12, -2.5], [27 - i * 2.2, -.2], [12, 1.9], [-3, 2.2]]));
    c.restore();
  }
  c.restore();
}

// A small vermilion gate in the snow: the way to the game.
function torii(c, { time, alert }) {
  c.fillStyle = '#a83a26';
  sharp(c, [[-21, 0], [-16.6, 0], [-14.6, -50], [-18, -50]]);
  sharp(c, [[21, 0], [16.6, 0], [14.6, -50], [18, -50]]);
  sharp(c, [[-25, -39], [25, -39], [25, -34.6], [-25, -34.6]]);
  sharp(c, [[-2, -50], [2, -50], [2, -38], [-2, -38]]);
  sharp(c, [[-29, -53], [29, -53], [28, -48.6], [-28, -48.6]]);
  c.fillStyle = INK;
  c.beginPath();
  c.moveTo(-34, -61); c.quadraticCurveTo(0, -53.5, 34, -61); c.lineTo(31, -53.6); c.quadraticCurveTo(0, -50, -31, -53.6); c.fill();
  sharp(c, [[-22.4, 1], [-15.4, 1], [-15.8, -5], [-21.8, -5]]);
  sharp(c, [[22.4, 1], [15.4, 1], [15.8, -5], [21.8, -5]]);
  c.fillStyle = '#fffdf6';
  for (const x of [-9, 0, 9]) placed(c, [x, -34.6], sin(time * 1.7 + x) * (.1 + alert * .25), () => sharp(c, [[-1.8, 0], [1.8, 0], [.6, 4], [2.8, 4.6], [.4, 11], [-.6, 6], [-2.6, 5.4]]));
}

// Where each stands on the print (1500 units across) and its size, by the shape of
// the window; `wide` where a shape is not named. box: the area that takes the pointer.
export const HERD = [
  { page: 'about', draw: stag, box: [-40, -128, 52, 6], sun: [2, -66, 56], wide: [588, 352, 1.12], square: [800, 348, 1], tall: [1040, 270, .84] },
  { page: 'research', draw: fox, box: [-46, -46, 46, 8], sun: [2, -24, 40], wide: [815, 470, 1.25], broad: [846, 462, 1.2], square: [880, 470, 1], tall: [1178, 372, .82],
    at: ({ clock }) => { const s = foxAt(clock); return [s.x, s.x * .1, s.face]; }, airborne: clock => clock % 19 > 6.4 && clock % 19 < 7.6 },
  { page: 'photography', draw: kite, box: [-46, -46, 46, 46], sun: [0, 0, 44], wide: [905, 168, 1], square: [1010, 152, .85], tall: [1200, 158, .62],
    at: ({ clock, shape }) => { const s = kiteAt(clock), k = shape === 'tall' ? .72 : 1; return [s.x * k, s.y * k, 1]; }, flies: true },
  { page: 'notes', draw: horse, box: [-56, -106, 66, 6], sun: [4, -56, 60], wide: [1118, 511, .8], square: [1118, 511, .66], tall: [1150, 512, .62], length: 175,
    at: a => { const s = horseAt(a.clock, a.length); return [s.x, s.x * .15, s.face]; } },
  { page: 'articles', draw: crane, box: [-38, -112, 48, 6], sun: [0, -58, 52], wide: [432, 606, 1.06], broad: [738, 624, .96], square: [752, 624, .84], tall: [1030, 605, .84] },
  { page: 'game', draw: torii, box: [-38, -66, 38, 6], sun: [0, -34, 44], wide: [470, 232, .95], broad: [626, 250, .9], square: [690, 236, .8], tall: [1046, 432, .8] },
].map((animal, i) => ({ length: 0, at: () => [0, 0, 1], ...animal, clock: i * 3.1, alert: 0, x: 0, y: 0, size: 1 }));

export function moveHerd(herd, dt, time, shape, chosen) {
  for (const a of herd) {
    a.alert = dt ? a.alert + ((a.page === chosen) - a.alert) * min(1, dt * 7) : +(a.page === chosen);
    a.clock += dt * (a.airborne?.(a.clock) ? 1 : 1 - a.alert); // it waits for you, unless it is in the middle of a leap
    a.shape = shape; a.time = time;
    const [x, y, size] = a[shape] ?? a.wide;
    const [mx, my, face] = a.at(a);
    a.size = size; a.face = face;
    a.x = x + mx * size; a.y = y + my * size;
  }
}

export function paintHerd(herd, c) {
  for (const a of herd) {
    c.save();
    c.translate(a.x, a.y);
    c.scale(a.size, a.size);
    if (a.alert > .01) { // a vermilion sun rises behind the one you point at
      const [x, y, r] = a.sun;
      c.globalCompositeOperation = 'multiply';
      c.globalAlpha = a.alert * .92;
      c.fillStyle = SUN;
      c.beginPath();
      c.arc(x, y + 16 * (1 - a.alert), r * (.7 + .3 * a.alert), 0, 2 * PI);
      c.fill();
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
    }
    if (!a.flies) {
      c.fillStyle = 'rgba(52,66,92,.13)';
      c.beginPath();
      c.ellipse(0, 1.5, (a.box[2] - a.box[0]) * .36, 2.2, 0, 0, 2 * PI);
      c.fill();
    }
    c.fillStyle = INK;
    c.scale(max(.06, abs(a.face)) * (a.face < 0 ? -1 : 1), 1);
    a.draw(c, a);
    c.restore();
  }
}
