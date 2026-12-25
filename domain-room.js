// The living print behind a reading page: which one, where the view travels, and its controls.
import { livingPrint, forget } from './domain-breeze.js?v=23';
import { KISO, PAGES } from './domain-prints.js?v=23';

const PRINTING = 1.6; // seconds
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

export function printRoom(reader) {
  const canvas = reader.querySelector('#landscape'), slot = reader.querySelector('.print-slot'), figure = slot.querySelector('figure');
  const sheet = reader.querySelector('.pages'), credit = reader.querySelector('.credit');
  const motion = reader.querySelector('#motion'), enlarge = reader.querySelector('#enlarge'), dialog = reader.querySelector('dialog');
  const ctx = canvas.getContext('2d', { alpha: false }), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let scene = null, print = null, life = null, running = !reduced.matches, open = false, moved = false;
  let time = 0, last = 0, frame = 0, centre = [0, 0];
  reader.classList.add('scripted');

  function draw() {
    if (!print || !canvas.width || !canvas.height) return;
    const { W, H, edge, from, to, rise = 5 } = scene, { width, height } = canvas;
    let scale = width / W, left = 0, top = 0;
    if (!dialog.open) {
      const zoom = innerWidth > 832 ? scene.zoom : 1; // the breakpoint of domain.css
      scale = Math.max(width / (W - 2 * edge), height / (H - 2 * edge)) * zoom;
      const k = moved ? smooth((time - PRINTING * .5) / rise) : 1, drift = moved ? 9 : 0;
      const place = (i, half, size, long) => {
        const want = from[i] + (to[i] - from[i]) * k + drift * Math.sin(time * (i ? .17 : .11)) - half / scale;
        return Math.min(long - edge - size / scale, Math.max(edge, want));
      };
      left = place(0, centre[0], width, W); top = place(1, centre[1], height, H);
    }
    ctx.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
    const press = moved ? Math.min(1, time / PRINTING) : 1, awake = moved ? smooth(time / PRINTING - 1) : 1;
    if (awake > 0) {
      print(ctx, time);
      ctx.save();
      life(Math.max(0, time - PRINTING), { left, right: left + width / scale });
      ctx.restore();
    }
    if (awake < 1) { ctx.globalAlpha = 1 - awake; print(ctx, time, press); ctx.globalAlpha = 1; }
  }
  function tick(now) {
    if (now - last >= 24) {
      if (last) time += Math.min(.1, (now - last) / 1000);
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (!open || !print || document.hidden) return;
    draw();
    if (running) frame = requestAnimationFrame(tick);
  }
  function size() {
    const { width, height, left, top } = canvas.getBoundingClientRect();
    if (!open || !width || !height) return;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(2400000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    // aim the view at the middle of what the sheet leaves free
    const wide = innerWidth > 832;
    centre = [(wide ? (sheet.getBoundingClientRect().left - left) / 2 : width / 2) * ratio, (wide ? height / 2 : (height - 48 + 44) / 2) * ratio];
    sync();
  }
  function play(active) {
    running = active;
    if (active) moved = true;
    motion.querySelector('span').textContent = running ? 'Pause' : 'Play';
    motion.querySelector('path').setAttribute('d', running ? 'M7 4v12m6-12v12' : 'M6 3l10 7-10 7Z');
    sync();
  }
  function layout(expanded) {
    (expanded ? dialog : slot).append(figure);
    enlarge.querySelector('span').textContent = expanded ? 'Close' : 'Full print';
    enlarge.querySelector('path').setAttribute('d', expanded ? 'M4 4l12 12M16 4 4 16' : 'M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5');
    size();
  }
  enlarge.addEventListener('click', () => {
    if (dialog.open) { dialog.close(); return; }
    dialog.showModal();
    layout(true);
    enlarge.focus({ preventScroll: true });
  });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    layout(false);
    if (open) enlarge.focus({ preventScroll: true });
  });
  motion.addEventListener('click', () => play(!running));
  reduced.addEventListener('change', () => play(!reduced.matches));
  document.addEventListener('visibilitychange', sync);
  new ResizeObserver(size).observe(canvas);
  play(running);

  return {
    show(page) {
      open = true;
      const next = PAGES[page], before = scene;
      if (next === scene && print) { size(); return; }
      scene = next; print = null;
      cancelAnimationFrame(frame);
      const [name, title, number, alt] = scene.credit;
      credit.textContent = name;
      credit.href = `https://www.clevelandart.org/art/${number}`;
      credit.title = `${title}, The Cleveland Museum of Art, ${number} (restored)`;
      canvas.setAttribute('aria-label', `${alt} Woodblock print by Utagawa Hiroshige.`);
      dialog.setAttribute('aria-label', `${title}, full print`);
      reader.style.setProperty('--ratio', scene.W / scene.H);
      livingPrint(scene).then((found) => {
        if (scene !== next) return; // already on another page
        if (before && before !== KISO) forget(before); // one large print at a time on the graphics card, besides the home page's
        print = found;
        life = scene.life(ctx);
        time = 0;
        moved = running;
        motion.hidden = enlarge.hidden = false;
        size();
      }, () => { canvas.style.background = `url("assets/domain/${next.src}") center / cover`; });
    },
    hide() {
      open = false;
      if (dialog.open) dialog.close();
      sync();
    },
  };
}
