import * as T from "three";
import { it, expect } from "vitest";
import { buildFigure } from "../src/figures";
import { FIGURE_TYPES } from "../src/figureTypes";

it("keeps cloth on both sides of each elbow and suspends loads from the wrist", () => {
  for (const detail of [0, 1, 2] as const) {
    for (const [index, role] of FIGURE_TYPES.entries()) {
      const fig = buildFigure(new T.Group(), index, true, detail, () => {});
      for (const side of ["left", "right"]) {
        const upper = fig.getObjectByName(side + "-arm")!;
        const fore = upper.getObjectByName(side + "-forearm")!;
        const shoulder = upper.getObjectByName("draped-shoulder")!;
        const sleeve = fore.getObjectByName("turned-cuff")!;
        for (const angle of [0, -0.65, -1.13]) {
          fore.rotation.x = angle;
          fig.updateMatrixWorld(true);
          const a = new T.Box3().setFromObject(shoulder);
          const b = new T.Box3().setFromObject(sleeve);
          expect(a.intersectsBox(b)).toBe(true);
          expect(a.getSize(new T.Vector3()).length()).toBeLessThan(0.31);
        }
        if (
          side === "right" &&
          (role.load === "staff" || (role.load === "basket" && detail > 0))
        ) {
          const prop = fore.children.at(-1)!;
          expect(fore.children.length).toBe(2);
          const before = prop.getWorldPosition(new T.Vector3());
          fore.rotation.x = 0;
          expect(
            before.distanceTo(prop.getWorldPosition(new T.Vector3())),
          ).toBeGreaterThan(0.03);
        }
      }
    }
  }
});
