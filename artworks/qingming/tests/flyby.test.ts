import { boatPose } from "../src/boatNavigation";
import { it, expect } from "vitest";
import {
  flybyPose,
  tourDuration,
  tours,
  tourStart,
  type TourId,
} from "../src/flyby";
it("visits the market, bridge landing and low upstream view before revealing the whole district", () => {
  expect(flybyPose(0, 16 / 9).s).toBe(-37.8);
  expect(flybyPose(5, 16 / 9).yaw).toBe(35);
  expect(flybyPose(11, 16 / 9).yaw).toBe(-79);
  for (const aspect of [0.49, 1, 16 / 9, 2.5]) {
    let width = 0;
    for (let f = 18 * 24; f <= tourDuration * 24; f++) {
      const p = flybyPose(f / 24, aspect);
      expect(p.width).toBeGreaterThanOrEqual(width - 1e-7);
      width = p.width;
    }
    expect(width).toBeGreaterThanOrEqual(154.99);
    expect(flybyPose(34, aspect)).toEqual(flybyPose(39, aspect));
    expect(flybyPose(39, aspect)).toMatchObject({
      yaw: 30,
      elevation: 30,
      s: -30,
    });
  }
});

it("keeps the boat in frame while seeking to any part of the tracking shots", () => {
  for (const [id, boat, from, to] of [
    ["passage", 3, 24, 36],
    ["boat", 0, 0, 27],
  ] as const) {
    for (let step = 0; step < 120; step++) {
      const t = from + (((step * 13) % 120) / 120) * (to - from);
      const hull = boatPose(boat, tourStart + t);
      const view = flybyPose(t, 16 / 9, id);
      expect(Math.hypot(hull.s - view.s, hull.d - view.depth)).toBeLessThan(
        view.width * 0.11,
      );
    }
  }
});

it("holds the entire passage for five seconds in portrait and landscape", () => {
  for (const aspect of [0.48, 16 / 9, 2.1]) {
    const still = flybyPose(51, aspect, "passage");
    expect(still.width).toBeGreaterThanOrEqual(155);
    expect(still.elevation).toBe(30);
    expect(flybyPose(tours.passage.duration, aspect, "passage")).toEqual(still);
  }
});

it("keeps a valid camera for the full duration of each route", () => {
  for (const id of Object.keys(tours) as TourId[]) {
    const { duration, hold } = tours[id];
    for (let t = 0; t <= duration; t += 0.25) {
      const view = flybyPose(t, 0.5, id);
      expect(Object.values(view).every(Number.isFinite)).toBe(true);
      expect(view.width).toBeGreaterThan(0);
    }
    expect(flybyPose(duration, 1, id)).toEqual(
      flybyPose(duration - hold, 1, id),
    );
    expect(flybyPose(duration, 1, id)).not.toEqual(
      flybyPose(duration - hold - 1, 1, id),
    );
  }
});
