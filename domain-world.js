// The place: a corridor of curses that ends at a torii. Units are metres, the gate stands at z = 0.
export const START = 150;

const SPELLS = [
  '忘れたとは言わせぬ', '何故、我を置いて逝った', '幾度死しても、汝を求む', '永遠に離しはせぬ',
  'まだ終わってなどいない', '愛も憎しみも、もはや同じ', 'もう誰にも届かぬ声', '何故、我だけが',
  '救いなど、とうに捨てた', 'この恨み、永劫消えず', '汝に安息など与えぬ', '我が嘆き、汝の呪いとなれ',
  '怨嗟の声は夜を裂く', '許さぬ、決して許さぬ', 'その名を口にするなかれ', '禁忌の門を開くなかれ',
  '此処より先、神も救えぬ', '封印は既に朽ち果てた', '黄泉より来たりし影', '死は終わりにあらず',
  '死してなお彷徨う魂', '永遠の夜に沈め', '冥き底にて汝を待つ', '天を裂き、地を穿つ',
  '神すら我を裁けぬ', '神々よ、沈黙せよ', '我が意志は死をも超える', '終焉の刻は来たれり',
];
const SIGNS = ['怨嗟', '呪縛', '永劫', '常闇', '無間', '黄泉', '深淵', '慟哭', '奈落', '残響', '終焉', '魂魄'];
const WHISPERS = ['みつけた', 'ずっと見ている', '聞こえるか', '振り返るな', 'ここにいる', 'だれか', 'どうして', 'かえりたい', '忘れるな', 'もう遅い'];
const CHARMS = ['魂よ常闇へ還れ', '死者は眠らず', '光よ滅びよ', '万象よ闇に帰せ'];
export const SPELL_FONT = '700 84px "Shippori Mincho", "Yu Mincho", "Hiragino Mincho ProN", "Noto Serif CJK JP", serif';
export const SPELL_TEXT = [...new Set([...SPELLS, ...SIGNS, ...WHISPERS, ...CHARMS].join(''))].join('');

let seed = 822;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const range = (a, b) => a + (b - a) * rnd();
const T = THREE;

