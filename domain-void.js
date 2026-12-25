// Beyond the gate: a white universe around a dark sun, with ink that lands and slowly dissolves.
const T = THREE, INKS = 7;

export function createVoid(uniforms) {
  const ink = Array.from({ length: INKS }, () => new T.Vector4(0, 0, -99, 0)); // x, y, moment it lands, size
  // Each stroke keeps its own launch angle, curvature, speed and texture.
  const depth = new Float32Array(INKS);
  const brush = Array.from({ length: INKS }, () => new T.Vector4());
  const range = (a,b) => a + (b-a)*Math.random();
  let next = 0, later = [];
  function drop(x, y, at, size, angle = range(0,2*Math.PI)) {
    depth[next] = range(.12,.98);
    ink[next].set(x, y, at, size);
    brush[next].set(angle, range(-.38,.38), range(.85,1.35), range(1,99));
    next = (next + 1) % INKS;
  }
  const material = new T.ShaderMaterial({
    uniforms: { ...uniforms, uInk: { value: ink }, uDepth: { value: depth }, uBrush: { value: brush }, uLook: { value: new T.Vector2() }, uArrive: { value: 0 } },
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `
varying vec2 vUv; uniform float uAspect, uTime, uArrive; uniform vec2 uLook; uniform float uDepth[${INKS}]; uniform vec4 uInk[${INKS}], uBrush[${INKS}];
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; } return s; }
float ring(float r, float at, float width){ return exp(-pow((r - at) / width, 2.)); }
void main(){
  vec2 screen = (vUv * 2. - 1.) * vec2(uAspect, 1.), p = screen - vec2(0., .05) + uLook * .035;
  // Settle to one side of the directory once the foreground has passed.
  float settle = smoothstep(.85,2.15,uArrive);
  bool tall = uAspect <= 1.;
  vec2 resting = tall ? vec2(0.,.44) : vec2(-.43*uAspect,0.);
  p -= resting*settle;
  p /= mix(1.,tall ? .56 : min(.89,uAspect*.61),settle);
  p *= 1. + .55 * exp(-uArrive * 1.1);                                   // still gliding when we arrive
  p /= min(1., uAspect * .62 + .32);
  float r = length(p), a = atan(p.y, p.x), t = uTime * .05;
  vec2 around = vec2(cos(a - t), sin(a - t));

  // the white itself: never flat, like light inside a cloud
  vec2 far = screen * .8 + uLook * .012; float mist = fbm(far * 1.1 + vec2(t * .5, 0.) + fbm(far * 1.7 - t) * .9);
  vec3 white = mix(vec3(.80, .865, .955), vec3(.995, .997, 1.), smoothstep(.28, .62, mist));
  vec3 c = white;

  // blue deep around the sun
  vec2 q = p * 1.35 + around * .25; float swirl = fbm(q * 1.5 + vec2(fbm(q * 2.1 + t), fbm(q * 1.9 - t + 4.)) * 1.5);
  float deep = smoothstep(1.02, .3, r + (swirl - .5) * .9);
  vec3 blue = mix(vec3(.012, .022, .085), vec3(.10, .24, .56), smoothstep(.32, .72, swirl)); blue = mix(blue, vec3(.50, .70, .95), smoothstep(.6, .86, swirl) * .75);
  c = mix(c, blue, deep);
  vec2 cell = p * 46.; float star = step(.985, hash(floor(cell))) * smoothstep(.32, .0, length(fract(cell) - .5));
  c += star * deep * (.5 + .5 * sin(uTime * 1.3 + hash(floor(cell) + 7.) * 40.));

  // circling light: thin, broken, some of it gold
  float e = r * (1. + .025 * sin(a * 2. + .6)), arc = 0., gold = 0.;
  for (float i = 0.; i < 6.; i++) {
    float turn = a + uTime * (.07 - .011 * i) + i * 1.9, bright = pow(.5 + .5 * sin(turn), 5.) + .35 * pow(.5 + .5 * sin(turn * 2. + i), 8.);
    float line = ring(e, .47 + i * .034, .0035 + .0025 * mod(i, 3.)) + .3 * ring(e, .47 + i * .034, .019);
    arc += line * bright; gold += line * bright * step(mod(i, 3.), .5);
  }
  c += (arc * vec3(.72, .88, 1.) + gold * vec3(.5, .28, .02)) * mix(.12, 1., deep);

  // the sun: black, with a crown like down feathers
  float feather = noise(vec2(a * 26., r * 7. - uTime * .25)) * .6 + noise(vec2(a * 61. + 4., r * 12. - uTime * .4)) * .4;
  float crown = exp(-max(0., r - .255) * mix(26., 7.5, feather * feather)) * smoothstep(.235, .262, r);
  c = mix(c, vec3(.83, .93, 1.), clamp(crown * 1.05, 0., 1.));
  c = mix(c, vec3(.006, .008, .02), smoothstep(.259, .249, r + (feather - .5) * .004));

  // white paint breaking over all of it
  vec2 s = p * 1.18 + vec2(t * .35, -t * .2) - uLook * .03; float blot = fbm(s * 1.25 + 7.) + .16 * (noise(s * 13.) - .5) + .09 * (noise(s * 34.) - .5);
  float edge = blot + .19 * smoothstep(.25, 1.15, r) - .17 * smoothstep(.42, .2, r), paint = smoothstep(.612, .622, edge);
  c = mix(c, c * vec3(.66, .74, .9), smoothstep(.55, .612, edge) * (1. - paint) * deep * .7);          // its shadow
  c = mix(c, mix(vec3(.87, .915, .98), vec3(1.), smoothstep(.615, .72, edge)), paint);

  // ink
  for (int i = 0; i < ${INKS}; i++) {
    float age = uTime - uInk[i].z, size = uInk[i].w, seed = uBrush[i].w;
    if(age < 0. || age > 14.) continue;
    float z = uDepth[i], advance = 1.-exp(-age*2.7);
    vec2 d = screen - uInk[i].xy;
    d += advance*(uLook*(z-.36)*.18 - uInk[i].xy*z*.19 + vec2(0.,age*.015*z));
    size *= 1.+z*.39*advance;
    float away = length(d);
    if (away > size * 4.5) continue;
    float fling = uBrush[i].x, bend = uBrush[i].y, elapsed = age*uBrush[i].z;
    float land = 1. - exp(-elapsed*14.), wash = 1. - exp(-age*.48);
    vec2 dir = vec2(cos(fling), sin(fling)), e = vec2(dot(d, dir), dot(d, vec2(-dir.y, dir.x))) / size;
    e.y -= bend * e.x * clamp(e.x,0.,1.6);
    vec2 water = vec2(fbm(d * 3.4 / size * .5 + seed + age * .02), fbm(d * 3.4 / size * .5 - seed - age * .02)) - .47;
    vec2 w = e + water * (.95 + 1.1 * wash) + vec2(0., (noise(vec2(e.x * .7 + seed, e.y * 7.)) - .5) * .5 * smoothstep(.1, 1.2, e.x)); w.x -= .2 * land; // torn into strands where it is thinnest
    float shape = length(w * vec2(mix(1.15, .46, smoothstep(-.5, .9, w.x)), 1.75 + .75 * clamp(w.x, -.6, 1.4))) - .78 * land * (1. + .4 * wash) + (noise(d * 55. / size * .3 + seed) - .5) * .09;
    float feather = .012 + .36 * wash + .15*(1.-z), mark = 1. - smoothstep(-feather, feather, shape);
    float pool = exp(-pow((shape + .05 + .1 * wash) / (.07 + .12 * wash), 2.)), tone = mix(.92, .34 + .5 * fbm(e * 2.6 + water * 3. + seed), smoothstep(0., .45, wash)) + .4 * pool * (1. - .6 * wash);
    for (float k = 0.; k < 9.; k++) {                                     // beads that fly ahead of it
      float h = hash(vec2(k, seed)), g = hash(vec2(seed, k + 3.)), lane = (h - .5) * (1.1 + g); float tFly = max(0.,elapsed - .038*g);
      float travel = 1. - exp(-tFly*(8.5 + 7.*h));
      float reach = (1.2 + 2.1*g*g)*travel;
      float bow = (hash(vec2(k+6.,seed))-.5)*1.4*travel*(1.-travel);
      vec2 off = e - vec2(reach, lane * reach * .74 + bow); float big = (.022 + .085 * h * h * (1. - .5 * g)) * smoothstep(.0, .065, tFly) * (1. + .5 * wash);
      if (big < .0001) continue;
      float bead = 1. - smoothstep(.8 - .6*wash, 1.1, length(off * vec2(.46+.36*travel,1.))/big + water.x*1.2);
      mark = max(mark, bead); tone = max(tone, bead * .82);
    }
    float left = mark * clamp(tone, 0., 1.) * mix(1., .5, wash) * (1. - smoothstep(4.5, 14., age));
    left *= mix(smoothstep(.26,.72,r),1.,smoothstep(.35,.56,z));
    vec3 stain = mix(vec3(.29,.41,.61),vec3(.01,.019,.06),z);
    c = mix(c,mix(stain,c*stain,.35),left*(.48+.52*z));                                      // ink stains the paper, it does not cover it
  }
  float paper = tall ? 1.-smoothstep(.0,.32,screen.y) : smoothstep(-.15,.22,screen.x/uAspect);
  c = mix(c,vec3(.964,.973,.98),.89*paper*settle);
  c = mix(vec3(1.), c, smoothstep(0., .78, uArrive));
  c += (hash(gl_FragCoord.xy + fract(uTime)) - .5) * .014;
  gl_FragColor = vec4(c, 1.);
}`,
  });
  return {
    material,
    splash: (x, y, time, angle) => drop(x, y, time, .2 + .14 * Math.random(), angle),
    arrive(time, aspect, still) { // the first strokes land by themselves
      ink.forEach(stroke => stroke.z = -99);
      next = 0;
      const w = Math.min(aspect, 1.9), side = Math.random() < .5 ? -1 : 1;
      later = still ? [] : [.25, .76, 1.54].map((delay, i) => {
        const sign = i === 1 ? -side : side;
        const x = sign * w * range(.42,.75);
        const y = (i === 0 ? 1 : -1)*range(.26,.68);
        const angle = Math.atan2(-y,-x) + range(-1.22,1.22);
        return [x, y, time + delay + range(-.08,.08), range(.22,.39)*Math.min(1,aspect), angle];
      });
    },
    update(time, aspect) {
      while (later.length && later[0][2] <= time + .02) drop(...later.shift());
      if (!later.length) { // then one now and then, away from the sun
        const side = Math.random() * 6.28, w = Math.min(aspect, 1.9);
        later.push([Math.cos(side) * .85 * w, Math.sin(side) * .72, time + range(2.2,4.1), (.16 + .2 * Math.random()) * Math.min(1, aspect)]);
      }
    },
  };
}
