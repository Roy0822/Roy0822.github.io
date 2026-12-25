import { FEEL, chargedAt, orbRadius, awaken, reveal, cancel, crossing, flight, flightRadius, initial, journey, press, release, step, timing, waveAt } from './domain-state.js?v=25';
import { showIntro, skyShader } from './domain-intro.js?v=25';
import { waveShader, createSparks } from './domain-wave.js?v=25';
import { createHand } from './domain-hand.js?v=25';
import { createVoid } from './domain-void.js?v=25';
import { SPELL_FONT, SPELL_TEXT, START, createWorld } from './domain-world.js?v=25';

const T = THREE, $ = (id) => document.getElementById(id);
const stage = $('stage'), canvas = $('world'), chargeButton = $('charge'), status = $('status'), score = $('score');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const spot = new T.Vector3();
const HORIZON = -.38; // where the gate sits in the plate, in half-heights from the centre

const FULLSCREEN = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }';
const quad = (material) => {
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material), scene = new T.Scene();
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { mesh, scene };
};

const NOISE = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p){ return noise(p) * .5 + noise(p * 2.03 + 5.) * .27 + noise(p * 4.1 + 9.) * .15 + noise(p * 8.3 + 2.) * .08; }`;

// The flat plate is folded into a corridor (two walls, floor, roof), so flying in moves near paper faster than far.
const plateShader = `
varying vec2 vUv; uniform sampler2D uPlate; uniform float uAspect, uWalked, uTravel, uTime;
${NOISE}
void main(){
  vec2 d = vec2((vUv.x * 2. - 1.) * max(uAspect, 1.5), vUv.y * 2. - 1. - (${HORIZON.toFixed(2)}));
  float depth = 1. / max(max(abs(d.x) / 12., d.y / 18.), max(-d.y / 3.2, 1. / ${START}.));
  depth = min(depth, max(${START}. - uWalked, 1.));
  vec2 from = d * depth / (depth + uWalked);
  vec2 uv = vec2(.498 + from.x * .5 / 1.777, .31 + from.y * .5);
  vec3 c = texture2D(uPlate, uv).rgb;
  c *= smoothstep(.14, .27, length((from - vec2(0., .04)) * vec2(.65, 1.))); // the painted gate gives way to the real one
  vec2 s = vec2(d.x * .7, d.y * 1.9);
  float cloud = fbm(s * 1.7 + vec2(uTime * .012, 0.));
  vec3 sky = mix(vec3(.05, .008, .1), vec3(.27, .02, .2), smoothstep(.35, .8, cloud) * smoothstep(1.5, .1, d.y)) + vec3(.13, .02, .24) * smoothstep(.9, .0, length(d));
  gl_FragColor = vec4(mix(c, sky, smoothstep(.5, .95, uTravel)), 1.);
}`;

const finalShader = `
varying vec2 vUv;
uniform sampler2D tScene, tHand, tVoid;
uniform float uAspect, uTime, uCharge, uTravel, uSpeed, uFlow, uHand, uVoid;
uniform vec2 uTip, uGate;
${NOISE}
${skyShader}
${waveShader}
vec3 bloom(vec2 uv){
  vec3 b = textureLod(tScene, uv, 2.5).rgb * .4 + textureLod(tScene, uv, 4.).rgb * .35 + textureLod(tScene, uv, 5.5).rgb * .35;
  return b * b * 1.15 + b * .06;
}
// Smoke you move through: two copies that grow past you in turn. uFlow runs backwards while the hand gathers.
float smoke(vec2 p, out float bright){
  float sum = 0.; bright = 0.;
  for (float i = 0.; i < 2.; i++) {
    float f = fract(uFlow + i * .5), w = 1. - abs(2. * f - 1.);
    vec2 q = p * mix(2.1, .5, f) + i * 7.3 + floor(uFlow + i * .5) * 3.7;
    vec2 bend = vec2(fbm(q * 1.1 + vec2(uTime * .035, 1.7)), fbm(q * 1.1 + vec2(4.2, -uTime * .05)));
    float n = fbm(q * vec2(1.5, 1.15) + bend * 2.6 + vec2(0., -uTime * .045));
    float strand = 1. - abs(2. * fbm(q * 2.4 + bend * 3.4) - 1.);
    sum += w * n; bright += w * smoothstep(.72, .98, strand) * n;
  }
  return sum;
}
void main(){
  vec2 p = (vUv * 2. - 1.) * vec2(uAspect, 1.), away = p - uTip;
  float r = length(away);
  vec2 dir = away / max(r,.001);
  bool burst = uImpact && uBurstAge < .86;
  float extent = min(1.,.48+.58*uAspect);
  float front = 0.;
  vec2 offset = vec2(0.);
  if (burst) {
    front = shockFront(r/extent,dir,uBurstAge);
    offset = extent*shockOffset(dir,r/extent,front,uBurstAge);
  } else if (uPulse > .001) {
    float launchFront = r - uLens*(.92+.24*noise(dir*5.));
    offset = dir*uPulse*.094*exp(-launchFront*launchFront*42.);
  }
  vec2 uv = vUv - .5*offset/vec2(uAspect,1.);
  if (burst) p -= offset;

  // Rushing forward smears the corridor out from the gate.
  vec2 gate = .5 + .5 * uBall.xy / vec2(uAspect, 1.), pull = (gate - uv) * .2 * uSpeed * smoothstep(.12, .75, length((gate - uv) * vec2(uAspect, 1.))) * .55; // keep the central path sharp
  float jitter = hash(gl_FragCoord.xy + fract(uTime) * 61.);
  vec3 c = vec3(0.);
  if (uSpeed > .01) {
    // Keep neighbouring rays on the same mip level. Derivatives of the
    // random sample offset otherwise produce tiny squares in the blur.
    float lod = clamp(log2(max(1., length(pull * vec2(textureSize(tScene, 0))) / 12.)), 0., 2.);
    for (float i = 0.; i < 12.; i++) c += textureLod(tScene, uv + pull * (i + jitter) / 12., lod).rgb;
    c /= 12.;
  }
  else c = texture2D(tScene, uv).rgb;
  if (burst) {
    vec2 split = .048*offset/vec2(uAspect,1.);
    c.rb = mix(c.rb, vec2(textureLod(tScene,uv-split,0.).r,
                          textureLod(tScene,uv+split,0.).b), smoothstep(0.,.055,length(offset)));
  }
  c += bloom(uv);
  // Hide the shrine's first frame behind a bank of mist.
  float veil = 1. - smoothstep(.025,.15,abs(uTravel - .66));
  c = mix(c, vec3(.072,.009,.124), veil * (1. - smoothstep(.18, .55, length(p - uGate))));

  float strands, density = smoke(p - vec2(0., ${HORIZON.toFixed(2)}), strands);
  float sides = smoothstep(.15, 1.1, abs(p.x) / max(uAspect, .8)), low = smoothstep(.1, -1., p.y);
  float clear = mix(.42 + .38 * sides + .42 * low, .2 + .3 * sides + .42 * low, smoothstep(.55, 1., uTravel));
  float a = smoothstep(.36, .74, density + .1 * uCharge + .1 * uSpeed) * clear;
  vec3 haze = mix(vec3(.05, .004, .12), vec3(.29, .02, .52), smoothstep(.42, .68, density));
  haze = mix(haze, vec3(.58, .05, .82), smoothstep(.62, .84, density + strands * .2));
  haze = mix(haze, vec3(.52, .027, .118) * (.3 + density), smoothstep(.26, 1.2, -p.x / uAspect + strands * .55) * .84);
  c = mix(c, haze, a * .85) + vec3(.4, .06, .6) * strands * clear * .55;

  // Keep the same sun, viewpoint, cloud phase and water through the
  // handoff. The distant walls show through the haze from the edges in.
  float red = 1. - smoothstep(-.65,.14,p.x / uAspect);
  c = mix(c, vec3(c.r + c.b*.48,c.g*.66,c.b*.46),red*.87);
  if (uReveal < 1.) {
    float mist = .15*strands + .22*density;
    float at = .33 - sides*.24 + mist*.52;
    c = mix(eclipse(p,uBall),c,smoothstep(at,at+.48,uReveal));
  }
  c = wave(c,p);
  c = trace(c,p);
  c = smallWaves(c,p);
  if (burst) c = detonation(c,away/extent,front,uBurstAge);
  else c = pressure(c,p);
  vec4 hand = texture2D(tHand, vUv)*uHand;
  c = c*(1.-hand.a)+hand.rgb;
  float fog = smoothstep(.42,.78,density)*(1.-smoothstep(-1.,-.35,p.y));
  c = mix(c, haze*.72, fog*.4*uHand);
  c += mix(vec3(1.,.13,.075),vec3(.57,.22,1.),smoothstep(-.16,.16,p.x))
       * hand.a * (.05*uCharge + .15*uPulse) * exp(-r*2.);
  c *= 1. - .45 * pow(length((vUv - .5) * vec2(1.05, 1.)) * 1.35, 2.6) * uReveal;
  c = speedLines(c, p);
  if (uVoid > 0.) { // the gate opens on daylight and drifting snow mist, and the valley stands in it
    vec2 o = p - uGate;
    float reach = uVoid * uVoid * (uAspect + 2.4), d = length(o) + (fbm(o * 2.3 - uTime * .3) - .5) * .9 * min(1., uVoid * 2.);
    vec3 light = mix(vec3(.98, .96, .91), texture2D(tVoid, vUv).rgb, smoothstep(.1, .95, reach - d));
    c += vec3(.95, .86, .7) * exp(-max(0., d - reach) * 4.) * smoothstep(0., .2, uVoid) * .4;
    c = mix(c, light, smoothstep(-.28, .06, reach - d));
  }
  c += (jitter - .5) * .029 * uReveal;
  gl_FragColor = vec4(c, 1.);
}`;

let state = initial(), clock = 0, last = 0, flow = 0, slow = 0, quality = 1, skyStart = 0, keyboardEntry = false, view = { w: 1, h: 1, end: 9.6 };
let aim = [0, 0], look = [0, 0], cameraZ = START, speed = 0, arrived = 0, leaving = false, gone = false, home;
const off = new AbortController(), untilHome = { signal: off.signal }; // what the game listens to outside its own elements
// The small waves in the air, the hand that sends the next one, and how far each hand is pushed out.
const WAVES = 6, waves = [], thrust = [0, 0];
let turn = 1;
let renderer, world, hand, sparks, beyond, valley, camera, sceneTarget, handTarget, finalQuad, shared;

async function build(fontReady) {
  shared = {
    uTime: { value: 0 }, uCharge: { value: 0 }, uWind: { value: 0 }, uPixels: { value: 1 }, uCamera: { value: START }, uRift: { value: 0 }, uOpen: { value: 0 }, uNear: { value: 0 },
    uAspect: { value: 1 }, uTravel: { value: 0 }, uWalked: { value: 0 }, uBurstAge: { value: -1 }, uImpact: { value: false }, uValley: { value: null },
  };
  renderer.setClearColor(0, 0);
  const background = new T.TextureLoader().loadAsync('assets/domain/corridor.webp');
  let texture;
  [world, hand, beyond, texture] = await Promise.all([createWorld(shared, fontReady), createHand(shared), createVoid(stage), background]);
  sparks = createSparks(shared);
  world.scene.add(sparks);
  valley = new T.CanvasTexture(beyond.canvas);
  valley.minFilter = T.LinearFilter;
  valley.generateMipmaps = false;
  shared.uValley.value = valley;
  const plate = quad(new T.ShaderMaterial({
    uniforms: { ...shared, uPlate: { value: texture } },
    vertexShader: FULLSCREEN, fragmentShader: plateShader, depthTest: false, depthWrite: false,
  })).mesh;
  plate.renderOrder = -10;
  world.scene.add(plate);
  camera = new T.PerspectiveCamera(2 * Math.atan(.5) * 180 / Math.PI, 1, .1, START + 40);
  sceneTarget = new T.WebGLMultisampleRenderTarget(4, 4, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  handTarget = new T.WebGLMultisampleRenderTarget(4, 4, { encoding: T.sRGBEncoding });
  finalQuad = quad(new T.ShaderMaterial({
    uniforms: {
      ...shared, tScene: { value: sceneTarget.texture }, tHand: { value: handTarget.texture }, tVoid: shared.uValley, uVoid: { value: 0 }, uGate: { value: new T.Vector2() }, uTip: { value: new T.Vector2() },
      uBall: { value: new T.Vector3() }, uRush: { value: 0 }, uSpeed: { value: 0 }, uFlow: { value: 0 }, uSkyLook: { value: new T.Vector2() }, uSkyTime: { value: 0 },
      uReveal: { value: 0 }, uDraw: { value: 0 }, uCast: { value: 0 },
      uWaves: { value: Array.from({ length: WAVES }, () => new T.Vector4()) }, uWaveHue: { value: new Array(WAVES).fill(0) },
      uPulse: { value: 0 }, uLens: { value: 0 }, uHand: { value: 1 },
    },
    vertexShader: FULLSCREEN, fragmentShader: finalShader, depthTest: false, depthWrite: false,
  }));
}

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight, aspect = w / h;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2400000 / (w*h))) * quality);
  renderer.setSize(w, h, false);
  const { width, height } = canvas;
  sceneTarget.setSize(width, height);
  handTarget.setSize(width, height);
  beyond.resize(w, h);
  valley.dispose(); // its size is fixed on the graphics card
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  shared.uAspect.value = aspect;
  shared.uPixels.value = height;
  view = { w, h, end: Math.max(9.6, 7.2 / aspect) };
}

function setPhase(next) {
  const was = state.phase;
  state = next;
  if (state.phase === was) return;
  stage.dataset.phase = state.phase;
  if (was === 'awakening') {
    begin.hidden = true;
    if (keyboardEntry) chargeButton.focus({ preventScroll: true });
  }
  if (state.phase === 'open') status.textContent = 'The seal breaks. You pass through the opening.';
  if (state.phase === 'void') status.textContent = `You are through. ${score.textContent}. Back to the home page.`;
}

// The frame delta is capped for animation, but must not shorten a hold
// on slow devices. Use event timestamps for the precise release boundary.
let pressStart = null;
function startHold(at) {
  if (state.phase !== 'idle') return;
  pressStart = at;
  setPhase(press(state));
}
function finishHold(at) {
  if (pressStart === null) return;
  const seconds = (at - pressStart) / 1000;
  setPhase(release(chargedAt(seconds)));
  if (state.phase === 'strike') {
    waves.length = 0;
    home ??= fetchHome();
    home.catch(() => {}); // arrive() deals with it
    const now = timing(seconds), best = Math.max(now, +localStorage.getItem('best-timing') || 0);
    localStorage.setItem('best-timing', best);
    score.textContent = `Timing ${now}, best ${best}`;
  } else sendWave(state.charge);
  pressStart = null;
}

// The home page is fetched during the flight and joined on at the end. Loading it anew would freeze the picture.
async function fetchHome() {
  const answer = await fetch('./');
  if (!answer.ok) throw new Error(`Home page: ${answer.status}`);
  const page = new DOMParser().parseFromString(await answer.text(), 'text/html');
  const scripts = [...page.querySelectorAll('script[type=module]')].map((s) => new URL(s.getAttribute('src'), location).href);
  for (const href of scripts) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href }));
  return { page, scripts };
}
async function arrive() {
  try {
    const { page, scripts } = await home;
    // The game keeps drawing on top until the home page has painted the same view beneath it.
    stage.removeAttribute('id');
    stage.style.cssText = 'position: fixed; inset: 0; z-index: 1';
    page.querySelector('#stage').dataset.arrival = JSON.stringify([arrived, clock, look[0]]);
    document.body.append(...page.querySelectorAll('body > :not(script)'));
    history.replaceState(null, '', './');
    await Promise.all(scripts.map((src) => import(src)));
    document.title = page.title;
    gone = true;
    off.abort();
    stage.remove();
    renderer.dispose();
    renderer.forceContextLoss(); // give the graphics memory back
  } catch (error) {
    console.error(error);
    location.replace('./');
  }
}

// A tap is pushed out by one hand, then the other; a longer hold by both together.
function sendWave(charge) {
  const side = charge > .3 ? 0 : turn = -turn;
  waves.unshift({ side, charge, age: 0 });
  waves.length = Math.min(waves.length, WAVES);
}
function moveWaves(dt, u, still) {
  const ring = u.uTip.value.set(0, .04), narrow = Math.min(1, camera.aspect / 1.06);
  for (let i = 0; i < WAVES; i++) {
    const wave = waves[i], to = u.uWaves.value[i];
    if (!wave) { to.z = 0; continue; }
    if (still) wave.age = Math.max(wave.age, FEEL.wave); // reduced motion: no flight, only the ripple
    const { near, at } = waveAt(wave.age), x = wave.side * .4 * narrow, y = -.04;
    to.set(ring.x + (x - ring.x) * near, ring.y + (y - ring.y) * near, at < 1 ? (.15 + .2 * wave.charge) * narrow * near : at < 2 ? .13 * narrow : 0, at);
    u.uWaveHue.value[i] = (wave.side + 1) / 2;
    wave.age += dt;
  }
  [-1, 1].forEach((side, i) => {
    const out = !still && waves.some((w) => w.side !== -side && w.age < .16);
    thrust[i] += (out - thrust[i]) * (1 - Math.exp(-dt * (out ? 34 : 10)));
  });
}

function frame(now) {
  if (gone) return;
  const raw = (now - last) / 1000, dt = Math.min(Math.max(raw, .001), .1); // never 0: speeds divide by it
  last = now;
  // The stationary half-second follows real time even on slow renderers.
  const elapsed = state.phase === 'open' ? Math.max(0, raw) : dt;
  setPhase(pressStart === null ? step(state, elapsed) : chargedAt((now - pressStart) / 1000));
  const still = calm.matches;
  // Reduced motion: same gesture, but the two places simply swap. No flight, shake, flash or drifting.
  if (still && ['awakening', 'strike', 'open', 'entering'].includes(state.phase)) setPhase(step(state, 99));
  const { phase, charge, t } = state;
  if (!still) clock += dt;

  // 40 ms, not 16: browsers that cap at 30 Hz (low power mode) must not lose sharpness for nothing.
  // shortcut: quality only steps down, once the first load jank is past; add recovery if it ever drops too eagerly
  if (clock > .65 && raw < .35) slow = raw > .04 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 24 && quality > .6) { quality *= .75; slow = 0; resize(); }

  const ready = phase === 'charging' && charge >= 1;
  stage.toggleAttribute('data-ready', ready);
  const label = ready ? 'Release' : 'Push';
  if (chargeButton.textContent !== label) chargeButton.textContent = label;

  look = look.map((v, i) => v + (aim[i] - v) * Math.min(1, dt * 4));
  const lookX = still ? 0 : look[0], lookY = still ? 0 : look[1], cross = crossing(state);
  shared.uTime.value = clock;
  if (phase === 'entering' || phase === 'void') {
    // Let the far side emerge as the white paint covers the last edges.
    arrived = phase === 'void' ? arrived + dt : Math.max(0, t - (FEEL.enter - .69));
    if (phase === 'void') { // the print covers everything else
      beyond.draw(still ? 0 : dt, clock, still ? 1 : 1 - Math.exp(-arrived * 1.9), lookX, 1, 0);
      if (!leaving) { leaving = true; arrive(); }
      requestAnimationFrame(frame);
      return;
    }
  }

  const travel = journey(state);
  const since = phase === 'strike' ? t : -1;
  const atGate = phase === 'open' || phase === 'entering';
  const power = T.MathUtils.smoothstep(charge,0,1) * (1 - T.MathUtils.smoothstep(since,0,.4));
  const drop = atGate ? 1
    : T.MathUtils.clamp((since - .11) / .44, 0, 1) ** 1.6;

  const k = flight(state);
  const inward = Math.min(1, cross ** 2.2 * 1.9);
  const walked = (START - view.end) * travel + inward * (view.end - .1), z = START - walked;
  const impact = .74, reached = Math.max(0, (k - impact) / (1 - impact));
  const hit = k >= impact || phase === 'open';
  const afterHit = since - impact * FEEL.travel;
  const age = phase === 'open' ? t + (1-impact)*FEEL.travel : hit ? afterHit : since;
  shared.uBurstAge.value = age;
  shared.uImpact.value = hit && !still;
  sparks.visible = !still && age >= 0 && age < (hit ? 1.35 : 1.06);
  world.shrine.visible = travel >= .66;
  shared.uRift.value = atGate ? 1 : T.MathUtils.smoothstep(afterHit, .035, .48);

  const velocity = Math.abs(cameraZ - z) / dt;
  speed += (Math.min(1, velocity / 56) - speed) * Math.min(1, dt * 12);
  cameraZ = z;
  if (still) speed = 0;
  // Settle the camera on the impact axis. During the pause, pointer
  // movement cannot drag the opening away from the flight path.
  const steer = 1 - T.MathUtils.smoothstep(travel, .72, 1);
  const align = T.MathUtils.smoothstep(cross, 0, .6);
  camera.projectionMatrix.elements[9] = -HORIZON * (1 - align);
  camera.position.set(lookX * .3 * steer, 1.6 + lookY * .14 * steer + .46 * align, z);
  camera.updateMatrixWorld();
  flow += dt * (.012 + speed * .55 - (phase === 'charging' && !still ? .1 * charge : 0)) * (still ? 0 : 1);

  shared.uCharge.value = still ? power * .4 : power;
  shared.uWind.value = speed * .8 + (still ? 0 : power * .25);
  shared.uCamera.value = z;
  shared.uTravel.value = travel;
  shared.uWalked.value = walked;
  shared.uOpen.value = Math.max(0, travel * 5 - 4) + 2.2 * Math.sin(Math.min(1, reached) * Math.PI);
  shared.uNear.value = inward;
  if (!still) world.flicker(clock);

  const u = finalQuad.mesh.material.uniforms;
  const progress = reveal(state), morph = T.MathUtils.smoothstep(progress,0,.87);
  const draw = T.MathUtils.clamp((progress-.17)/.83,0,1);
  const held = drop < 1 && draw > 0;
  u.uReveal.value = progress;
  u.uDraw.value = draw;
  u.uSkyTime.value = skyStart + clock;
  const size = orbRadius(charge);
  const gate = spot.set(0, 2.06, -.14).project(camera);
  u.uGate.value.set(gate.x * camera.aspect, gate.y);
  moveWaves(dt, u, still);
  if (held) {
    hand.update({ charge, thrust, radius: size, since, drop, time: clock, aspect: camera.aspect, still, draw });
    renderer.setRenderTarget(handTarget);
    renderer.render(hand.scene, hand.camera);
  }

  u.uTip.value.set(0,.04);
  if (hit) u.uTip.value.copy(u.uGate.value);

  const ball = u.uBall.value, start = u.uSkyLook.value;
  const scale = Math.min(1, camera.aspect / 1.06);
  const launch = phase === 'strike';

  ball.set(-start.x*.022*(1-morph), T.MathUtils.lerp(.17-start.y*.022,.04,morph),
    T.MathUtils.lerp(Math.min(.325,camera.aspect*.53),size*scale,morph));
  if (launch) {
    // Keep a clear line of sight to the seal until the final dive.
    const target = T.MathUtils.smoothstep(k,.565,impact);
    ball.x = u.uGate.value.x * target;
    ball.y += (u.uGate.value.y - ball.y) * target;
    ball.z = hit ? 0 : flightRadius(charge,camera.aspect,k);
  } else if (atGate) ball.z = 0;

  u.uCast.value = launch ? 1 : 0;
  u.uPulse.value = still || hit || age < 0 ? 0 : Math.exp(-age*7.4);
  u.uLens.value = Math.max(0,age) * 4.6;
  u.uRush.value = T.MathUtils.smoothstep(k, 0, .032) * (1 - T.MathUtils.smoothstep(k, .66, .89));
  u.uVoid.value = Math.max(0, cross - .49) / .51;
  if (u.uVoid.value > 0 || shared.uRift.value > 0) {
    beyond.draw(dt, clock, 1 - Math.exp(-arrived * 1.9), lookX, 1, 0); // the animals wake on the home page
    valley.needsUpdate = true;
  }
  u.uHand.value = held ? T.MathUtils.smoothstep(draw,0,.19)*(1 - T.MathUtils.smoothstep(drop,.45,1)) : 0;
  u.uSpeed.value = speed * (phase === 'strike' ? 1 : .34);
  u.uFlow.value = flow + 40; // stays positive while it runs backwards
  renderer.setRenderTarget(sceneTarget);
  renderer.render(world.scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(finalQuad.scene, camera);
  requestAnimationFrame(frame);
}

function listen() {
  let pointer = null, keyDown = false, timer;
  const isControl = (target) => target.closest('.mast a, #begin');
  stage.addEventListener('pointerdown', (e) => {
    if (e.button || pointer !== null || isControl(e.target)) return;
    if (state.phase !== 'idle') return;
    pointer = e.pointerId;
    startHold(e.timeStamp);
  });
  addEventListener('pointerup', (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    finishHold(e.timeStamp);
  }, untilHome);
  const drop = () => { pointer = null; keyDown = false; clearTimeout(timer); pressStart = null; setPhase(cancel(state)); };
  addEventListener('pointercancel', (e) => { if (e.pointerId === pointer) drop(); }, untilHome);
  addEventListener('blur', drop, untilHome);
  document.addEventListener('visibilitychange', () => { last = performance.now(); drop(); }, untilHome);
  addEventListener('pointermove', (e) => { aim = [e.clientX / view.w * 2 - 1, 1 - e.clientY / view.h * 2]; }, untilHome);
  stage.addEventListener('contextmenu', (e) => { if (!isControl(e.target)) e.preventDefault(); }); // long press on Android

  const isKey = (e) => e.key === ' ' || e.key === 'Enter';
  chargeButton.addEventListener('keydown', (e) => {
    if (!isKey(e)) return;
    e.preventDefault();
    if (!e.repeat && state.phase === 'idle') { keyDown = true; startHold(e.timeStamp); }
  });
  addEventListener('keyup', (e) => {
    if (!keyDown || !isKey(e)) return;
    e.preventDefault(); // focus may already be on the other button
    keyDown = false;
    finishHold(e.timeStamp);
  }, untilHome);
  // A click with no pointer or key behind it comes from assistive tech, which cannot hold: charge for them.
  chargeButton.addEventListener('click', (e) => {
    if (e.detail || state.phase !== 'idle') return;
    startHold(e.timeStamp);
    timer = setTimeout(() => finishHold(performance.now()), FEEL.chargeTime * 1000 + 50);
  });
  addEventListener('resize', resize, untilHome);
}

// The first click only lifts the curtain. Load the models while the verse
// appears, and attach the hold gesture after both entry and loading.
const begin = $('begin');
if (matchMedia('(pointer: coarse)').matches) begin.querySelector('.invitation').textContent = 'Tap to enter';
let stopIntro;
const entry = new Promise(resolve => begin.addEventListener('click', e => {
  begin.classList.add('leaving');
  begin.disabled = true;
  resolve(e.detail === 0);
}, { once: true }));

try {
  renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('WebGL 2 is needed');
  stopIntro = showIntro(renderer, quad, FULLSCREEN, NOISE, stage, calm);
  canvas.addEventListener('webglcontextlost', () => location.reload(), untilHome);
  const font = document.fonts.load(SPELL_FONT, SPELL_TEXT).catch(() => {});
  const fontReady = Promise.race([font, new Promise(resolve => setTimeout(resolve, 2500))]);
  await build(fontReady);
  // Let the driver prepare the second scene while the sky is visible.
  renderer.compile(world.scene, camera);
  renderer.compile(finalQuad.scene, camera);
  // Draw it once out of sight too, or sending the shrine to the graphics card stops the flight for a moment.
  renderer.setRenderTarget(sceneTarget);
  renderer.render(world.scene, camera);
  renderer.setRenderTarget(null);
  keyboardEntry = await entry;
  const sky = stopIntro();
  skyStart = sky.time;
  finalQuad.mesh.material.uniforms.uSkyLook.value.copy(sky.look);
  setPhase(awaken());
  chargeButton.hidden = false;
  listen();
  requestAnimationFrame(now => {
    resize();
    last = now;
    frame(now);
  });
} catch (error) {
  stopIntro?.();
  canvas.remove();
  console.error(error);
  await entry;
  begin.hidden = true;
  stage.dataset.phase = 'idle';
}
