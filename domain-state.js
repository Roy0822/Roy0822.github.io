// Feel lives here: tune these, then run `node domain-state.test.mjs`.
export const FEEL = {
  awaken: 3.3, // eclipse to open hands
  chargeTime: 2.5, // seconds from empty to full
  drainTime: 0.45, // seconds from full to empty when let go too early
  wave: .6, // a small wave from the palm to the ring of light
  splash: .45, // and the ripple it leaves there
  travel: 2.6, // follow the sphere to the gate
  sealPause: 0.5, // let the tear in the seal settle before crossing
  enter: 2.05, // through the gate and into the white
};

export const initial = () => ({ phase: 'idle', charge: 0, t: 0 });

export const awaken = () => ({ phase: 'awakening', charge: 0, t: 0 });
export const reveal = s => s.phase === 'awakening' ? part(s.t / FEEL.awaken) : 1;

export const press = (s) => (s.phase === 'idle' ? { phase: 'charging', charge: 0, t: 0 } : s);

// Use elapsed press time, including the portion since the last frame.
export function chargedAt(seconds) {
  const t = Math.min(FEEL.chargeTime, Math.max(0, seconds));
  return { phase: 'charging', charge: Math.min(1, Math.round(t * 1e9) / (1e9 * FEEL.chargeTime)), t };
}

// The game: let go at the very moment the light is full. 100 at that moment, 0 a second later.
export const timing = (seconds) => Math.round(100 * Math.max(0, 1 - Math.abs(seconds - FEEL.chargeTime)));

// Same radius for the light and both hands, in half-screen heights.
export const orbRadius = charge => .164 + (.66 - .164) * charge;

// Only the full light breaks the gate. Anything less leaves the hands as a small wave.
export const release = (s) =>
  s.phase !== 'charging' ? s : { ...s, phase: s.charge >= 1 ? 'strike' : 'idle', t: 0 };

// near: 1 at the palm, shrinking with distance as it flies; at: 0..1 on the way, 1..2 while it breaks on the ring.
export function waveAt(age) {
  const k = part(age / FEEL.wave);
  return { near: 1 / (1 + 11 * k ** 1.8), at: k + part((age - FEEL.wave) / FEEL.splash) };
}

// The browser took the press away (blur, scroll, call): never opens.
export const cancel = (s) => (s.phase === 'charging' ? { ...s, phase: 'idle', t: 0 } : s);

// Carry unused frame time across the automatic transitions. Reduced
// motion can advance the whole sequence in one step.
function advance(t, duration, next) {
  return step({ phase: next, charge: 0, t: 0 }, t - duration);
}

export function step(s, dt) {
  const t = s.t + dt;
  switch (s.phase) {
    case 'awakening':
      return t >= FEEL.awaken ? initial() : { ...s, t };
    case 'idle':
      return { ...s, t, charge: Math.max(0, s.charge - dt / FEEL.drainTime) };
    case 'charging':
      return chargedAt(t);
    case 'strike':
      return t >= FEEL.travel ? advance(t, FEEL.travel, 'open') : { ...s, t };
    case 'open':
      return t >= FEEL.sealPause ? advance(t, FEEL.sealPause, 'entering') : { ...s, t };
    case 'entering':
      return t >= FEEL.enter ? { phase: 'void', charge: 0, t: t - FEEL.enter } : { ...s, t };
    default:
      return { ...s, t };
  }
}

const part = (v) => Math.min(1, Math.max(0, v));

// 0..1 through the flight, counted from the moment the fingers fly open.
export const flight = (s) => (s.phase === 'strike' ? part(s.t / FEEL.travel) : 0);

// 0 = the hand at the mouth of the corridor, 1 = standing before the gate.
export function journey(s) {
  if (s.phase === 'open' || s.phase === 'entering' || s.phase === 'void') return 1;
  const k = flight(s);
  // Reach the clearing early enough to see the seal before the hit.
  return 1 - (1 - k) ** 4 * (1 + 3.55 * k);
}

// 0 = before the gate, 1 = through it.
export const crossing = (s) => (s.phase === 'void' ? 1 : s.phase === 'entering' ? part(s.t / FEEL.enter) : 0);

// The projectile leaves at its held diameter. Perspective takes over
// only after the hands have opened and the camera is in motion.
export function flightRadius(charge, aspect, k) {
  const start = orbRadius(charge) * Math.min(1, aspect / 1.06);
  const far = .126 * Math.min(1, aspect * 1.55);
  const t = part((k - .075) / .43);
  return start + (far - start) * t * t * (3 - 2*t);
}
