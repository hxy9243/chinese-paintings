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
