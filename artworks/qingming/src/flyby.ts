import { boatPose } from "./boatNavigation";

export const tours = {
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
const paths: Record<TourId, Shot[]> = {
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
