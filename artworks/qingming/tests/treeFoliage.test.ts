import { expect, it, vi } from "vitest";
import * as THREE from "three";
import * as assets from "../src/referenceTrees";

it("retains the fine deciduous shoot canopy at every detail level", async () => {
  const { createBridgeStudy } = await import("../src/bridgeStudy");
  const { FEATURE_TREES, NATURE } = await import("../src/passageLife");
  const original = assets.buildScrollTree;
  const crowns: { form: string; seed: number; detail: number; vertices: number; bare: boolean }[] = [];
  // Inspect actual factory output before static batching merges individual trees.
  const spy = vi.spyOn(assets, "buildScrollTree").mockImplementation((...args) => {
    const tree = original(...args);
    let vertices = 0;
    tree.traverse((n) => {
      if (n.name === "fine-pollard-shoots" && n instanceof THREE.LineSegments)
        vertices += n.geometry.getAttribute("position").count;
    });
    crowns.push({ form: args[0], seed: args[1], detail: args[2] ?? 2, vertices, bare: !args[4] });
    return tree;
  });
  let study: ReturnType<typeof createBridgeStudy> | undefined;
  try {
    study = createBridgeStudy(9243);
    const camera = new THREE.OrthographicCamera(-120, 120, 120, -120, 0.1, 500);
    camera.position.set(0, 150, 0);
    camera.lookAt(0, 0, 0);
    study.update(0, camera, 800, false);
    const planted = FEATURE_TREES.length + NATURE.filter((n) => !["reed", "rock"].includes(n.kind)).length;
    for (const detail of [0, 1, 2]) {
      const level = crowns.filter((c) => c.detail === detail);
      // The 26 gate and moat trees have one fixed mesh at level 1.
      const gateCount = detail === 1 ? 26 : 0;
      expect(level).toHaveLength(planted + gateCount);
      expect(
        level.filter((c) => c.vertices === 0),
        `Bare crowns at detail ${detail}`,
      ).toEqual([]);
    }
  } finally {
    spy.mockRestore();
    study?.group.traverse((n) => {
      if (n instanceof THREE.Mesh || n instanceof THREE.Line) n.geometry.dispose();
    });
  }
});

it("keeps full fan architecture and pointed leaves through all tree detail levels", () => {
  for (const form of ["spreading", "pollard", "sapling"] as const) {
    let primaryCount: number | undefined;
    for (const detail of [0, 1, 2] as const) {
      const tree = assets.buildScrollTree(form, 28.61, detail, form === "spreading", false);
      if (primaryCount === undefined) primaryCount = tree.userData.shootCount;
      expect(tree.userData.shootCount).toBe(primaryCount);
      if (form !== "sapling") expect(primaryCount).toBe(29);
      expect(tree.userData.leafCount).toBeGreaterThan(400);
      let leafVertices = 0;
      tree.traverse((n) => {
        if (!(n instanceof THREE.Mesh || n instanceof THREE.Line)) return;
        const position = n.geometry.getAttribute("position");
        expect(position.count, n.name).toBeGreaterThan(0);
        let finite = true;
        for (let i = 0; i < position.array.length; i++)
          if (!Number.isFinite(position.array[i])) finite = false;
        expect(finite, n.name).toBe(true);
        n.geometry.computeBoundingSphere();
        expect(Number.isFinite(n.geometry.boundingSphere!.radius), n.name).toBe(true);
        if (n.name === "pointed-fan-leaf-strokes") leafVertices += position.count;
      });
      expect(leafVertices).toBeGreaterThan(2000);
      const bounds = new THREE.Box3().setFromObject(tree);
      expect(bounds.max.y - bounds.min.y).toBeGreaterThan(2.5);
      expect(bounds.max.x - bounds.min.x).toBeGreaterThan(1.5);
      expect(bounds.max.z - bounds.min.z).toBeGreaterThan(1.5);
      tree.traverse((n) => {
        if (n instanceof THREE.Mesh || n instanceof THREE.Line) n.geometry.dispose();
      });
    }
  }
});

it("keeps the new garden trees on land and clear of the eaves and traffic", async () => {
  const { COURTYARD_TREES } = await import("../src/courtyardTrees");
  const { FEATURE_TREES } = await import("../src/passageLife");
  const { roofClear, dryDisc, trafficClear, STATIC_OBSTACLES } = await import("../src/passageSpace");
  const { offStreet } = await import("../src/streetRoutes");
  expect(COURTYARD_TREES.length).toBeGreaterThan(30);
  for (const tree of COURTYARD_TREES) {
    expect(FEATURE_TREES, tree.id).toContain(tree);
    const radius = tree.size * 0.44;
    expect(dryDisc(tree, radius), tree.id).toBe(true);
    expect(roofClear(tree, tree.size * 1.26), tree.id).toBe(true);
    expect(trafficClear(tree, radius) && offStreet(tree, radius), tree.id).toBe(true);
    expect(STATIC_OBSTACLES.some((o) => o.kind === "garden-tree" && o.s === tree.s && o.d === tree.d)).toBe(
      true,
    );
  }
});

it("keeps the spring pigments and anchored leaf tips at every detail level", () => {
  for (const crown of ["elm", "willow", "blossom", "fan"] as const) {
    for (const detail of [0, 1, 2] as const) {
      const tree = assets.buildScrollTree("sapling", -7.8, detail, false, true, crown);
      const leaves = tree.getObjectByName("pointed-fan-leaf-strokes") as THREE.Mesh;
      const data = leaves.geometry.getAttribute("leafData");
      expect(data.count).toBe(leaves.geometry.getAttribute("position").count);
      let petals = 0,
        anchored = 0,
        free = 0;
      for (let i = 0; i < data.count; i++) {
        if (data.getY(i) > 0) petals++;
        if (data.getZ(i) === 0) anchored++;
        if (data.getZ(i) === 1) free++;
      }
      expect(petals > 0).toBe(crown === "blossom");
      expect(anchored).toBeGreaterThan(0);
      expect(free).toBe(anchored);
      tree.traverse((n) => {
        if (n instanceof THREE.Mesh || n instanceof THREE.Line) n.geometry.dispose();
      });
    }
  }
});
