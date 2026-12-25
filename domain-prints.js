// The five prints of the site, all by Utagawa Hiroshige, 1857-58, from the Cleveland Museum of Art (CC0).
// Coordinates are in each print's own space, W x H. `ink` is explained in domain-breeze.js;
// `life` adds what is drawn over the print; `from` and `to` are where the view starts and settles.
import { weather } from './domain-landscape.js?v=25';

const { sin, cos, PI, min, max, floor, hypot } = Math, TAU = PI * 2;
const part = (x) => x - floor(x);
const ease = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dice = (seed) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const vec = (list) => list.map((v) => `vec4(${v.map((n) => n.toFixed(2)).join()})`).join();

export const KISO = {
  src: 'kiso-restored.jpg', map: 'kiso-motion.png', W: 1500, H: 1500 * 1698 / 3400,
  credit: ['Hiroshige, 1857', 'Mountain and River on the Kiso Road', '1930.180', 'Snow falls on the Kiso River, its bridge and a waterfall.'],
  zoom: 1.3, edge: 13, from: [420, 300], to: [1130, 410],
  // blue in this map is the angle of the current, / 180 degrees
  ink: `
vec3 ink(vec2 p, vec2 dx, vec2 dy) {
  vec3 m = texture(uMotion, p / uSize).rgb, ink;
  vec2 lean = breeze(p) * m.g;
  if (m.r < .004) return PRINT(p - lean);
  float angle = m.b * 3.14159265;
  vec2 flow = vec2(cos(angle), sin(angle)) * 62.;
  // two copies of the waves take turns being carried downstream, so they never stretch
  float a = fract(uTime * .36), b = fract(a + .5), turn = abs(a * 2. - 1.);
  vec2 qa = p - flow * (a - .5) / .36, qb = p - flow * (b - .5) / .36 + 311.;
  float h = mix(swell(qa), swell(qb), turn);
  vec2 e = vec2(3., 0.);
  vec2 slope = vec2(mix(swell(qa + e), swell(qb + e), turn), mix(swell(qa + e.yx), swell(qb + e.yx), turn)) - h;
  vec2 push = (slope * vec2(58., 12.) + vec2(sin(uTime * 1.3 - p.y * .06 + p.x * .01) * 4.6, sin(uTime * 1.9 - p.x * .05) * 3.2)) * m.r;
  ink = PRINT(p - lean - push);
  // bokashi: troughs take more indigo, crests let the paper through, and a carved line rides each crest
  float water = m.r * m.r;
  ink *= 1. + (h - .5) * 1.35 * water;
  float unit = length(dx * uSize), ring = h * 7., line = abs(fract(ring) - .5) / max(fwidth(ring), .03 * unit) * min(1., unit);
  float cut = (1. - smoothstep(.75, .75 + unit, line)) * smoothstep(.0, .035, slope.y + .012);
  ink = mix(ink, vec3(.80, .89, .89), cut * water * smoothstep(.46, .66, h) * .78);
  return mix(ink, vec3(.06, .12, .18), cut * water * smoothstep(.52, .36, h) * .5);
}`,
  life(ctx) {
    const snow = weather(ctx);
    return (time, view) => {
      ctx.save();
      ctx.beginPath(); ctx.rect(12, 11, 1475, 723); ctx.clip();
      snow(time, view.left, view.right);
      ctx.restore();
    };
  },
};

const POOLS = [[554, 594, 68, 27], [593, 552, 36, 15], [742, 577, 72, 23], [803, 528, 68, 20], [945, 491, 58, 19], [868, 443, 62, 17],
  [939, 375, 40, 11], [1067, 451, 46, 14], [1150, 413, 40, 14], [1150, 494, 76, 19]];
