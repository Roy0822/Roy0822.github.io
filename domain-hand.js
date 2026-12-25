// Two articulated hands share the source geometry and texture maps. Each
// skeleton has its own rest transforms so that the fingers can move in turn.
const T = THREE, rad = Math.PI / 180;
const ease = (v, a = 0, b = 1) => T.MathUtils.smoothstep(v, a, b);
const mix = T.MathUtils.lerp;
const fingers = ['index', 'middle', 'ring', 'pinky'];

function ink(material, uniforms) {
  // Retain the baked knuckles, tendons and nails. Shade with diffuse ink
  // washes, fine dry strokes in the half tones, and two grazing lights.
  material.roughness = 1;
  material.normalScale.multiplyScalar(.74);
  material.onBeforeCompile = shader => {
    shader.uniforms.uCharge = uniforms.uCharge;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 rest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nrest = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 rest;
        uniform float uCharge;
        float fibre(vec3 p) {
          p = fract(floor(p) * vec3(.1031, .1030, .0973));
          p += dot(p, p.yxz + 33.33);
          return fract((p.x + p.y) * p.z);
        }`)
      .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `
        vec3 n = normal;
        float side = smoothstep(-.17, .17, -vViewPosition.x);
        vec3 hue = mix(vec3(1.,.048,.055),vec3(.4,.1,1.),side);
        float forearm = 1. - smoothstep(-8.,3.,rest.y);
        vec3 toLight = normalize(vec3(vViewPosition.xy + vec2(0.,.04),.105));
        vec3 rake = normalize(vec3(mix(1.,-1.,side),-.26,.23));
        float lit = dot(n,normalize(mix(toLight,rake,forearm*.93)));
        float soft = dot(n,normalize(vec3(-.4,.78,.46)));
        float rim = pow(1.-clamp(n.z,0.,1.),3.);
        float tooth = .046*(fibre(rest*11.)-.5) + .014*sin(dot(rest,vec3(18.,-7.,8.)));
        float ao = smoothstep(.04,.75,diffuseColor.g);
        float wash = smoothstep(-.42,.89,soft+tooth)*(.6+.4*ao);
        float edge = smoothstep(-.06,.92,lit+tooth);
        float light = smoothstep(.57,.96,lit+tooth);
        vec3 c = vec3(.004,.001,.008) + vec3(.052,.026,.060)*wash*wash;
        c += hue * edge * (.32 + uCharge*.50) + vec3(.29,.17,.16)*light*light;
        c += hue * rim * (.14+.48*smoothstep(-.8,.84,lit));
        float reverse = smoothstep(.08,.87,dot(n,normalize(vec3(-rake.xy,.09))));
        c += (vec3(.11,.058,.13)+hue*.1)*reverse*(.35+.65*forearm);
        c *= .64 + .48*ao + tooth;
        c *= mix(.08,1.,smoothstep(-26.,3.,rest.y));
        gl_FragColor = vec4(c,1.);`);
  };
}

// Continuous, repeatable variations in effort, independent of frame rate.
function sample(n) {
  const v = Math.sin(n*127.1 + 17.3) * 43758.5453;
  return v - Math.floor(v);
}
function drift(t) {
  const i = Math.floor(t);
  return 2 * mix(sample(i), sample(i+1), ease(t-i)) - 1;
}

function rig(source, side, scene) {
  const root = source.clone(true), bones = {}, rest = {};
  root.traverse(o => {
    if (o.isBone) {
      bones[o.name] = o;
      rest[o.name] = o.quaternion.clone();
    }
  });
  root.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const sk = o.skeleton;
    o.bind(new T.Skeleton(sk.bones.map(b => bones[b.name]), sk.boneInverses), o.bindMatrix.clone());
    o.frustumCulled = false;
  });
  const mirror = new T.Group();
  mirror.scale.x = side;
  mirror.add(root);
  scene.add(mirror);

  const point = new T.Vector3(), pad = new T.Vector3();
  // Joint and fingertip pads in the rig's centimetres.
  const pads = [['thumb2',0,1.16], ['thumb3',0,1.06], ['thumb3',2.63,.86]];
  fingers.forEach((name, i) => {
    pads.push([name+'1',0,1.1], [name+'2',0,1], [name+'3',0,.9],
      [name+'3',[1.95,2.05,2,1.75][i],.75]);
  });

  function pose(name, bend, spread = 0, twist = 0) {
    const b = bones[name];
    b.quaternion.copy(rest[name]);
    b.rotateX(bend * rad);
    b.rotateY(twist * rad);
    b.rotateZ(spread * rad);
  }

  return ({ charge, thrust, radius, since, drop, time, aspect, still, draw }) => {
    const narrow = Math.min(1, aspect / 1.06);
    const scale = .041 * narrow;
    const pushed = since < 0 ? 0 : ease(since, 0, .18);
    const push = thrust[(side+1)/2]; // a small wave: this palm goes out and comes back
    const flat = Math.max(pushed, push);
    const breath = still ? 0 : Math.sin(time * 1.34 + side * .8);
    const sweep = ease(draw, side < 0 ? .02 : 0, .75);
    const restPose = ease(draw, .68, 1);
    const arc = mix(-1.38, 1.44, sweep);
    const dx = .44 * Math.cos(arc);
    const dy = .44 * Math.sin(arc);

    // Supinate into the light as the index fingers finish tracing.
    // The palm stays open. A smaller sphere needs more finger curvature.
    const hold = ease(charge, 0, .32);
    const cup = hold * (1 - flat);
    const phone = 1 - narrow;
    // On narrow screens follow the lower arc as the sphere fills the width.
    const lower = phone * ease(charge, .5, 1);
    const wrap = T.MathUtils.clamp(.49 / radius, .78, 1.48);
    // Let the forearms yield under pressure. Wrist corrections come in
    // short, uneven bursts, with a softer response through the fingers.
    const t = time + side*23;
    const strain = still ? 0 : cup * ease(charge, .08, 1);
    const pressure = strain * (.6*drift(time*2.2) + .4*drift(t*3.1));
    const effort = strain * (.27 + .73*ease(drift(t*2.7), -.52, .65));
    const wrist = effort * drift(t*13);
    const rock = effort * drift(t*11 + 5.1);
    const flex = effort * drift((t-.025)*11 + 5.1);
    const twist = 2.1*breath + side*2.2;
    const cupRoll = 18 + (23 + 10*(1-charge))*phone - 6*lower;
    const roll = mix(34, mix(15 + 17*phone, cupRoll, cup), restPose) + twist + .65*wrist + 10*flat;
    const yaw = 201 + 48*restPose - (3 - 13*lower)*cup - 42*flat + .85*rock;
    const pitch = -15 - restPose*12 - (12 - 26*phone)*cup - 7*flat + 2*breath + .9*pressure;
    root.rotation.set(pitch*rad, yaw*rad, roll*rad, 'ZXY');
    root.scale.setScalar(scale * (1 - .13*pushed - .36*push));

    const cradle = restPose * (1 - flat);
    pose('palm', -4 - (24 + 12*phone)*cradle - (8 + 8*phone)*cup - flat*9, 0, 3*breath + restPose*10 + .75*wrist);
    const bend = cup * (wrap - .44*phone*(1-charge)) + (cradle-cup)*.72;
    fingers.forEach((name, i) => {
      const splay = [-13,-3,5,15][i] * (1 + cradle*.35);
      const f = still ? 0 : 1.4*Math.sin(time*1.9 + side + i*.64);
      pose(name+'1', -4+i*2 + bend*(28-i*7.3) + f + 1.3*pressure + .85*flex - flat*8, splay);
      const mid = 5 + i*1.3 + bend*(15-i*2.7) + f;
      pose(name+'2', mid);
      pose(name+'k', mid*.5);
      bones[name+'k'].position.z = -.10 * bend;
      pose(name+'3', 3 + bend*(9-i*1.1));
    });
    pose('thumb1', 8-8*narrow*cup, -20+(17-10*phone)*cup, -9+15*cup);
    pose('thumb2', 5+4*cup);
    pose('thumb3', 6+3*cup);

    root.position.set(0,0,0);
    mirror.updateMatrixWorld(true);
    const tip = bones.index3.localToWorld(point.set(0,2.45,0));
    // Keep a sliver of light between the silhouette and the sphere.
    // Solve the horizontal clearance of each pad at its current height.
    const palm = bones.palm.localToWorld(pad.set(0,7.6,1.18));
    const graspY = -radius*(.39 + .32*phone + .50*lower) - palm.y/narrow;
    let graspX = radius - side*palm.x/narrow;
    if (cup > 0) {
      const clearance = .067, rounding = .025;
      let limit = 0;
      for (const [joint, length, width] of pads) {
        pad.set(0,length,0).applyMatrix4(bones[joint].matrixWorld);
        const h = graspY + pad.y/narrow;
        const r = radius + clearance + width*root.scale.x/narrow;
        if (Math.abs(h) >= r) continue;
        const edge = Math.sqrt(r*r-h*h) - side*pad.x/narrow;
        // Round the transition when two fingers trade places as the closest.
        const blend = Math.max(0, rounding - Math.abs(edge-limit));
        limit = Math.max(limit, edge) + blend*blend/(4*rounding);
      }
      graspX = mix(graspX, limit, 1-pushed);
    }
    const x = mix(dx-side*tip.x/narrow, mix(.68,graspX,hold), restPose);
    const y = mix(dy-tip.y/narrow, mix(-.44,graspY,hold), restPose);
    root.position.set(narrow*(x+.013*pressure+.005*wrist+.16*pushed+.34*drop-.3*push),
      .04 + narrow*(y+.012*breath+.005*rock+.11*pushed+.3*push)-drop*.97, narrow*(.11 + .37*radius)*cradle);
  };
}

export async function createHand(uniforms) {
  const { scene: model } = await new T.GLTFLoader().loadAsync('assets/domain/hand.glb');
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,.1,20);
  camera.position.z = 5;
  model.traverse(o => { if (o.isMesh) ink(o.material, uniforms); });
  const hands = [-1,1].map(side => rig(model, side, scene));
  return { scene, camera, update(args) {
    camera.left = -args.aspect;
    camera.right = args.aspect;
    camera.updateProjectionMatrix();
    hands.forEach(update => update(args));
  }};
}