const NOISE = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p){ return noise(p) * .5 + noise(p * 2.03 + 5.) * .27 + noise(p * 4.1 + 9.) * .15 + noise(p * 8.3 + 2.) * .08; }`;

/* ---------- incantations: one instance per character ---------- */

function glyphAtlas() {
  const cell = 128, columns = 16, rows = Math.ceil(SPELL_TEXT.length / columns);
  const canvas = Object.assign(document.createElement('canvas'), { width: cell * columns, height: cell * rows });
  const g = canvas.getContext('2d');
  g.font = SPELL_FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  [...SPELL_TEXT].forEach((char, i) => {
    const x = (i % columns + .5) * cell, y = (Math.floor(i / columns) + .5) * cell;
    g.shadowColor = '#fff';
    g.shadowBlur = 12;
    g.fillText(char, x, y);
    g.shadowBlur = 0;
    g.fillText(char, x, y);
  });
  const texture = new T.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return { texture, columns, rows };
}

function incantations(uniforms) {
  const { texture, columns, rows } = glyphAtlas(), base = [], info = [], cell = [], look = [];
  let count = 0, nearWhispers = 0;
  const column = (x, y, z, size, alpha) => {
    // A repeating shuffle of 20 columns gives 12 verses, 5 signs and 3 whispers.
    const slot = (count++ * 7) % 20, sign = slot >= 12 && slot < 17, whisper = slot >= 17;
    const pool = sign ? SIGNS : whisper ? WHISPERS : SPELLS;
    const near = whisper && z > START - 16 && count <= 36;
    const pick = Math.floor(rnd() * pool.length);
    const word = [...pool[near ? nearWhispers % pool.length : pick]];
    const way = whisper ? 0 : rnd() > .5 ? 1 : -1;
    let period = range(8, 16), phase = rnd();
    size *= sign ? 2.25 : whisper ? .89 : 1;
    alpha *= sign ? .37 : whisper ? .86 : .66;
    if (near) {
      // One readable whisper at a time. Store x as a fraction of a half-screen
      // so these columns stay in the corners when the screen is rotated.
      period = 45;
      phase = (45 - 2 - 9 * nearWhispers) / period;
      const depth = START - z;
      x = (nearWhispers % 2 ? .74 : -.72) * .5 * depth;
      y = 1.6 + (nearWhispers % 3 ? .32 : .84) * .5 * depth;
      size = .032 * depth;
      alpha = .85;
      nearWhispers++;
    }
    word.forEach((char, j) => {
      const at = SPELL_TEXT.indexOf(char);
      const comma = char === '、';
      base.push(x + (comma ? size * .54 : 0), y - (j - word.length / 2 - (comma ? .54 : 0)) * size * 1.16, z);
      info.push(j, period, phase, way);
      cell.push(at % columns, rows - 1 - Math.floor(at / columns));
      look.push(size, alpha);
    });
  };
  // Around the visitor at the start: placed by where they fall on the screen, left and right of the hand.
  for (let i = 0; i < 36; i++) {
    const depth = range(3.2, 15), side = i % 2 ? 1 : -1;
    column(side * range(.35, 1.72) * depth * .5, 1.6 + range(-.55, 1.15) * depth * .5, START - depth, range(.17, .34) * (depth < 6 ? .8 : 1.15), range(.4, 1));
  }
  // Along the way, close enough to rush past.
  for (let i = 0; i < 152; i++) column((i % 2 ? 1 : -1) * range(1.7, 6.5), range(.4, 6), range(13, START - 14), range(.24, .6), range(.45, 1));
  // A few still drift around the gate.
  for (let i = 0; i < 12; i++) column((i % 2 ? 1 : -1) * range(4.4, 8), range(2, 6.5), range(-3, 3), range(.2, .34), range(.35, .7));

  const quad = new T.PlaneGeometry(1, 1), geometry = new T.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.attributes.position);
  geometry.setAttribute('uv', quad.attributes.uv);
  for (const [name, data, n] of [['aBase', base, 3], ['aInfo', info, 4], ['aCell', cell, 2], ['aLook', look, 2]]) {
    geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(data), n));
  }
  const material = new T.ShaderMaterial({
    uniforms: { ...uniforms, uAtlas: { value: texture }, uGrid: { value: new T.Vector2(columns, rows) } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
attribute vec3 aBase; attribute vec4 aInfo; attribute vec2 aCell, aLook;
uniform float uTime, uCharge, uAspect; uniform vec2 uGrid;
varying vec2 vUv, vCell; varying float vAlpha, vGone, vSeed;
void main(){
  float f = fract(uTime / aInfo.y + aInfo.z), b = f - aInfo.x * .014, gone = max(0., b - .5);
  vSeed = aInfo.z * 40. + aInfo.x; vGone = gone * 3.; vCell = aCell; vUv = uv;
  vAlpha = aLook.y * clamp(min(b * 7., (.86 - b) * 6.), 0., 1.) * (1. + .8 * uCharge);
  if (aInfo.w == 0.) {
    vGone = 0.; gone = 0.;
    vAlpha = aLook.y * smoothstep(.18, .32, f) * (1. - smoothstep(.44, .62, f));
  }
  bool nearby = aInfo.y > 40.;
  if (nearby) {
    float age = f * aInfo.y;
    vAlpha = aLook.y * smoothstep(0., 1.6, age) * (1. - smoothstep(3.2, 5.8, age));
  }
  float size = aLook.x, twist = gone * gone * 9. * sin(vSeed * 2.3);
  vec2 q = position.xy * 1.5 * size * (1. + gone * .9);
  q.x += sin(position.y * 5. + uTime * 2. + vSeed) * size * (.03 + gone * .8);
  q = mat2(cos(twist), sin(twist), -sin(twist), cos(twist)) * q;
  vec3 p = aBase;
  if (nearby) p.x *= uAspect;
  p.y += aInfo.w * (f - .5) * size * 7. + gone * gone * size * 22.;
  p.x += size * (.12 + gone * gone * 22.) * sin(uTime * .9 + aInfo.z * 30. + aInfo.x * .4);
  vec4 view = viewMatrix * vec4(p, 1.);
  view.xy += q;
  vAlpha *= smoothstep(.6, 2.2, -view.z) * exp(-pow(-view.z * .03, 2.));
  gl_Position = projectionMatrix * view;
}`,
    fragmentShader: `
uniform sampler2D uAtlas; uniform vec2 uGrid; uniform float uTime;
varying vec2 vUv, vCell; varying float vAlpha, vGone, vSeed;
${NOISE}
void main(){
  float ink = texture2D(uAtlas, (vCell + vUv) / uGrid).a;
  float n = fbm(vUv * 5. + vSeed), left = smoothstep(vGone - .08, vGone + .08, n + .12);
  float burn = smoothstep(.2, .0, abs(n + .12 - vGone)) * step(.01, vGone);
  float core = smoothstep(.55, .95, ink);
  vec3 c = mix(vec3(.29, .11, .46), vec3(.77, .63, .91), core) + vec3(.53, .22, .71) * burn;
  gl_FragColor = vec4(c * ink * vAlpha * (left + burn * .9), 1.);
}`,
  });
  return new T.Mesh(geometry, material);
}