const NARUTO = {
  src: 'naruto.webp', map: 'naruto-motion.png', W: 1500, H: 732,
  credit: ['Hiroshige, 1857', 'The Whirlpools of Awa', '1930.183', 'Whirlpools turn between the rocks of the Naruto strait.'],
  zoom: 1.42, edge: 6, from: [420, 200], to: [740, 520],
  ink: `
const vec4 POOL[${POOLS.length}] = vec4[](${vec(POOLS)});
vec3 ink(vec2 p, vec2 dx, vec2 dy) {
  vec3 m = texture(uMotion, p / uSize).rgb;
  vec2 lean = breeze(p) * m.g;
  if (m.r < .004) return PRINT(p - lean);
  float strait = smoothstep(300., 470., p.y); // calm far out, wild in the strait
  vec2 r = vec2(0.), centre = vec2(0.); float whirl = 0.;
  for (int i = 0; i < ${POOLS.length}; i++) {
    float near = smoothstep(1.3, .62, length((p - POOL[i].xy) / POOL[i].zw));
    if (near > whirl) { whirl = near; centre = POOL[i].xy; r = POOL[i].zw; }
  }
  float h = swell(p * .8 + vec2(-uTime * 13., uTime * 3.));
  vec2 heave = vec2((h - .5) * 9. + sin(uTime * .9 + p.y * .05) * 2.4, (swell(p + vec2(uTime * 17., 90.)) - .5) * 11.) * (.3 + .7 * strait) * (1. - .75 * whirl);
  vec3 sum = vec3(0.);
  for (int k = 0; k < 2; k++) { // two copies take turns, so nothing winds up for ever
    float a = fract(uTime * .17 + float(k) * .5) , w = smoothstep(0., 1., 1. - abs(a * 2. - 1.));
    vec2 q = p - vec2(20., 6.) * (a - .5) * strait * (1. - whirl);
    if (whirl > 0.) {
      vec2 d = (q - centre) / r; float t = -(a - .5) * 2.5 * whirl, c = cos(t), s = sin(t);
      q = centre + mat2(c, s, -s, c) * d * r;
    }
    sum += PRINT(q - heave * m.r - lean) * w;
  }
  return sum * (1. + (h - .5) * .34 * m.r * strait);
}`,
  life(ctx) {
    const random = dice(1857);
    const spray = Array.from({ length: 210 }, () => {
      const [x, y, wide] = [[430, 420, 60], [335, 585, 90], [185, 580, 60], [600, 640, 120], [700, 500, 60], [830, 400, 110], [1010, 545, 160], [1180, 600, 60], [1060, 350, 170], [520, 545, 70]][floor(random() * 10)];
      return { x: x + (random() - .5) * wide * 2, y: y + (random() - .5) * 16, up: 9 + random() * 21, side: (random() - .3) * 22, start: random(), pace: .32 + random() * .4, r: .7 + random() * 1.3 };
    });
    return (time, view) => {
      ctx.fillStyle = '#f2e8d2';
      for (const s of spray) {
        const t = part(s.start + time * s.pace);
        ctx.globalAlpha = .9 * (1 - t) * ease(0, .1, t);
        ctx.beginPath();
        ctx.arc(s.x + s.side * t, s.y - s.up * 4 * t * (1 - t), s.r, 0, TAU);
        ctx.fill();
      }
      birds(ctx, time, view, { y: 268, spread: 34, n: 9, width: 1700, period: 52, size: .62, ink: '#2e3134' });
    };
  },
};

