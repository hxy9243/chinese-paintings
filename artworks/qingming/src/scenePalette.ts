import { setSilverSun } from "./sunShadows";
import * as THREE from "three";
import {
  ART_STYLES,
  ART_STYLE_LIST,
  type ArtStyleId,
  type ArtStyleSpec,
} from "../../../packages/painting-kit/artStyles";

export { ART_STYLES, ART_STYLE_LIST, type ArtStyleId, type ArtStyleSpec };

export type ScenePalette = "silk" | "indigo-amber";
export const paletteAmount = { value: 0 };
export const paletteInk = {
  value: new THREE.Color().setRGB(0.095, 0.077, 0.05),
};
export const palettePaper = { value: new THREE.Vector3(0.78, 0.68, 0.46) };
export const PALETTES = {
  silk: { paper: 0xeee5cb, road: 0xab9068 },
  "indigo-amber": { paper: 0xf6ead1, road: 0xb4926c },
};

export const currentArtStyleUniforms = {
  silverRiver: { value: 0 },
  styleSurface: { value: new THREE.Vector4(0.85, 0.9, 0.15, 0.78) },
  styleFinish: { value: new THREE.Vector4(0.88, 0.18, 0.32, 0.72) },
  styleLineWeight: { value: 1.15 },
};

let current: ScenePalette = "silk";
let currentStyle: ArtStyleId = "jiehua-ink";

export function getScenePalette() {
  return current;
}
export function getSceneArtStyle(): ArtStyleId {
  return currentStyle;
}

export function setScenePalette(value: ScenePalette) {
  current = value;
  paletteAmount.value = value === "indigo-amber" ? 1 : 0;
  if (value === "silk") {
    paletteInk.value.setRGB(0.095, 0.077, 0.05);
    palettePaper.value.set(0.78, 0.68, 0.46);
  } else {
    paletteInk.value.set(0x282c2d);
    const c = new THREE.Color(0xf5eee3);
    palettePaper.value.set(c.r, c.g, c.b);
  }
}

export function setSceneArtStyle(styleId: ArtStyleId): ArtStyleSpec {
  const spec = ART_STYLES[styleId] ?? ART_STYLES["jiehua-ink"];
  currentStyle = spec.id;
  setSilverSun(spec.id === "silver-river");
  currentArtStyleUniforms.silverRiver.value = spec.id === "silver-river" ? 1 : 0;
  currentArtStyleUniforms.styleSurface.value.set(...spec.surfaceParams);
  currentArtStyleUniforms.styleFinish.value.set(...spec.finishParams);
  currentArtStyleUniforms.styleLineWeight.value = spec.lineWeight;
  paletteInk.value.setRGB(...spec.inkVec);
  palettePaper.value.set(...spec.paperVec);
  return spec;
}

// The palette ID remains compatible with saved preferences. Roofs in both
// palettes use unglazed blue-gray clay rather than saturated indigo.
// Pigments are assigned to existing material families.
// No screen-wide tint: roofs, water, timber, plaster and clothing stay distinct.
const indigo: Record<number, number> = {
  // Umbrellas in madder, indigo, oiled paper and azurite.
  0xc7b68d:0xd3a964,0xb49a71:0xb44931,0x967b5e:0x38636a,0x9d7964:0xab4f39,
  0x89927e:0x598873,0xd2c29d:0xe1be79,0x8b9691:0x477585,0xb1a07b:0xb07c43,
  0x9d8164:0xb8472e,0xb2a07a:0xdca453,0x87917c:0x487f69,0x8c938a:0x3c657a,
  0xb4a37f:0xe0b87c,0x927e6d:0x985045,0x626047:0x527360,0x77704c:0x92a351,
  0x786746: 0x535e60,
  0x8b7854: 0x676d68,
  0xcfbd8e: 0x488686,
  0xb09a6d: 0xc0b997,
  0x9f814f: 0xbc8749,
  0x917344: 0xab7547,
  0xb29b6b: 0xd2aa69,
  0x514a3b: 0x4c514d,
  0x5e513a: 0x555c56,
  0x655b45: 0x454e49,
  0xc8b486: 0xf0d6af,
  0xc7b991: 0xf2e6ce,
  0x858167: 0x649354,
  0xa49e7e: 0x97b176,
  0xb4a178: 0xdcc69e,
  0x9f895f: 0xc39457,
  0x625943: 0x4b514a,
  0xc8bb94: 0xcb7561,
  0xb8ad8c: 0xd7e4df,
  0x918866: 0xa79161,
  0x8d8e80: 0xcb7561,
  0xbfa17e: 0xd2ab86,
  0xcab28c: 0xe0bd97,
  0x49443a: 0x303443,
  0xc6b992: 0xf1dfbc,
  0x485554: 0x486e93,
  0x716053: 0xcb7561,
  0x65705c: 0x788f7e,
  0x5b5548: 0x424854,
  0xa08a5c: 0xbe995d,
  0xb09b70: 0xc4a26a,
};
export function indigoPigment(color: number) {
  return indigo[color] ?? color;
}

const silk: Record<number, number> = {
  0x786746: 0x66675f,
  0x8b7854: 0x838277,
  0x858167: 0x63834b,
  0xa49e7e: 0x96a56a,
  0xcfbd8e: 0xa2ad8b,
};
export function silkPigment(color: number) {
  return silk[color] ?? color;
}
