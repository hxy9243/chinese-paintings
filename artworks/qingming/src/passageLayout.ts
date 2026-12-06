import { applyWestStreetLayout } from "./westStreetLayout";
import { TRACED_BUILDINGS, tracedGround } from "./paintingLayout";
// Coordinates in the reference crop's horizontal/depth basis. All terrain,
// architecture and pedestrian routes share this basis before world rotation.
export type BankSide = "far" | "near";
export type PassagePoint = { s: number; d: number };
export const GROUND_Y = 0.42; // about 0.93 m / three feet above the mean waterline
export const PERSON_SCALE = 1.25; // nominal adult height 0.85: bridge width ≈ 3.8 adult heights
export const PERSON_WIDTH_SCALE = 1.05; // retain the existing walking clearance
export const BRIDGE_RAIL_HEIGHT = 0.42;
export const MIN_EAVE_HEIGHT = 1.12;
export const TERRAIN_BOUNDS = {sMin:-61,sMax:41,dMin:-30,dMax:30} as const;
// Where the bridge crosses; the bank irregularity fades out under each abutment.
export const BRIDGE_SITE = { s: 12.15, near: 7.2, far: 17.1 };
// Traced composition: the west reach curves smoothly northward around the
// moored-boat bay, the middle reach widens modestly, and the east reach slopes
// gently downward toward the spreading riverbank tree.
export const SHORELINES: Record<BankSide, PassagePoint[]> = {
  far: [
    [-56, -60], [-21.0, -60], [-19.5, -30], [-18.0, -23.5], [-16.6, -17.5],
    [-15.2, -12.5], [-13.7, -9.2], [-11.9, -7.4], [-9.5, -6.7],
    [-6.0, -6.5], [-1.0, -6.4], [4.0, -6.2], [9.0, -6.0],
    [13.5, -5.5], [16.5, -4.65], [19.2, -4.75], [22.2, -6.4],
    [25.5, -7.2], [30.0, -7.2], [36.0, -6.8],
  ].map(([s, d]) => ({ s, d })),
  near: [
    [-56, -60], [-32, -60], [-29.8, -30], [-28.5, -23.0], [-27.4, -16.0],
    [-26.6, -10.5], [-26.0, -6.5], [-25.5, -3.5], [-24.6, -0.8],
    [-23.0, 1.3], [-20.5, 2.7], [-17.5, 3.6], [-13.0, 4.3], [-8.0, 4.8],
    [-3.0, 5.25], [1.2, 5.54], [4.8, 5.66], [7.6, 5.90], [10.4, 6.6],
    [13.5, 7.25], [17.5, 8.0], [22.0, 8.85], [26.8, 9.65], [31.5, 10.5],
    [36.5, 11.4],
  ].map(([s, d]) => ({ s, d })),
};
// Natural banks are not drawn with a ruler: two incommensurate triangle waves
// add a broken zigzag to the traced curve. The water shader mirrors this.
export const SHORE_JITTER = { major: 0.17, majorRate: 0.83, minor: 0.085, minorRate: 2.11,
  swell: 0.37, phase: { near: 0, far: 1.7 }, calm: 3 } as const;
