import * as THREE from "three";
import {
  BRIDGE,
  TERRAIN_BOUNDS,
  bridgePoint,
  type BankSide,
  type PassagePoint,
} from "./passageLayout";
import { bankCenter } from "./passageSpace";

// Riverside crossroads street runs parallel to the curving west riverbank
// between 34/33/29 and 31/23/7, meeting the E-W shop/inn street cleanly.
export const CROSSROADS_ROUTES = [
  [[-102, 7.8], [-82,7.8], [-68,7.8], [-58, 7.8], [-45, 7.8], [-35.8, 7.8], [-27.5, 8.2], [-19.2, 8.6], [-17.8, 12.6], [-12.0, 12.6], [-4.0, 12.6], [3.5, 12.6], [6.4, 12.6]],
  [[-46.0, -30], [-40.0, -15.8], [-37.2, -9.5], [-34.6, -2.9], [-35.8, 4.0], [-35.8, 7.8], [-35.8, 16.0], [-35.8, 28.0]],
];

const half = BRIDGE.length / 2;
const routeKnots = [
  -40,
  ...Array.from({ length: 9 }, (_, i) => -half - 2 + i * 0.25),
  half,
  ...Array.from({ length: 8 }, (_, i) => half + (i + 1) * 0.25),
  40,
];
export const STREET_ROAD_SEGMENTS = routeKnots
  .slice(1)
  .map((q, i) => ({
    a: bridgePoint(routeKnots[i]),
    b: bridgePoint(q),
    width: routeKnots[i] >= half + 2 ? 1.1 : 1.85,
  }));

