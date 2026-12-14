import { expect, it } from "vitest";
import { buildReferenceCoveredCart } from "../src/referenceStreetObjects";

it("keeps the two rims rolling on the ground as the ox shifts its weight", () => {
  const rig = buildReferenceCoveredCart(63);
  const wheels = rig.children.filter(
    (part) => part.name === "spoked-cart-wheel",
  );
  const cart = rig.getObjectByName("woven-covered-cart")!;
  expect(wheels).toHaveLength(2);
  const baseX = wheels[0].position.x;
  const baseY = wheels[0].position.y;
  for (let i = 0; i < 80; i++) {
    rig.pose(i * 0.25);
    for (const wheel of wheels) {
      expect(wheel.position.y).toBe(baseY);
      expect(wheel.position.x).toBe(cart.position.x);
      expect(wheel.position.x - baseX).toBeCloseTo(-wheel.rotation.z * 0.4);
      expect(Math.abs(wheel.position.x - baseX)).toBeLessThan(0.13);
    }
  }
});

it("offsets idle motions by ox and reproduces a pose exactly on seek", () => {
  const a = buildReferenceCoveredCart(0),
    b = buildReferenceCoveredCart(1);
  const sample = (cart: typeof a, t: number) => {
    cart.pose(t);
    return ["ox-head", "ox-tail", "spoked-cart-wheel"].map((name) =>
      cart.getObjectByName(name)!.quaternion.toArray(),
    );
  };
  const start = sample(a, 1);
  const next = sample(a, 5);
  const other = sample(b, 1);
  for (let i = 0; i < start.length; i++) {
    expect(next[i]).not.toEqual(start[i]);
    expect(other[i]).not.toEqual(start[i]);
  }
  expect(sample(a, 1)).toEqual(start);
});