const BOATS = [[492, 1290, 128, 58], [288, 1262, 92, 32], [365, 1242, 76, 30], [75, 1157, 70, 26], [205, 1198, 112, 32], [655, 1328, 88, 30], [590, 1368, 102, 32], [517, 1413, 86, 28], [722, 1303, 66, 38], [823, 1328, 84, 26]];
const RYOGOKU = {
  src: 'ryogoku.webp', map: 'ryogoku-motion.png', W: 981, H: 1500,
  credit: ['Hiroshige, 1858', 'Fireworks at Ryōgoku', '1940.986', 'Fireworks burst over boats and a crowded bridge at night.'],
  zoom: 1, edge: 9, from: [390, 1230], to: [390, 330], rise: 7,
  ink: `
const vec4 BOAT[${BOATS.length}] = vec4[](${vec(BOATS)});
vec3 ink(vec2 p, vec2 dx, vec2 dy) {
  vec2 q = p; float afloat = 0.;
  if (p.y > 1110.) for (int i = 0; i < ${BOATS.length}; i++) {
    float n = float(i);
    vec2 by = carry(p, BOAT[i].xy, BOAT[i].zw, vec2(sin(uTime * .42 + n * 1.7) * 6., sin(uTime * 1.15 + n * 2.3) * 2.6));
    q -= by; afloat = max(afloat, 1. - smoothstep(.6, 1.1, length((p - BOAT[i].xy) / BOAT[i].zw)));
  }
  vec3 m = texture(uMotion, q / uSize).rgb;
  float open = m.r * (1. - afloat), h = swell(p * vec2(.7, 1.5) + vec2(uTime * 15., uTime * 5.));
  q.x += ((h - .5) * 13. + sin(uTime * 1.2 + p.y * .11) * 1.6) * open;
  vec3 c = PRINT(q);
  c *= 1. + (h - .5) * .5 * open;
  float unit = length(dx * uSize), ring = h * 6., line = abs(fract(ring) - .5) / max(fwidth(ring), .001);
  float crest = smoothstep(.004, .03, swell((p + vec2(0., 2.)) * vec2(.7, 1.5) + vec2(uTime * 15., uTime * 5.)) - h); // only the near side of a wave is carved
  c = mix(c, vec3(.75, .87, .86), (1. - smoothstep(.6, 1.6, line)) * open * crest * smoothstep(.5, .66, h) * .7);
  // each star of the great burst gutters and flares in its own time
  float flare = noise(p * .021 + vec2(uTime * .9, -uTime * .5));
  vec3 night = textureLod(uPrint, (p + vec2(0., 26.)) / uSize, 5.).rgb;
  return mix(c, mix(night, c * mix(.75, 1.75, flare) + vec3(.16, .09, .02) * flare, .42 + .58 * smoothstep(.12, .5, flare)), m.b);
}`,
  life(ctx) {
    // the rocket follows the trail Hiroshige drew
    const TRAIL = [[284, 1035], [292, 900], [303, 740], [316, 590], [331, 440], [345, 350], [365, 285], [382, 215], [418, 174]];
    const at = (t) => { const n = TRAIL.length - 1, i = min(n - 1, floor(t * n)), u = t * n - i, [a, b] = [TRAIL[i], TRAIL[i + 1]]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
    const star = (x, y, r, turn, alpha, heart) => {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = turn + i * PI / 4, long = r * (i % 2 ? 1.35 : 2.3) * (i === 2 ? 1.35 : 1);
        ctx.moveTo(x + cos(a + 1.3) * r * .24, y + sin(a + 1.3) * r * .24);
        ctx.lineTo(x + cos(a) * long, y + sin(a) * long);
        ctx.lineTo(x + cos(a - 1.3) * r * .24, y + sin(a - 1.3) * r * .24);
      }
      ctx.fillStyle = '#f3e3c4'; ctx.fill();
      ctx.fillStyle = heart; ctx.beginPath(); ctx.arc(x, y, r * .52, 0, TAU); ctx.fill();
    };
    const PLACES = [[418, 174, 1], [205, 300, .86], [505, 400, .72], [130, 160, .66], [330, 480, .78], [235, 120, .8]];
    const HEARTS = ['#d98a6a', '#c9a0a6', '#e0a75c', '#cf6f55'];
    const LAP = 5.2, RISE = 2.4;
    return (time, view) => {
      ctx.save();
      ctx.beginPath(); ctx.rect(9, 9, 963, 1482); ctx.rect(742, 52, 144, 151); ctx.rect(886, 20, 63, 278); ctx.clip('evenodd');
      for (let lap = max(0, floor(time / LAP) - 1); lap <= floor(time / LAP); lap++) {
        const [x, y, size] = PLACES[lap % PLACES.length], t = time - lap * LAP, first = lap % PLACES.length === 0;
        if (t < RISE) {
          const u = 1 - (1 - t / RISE) ** 1.7;
          for (let i = 0; i < 16; i++) {
            const v = max(0, u - i * .012), [px, py] = first ? at(v) : [x + (284 - x) * (1 - v) ** 1.5 + sin(v * 22) * 3, 1035 + (y - 1035) * v];
            ctx.globalAlpha = (1 - i / 16) * .95 * ease(1, .93, u);
            ctx.fillStyle = i ? '#e8b98c' : '#fff3d6';
            ctx.beginPath(); ctx.arc(px, py, 4.2 * (1 - i / 19), 0, TAU); ctx.fill();
          }
          continue;
        }
        const s = t - RISE, open = 1 - Math.exp(-s * 2.1), fade = ease(4.6, 2.2, s);
        if (!fade) continue;
        const random = dice(lap * 97 + 11), light = Math.exp(-s * 2.6);
        const glow = (cx, cy, r, a) => {
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
          g.addColorStop(0, `rgba(255,205,150,${a})`); g.addColorStop(1, 'rgba(255,190,140,0)');
          ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r); ctx.globalCompositeOperation = 'source-over';
        };
        glow(x, y, 330 * size, .42 * light);
        ctx.save(); ctx.translate(0, 1260); ctx.scale(1, .42); glow(x, 0, 420, .34 * light * fade); ctx.restore(); // on the river
        for (let i = 0; i < 46; i++) {
          const ringed = i < 6 ? .22 : i < 19 ? .58 : 1, a = i * 2.39996 + random() * .3, far = 205 * size * ringed * (.88 + .22 * random()) * open;
          const px = x + cos(a) * far, py = y + sin(a) * far * .96 + 15 * s * s * size, own = random();
          star(px, py, (6.6 + 4 * own) * size * (.55 + .45 * open), own * .5 - .2, fade * (.62 + .38 * sin(s * (7 + own * 8) + i)), HEARTS[i % 4]);
        }
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    };
  },
};