/* ---------- embers and petals: an endless field that wraps around the camera ---------- */

function drift(uniforms, count) {
  const position = [], kind = [];
  for (let i = 0; i < count; i++) {
    position.push(range(-9, 9), rnd(), rnd());
    kind.push(i < count * .84 ? 0 : 1, rnd(), rnd());
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('aKind', new T.Float32BufferAttribute(kind, 3));
  return new T.Points(geometry, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
attribute vec3 aKind; uniform float uTime, uPixels, uCamera; varying vec3 vKind; varying float vA, vTurn;
void main(){
  vKind = aKind; float petal = aKind.x;
  float u = fract(position.y + uTime * mix(.05 + .07 * aKind.y, -.03 - .03 * aKind.y, petal));
  float z = uCamera - 1.2 - fract(position.z + uCamera / 26.) * 26.;
  vec3 p = vec3(position.x + .5 * sin(u * 9. + aKind.z * 20.) + petal * sin(uTime * .5 + aKind.z * 9.), u * 8. - .4, z);
  vec4 view = viewMatrix * vec4(p, 1.);
  vA = sin(u * 3.1416) * smoothstep(1., 2.5, -view.z) * smoothstep(26., 12., -view.z) * mix(1., smoothstep(34., 14., uCamera), petal);
  vTurn = uTime * (1. + aKind.y * 2.) + aKind.z * 6.;
  gl_PointSize = uPixels * mix(.018 + .035 * aKind.z * aKind.z, .1 + .07 * aKind.y, petal) / -view.z;
  gl_Position = projectionMatrix * view;
}`,
    fragmentShader: `
uniform float uTime; varying vec3 vKind; varying float vA, vTurn;
void main(){
  vec2 q = gl_PointCoord * 2. - 1.; float a; vec3 c;
  if (vKind.x < .5) { a = pow(max(0., 1. - length(q)), 1.5) * (.6 + .4 * sin(uTime * 7. * vKind.y + vKind.z * 40.)); c = mix(vec3(.7, .2, 1.), vec3(1., .8, 1.), a); }
  else { q = mat2(cos(vTurn), sin(vTurn), -sin(vTurn), cos(vTurn)) * q; q.y *= 1.5 + sin(vTurn * 1.7) * .8;
    a = smoothstep(1., .85, length(q) + .25 * q.x) * .95; c = mix(vec3(.62, .05, .16), vec3(1., .5, .52), smoothstep(-.6, .7, q.x)); }
  gl_FragColor = vec4(c, a * vA);
}`,
  }));
}

/* ---------- paper charms that hang along the corridor ---------- */

function charms(uniforms) {
  const w = 128, h = 512, canvas = Object.assign(document.createElement('canvas'), { width: w * 4, height: h }), g = canvas.getContext('2d');
  for (let k = 0; k < 4; k++) {
    const x = k * w;
    g.save();
    g.beginPath();
    g.moveTo(x + 10, 4);
    g.lineTo(x + 118, 4);
    for (let y = 40; y < 430; y += 30) g.lineTo(x + 114 + range(-5, 5), y);
    for (let i = 0; i <= 9; i++) g.lineTo(x + 116 - i * 11.6, 500 - range(0, 120) * (i % 2 ? 1 : .35));
    for (let y = 400; y > 30; y -= 30) g.lineTo(x + 13 + range(-5, 5), y);
    g.clip();
    g.fillStyle = '#8d7599';
    g.fillRect(x, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(${rnd() > .5 ? '214,186,228' : '30,10,46'},${range(.03, .2)})`;
      g.fillRect(x + rnd() * w, rnd() * h, range(1, 5), range(2, 26));
    }
    g.fillStyle = 'rgba(16,4,26,.9)';
    g.font = SPELL_FONT.replace('84px', '62px');
    g.textAlign = 'center';
    [...CHARMS[k]].forEach((char, j) => g.fillText(char, x + w / 2 + range(-4, 4), 80 + j * 66));
    g.restore();
  }
  const geometry = new T.InstancedBufferGeometry(), strip = new T.PlaneGeometry(1, 1, 1, 14).translate(0, -.5, 0), at = [], size = [];
  geometry.index = strip.index;
  geometry.setAttribute('position', strip.attributes.position);
  geometry.setAttribute('uv', strip.attributes.uv);
  for (let i = 0; i < 320; i++) {
    const long = range(1.4, 4.6);
    at.push((i % 2 ? 1 : -1) * range(3, 7.4), range(4.2, 8.6), range(12, START - 9), range(-.7, .7));
    size.push(long * range(.17, .24), long, Math.floor(rnd() * 4), rnd() * 20);
  }
  geometry.setAttribute('aAt', new T.InstancedBufferAttribute(new Float32Array(at), 4));
  geometry.setAttribute('aSize', new T.InstancedBufferAttribute(new Float32Array(size), 4));
  return new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: { ...uniforms, uPaper: { value: new T.CanvasTexture(canvas) } }, side: T.DoubleSide,
    vertexShader: `
attribute vec4 aAt, aSize; uniform float uTime, uWind; varying vec2 vUv; varying float vD, vFold, vGlow;
void main(){
  float down = -position.y; vUv = vec2((uv.x + aSize.z) / 4., uv.y);
  float s = sin(uTime * 1.6 + aSize.w + down * 3.5);
  vec3 p = vec3(position.x * aSize.x, position.y * aSize.y, 0.);
  p.z += (s * .16 + uWind * (.9 + .4 * s)) * down * down * aSize.y; p.x += .1 * down * sin(uTime + aSize.w);
  p.y += uWind * .35 * down * down * aSize.y;
  p.xz = mat2(cos(aAt.w), sin(aAt.w), -sin(aAt.w), cos(aAt.w)) * p.xz;
  vFold = s; vGlow = fract(aSize.w * 7.3);
  vec4 view = viewMatrix * vec4(p + aAt.xyz, 1.); vD = -view.z;
  gl_Position = projectionMatrix * view;
}`,
    fragmentShader: `
uniform sampler2D uPaper; varying vec2 vUv; varying float vD, vFold, vGlow;
void main(){
  vec4 paper = texture2D(uPaper, vUv); if (paper.a < .5) discard;
  vec3 c = paper.rgb * mix(vec3(.16, .05, .3), vec3(.78, .55, .98), smoothstep(-.6, 1., vFold) * .55 + .12);
  c += vec3(.42, .03, .8) * step(.72, vGlow) * smoothstep(.9, .1, vUv.y) * .55;
  gl_FragColor = vec4(mix(vec3(.012, 0., .028), c, exp(-pow(vD * .045, 2.))), 1.);
}`,
  }));
}

