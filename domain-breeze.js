// A woodblock print that moves. Each scene (domain-prints.js) names an image, a motion map and a piece of
// GLSL, `vec3 ink(vec2 p, vec2 dx, vec2 dy)`, that says how the print looks at point p right now.
// Motion maps: red = water (0 at the bank, 1 in open water), green = how far a plant sways, blue = up to the scene.
const vertex = `#version 300 es
uniform vec4 uView; out vec2 p;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  p = uView.xy + q * uView.zw;
  gl_Position = vec4(q.x * 2. - 1., 1. - q.y * 2., 0., 1.);
}`;
const head = `#version 300 es
precision highp float;
uniform sampler2D uPrint, uMotion; uniform vec2 uSize; uniform float uTime, uPress;
in vec2 p; out vec4 color;
float hash(vec2 i) { i = fract(i * vec2(.1031, .1130)); i += dot(i, i.yx + 33.33); return fract((i.x + i.y) * i.x * 7.13); }
float noise(vec2 x) {
  vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float swell(vec2 q) { return noise(q * vec2(.021, .058)) * .68 + noise(q * vec2(.052, .13) + 17.) * .32; }
// the branches below would confuse the mipmaps along the banks, so the derivatives come from outside them
#define PRINT(q) textureGrad(uPrint, (q) / uSize, dx, dy).rgb
vec2 breeze(vec2 p) { // gusts cross from the left, and the tips tremble
  float gust = .35 + .65 * sin(uTime * .47 - p.x * .0042);
  return vec2((sin(uTime * 1.55 - p.x * .021 + p.y * .008) * 2.5 + gust * 1.7) + (noise(p * .11 + uTime * vec2(-1.7, .6)) - .5) * 2.2,
              (noise(p * .09 - uTime * 1.1) - .5) * 1.3);
}
// carries everything inside the ellipse along, and lets go of it towards the rim
vec2 carry(vec2 p, vec2 centre, vec2 r, vec2 by) { return by * (1. - smoothstep(.55, 1., length((p - centre) / r))); }
`;
// Printing: the key block first, then the blues, the other colours, and the red seal last.
const tail = `
float rub(float from, float to, float side) { // one pass of the baren
  float k = (uPress - from) / (to - from), x = p.x / uSize.x;
  return smoothstep(0., .1, k * 1.35 - mix(x, 1. - x, side) - .16 * noise(p * .012) - .06 * noise(p * .13));
}
void main() {
  vec2 dx = dFdx(p) / uSize, dy = dFdy(p) / uSize;
  vec3 c = ink(p, dx, dy);
  if (uPress < 1.) {
    const vec3 L = vec3(.3, .59, .11);
    vec3 wide = textureLod(uPrint, p / uSize, 5.).rgb;
    vec3 sheet = vec3(.925, .872, .765) * (.965 + .05 * noise(p * .9) + .03 * noise(p * vec2(.05, 1.3)));
    float line = smoothstep(.05, .17, dot(wide, L) - dot(c, L)), blue = smoothstep(-.02, .05, wide.b - wide.r);
    float red = smoothstep(.2, .32, c.r - c.b) * smoothstep(.1, .2, c.r - c.g);
    vec3 o = mix(sheet, vec3(.13, .125, .14), line * .9 * rub(0., .34, 0.));
    o = mix(o, c, blue * (1. - red) * rub(.26, .62, 1.));
    o = mix(o, c, (1. - red) * rub(.52, .9, 0.));
    c = mix(o, c, smoothstep(.93, .95, uPress));
  }
  color = vec4(c, 1.);
}`;

async function load({ src, map, W, H, ink }) {
  const [print, motion] = await Promise.all([src, map].map(async (name) => {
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
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, head + ink + tail]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader);
      gl.attachShader(program, shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn(src, gl.getShaderInfoLog(shader));
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('The print stays still:', gl.getProgramInfoLog(program)); return false; }
    gl.useProgram(program);
    for (const name of ['uView', 'uTime', 'uSize', 'uPrint', 'uMotion', 'uPress']) at[name] = gl.getUniformLocation(program, name);
    gl.uniform2f(at.uSize, W, H); gl.uniform1i(at.uMotion, 1);
    [print, motion].forEach((image, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
      if (!unit) gl.generateMipmap(gl.TEXTURE_2D);
    });
    return true;
  }
  let moving = !!gl && setup();
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); moving = false; });
  canvas.addEventListener('webglcontextrestored', () => { moving = setup(); });

  // Fills ctx with the part of the print its current transform shows. press: 0 bare paper, 1 fully printed.
  const paint = (ctx, time, press = 1) => {
    if (!moving) { ctx.drawImage(print, 0, 0, W, H); return; }
    const { width, height } = ctx.canvas, { a, e, f } = ctx.getTransform();
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    gl.viewport(0, 0, width, height);
    gl.uniform4f(at.uView, -e / a, -f / a, width / a, height / a);
    gl.uniform1f(at.uTime, time); gl.uniform1f(at.uPress, press);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.save(); ctx.resetTransform(); ctx.drawImage(canvas, 0, 0); ctx.restore();
  };
  paint.release = () => gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return paint;
}

const loading = new Map();
export function livingPrint(scene) {
  if (!loading.has(scene)) {
    const print = load(scene);
    print.catch(() => loading.delete(scene)); // a failed download may be tried again
    loading.set(scene, print);
  }
  return loading.get(scene);
}
export function forget(scene) {
  loading.get(scene)?.then((print) => print.release(), () => {});
  loading.delete(scene);
}
