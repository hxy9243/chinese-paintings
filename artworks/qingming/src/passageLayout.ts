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
export const BRIDGE_SITE = { s: 9.0, near: 9.0, far: 9.0 };
// Riverbank contours: graceful bend on the west, straight channel perpendicular
// to the Rainbow Bridge at s=9, and gently sloping east quay.
export const SHORELINES: Record<BankSide, PassagePoint[]> = {
  far: [
    [-56, -60], [-30.0, -60], [-25.0, -30], [-22.0, -23.5], [-19.0, -17.5],
    [-16.8, -12.5], [-14.8, -9.2], [-12.6, -6.8], [-9.4, -6.1],
    [-4.0, -6.0], [3.0, -6.0], [9.0, -6.0], [15.0, -6.0],
    [21.0, -6.2], [28.0, -6.4], [36.0, -6.4],
  ].map(([s, d]) => ({ s, d })),
  near: [
    [-56, -60], [-42.0, -60], [-36.5, -30], [-33.5, -23.5], [-30.6, -17.5],
    [-28.2, -12.0], [-26.4, -7.2], [-25.0, -3.5], [-23.4, -0.4],
    [-21.4, 2.0], [-18.8, 3.5], [-15.8, 4.4], [-12.0, 4.8], [-6.0, 4.9],
    [0.0, 5.0], [4.5, 5.0], [9.0, 5.0], [15.0, 5.2],
    [22.0, 5.5], [29.0, 5.8], [37.0, 6.2],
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
// Every riverside hall aligns parallel to its local river reach (horizontal
// along the straight bridge reach, curving smoothly with the west river bend).
const nearHall=(s:number,d:number,width:number,depth:number,height=1.2,angle=0,hipped=false):HallLayout=>
  ({side:"near",s,d,width,depth,height,angle,hipped});
const farHall=(s:number,d:number,width:number,depth:number,height=1.2,angle=0,hipped=false):HallLayout=>
  ({side:"far",s,d,width,depth,height,angle,hipped});
export const HALLS: HallLayout[] = [
  // 0..4: Far-bank riverside shops (aligned horizontally with the straight far bank at d=-10.6)
  farHall(-9.8, -10.6, 3.6, 3.0, 1.4), farHall(-5.2, -10.6, 4.6, 3.0, 1.45, 0, true),
  farHall(-0.2, -10.6, 4.4, 3.0, 1.4), farHall(25.2, -10.6, 5.0, 3.0, 1.45, 0, true),
  farHall(31.0, -10.6, 5.0, 3.0, 1.4),
  // 5..6: Attached shallow frontage galleries on far-west shops 0 and 1
  farHall(-9.8, -9.1, 3.4, 0.85, 1.2), farHall(-5.2, -9.1, 4.3, 0.85, 1.2),
  // 7: East crossroads street shop aligned with the curving west riverbank (overridden by westStreetLayout)
  nearHall(-29.8, -4.9, 5.8, 4.0, 1.45, 1.17),
  // 8: Two-storey riverside balcony restaurant/inn (aligned horizontally with the straight river)
  nearHall(-12.6, 9.2, 6.8, 3.4, 2.0, 0),
  // 9: Tiled waterfront store at the SE corner of the bridge foot, west wall flush at s=12.5
  nearHall(14.2, 8.4, 3.4, 2.2, 1.3, 0),
  // 10: SE crossroads corner hall (overridden by westStreetLayout)
  nearHall(-30.0, 12.2, 6.4, 4.4, 1.55, 0),
  // 11: Waterfront canopy stall west of the bridge foot, aligned with hall 9 across Bridge Avenue
  nearHall(3.9, 8.4, 2.8, 1.8, 1.35, 0),
  // 12: NW far-bank bridge-corner shop (parallel to river, east gable flush at s=5.5)
  farHall(4.1, -10.6, 2.8, 3.0, 1.35, 0),
  // 13..14: Attached frontage galleries on far-east shops 3 and 4
  farHall(25.2, -9.1, 4.7, 0.85, 1.2), farHall(31.0, -9.1, 4.7, 0.85, 1.2),
  // 15: Far-east corner shop (continuing the unified d=-10.6 far-bank row)
  farHall(36.2, -10.6, 3.6, 3.0, 1.35, 0),
  // 16: Big hipped SE bridge-corner hall (parallel to river, west gable flush at s=12.5)
  nearHall(15.7, 13.6, 6.4, 4.4, 1.55, 0, true),
  // 17: Open waterfront eatery aligned strictly horizontal (angle=0) continuing the east quay row
  nearHall(22.8, 13.4, 6.4, 3.8, 1.45, 0, true),
  // 18: NE far-bank bridge-corner shop (parallel to river, west gable flush at s=12.5)
  farHall(14.1, -10.6, 3.2, 3.0, 1.35, 0),
  // 19..20: SW and south-central crossroads halls (aligned flush on d=12.2, angle=0)
  nearHall(-42.0, 12.2, 6.8, 4.4, 1.55, 0), nearHall(-24.0, 12.2, 6.4, 4.4, 1.55, 0),
  // 21..22: Riverbend open teahouse and waterfront annex aligned tangent to the curving riverbank
  nearHall(-24.2, 3.3, 5.4, 3.0, 1.55, 0.62), nearHall(-19.5, 5.5, 2.4, 1.8, 1.25, 0.28),
  // 23: Middle river-bend shop aligned with the curving west riverbank (overridden by westStreetLayout)
  nearHall(-32.4, -11.5, 6.0, 4.0, 1.45, 1.17),
  // 24..25: East waterfront halls continuing the horizontal east quay row past the great tree
  nearHall(30.8, 13.6, 6.4, 4.2, 1.5, 0, true), nearHall(36.8, 13.6, 4.2, 3.6, 1.35, 0),
  // 26: Festooned inn gateway (彩楼欢门) aligned parallel to the river facing the inn street
  nearHall(-3.8, 9.4, 3.4, 3.0, 1.6, 0),
  // 27: NW crossroads corner tavern (facing south onto E-W street)
  nearHall(-42.4, 3.8, 5.8, 3.8, 1.55, 0),
  // 28..34: River-aligned western crossroads shop rows (overridden by westStreetLayout)
  nearHall(-42.0, 18.8, 6.8, 4.4, 1.5, 0, true),
  nearHall(-40.5, -2.8, 5.4, 4.4, 1.4, -1.97), nearHall(-49.8, 12.2, 6.6, 4.4, 1.5, 0),
  nearHall(-35.2, -17.8, 6.0, 4.0, 1.45, 1.17), nearHall(-29.2, 18.8, 6.8, 4.4, 1.5, 0, true),
  nearHall(-43.1, -9.4, 6.2, 4.4, 1.45, -1.97), nearHall(-45.9, -15.7, 6.2, 4.4, 1.45, -1.97),
  // 35..36: South frontage of the inn street (north wall flush at d=14.6, parallel to the river)
  nearHall(-17.4, 16.6, 6.2, 4.0, 1.5, 0),
  nearHall(-10.4, 16.6, 6.2, 4.0, 1.5, 0, true),
  // 37: South-east hall behind hall 16 (parallel to the river, west gable flush at s=12.5)
  nearHall(15.7, 18.8, 6.4, 4.0, 1.45, 0, true),
  // 38: Far-east bank shop continuing the unified d=-10.6 far-bank row
  farHall(18.8, -10.6, 4.6, 3.0, 1.35, 0),
  // 39..42: Far-bank back row ALL aligned horizontally with the river (41/42 gables flush at s=5.5/12.5)
  farHall(-6.2, -16.0, 5.2, 3.2, 1.4, 0, true),
  farHall(-1.4, -16.0, 3.4, 3.2, 1.4, 0),
  farHall(3.1, -16.0, 4.8, 3.2, 1.4, 0, true),
  farHall(15.1, -16.0, 5.2, 3.2, 1.4, 0, true),
  // 43: SW Bridge Avenue corner hall (parallel to river, collinear with 35/36 at d=16.6, east gable at s=5.5)
  nearHall(2.7, 16.6, 5.6, 4.0, 1.5, 0, true),
  // 44: Far-west shop continuing the north frontage of the E-W street (clean courtyard gap for west tree)
  nearHall(-50.8, 3.8, 6.2, 3.8, 1.45, 0),
];
applyWestStreetLayout(HALLS);
for(const t of TRACED_BUILDINGS)Object.assign(HALLS[t.hall],tracedGround(t,GROUND_Y,HALLS[t.hall].height));
for(const [gallery,parent] of [[5,0],[6,1],[13,3],[14,4]])HALLS[gallery].attachedTo=parent;
HALLS.forEach(h=>{h.height=Math.max(h.height,MIN_EAVE_HEIGHT);});
export const REFERENCE_TREE={s:26.8,d:9.0,size:1.85,form:"spreading" as const};
// The Rainbow Bridge crosses strictly perpendicular (-90°) to the Bian River,
// with the main Bridge Avenue continuing straight off both ends of the arch.
const near={s:9.0,d:6.4},far={s:9.0,d:-7.6};
export const BRIDGE={near,far,width:3.4,rise:2.2,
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
  const desired=-Math.PI/2;
  return BRIDGE.angle+(desired-BRIDGE.angle)*Math.min(1,excess/APPROACH_TRANSITION);
}
export function bridgePoint(x:number,lateral=0):PassagePoint{
  const sign=x<0?-1:1,half=BRIDGE.length/2;
  let s=BRIDGE.center.s+Math.max(-half,Math.min(half,x))*Math.cos(BRIDGE.angle);
  let d=BRIDGE.center.d+Math.max(-half,Math.min(half,x))*Math.sin(BRIDGE.angle);
  const excess=Math.max(0,Math.abs(x)-half),curve=Math.min(excess,APPROACH_TRANSITION);
  if(excess>0){
    const desired=-Math.PI/2;
    const rate=(desired-BRIDGE.angle)/APPROACH_TRANSITION;
    if(Math.abs(rate)<1e-6){
      s+=sign*excess*Math.cos(BRIDGE.angle);
      d+=sign*excess*Math.sin(BRIDGE.angle);
    }else{
      s+=sign*(Math.sin(BRIDGE.angle+rate*curve)-Math.sin(BRIDGE.angle))/rate;
      d+=sign*(Math.cos(BRIDGE.angle)-Math.cos(BRIDGE.angle+rate*curve))/rate;
      if(excess>curve){s+=sign*(excess-curve)*Math.cos(desired);d+=sign*(excess-curve)*Math.sin(desired);}
    }
  }
  const angle=streetAngle(x);
  return {s:s-lateral*Math.sin(angle),d:d+lateral*Math.cos(angle)};
}
// Looser browsing groups leave gaps between counters and river watchers.
export const BRIDGE_PEOPLE_PER_SIDE = 20;
// A seller and customer straddle the centre of a real counter. The simulation
// and the rendered figures must reserve the very same piece of deck.
const counters = [-5.6,-4.18,-2.8,-1.45,0,2.8,4.22,5.6];
export function bridgeStation(i:number) {
  const group=Math.floor(i/8),role=Math.floor(i/2)%4;
  const shift=(i%2?1:-1)*.085;
  return (group-2)*2.8+shift+[-.90,-.226,.226,.81][role];
}
export const BRIDGE_SHOPS = [-1, 1].flatMap((side) =>
  Array.from({ length: 8 }, (_, i) => {
    const station = 1 + i * 4;
    return {
      x: counters[i]+side*.085,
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
  {s:-18.8,d:-5.2,length:4.1,width:1.5,cabin:true,angle:.68},
  {s:-14.5,d:-6.0,length:2.31,width:1,cabin:false,angle:1.05},
  {s:-3.5,d:-0.8,length:5.32,width:1.1,cabin:false,angle:-.12},
  {s:29.0,d:2.6,length:2.33,width:.8,cabin:false,angle:-.04},
];