/* ---------- the shrine: modelled and lit in Blender (../blender/shrine.py), the light baked in ---------- */

// The baked maps provide the soft lantern light. Add close-range relief
// in metres, so the grain stays fixed as the camera flies into the gate.
const surface = `
${NOISE}
vec3 finishSurface(vec3 c, vec3 p, float opening) {
  vec3 n = normalize(cross(dFdx(p),dFdy(p)));
  vec3 eye = normalize(cameraPosition-p);
  vec3 toGate = vec3(0.,2.,-.3)-p;
  vec3 light = normalize(toGate);
  vec3 tint = mix(vec3(1.,.31,.16),vec3(.57,.52,1.),smoothstep(-2.,2.,p.x));
  float bounce = (.32+.63*opening)/(1.+.19*dot(toGate,toGate));
  float rough = noise(p.xy*128. + p.zz*66.);
  if (p.y < .23) {
    // Patches of rainwater in the flagstones catch a broken reflection
    // of the breach. The dry, pitted edges remain matte.
    vec2 uv = p.xz;
    float wet = smoothstep(.37,.63,fbm(uv*2.6)+.17*rough);
    float chip = noise(uv*63.);
    float ripple = noise(uv*vec2(14.,80.))-.5;
    vec3 reflected = reflect(-eye,normalize(n+vec3(ripple,0.,chip-.5)*.14));
    vec2 image = (p + reflected*max(0.,p.z)/max(.08,-reflected.z)).xy;
    float gleam = exp(-abs(image.x-.14*image.y+ripple*.5)*3.5)
                 * smoothstep(0.,.7,image.y)*(1.-smoothstep(3.,4.,image.y));
    c *= .52 + .46*chip + .23*rough - .26*wet;
    c += tint * wet * (gleam*(.19+.81*opening)+.025)*max(n.y,0.);
  } else {
    bool beam = (p.y > 3.82 && p.y < 4.29) || p.y > 5.34;
    bool timber = beam || (abs(p.x)>1.73 && p.y>.91 && p.y<5.36 && abs(p.z)<.47);
    if (timber) {
      vec2 uv = beam ? vec2(p.y+p.z,p.x) : vec2(p.x+p.z*.54,p.y);
      float knots = fbm(uv*vec2(8.,2.));
      float grain = noise(vec2(uv.x*185.+knots*6.,uv.y*4.));
      float fissure = smoothstep(.72,.94,grain)*(1.-smoothstep(.004,.016,fwidth(uv.x)));
      float bare = smoothstep(.62,.76,knots + .16*(rough-.5) + .10*grain);
      c *= vec3(1.16,.81,.65)*(.67+.36*grain+.24*rough-.57*fissure);
      c = mix(c,vec3(.125,.073,.046)*(.45+grain)*(.48+rough),bare*.78);
      vec3 h = normalize(eye+normalize(vec3(-p.x,-.3,.95)));
      float varnish = pow(max(0.,dot(n,h)+.035*(grain-.5)),32.);
      c += (.5+grain)*(1.-bare)*varnish*tint*.18;
    } else {
      c *= .68+.54*rough;
    }
    c += tint*bounce*(.08+.63*max(0.,dot(light,n)))*(.55+.55*rough);
  }
  return c;
}`;

