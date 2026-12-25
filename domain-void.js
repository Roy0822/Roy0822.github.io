// Beyond the gate: Hiroshige's Kiso valley under falling snow. Five animals
// live in it, and each of the page links rides on one of them.
import { W, H, weather } from './domain-landscape.js?v=16';
import { HERD, moveHerd, paintHerd } from './domain-animals.js?v=16';

const EDGE = { left: 12, right: 1470, top: 12, bottom: 732 }; // inside the paper margin of the print
// From phones to nearly square windows: how much of the print is in view, and the middle of the herd there.
const SHAPES = [['tall', 590, 1158], ['square', 800, 996], ['broad', 943, 927]];

export async function createVoid(stage) {
  const canvas = stage.querySelector('#valley'), ctx = canvas.getContext('2d', { alpha: false });
  const print = new Image();
  print.src = 'assets/domain/kiso-1930-180.jpg';
  await print.decode();
  const snow = weather(ctx, () => paintHerd(ctx));
  const links = HERD.map(({ page }) => stage.querySelector(`nav a[href="#${page}"]`));
  let ratio = 1, chosen = null;
  links.forEach((link, i) => {
    const on = () => { chosen = HERD[i].page; }, off = () => { if (chosen === HERD[i].page) chosen = null; };
    link.addEventListener('pointerenter', on); link.addEventListener('pointerleave', off);
    link.addEventListener('focus', on); link.addEventListener('blur', off);
  });

  return {
    canvas,
    resize(w, h) {
      ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3200000 / (w * h)));
      canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    },
    // near: 0 on the far side of the gate, 1 once we have arrived
    draw(dt, time, near, look) {
      const cover = Math.max(canvas.width / (EDGE.right - EDGE.left), canvas.height / (EDGE.bottom - EDGE.top)), zoom = cover * (1.14 - .14 * near);
      const w = canvas.width / zoom, h = canvas.height / zoom;
      const [shape, , middle] = SHAPES.find(([, limit]) => canvas.width / cover < limit) ?? ['wide'];
      const far = EDGE.right - w, want = middle ? middle - w / 2 : Math.min(far, 376) + look * 6;
      const left = Math.min(far, Math.max(EDGE.left, want)), top = (EDGE.top + EDGE.bottom - h) / 2;
      moveHerd(dt, time, shape, stage.dataset.phase === 'void' ? chosen : null);
      ctx.setTransform(zoom, 0, 0, zoom, -left * zoom, -top * zoom);
      ctx.drawImage(print, 0, 0, W, H);
      ctx.save();
      snow(time, left, left + w);
      ctx.restore();
      const k = zoom / ratio;
      HERD.forEach(({ x, y, size, face, box }, i) => {
        const [x0, x1] = face < 0 ? [-box[2], -box[0]] : [box[0], box[2]], s = links[i].style;
        s.setProperty('--w', (x1 - x0) * size * k + 'px');
        s.setProperty('--h', (box[3] - box[1]) * size * k + 'px');
        s.setProperty('--x', (x + x0 * size - left) * k + 'px');
        s.setProperty('--y', (y + box[1] * size - top) * k + 'px');
      });
    },
  };
}
