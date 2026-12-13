import { COURTYARD_TREES } from "./courtyardTrees";
import type { Crown } from "./referenceTrees";
import { wander } from "./peopleMotion";
import { pedestrianPoses } from "./pedestrians";
export {
  WALKER_COUNT,
  MAIN_STREET_WALKERS,
  BANK_WALKERS,
  WEST_STREET_WALKERS,
} from "./pedestrians";
import { CART_ROUTES, reserve, roofClear } from "./passageSpace";
import { STREET_OBSTACLES, offStreet } from "./streetRoutes";
import {
  REFERENCE_TREE,
  BRIDGE,
  BRIDGE_PEOPLE_PER_SIDE, bridgeStation,
  GROUND_Y,
  HALLS,
  bridgeHeight,
  bridgePoint,
  streetAngle,
  shoreDepth,
  type PassagePoint,
} from "./passageLayout";

export type BuildingKind =
  | "dwelling"
  | "warehouse"
  | "shop"
  | "courtyard"
  | "gallery"
  | "shed"
  | "openhall"
  | "compound"
  | "upper-storey"
  | "festoon-gate"
  | "canopy-stall"
  | "ornate-gate"
  | "cross-shop"
  | "cross-house";
export const BUILDING_KINDS: BuildingKind[] = [
  "warehouse",
  "compound",
  "shed",
  "courtyard",
  "dwelling",
  "gallery",
  "compound",
  "courtyard",
  "gallery",
  "dwelling",
  "compound",
  "openhall",
  "shop",
  "shed",
  "openhall",
  "shop",
  "dwelling",
  "openhall",
  "shop",
  "warehouse",
  "shed",
  "dwelling",
  "warehouse",
  "dwelling",
  "compound",
  "courtyard",
];
BUILDING_KINDS[8] = "upper-storey";
BUILDING_KINDS[9] = "shop";
BUILDING_KINDS[11] = "canopy-stall";
BUILDING_KINDS.push("festoon-gate");
BUILDING_KINDS[10] = "cross-house";
BUILDING_KINDS[19] = "cross-house";
BUILDING_KINDS[20] = "cross-house";
BUILDING_KINDS[21] = "cross-shop";
BUILDING_KINDS[22] = "cross-shop";
BUILDING_KINDS[17] = "shop";
BUILDING_KINDS.push(
  "cross-shop",
  "dwelling",
  "shop",
  "cross-house",
  "gallery",
  "dwelling",
  "gallery",
  "dwelling",
  // 35..38: foreground courtyard wings and far-bank shop
  "cross-house",
  "dwelling",
  "dwelling",
  "shop",
  // 39..44: back-row Song village halls for whole-passage depth
  "dwelling",
  "courtyard",
  "dwelling",
  "dwelling",
  "dwelling",
  "dwelling",
);
// Keep the historic export for callers; these people now use the whole street.
export { MAIN_STREET_WALKERS as BRIDGE_WALKERS } from "./pedestrians";
export const BRIDGE_OBSERVERS = BRIDGE_PEOPLE_PER_SIDE * 2;

export function insideRoof(p: PassagePoint, margin = 0) {
  return HALLS.some((h) => {
    const s = p.s - h.s,
      d = p.d - h.d;
    const u = s * Math.cos(h.angle) + d * Math.sin(h.angle),
      v = -s * Math.sin(h.angle) + d * Math.cos(h.angle);
    return (
      Math.abs(u) < h.width / 2 + 0.2 + margin &&
      Math.abs(v) < h.depth / 2 + 0.23 + margin
    );
  });
}
export function walkPose(index: number, time: number, seed = 0) {
  return pedestrianPoses(time, seed)[index];
}
export const CARTS = CART_ROUTES;
export const CART_KINDS = [
  "horse-cart",
  "covered-cart",
  "pack-horse",
  "donkey-cart",
  "ox-cart",
  "covered-cart",
  "horse-cart",
  "handcart",
] as const;
// One-way traffic shares a single conveyor along the main street and over the
// bridge; carts and riders keep their spacing because they share one clock.
function streetTrafficPose(clock: number) {
  const x = -40 + (((clock % 80) + 80) % 80);
  const slope = (bridgeHeight(x + 0.55) - bridgeHeight(x - 0.55)) / 1.1;
  let y = GROUND_Y;
  for (let u = -0.66; u <= 0.661; u += 0.066)
    y = Math.max(y, bridgeHeight(x + u) - u * slope);
  return {
    ...bridgePoint(x),
    y: y + 0.005,
    angle: streetAngle(x),
    slope,
    moving: true,
    turning: false,
    traveled: clock,
  };
}
const TRAFFIC_SPEED = 0.16,
  TRAFFIC_SPACING = 5.5;
