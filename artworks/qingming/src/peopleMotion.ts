// Seeded schedules vary by person and visit, while remaining repeatable for tests.
export function randomUnit(seed: number, step: number) {
  const n = Math.sin(seed * 127.1 + step * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
export function activityClock(person: number, time: number, seed = 0) {
  const id = person + seed * 101,
    offset = randomUnit(id, 4) * 18,
    t = time + offset;
  const cycle = Math.floor(t / 18),
    local = t - cycle * 18,
    pause = 1.2 + randomUnit(id, cycle + 11) * 2;
  const currentProgress =
    cycle * 18 + (Math.max(0, local - pause) * 18) / (18 - pause);
  const pause0 = 1.2 + randomUnit(id, 11) * 2;
  const baseProgress = (Math.max(0, offset - pause0) * 18) / (18 - pause0);
  return {
    progress: currentProgress - baseProgress,
    moving: local > pause,
  };
}
const smoothTurn = (x: number) => {
  const v = Math.min(1, Math.max(0, x));
  return v * v * (3 - 2 * v);
};
export function wander(person: number, time: number, radius: number, seed = 0) {
  const id = person + seed * 101,
    clock = time + randomUnit(id, 3) * 8,
    cycle = Math.floor(clock / 8),
    local = clock - cycle * 8;
  const target = (step: number) => {
    const a = randomUnit(id, step * 2 + 31) * Math.PI * 2,
      r = radius * (0.35 + 0.65 * randomUnit(id, step * 2 + 32));
    return { s: Math.cos(a) * r, d: Math.sin(a) * r };
  };
  const from = target(cycle),
    to = target(cycle + 1),
    ds = to.s - from.s,
    dd = to.d - from.d,
    distance = Math.hypot(ds, dd),
    duration = 0.46 + distance / 0.28,
    start = 1.8 + randomUnit(id, cycle + 9) * 2.35,
    t = Math.min(1, Math.max(0, (local - start) / duration)),
    blend = t * t * (3 - 2 * t);
  return {
    s: from.s + ds * blend,
    d: from.d + dd * blend,
    angle: Math.atan2(dd, ds),
    moving: t > 0 && t < 1,
    stride: blend * Math.max(1, Math.round(distance / 0.19)) * Math.PI,
    pivot:
      smoothTurn((local - start + 0.5) / 0.5) -
      smoothTurn((local - start - duration) / 0.56),
    browse:
      smoothTurn((local - 0.12) / 0.8) *
      (1 - smoothTurn((local - start + 0.86) / 0.7)),
    stepWeight: Math.min(1, distance / 0.15) * Math.sin(Math.PI * t) ** 0.4,
  };
}
export function idleMotion(person: number, time: number, seed = 0) {
  const phase = randomUnit(person + seed * 101, 17) * Math.PI * 2;
  return {
    lean: Math.sin(time * 0.9 + phase) * 0.025,
    breath: (1 + Math.sin(time * 1.7 + phase)) * 0.003,
    look: Math.sin(time * 0.37 + phase) * 0.14,
  };
}

// Poses are analytic in absolute scene time: a missed frame must not slow life.
export function advanceSceneTime(
  current: number,
  elapsedSeconds: number,
  paused: boolean,
) {
  return paused ? current : current + Math.max(0, elapsedSeconds);
}