// The pattern runs along the bank's own length, so steep reaches of the bend
// zigzag as much as the gentle ones; the depth offset grows with the slope.
export function shoreJitter(side: BankSide, s: number) {
  const j = SHORE_JITTER, k = j.phase[side], l = shoreArc(side, s);
  const tri = (x: number) => 2 * Math.abs(x - 2 * Math.floor(x / 2) - 1) - 1;
  const landingS = side === "near" ? BRIDGE_SITE.near : BRIDGE_SITE.far;
  const calm = Math.min(1, Math.abs(s - landingS) / j.calm);
  const stretch = Math.min(4, Math.hypot(1, baseShoreSlope(side, s)));
  return (j.major * tri(l * j.majorRate + k) + j.minor * tri(l * j.minorRate + 1.9 * k))
    * (0.55 + 0.45 * Math.sin(l * j.swell + k)) * calm * stretch;
}
// Monotone cubic tangents keep the traced bends smooth without overshooting
// the dry-land anchors. The water shader uses these same coefficients.
export const SHORE_TANGENTS=Object.fromEntries((['near','far'] as BankSide[]).map(side=>{
  const points=SHORELINES[side],secants=points.slice(1).map((p,i)=>(p.d-points[i].d)/(p.s-points[i].s));
  return [side,points.map((_,i)=>i===0?secants[0]:i===points.length-1?secants.at(-1)!:
    secants[i-1]*secants[i]<=0?0:2*secants[i-1]*secants[i]/(secants[i-1]+secants[i]))];
})) as Record<BankSide,number[]>;
/** The smooth traced curve, without the natural zigzag. */
export function baseShoreDepth(side: BankSide, s: number): number {
  const shore = SHORELINES[side];
  s = Math.max(TERRAIN_BOUNDS.sMin, Math.min(TERRAIN_BOUNDS.sMax, s));
  for (let i = 1; i < shore.length; i++) {
    const a = shore[i - 1],
      b = shore[i];
    if (s <= b.s) {
      const dx=b.s-a.s,t=(s-a.s)/dx,t2=t*t,t3=t2*t;
      return a.d+(-2*t3+3*t2)*(b.d-a.d)+(t3-2*t2+t)*dx*SHORE_TANGENTS[side][i-1]+(t3-t2)*dx*SHORE_TANGENTS[side][i];
    }
  }
  return shore.at(-1)!.d;
}
export function baseShoreSlope(side: BankSide, s: number) {
  return (baseShoreDepth(side, s + 0.01) - baseShoreDepth(side, s - 0.01)) / 0.02;
}
// Cumulative length along each traced bank, clipped to the terrain's depth.
const ARC_STEP = 0.05;
const ARC_TABLES = Object.fromEntries((["near", "far"] as BankSide[]).map((side) => {
  const table = [0];
  const clip = (s: number) => Math.max(TERRAIN_BOUNDS.dMin, Math.min(TERRAIN_BOUNDS.dMax, baseShoreDepth(side, s)));
  for (let s = TERRAIN_BOUNDS.sMin + ARC_STEP; s <= TERRAIN_BOUNDS.sMax + 1e-6; s += ARC_STEP)
    table.push(table.at(-1)! + Math.hypot(ARC_STEP, clip(s) - clip(s - ARC_STEP)));
  return [side, table];
})) as Record<BankSide, number[]>;
export function shoreArc(side: BankSide, s: number) {
  const table = ARC_TABLES[side],
    x = Math.max(0, Math.min(table.length - 1.000001, (s - TERRAIN_BOUNDS.sMin) / ARC_STEP)),
    i = Math.floor(x);
  return table[i] + (table[i + 1] - table[i]) * (x - i);
}
/** Inverse of shoreArc: the scroll position at a length along the bank. */
export function shoreAtArc(side: BankSide, l: number) {
  const table = ARC_TABLES[side];
  let lo = 0, hi = table.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (table[mid] < l) lo = mid; else hi = mid; }
  const f = table[hi] === table[lo] ? 0 : (l - table[lo]) / (table[hi] - table[lo]);
  return TERRAIN_BOUNDS.sMin + (lo + Math.max(0, Math.min(1, f))) * ARC_STEP;
}
export function shoreLength(side: BankSide) { return ARC_TABLES[side].at(-1)!; }
export function shoreDepth(side: BankSide, s: number): number {
  return baseShoreDepth(side, s) + shoreJitter(side, s);
}
// Crop boundaries are a rectangular continuation of the landscape, not an island.
export function bankOutline(side: BankSide): number[][] {
  const {sMin,sMax,dMin,dMax}=TERRAIN_BOUNDS;
  const edge=[{s:sMin,d:shoreDepth(side,sMin)},...SHORELINES[side],{s:sMax,d:shoreDepth(side,sMax)}]
    .map(({s,d})=>[s,Math.max(dMin,Math.min(dMax,d))]);
  const back=side==="far"?dMin:dMax;
  return [...edge,[sMax,back],[sMin,back]];
}
export function passageOutline(): number[][] {
  const {sMin,sMax,dMin,dMax}=TERRAIN_BOUNDS;
  return [[sMin,dMin],[sMax,dMin],[sMax,dMax],[sMin,dMax]];
}
export function onBank(side: BankSide, p: PassagePoint, margin = 0): boolean {
  return side === "far"
    ? p.d <= shoreDepth(side, p.s) - margin
    : p.d >= shoreDepth(side, p.s) + margin;
}
export interface HallLayout extends PassagePoint {
  side: BankSide;
  width: number;
  depth: number;
  height: number;
  angle: number;
  gable?: boolean;
  hipped?: boolean;
  attachedTo?: number;
}
// Sample the whole roof footprint, including overhanging eaves, at shoreline bends.
export function roofFootprint(h: HallLayout): PassagePoint[] {
  const points: PassagePoint[] = [];
  for (let i = 0; i <= 20; i++)
    for (const side of [-1, 1]) {
      const u = ((i / 20) * 2 - 1) * (h.width / 2 + 0.2),
        v = side * (h.depth / 2 + 0.23);
      points.push({
        s: h.s + u * Math.cos(h.angle) - v * Math.sin(h.angle),
        d: h.d + u * Math.sin(h.angle) + v * Math.cos(h.angle),
      });
    }
  for (let i = 0; i <= 20; i++)
    for (const side of [-1, 1]) {
      const u = side * (h.width / 2 + 0.2),
        v = ((i / 20) * 2 - 1) * (h.depth / 2 + 0.23);
      points.push({
        s: h.s + u * Math.cos(h.angle) - v * Math.sin(h.angle),
        d: h.d + u * Math.sin(h.angle) + v * Math.cos(h.angle),
      });
    }
  return points;
}
// Rectangular footprints are placed as rigid units. Angles follow the local
// bank street or a perpendicular lane; painted roof silhouettes are not polygons.
const nearHall=(s:number,d:number,width:number,depth:number,height=1.2,angle=0,hipped=false):HallLayout=>
  ({side:"near",s,d,width,depth,height,angle,hipped});
