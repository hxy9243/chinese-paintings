import { sunDirection } from "../src/sunShadows";
import { createBoatWakes } from "../src/boatWakes";
import { BOATS } from "../src/passageLayout";
import { boatPose } from "../src/boatNavigation";
import { wakeTracks } from "../src/silverWater";
import { expect, it } from "vitest";
import { ART_STYLES, currentArtStyleUniforms, getSceneArtStyle, setSceneArtStyle } from "../src/scenePalette";
import { paintMaterial } from "../src/paintMaterial";

it("enables daylight only for Silver River, including materials created before switching", () => {
  const previous = getSceneArtStyle();
  const materials = [
    paintMaterial(0xcfbd8e, false, false, true),
    paintMaterial(0x786746),
    paintMaterial(0x686352),
    paintMaterial(0x756f5d),
    paintMaterial(0x626047, false, false, false, "leaf"),
    paintMaterial(0xb4926c, false, true),
  ];
  try {
    expect(ART_STYLES["silver-river"].zh).toBe("波光");
    expect(materials.map(m => m.uniforms.surfaceKind.value)).toEqual([4, 1, 6, 7, 3, 0]);
    for (const spec of Object.values(ART_STYLES)) {
      setSceneArtStyle("silver-river");
      for (const m of materials) expect(m.uniforms.silverRiver.value).toBe(1);
      setSceneArtStyle(spec.id);
      expect(currentArtStyleUniforms.silverRiver.value).toBe(spec.id === "silver-river" ? 1 : 0);
      expect(currentArtStyleUniforms.styleFinish.value.toArray()).toEqual(spec.finishParams);
    }
  } finally {
    setSceneArtStyle(previous);
    materials.forEach(m => m.dispose());
  }
});

it("uses the same daylight for the shadow camera and the reflective materials", () => {
  const previous = getSceneArtStyle();
  const roof = paintMaterial(0x756f5d);
  const river = paintMaterial(0xcfbd8e, true, false, true);
  try {
    setSceneArtStyle("jiehua-ink");
    const old = sunDirection.clone();
    setSceneArtStyle("silver-river");
    expect(river.uniforms.sunDir.value).toBe(sunDirection);
    expect(roof.uniforms.sunDir.value).toBe(sunDirection);
    expect(sunDirection.y).toBeGreaterThan(.5);
    expect(sunDirection.z).toBeLessThan(0);
    setSceneArtStyle("jiehua-ink");
    expect(sunDirection.equals(old)).toBe(true);
  } finally {
    setSceneArtStyle(previous);
    roof.dispose();
    river.dispose();
  }
});

it("replaces wake ribbons with seekable stern tracks only for boats under way", () => {
  const previous = getSceneArtStyle();
  const wakes = createBoatWakes();
  try {
    setSceneArtStyle("silver-river");
    wakes.update(14);
    expect(wakes.mesh.visible).toBe(false);
    expect(wakeTracks).toHaveLength(BOATS.length);
    const snapshot = wakeTracks.map(v => v.clone());
    snapshot.forEach((v, i) => {
      const pose = boatPose(i, 14);
      expect(v.z).toBeCloseTo(BOATS[i].width / 2);
      expect(v.w).toBeGreaterThan(0);
      expect(v.x * Math.cos(pose.angle) + v.y * Math.sin(pose.angle)).toBeGreaterThan(0);
    });
    wakes.update(90);
    expect(wakeTracks).not.toEqual(snapshot);
    wakes.update(14);
    expect(wakeTracks).toEqual(snapshot);
    setSceneArtStyle("jiehua-ink");
    wakes.update(14);
    expect(wakes.mesh.visible).toBe(true);
  } finally {
    setSceneArtStyle(previous);
    wakes.mesh.geometry.dispose();
    wakes.mesh.material.dispose();
  }
}, 30000);
