// Distances use half the viewport height, keeping the eclipse circular on
// both wide and narrow screens. The dark core fills from the outside in.
export const waveShader = `
uniform vec3 uBall;
uniform float uRush, uReveal, uDraw, uCast, uPulse, uLens;
vec3 wave(vec3 scene, vec2 p) {
  if (uBall.z <= .001) return scene;
  vec2 q = (p - uBall.xy) / uBall.z;
  float r = length(q);
  if (r > 4.) return scene;
  vec2 dir = q / max(r,.001);
  float t = uTime * .65;
  float spin = t + 2.3*r - 1.5*sqrt(max(0.,1.-r*r));
  vec2 v = mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*q;
  float flow = fbm(3.*v + t*.54 + fbm(v*5.-t));
  float filaments = fbm(v*7. + flow*4. - t);
  float n = fbm(dir*6. + q*1.6 + t);
  float d = r - 1. + (n-.5)*.038;
  float fire = max(uCharge, uCast);
  vec3 tint = mix(vec3(1.,.068,.062), vec3(.49,.11,1.),smoothstep(-.68,.6,dir.x + flow - .5));
  vec3 hot = mix(tint,vec3(.88,.55,1.),fire*.52);
  float corona = exp(-abs(d)*(4.2 + 8.*flow));
  float swirl = 1. - smoothstep(0.,.07,abs(filaments - .56));
  float threads = swirl * smoothstep(.2,.85,flow);
  float halo = exp(-abs(d)*2.5) * (.34 + .68*n);
  vec3 light = hot * (halo + corona * (.4 + n) + threads*exp(-abs(d)*2.)*1.45);
  light += mix(tint, vec3(1.,.85,.98), .49) * exp(-abs(d)*55.) * (1.15 + n);
  vec3 core = vec3(.015,.003,.026) + hot*pow(r*.74,3.)*(flow+.32);
  float plasma = smoothstep(.08,.78,fire) * smoothstep(.28,.87,flow+.22*filaments);
  core += hot * plasma * 1.24 + vec3(.95,.77,1.) * fire * fire * (.17 + threads);
  core += vec3(1.,.81,1.) * smoothstep(.42,1.,fire)*.82 * (1.-smoothstep(.07,.95,r+.33*(flow-.5)));
  vec3 orb = mix(scene,core,1.-smoothstep(-.014,.014,d)) + light;
  return mix(scene,orb,smoothstep(.03,.57,uReveal));
}

// Small waves pushed out by the palms: x, y, radius, and how far (0..1 flying, 1..2 breaking on the ring).
uniform vec4 uWaves[6];
uniform float uWaveHue[6]; // 0 the red hand, 1 the violet one
vec3 smallWaves(vec3 c, vec2 p) {
  for (int i = 0; i < 6; i++) {
    vec4 s = uWaves[i];
    if (s.z <= 0.) continue;
    vec2 q = (p - s.xy) / s.z;
    float r = length(q);
    if (r > 8.) continue;
    vec3 tint = mix(vec3(1.,.09,.07), vec3(.5,.13,1.), uWaveHue[i]), white = vec3(1.,.86,.97);
    float n = fbm(q*1.7 + vec2(uTime*3., -uTime*5.) + float(i)*7.);
    if (s.w < 1.) {
      // a ball of light behind a bowed front, with threads streaming back to the palm
      vec2 back = normalize(s.xy - uTip + vec2(0.,1e-4));
      float along = dot(q,back), across = dot(q,vec2(-back.y,back.x));
      float d = r - 1. + (n-.5)*.5;
      vec3 light = tint*exp(-max(0.,d)*1.9)*1.1 + white*(1.-smoothstep(-.75,.1,d))*1.25;
      float bow = exp(-pow((r-1.75-(n-.5)*.3)/.13,2.))*smoothstep(.45,-.7,along/max(r,.001));
      light += (tint+white*.6)*bow*1.7;
      float tail = smoothstep(0.,.6,along)*exp(-along*.42)*exp(-pow(across/(.8+.12*along),2.)*2.);
      light += tint*tail*(.3+1.7*smoothstep(.42,.75,fbm(vec2(across*3.,along*.6-uTime*9.))));
      c = mix(c, tint*.2, .5*(1.-smoothstep(.6,1.5,r))) + light;
    } else {
      float t = s.w - 1., ring = .7 + 5.5*(1.-(1.-t)*(1.-t));
      float fade = (1.-t)*(1.-t);
      c += fade*((tint+white*.35)*exp(-pow((r-ring+(n-.5)*.7)/(.22+.3*t),2.)) + mix(tint,white,.5)*exp(-r*1.3)*1.4);
    }
  }
  return c;
}

// Two short halves of an ink circle follow the outstretched fingers.
// The ends stay bright while the wake frays into fine threads.
vec3 trace(vec3 c, vec2 p) {
  if (uDraw <= 0. || uDraw >= 1.) return c;
  vec2 v = (p-vec2(0.,.04))/min(1.,uAspect/1.06);
  float r = length(v);
  float progress = smoothstep(v.x < 0. ? .02 : 0.,.75,uDraw);
  float angle = atan(v.y,abs(v.x));
  float behind = mix(-1.38,1.44,progress)-angle;
  float a = smoothstep(-.08,.04,behind)*smoothstep(-1.42,-1.23,angle)*(1.-smoothstep(.69,1.,uDraw));
  float n = fbm(v*12. + uTime*.35);
  float brush = r-.44 + (n-.5)*.024;
  float line = exp(-abs(brush)*305.) + .4*exp(-abs(brush+.026*n)*510.);
  vec3 hue = mix(vec3(1.,.105,.06),vec3(.57,.17,1.),smoothstep(-.12,.12,v.x));
  return c + a*(hue*(.5*exp(-abs(brush)*25.)+.42*line) +
                (hue+.42)*line*(.44+n)*(.35+exp(-behind*2.)));
}

// The lens and the luminous edge share a wavefront in screen-height units.
// Positive offset pushes the image out, the negative wake folds it back.
uniform float uBurstAge;
uniform bool uImpact;

float shockRadius(float t) {
  return .105 + 2.14*(1. - exp(-2.75*t));
}
float shockFront(float r, vec2 dir, float t) {
  float radius = shockRadius(t);
  return r - radius*(.985+.035*noise(dir*4.1 + .7*t));
}
float bell(float x) { return exp(-x*x); }

vec2 shockOffset(vec2 dir, float r, float front, float t) {
  float width = .085 + .15*t;
  float x = front / width;
  float ripple = .132*bell(x) - .078*bell((x+1.46)*.87);
  // A slower wake bends the posts and roof once the flash has cleared.
  float lag = r - (.1 + 1.54*max(0.,t-.15));
  float wake = (.081*bell(lag/.19) - .042*bell((lag+.245)/.16))*smoothstep(.1,.26,t);
  float gain = smoothstep(0.,.065,t)*(1.-smoothstep(.35,.73,t));
  vec2 twist = vec2(-dir.y,dir.x) * wake * (.52 - smoothstep(.32,.68,t));
  return (dir*(ripple+wake) + twist) * gain * smoothstep(.0,.2,r);
}

// Plasma is swept out along the rays. Its outer edge outruns the
// turbulent inner shell, leaving the gate visible through the middle.
vec3 detonation(vec3 scene, vec2 d, float front, float t) {
  float r = length(d);
  vec2 dir = d/max(r,.001);
  float fade = 1. - smoothstep(.3,.86,t);
  float shock = smoothstep(.0,.06,t)*(1. - smoothstep(.17,.66,t));
  float radius = .1 + 1.02*(1. - exp(-4.4*t));
  float q = r/radius;
  float spin = .68*q - t*1.48;
  vec2 v = mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*dir;
  float plume = fbm(v*4.7 + d*1.8 - 1.6*t);
  float rays = noise(dir*31. + 1.4*plume);
  vec3 dye = mix(vec3(1.,.042,.067),vec3(.32,.057,1.),smoothstep(-.62,.58,dir.x+.42*(plume-.5)));
  vec3 hot = mix(dye,vec3(1.,.63,.95),.36);
  vec3 white = vec3(1.,.87,1.);
  float edge = front + (rays-.5)*.018;
  float arc = .18+.82*smoothstep(.24,.67,plume+.28*(rays-.5));
  // Slivers of light catch on the refractive crest.
  vec3 light = shock*arc*(.37*dye*bell(front/.091) + hot*bell(edge/.018)*.73
              + white*bell(edge/.005)*smoothstep(.36,.64,plume)*1.25);

  if (q < 2.3) {
    vec2 uv = v*(3.6+q*1.9) + d*1.65;
    float turb = fbm(uv*2. + plume*4.6 - t*2.);
    float lace = fbm(uv*5. - turb*5.4 + t*2.);
    float shell = q - .81 + .69*(plume-.5) + .34*(turb-.5) + .13*(lace-.5);
    float plasma = bell(shell/.31) * smoothstep(.27,.73,turb+.35*(lace-.5));
    float thread = bell(shell/.035) + .58*bell((shell+.12)/.021);
    float whorl = smoothstep(.36,.67,plume+.45*(turb-.5));
    float burn = 1. - smoothstep(.12,.48,t);
    // Split filaments curl off the retreating inner edge.
    float vein = q-.59 + .33*(plume-.5) + .14*(turb-.5) + .045*(lace-.5);
    float fork = .078*noise(v*8.+turb)*smoothstep(.48,.75,plume);
    float spark = bell(vein/.008) + .54*bell((vein+fork)/.006);
    light += fade*smoothstep(.08,.28,t)*whorl*(hot*bell(vein/.056)*.52 + white*spark*1.3);
    light += fade*(dye*plasma*(.78+burn) + hot*thread*whorl*(.5+burn)
             + .42*white*thread*plasma + dye*.26*bell(shell/.46));
    // Fine tapering rays point back to the point of impact.
    float spray = pow(rays,7.) + .7*pow(noise(dir*76.),9.);
    light += hot*spray*(1.-smoothstep(.25,2.22,q))*3.2*(1.-smoothstep(.065,.38,t));
  }
  float flash = exp(-t*9.);
  float core = r/(.13+.18*smoothstep(.0,.1,t));
  float flare = bell(d.y/(.009+.012*flash)) * exp(-abs(d.x)*2.3);
  light += flash * (white*(bell(core)*2.42 + 1.85*flare) + hot*bell(core*.46)*1.65);
  return scene*(1.-.32*fade*bell(q/.74)) + light;
}

vec3 pressure(vec3 c, vec2 p) {
  if (uPulse <= .001) return c;
  vec2 v = p-uTip;
  float r = length(v);
  vec2 dir = v/max(.001,r);
  float wisp = fbm(dir*4. + v*3. - uTime*.56);
  float fog = fbm(v*vec2(3.,5.) + wisp*3.8 - dir*uLens*2.);
  float billow = exp(-abs(r-uLens*(.53+.65*wisp)) * 7.);
  float axis = exp(-abs(v.y)*85. - abs(v.x)*2.7);
  vec3 colour = mix(vec3(1.,.09,.16),vec3(.48,.16,1.),smoothstep(-.22,.22,v.x));
  vec3 plume = colour * billow * smoothstep(.34,.83,fog) * (.55+wisp)*1.6;
  vec3 flare = vec3(1.,.74,.98)*(exp(-r*12.)*2.4 + axis*.35) + colour*exp(-r*3.)*.72;
  return c + (plume+flare)*uPulse;
}

// Each angular slice has a different length, taper and repeat rate.
vec3 speedLines(vec3 scene, vec2 p) {
  if (uRush <= .001) return scene;
  vec2 offset = p - uBall.xy;
  float angle = (atan(offset.y, offset.x) / 6.2831853 + .5) * 352.;
  float id = floor(angle), seed = hash(vec2(id, 3.));
  float tick = fract(uTime * (2.4 + seed * 2.6) + seed * 91.);
  float dist = max(abs(p.x) / uAspect, abs(p.y));
  float start = .34 + hash(vec2(7., id)) * .48 + tick * .34;
  float taper = smoothstep(start, start + .36, dist);
  float width = (.018 + .16 * pow(seed, 4.)) * taper;
  float aa = clamp(fwidth(angle), .018, .5);
  float ink = (1. - smoothstep(width, width + aa, abs(fract(angle) - .5))) * taper;
  vec3 color = seed < .26 ? vec3(.012,.002,.022) : mix(vec3(.69,.27,1.), vec3(1.,.87,.99), seed);
  return mix(scene, color, ink * uRush * (.42 + .48 * seed) * (1. - smoothstep(.8,1.,tick)));
}`;

