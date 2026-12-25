// Utagawa Hiroshige, Mountain and River on the Kiso Road (1857).
// Cleveland Museum of Art, 1930.180, Open Access.
// https://www.clevelandart.org/art/1930.180
// Coordinates below are in the 1500-unit-wide print, before framing.
import { livingPrint } from './domain-breeze.js?v=20';

export const W = 1500, H = W * 1698/3400;
const TAU = Math.PI*2;
const part = x => x-Math.floor(x);
const smooth = x => x*x*(3-2*x);
const focus = [1,0,.54,.16,1];

// between: painted after the river and before the falling snow
export function weather(ctx, between) {
  let seed=1857;
  const random = () => (seed=seed*16807%2147483647)/2147483647;
  const flakes = Array.from({length:780},(_,i)=>{
    const depth = i<490 ? .23 : i<712 ? .54 : .94;
    return {x:random()*W,y:random()*H,phase:random()*TAU,
      radius:(.62+random()*.82)*(.48+depth*1.9),depth,
      fall:(22+depth*75)*(.68+random()*.55)};
  });

  // Each reach follows its own bank. Short tapered marks catch light on
  // the indigo, with the fastest flow just below the falls and bridge.
  const reaches = [
    [12,399,95,412,8,24],[98,425,107,503,9,26],[35,532,166,552,14,21],
    [145,571,284,612,11,29],[267,611,433,679,18,35],
    [354,672,654,702,20,37],[527,678,766,677,15,35],
    [661,713,1115,711,11,48],[928,677,1185,694,13,37],
    [717,531,721,586,8,29],[709,588,610,623,7,32],
    [1164,610,1194,688,11,30],[1209,582,1240,658,13,26],
    [1338,470,1309,510,6,22]
  ];
  const streams = reaches.flatMap(([x,y,x2,y2,width,speed])=>{
    const length = Math.hypot(x2-x,y2-y);
    return Array.from({length:Math.ceil(length/10)},()=>({
      x,y,angle:Math.atan2(y2-y,x2-x),length,
      start:random(),lane:(random()*2-1)*width,speed:speed*1.6*(.7+.65*random()),
      span:Math.min(length*.2,9+random()*22),phase:random()*TAU
    }));
  });
  const cascade = Array.from({length:46},()=>({
    shift:random(), lane:(random()-.5)*15, speed:random()*.51+.69, span:random()*.1+.023
  }));
  function waterfallPoint(t,lane) {
    return [1353+lane+23*(1-Math.pow(1-t,5)),262+t*124];
  }
  const mist = Array.from({length:18},(_,i)=>({
    x:[185,673,1154][i%3]+random()*270-135,
    y:[311,382,308][i%3]+random()*75,
    width:random()*120+75, phase:random()*TAU
  }));
  const fog = ctx.createRadialGradient(0,0,0,0,0,1);
  fog.addColorStop(0,'rgba(255,252,235,.12)');
  fog.addColorStop(1,'rgba(255,252,235,0)');

  return (time,left,right) => {
    for (const w of mist) {
      const x=w.x+64*Math.sin(time*.095+w.phase);
      if(x+w.width<left || x-w.width>right) continue;
      ctx.save();
      ctx.translate(x,w.y+5*Math.sin(time*.23+w.phase));
      ctx.scale(w.width,19+w.phase*2);
      ctx.fillStyle=fog;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    ctx.lineCap='round';
    ctx.strokeStyle='#d6eaec';
    for (const s of streams) {
      if (s.x+s.length<left || s.x-s.length>right) continue;
      const t=part(s.start+time*s.speed/s.length);
      const wave=Math.sin(time*2.2+s.phase);
      const span=s.span*(.7+.27*wave);
      ctx.save();
      ctx.translate(s.x,s.y);
      ctx.rotate(s.angle);
      ctx.translate(t*s.length,s.lane+wave*3.2);
      ctx.globalAlpha=(.27+.13*wave)*Math.sin(Math.PI*t);
      ctx.lineWidth=.65+s.phase*.12;
      ctx.beginPath();
      ctx.moveTo(-span,0);
      ctx.quadraticCurveTo(-span*.34,2.1+wave*2,0,0);
      ctx.quadraticCurveTo(span*.22,-1.1-wave*2,span*.63,0);
      ctx.stroke();
      ctx.restore();
    }
    if (right>1340) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(1350,262);
      ctx.bezierCurveTo(1369,289,1364,331,1366,393);
      ctx.lineTo(1385,379);
      ctx.bezierCurveTo(1385,339,1389,286,1365,264);
      ctx.closePath();
      ctx.clip();
      ctx.lineWidth=1.1;
      for (const jet of cascade) {
        const t=part(jet.shift+time*jet.speed);
        const end=Math.min(1,t+jet.span);
        ctx.globalAlpha=.38*Math.sin(t*Math.PI);
        ctx.beginPath();
        ctx.moveTo(...waterfallPoint(t,jet.lane));
        ctx.lineTo(...waterfallPoint(end,jet.lane));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Distant birds alternate gliding with short beats. The flock
    // crosses the pale slopes, well below the title cartouche.
    ctx.fillStyle='#3d352d';
    for (let i=0;i<5;i++) {
      const x=part((time+20)/39)*1750-140-i*27;
      if (x<left-24 || x>right+24) continue;
      const y=192+50*Math.sin(x*.008)+17*Math.sin(time*.52+i*.54)+[0,-12,20,5,31][i];
      const wing=-3.5+Math.max(0,Math.sin(time*1.41+i*.62))*Math.sin(time*9+i*1.43)*6.2;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(.13*Math.cos(time+i));
      const size=.71+.23*Math.cos(i*1.28);
      ctx.scale(size,size);
      ctx.globalAlpha=.78;
      ctx.beginPath();
      ctx.moveTo(-12,wing);
      ctx.quadraticCurveTo(-5,wing-1,0,-1);
      ctx.quadraticCurveTo(5,wing-1,11,wing-1);
      ctx.quadraticCurveTo(4,wing+1,0,2);
      ctx.quadraticCurveTo(-5,wing+1,-12,wing);
      ctx.fill();
      ctx.restore();
    }

    between?.();

    const gust=28*Math.sin(.51*time)+11*Math.sin(.87*time);
    ctx.fillStyle='#fffdf5';
    for (const f of flakes) {
      const drift=f.depth*(time*19+gust+16*Math.sin(time*.98+f.phase));
      const x=part((f.x+drift)/W)*W;
      if (x<left-5 || x>right+5) continue;
      const y=part((f.y+f.fall*time)/H)*H;
      const fade=Math.max(0,Math.min(1,(y-11)/34,(734-y)/24));
      if (!fade || (x>1426 && y<191)) continue;
      ctx.globalAlpha=fade*(.55+.21*f.depth+.16*Math.sin(f.phase+time));
      ctx.beginPath();
      ctx.ellipse(x,y,f.radius*.77,f.radius*1.08,-.34+.22*Math.sin(time+f.phase),0,TAU);
      ctx.fill();
    }
    ctx.globalAlpha=1;
  };
}

export function winterPrint(reader) {
  const canvas=reader.querySelector('#landscape');
  const slot=reader.querySelector('.print-slot');
  const figure=slot.querySelector('figure');
  const motion=reader.querySelector('#motion');
  const enlarge=reader.querySelector('#enlarge');
  const dialog=reader.querySelector('dialog');
  const ctx=canvas.getContext('2d',{alpha:false});
  const paint=weather(ctx);
  let print=null;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let running=!reduced.matches, ready=false, asked=false, visible=true, chapter=-1;
  let time=0, last=0, frame=0, pan=0, from=0, moved=0;

  function draw() {
    if (!ready || chapter<0 || !canvas.width || !canvas.height) return;
    const scale=Math.max(canvas.width/W,canvas.height/H);
    const width=canvas.width/scale, height=canvas.height/scale;
    const progress=running ? smooth(Math.min(1,(time-moved)/1.85)) : 1;
    pan=from+(focus[chapter]-from)*progress;
    const left=dialog.open ? 0 : (W-width)*pan;
    const top=(H-height)*.5;
    ctx.setTransform(scale,0,0,scale,-left*scale,-top*scale);
    print(ctx,time);
    ctx.save();
    ctx.beginPath();
    ctx.rect(12,11,W-25,H-26);
    ctx.clip();
    paint(time,left,left+width);
    ctx.restore();
  }
  function tick(now) {
    if (now-last>=32) {
      if(last) time+=Math.min(.1,(now-last)/1000);
      last=now;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last=0;
    if(chapter<0 || !ready || document.hidden || !visible) return;
    draw();
    if(running) frame=requestAnimationFrame(tick);
  }
  function size() {
    if(chapter<0 || !ready) return;
    const {width,height}=canvas.getBoundingClientRect();
    const ratio=Math.min(devicePixelRatio,2,Math.sqrt(2400000/Math.max(1,width*height)));
    canvas.width=Math.round(width*ratio);
    canvas.height=Math.round(height*ratio);
    sync();
  }
  function play(active) {
    running=active;
    motion.querySelector('span').textContent=running?'Pause':'Play';
    motion.querySelector('path').setAttribute('d',running?'M7 4v12m6-12v12':'M6 3l10 7-10 7Z');
    sync();
  }
  function layout(expanded) {
    (expanded?dialog:slot).append(figure);
    enlarge.querySelector('span').textContent=expanded?'Close':'Full print';
    enlarge.querySelector('path').setAttribute('d',expanded?'M4 4l12 12M16 4 4 16':'M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5');
    size();
  }
  enlarge.addEventListener('click',()=>{
    if(dialog.open) dialog.close();
    else {
      slot.style.minHeight=slot.offsetHeight+'px';
      dialog.showModal();
      layout(true);
      enlarge.focus({preventScroll:true});
    }
  });
  dialog.addEventListener('click',e=>{if(e.target===dialog) dialog.close();});
  dialog.addEventListener('close',()=>{
    layout(false);
    slot.style.minHeight='';
    if(chapter>=0) enlarge.focus({preventScroll:true});
  });
  motion.addEventListener('click',()=>play(!running));
  reduced.addEventListener('change',()=>play(!reduced.matches));
  document.addEventListener('visibilitychange',sync);
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(canvas);
  play(running);
  return {
    show(index) {
      if(!asked) {
        asked=true;
        livingPrint().then(found=>{
          print=found;
          ready=true;
          motion.hidden=enlarge.hidden=false;
          size();
        },()=>{}); // without it the still print in domain.css remains
      }
      from=chapter<0 ? focus[index] : pan;
      chapter=index;
      moved=time;
      size();
    },
    hide() {
      chapter=-1;
      if(dialog.open) dialog.close();
      sync();
    }
  };
}