const farHall=(s:number,d:number,width:number,depth:number,height=1.2,angle=0,hipped=false):HallLayout=>
  ({side:"far",s,d,width,depth,height,angle,hipped});
export const HALLS: HallLayout[] = [
  // 0..4: Far-bank main riverside shops (west and east of Rainbow Bridge)
  farHall(-9.5, -10.3, 4.0, 2.8, 1.35), farHall(-4.2, -10.1, 5.2, 2.9, 1.4, 0, true),
  farHall(1.4, -9.9, 4.8, 2.8, 1.35), farHall(26.6, -11.0, 5.0, 2.9, 1.4, 0, true),
  farHall(32.3, -10.8, 5.0, 2.9, 1.35),
  // 5..6: Attached shallow frontage galleries on far-west shops 0 and 1
  farHall(-9.5, -8.8, 3.8, 0.85, 1.2), farHall(-4.2, -8.6, 4.9, 0.85, 1.2),
  // 7: Angled workshop/shed behind the crossroads well (overridden by westStreetLayout)
  nearHall(-31.0, 1.7, 4.2, 2.5, 1.35, 0.92),
  // 8: Two-storey riverside balcony restaurant/inn (孙羊店 / 脚店); roof registered in TRACED_BUILDINGS
  nearHall(-15.0, 10.6, 6.8, 3.4, 2.0, 0),
  // 9: Tiled waterfront store just east of the near bridge foot
  nearHall(11.6, 9.1, 3.0, 2.0, 1.3, 0.08),
  // 10: SE crossroads foreground corner hall (overridden by westStreetLayout)
  nearHall(-31.9, 13.5, 5.75, 4.1, 1.55, -0.35),
  // 11: Waterfront canopy stall between the wine banner and bridge approach
  nearHall(-0.4, 8.6, 2.8, 1.9, 1.35, -0.08),
  // 12: Iconic angled stilted/porch shop at the far-west edge of the bridge crowd
  farHall(7.1, -9.2, 4.2, 2.6, 1.4, 0.36),
  // 13..14: Attached frontage galleries on far-east shops 3 and 4
  farHall(26.6, -9.5, 4.7, 0.85, 1.2), farHall(32.3, -9.3, 4.7, 0.85, 1.2),
  // 15: Far-east corner shop
  farHall(37.6, -10.3, 3.4, 2.8, 1.3),
  // 16..17: Bridge-corner big hipped foreground hall and adjacent open waterfront eatery
  nearHall(10.2, 15.2, 6.8, 4.6, 1.55, 0.16, true), nearHall(17.8, 13.6, 6.6, 3.8, 1.45, 0.06, true),
  // 18: Far-east bridge-landing corner inn/shop
  farHall(21.9, -9.5, 3.3, 2.5, 1.35, -0.22),
  // 19..20: SW diagonal foreground shop and central foreground joined courtyard hall
  nearHall(-42.8, 13.1, 6.6, 4.2, 1.55, -0.40), nearHall(-24.8, 14.3, 6.5, 4.1, 1.55, 0.04),
  // 21..22: Iconic riverbend open teahouse and adjacent waterfront annex
  nearHall(-26.0, 5.7, 5.6, 3.4, 1.5, 0.36), nearHall(-21.1, 6.4, 2.4, 1.8, 1.25, 0.22),
  // 23: Upper riverbend shop (overridden by westStreetLayout)
  nearHall(-29.5, -7.2, 4.5, 3.0, 1.35, 1.10),
  // 24..25: Slanted hipped foreground hall beside the great spreading tree, and far-east cottage
  nearHall(25.4, 16.4, 7.6, 4.4, 1.5, 0.30, true), nearHall(33.5, 19.6, 5.2, 3.6, 1.35, 0.22),
  // 26: Festooned inn gateway (彩楼欢门) facing the bridge approach plaza
  nearHall(-6.5, 12.2, 3.4, 3.0, 1.6, -0.45),
  // 27: NW crossroads corner tavern (open front onto west street)
  nearHall(-39.1, 4.4, 5.2, 3.6, 1.5, -0.10),
  // 28..34: Western street & foreground courtyard shops (overridden by westStreetLayout)
  nearHall(-46.8, 20.0, 6.4, 4.4, 1.5, -0.45, true),
  nearHall(-44.8, 3.8, 5.0, 3.2, 1.35, 0.05), nearHall(-50.0, 14.2, 6.0, 4.0, 1.5, -0.35),
  nearHall(-29.6, -13.5, 4.4, 3.0, 1.35, 1.38), nearHall(-33.0, 19.4, 7.0, 4.4, 1.5, -0.15, true),
  nearHall(-37.2, -6.5, 5.6, 3.6, 1.45, -1.10), nearHall(-36.5, -13.5, 5.2, 3.6, 1.4, -1.25),
  // 35..38: Foreground courtyard wings linking bend, inn & gateway, plus far-bank shop
  nearHall(-19.2, 18.2, 6.2, 3.8, 1.5, -0.22),
  nearHall(-12.5, 17.6, 5.4, 3.2, 1.5, -0.40, true),
  nearHall(16.6, 19.0, 6.2, 3.6, 1.4, 0.05, true),
  farHall(12.2, -9.2, 3.6, 2.4, 1.35, 0.12),
  // 39..44: Subtle back-row Song village halls outside the scroll strip for whole-passage depth
  farHall(-3.8, -15.8, 5.4, 3.2, 1.35, 0.04, true),
  farHall(3.4, -15.6, 5.0, 3.0, 1.35, -0.05),
  farHall(13.8, -16.0, 4.6, 3.0, 1.35, 0.25, true),
  farHall(24.5, -16.4, 5.2, 3.2, 1.35, -0.08, true),
  nearHall(-45.0, -11.6, 5.6, 3.6, 1.4, -0.15, true),
  nearHall(-45.5, -4.4, 5.2, 3.4, 1.35, 0.08),
];
applyWestStreetLayout(HALLS);
for(const t of TRACED_BUILDINGS)Object.assign(HALLS[t.hall],tracedGround(t,GROUND_Y,HALLS[t.hall].height));
for(const [gallery,parent] of [[5,0],[6,1],[13,3],[14,4]])HALLS[gallery].attachedTo=parent;
HALLS.forEach(h=>{h.height=Math.max(h.height,MIN_EAVE_HEIGHT);});
export const REFERENCE_TREE={s:26.8,d:10.72,size:1.85,form:"spreading" as const};
// The Rainbow Bridge crosses diagonally from the near-left market approach to
// the far-right bank (~-53°), matching Zhang Zeduan's diagonal composition and
// revealing the iconic curved timber arch while landing solidly on both banks.
const near={s:7.2,d:6.95},far={s:17.1,d:-6.25};
export const BRIDGE={near,far,width:3.4,rise:2.4,
  length:Math.hypot(far.s-near.s,far.d-near.d),
  angle:Math.atan2(far.d-near.d,far.s-near.s),
  center:{s:(near.s+far.s)/2,d:(near.d+far.d)/2}};