const WALKERS = [[226, 1048, 62, 100, 1132], [396, 985, 46, 80, 1052], [592, 908, 50, 84, 984], [722, 880, 44, 66, 935]];
const ATAKE = {
  src: 'atake.webp', map: 'atake-motion.png', W: 972, H: 1500,
  credit: ['Hiroshige, 1857', 'Sudden Shower over Shin-Ōhashi Bridge', '1921.318', 'People hurry over a bridge in a sudden downpour while a raft drifts by.'],
  zoom: 1, edge: 7, from: [400, 330], to: [400, 985], rise: 4.5,
  ink: `
const vec4 WALKER[4] = vec4[](${vec(WALKERS.map((w) => w.slice(0, 4)))}); const float FOOT[4] = float[](${WALKERS.map((w) => w[4].toFixed(1)).join()});
vec3 ink(vec2 p, vec2 dx, vec2 dy) {
  vec2 q = p - carry(p, vec2(268., 782.), vec2(262., 84.), vec2(sin(uTime * .11) * 24., sin(uTime * 1.05) * 2.2)); // the raft
  for (int i = 0; i < 4; i++) { // each leans into the wind from the feet up, and bobs at every step
    float n = float(i), step = uTime * (2.7 + n * .23) + n * 2.;
    float up = clamp((FOOT[i] - p.y) / WALKER[i].w, 0., 1.6);
    q -= carry(p, WALKER[i].xy, WALKER[i].zw, vec2(sin(step * .5) * 2.6 * up + sin(uTime * .8 + n) * 1.8 * up, -abs(sin(step)) * 2.3 * min(1., up * 1.6)));
  }
  float raft = 1. - smoothstep(.6, 1.05, length((p - vec2(268., 782.)) / vec2(262., 60.)));
  for (int i = 0; i < 4; i++) raft = max(raft, 1. - smoothstep(.9, 1.3, length((p - WALKER[i].xy) / WALKER[i].zw))); // nor do people ripple
  float open = texture(uMotion, p / uSize).r * (1. - raft), h = swell(p * vec2(.6, 1.7) + vec2(-uTime * 19., uTime * 4.));
  q.x += (h - .5) * 16. * open;
  vec3 c = PRINT(q);
  c *= 1. + (h - .5) * .26 * open;
  // sheets of heavier rain sweep over the far bank
  float sheet = noise(vec2(p.x * .006 + p.y * .0012 - uTime * .42, uTime * .15));
  return mix(c, vec3(.42, .5, .54), smoothstep(.55, .95, sheet) * .3 * smoothstep(900., 420., p.y));
}`,
  life(ctx) {
    const random = dice(1921), H = 1500;
    const rain = Array.from({ length: 430 }, (_, i) => ({ x: random() * 1240 - 60, start: random(), long: 130 + random() * 330, speed: 1050 + random() * 700, lean: i % 3 ? -.125 : -.045, wide: .7 + random() * .75, dark: .34 + random() * .36 }));
    const deck = (x) => 1100 - .39 * x + .00012 * x * x; // the middle of the bridge
    const drops = Array.from({ length: 120 }, (_, i) => {
      const x = random() * 960;
      return { x, y: i % 2 ? 545 + .15 * x + random() * (430 - .28 * x) : deck(x) + (random() - .35) * 95, water: i % 2, start: random(), pace: 1.3 + random() * .9 };
    });
    return (time) => {
      ctx.save();
      ctx.beginPath(); ctx.rect(7, 7, 958, 1486); ctx.rect(723, 53, 148, 151); ctx.rect(871, 31, 62, 272); ctx.rect(38, 1208, 56, 225); ctx.clip('evenodd');
      for (const d of drops) {
        const lap = time * d.pace + d.start, t = part(lap), x = d.x + (part(floor(lap) * .618) - .5) * 70;
        ctx.globalAlpha = (1 - t) * (d.water ? .75 : .6);
        ctx.strokeStyle = d.water ? '#e9f1e6' : '#4a3a33'; ctx.lineWidth = 1.1;
        ctx.beginPath();
        if (d.water) ctx.ellipse(x, d.y, 2 + 13 * t, 1 + 3.6 * t, 0, 0, TAU);
        else for (const way of [-1, 0, 1]) { ctx.moveTo(x + way * (2 + 5 * t), d.y - 2 - 5 * t); ctx.lineTo(x + way * (3.5 + 7 * t), d.y - 5 - 8 * t); }
        ctx.stroke();
      }
      ctx.lineCap = 'round'; ctx.strokeStyle = '#1b2329';
      const gust = 1 + .35 * sin(time * .55) + .15 * sin(time * 1.3);
      for (const r of rain) {
        const y = part(r.start + time * r.speed / (H + 500)) * (H + 500) - 480, lean = r.lean * gust;
        ctx.globalAlpha = r.dark; ctx.lineWidth = r.wide;
        ctx.beginPath(); ctx.moveTo(r.x + (y - H / 2) * lean, y); ctx.lineTo(r.x + (y + r.long - H / 2) * lean, y + r.long); ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    };
  },
};

const SAILS = [[1043, 383, 30, 34, 12], [938, 331, 22, 20, 8], [105, 308, 14, 13, 5], [240, 342, 18, 14, 6], [452, 449, 24, 27, 3], [481, 459, 26, 24, 3], [527, 444, 28, 26, 3], [1022, 518, 21, 28, 3], [1054, 524, 21, 28, 3],
  [1075, 502, 24, 26, 3], [1187, 496, 20, 12, 9], [1226, 518, 18, 10, 9], [1300, 466, 20, 10, 8], [1342, 400, 18, 9, 7]];
const KANAZAWA = {
  src: 'kanazawa.webp', map: 'kanazawa-motion.png', W: 1500, H: 711,
  credit: ['Hiroshige, 1857', 'Eight Views of Kanazawa at Night', '1924.967', 'A full moon stands over a bay with sailing boats and pines.'],
  zoom: 1.3, edge: 6, from: [420, 480], to: [690, 270],
  ink: `
const vec4 SAIL[${SAILS.length}] = vec4[](${vec(SAILS.map((s) => s.slice(0, 4)))}); const float ROAM[${SAILS.length}] = float[](${SAILS.map((s) => s[4].toFixed(1)).join()});
vec3 ink(vec2 p, vec2 dx, vec2 dy) {
  vec2 q = p; float afloat = 0.;
  if (p.y > 290. && p.y < 560.) for (int i = 0; i < ${SAILS.length}; i++) {
    float n = float(i), near = length((p - SAIL[i].xy) / SAIL[i].zw);
    if (near > 1.1) continue;
    q -= carry(p, SAIL[i].xy, SAIL[i].zw, vec2(sin(uTime * .13 + n * 1.9) * ROAM[i], sin(uTime * 1.1 + n * 2.1) * 1.1));
    afloat = max(afloat, 1. - smoothstep(.6, 1.1, near));
  }
  vec3 m = texture(uMotion, p / uSize).rgb;
  vec2 lean = breeze(p) * m.g;
  float open = m.r * (1. - afloat), h = swell(p * vec2(1.1, 3.2) + vec2(uTime * 11., uTime * 7.));
  q.x += (h - .5) * 9. * open;
  vec3 c = PRINT(q - lean);
  c *= 1. + (h - .5) * .3 * open;
  // the moon lays a path of short carved strokes on the bay, brightest beneath it
  float path = exp(-pow((p.x - 727.) / (190. + (p.y - 290.) * .9), 2.)) * smoothstep(620., 300., p.y);
  float row = floor(p.y / 4.6), stroke = noise(vec2(p.x * .035 + row * 7.3 - uTime * .7 * (hash(vec2(row, 3.)) - .5), row * 3.1 + uTime * .75));
  float cut = smoothstep(.62, .7, stroke) * smoothstep(.36, .16, abs(fract(p.y / 4.6) - .5));
  c = mix(c, vec3(.96, .9, .74), cut * open * (.12 + .88 * path) * .8);
  float moon = length(p - vec2(727., 74.));
  c += vec3(1., .88, .62) * (exp(-max(0., moon - 31.) / 46.) * (.15 + .035 * sin(uTime * .8)) + .05 * smoothstep(33., 29., moon));
  // thin haze drifts along the far shore
  float haze = smoothstep(.45, .85, noise(vec2(p.x * .006 - uTime * .05, p.y * .03 + 4.))) * smoothstep(205., 245., p.y) * smoothstep(318., 268., p.y);
  return mix(c, vec3(.84, .8, .7), haze * .5);
}`,
  life: (ctx) => (time, view) => birds(ctx, time, view, { y: 128, spread: 9, n: 17, width: 1700, period: 58, size: .52, ink: '#25282c', skein: true, start: 24 }),
};

// Small birds in the print's own shorthand. A skein is the long line of geese that Hiroshige drew across the moon.
function birds(ctx, time, view, { y, spread, n, width, period, size, ink, skein, start = 12 }) {
  ctx.fillStyle = ink;
  for (let i = 0; i < n; i++) {
    const x = part((time + start) / period) * width - 60 - (skein ? i * 9.5 : i * 31 + 17 * sin(i * 5.1));
    if (x < view.left - 20 || x > view.right + 20) continue;
    const at = y + (skein ? i * -4.1 + 4 * sin(i * 1.9) : 0) + spread * sin(x * .006 + (skein ? 0 : i)) + 3 * sin(time * .7 + i);
    const wing = -3.5 + max(0, sin(time * 1.4 + i * .62)) * sin(time * 9 + i * 1.43) * 6;
    ctx.save();
    ctx.translate(x, at); ctx.scale(size * (1 + .2 * cos(i * 1.3)), size); ctx.globalAlpha = .88;
    ctx.beginPath();
    ctx.moveTo(-12, wing); ctx.quadraticCurveTo(-5, wing - 1, 0, -1); ctx.quadraticCurveTo(5, wing - 1, 11, wing - 1);
    ctx.quadraticCurveTo(4, wing + 1, 0, 2); ctx.quadraticCurveTo(-5, wing + 1, -12, wing); ctx.fill();
    ctx.restore();
  }
}

export const PAGES = { about: KISO, research: NARUTO, photography: RYOGOKU, notes: ATAKE, articles: KANAZAWA };
