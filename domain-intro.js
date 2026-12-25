// A dark sun above rippling water. Reflect the sky in the lower part of the
// frame so the light in the ripples follows the same moving clouds.
export const skyShader = `
uniform float uSkyTime;
uniform vec2 uSkyLook;

float ash(vec2 p, float layer) {
  vec2 q = p * (10. + layer * 7.) + vec2(layer * 8., -uSkyTime * (.15 + layer * .08));
  vec2 id = floor(q);
  float h = hash(id + layer);
  vec2 xy = fract(q) - .5 + .35 * sin(id.yx + h * 26. + uSkyTime * .42);
  float spark = max(0., sin(h * 79. + uSkyTime * .75));
  float d = length(xy * vec2(1., .68 + h * .35));
  return step(.79, h) * (.25 + .75 * spark) * (exp(-d * 60.) + .13 * exp(-d * 12.));
}

vec3 eclipse(vec2 p, vec3 sun) {
  float t = uSkyTime * .045;
  float water = max(0., -.43 - p.y), ripples = 0.;
  vec2 q = p;
  if (water > 0.) {
    vec2 plane = vec2(p.x, 3.) / (water + .085);
    ripples = fbm(plane * vec2(4., 3.) + vec2(t, t * 6.)) - .5;
    q.y += 2. * water + ripples * .41;
    q.x += ripples * (.26 + water * .7);
  }
  float radius = sun.z;
  vec2 moon = q - sun.xy;
  float r = length(moon), d = r - radius;
  vec2 radial = moon / max(.001, r);
  float corona = fbm(radial * 6. + t * .7 + q * 3.);
  float flame = fbm(radial * 29. - t + q * 7. + corona);
  float rim = d - (flame - .5) * .007;
  float arc = .25 + .75 * smoothstep(-.8, .86, dot(radial, vec2(-.74,.66)) + corona - .45);
  vec3 red = vec3(1., .075, .105), violet = vec3(.53, .16, .82);
  vec3 c = vec3(.023, .009, .031);
  c += red * (.05 + .42 * arc) * exp(-abs(d) * 5.) * smoothstep(-.04, .09, d) * (corona + flame * .4);
  c += red * exp(-abs(rim) * 32.) * (.16 + corona * .36) * arc;
  c += vec3(1., .38, .23) * exp(-abs(rim) * 330.) * arc * (flame + .5);

  // Layered wisps curl up from the edges, leaving the centre in shadow.
  vec2 v = q * vec2(1.35, 2.7);
  v.y -= abs(q.x) * .95 + t;
  vec2 bend = vec2(fbm(v + t), fbm(v * 1.38 - t + 7.));
  float fog = fbm(v * 1.34 + bend * 3.3 + t);
  float thread = fbm(v * 3.9 + bend * 7. + fog * 3. - t);
  float edge = smoothstep(.12, 1., abs(q.x) / uAspect);
  float band = exp(-abs(q.y + .31 - abs(q.x) * .35) * 1.85);
  float cloud = smoothstep(.27, .84, fog * .69 + thread * .31);
  vec3 dye = mix(red * .84, violet, smoothstep(.31, .7, bend.x + q.x * .19));
  c += dye * cloud * (.13 + .96 * edge) * (.22 + band) * (.54 + thread);
  c += mix(red, violet, .52) * (.04 + cloud * .22) * exp(-abs(q.y + .43) * 13.);
  if (water > 0.) {
    c *= (.47 + ripples * .64) * (1. - water);
    c += red * exp(-abs(q.x) * 8.) * (.06 + .54 * smoothstep(.09,.31,ripples)) * (1. - water);
  }
  c += mix(vec3(1., .2, .1), vec3(.86,.49,1.), smoothstep(-.8, .8, p.x)) * (ash(p, 0.) + ash(p, 1.) + ash(p, 2.)) * .92;
  c *= 1. - .56 * smoothstep(.48, 1.3, length(vUv * 2. - 1.));
  c += (hash(gl_FragCoord.xy) - .5) * .032;
  return c;
}`;

const sky = `varying vec2 vUv;
uniform float uAspect;
${skyShader}
void main() {
  vec2 p = (2. * vUv - 1.) * vec2(uAspect, 1.);
  vec3 sun = vec3(vec2(0.,.17) - uSkyLook*.022, min(.325,uAspect*.53));
  gl_FragColor = vec4(eclipse(p, sun), 1.);
}`;

export function showIntro(renderer, quad, vertexShader, noise, stage, calm) {
  const uniforms = { uSkyTime: { value: 0 }, uAspect: { value: 1 }, uSkyLook: { value: new THREE.Vector2() } };
  const camera = new THREE.Camera();
  const { mesh, scene } = quad(new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader: noise + sky, depthTest: false, depthWrite: false,
  }));
  const target = new THREE.Vector2();
  const point = e => target.set(2 * e.clientX / stage.clientWidth - 1, 1 - 2 * e.clientY / stage.clientHeight);
  const start = performance.now();
  let id, previous = 0;
  function draw(now) {
    cancelAnimationFrame(id);
    // A slow-moving sky only needs 30 frames per second.
    if (!calm.matches && now - previous < 32) {
      id = requestAnimationFrame(draw);
      return;
    }
    previous = now;
    uniforms.uSkyTime.value = calm.matches ? 0 : (now - start) * .001;
    uniforms.uSkyLook.value.lerp(target, calm.matches ? 0 : .035);
    renderer.render(scene, camera);
    if (!calm.matches) id = requestAnimationFrame(draw);
  }
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    uniforms.uAspect.value = w / h;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(1700000 / (w * h))));
    renderer.setSize(w, h, false);
    previous = -Infinity;
    draw(performance.now());
  }
  resize();
  addEventListener('resize', resize);
  stage.addEventListener('pointermove', point);
  calm.addEventListener('change', resize);
  return () => {
    cancelAnimationFrame(id);
    removeEventListener('resize', resize);
    stage.removeEventListener('pointermove', point);
    calm.removeEventListener('change', resize);
    mesh.geometry.dispose();
    mesh.material.dispose();
    return { time: uniforms.uSkyTime.value, look: uniforms.uSkyLook.value };
  };
}