export function cartPose(index: number, time: number) {
  return streetTrafficPose(time * TRAFFIC_SPEED + index * TRAFFIC_SPACING + 23);
}
// Riders at a walk travel midway between carts: a horse and rider is far
// shorter than a cart, so the half spacing still clears both carts' sweeps.
export const MAIN_STREET_RIDERS = 3;
export function mainRiderPose(index: number, time: number) {
  return streetTrafficPose(
    time * TRAFFIC_SPEED + 23 + (1.5 + 2 * index) * TRAFFIC_SPACING,
  );
}
export { STREET_RIDERS, streetRiderPose } from "./pedestrians";
// Working boats travel the shoreline-derived channel in both directions,
// recycling beyond the painted edges; see boatNavigation for the route.
export { boatPose } from "./boatNavigation";
export const RIPPLE_COUNT = 120;
export function riverRipple(index: number, time: number) {
  const phase = (index * 0.61803398875 + time * 0.025) % 1;
  const s = -17 + ((index * 0.731) % 38) + phase * 0.65;
  const fraction = 0.14 + ((index * 0.417) % 0.72);
  return {
    s,
    fraction,
    length: (0.25 + (index % 5) * 0.13) * Math.sin(Math.PI * phase) ** 2,
  };
}
// Reserve the reference landmark's actual trunk/root footprint before stalls.
// Its elevated crown may overhang water, like the painting; the roots may not.
reserve(REFERENCE_TREE, 0.38, "reference-tree");
// Explicit observed trees retain their traced roots and crowns. Generic
// crown-sized exclusions must not silently erase riverside landmarks.
export const FEATURE_TREES: (PassagePoint & {
  id: string;
  size: number;
  form: "spreading" | "pollard" | "sapling";
  crown?: Crown;
})[] = [{ ...REFERENCE_TREE, id: "near-quay-old-tree" }];
const observedTrees = [
  {
    id: "west-bend-pollard",
    s: -29.6,
    d: 2.6,
    size: 1.25,
    form: "spreading",
  },
  {
    id: "bend-roof-pollard",
    s: -17.0,
    d: 6.2,
    size: 1.1,
    form: "spreading",
  },
  {
    id: "balcony-rear-pollard",
    // Between the riverside two-storey restaurant and its festooned gateway.
    s: -7.6,
    d: 6.6,
    size: 1.15,
    form: "spreading",
  },
  { id: "foreground-pollard", s: -21.2, d: 16.0, size: 0.75, form: "pollard" },
  {
    id: "right-bank-pollard",
    s: 26.8,
    d: 16.6,
    size: 0.95,
    form: "spreading",
  },
  { id: "far-east-pollard", s: 21.9, d: -12.6, size: 0.9, form: "spreading" },
  {
    id: "crossroads-west-old-tree",
    s: -46.5,
    d: 4.4,
    size: 1.35,
    form: "spreading",
  },
  { id: "crossroads-north-tree", s: -48.2, d: -7.2, size: 1.0, form: "spreading" },
  // Willows and an old tree stand on the far bank where the river turns.
  { id: "far-bend-old-tree", s: -12.6, d: -10.8, size: 1.3, form: "spreading" },
  { id: "far-bend-pollard", s: -14.8, d: -15.2, size: 1.0, form: "pollard" },
  { id: "far-bend-rear-tree", s: -10.8, d: -13.5, size: 0.85, form: "spreading" },
  { id: "far-bend-upstream-tree", s: -17.8, d: -21.0, size: 1.1, form: "spreading" },
  // Back-row village trees framing the wider diorama outskirts.
  { id: "far-back-west-tree", s: -9.8, d: -16.0, size: 1.05, form: "spreading" },
  { id: "far-back-east-tree", s: 25.4, d: -15.4, size: 1.05, form: "spreading" },
  { id: "west-back-grove-tree", s: -51.2, d: -14.0, size: 1.15, form: "spreading" },
  { id: "west-edge-tree", s: -48.2, d: -1.8, size: 1.1, form: "pollard" },
] as const;
// Traced roots and elevated crowns are deliberately distinct from generic
// decorative planting. Do not silently erase a reference tree at a roof edge.
FEATURE_TREES.push(...observedTrees);
// Street walkers and riders on the western streets step around trunk roots.
STREET_OBSTACLES.push(
  ...FEATURE_TREES.map((t) => ({ s: t.s, d: t.d, radius: 0.45 * t.size })),
);
// Garden roots register directly with reserve, which also protects them
// from static props and people. Street routes read this same registry.
for (const tree of COURTYARD_TREES) {
  const radius = .44 * tree.size;
  if (offStreet(tree, radius) && reserve(tree, radius, "garden-tree"))
    FEATURE_TREES.push(tree);
}
// Keep a tall willow grove clear before allocating the denser market.
const willowGrove = reserve({ s: 20.6, d: -15.2 }, 1.1, "willow")
  ? [{ s: 20.6, d: -15.2, kind: "willow" as const, size: 1.15 }]
  : [];
