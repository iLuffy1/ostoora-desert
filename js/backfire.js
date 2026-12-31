// When does the exhaust bang? Fuel left in the pipe lights up on a lifted throttle, on the rev limiter and on a hard shift. Shared by the road car and the dyno.
export function createBackfire(rnd = Math.random) {
  let last = 0, heat = 0, left = 0, wait = 0, cutOn = false, shOn = false;
  // amount 0..1 from the tune; emits a strength 0..1 for each bang
  return { update(dt, s, amount, emit) { heat += ((s.throttle > .6 && s.rpm > 2400 ? 1 : 0) - heat) * dt * 1.6; const dropped = last > .35 && s.throttle < .2;
      if (dropped && heat > .12 && s.rpm > 2300 && amount > 0) { left = Math.max(left, Math.round((1.2 + (amount > .3 ? 2.5 : 0) + rnd() * 6 * amount) * Math.min(1, heat * 1.6) * Math.min(1.3, s.rpm / 4200) * (amount > .3 ? 1 : rnd() < amount * 2.4 ? .5 : 0))); wait = .05 + rnd() * .08; } if (s.throttle < last - .01 && s.throttle > .2) last = Math.max(last - dt * 3, s.throttle); else last = s.throttle < .2 ? 0 : Math.max(last, s.throttle);
      if (s.throttle > .3) left = 0; if (left > 0 && (wait -= dt) <= 0) { left--; wait = .045 + rnd() * rnd() * .30; emit((.30 + .70 * rnd()) * (.45 + .55 * amount)); }
      if (s.cut && !cutOn && heat > .3 && rnd() < amount * .62) emit((.4 + .6 * rnd()) * (.4 + .6 * amount)); cutOn = s.cut; if (s.shift && !shOn && heat > .3 && rnd() < amount * .85) emit((.45 + .5 * rnd()) * (.4 + .6 * amount)); shOn = s.shift; },
    reset() { last = heat = left = 0; } };
}
