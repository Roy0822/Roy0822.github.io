// Ink in flight, between the camera and the gate. Curved sheets and beads
// use the same trajectory, but have independent lifetimes and depths.
const T = THREE;
const motion = `
uniform float uTime, uAspect, birth, seed, reach;
uniform vec2 origin, direction;
uniform vec3 tint;
varying float vAlpha, vBlur;
vec3 path(float s, float age, float offset) {
  float turn = s*(.49+.66*sin(seed)) + offset + .19*sin(seed + s*5. - age*1.9);
  vec2 tangent = mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*direction;
  float dist = 1.95 - age*(.54 + .61*reach) - s*(.27 + .4*reach);
  vec2 pos = origin*1.95 + tangent*(.05 + s*(.72+.29*reach) + age*.34);
  pos.y -= .57*age*age;
  return vec3(pos,-dist);
}
void projectInk(vec3 p,float age) {
  float z = -p.z;
  vAlpha = smoothstep(.0,.065,age) * (1.-smoothstep(.61,1.18,age)) * smoothstep(.15,.45,z);
  vBlur = smoothstep(1.,.3,z);
  gl_Position = projectionMatrix * vec4(p,1.);
}`;

function plume(uniforms) {
  const u = { uTime: uniforms.uTime, uAspect: uniforms.uAspect, birth:{value:-99}, seed:{value:0},
    reach:{value:0}, origin:{value:new T.Vector2()}, direction:{value:new T.Vector2()}, tint:{value:new T.Color()} };
  const group = new T.Group();
  const options = { uniforms:u, transparent:true, depthTest:false, depthWrite:false };
  const ribbon = new T.Mesh(new T.PlaneGeometry(1,1,48,4),new T.ShaderMaterial({
    ...options, side:T.DoubleSide,
    vertexShader:motion+`
varying vec2 vUv;
void main(){
  float age = max(0.,uTime-birth);
  float s = mix(.13*age+age*age*.54,1.-exp(-age*7.)+.49*age,uv.x);
  vec3 p = path(s,age,0.);
  vec2 normal = normalize(path(s+.01,age,0.).xy-p.xy);
  float wide = (.04+.19*reach)*smoothstep(.0,.17,age);
  p.xy += vec2(-normal.y,normal.x)*(uv.y*2.-1.)*wide;
  vUv = vec2(uv.x,uv.y*2.-1.);
  projectInk(p,age);
}`,
    fragmentShader: `
uniform float seed;
uniform vec3 tint;
varying vec2 vUv;
varying float vAlpha,vBlur;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21));p+=dot(p,p+34.32);return fract(p.x*p.y); }
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
  float x=vUv.x;
  float ridge=noise(vec2(x*13.,seed));
  float y=vUv.y + .27*(ridge-.5);
  float cut=noise(vec2(x*31.,y*7.)+seed);
  float grain=noise(vec2(x*90.,y*37.)+seed);
  float r=pow(max(.0,sin(x*3.14159)),.56)*(.13+.57*ridge+.24*cut);
  float edge=abs(y)-r+.31*(grain-.5) + .16*(noise(vec2(x*8.,y*44.)+seed)-.5);
  float soft=.026+.25*vBlur;
  float alpha=(1.-smoothstep(-soft,soft,edge))*smoothstep(.0,.06,x)*smoothstep(1.,.91,x);
  float gloss=exp(-abs(y-.68*r)*29.)*smoothstep(.29,.7,cut);
  vec3 pigment=tint*(.53+.46*ridge+.19*grain)+vec3(.25,.33,.44)*gloss*(1.-vBlur);
  gl_FragColor=vec4(pigment,alpha*vAlpha*.94);
}`
  }));
  const geo = new T.BufferGeometry();
  const beads = [];
  for(let i=0;i<42;i++) beads.push(Math.random(),Math.random(),Math.random());
  geo.setAttribute('position',new T.Float32BufferAttribute(beads,3));
  const spray = new T.Points(geo,new T.ShaderMaterial({
    ...options, uniforms:{...u,uPixels:uniforms.uPixels},
    vertexShader:motion+`
uniform float uPixels;
varying float vAngle;
void main(){
  float age=max(0.,uTime-birth-.12*position.y);
  float s=position.x*(1.-exp(-age*7.))*(.92+.45*position.y)+age*.46;
  vec3 p=path(s,age,(position.y-.5)*(.41+.61*position.z));
  p.z+=age*(position.z-.32)*1.35;
  p.y-=position.y*age*age*.32;
  projectInk(p,age);
  vAngle=atan(direction.y,direction.x)+s*(.56+.96*sin(seed));
  gl_PointSize=clamp(uPixels*(.004+.042*pow(position.z,5.))*(.56+reach)/max(.15,-p.z),1.,142.);
}`,
    fragmentShader:`
uniform vec3 tint;
varying float vAlpha,vBlur,vAngle;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  p=mat2(cos(vAngle),sin(vAngle),-sin(vAngle),cos(vAngle))*p;
  p.y*=1.42-.37*vBlur;
  float blur=.065+.37*vBlur;
  float r=length(p);
  float cover=1.-smoothstep(.67-blur,.67+blur,r);
  float glint=exp(-24.*dot(p+vec2(.24,.31),p+vec2(.24,.31)));
  gl_FragColor=vec4(tint*.65+vec3(.54,.67,.86)*glint*(1.-vBlur),cover*vAlpha);
}`
  }));
  ribbon.frustumCulled = spray.frustumCulled = false;
  group.add(ribbon,spray);
  group.visible = false;
  return {group,u};
}

export function airborneInk(uniforms) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(90,1,.1,8);
  const pool = Array.from({length:10},()=>plume(uniforms));
  pool.forEach(({group})=>scene.add(group));
  let slot = 0;
  function cast(time,x,y,angle,depth) {
    const {u,group}=pool[slot++ % pool.length];
    u.origin.value.set(x,y);
    u.direction.value.set(Math.cos(angle),Math.sin(angle));
    u.birth.value=time;
    u.seed.value=Math.random()*100;
    u.reach.value=depth;
    u.tint.value.setRGB(.21-.18*depth,.29-.25*depth,.44-.36*depth);
    for (const mesh of group.children) mesh.renderOrder = Math.round(depth*100);
  }
  function clear() {
    pool.forEach(({u,group})=>{u.birth.value=-99;group.visible=false;});
  }
  return {
    clear,
    cross(time) {
      clear();
      const turn = Math.random()*Math.PI*2;
      for(let i=0;i<6;i++) {
        const angle = turn + (i%2)*Math.PI + .37*i + .65*Math.random();
        const delay = 1.01 + .135*i;
        cast(time+delay,-.19*Math.sin(angle),.11*Math.cos(angle),angle,.13+.85*((i*3)%7)/6);
      }
    },
    splash(x,y,time,angle) {
      cast(time,x,y,angle,.54+Math.random()*.4);
      cast(time+.046,x,y,angle+1.7+Math.random(),.2+Math.random()*.25);
    },
    render(renderer) {
      const now=uniforms.uTime.value;
      let live=false;
      for(const {group,u} of pool) {
        const age=now-u.birth.value;
        group.visible=age>=0 && age<1.3;
        live ||= group.visible;
      }
      if (!live) return;
      camera.aspect=uniforms.uAspect.value;
      camera.updateProjectionMatrix();
      const clearBefore=renderer.autoClear;
      renderer.autoClear=false;
      renderer.render(scene,camera);
      renderer.autoClear=clearBefore;
    }
  };
}
