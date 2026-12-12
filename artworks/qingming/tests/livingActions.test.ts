import { expect, it } from "vitest";
import * as THREE from "three";
import { createBridgeStudy } from "../src/bridgeStudy";
import { randomUnit } from "../src/peopleMotion";
import { bridgeActivity } from "../src/bridgeActivity";
import { BRIDGE_SHOPS, bridgeStation } from "../src/passageLayout";
import { shopperPose, SHOP_VISITORS } from "../src/passageLife";

it("keeps all ten inspections within a cup radius of the buyer's fingertips", () => {
  const scene = createBridgeStudy(9243),
    people: THREE.Object3D[] = [];
  scene.group.traverse((o) => {
    if (o.name === "bridge-observer") people.push(o);
  });
  const tested = new Set<number>();
  for (let t = 0; t < 14; t += 0.4) {
    scene.update(t);
    for (const [i, seller] of people.entries()) {
      if (seller.userData.activity !== "vendor") continue;
      const phase = bridgeActivity(i, t, 9243).phase;
      if (phase < 0.49 || phase > 0.59) continue;
      const buyer = people[i + 2];
      const mid = (bridgeStation(i) + bridgeStation(i + 2)) * 0.5;
      expect(
        BRIDGE_SHOPS.some(
          (s) => s.side === (i % 2 ? 1 : -1) && Math.abs(s.x - mid) < 0.001,
        ),
      ).toBe(true);
      const cup = seller
        .getObjectByName("held-cup")!
        .localToWorld(new THREE.Vector3(0, 0.02, 0));
      const palm = buyer
        .getObjectByName("left-forearm")!
        .localToWorld(
          buyer.userData.figureType === "merchant"
            ? new THREE.Vector3(0.009, -0.026, 0.119)
            : new THREE.Vector3(-0.013, -0.095, 0.044),
        );
      expect(palm.distanceTo(cup)).toBeLessThan(0.055);
      tested.add(i);
    }
  }
  expect(tested.size).toBe(10);
  scene.group.traverse((n) => {
    if (n instanceof THREE.Mesh || n instanceof THREE.Line)
      n.geometry.dispose();
  });
});

it("takes short steps and leaves time for shoppers to inspect the goods", () => {
  for (let i = 0; i < SHOP_VISITORS.length; i++) {
    // Align the window to the individual visitor's clock so two adjacent
    // walks don't fall within a single sample.
    const start = 8 * (1 - randomUnit(i + 300 + 9243 * 101, 3));
    const samples = Array.from({ length: 80 }, (_, k) =>
      shopperPose(i, start + k * 0.1, 9243),
    );
    const moving = samples.filter((s) => s.moving);
    expect(moving.length).toBeGreaterThan(2);
    expect(moving.length).toBeLessThan(20);
    expect(samples.some((s) => s.browse > 0.8 && !s.moving)).toBe(true);
  }
});
