// The home page: the print is printed in front of the visitor, block by block, and then comes to life.
import { createVoid } from './domain-void.js?v=25';

const PRINTING = 4.6, WAKING = 1.1; // seconds
const stage = document.querySelector('#stage'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const valley = await createVoid(stage);
// Through the gate of the game (domain.js) we arrive in the middle of a movement, and carry it on.
const [settled = 1 / 0, began = 0, turned = 0] = JSON.parse(stage.dataset.arrival ?? '[]');
// Coming from the game there is no need to wait for the printer again.
let t = stage.dataset.arrival || document.referrer.startsWith(location.origin) ? PRINTING : 0;
let clock = began, last = 0, aim = turned, look = turned;

const size = () => { valley.resize(stage.clientWidth, stage.clientHeight); if (stage.clientWidth) paint(0); };
function paint(dt) {
  const still = calm.matches;
  if (still) t = 1 / 0;
  const life = Math.min(1, Math.max(0, (t - PRINTING) / WAKING)), press = Math.min(1, t / PRINTING);
  stage.dataset.phase = t < PRINTING ? 'press' : 'void';
  look += (aim - look) * Math.min(1, dt * 4);
  const near = press < 1 ? 1 - (1 - press) ** 2 : 1 - Math.exp(-(settled + t - PRINTING) * 1.9);
  valley.draw(still ? 0 : dt, clock, near, still ? 0 : look, press, life);
}
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000);
  last = now;
  if (!stage.inert) { // a reading page is open on top
    if (!calm.matches) { clock += dt; t += dt; }
    paint(dt);
  }
  requestAnimationFrame(frame);
}
const skip = () => { if (t < PRINTING) t = PRINTING; };
stage.addEventListener('pointerdown', skip);
addEventListener('keydown', skip);
addEventListener('pointermove', (e) => { aim = e.clientX / innerWidth * 2 - 1; });
addEventListener('resize', size);
size();
requestAnimationFrame((now) => { last = now; frame(now); });
