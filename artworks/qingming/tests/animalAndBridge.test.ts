import * as T from "three";
import { expect, it } from "vitest";
import { buildRoadAnimal } from "../src/roadAnimals";
import { createBridgeStudy } from "../src/bridgeStudy";
import { palm } from "../src/livingActions";
import { BRIDGE, bridgeHeight, bridgePoint } from "../src/passageLayout";
import { scrollPoint } from "../src/scrollLayout";

it("plants hooves through the stance and gives each foot its own lift", () => {
  for (const kind of ["donkey-cart", "ox-cart", "riding-horse"]) {
    const { root, pose } = buildRoadAnimal(new T.Group(), kind, 0);
    const feet: T.Object3D[] = [];
    root.traverse((o) => {
      if (o.name === "hoof") feet.push(o);
    });
    expect(feet.length).toBe(4);
    const peaks: number[] = [];
    for (const foot of feet) {
      const soles = Array.from({ length: 100 }, (_, i) => {
        const d = (0.87 * i) / 100;
        pose(d, i * 0.01, true);
        const v = foot.localToWorld(new T.Vector3(0, -0.086, 0));
        return { x: v.x / root.scale.x + d, y: v.y };
      });
      const ys = soles.map((s) => s.y);
      expect(Math.min(...ys)).toBeGreaterThan(-0.0001);
      expect(Math.max(...ys)).toBeGreaterThan(0.09);
      peaks.push(ys.indexOf(Math.max(...ys)));
      const planted = soles.filter((s) => s.y < 0.0001);
      expect(planted.length).toBeGreaterThan(58);
      for (let i = 1; i < soles.length; i++) {
        const a = soles[i - 1],
          b = soles[i];
        if (a.y < 0.0001 && b.y < 0.0001)
          expect(Math.abs(a.x - b.x)).toBeLessThan(0.0001);
      }
    }
    expect(new Set(peaks).size).toBe(4);
  }
});
it("keeps the porter on both handles and closes the deck all the way to the approaches", () => {
  const study = createBridgeStudy(9243);
  const cart = study.group.children.find(
    (n) => n.userData.trafficKind === "handcart",
  )!;
  const driver = cart.getObjectByName("cart-driver")! as T.Group;
  try {
    for (let t = 0; t < 4; t += 0.25) {
      study.update(t);
      for (const right of [false, true]) {
        const joint =
          driver.userData.bones[right ? "right-forearm" : "left-forearm"];
        const grip = cart.worldToLocal(
          joint.localToWorld(palm({ group: driver }, right)),
        );
        expect(
          grip.distanceTo(new T.Vector3(0.915, 0.982, right ? -0.277 : 0.277)),
        ).toBeLessThan(0.001);
      }
    }
    study.group.updateMatrixWorld(true);
    const boards = study.group.children.filter(
      (o) =>
        o instanceof T.Mesh &&
        o.material.uniforms.pigment?.value.getHex() === 0x9f814f,
    );
    const ray = new T.Raycaster();
    for (let k = 0; k <= 64; k++) {
      const x = BRIDGE.length * (k / 64 - 0.5);
      const p = bridgePoint(x, 0),
        v = scrollPoint(p.s, p.d);
      v.y = bridgeHeight(x) + 0.047;
      ray.set(v, new T.Vector3(0, -1, 0));
      const hit = ray.intersectObjects(boards, false)[0];
      expect(hit, "plank joint " + k).toBeDefined();
      expect(hit.distance).toBeLessThan(0.056);
    }
  } finally {
    study.group.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Line) o.geometry.dispose();
    });
  }
}, 60000);
