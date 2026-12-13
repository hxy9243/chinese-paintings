import * as THREE from "three";
export const SCROLL_HALF_LENGTH = 47;
export const SCROLL_HALF_DEPTH = 14;
export const REFERENCE_AZIMUTH = THREE.MathUtils.degToRad(-50);
export type ScrollStop = {
  id: string;
  s: number;
  depth: number;
  yaw?: number;
  pitch?: number;
  zoom?: number;
  height?: number;
  en: string;
  zh: string;
  reference: "gate" | "bridge" | "bend" | "crossroads";
};
export const SCROLL_STOPS: readonly ScrollStop[] = [
  {
    id: "gate",
    reference: "gate",
    s: -84,
    depth: 7.8,
    yaw: 53,
    pitch: -12,
    height: 3.65,
    zoom: 1.4,
    en: "City gate",
    zh: "城楼",
  },
  {
    id: "portal",
    reference: "gate",
    s: -86.5,
    depth: 7.8,
    yaw: 83,
    pitch: -26,
    height: 1.95,
    zoom: 3.1,
    en: "Under the gate",
    zh: "城门下",
  },
  {
    id: "moat",
    reference: "gate",
    s: -69,
    depth: 6.4,
    yaw: 11,
    en: "Moat & cart road",
    zh: "濠桥车马",
  },
  {
    id: "crossroads",
    reference: "crossroads",
    s: -37.6,
    depth: 5.42,
    en: "Western crossroads",
    zh: "西街十字路口",
  },
  {
    id: "bridge",
    reference: "bridge",
    s: 7.9,
    depth: 1.2,
    yaw: 41,
    en: "Bridge approach",
    zh: "虹桥市集",
  },
  {
    id: "bank",
    reference: "bridge",
    s: -4,
    depth: -10,
    en: "Far-bank shops",
    zh: "对岸屋舍",
  },
  {
    id: "bend",
    reference: "bend",
    s: -23,
    depth: -3,
    en: "River bend",
    zh: "河湾舟楫",
  },
] as const;
export function scrollPoint(s: number, depth = 0) {
  return new THREE.Vector3(
    Math.cos(REFERENCE_AZIMUTH) * s + Math.sin(REFERENCE_AZIMUTH) * depth,
    0,
    -Math.sin(REFERENCE_AZIMUTH) * s + Math.cos(REFERENCE_AZIMUTH) * depth,
  );
}
