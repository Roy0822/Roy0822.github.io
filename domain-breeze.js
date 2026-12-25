// The print itself, moving: its river runs and its trees lean in the wind.
// kiso-motion.png says where (made by print-source/motion.py):
// red = river, green = how far a plant sways, blue = flow angle / 180 degrees.
import { W, H } from './domain-landscape.js?v=20';

const vertex = `#version 300 es
uniform vec4 uView; out vec2 p;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  p = uView.xy + q * uView.zw;
  gl_Position = vec4(q.x * 2. - 1., 1. - q.y * 2., 0., 1.);
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D uPrint, uMotion; uniform vec2 uSize; uniform float uTime;
in vec2 p; out vec4 color;
float hash(vec2 i) { i = fract(i * vec2(.1031, .1130)); i += dot(i, i.yx + 33.33); return fract((i.x + i.y) * i.x * 7.13); }
float noise(vec2 x) {
  vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float swell(vec2 q) { return noise(q * vec2(.021, .058)) * .68 + noise(q * vec2(.052, .13) + 17.) * .32; }
void main() {
  vec3 m = texture(uMotion, p / uSize).rgb;
  vec2 dx = dFdx(p) / uSize, dy = dFdy(p) / uSize; // the river branch below would confuse the mipmaps along its banks
  // plants: gusts cross the valley from the left, and the tips tremble
  float gust = .35 + .65 * sin(uTime * .47 - p.x * .0042);
  vec2 lean = vec2((sin(uTime * 1.55 - p.x * .021 + p.y * .008) * 2.5 + gust * 1.7) + (noise(p * .11 + uTime * vec2(-1.7, .6)) - .5) * 2.2,
                   (noise(p * .09 - uTime * 1.1) - .5) * 1.3) * m.g;
  vec3 ink;
  if (m.r > .004) {
    float angle = m.b * 3.14159265;
    vec2 flow = vec2(cos(angle), sin(angle)) * 62.;
    // two copies of the waves take turns being carried downstream, so they never stretch
    float a = fract(uTime * .36), b = fract(a + .5), turn = abs(a * 2. - 1.);
    vec2 qa = p - flow * (a - .5) / .36, qb = p - flow * (b - .5) / .36 + 311.;
    float h = mix(swell(qa), swell(qb), turn);
    vec2 e = vec2(3., 0.);
    vec2 slope = vec2(mix(swell(qa + e), swell(qb + e), turn), mix(swell(qa + e.yx), swell(qb + e.yx), turn)) - h;
    vec2 push = (slope * vec2(58., 12.) + vec2(sin(uTime * 1.3 - p.y * .06 + p.x * .01) * 4.6, sin(uTime * 1.9 - p.x * .05) * 3.2)) * m.r;
    ink = textureGrad(uPrint, (p - lean - push) / uSize, dx, dy).rgb;
    // bokashi: troughs take more indigo, crests let the paper through, and a carved line rides each crest
    float water = m.r * m.r;
    ink *= 1. + (h - .5) * 1.35 * water;
    float unit = length(dFdx(p)), ring = h * 7., line = abs(fract(ring) - .5) / max(fwidth(ring), .03 * unit) * min(1., unit);
    float cut = (1. - smoothstep(.75, .75 + unit, line)) * smoothstep(.0, .035, slope.y + .012);
    ink = mix(ink, vec3(.80, .89, .89), cut * water * smoothstep(.46, .66, h) * .78);
    ink = mix(ink, vec3(.06, .12, .18), cut * water * smoothstep(.52, .36, h) * .5);
  } else ink = textureGrad(uPrint, (p - lean) / uSize, dx, dy).rgb;
  color = vec4(ink, 1.);
}`;

async function load() {
  const [print, motion] = await Promise.all(['kiso-restored.jpg', 'kiso-motion.png'].map(async (name) => {
    const image = new Image();
    image.src = 'assets/domain/' + name;
    await image.decode();
    return image;
  }));
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  const at = {};
  function setup() {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('The print stays still:', gl.getProgramInfoLog(program)); return false; }
    gl.useProgram(program);
    for (const name of ['uView', 'uTime', 'uSize', 'uPrint', 'uMotion']) at[name] = gl.getUniformLocation(program, name);
    gl.uniform2f(at.uSize, W, H); gl.uniform1i(at.uMotion, 1);
    [print, motion].forEach((image, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
      if (unit) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); else gl.generateMipmap(gl.TEXTURE_2D);
    });
    return true;
  }
  let moving = !!gl && setup();
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); moving = false; });
  canvas.addEventListener('webglcontextrestored', () => { moving = setup(); });

  // Fills ctx with the part of the print its current transform shows.
  return (ctx, time) => {
    if (!moving) { ctx.drawImage(print, 0, 0, W, H); return; }
    const { width, height } = ctx.canvas, { a, e, f } = ctx.getTransform();
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    gl.viewport(0, 0, width, height);
    gl.uniform4f(at.uView, -e / a, -f / a, width / a, height / a);
    gl.uniform1f(at.uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.save(); ctx.resetTransform(); ctx.drawImage(canvas, 0, 0); ctx.restore();
  };
}

let loading;
export const livingPrint = () => loading ??= load();
