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

it("crosses the deck and follows the main street to the gate without cuts", () => {
  const view = (t: number) => flybyPose(t, 16 / 9, "axis");
  expect(view(0).depth).toBeLessThan(-8);
  expect(view(5).s).toBeCloseTo(9);
  expect(view(12).depth).toBeGreaterThan(10);
  expect(view(30).s).toBeCloseTo(-36);
  expect(view(50)).toMatchObject({ s: -86, depth: 7.8, yaw: 90 });
  for (let i = 1; i <= 50 * 24; i++) {
    const a = view((i - 1) / 24),
      b = view(i / 24);
    expect(b.s).toBeLessThanOrEqual(a.s + 1e-8);
    expect(Math.hypot(a.s - b.s, a.depth - b.depth)).toBeLessThan(0.15);
    expect(Math.abs(a.yaw - b.yaw)).toBeLessThan(0.6);
    expect(Math.abs(a.width - b.width)).toBeLessThan(0.18);
  }
});
it("faces the arch from behind the boat and ends on a still panorama", () => {
  for (let t = 0; t < 10; t += 0.25) {
    const hull = boatPose(3, tourStart + t);
    const p = flybyPose(t, 16 / 9, "river");
    expect(p.yaw).toBe(-90);
    expect(p.s).toBeGreaterThan(hull.s);
    expect(Math.abs(p.depth - hull.d)).toBeLessThan(0.65);
  }
  expect(flybyPose(53, 16 / 9, "river")).toEqual(
    flybyPose(58, 16 / 9, "river"),
  );
});