// Signed position in the bridge frame. cross=0 is the centre of its deck;
// a vessel heading across the arch follows the cross axis, not the deck axis.
export function bridgeCoordinates(p:PassagePoint){
  const ds=p.s-BRIDGE.center.s,dd=p.d-BRIDGE.center.d;
  return {along:ds*Math.cos(BRIDGE.angle)+dd*Math.sin(BRIDGE.angle),
    cross:-ds*Math.sin(BRIDGE.angle)+dd*Math.cos(BRIDGE.angle)};
}
const APPROACH_TRANSITION=2;
export function streetAngle(x:number){
  const excess=Math.max(0,Math.abs(x)-BRIDGE.length/2);
  const desired=x<0?-Math.PI*.35:-Math.PI*.42;
  return BRIDGE.angle+(desired-BRIDGE.angle)*Math.min(1,excess/APPROACH_TRANSITION);
}
export function bridgePoint(x:number,lateral=0):PassagePoint{
  const sign=x<0?-1:1,half=BRIDGE.length/2;
  let s=BRIDGE.center.s+Math.max(-half,Math.min(half,x))*Math.cos(BRIDGE.angle);
  let d=BRIDGE.center.d+Math.max(-half,Math.min(half,x))*Math.sin(BRIDGE.angle);
  const excess=Math.max(0,Math.abs(x)-half),curve=Math.min(excess,APPROACH_TRANSITION);
  if(excess>0){
    const desired=x<0?-Math.PI*.35:-Math.PI*.42;
    const rate=(desired-BRIDGE.angle)/APPROACH_TRANSITION;
    s+=sign*(Math.sin(BRIDGE.angle+rate*curve)-Math.sin(BRIDGE.angle))/rate;
    d+=sign*(Math.cos(BRIDGE.angle)-Math.cos(BRIDGE.angle+rate*curve))/rate;
    if(excess>curve){s+=sign*(excess-curve)*Math.cos(desired);d+=sign*(excess-curve)*Math.sin(desired);}
  }
  const angle=streetAngle(x);
  return {s:s-lateral*Math.sin(angle),d:d+lateral*Math.cos(angle)};
}
// Looser browsing groups leave gaps between counters and river watchers.
export const BRIDGE_PEOPLE_PER_SIDE = 20;
export const BRIDGE_SHOPS = [-1, 1].flatMap((side) =>
  Array.from({ length: 8 }, (_, i) => {
    const station = 1 + i * 4;
    return {
      x:
        -BRIDGE.length / 2 +
        0.4 +
        (station * (BRIDGE.length - 0.8)) / 31,
      lateral: side * (BRIDGE.width / 2 + 0.04),
      width: 0.84,
      depth: 0.24,
      station,
      side,
      kind: i % 4,
      canopy: i % 4 === 0,
    };
  }),
);
// Half parabolic arch, half cosine: the crown keeps the arch's lift while the
// springings ease out, so no part of the stepped deck exceeds about 21°.
export function bridgeHeight(x: number): number {
  const u = Math.min(1, Math.abs((2 * x) / BRIDGE.length));
  return GROUND_Y + BRIDGE.rise * (0.5 * (1 - u * u) + 0.25 * (1 + Math.cos(Math.PI * u)));
}
export const BOATS = [
  {...BRIDGE.center,length:10.6,width:1.85,cabin:false,angle:BRIDGE.angle+Math.PI/2},
  {s:-17.5,d:-4.2,length:4.1,width:1.5,cabin:true,angle:.52},
  {s:-14.5,d:-6.2,length:2.31,width:1,cabin:false,angle:.65},
  {s:-3.5,d:-0.6,length:5.32,width:1.1,cabin:false,angle:-.28},
  {s:29.0,d:5.8,length:2.33,width:.8,cabin:false,angle:-.25},
];