export const MARKET: (PassagePoint & { parasol: boolean; size: number })[] = [];
// Small roadside counters fill the street edges before the broader market.
for (const lateral of [-2.55, 2.55, -3.75, 3.75, -4.85, 4.85]) {
  for (let x = -21.5; x <= 18.5 && MARKET.length < 18; x += 1.2) {
    if (Math.abs(x) < BRIDGE.length / 2 + 0.8) continue;
    const p = bridgePoint(x, lateral);
    if (reserve(p, 0.5, "market"))
      MARKET.push({ ...p, parasol: false, size: 0.75 });
  }
}

for (let i = 0; i < 36; i++) {
  const candidates: PassagePoint[] = [];
  for (let s = -20; s <= 20; s += 0.55)
    for (const side of ["near", "far"] as const)
      for (let offset = 1.8; offset < 6.5; offset += 0.6)
        candidates.push({
          s,
          d: shoreDepth(side, s) + (side === "near" ? 1 : -1) * offset,
        });
  const target =
    i < 14
      ? {
          s: BRIDGE.near.s + (i % 2 ? -3.3 : 3.3),
          d: 4.7 + Math.floor(i / 2) * 1.15,
        }
      : { s: -19 + ((i - 14) % 7) * 6, d: i < 21 ? 5 : -8 };
  candidates.sort(
    (a, b) =>
      Math.hypot(a.s - target.s, a.d - target.d) -
      Math.hypot(b.s - target.s, b.d - target.d),
  );
  const parasol = i % 3 === 0;
  const r = parasol ? 0.97 : 0.7;
  for (const p of candidates)
    if (offStreet(p, r) && reserve(p, r, "market")) {
      MARKET.push({ ...p, parasol, size: 1 });
      break;
    }
}
// Browsing spaces are reserved together with stalls, before planting the groves.
export const SHOPPER_SPACE = 0.36;
export const SHOPPER_WANDER = 0.18;
export const SHOP_VISITORS: (PassagePoint & { shop: number })[] = [];
MARKET.forEach((shop, index) => {
  let placed = 0;
  for (let j = 0; j < 192 && placed < 6; j++) {
    const angle = ((j % 96) * Math.PI) / 48,
      offset =
        (shop.size < 1 ? 0.5 : shop.parasol ? 0.97 : 0.7) +
        SHOPPER_SPACE +
        0.1 +
        Math.floor(j / 96) * 0.78;
    const p = {
      s: shop.s + Math.cos(angle) * offset,
      d: shop.d + Math.sin(angle) * offset,
    };
    if (offStreet(p, SHOPPER_SPACE) && reserve(p, SHOPPER_SPACE, "shopper")) {
      SHOP_VISITORS.push({ ...p, shop: index });
      placed++;
    }
  }
});
export function shopperPose(index: number, time: number, seed = 0) {
  const home = SHOP_VISITORS[index],
    shop = MARKET[home.shop],
    p = wander(index + 300, time, SHOPPER_WANDER, seed);
  const s = home.s + p.s,
    d = home.d + p.d;
  return {
    ...p,
    s,
    d,
    y: GROUND_Y,
    angle: Math.atan2(shop.d-d,shop.s-s)+p.pivot*Math.atan2(
      Math.sin(p.angle-Math.atan2(shop.d-d,shop.s-s)),
      Math.cos(p.angle-Math.atan2(shop.d-d,shop.s-s))),
  };
}
export type NatureKind = "bare" | "spring" | "willow" | "reed" | "rock";
export const NATURE: (PassagePoint & { kind: NatureKind; size: number })[] = [
  ...willowGrove,
];
for (const side of ["near", "far"] as const)
  for (let i = 0; i < 44; i++) {
    const s = -20.4 + i * 0.95,
      sign = side === "near" ? 1 : -1;
    const kind: NatureKind = i % 5 === 0 ? "rock" : "reed";
    const d =
      shoreDepth(side, s) +
      sign * (kind === "reed" ? 0.18 : kind === "rock" ? 0.52 : 2.1);
    const p = {
      s,
      d,
      kind,
      size:
        kind === "reed" || kind === "rock"
          ? 0.5 + (i % 4) * 0.08
          : 1.1 + (i % 4) * 0.18,
    };
    const radius =
      kind === "reed"
        ? 0.12
        : kind === "rock"
          ? 0.2
          : kind === "willow"
            ? p.size * 0.95
            : 0.45 * p.size;
    if (roofClear(p, radius) && reserve(p, radius, kind)) NATURE.push(p);
  }

