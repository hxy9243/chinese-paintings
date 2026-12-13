import { expect, it } from "vitest";
import * as THREE from "three";
import { buildGateTower, GATE } from "../src/westGate";
import { paintingEdgeAlpha } from "../src/paintingBoundary";
import { SCROLL_STOPS } from "../src/scrollLayout";
import { streetRoutes, routeSample } from "../src/streetRoutes";

it("leaves an open, lintelled passage through the city wall", () => {
  const tower = buildGateTower();
  tower.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(
    new THREE.Vector3(6, 1, 0),
    new THREE.Vector3(-1, 0, 0),
    0,
    12,
  );
  const meshes: THREE.Mesh[] = [];
  tower.traverse((n) => {
    if (n instanceof THREE.Mesh) meshes.push(n);
  });
  const hits = (z: number, y: number) => {
    ray.ray.origin.set(6, y, z);
    return ray.intersectObjects(meshes, false).length;
  };
  for (const z of [-1.5, 0, 1.5]) expect(hits(z, 1.5)).toBe(0);
  expect(hits(0, GATE.clearHeight + 0.3)).toBeGreaterThan(0);
  expect(hits(GATE.clearWidth / 2 + 0.5, 1)).toBeGreaterThan(0);
  for (const m of meshes) m.geometry.dispose();
});
it("carries the gate roads across the timber bridge before they fade out", () => {
  const routes = streetRoutes();
  for (const i of [0, 2, 3]) {
    for (const s of [GATE.s, GATE.moat]) {
      const crossing = routes[i].samples.filter((p) => Math.abs(p.s - s) < 0.1);
      expect(crossing.length).toBeGreaterThan(0);
      for (const p of crossing)
        expect(Math.abs(p.d + p.c - GATE.d) + p.spread).toBeLessThan(1.4);
    }
    const p = routeSample(routes[i], i === 0 ? 0 : routes[i].polyLength);
    expect(paintingEdgeAlpha(p.s, p.d)).toBe(0);
  }
  expect(SCROLL_STOPS.filter((s) => s.reference === "gate")).toHaveLength(3);
});
