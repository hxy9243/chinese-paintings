import { boatPose } from "./boatNavigation";

export const tours = {
  axis: {
    en: "Bridge to city gate",
    zh: "过虹桥，沿街入城",
    duration: 50,
    hold: 0,
  },
  river: { en: "River & street life", zh: "舟行市井", duration: 58, hold: 5 },
  passage: {
    en: "Gate to Rainbow Bridge",
    zh: "城楼至虹桥",
    duration: 56,
    hold: 5,
  },
  market: { en: "Through the market", zh: "城门街市", duration: 25, hold: 0 },
  boat: { en: "Follow a boat", zh: "随舟入画", duration: 27, hold: 0 },
  classic: { en: "Rainbow Bridge", zh: "虹桥揽胜", duration: 39, hold: 5 },
} as const;
export type TourId = keyof typeof tours;
export const tourDuration = tours.classic.duration;
export const tourStart = 11;

// Scroll coordinates and an orthographic field width in scene units.
// On a tracking shot the first two coordinates are offsets from the hull.
type Pose = [
  s: number,
  depth: number,
  height: number,
  width: number,
  yaw: number,
  elevation: number,
];
type Shot = [end: number, from: Pose, to: Pose, mode?: number | "reveal"];
const classic: Shot[] = [
  [5, [-37.8, 7.4, 1.05, 18, -17, 44], [-33, 5, 1, 21, -6, 41]],
  [11, [8.7, 6, 1.25, 13.5, 35, 29], [8, 2.3, 1.65, 15, 51, 34]],
  [18, [6.8, -0.4, 1.6, 20, -79, 17], [8, -1.3, 1.4, 23, -56, 24]],
  [34, [7.7, 0, 1.35, 23, 12, 48], [-30, 0, 1.15, 155, 30, 30], "reveal"],
];
// The unbroken flight looks along the bridge, banks into the road on the
// near shore and traces its dogleg west. Keep angles unwrapped at the turn.
const avenue: [number, Pose][] = [
  [0, [9, -11, 1.6, 17, 180, 32]],
  [5, [9, -2, 2.47, 12.5, 176, 34]],
  [9, [9, 5, 1.45, 14, 149, 38]],
  [12, [7.3, 11.8, 1.14, 18, 116, 44]],
  [16, [-2, 12.6, 1.14, 19, 89, 39]],
  [21, [-15.8, 12.45, 1.16, 19, 69, 41]],
  [24, [-21, 8.5, 1.1, 18, 76, 39]],
  [30, [-36, 7.8, 1.05, 16, 97, 35]],
  [37, [-55, 7.8, 1.1, 19, 76, 35]],
  [43, [-71, 7.8, 1.6, 20, 75, 30]],
  [48, [-84, 7.8, 3.4, 24, 88, 24]],
  [50, [-86, 7.8, 4.6, 29, 90, 22]],
];
// Time-weighted cubic tangents keep the same velocity on either side of
// a waypoint. A flat tangent preserves a constant axis and limits overshoot.
function avenuePose(time: number): Pose {
  const i = Math.max(
    1,
    avenue.findIndex(([end]) => time <= end),
  );
  const [from, a] = avenue[i - 1],
    [to, b] = avenue[i];
  const dt = to - from,
    u = (time - from) / dt;
  const speed = (i: number, k: number) => {
    if (i === 0 || i === avenue.length - 1) return 0;
    const [t, x] = avenue[i],
      [prev, y] = avenue[i - 1],
      [next, z] = avenue[i + 1];
    const v = (x[k] - y[k]) / (t - prev),
      w = (z[k] - x[k]) / (next - t);
    return v * w <= 0 ? 0 : (2 * v * w) / (v + w);
  };
  return a.map(
    (value, k) =>
      value +
      (b[k] - value) * u * u * (3 - 2 * u) +
      dt * u * (1 - u) * ((1 - u) * speed(i - 1, k) - u * speed(i, k)),
  ) as Pose;
}
const paths: Record<Exclude<TourId, "axis">, Shot[]> = {
  river: [
    [10, [4.2, 0.45, 1.71, 16.4, -90, 13], [3.3, 0.58, 1.82, 14, -90, 15], 3],
    [16, [9, -2.2, 2.47, 8.5, 142, 28], [9, 2.4, 2.32, 8.1, 121, 32]],
    [22, [8.6, 6, 1.22, 8.4, 24, 32], [7.5, 9.8, 0.87, 7.4, 46, 31]],
    [33, [-29.1, 8.3, 1.1, 19, 46, 43], [-43, 7.8, 1.04, 15, 108, 34]],
    [39, [-37.5, 7.3, 0.89, 8.4, 36, 40], [-40.6, 6.65, 0.87, 7.2, 9, 40]],
    [45, [-76.8, 7.8, 1.85, 17, 90, 28], [-85.7, 7.8, 3.51, 24, 78, 27]],
    [53, [-85.7, 7.8, 3.51, 24, 78, 27], [-30, 0, 1.15, 155, 30, 30], "reveal"],
  ],
  classic,
  passage: [
    [8, [-84.4, 7.8, 4.45, 38, 46, 32], [-86, 7.8, 2.64, 19, 77, 24]],
    [16, [-86, 7.8, 2.64, 19, 77, 24], [-68.5, 7.8, 1.05, 18, 57, 37]],
    [24, [-43.5, 7.8, 1.05, 18, -30, 43], [-28, 8.1, 1.15, 21, -52, 37]],
    [36, [1.5, 0.14, 1.35, 16, -66, 23], [0.32, 0.2, 1.03, 11.8, -39, 31], 3],
    [42, [8.7, 5.8, 1.3, 13.5, 32, 31], [8, 0, 1.55, 18, 47, 38]],
    [51, [8, 0, 1.55, 18, 47, 38], [-30, 0, 1.15, 155, 30, 30], "reveal"],
  ],
  market: [
    [8, [-87, 7.8, 2.3, 13, 84, 14], [-79, 7.8, 2.7, 24, 63, 28]],
    [17, [-73, 7.8, 1.3, 20, -32, 37], [-57.8, 7.8, 1.3, 15, -14, 43]],
    [25, [-36, 2.5, 1.2, 16, -19, 38], [-35.5, 9.3, 1.3, 21, 11, 45]],
  ],
  boat: [
    [13, [0.7, 0, 1.15, 18, -75, 19], [0.7, 0, 1, 14, -33, 30], 0],
    [27, [0.7, 0, 1, 14, -33, 30], [0, 0.4, 1.7, 27, 12, 46], 0],
  ],
};
export function flybyPose(
  time: number,
  aspect: number,
  route: TourId = "classic",
) {
  if (route === "axis") {
    const [s, depth, height, width, yaw, elevation] = avenuePose(
      Math.min(tours.axis.duration, Math.max(0, time)),
    );
    return {
      s,
      depth,
      height,
      width:
        width *
        Math.pow(Math.min(1, (aspect * 9) / 16), 0.4) *
        Math.max(1, (aspect * 9) / 16),
      yaw,
      elevation,
    };
  }
  const shots = paths[route];
  const index = shots.findIndex((shot) => time < shot[0]);
  const i = index < 0 ? shots.length - 1 : index;
  const [end, a, b, mode] = shots[i];
  const start = i ? shots[i - 1][0] : 0;
  const r = Math.min(1, Math.max(0, (time - start) / (end - start)));
  const smooth = r * r * (3 - 2 * r);
  const wide = mode === "reveal";
  const k = wide
    ? 0.7 * r * r * r * (10 + r * (6 * r - 15)) + 0.3 * smooth
    : 0.44 * r + 0.56 * smooth;
  const at = (i: number, u = k) => (u === 1 ? b[i] : a[i] + (b[i] - a[i]) * u);
  const width = a[3] * Math.pow(b[3] / a[3], k);
  const crop = Math.pow(
    Math.min(1, (aspect * 9) / 16),
    0.4 * (wide ? 1 - k : 1),
  );
  const boat =
    typeof mode === "number" ? boatPose(mode, tourStart + time) : null;
  return {
    s: at(0, wide ? k * (0.44 + 0.56 * k) : k) + (boat?.s ?? 0),
    depth: at(1) + (boat?.d ?? 0),
    height: at(2),
    width: width * crop * Math.max(1, (aspect * 9) / 16),
    yaw: at(4),
    elevation: at(5),
  };
}