for (let i = 0; i < 100 && !NATURE.some((n) => n.kind === "rock"); i++) {
  const s = -20 + ((i * 0.93) % 40),
    d = shoreDepth("near", s) + 0.52;
  if (reserve({ s, d }, 0.2, "rock"))
    NATURE.push({ s, d, kind: "rock", size: 0.55 });
}
export const WANDER_RADIUS = 0.42;
export const RESIDENT_SPACE = 0.6;
export const STATIC_PEOPLE: PassagePoint[] = [];
for (let i = 0; i < 2400 && STATIC_PEOPLE.length < 50; i++) {
  const s = -20 + ((i * 0.731) % 40),
    side = i % 3 ? "near" : "far";
  const d =
    shoreDepth(side, s) + (side === "near" ? 1 : -1) * (1.65 + (i % 7) * 0.6);
  // Standing neighbours keep the western shop street open for walkers.
  if (offStreet({ s, d }, RESIDENT_SPACE) && reserve({ s, d }, RESIDENT_SPACE, "person"))
    STATIC_PEOPLE.push({ s, d });
}

// Also use clear courtyards and inland gaps when waterfront browsing spaces fill.
for (let i = 0; i < 8000 && STATIC_PEOPLE.length < 50; i++) {
  const s = -20 + ((i * 0.731) % 40),
    d = -12.5 + ((i * 1.117) % 25);
  if (offStreet({ s, d }, RESIDENT_SPACE) && reserve({ s, d }, RESIDENT_SPACE, "person"))
    STATIC_PEOPLE.push({ s, d });
}

export function residentPose(index: number, time: number, seed = 0) {
  const home = STATIC_PEOPLE[index],
    p = wander(index + 100, time, WANDER_RADIUS, seed);
  return { ...p, s: home.s + p.s, d: home.d + p.d, y: GROUND_Y };
}
export function observerPose(index: number, time: number, seed = 0) {
  const x=bridgeStation(index);
  return {
    moving:false, stride:0,
    ...bridgePoint(x, index % 2 ? 1.34 : -1.34),
    y: bridgeHeight(x),
    angle: BRIDGE.angle + (index % 2 ? Math.PI / 2 : -Math.PI / 2),
  };
}