// Bank lanes share the walkers' set-back centre line, simplified to a few
// chords. Runs end where the lane leaves the painted terrain.
export const BANK_LANE_HALF_WIDTH = 0.42;
function simplify(points: PassagePoint[], tolerance: number): PassagePoint[] {
  if (points.length < 3) return points;
  const a = points[0],
    b = points.at(-1)!,
    ds = b.s - a.s,
    dd = b.d - a.d,
    length = Math.hypot(ds, dd) || 1;
  let worst = 0,
    index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const e = Math.abs((points[i].s - a.s) * dd - (points[i].d - a.d) * ds) / length;
    if (e > worst) (worst = e), (index = i);
  }
  if (worst <= tolerance) return [a, b];
  return [
    ...simplify(points.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(index), tolerance),
  ];
}
export const BANK_LANE_RUNS: PassagePoint[][] = (
  ["near", "far"] as BankSide[]
).flatMap((side) => {
  const runs: PassagePoint[][] = [];
  let run: PassagePoint[] = [];
  const { sMin, sMax, dMin, dMax } = TERRAIN_BOUNDS;
  for (let s = sMin; s <= sMax + 1e-6; s += 0.05) {
    const p = { s, d: bankCenter(side, s) };
    if (p.d > dMin - 0.5 && p.d < dMax + 0.5) run.push(p);
    else if (run.length) runs.push(run), (run = []);
  }
  if (run.length) runs.push(run);
  return runs.filter((r) => r.length > 1).map((r) => simplify(r, 0.05));
});
// Continue the painted cross street through the market into the main
// approach. The walkers turn back at the stalls, short of this junction.
const paintedCrossroads = CROSSROADS_ROUTES.map((route, r) =>
  route.map(([s, d], i) => [r === 0 && i === route.length - 1 ? BRIDGE.center.s : s, d]),
);
export const ROAD_TERMINI = [
  bridgePoint(-40),
  bridgePoint(40),
  ...BANK_LANE_RUNS.flatMap((run) => [run[0], run.at(-1)!]),
  ...paintedCrossroads.flatMap((route) =>
    [route[0], route.at(-1)!].map(([s, d]) => ({ s, d })),
  ),
];
export const ROAD_SEGMENTS = [
  ...STREET_ROAD_SEGMENTS,
  ...BANK_LANE_RUNS.flatMap((run) =>
    run.slice(1).map((b, i) => ({ a: run[i], b, width: BANK_LANE_HALF_WIDTH })),
  ),
  ...paintedCrossroads.flatMap((route, r) =>
    route.slice(1).map(([s, d], i) => ({
      a: { s: route[i][0], d: route[i][1] },
      b: { s, d },
      width: r === 0 ? (s<=-58?1.75:.95) : 1.15,
    })),
  ),
];
export const roadUniforms = {
  roadSegments: {
    value: ROAD_SEGMENTS.map(
      (r) => new THREE.Vector4(r.a.s, r.a.d, r.b.s, r.b.d),
    ),
  },
  roadWidths: { value: ROAD_SEGMENTS.map((r) => r.width) },
};
// Measure each route once in scroll coordinates. Keep the closest cart
// centreline separate from the union of the shoulders at junctions.
export const roadShader = `
 uniform vec4 roadSegments[${ROAD_SEGMENTS.length}];
 uniform float roadWidths[${ROAD_SEGMENTS.length}];

 vec3 wornRoad(vec2 p, vec3 yard, vec3 clay, vec3 ink, float colorAmount) {
  float edge=100., width=1., wheel=100.;
  vec2 wander=.13*vec2(noise(vec3(p*.64,1.3)),noise(vec3(p*.72,7.1)))-.065;
  for(int i=0;i<${ROAD_SEGMENTS.length};i++){
   vec2 a=roadSegments[i].xy,delta=roadSegments[i].zw-a;
   float t=clamp(dot(p-a,delta)/max(dot(delta,delta),.000001),0.,1.);
   float radius=length(p-a-delta*t), w=roadWidths[i];
   if(radius-w<edge){edge=radius-w;width=w;}
   if(w>.8){
    vec2 swung=p-a+wander;
    float f=clamp(dot(swung,delta)/max(dot(delta,delta),.000001),0.,1.);
    wheel=min(wheel,abs(length(swung-delta*f)-.159));
   }
  }
  // Broad blooms of earth and a dry, broken mineral grain. Fade the
  // smallest marks as they reach pixel size to avoid shimmer on orbit.
  float pixel=max(length(dFdx(p)),length(dFdy(p)));
  float close=1.-smoothstep(.014,.095,pixel);
  float loam=noise(vec3(p*.49,6.3));
  float clods=noise(vec3(p*2.35,8.2));
  vec2 tilted=mat2(.8,.6,-.6,.8)*p;
  float grit=noise(vec3(tilted*13.7,2.8));
  float mottling=(loam-.5)*.64+(clods-.5)*.29+(grit-.5)*.21*close;
  float drift=(noise(vec3(p*.79,2.4))-.5)*.74+(clods-.5)*.37+(grit-.5)*.13;
  float shoulder=edge+drift*min(1.,width);
  float softness=mix(.39,.72,clamp(width-.4,0.,1.))+.25*(loam-.5);
  float road=1.-smoothstep(-softness,softness+.12,shoulder);
  float fringe=1.-smoothstep(.04,softness+.39,abs(shoulder));
  float scuffs=noise(vec3(p*vec2(3.2,7.5),3.9));
  float growth=smoothstep(.46,.8,loam*.57+clods*.31+grit*.12);
  vec3 weeds=mix(yard*.69,vec3(.239,.27,.126),colorAmount);
  vec3 soil=mix(yard, weeds, (.11+.47*growth)*(1.-road));
  soil*=.935+mottling*.74;
  // Drier dust along the travelled centre, a darker damp lip where
  // material is pushed out. Preserve a broad wash through intersections.
  vec3 packedEarth=clay*(1.024+mottling*.55+(scuffs-.5)*.17);
  packedEarth=mix(packedEarth,ink,.13*fringe*(.34+.87*clods));
  vec3 earth=mix(soil,packedEarth,.88*road);
  earth*=1.-fringe*(.032+.105*growth);
  // Cart axles are 0.317 units wide. Break the grooves where dry dust
  // covers them and soften their widths at glancing camera angles.
  float rut=abs(wheel-.017*(clods-.5));
  float groove=1.-smoothstep(.004,.03+min(.068,pixel*.53),rut);
  float wheelWear=smoothstep(.39,.76,clods*.7+loam*.3+.23*(grit-.5));
  earth*=1.-groove*wheelWear*(.075+.265*close);
  float gravel=smoothstep(.745,.94,grit)*(.12+.25*fringe+.065*growth);
  earth=mix(earth,ink,gravel*close);
  // Clusters of tiny flints and dry chaff near the margins. Each mark
  // has a warm upper face and a short contact shadow in the dirt.
  vec2 q=tilted*vec2(5.9,8.3);
  vec2 id=floor(q);
  float seed=hash(vec3(id,3.1));
  vec2 pebble=fract(q)-.5+.5*vec2(seed-.5,hash(vec3(id,6.))-.5);
  pebble.x+=pebble.y*(2.*seed-1.);
  float size=.063+.134*fract(seed*45.);
  float aa=clamp(pixel*3.,.012,.15);
  float bed=smoothstep(.5,.86,clods*.55+scuffs*.45);
  float scatter=close*step(.38,seed)*(.06+bed+.47*fringe);
  float rim=1.-smoothstep(size-aa,size+aa,length(pebble-vec2(.034,.054)));
  float chip=1.-smoothstep(size-aa,size+aa,length(pebble));
  earth=mix(earth,ink,.44*scatter*rim);
  earth=mix(earth,mix(ink,vec3(.76,.645,.437),.22+seed*.76),.57*scatter*chip);
  return earth;
 }
`;