// A recessed black tablet with gilt lettering and corner bosses.
function tablet() {
  const canvas = Object.assign(document.createElement('canvas'), {width:384,height:576});
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#180f13';
  ctx.fillRect(0,0,384,576);
  ctx.fillStyle = ctx.strokeStyle = '#f1be74';
  for (const inset of [7,23]) {
    ctx.lineWidth = inset===7 ? 11 : 3;
    ctx.strokeRect(inset,inset,384-2*inset,576-2*inset);
  }
  ctx.font = '700 218px "Shippori Mincho", "Yu Mincho", serif';
  ctx.textAlign = 'center';
  ctx.fillText('常',192,245);
  ctx.fillText('闇',192,492);
  for (const x of [45,339]) for (const y of [45,531]) {
    ctx.beginPath(); ctx.arc(x,y,10,0,Math.PI*2); ctx.fill();
  }
  const map = new T.CanvasTexture(canvas);
  const plaque = new T.Mesh(new T.PlaneGeometry(.59,.87), new T.MeshBasicMaterial({map,color:0xb28a76}));
  plaque.rotation.x = -.12;
  plaque.position.set(0,4.775,.277);
  return plaque;
}

async function shrine(uniforms) {
  const group = new T.Group(), loader = new T.TextureLoader(), small = innerWidth < 700 ? '-s' : '';
  // Written by ../blender/pack.py: gzip of a JSON header, then each mesh as 16-bit corners and delta-coded indices.
  const packed = await fetch('assets/domain/shrine.bin');
  if (!packed.ok) throw new Error(`shrine.bin: ${packed.status}`);
  const bytes = await new Response(packed.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const length = new Uint32Array(bytes, 0, 1)[0], { meshes, flames: lit } = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, length)));
  const flick = { value: new T.Vector4(1, 1, 1, 1) }, flames = lit.flatMap((f) => f.slice(0, 3)), sizes = lit.map((f) => f[3]);
  let at = 4 + length;
  for (const o of meshes) {
    const corners = new T.InterleavedBuffer(new Uint16Array(bytes, at, o.verts * 6), 6), index = new Uint32Array(bytes, at += o.verts * 12, o.indices);
    for (let i = 0, last = 0; i < index.length; i++) index[i] = last += index[i] & 1 ? -(index[i] + 1) / 2 : index[i] / 2;
    at += o.indices * 4;
    o.geometry = new T.BufferGeometry().setIndex(new T.BufferAttribute(index, 1));
    o.geometry.setAttribute('position', new T.InterleavedBufferAttribute(corners, 3, 0, true));
    o.geometry.setAttribute('uv', new T.InterleavedBufferAttribute(corners, 2, 4, true));
  }
  await Promise.all(meshes.map(async (o) => {
    const [violet, fire] = await Promise.all(['violet', 'fire'].map((take) => loader.loadAsync(`assets/domain/${o.name}-${take}${small}.webp`)));
    for (const t of [violet, fire]) { t.flipY = false; t.anisotropy = 8; }
    const mesh = new T.Mesh(o.geometry, new T.ShaderMaterial({
      uniforms: { ...uniforms, uViolet: { value: violet }, uFire: { value: fire }, uFlick: flick },
      side: o.name === 'leaves' ? T.DoubleSide : T.FrontSide, transparent: o.name === 'ground',
      vertexShader: `
varying vec2 vUv; varying vec3 vP; uniform float uTime, uWind;
void main(){ vUv = uv; vP = (modelMatrix * vec4(position, 1.)).xyz;
  ${o.name === 'leaves' ? 'vP += vec3(.02, .008, .012) * (1. + 2. * uWind) * sin(uTime * 1.3 + vP.x * 1.7 + vP.z * 2.3) * smoothstep(.1, 1.2, vP.y);' : ''}
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
      fragmentShader: `
varying vec2 vUv; varying vec3 vP; uniform sampler2D uViolet, uFire; uniform vec4 uFlick; uniform float uOpen, uNear;
${o.name === 'torii' ? surface : ''}
vec3 light(sampler2D map){ vec3 e = pow(texture2D(map, vUv).rgb, vec3(2.2)); return e / (1.02 - e); }
void main(){
  float side = smoothstep(-.4, .4, vP.x), front = smoothstep(1.9, 2.7, vP.z), flame = mix(mix(uFlick.x, uFlick.y, side), mix(uFlick.z, uFlick.w, side), front);
  vec3 c = light(uViolet) * vec3(.92, .78, 1.12) * (1. + .5 * uOpen + uNear * smoothstep(9., .5, vP.z)) + light(uFire) * flame * 1.15;
  ${o.name === 'torii' ? 'c = finishSurface(c,vP,clamp(uOpen,0.,1.));' : ''}
  c = pow(c / (1. + c * .62), vec3(1. / 2.2));
  float far = exp(-pow(length(vP - cameraPosition) * .034, 2.));
  c = mix(vec3(.043, .004, .094), c, far);
  float edge = ${o.name === 'ground' ? 'smoothstep(9., 6.6, abs(vP.x)) * smoothstep(-3.5, -1.8, vP.z) * smoothstep(10., 8., vP.z) * smoothstep(42., 13., length(vP - cameraPosition))' : '1.'};
  gl_FragColor = vec4(c, edge);
}`,
    }));
    mesh.position.set(...o.lo);
    mesh.scale.set(...o.size);
    mesh.frustumCulled = false;
    mesh.renderOrder = o.name === 'ground' ? -2 : 0;
    group.add(mesh);
  }));

  const flame = new T.BufferGeometry();
  flame.setAttribute('position', new T.Float32BufferAttribute(flames, 3));
  flame.setAttribute('aSize', new T.Float32BufferAttribute(sizes, 1));
  const fire = new T.Points(flame, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'attribute float aSize; uniform float uPixels; varying float vS; void main(){ vS = position.x * 9. + position.z * 5.; vec4 v = modelViewMatrix * vec4(position + vec3(0., .035, .02), 1.); gl_PointSize = uPixels * .5 * aSize / -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform float uTime, uWind; varying float vS;
void main(){
  vec2 q = (gl_PointCoord - .5) * vec2(2., -2.); float t = uTime * 1.4 + vS, up = clamp((q.y + .2) / .62, 0., 1.);
  float beat = .9 + .07 * sin(t * 7.) + .05 * sin(t * 11.3 + 2.), tall = .44 * beat;
  float h = clamp((q.y + .17) / tall, 0., 1.);                                       // 0 at the wick, 1 at the tip
  float x = q.x - up * up * (.05 * sin(t * 3.1) + .025 * sin(t * 9.) + .1 * uWind);
  float wide = .085 * pow(h + .03, .45) * pow(1. - h, .8) * 2.0, inside = smoothstep(1., .55, abs(x) / max(wide, 1e-3)) * step(-.17, q.y) * step(h, .999);
  vec3 c = mix(vec3(1., .47, .08), vec3(1., .93, .66), smoothstep(1., .25, h) * smoothstep(1., .1, abs(x) / max(wide, 1e-3)));
  c = mix(c, vec3(.55, .2, .06), smoothstep(.3, .0, h) * smoothstep(.55, .0, abs(x) / max(wide, 1e-3)) * .8);                  // the dark heart around the wick
  c += vec3(.05, .16, .9) * smoothstep(.2, .0, h) * smoothstep(.2, 1., abs(x) / max(wide, 1e-3)) * .8;                        // blue at the foot
  float d = length(q * vec2(1., .85)), halo = pow(max(0., 1. - d), 3.2) * .34 * beat;
  gl_FragColor = vec4(c * inside + vec3(1., .42, .12) * halo, 1.);
}`,
  }));
  fire.frustumCulled = false;
  group.add(fire);

  // A deep chamber behind the torn surface. Successive strata of cloud
  // are sampled along the actual viewing ray, with a distant eclipse.
  const chamber = new T.Mesh(new T.PlaneGeometry(100,100), new T.ShaderMaterial({
    uniforms,
    vertexShader: `
varying vec3 vP;
void main() {
  vP = (modelMatrix * vec4(position,1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP,1.);
}`,
    fragmentShader: `
varying vec3 vP;
uniform float uTime, uNear;
${NOISE}
void main() {
  vec3 ray = normalize(vP-cameraPosition);
  vec3 origin = cameraPosition-vec3(0.,2.06,-.14);
  vec2 meet = origin.xy + ray.xy*origin.z/max(.001,-ray.z);
  // Only show the chamber through the frame, never outside the building.
  if (abs(meet.x)>2.11 || abs(meet.y)>2.04) discard;
  vec2 slope = ray.xy/max(.01,-ray.z);
  vec2 sun = (meet + slope*14.)/6.8;
  float r = length(sun);
  vec3 c = mix(vec3(.33,.49,.75),vec3(.079,.08,.22),smoothstep(0.,1.2,r));
  float corona = exp(-abs(r-.137)*21.);
  c += vec3(.63,.78,1.)*corona;
  c *= smoothstep(.126,.14,r)*.97+.03;
  for (int i=4; i>=0; --i) {
    float layer = float(i);
    vec2 p = (meet + slope*(.55+layer*1.8))/(1.55+layer*.22);
    float depth = length(p);
    float spin = depth*1.7 + uTime*(.075+.02*layer) + 1.37*layer;
    vec2 st = mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*p;
    float air = fbm(st*2.2 + layer*7. + fbm(st*3.5+uTime*.07));
    float dust = noise(st*90.+layer);
    float body = smoothstep(.29,.77,air+.27*depth)*smoothstep(.08,.6,depth);
    vec3 dye = mix(vec3(.037,.026,.12),vec3(.48,.53,.77),smoothstep(.32,.7,air));
    c = mix(c,dye,body*.59) + (.024+.28*pow(dust,24.))*body;
  }
  gl_FragColor = vec4(c,1.);
}`,
  }));
  chamber.position.set(0,2.06,-6.);
  group.add(chamber);

  // The front is a wet, smoky membrane. Cut it away to reveal the chamber.
  const portal = new T.Mesh(new T.PlaneGeometry(4.2, 4.06), new T.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
varying vec2 vUv; uniform float uTime, uNear, uRift;
${NOISE}
// The two brush arcs and the dark centre echo the eclipse between the hands.
vec3 seal(vec2 p, float r, float a) {
  float width = max(fwidth(r), .005);
  float turn = a + uTime*.35;
  float grain = noise(p*19. + uTime*.13) - .5;
  float ring = abs(r-.81 + grain*.018);
  float strokes = smoothstep(.035,.28,abs(cos(turn)));
  float circle = (1.-smoothstep(.008,.018+width,ring))*strokes;
  float dots = smoothstep(.45,.83,cos(36.*turn));
  float marks = dots*(1.-smoothstep(.021,.032+width,abs(r-.713)));
  // Six interlaced petals, with a thin inner halo.
  float sector = mod(a-uTime*.12,1.0472)-.5236;
  float petal = abs(r*(cos(sector) + 2.35*abs(sin(sector))) - .633);
  float knots = 1.-smoothstep(.007,.018+width,petal);
  float braid = abs(r-.445-.141*cos(6.*(a-uTime*.12)));
  knots += .8*(1.-smoothstep(.003,.009+width,braid));
  float inner = 1.-smoothstep(.006,.012+width,abs(r-.21));
  vec3 dye = mix(vec3(1.,.095,.13),vec3(.53,.18,1.),smoothstep(-.7,.7,p.x));
  vec3 light = mix(dye,vec3(1.,.79,.62),.55);
  return dye*(.65*exp(-ring*13.) + .4*exp(-petal*22.))
       + light*(1.25*circle + .83*marks + .87*knots + inner);
}

// Displace both halves of the seal along the same serrated fracture.
vec3 breakSeal(vec3 sky, vec2 p) {
  float y = p.y;
  float ridge = fbm(vec2(y*5.,2.))-.5;
  float seam = p.x-.175*y-.41*ridge;
  float taper = max(0.,1.-abs(y)/(.937*uRift+.025));
  float spread = (.19+.18*noise(vec2(y*10.,5.)))*pow(taper,.79);
  float rough = fbm(p*16.)-.5;
  float edge = max(abs(seam) - spread*uRift + .096*rough, abs(y)-.94*uRift);
  edge -= uNear*.64;
  float side = sign(seam);
  vec2 halfSeal = p - vec2(.285,.055)*side*uRift;
  float fragment = smoothstep(.26,.65,fbm(p*6.4+2.));
  float remnant = (1.-.97*uRift) + .51*uRift*fragment;
  remnant *= 1.-smoothstep(.0,.32,uNear);
  sky += seal(halfSeal,length(halfSeal),atan(halfSeal.y,halfSeal.x))
       * remnant * (1.-smoothstep(.86,1.,length(p)));
  if (uRift <= 0.) return sky;

  if (edge < -.008 && uRift > .12) discard;
  float crack = abs(fract(y*2.45 + .74*p.x + .85*rough + .25*side)-.5);
  float veins = exp(-crack*55.)*(1.-smoothstep(.01,.49,edge))*taper;
  vec3 lip = mix(vec3(1.,.18,.24),vec3(.39,.31,1.),smoothstep(-.22,.22,seam));
  float rim = max(0.,edge);
  float curl = fbm(p*32.+.04*uTime);
  // Scorched edge, thin reflective foil, then a narrow luminous core.
  vec3 lit = sky*(.47+.53*smoothstep(.045,.17,rim));
  lit += vec3(.83,.48,.16)*(.22+curl)*exp(-abs(rim-.039-.023*curl)*95.);
  lit += lip*(.35*exp(-rim*9.)+.36*veins);
  lit += vec3(.68,.78,1.)*(.93*exp(-rim*69.)+.18*veins);
  return mix(sky,lit,smoothstep(.0,.23,uRift));
}

void main(){
  vec2 p = (vUv - vec2(.5, .5)) * vec2(1., 1.02) * 2.; float r = length(p), a = atan(p.y, p.x);
  float spin = a + 1.5 / (r + .35) - uTime * (.16 + .3 * uNear);
  vec2 q = vec2(cos(spin), sin(spin)) * r;
  float n = fbm(q * 2.3 + fbm(q * 3. + uTime * .08) * 1.6 + 4.), wisps = pow(fbm(q * 5. + n * 3. - uTime * .05), 2.);
  float rim = smoothstep(.55, 1.3, r + (n - .5) * .9);
  vec3 c = mix(vec3(.018, 0., .05), vec3(.2, .05, .48), smoothstep(.12, .8, r + (n - .5) * .7));
  c = mix(c, vec3(.36, .2, .86), rim * smoothstep(.3, .66, n));
  c = mix(c, vec3(.8, .72, 1.), rim * smoothstep(.2, .55, wisps));
  vec2 s = q * 24.; float star = step(.985, hash(floor(s))) * smoothstep(.35, .0, length(fract(s) - .5));
  c += star * vec3(1., .85, 1.) * (.5 + .5 * sin(uTime * 3. + floor(s.x)));
  float ripple = fbm(q*13.+n*4.);
  c *= .44+.47*ripple;
  c += vec3(.10,.07,.16)*smoothstep(.72,.95,ripple);
  c = breakSeal(c,p);
  gl_FragColor = vec4(c, 1.);
}`,
  }));
  portal.position.set(0, 2.06, -.14);
  group.add(portal);

  return { group, flicker: (t) => flick.value.set(
    1 + .11 * Math.sin(t * 9) * Math.sin(t * 4.3) + .05 * Math.sin(t * 17), 1 + .11 * Math.sin(t * 8 + 2) * Math.sin(t * 5.1) + .05 * Math.sin(t * 15.3),
    1 + .13 * Math.sin(t * 7.4 + 1) * Math.sin(t * 5.6) + .05 * Math.sin(t * 19), 1 + .13 * Math.sin(t * 8.8 + 4) * Math.sin(t * 3.9) + .05 * Math.sin(t * 16.1)) };
}

export async function createWorld(uniforms, fontReady) {
  const scene = new T.Scene(), { group, flicker } = await shrine(uniforms);
  scene.add(group);
  await fontReady; // The paper charms and incantations share a canvas font.
  group.add(tablet());
  for (const mesh of [charms(uniforms), incantations(uniforms), drift(uniforms, innerWidth < 700 ? 420 : 900)]) {
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  return { scene, shrine: group, flicker };
}