// Hot fragments are ballistic, with drag and short tapered tails. The
// near burst starts between the hands. The far one lives inside the gate.
export function createSparks(uniforms) {
  const T = THREE;
  const source = new T.PlaneGeometry(1,1);
  const geometry = new T.InstancedBufferGeometry();
  geometry.index = source.index;
  geometry.setAttribute('position', source.attributes.position);
  const seeds = [];
  for (let i=0; i<360; i++) seeds.push(i*2.39996, Math.random(), Math.random(), Math.random());
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4));
  const mat = new T.ShaderMaterial({
    uniforms, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    vertexShader: `
    uniform float uBurstAge, uAspect, uPixels;
    uniform bool uImpact;
    attribute vec4 seed;
    varying vec3 glow;
    varying vec2 local;
    void main() {
      float age = uBurstAge - .105*seed.z*seed.z;
      // A second, slower spray remains in the portal as the main fan passes.
      bool cinder = uImpact && seed.y < .34;
      if (cinder) age -= .14 + seed.w*.11;
      float duration = cinder ? .93 : uImpact ? .5 + seed.w*.72 : .29 + seed.w*.67;
      float fade = max(0.,1.-age/duration);
      if (age < 0. || fade <= 0.) { gl_Position=vec4(2.,2.,2.,1.); return; }
      vec2 ray = vec2(cos(seed.x),sin(seed.x));
      vec3 velocity = vec3(ray,seed.w*1.6-.25) * (.24+seed.y) * (uImpact ? 32. : 4.8);
      if (cinder) velocity *= vec3(.42,.56,.48);
      float drag = uImpact ? 2.35 : 3.7;
      vec3 delta = velocity * ((1.-exp(-age*drag))/drag);
      float gravity = cinder ? 2.1 : uImpact ? 4.6 : 1.2;
      delta.y -= gravity*age*age;
      vec3 tangent = velocity * exp(-age*drag);
      tangent.y -= gravity*2.*age;
      vec4 at = uImpact ? projectionMatrix * viewMatrix * vec4(vec3(0.,2.06,.02)+delta,1.)
                        : vec4((vec2(0.,.04)+delta.xy)/vec2(uAspect,1.),0.,1.);
      vec2 dir = normalize(tangent.xy);
      float extent = length(tangent.xy)*.022*(uImpact ? 2.4 : 1.) + .007*at.w;
      float width = (1.3 + 5.*seed.w*seed.w) / uPixels * at.w;
      if (uImpact) {
        extent *= mix(.46,1.72,seed.z)*fade;
        width *= .72 + .9*seed.z;
        if (cinder) {
          width *= 1.35;
          extent = width*(1. + .85*seed.z);
        }
      }
      at.xy += (dir*extent*position.x + vec2(-dir.y,dir.x)*width*position.y)/vec2(uAspect,1.);
      local = position.xy * 2.;
      if (uImpact) {
        vec3 ember = mix(vec3(1.,.22,.05),vec3(.57,.17,1.),smoothstep(-.45,.45,ray.x));
        glow = mix(ember,vec3(1.,.87,.93),seed.z*fade)*fade*3.6;
      } else {
        glow = mix(vec3(1.,.17,.055),vec3(.7,.18,1.),smoothstep(-.64,.64,ray.x));
        glow = mix(glow, vec3(1.,.83,.71), .65*fade*seed.z)*fade*fade*2.4;
      }
      gl_Position = at;
    }`,
    fragmentShader: `
    varying vec2 local;
    varying vec3 glow;
    void main() {
      float edge = 1.-smoothstep(.08,1.,abs(local.y)+local.x*local.x);
      gl_FragColor = vec4(glow*edge,1.);
    }`
  });
  const mesh = new T.Mesh(geometry,mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}
