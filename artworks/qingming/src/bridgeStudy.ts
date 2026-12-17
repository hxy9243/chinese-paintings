import {gateDistrict} from "./westGate";
import {buildRoadAnimal} from "./roadAnimals";
import {palm,reach} from "./livingActions";
import { walkCycle,browse,inspectWare,shelterInk,groundInk,sweepOar,haulLine } from "./livingActions";
import * as THREE from "three";
import {buildScrollTree, type Crown} from "./referenceTrees";
import {varyHouseWash,buildCrossroadsHouse,buildDistantReferenceHouse,buildReferenceHouse} from "./crossroadsArchitecture";
import {buildReferenceCoveredCart} from "./referenceStreetObjects";
import {createCrossroadsGround,CROSSROADS_PEOPLE,CROSSROADS_CARTS,loiterPose} from "./crossroads";
import {buildFestoonGate, buildCanopyStall, buildOrnateGate, boatCrewStations, addCrewEquipment, buildLoweringRig, updateLoweringRig} from "./referenceDetails";
import {setScenePalette,getScenePalette,setSceneArtStyle,getSceneArtStyle,type ScenePalette,type ArtStyleId} from "./scenePalette";
import { buildReferenceBoat, addReferenceArchitecture, type TreeForm } from "./referenceAssets";
import { REFERENCE_AZIMUTH, scrollPoint } from "./scrollLayout";
import {
  paintMaterial,
  paintingAmount,
  waterTime, hullWashes,
  createDryInk,
  brushEdges,
} from "./paintMaterial";
import {
  shoreDepth,
  shoreAtArc,
  shoreLength,
  TERRAIN_BOUNDS,
  HALLS,
  BOATS,
  bridgeCoordinates,
  BRIDGE,
  bridgeHeight,
  bridgePoint,
  GROUND_Y,
  PERSON_SCALE,
  PERSON_WIDTH_SCALE,
  BRIDGE_RAIL_HEIGHT,
  MIN_EAVE_HEIGHT,
  REFERENCE_TREE,
} from "./passageLayout";
import {
  BUILDING_KINDS,
  NATURE,
  CARTS,
  CART_KINDS,
  cartPose,
  FEATURE_TREES,
  MARKET,
  STATIC_PEOPLE,
  WALKER_COUNT,
  BRIDGE_WALKERS,
  BRIDGE_OBSERVERS,
  boatPose,
  walkPose,
  residentPose,
  observerPose,
  SHOP_VISITORS,
  shopperPose,
  MAIN_STREET_RIDERS,
  mainRiderPose,
  STREET_RIDERS,
  streetRiderPose,
  type BuildingKind,
} from "./passageLife";
import { MOORED_BOATS, mooredBoatPose, mooringAnchor } from "./moorings";
import { rigBridgeDistance } from "./boatNavigation";
import { MAIN_STREET, segmentDistance } from "./passageSpace";
import { createCrowd } from "./crowd";
import { FIGURE_TYPES } from "./figureTypes";
import { buildFigure, FIGURE_HEIGHT } from "./figures";
import { marketStall, bridgeMarket, marketParasol, MARKET_TYPES } from "./marketModels";
import { chooseDetail, dragDetail, projectedHeightPixels, type DetailLevel } from "../../../packages/scene-kit/lod";
import { idleMotion } from "./peopleMotion";
import { bridgeActivity, bridgeRole, bridgeVariant } from "./bridgeActivity";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createBoatWakes } from "./boatWakes";
import { bankSection, buildBankFace, buildBridgeFoundations } from "./riverbanks";
import { riverGeometry } from "./riverSurface";

// A shallow, camera-constrained diorama. Hidden façades are intentionally plain.
// The original passage runs from the near lower-left approach to the far upper-right.
export const VIEW_ANGLE = REFERENCE_AZIMUTH;
export const DEFAULT_VIEW_ANGLE = 0;
export const CAMERA_LIMITS = { yaw: 85, pitchMin: -27, pitchMax: 45, roll: 45 } as const;
// Elevation ranges from 8° to 80° above ground.
export const ELEVATION = THREE.MathUtils.degToRad(55);
const ink = createDryInk();

const mat = paintMaterial;
const wood = mat(0x9f814f),
  dark = mat(0x514a3b),
  plaster = mat(0xc8b486),
  roof = mat(0x786746);
const linen = mat(0xc7b991),
  green = mat(0x858167),
  pale = mat(0xa49e7e);
function mesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  outline = true,
) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  if (outline) m.add(new THREE.LineSegments(brushEdges(geo), ink));
  return m;
}
function box(
  p: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  m = wood,
) {
  return mesh(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
}
function beam(
  p: THREE.Object3D,
  a: number[],
  b: number[],
  r = 0.035,
  m = wood,
) {
  const from = new THREE.Vector3(...a),
    to = new THREE.Vector3(...b),
    delta = to.clone().sub(from);
  const obj = mesh(
    p,
    new THREE.CylinderGeometry(r * 0.8, r, delta.length(), 5),
    m,
    ...from.clone().add(to).multiplyScalar(0.5).toArray(),
  );
  obj.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    delta.normalize(),
  );
  return obj;
}
let geometryDetail: DetailLevel = 2;
// Curved, asymmetric forks replace radial branch sprays and billboard crowns.
function characterTree(parent: THREE.Object3D,x:number,z:number,form:TreeForm,seed:number,leafy=false,crown?:Crown){
  const tree=buildScrollTree(form,seed,geometryDetail,form==="spreading",leafy,crown);
  tree.position.set(x,GROUND_Y,z);parent.add(tree);return tree;
}
function tree(parent:THREE.Object3D,x:number,z:number,leafy:boolean){
  const tree=buildScrollTree('sapling',x+z*.37,geometryDetail,false,leafy);
  tree.position.set(x,GROUND_Y,z);parent.add(tree);return tree;
}
function riversideNature(parent: THREE.Group) {
  for (const n of NATURE) {
    const p = scrollPoint(n.s, n.d);
    if (n.kind === "bare" || n.kind === "spring") {
      const t =
        n.kind === "spring"
          ? tree(parent, p.x, p.z, true)
          : characterTree(
              parent,
              p.x,
              p.z,
              n.s < 0 ? "sapling" : "pollard",
              n.s,
            );
      t.scale.set(n.size * 0.85, n.size * 1.1, n.size * 0.85);
      continue;
    }
    if (n.kind === "willow") {
      const willow = characterTree(parent,p.x,p.z,"sapling",n.s,true,"willow");
      willow.scale.setScalar(n.size * .86);
      continue;
    }
    const g = new THREE.Group();
    g.position.set(p.x, GROUND_Y, p.z);
    g.scale.setScalar(n.size);
    parent.add(g);
    if (n.kind === "rock") {
      const rock = mesh(
        g,
        new THREE.DodecahedronGeometry(0.16, 0),
        pale,
        0,
        0.07,
        0,
      );
      rock.scale.set(1.6, 0.6, 0.9);
    } else if (n.kind === "reed") {
      for (let j = 0; j < 9; j++) {
        const angle = j * 2.4,
          reach = 0.09 + j * 0.007;
        beam(
          g,
          [Math.sin(j) * 0.055, 0, Math.cos(j) * 0.055],
          [
            Math.cos(angle) * reach,
            0.13 + (j % 3) * 0.07,
            Math.sin(angle) * reach,
          ],
          0.005,
          green,
        );
      }
    }
  }
}
// A riding horse shares the cart horse's modelling; it carries a saddle and a
// mounted figure instead of shafts and a cart.
type TrafficKind = (typeof CART_KINDS)[number] | "riding-horse";
export const RIDING_HORSE_SCALE = 0.5;
// Local x of the horse's middle; riders are placed by that point.
export const RIDING_HORSE_CENTRE = 0.75;
function horseCart(parent: THREE.Group, index: number, kind: TrafficKind = CART_KINDS[index], clip = true) {
  const layout = CARTS[index % CARTS.length];
  const g = new THREE.Group();
  g.position.copy(scrollPoint(layout.s, layout.d));
  g.position.y = GROUND_Y;
  g.rotation.y = REFERENCE_AZIMUTH - layout.angle;
  g.scale.setScalar(0.4);
  parent.add(g);
  g.userData.trafficKind=kind;
  const wheels:THREE.Group[]=[];
  const harness=kind==="donkey-cart"?.86:kind==="ox-cart"?.84:1;
  if(kind!=="pack-horse"&&kind!=="riding-horse"){
  for(const z of [-.277,.277]){
    if(kind==="handcart")beam(g,[-1.2,.42,z],[.97,.997,z],.025,wood);
    else {
      beam(g,[-1.19,.375,z],[1.056,.885*harness,z],.024,wood);
      beam(g,[.947,.857*harness,z],[1.096,1.035*harness,z*.82],.015,dark);
    }
  }
  if(kind!=="handcart"){
    box(g,.29,.043,.5,-.12,.132,0,wood);
    for(const z of [-.235,.235])beam(g,[-.43,.43,z],[-.11,.13,z],.02,dark);
  }
  box(g, 1.05, 0.1, 0.64, -0.85, 0.43, 0);
  for (const z of [-0.31, 0.31]) {
    box(g, 1.08, 0.23, 0.04, -0.85, 0.58, z);
    const wheel = new THREE.Group();
    wheel.position.set(-0.94, 0.3, z * 1.28);
    wheel.name = "cart-wheel";
    g.add(wheel);
    mesh(wheel, new THREE.TorusGeometry(0.29, 0.025, 5, 16), dark);
    for (let j = 0; j < 10; j++) {
      const a = (j / 10) * Math.PI * 2;
      beam(
        wheel,
        [0, 0, 0],
        [Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0],
        0.012,
      );
    }
    wheels.push(wheel);
  }
  // A mat hood runs lengthwise. Its spring line sits on the wagon rails.
  if (kind==="covered-cart") {
    const hood=mesh(g,new THREE.CylinderGeometry(.34,.34,.86,22,1,true,Math.PI,Math.PI),linen,-.966,.685,0,false);
    hood.rotation.z=-Math.PI/2;
    for(let k=0;k<=4;k++){
      const rib=mesh(g,new THREE.TorusGeometry(.345,.012,5,20,Math.PI),wood,-1.398+.216*k,.685,0,false);
      rib.rotation.y=Math.PI/2;
    }
  }else {
    for(let i=0;i<3;i++){
      const sack=mesh(g,new THREE.SphereGeometry(.2,12,8),linen,-1.18+i*.238,.62,0,false)
      sack.scale.set(.74,.82,1.28);
      beam(g,[-1.18+i*.238,.783,-.084],[-1.18+i*.238,.783,.084],.008,dark)
    }
  }
  for(const z of [-.31,.31]){
    beam(g,[-1.4,.725,z],[-.323,.725,z],.019,dark);
    for(const x of [-1.36,-.936,-.369])beam(g,[x,.415,z],[x,.749,z],.023,wood);
  }
  beam(g,[-.94,.31,-.451],[-.94,.31,.451],.048,dark);
  }
  if(kind==="riding-horse")g.scale.setScalar(RIDING_HORSE_SCALE);
  wheels.forEach(w=>{g.remove(w);w.position.y=.315;});
  batchStatic(g);
  wheels.forEach(w=>{batchStatic(w);g.add(w)});
  const animal=kind==="handcart"?null:buildRoadAnimal(g,kind,index);
  // Allow room for the driver’s footboard and a full backswing of the hind legs.
  if(animal&&kind!=="riding-horse"&&kind!=="pack-horse")animal.root.position.x=.223;
  // Reins run between the moving bit rings and actual hand bones.
  const links=animal?(kind==="pack-horse"?[1]:[-1,1]).map(side=>{
    const geo=new THREE.BufferGeometry().setAttribute("position",new THREE.BufferAttribute(new Float32Array(9*3),3));
    const rein=new THREE.Line(geo,ink);
    rein.frustumCulled=false;rein.name="rein";g.add(rein);
    return {side,geo};
  }):[];
  // Clip the traffic to the same rounded ground boundary. Each train wraps
  // only after its entire horse, cart and driver have left that boundary.
  const materials = new Map<THREE.Material, THREE.ShaderMaterial>();
  if (clip) g.traverse((n) => {
    if (!(n instanceof THREE.Mesh || n instanceof THREE.Line)) return;
    const original = n.material as THREE.ShaderMaterial;
    let material = materials.get(original);
    if (!material) {
      material = original.clone();
      material.uniforms = original.uniforms;
      material.fragmentShader = material.fragmentShader.replace(
        "void main(){",
        `void main(){
        float roadS=point.x*.64278761+point.z*.76604444;
        float roadD=-point.x*.76604444+point.z*.64278761;
        if(length(vec2(max(0.,abs(roadS)-16.),max(0.,abs(roadD)-8.)))>6.)discard;
      `,
      );
      materials.set(original, material);
    }
    n.material = material;
  });
  g.name = "horse-cart";
  function reins(p:Parameters<typeof reach>[0]){
    if(!animal){
      for(const right of [false,true]){
        const handle=g.localToWorld(new THREE.Vector3(.915,.982,right?-.277:.277));
        reach(p,right,handle,1,palm(p,right));
      }
      return;
    }
    for(const {side,geo} of links){
      const right=side<0,elbow=right?p.rightElbow:p.leftElbow;
      const grip=g.worldToLocal(elbow.localToWorld(palm(p,right)));
      const bit=g.worldToLocal(animal.poll.localToWorld(new THREE.Vector3(.283,-.233,side*.085)));
      const a=geo.getAttribute("position");
      for(let j=0;j<=8;j++){
        const f=j/8,sag=4*f*(1-f);
        const at=bit.clone().lerp(grip,f);
        a.setXYZ(j,at.x,at.y-sag*.067,at.z+side*sag*(kind==="riding-horse"?.079:.193));
      }
      a.needsUpdate=true;
    }
  }
  return {group:g,wheels,animal,reins};
}
// Batch the static model: details should not require hundreds of draw calls.
// Architecture can have many washes in a single building. Pack the two
// pigment values per vertex so changing palettes still costs one draw per
// shader family. Keep materials with other shader behaviour separate.
const timberBatch=paintMaterial(0x73563c,false,false,false,undefined,true);
function batchStatic(group: THREE.Group, packTimber=false) {
  group.updateWorldMatrix(true, true);
  const inverse = group.matrixWorld.clone().invert();
  const batches = new Map<
    THREE.Material,
    { geometries: THREE.BufferGeometry[]; lines: boolean }
  >();
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line)) return;
    let material = obj.material as THREE.Material;
    let geometry = obj.geometry.clone();
    if (obj instanceof THREE.Line && !(obj instanceof THREE.LineSegments)) {
      const source = geometry.getAttribute("position"),
        positions: number[] = [];
      for (let i = 0; i < source.count - 1; i++)
        for (const index of [i, i + 1])
          positions.push(
            source.getX(index),
            source.getY(index),
            source.getZ(index),
          );
      geometry.dispose();
      geometry = new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3),
      );
    }
    if (geometry.index) {
      const flat = geometry.toNonIndexed();
      geometry.dispose();
      geometry = flat;
    }
    geometry.applyMatrix4(inverse.clone().multiply(obj.matrixWorld));
    geometry.deleteAttribute("uv");
    if(packTimber && obj instanceof THREE.Mesh && material instanceof THREE.ShaderMaterial &&
       material.uniforms.surfaceKind?.value>=5 && !geometry.hasAttribute("silkWash")){
      for(const [attr,key] of [["silkWash","pigment"],["mineralWash","alternatePigment"]]){
        const tint=material.uniforms[key].value as THREE.Color;
        // One extra normalized byte on mineralWash distinguishes clay from
        // wood without splitting each building into additional draw calls.
        const stride=attr==="mineralWash"?4:3;
        const roofPart=Math.round((material.uniforms.surfaceKind.value-5)*127.5);
        const data=new Uint8Array(stride*geometry.attributes.position.count);
        const r=Math.round(255*tint.r),g=Math.round(255*tint.g),b=Math.round(255*tint.b);
        for(let j=0;j<data.length;j+=stride){
          data[j]=r;data[j+1]=g;data[j+2]=b;
          if(stride===4)data[j+3]=roofPart;
        }
        geometry.setAttribute(attr,new THREE.BufferAttribute(data,stride,true));
      }
      material=timberBatch;
    }
    const batch = batches.get(material) ?? {
      geometries: [],
      lines: obj instanceof THREE.Line,
    };
    batch.geometries.push(geometry);
    batches.set(material, batch);
  });
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line)
      obj.geometry.dispose();
  });
  group.clear();
  batches.forEach(({ geometries, lines }, material) => {
    const merged = mergeGeometries(geometries);
    geometries.forEach((g) => g.dispose());
    if (merged) {
      const drawable = lines ? new THREE.LineSegments(merged, material) : new THREE.Mesh(merged, material);
      const uniforms=(material as THREE.ShaderMaterial).uniforms;
      if(uniforms?.ground?.value)drawable.renderOrder=uniforms.water?.value ? -3 : -2;
      group.add(drawable);
    }
  });
}
export function person(parent: THREE.Object3D, variant: number, walking = false, detail: DetailLevel = 2) {
  return buildFigure(parent, variant, walking, detail, batchStatic);
}

// Authored in the horizontal/depth basis of the supplied crop, not repeated districts.
function bank(parent: THREE.Group, side: "near" | "far") {
  const shape = new THREE.Shape();
  const direction = side === "far" ? 1 : -1;
  const coast: number[][] = [];
  for(let l=0;l<=shoreLength(side)+.001;l+=.12){
    const p=bankSection(side,shoreAtArc(side,l),0);
    coast.push([THREE.MathUtils.clamp(p.s,TERRAIN_BOUNDS.sMin,TERRAIN_BOUNDS.sMax),THREE.MathUtils.clamp(p.d,TERRAIN_BOUNDS.dMin,TERRAIN_BOUNDS.dMax)]);
  }
  // Continue dry land beyond the crop without joining the opposite bank.
  const back=side==="far"?TERRAIN_BOUNDS.dMin:TERRAIN_BOUNDS.dMax;
  // The Bian has turned away here. Extend only the dry western plain.
  const expanded=side==="near" ? [[-102,TERRAIN_BOUNDS.dMin],...coast,[TERRAIN_BOUNDS.sMax,back],[-102,back]]
    : [...coast,[TERRAIN_BOUNDS.sMax,back],[TERRAIN_BOUNDS.sMin,back]];
  expanded.forEach(([x,z],i)=>{
    const p=scrollPoint(x,z);
    if(i===0)shape.moveTo(p.x,-p.z);else shape.lineTo(p.x,-p.z);
  });
  shape.closePath();
  const ground = mesh(
    parent,
    new THREE.ShapeGeometry(shape),
    mat(0xb09a6d, true, true),
    0,
    GROUND_Y,
    0,
    false,
  );
  // Keep buried faces (the masonry returns and the underside of the
  // approach) behind the street surface even at grazing camera angles.
  ground.material.depthWrite = true;
  ground.rotation.x = -Math.PI / 2;
  const face=buildBankFace(side);batchStatic(face);parent.add(face);
  const marks: THREE.Vector3[] = [];
  for(let s=-21.8;s<21.8;s+=.16){
    if(Math.sin(s*5.1)+Math.sin(s*13.)<-.3)continue;
    for(const t of [0,.10]){
      const d=bankSection(side,s+t,0).d-direction*.012;
      const p=scrollPoint(s+t,d);p.y=GROUND_Y+.006;marks.push(p);
    }
  }
  const contour = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(marks),createDryInk(.12));
  parent.add(contour);

}
export function hall(
  parent: THREE.Group,
  s: number,
  d: number,
  w: number,
  depth: number,
  h: number,
  turn = 0,
  kind: BuildingKind = "dwelling",
  gableRoof = false,
) {
  h = Math.max(h, MIN_EAVE_HEIGHT);
  const g = new THREE.Group();
  parent.add(g);
  g.position.copy(scrollPoint(s, d));
  g.position.y = GROUND_Y;
  g.rotation.y = turn;
  if(kind==="cross-shop"||kind==="cross-house"){g.add(buildCrossroadsHouse(w,depth,h,kind==="cross-shop"));return g;}
  if (kind === "ornate-gate") { g.add(buildOrnateGate(w,depth,h)); return g; }
  if (kind === "festoon-gate") { g.add(buildFestoonGate(w,depth,h)); return g; }
  if (kind === "canopy-stall") { g.add(buildCanopyStall(w,depth)); return g; }
  if (kind === "upper-storey") {
    g.name="two-storey-balcony-house";
    const floor=h+.12;
    // Open ground-floor shop and visible floor beams; the upper hall is narrower
    // than the balcony envelope so screens and railing have genuine depth.
    box(g,w,.09,depth,0,.045,0,plaster);
    for(let x=-w/2;x<=w/2+.001;x+=w/4)for(const z of [-depth*.43,depth*.43])
      beam(g,[x,0,z],[x,floor,z],.047,dark);
    box(g,w,.10,depth,0,floor,0,wood);
    box(g,w,h*.6,.06,0,h*.3,-depth*.43,plaster);
    for(const x of [-w*.25,w*.25])box(g,w*.35,.08,.55,x,.51,0,wood);
    for(const side of [-1,1]){
      box(g,.055,h*.62,depth*.84,side*w*.5,h*.31,0,plaster);
      for(let bay=0;bay<3;bay++){
        const x=(bay-1)*w*.29;
        if(bay===1)continue;
        box(g,w*.22,h*.3,.035,x,h*.15,depth*.43,wood);
        for(let slat=0;slat<5;slat++)beam(g,[x-w*.1+slat*w*.05,h*.3,depth*.43],[x-w*.1+slat*w*.05,h*.8,depth*.43],.008,dark);
      }
    }
    const upper=hall(new THREE.Group(),0,0,w*.88,depth*.69,h*.89,0,"gallery",true);
    upper.position.set(0,floor+.05,-depth*.055);g.add(upper);
    for(const side of [-1,1]){
      for(let j=0;j<=16;j++){
        const x=-w*.49+j*w*.98/16;
        beam(g,[x,floor,side*depth*.48],[x,floor+.39,side*depth*.48],.012,dark);
      }
      for(const y of [.16,.4])beam(g,[-w*.49,floor+y,side*depth*.48],[w*.49,floor+y,side*depth*.48],.018);
      for(const x of [-w*.49,w*.49])for(const y of [.16,.4])
        beam(g,[x,floor+y,-depth*.48],[x,floor+y,depth*.48],.018);
    }
    // Open shutters and a hanging sign identify the occupied upper storey.
    for(const x of [-w*.27,w*.27]){
      const shutter=box(g,.29,.5,.035,x,floor+.68,depth*.31,wood);shutter.rotation.y=.4;
    }
    box(g,.22,.47,.025,w*.36,.92,depth*.48,linen);
    return g;
  }
  if (kind === "compound") {
    const rear = hall(g, 0, 0, w * 0.9, depth * 0.35, h, 0, "dwelling");
    rear.position.set(0, 0, -depth * 0.28);
    const wing = hall(g, 0, 0, depth * 0.5, w * 0.27, h * 0.74, Math.PI/2, "warehouse");
    wing.position.set(-w * 0.31, 0, depth * 0.14);
    // Low yard wall and a recessed gate rather than another enclosed hall.
    box(
      g,
      w * 0.55,
      h * 0.27,
      0.08,
      w * 0.17,
      h * 0.135,
      depth * 0.42,
      plaster,
    );
    const gateH=MIN_EAVE_HEIGHT*.94;
    box(g, 0.38, gateH, 0.06, w * 0.16, gateH/2, depth * 0.43, dark);
    box(g, 0.53, 0.065, 0.28, w * 0.16, gateH+.035, depth * 0.42, roof).name="entry-lintel";
    for(const side of [-1,1])beam(g,[w*.16+side*.23,0,depth*.42],[w*.16+side*.23,gateH,depth*.42],.02,dark);
    for (let i = 0; i < 3; i++)
      mesh(
        g,
        new THREE.CylinderGeometry(0.11, 0.09, 0.17, 8),
        linen,
        w * 0.12 + i * 0.24,
        0.085,
        0,
      );
    return g;
  }
  if (kind === "courtyard") {
    for (const side of [-1, 1]) {
      const wing = hall(g, 0, 0, depth * 0.92, w * 0.27, h * 0.86, Math.PI/2);
      wing.position.set(side * w * 0.34, 0, 0);
    }
    const rear = hall(g, 0, 0, w * 0.36, depth * 0.28, h);
    rear.position.set(0, 0, -depth * 0.35);
    for (const side of [-1, 1])
      box(
        g,
        w * 0.1,
        MIN_EAVE_HEIGHT*.94,
        0.1,
        side * w * 0.18,
        MIN_EAVE_HEIGHT*.47,
        depth / 2,
        plaster,
      );
    box(g, w * 0.24, 0.07, 0.34, 0, MIN_EAVE_HEIGHT*.94+.035, depth / 2, roof).name="entry-lintel";
    return g;
  }
  if (kind === "openhall") {
    // Open-front trading shelter: daylight between posts, benches and a back screen.
    box(g, w, h * 0.72, 0.045, 0, h * 0.36, -depth / 2, wood);
    for (const side of [-1, 1]) {
      box(g, 0.045, h * 0.46, depth, (side * w) / 2, h * 0.23, 0, plaster);
      box(g, w * 0.36, 0.07, depth * 0.22, side * w * 0.25, h * 0.25, 0, wood);
    }
    for (let i = 0; i <= 4; i++) {
      const x = -w / 2 + (i * w) / 4;
      beam(g, [x, 0, depth / 2], [x, h, depth / 2], 0.032);
      beam(
        g,
        [x, h * 0.72, depth / 2],
        [x + 0.13, h * 0.94, depth / 2],
        0.016,
        dark,
      );
    }
  } else if(kind==='shed') {
    box(g,w,h,depth,0,h/2,0,wood);
  } else {
    // Front/rear bays are recessed between posts. A complete solid box here
    // erased the open screens, doorways and porch depth visible in the crop.
    box(g,w,.08,depth,0,.04,0,plaster);
    for(const side of [-1,1]){
      if(gableRoof||kind==='warehouse'||kind==='shop'){
        // Leave the gable entrance open; its dark back panel is recessed.
        for(const end of [-1,1])box(g,.055,h,depth*.36,side*w/2,h/2,end*depth*.32,plaster);
        box(g,.055,h*.12,depth*.28,side*w/2,h*.94,0,plaster);
      }else box(g,.055,h,depth,side*w/2,h/2,0,plaster);
      const bays=Math.max(2,Math.ceil(w/.7)),bay=w/bays,z=side*depth/2;
      for(let i=0;i<=bays;i++){
        const x=-w/2+i*bay;box(g,.04,h,.045,x,h/2,z,dark);
        if(i<bays){
          const cx=x+bay/2;
          if(i!==Math.floor(bays/2))box(g,bay-.045,h*.25,.04,cx,h*.125,z,kind==='warehouse'?wood:plaster);
          box(g,bay-.045,h*.12,.04,cx,h*.94,z,plaster);
          const doorway=i===Math.floor(bays/2);
          box(g,bay-.07,h*(doorway?.88:.5),.025,cx,h*(doorway?.44:.5),z-side*.15,dark);
          if(i!==Math.floor(bays/2))box(g,bay*.72,h*.22,.026,cx,h*.37,z-side*.035,wood);
        }
      }
      box(g,w,.045,.05,0,h*.88,z,dark);
    }
  }
  // Low shop/warehouse gables contrast with broad hipped dwelling roofs.
  // Restrained concave eaves follow the crop rather than pagoda silhouettes.
  const gabled = gableRoof || kind === "warehouse" || kind === "shop" || kind === "shed";
  const e = w / 2 + 0.2,
    f = depth / 2 + 0.23;
  const r = gabled ? e : w * 0.29;
  const y = h + 0.1,
    top = h + Math.min(0.64, depth * (gabled ? 0.28 : 0.23));
  const roofY = (t: number) =>
    top + (y - top) * t - Math.sin(t * Math.PI) * 0.065;
  const positions: number[] = [];
  const triangle = (a: number[], b: number[], c: number[]) =>
    positions.push(...a, ...b, ...c);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 10; row++) {
      const t = row / 10,
        u = (row + 1) / 10;
      const a = r + (e - r) * t,
        b = r + (e - r) * u;
      const A = [-a, roofY(t), side * f * t],
        B = [a, roofY(t), side * f * t];
      const C = [b, roofY(u), side * f * u],
        D = [-b, roofY(u), side * f * u];
      triangle(A, B, C);
      triangle(A, C, D);
      if (!gabled) {
        const P = [side * a, roofY(t), -f * t],
          Q = [side * a, roofY(t), f * t];
        const R = [side * b, roofY(u), f * u],
          S = [side * b, roofY(u), -f * u];
        triangle(P, Q, R);
        triangle(P, R, S);
      }
      beam(
        g,
        [-b, roofY(u) + 0.012, side * f * u],
        [b, roofY(u) + 0.012, side * f * u],
        0.005,
        dark,
      );
    }
    for (let i = 0; i <= Math.ceil(w * 10); i++) {
      const x = -e + (2 * e * i) / Math.ceil(w * 10),
        rx = THREE.MathUtils.clamp(x, -r, r);
      const points = Array.from({ length: 11 }, (_, j) => {
        const t = j / 10;
        return new THREE.Vector3(
          rx + (x - rx) * t,
          roofY(t) + 0.008,
          side * f * t,
        );
      });
      g.add(
        new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), ink),
      );
    }
    beam(g, [-e, y - 0.025, side * f], [e, y - 0.025, side * f], 0.027, wood);
    for (let x = -w / 2; x <= w / 2; x += 0.22)
      beam(
        g,
        [x, y - 0.055, side * (f - 0.2)],
        [x, y - 0.025, side * f],
        0.017,
        wood,
      );
    if (gabled) {
      const end = new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          [
            (side * w) / 2,
            h,
            -depth / 2,
            (side * w) / 2,
            top - 0.04,
            0,
            (side * w) / 2,
            h,
            depth / 2,
          ],
          3,
        ),
      );
      end.computeVertexNormals();
      mesh(g, end, kind === "warehouse" ? wood : plaster);
      beam(g, [side * e, y, -f], [side * e, top, 0], 0.024, dark);
      beam(g, [side * e, top, 0], [side * e, y, f], 0.024, dark);
    }
  }
  const geo = new THREE.BufferGeometry().setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geo.computeVertexNormals();
  mesh(g, geo, kind === "shed" ? linen : roof);
  beam(g, [-r, top + 0.025, 0], [r, top + 0.025, 0], 0.028, dark);
  const close=new THREE.Group();close.name='close-only-joinery';g.add(close);
  if(kind!=='shed')addReferenceArchitecture(close,w,depth,h,gabled);
  if (kind === "openhall") {
    beam(
      g,
      [-w / 2, h * 0.9, depth / 2],
      [w / 2, h * 0.9, depth / 2],
      0.035,
      dark,
    );
    return g;
  }
  if (kind === "shed") {
    // Rough vertical boards, a low door, and uneven straw at the eaves.
    for (let x = -w / 2; x < w / 2; x += 0.13)
      beam(g, [x, 0, depth / 2 + 0.02], [x, h, depth / 2 + 0.02], 0.009, dark);
    box(
      g,
      w * 0.24,
      h * 0.90,
      0.028,
      -w * 0.12,
      h * 0.45,
      depth / 2 + 0.04,
      dark,
    );
    for (let x = -e; x < e; x += 0.055)
      for (const side of [-1, 1])
        beam(
          g,
          [x, y + 0.03, side * (f - 0.13)],
          [x + 0.015, y - 0.055 - Math.sin(x * 61) * 0.025, side * f],
          0.008,
          linen,
        );
    return g;
  }
  const frontBays=Math.max(2,Math.ceil(w/.7));
  for (let i = 0; i <= frontBays; i++) {
    const x = -w / 2 + (i * w) / frontBays;
    box(g, 0.037, h, 0.035, x, h / 2, depth / 2 + 0.018, dark);

  }
  for (const side of [-1, 1])
    for (let z = -depth / 2; z <= depth / 2; z += 0.5)
      if(!gabled||Math.abs(z)>depth*.14)box(g, 0.035, h, 0.032, (side * w) / 2, h / 2, z, dark);
  for(let i=0;i<frontBays;i++)if(i!==Math.floor(frontBays/2)){
    const bay=w/frontBays;
    box(g,bay,.032,.035,-w/2+(i+.5)*bay,h*.28,depth/2+.04,dark);
  }
  if (kind === "shop") {
    // Hanging shop board and small wares remain within the roof overhang.
    beam(
      g,
      [-w * 0.36, h * 0.9, depth / 2],
      [-w * 0.36, h * 0.9, depth / 2 + 0.2],
      0.016,
      dark,
    );
    box(g, 0.18, h * 0.38, 0.025, -w * 0.36, h * 0.68, depth / 2 + 0.19, linen);
    for (let i = 0; i < 5; i++) {
      const x = -w * 0.34 + i * w * 0.17;
      mesh(
        g,
        new THREE.CylinderGeometry(0.055, 0.045, 0.09, 8),
        i % 2 ? linen : wood,
        x,
        h * 0.27,
        depth / 2 + 0.14,
      );
    }
    // Deep dark shop bays, counter, and a restrained cloth valance under the eaves.
    for (const x of [-w * 0.3, 0, w * 0.3]) {
      box(g, w * 0.25, h * 0.7, 0.025, x, h * 0.42, depth / 2 + 0.05, dark);
      box(g, w * 0.25, h * 0.23, 0.16, x, h * 0.12, depth / 2 + 0.07, wood);
    }
    const awning = box(g, w * 0.94, 0.035, 0.38, 0, h * 0.96, depth / 2, linen);
    awning.rotation.x = 0.12;
    box(g, w * 0.94, 0.09, 0.025, 0, h * 0.90, depth / 2 + 0.18, linen);
    box(g, 0.14, h * 0.57, 0.035, -w * 0.41, h * 0.65, depth / 2 + 0.09, linen);
  } else if (kind === "gallery") {
    // Balcony corner posts and hanging lanterns distinguish larger tea halls.
    for (const x of [-w * 0.44, w * 0.44]) {
      beam(g, [x, 0, depth / 2 + 0.12], [x, h, depth / 2 + 0.12], 0.032);
      box(g, 0.14, 0.19, 0.12, x, h * 0.76, depth / 2 + 0.13, linen);
    }
    // Screened single-storey veranda: the canopy and central doorway
    // have the same adult clearance as the adjoining shop bays.
    const bay=w/frontBays;
    for(let i=0;i<frontBays;i++)if(i!==Math.floor(frontBays/2)){
      const cx=-w/2+(i+.5)*bay;
      box(g,bay-.06,h*.3,.025,cx,h*.5,depth/2+.05,dark);
      for(let j=0;j<4;j++)box(g,.025,h*.3,.03,cx+(j-1.5)*bay*.2,h*.5,depth/2+.08,wood);
      for(const y of [.36,.64])beam(g,[cx-bay*.43,h*y,depth/2+.08],[cx+bay*.43,h*y,depth/2+.08],.012,wood);
    }
    box(g,w+.25,.055,depth+.28,0,h*.98,0,roof);
  } else if (kind === "warehouse") {
    for (const side of [-1, 1]) {
      box(
        g,
        w * 0.26,
        h * 0.8,
        0.03,
        side * w * 0.2,
        h * 0.4,
        depth / 2 + 0.055,
        dark,
      );
      for (let i = 0; i < 5; i++)
        box(
          g,
          0.035,
          h * 0.78,
          0.035,
          side * w * 0.2 - w * 0.11 + i * w * 0.055,
          h * 0.4,
          depth / 2 + 0.08,
          wood,
        );
    }
  } else {
    for (const x of [-w * 0.27, w * 0.27]) {
      box(g, w * 0.2, h * 0.34, 0.025, x, h * 0.57, depth / 2 + 0.055, dark);
      for (let i = -2; i <= 2; i++)
        box(
          g,
          0.016,
          h * 0.33,
          0.02,
          x + i * w * 0.037,
          h * 0.57,
          depth / 2 + 0.075,
          linen,
        );
      beam(
        g,
        [x - w * 0.1, h * 0.57, depth / 2 + 0.08],
        [x + w * 0.1, h * 0.57, depth / 2 + 0.08],
        0.012,
        linen,
      );
    }
  }
  return g;
}
function workingBoat(
  parent: THREE.Group,
  s: number,
  d: number,
  length: number,
  width: number,
  cabin: boolean,
  turn: number,
) {
  const g = new THREE.Group();
  g.position.copy(scrollPoint(s, d));
  g.rotation.y = turn;
  parent.add(g);
  const style=cabin?'cabin':length>5?'freight':length<3.8?'skiff':'canopy';
  g.userData.boatStyle=style;
  for(const detail of [0,2] as const){
    const model=buildReferenceBoat(length,width,style,detail);model.name='boat-detail-'+detail;
    addCrewEquipment(model,length,width,style);
    batchStatic(model);g.add(model);
  }
  if(style==="freight" || style==="cabin"){
    const rig=buildLoweringRig(length,width);
    // Batch each rigid part separately so the hinge and sail remain articulated.
    for(const name of ["mast-tabernacle","folding-mast-spar","battened-sail"])
      batchStatic(rig.getObjectByName(name) as THREE.Group);
    g.add(rig);
  }
  return g;
}
export function createBridgeStudy(seed = Math.floor(Math.random() * 10000)) {
  const group = new THREE.Group();
  const river = mesh(group, riverGeometry(), mat(0xcfbd8e, true, false, true), 0, 0, 0, false);
  river.name = "river-surface";
  bank(group, "far");
  bank(group, "near");
  const bridge = new THREE.Group();
  bridge.position.copy(scrollPoint(BRIDGE.center.s, BRIDGE.center.d));
  bridge.rotation.y = REFERENCE_AZIMUTH - BRIDGE.angle;
  group.add(bridge);
  const height = bridgeHeight,
    half = BRIDGE.length / 2;
  // Each board spans the chord of its two ends. Horizontal widths alone
  // leave daylight between adjacent boards on the steepest part of the arch.
  const width=BRIDGE.width/2;
  const plank=(a:number,b:number,ya:number,yb:number,depth:number,w:number,z=0,m=wood)=>{
    const angle=Math.atan2(yb-ya,b-a);
    const x=(a+b)/2+Math.sin(angle)*depth/2;
    const y=(ya+yb)/2-Math.cos(angle)*depth/2;
    const obj=box(bridge,Math.hypot(b-a,yb-ya)+.002,depth,w,x,y,z,m);
    obj.rotation.z=angle;
  };
  const boardCount=64;
  for(let i=0;i<boardCount;i++){
    const a=-half+i*BRIDGE.length/boardCount,b=a+BRIDGE.length/boardCount;
    const h=(x:number)=>height(x)+.015*THREE.MathUtils.smoothstep(Math.abs(x),half-.55,half);
    plank(a,b,h(a),h(b),.094,BRIDGE.width);
  }
  // The transverse logs catch alternating courses of longitudinal timbers.
  // Keep the channel clear beneath the span and seat the ends on the caps.
  for(const z of [-1.48,-.98,-.49,0,.49,.98,1.48]){
    for(let layer=0;layer<2;layer++){
      const step=BRIDGE.length/9;
      for(let i=0;i<9;i++){
        const a=-half+i*step,b=Math.min(half,a+step*1.17);
        const inset=.157+layer*.131;
        beam(bridge,[a,height(a)-inset,z],[b,height(b)-inset,z],.087,layer?dark:wood);
      }
    }
  }
  for(let i=0;i<16;i++){
    const a=-half+i*BRIDGE.length/16,b=a+BRIDGE.length/16;
    const x=(a+b)/2;
    beam(bridge,[x,height(x)-.23,-width-.159],[x,height(x)-.23,width+.159],.071,dark);
    for(const sign of [-1,1]){
      const z=sign*(width-.052);
      // Continuous fascia and curb, with diagonal braces mirrored at the crown.
      plank(a,b,height(a)-.045,height(b)-.045,.133,.127,z);
      plank(a,b,height(a)+.046,height(b)+.046,.071,.091,z);
      plank(a,b,height(a)-.318,height(b)-.318,.11,.113,z);
      // A narrow continuous lower cheek hides the end grain of the lapped ribs.
      beam(bridge,[a,height(a)-.412,z],[b,height(b)-.412,z],.045,dark);
      beam(bridge,[a,height(a)-.421,z+sign*.008],[b,height(b)-.421,z+sign*.008],.033,wood);
      const start=x<0?a:b,end=x<0?b:a;
      beam(bridge,[start,height(start)-.38,z],[end,height(end)-.114,z],.048,wood);
      for(const rail of [.197,BRIDGE_RAIL_HEIGHT]){
        const r=rail>.3?.027:.018;
        beam(bridge,[a,height(a)+rail,z],[b,height(b)+rail,z],r);
      }
    }
  }
  for(let i=0;i<=16;i++){
    const x=-half+i*BRIDGE.length/16;
    for(const sign of [-1,1]){
      const z=sign*(width-.052),y=height(x),thick=i%4===0?.082:.058;
      box(bridge,thick,.69,thick,x,y+.108,z);
      box(bridge,thick+.027,.03,thick+.027,x,y+.451,z,dark);
      box(bridge,thick+.018,.045,thick+.018,x,y+.048,z,dark);
      if(i%2===0)box(bridge,.102,.084,.056,x,y-.121,sign*(width+.026),dark);
    }
  }
  const foundations=buildBridgeFoundations();batchStatic(foundations);bridge.add(foundations);
  for(const side of [-1,1]){
    // A sill across the river-facing stone course, directly under the ribs.
    const bearing=half-1.29;
    box(bridge,.29,.145,BRIDGE.width+.24,side*bearing,height(bearing)-.352,0,dark);
    box(bridge,.31,.043,BRIDGE.width+.27,side*bearing,height(bearing)-.287,0,wood);
    const G=GROUND_Y;
    for(let j=0;j<5;j++){
      const a=half+j*.168,b=a+.168;
      plank(side>0?a:-b,side>0?b:-a,G+.015,G+.015,.064,BRIDGE.width+.038*j);
    }
    for(const sign of [-1,1]){
      // Splayed end panels take the rail down to a stout shoe in the bank.
      const z=sign*(width-.052),end=side*(half+.746),toe=sign*(width+.071);
      box(bridge,.142,.096,.15,end,G+.056,toe,dark);
      box(bridge,.095,.367,.097,end,G+.204,toe);
      box(bridge,.126,.041,.126,end,G+.395,toe,dark);
      for(const rail of [.197,BRIDGE_RAIL_HEIGHT]){
        beam(bridge,[side*half,G+rail,z],[end,G+rail*.82,toe],rail>.3?.03:.019);
      }
      beam(bridge,[side*half,G+.053,z],[end,G+.046,toe],.048);
      beam(bridge,[side*half,G+.318,z],[end,G+.069,toe],.022);
      // The curb continues over the first bearing, closing the open triangular ends.
      const edge=sign*(width-.083);
      for(let i=0;i<4;i++){
        const x=side*(half-.16-i*.32);
        const rise=height(x)-GROUND_Y;
        if(rise>.072)box(bridge,.332,rise-.03,.104,x,GROUND_Y+(rise-.03)*.5,edge,dark);
      }
      // Short corbels tie the outer arch into the timber sill.
      const head=bearing-.92;
      beam(bridge,[side*bearing,height(bearing)-.304,z],[side*head,height(head)-.163,z],.064);
      box(bridge,.134,.219,.128,side*bearing,height(bearing)-.19,z);
    }
  }
  // Compacted-earth approaches: broken wheel wear, retaining one ground palette.
  // Interpretation informed by Song road traces at Shuntian Gate, not proof of
  // the material at this bridge. No continuous stone-paving pattern is assumed.
  // Ruts stay faint and broken, so the approach reads as trodden earth.
  const roadInk=createDryInk(.07),rutPositions:number[]=[];
  for(const side of [-1,1])for(let x=half+.9;x<16;x+=.18){
    const centre=bridgePoint(side*x);if(Math.abs(centre.d)>13.3)continue;
    if(Math.sin(x*2.9+side)+Math.sin(x*.83)*.9<.1)continue;
    for(const lane of [-.16,.16])for(const end of [0,1]){
      const p=bridgePoint(side*(x+end*.12),lane+.018*Math.sin(x*1.7));
      const point=scrollPoint(p.s,p.d);rutPositions.push(point.x,GROUND_Y+.008,point.z);
    }
    if(Math.floor(x*10)%7===0)for(const shoulder of [-1,1]){
      const p=bridgePoint(side*x,shoulder*(1.45+.13*Math.sin(x*2.3))),point=scrollPoint(p.s,p.d);
      if(Math.abs(p.d)<13.3)mesh(group,new THREE.DodecahedronGeometry(.015,0),plaster,point.x,GROUND_Y+.008,point.z,false).scale.y=.25;
    }
  }
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(rutPositions,3)),roadInk));
  const bridgeCounters=bridgeMarket(bridge,height,BRIDGE.width,BRIDGE.length);
  const detailedBuildings: {root:THREE.Group; base:THREE.Group; fine:THREE.Group; coarse:THREE.Group; height:number; detail:DetailLevel; shown:DetailLevel}[]=[];
  for (const [index,h] of HALLS.entries()) {
    const root=new THREE.Group();root.name="reference-building";
    root.position.copy(scrollPoint(h.s,h.d));root.position.y=GROUND_Y;
    root.rotation.y=REFERENCE_AZIMUTH-h.angle;
    const kind=BUILDING_KINDS[index];
    const base=kind==="cross-shop"||kind==="cross-house"
      ? buildCrossroadsHouse(h.width,h.depth,h.height,kind==="cross-shop",index===27?"rear-wing":index===19?"side-wing":"front-wing")
      : ["festoon-gate","canopy-stall","ornate-gate"].includes(kind)
      ? hall(new THREE.Group(),0,0,h.width,h.depth,h.height,0,kind,h.gable)
      : buildReferenceHouse(h.width,h.depth,h.height,kind,!!h.hipped);
    base.position.set(0,0,0);
    const fine=new THREE.Group();fine.name="close-architecture";root.add(fine);
    base.updateMatrixWorld(true);
    const closeParts:THREE.Object3D[]=[];
    base.traverse(n=>{if(n.name==='close-only-joinery')closeParts.push(n);});
    for(const part of closeParts){const matrix=part.matrixWorld.clone();part.removeFromParent();part.applyMatrix4(matrix);fine.add(part);}
    varyHouseWash(base,h.s,h.d);batchStatic(base,true);root.add(base);
    // Recessed lattice screens, brackets and stacked wares add real depth.
    const customFront=["cross-shop","cross-house","festoon-gate","canopy-stall"].includes(BUILDING_KINDS[index]);
    if(!customFront)for(let x=-h.width*.4;x<h.width*.45;x+=.55){
      for(const side of [-1,1]){
        beam(fine,[x,h.height-.14,side*h.depth*.48],[x+.1,h.height-.03,side*(h.depth*.5+.1)],.012,dark);
        box(fine,.17,.035,.22,x,h.height-.06,side*h.depth*.5,wood);
      }
      if(index%3!==2)for(const dx of [-.06,0,.06])beam(fine,[x+dx,h.height*.4,h.depth*.5+.035],[x+dx+.05,h.height*.7,h.depth*.5+.035],.004,linen);
    }
    if(!customFront&&index%3===0)for(let j=0;j<3;j++){
      const crate=box(fine,.19,.17,.17,-h.width*.32+j*.2,.085,h.depth*.5+.12,wood);
      beam(crate,[-.095,-.085,.086],[.095,.085,.086],.009,dark);
    }
    varyHouseWash(fine,h.s,h.d);batchStatic(fine,true);
    const coarse=new THREE.Group();coarse.name="distant-architecture";root.add(coarse);
    const top=h.height+Math.min(.64,h.depth*.23);
    // Landmarks and joined/two-storey halls keep their shared base silhouette.
    // Plain halls get the same footprint, curved roof, eave overhang, ridge, tile
    // courses and ink outline as the refined hall, without barrel caps or wares.
    if(["ornate-gate","festoon-gate","canopy-stall","upper-storey","cross-shop","cross-house"].includes(kind))coarse.add(base.clone());
    else{coarse.add(buildDistantReferenceHouse(h.width,h.depth,h.height,kind,!!h.hipped));varyHouseWash(coarse,h.s,h.d);batchStatic(coarse,true);}
    fine.visible=false;coarse.visible=false;
    detailedBuildings.push({root,base,fine,coarse,height:BUILDING_KINDS[index]==="upper-storey"?h.height+Math.min(.92,h.depth*.26)+.1:BUILDING_KINDS[index]==="ornate-gate"?h.height+1.5:BUILDING_KINDS[index]==="festoon-gate"?(base.getObjectByName("festooned-inn-gateway")?.userData.maximumHeight??h.height):BUILDING_KINDS[index]==="canopy-stall"?1.65:top,detail:1,shown:1});
  }
  const vegetationLevels=[0,1,2].map(level=>{
    geometryDetail=level as DetailLevel;const plants=new THREE.Group();plants.name="vegetation-detail-"+level;
    for (const {s,d,size,form,crown} of FEATURE_TREES){
      const p=scrollPoint(s,d),t=characterTree(plants,p.x,p.z,form,s,true,crown);
      t.scale.set(size*1.15,size*1.2,size*1.15);t.rotation.y=s*.31;
    }
    riversideNature(plants);batchStatic(plants);return plants;
  });geometryDetail=2;
  const crossroadsGround=createCrossroadsGround();batchStatic(crossroadsGround);group.add(crossroadsGround);
  const vendorSites: {position:THREE.Vector3;turn:number;shop:number}[]=[];
  MARKET.forEach(({ s, d, parasol: covered, size }, i) => {
    const p = scrollPoint(s, d);
    const lateral =
      -(s - BRIDGE.center.s) * Math.sin(BRIDGE.angle) +
      (d - BRIDGE.center.d) * Math.cos(BRIDGE.angle);
    const turn =
      segmentDistance({ s, d }, MAIN_STREET) < 5.5
        ? REFERENCE_AZIMUTH - BRIDGE.angle + (lateral > 0 ? Math.PI : 0)
        : REFERENCE_AZIMUTH + (d > 0 ? Math.PI : 0);
    const shopRoot=new THREE.Group();shopRoot.position.set(p.x,GROUND_Y,p.z);shopRoot.rotation.y=turn;shopRoot.scale.set(.55*size,.72,.55*size);group.add(shopRoot);
    const shaded=covered || (size<1 && i%4===1);
    marketStall(shopRoot,i,!shaded && i%3===0);
    shopRoot.updateMatrixWorld(true);
    vendorSites.push({position:shopRoot.localToWorld(new THREE.Vector3(-.22,0,-.58)),turn,shop:i});
    if (shaded) marketParasol(shopRoot, i+(size<1?Math.floor(i/4):0), size < 1);
  });
  batchStatic(group);
  const waitingCarts: ReturnType<typeof buildReferenceCoveredCart>[]=[];
  for(const [i,[s,d,angle]] of CROSSROADS_CARTS.entries()){
    const cart=buildReferenceCoveredCart(i,batchStatic);cart.position.copy(scrollPoint(s,d));cart.position.y=GROUND_Y;
    cart.rotation.y=REFERENCE_AZIMUTH-angle;waitingCarts.push(cart);group.add(cart);
  }
  // Preserve the district’s local culling bounds and shadow UVs.
  group.add(gateDistrict(g=>batchStatic(g,g.name!=="moat-willows"),waitingCarts));
  detailedBuildings.forEach(b=>group.add(b.root));
  vegetationLevels.forEach(g=>group.add(g));
  let plantDetail:DetailLevel=1,plantShown:DetailLevel=1;
  const carts = CARTS.map((_, i) => horseCart(group, i));
  const boats = BOATS.map((b) => {
    const vessel = workingBoat(
      group,
      b.s,
      b.d,
      b.length,
      b.width,
      b.cabin,
      REFERENCE_AZIMUTH + Math.PI / 2 - b.angle,
    );
    vessel.name = "working-boat";

    return vessel;
  });
  const moored = MOORED_BOATS.map((b) => {
    const vessel = workingBoat(
      group,
      b.s,
      b.d,
      b.length,
      b.width,
      b.cabin,
      REFERENCE_AZIMUTH + Math.PI / 2 - b.angle,
    );
    vessel.name = "moored-boat";
    const rig=vessel.getObjectByName("lowering-sail-rig");if(rig)rig.visible=false;

    return vessel;
  });
  const mooringPosts = new THREE.Group();
  group.add(mooringPosts);
  const ties = moored.flatMap((vessel, index) =>
    [-1, 1].map((side) => {
      const anchor = mooringAnchor(index, side),
        point = scrollPoint(anchor.s, anchor.d);
      beam(
        mooringPosts,
        [point.x, GROUND_Y-0.14, point.z],
        [point.x, GROUND_Y+0.24, point.z],
        0.028,
        dark,
      );
      const geometry = new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(new Float32Array(9 * 3), 3).setUsage(
          THREE.DynamicDrawUsage,
        ),
      );
      const rope = new THREE.Line(geometry, ink);
      rope.name = "mooring-line";
      rope.frustumCulled = false;
      group.add(rope);
      return { vessel, index, side, point, rope };
    }),
  );
  batchStatic(mooringPosts);
  const boatLayouts = [...BOATS, ...MOORED_BOATS];
  const wakes = createBoatWakes();
  group.add(wakes.mesh);
  const crowd = createCrowd(group, (i, level) => person(new THREE.Group(), i, true, level));
  const addPerson = (parent: THREE.Object3D, i: number, name: string) => {
    const p = crowd.add(parent, i, name);
    p.scale.multiply(new THREE.Vector3(PERSON_WIDTH_SCALE,PERSON_SCALE,PERSON_WIDTH_SCALE));
    return {
      group: p,
      left: p.getObjectByName("left-leg")!,
      right: p.getObjectByName("right-leg")!,
      leftArm: p.getObjectByName("left-arm")!,
      rightArm: p.getObjectByName("right-arm")!,
      head: p.getObjectByName("head")!,
      torso: p.getObjectByName("torso")!,
      leftElbow: p.getObjectByName("left-forearm")!,
      rightElbow: p.getObjectByName("right-forearm")!,
    };
  };
  const people = Array.from({ length: WALKER_COUNT }, (_, i) =>
    addPerson(group, i, "walking-person"),
  );
  const gateResidents=[
    [-84.2,6,0],[-84.1,9.57,0],[-82,9.7,-.7],[-81.3,9.96,-2.2],[-79.9,5.58,1.3],
    [-72.25,6.05,1.1],[-71.68,5.85,2.39],[-68.24,3.66,1.58],[-68.62,4.99,-1.37],
    [-65.03,2.12,1.41],[-65.25,3.22,-1.27],[-66.8,9.7,-1.11],[-61.43,5.85,-2.6],
    [-59.1,4.3,-1.95],[-60.34,3.81,-.27],[-59.6,10.08,-.6],[-58.77,9.97,-2.65],
    [-54.52,4.05,1.53],[-54.74,5.23,-1.16],[-55.43,4.92,-.42],[-56.66,5.6,.56],
    [-85.68,6.37,0],[-85.68,9.39,0]
  ].map(([s,d,angle],i)=>({s,d,angle,rig:addPerson(group,i+5,"gate-resident")}));
  const crossroadsPeople=CROSSROADS_PEOPLE.map((_,i)=>addPerson(group,i,"crossroads-resident"));
  const residents = STATIC_PEOPLE.map((_, i) =>
    addPerson(group, i, "resident-person"),
  );
  const observers = Array.from({ length: BRIDGE_OBSERVERS }, (_, i) =>
    (()=>{const p=addPerson(group,bridgeVariant(i),"bridge-observer");p.group.userData.activity=bridgeRole(i);return p;})(),
  );
  const shoppers = SHOP_VISITORS.map((_, i) =>
    addPerson(group, i, "shop-visitor"),
  );
  const vendors=vendorSites.map((_,i)=>addPerson(group,i%2?5:9,"market-vendor"));
  // Mounted travellers: a few ride the main street and over the bridge with the
  // cart traffic; others ride the western streets among the walkers.
  const riderHorses=[
    ...Array.from({length:MAIN_STREET_RIDERS},(_,i)=>horseCart(group,i+1,"riding-horse",true)),
    ...Array.from({length:STREET_RIDERS},(_,i)=>horseCart(group,i,"riding-horse",false)),
  ];
  riderHorses.forEach(h=>h.group.name="riding-horse");
  const riders=riderHorses.map((h,i)=>{
    const rider=addPerson(h.group,[3,10,3,10,3,10][i%6],"horse-rider");
    rider.group.scale.multiplyScalar(1/h.group.scale.x);return rider;
  });
  const drivers = carts.map((c,i)=>{
    const driver=addPerson(c.group,CART_KINDS[i]==="pack-horse"?4:3,"cart-driver");driver.group.scale.multiplyScalar(1/c.group.scale.x);return driver;
  });
  const crew = [...boats, ...moored].flatMap((b, i) =>
    boatCrewStations(boatLayouts[i].length,boatLayouts[i].width,b.userData.boatStyle).map((station,j) => ({
      rig: addPerson(b, station.role==="passenger"?[0,6,4][j%3]:3, "boat-crew"),
      station, boat: i,
    })),
  );
  const buildingPeople=[
    {building:8,x:-.8,y:HALLS[8].height*.52+.04,z:HALLS[8].depth*.39,variant:6},
    {building:8,x:.7,y:HALLS[8].height*.52+.04,z:HALLS[8].depth*.39,variant:0},
    {building:26,x:.25,y:.07,z:HALLS[26].depth*.62,variant:9},
  ].map(site=>({...site,rig:addPerson(detailedBuildings[site.building].root,site.variant,"building-occupant")}));
  shelterInk(group,[
    ...HALLS.map(h=>({...h,round:false})),
    ...MARKET.map(h=>({...h,width:1.35*h.size,depth:1.02*h.size,angle:0,round:true})),
    ...FEATURE_TREES.map(h=>({...h,width:h.size*3.04,depth:h.size*2.34,angle:0,round:true,tree:true})),
  ]);
  const contact=groundInk(group,[...people,...gateResidents.map(a=>a.rig),...observers,...shoppers,...residents,...crossroadsPeople,...vendors,...carts,...riderHorses]);
  const oars=boats.map((boat,i)=>sweepOar(boat,BOATS[i].width,BOATS[i].length));
  const roofTeam=crew.filter(c=>c.boat===0&&c.station.role==="roof").sort((a,b)=>a.station.z-b.station.z);
  const tension=haulLine(boats[0],roofTeam.map(c=>c.rig));
  const mainMast=boats[0].getObjectByName("mast-hinge")!;
  const mainRig=boats[0].getObjectByName("lowering-sail-rig")!;
  crowd.finish();
  function animatePerson(
    p: (typeof people)[number],
    id: number,
    time: number,
    pose: ReturnType<typeof walkPose>,
  ) {
    const idle = idleMotion(id, time, seed),
      local=pose as typeof pose & {stepWeight?:number,browse?:number},
      phase=pose.stride+(local.stepWeight===undefined?id:0),
      weight=pose.strideWeight??(pose.moving?(local.stepWeight??1):0),
      stride = Math.sin(phase)*weight;
    p.group.position.copy(scrollPoint(pose.s, pose.d));
    p.group.position.y = pose.y;
    p.group.rotation.set(
      0,
      REFERENCE_AZIMUTH - pose.angle + Math.PI / 2 + idle.look,
      idle.lean,
    );
    p.torso.rotation.set(0,0,0);p.leftElbow.rotation.set(0,0,0);p.rightElbow.rotation.set(0,0,0);
    const profile=FIGURE_TYPES[p.group.userData.variant % FIGURE_TYPES.length];
    const holding=['ledger','scroll','cup'].includes(profile.load);
    const loaded=profile.load==='baskets',elder=profile.name==='elder';
    const robed=["woman","scholar","attendant"].includes(profile.name);
    const step=loaded?.30:elder?.24:robed?.29:.42;
    const b=bridgeCoordinates(pose);
    const grade=Math.abs(b.cross)<1.65?(bridgeHeight(b.along+.05)-bridgeHeight(b.along-.05))*10*Math.cos(pose.angle-BRIDGE.angle):0;
    walkCycle(p,phase,weight,step,grade);
    p.leftArm.rotation.x=holding?-.12-stride*.035:loaded?-.22-stride*.06:-stride*.26;
    p.rightArm.rotation.x=holding?-.12+stride*.035:loaded?.015+stride*.008:stride*.26;
    if(profile.load==="staff")p.rightArm.rotation.x=stride*.055;
    if(profile.load==="basket")p.rightArm.rotation.x=stride*.12;
    p.head.rotation.y=idle.look*1.8;
    p.torso.position.y=.265+idle.breath*.64;
    p.head.rotation.x=loaded?.13:elder?.09:0;
    // Looking over the bridge rail and reaching toward wares are distinct from
    // a walking cycle. Offsets are derived from absolute time, including seeks.
    if(p.group.name==='bridge-observer'){
      const a=bridgeActivity(id-200,time,seed);
      p.group.rotation.set(0,REFERENCE_AZIMUTH-BRIDGE.angle-a.facing+Math.PI/2+idle.look*.18,0);
      p.torso.rotation.set(a.torso,a.twist,0);
      p.leftArm.rotation.set(a.leftArm,0,a.leftSpread);
      p.rightArm.rotation.set(a.rightArm,0,a.rightSpread);
      p.leftElbow.rotation.x=a.leftElbow;p.rightElbow.rotation.x=a.rightElbow;
      p.head.rotation.set(a.headPitch,a.headTurn,0);
      p.left.rotation.x=0;p.right.rotation.x=0;
    }else if(p.group.name==='shop-visitor'){
      browse(p,id,time,seed,local.browse??0);
    }else if(!pose.moving&&!holding&&!loaded){
      const pause=(1+Math.sin(time*1.3+id))*.5;
      p.torso.rotation.y+=.24*pause;
      p.head.rotation.y+=.36*pause;
      p.leftElbow.rotation.x-=.53*pause;
    }
  }
  return {
    group,
    metadata() {
      const mainStreet=people.slice(0,BRIDGE_WALKERS).map(p=>{
        const {x,z}=p.group.position;
        const s=x*Math.cos(REFERENCE_AZIMUTH)-z*Math.sin(REFERENCE_AZIMUTH)-BRIDGE.center.s;
        const d=x*Math.sin(REFERENCE_AZIMUTH)+z*Math.cos(REFERENCE_AZIMUTH)-BRIDGE.center.d;
        return s*Math.cos(BRIDGE.angle)+d*Math.sin(BRIDGE.angle);
      });
      const passingPeople=mainStreet.filter(x=>Math.abs(x)<BRIDGE.length/2).length;
      const approachPeople=mainStreet.filter(x=>Math.abs(x)>=BRIDGE.length/2&&Math.abs(x)<13.5).length;
      const roles=observers.reduce((counts,p)=>{
        const role=p.group.userData.activity as string;counts[role]=(counts[role]??0)+1;return counts;
      },{} as Record<string,number>);
      return {boatCrews:[...boats,...moored].map((b,i)=>({style:b.userData.boatStyle,count:crew.filter(c=>c.boat===i).length,roof:crew.filter(c=>c.boat===i&&c.station.role==="roof").length})),landmarks:["western-city-gate","moat-crossing","two-storey-balcony-house","festooned-inn-gateway","western-crossroads","joined-roof-houses"],crowd:crowd.metadata(),seed,palette:getScenePalette(),artStyle:getSceneArtStyle(),vegetationLevel:plantShown,
        buildings:detailedBuildings.map(b=>b.shown),traffic:CART_KINDS,bridgeCounters,
        marketTypes:MARKET_TYPES,referenceTrees:FEATURE_TREES.map(t=>t.id),
        streetLife:{walkers:people.length,mainStreetWalkers:BRIDGE_WALKERS,approachPeople,
          riders:riders.length,mainStreetRiders:MAIN_STREET_RIDERS,streetRiders:STREET_RIDERS,
          crossroadsLoiterers:crossroadsPeople.length,
          riderPositions:riderHorses.map(h=>h.group.position.toArray().map(v=>+v.toFixed(2))),
          bridgeWalkingDensity:passingPeople/BRIDGE.length,
          streetWalkingDensity:approachPeople/(27-BRIDGE.length)},
        bridgeLife:{stands:bridgeCounters.length,stationaryPeople:observers.length,passingPeople,roles}};
    },
    setPalette(value:ScenePalette){setScenePalette(value);},
    setArtStyle(style:ArtStyleId){return setSceneArtStyle(style);},
    setPainting(enabled: boolean) {
      paintingAmount.value = enabled ? 1 : 0;
    },
    update(time: number, camera?: THREE.Camera, viewportHeight = 800, preview=false) {
      waterTime.value = time;
      wakes.update(time);
      const ortho=camera as THREE.OrthographicCamera|undefined;
      if(camera){
        const screen=(height:number,center:THREE.Vector3)=>projectedHeightPixels({height,viewportHeight,zoom:ortho?.zoom??1,
          orthographicSpan:ortho?.isOrthographicCamera?ortho.top-ortho.bottom:undefined,
          distance:center.distanceTo(camera.position),verticalFov:(camera as THREE.PerspectiveCamera).fov});
        for(const b of detailedBuildings)b.detail=chooseDetail(screen(b.height,b.root.position)/3,b.detail);
        plantDetail=chooseDetail(screen(FIGURE_HEIGHT*PERSON_SCALE,new THREE.Vector3()),plantDetail);
      }
      // Drag frames step halls down one level instead of collapsing everything
      // to the distant level: close halls keep their tiled base model, others
      // use the outlined distant hall. Trees keep their medium fan branches.
      // The chosen level (and its hysteresis) is kept intact for the settle.
      for(const b of detailedBuildings){
        b.shown=preview?dragDetail(b.detail):b.detail;
        b.base.visible=b.shown>0;b.fine.visible=b.shown===2;b.coarse.visible=b.shown===0;
      }
      plantShown=preview?Math.min(plantDetail,1) as DetailLevel:plantDetail;
      vegetationLevels.forEach((g,i)=>g.visible=i===plantShown);
      for(const cart of waitingCarts)cart.pose(time);
      carts.forEach((cart, i) => {
        const pose = cartPose(i,time);
        cart.group.position.copy(scrollPoint(pose.s, pose.d));
        cart.group.position.y = pose.y;
        cart.group.rotation.set(
          0,
          REFERENCE_AZIMUTH - pose.angle,
          Math.atan(pose.slope),
          "YXZ",
        );
        cart.animal?.pose(pose.traveled/cart.group.scale.x,time,pose.moving);
        cart.wheels.forEach((wheel, j) => {
          wheel.rotation.z =
            -pose.traveled / (cart.group.scale.x * 0.315) +
            (pose.turning ? (pose.angle - CARTS[i].angle) * (j ? 1 : -1) : 0);
        });

      });
      people.forEach((p, i) =>
        animatePerson(p, i, time, walkPose(i, time, seed)),
      );
      gateResidents.forEach(({rig,s,d,angle},i)=>{
        const sway=Math.sin(.57*time+i*7.2);
        animatePerson(rig,610+i,time,{s,d,angle:angle+.09*sway,y:GROUND_Y,moving:false,stride:0});
        if([7,8,9,10,17,18].includes(i))browse(rig,i,time,seed,.65+.32*sway);
      });
      residents.forEach((p, i) =>
        animatePerson(p, i + 100, time, residentPose(i, time, seed)),
      );
      observers.forEach((p, i) =>
        animatePerson(p, i + 200, time, observerPose(i, time, seed)),
      );
      shoppers.forEach((p, i) =>
        animatePerson(p, i + 300, time, shopperPose(i, time, seed)),
      );
      const barge=boatPose(0,time);
      const distance=rigBridgeDistance(0,barge);
      const active=THREE.MathUtils.smoothstep(distance,4.6,5.6)*(1-THREE.MathUtils.smoothstep(distance,9.5,11));
      const approach=1-THREE.MathUtils.smoothstep(Math.abs(barge.s-BRIDGE.center.s),5,12);
      for(let i=0;i<observers.length;i++){
        const p=observers[i],role=p.group.userData.activity;
        if(role==="vendor")inspectWare(p,observers[i+2],i,time,seed);
        if(role==="river-watcher"||role==="conversation"){
          const near=(barge.s-BRIDGE.center.s)*(i%2?1:-1);
          const look=approach*THREE.MathUtils.smoothstep(near,-1,1.4);
          const b=bridgeCoordinates(observerPose(i,time,seed));
          const target=Math.atan2(barge.d-BRIDGE.center.d+b.along,Math.max(2,near))*(i%2?-1:1);
          const lean=look*(.65+.35*Math.sin(time*1.44-i*.94));
          if(role==="river-watcher"){
            p.head.rotation.y+=target*look*.72;
            p.head.rotation.x+=.26*lean;
            p.torso.rotation.y+=target*look*.36;
            p.torso.rotation.x+=.21*lean;
            p.leftArm.rotation.x-=.48*lean;
          }else{
            p.torso.rotation.y+=(i%2?1:-1)*.64*lean;
            p.head.rotation.y+=(i%2?1:-1)*.6*look;
          }
        }
      }
      vendors.forEach((p,i)=>{
        const site=vendorSites[i],idle=idleMotion(i+700,time,seed),seated=i%6===1 || i%6===4;
        p.group.position.copy(site.position);p.group.position.y+=idle.breath-(seated?.10:0);
        p.group.rotation.set(.04,site.turn+idle.look,0);
        p.head.rotation.set(.17,idle.look,0);
        const phase=(time/(5.5+(i%5)*.75)+i*.381)%1;
        const bend=THREE.MathUtils.smoothstep(phase,.05,.26)*(1-THREE.MathUtils.smoothstep(phase,.37,.61));
        const lift=THREE.MathUtils.smoothstep(phase,.38,.58)*(1-THREE.MathUtils.smoothstep(phase,.72,.89));
        p.torso.rotation.set(.07+bend*.38,(i%2?1:-1)*(.44*bend-.42*lift),0);
        p.head.rotation.x=.1+.35*bend-.12*lift;
        p.leftArm.rotation.x=-.48-.42*bend-.52*lift;
        p.rightArm.rotation.x=-.54-.30*bend-.74*lift;
        p.leftElbow.rotation.x=-.46-.41*lift;
        p.rightElbow.rotation.x=-.39-.24*bend-.46*lift;
        p.left.rotation.x=seated?-.9:0;p.right.rotation.x=seated?-.9:0;
      });
      drivers.forEach((p, i) => {
        const idle = idleMotion(i + 400, time, seed);
        const kind=CART_KINDS[i];
        // Seat the hips at the cart/saddle height instead of putting the feet
        // on the seat, which made the taller drivers float above the vehicle.
        const parentScale=carts[i].group.scale.y;
        const seatHeight=.52*parentScale;
        const localHeight=kind==="handcart"||kind==="pack-horse"?0:(seatHeight-.22*PERSON_SCALE)/parentScale;
        p.group.position.set(kind==="handcart"?1.097:kind==="pack-horse"?2.03:-.416,localHeight+idle.breath,0);
        const walking=kind==="handcart"||kind==="pack-horse",stride=walking?Math.sin(cartPose(i,time).traveled*15+i)*.32:0;
        p.left.rotation.x=walking?stride:-.8;p.right.rotation.x=walking?-stride:-.8;
        p.leftArm.rotation.x=kind==="pack-horse"?.74:walking?.28:-.73;
        p.rightArm.rotation.x=walking?.28:-.73;
        if(!walking){
          p.left.rotation.x=p.right.rotation.x=-1.42;
          p.group.userData.bones["left-shin"].rotation.x=1.2;
          p.group.userData.bones["right-shin"].rotation.x=1.2;
        }
        p.group.rotation.set(
          idle.lean,
          Math.PI / 2 + idle.look,
          idle.lean * 0.5,
        );
        carts[i].reins(p);
      });
      boats.forEach((vessel, i) => {
        const pose = boatPose(i, time);
        const rig=vessel.getObjectByName("lowering-sail-rig");
        if(rig){rig.visible=i===0;updateLoweringRig(rig,rigBridgeDistance(i,pose));}
        vessel.visible = true; // Hulls and crews use the shared fragment-level paper fade.
        vessel.position.copy(scrollPoint(pose.s, pose.d));
        vessel.position.y = pose.y;
        vessel.rotation.set(
          pose.pitch,
          REFERENCE_AZIMUTH + Math.PI / 2 - pose.angle,
          pose.roll,
        );
      });
      moored.forEach((vessel, i) => {
        const pose = mooredBoatPose(i, time);
        vessel.position.copy(scrollPoint(pose.s, pose.d));
        vessel.position.y = pose.y;
        vessel.rotation.set(
          pose.pitch,
          REFERENCE_AZIMUTH + Math.PI / 2 - pose.angle,
          pose.roll,
        );
      });
      crew.forEach(({rig:p,station,boat},i)=>{
        const idle=idleMotion(i+500,time,seed);
        const moored=boat>=boats.length;
        const pull=station.role==="roof" || station.role==="haul";
        const rhythm=time*(moored?.92:1.82)+boat*1.79-station.z*.47;
        const effort=boat===0?active:moored?.12:.24;
        const heave=(.5+.5*Math.sin(rhythm))**1.65;
        const work=heave*effort;
        const crouch=station.role==="roof"?(boat===0?approach:.35)*(.55+.35*Math.cos(rhythm)):0;
        p.group.position.set(station.x,station.y-.084*crouch,station.z);
        p.group.rotation.set(0,station.facing+idle.look*.45,0);
        p.torso.rotation.set(.08+idle.lean+(pull?.14+work*.46:0)+crouch*.44,.1*Math.sin(rhythm),idle.lean);
        p.left.rotation.x=.17-.58*crouch;p.right.rotation.x=-.18-.58*crouch;
        for(const name of ["left-shin","right-shin"])p.group.userData.bones[name].rotation.x=.99*crouch;
        p.leftArm.rotation.set(pull?-.63-.52*effort+work*.36:-.28,0,-.08);
        p.rightArm.rotation.set(pull?-.54-.58*effort+work*.41:-.4,0,.07);
        p.leftElbow.rotation.set(-.34-.67*work,0,0);
        p.rightElbow.rotation.set(-.46-.65*work,0,0);
        p.head.rotation.set(-.12*work+.17*crouch,idle.look*2+.2*Math.cos(rhythm*.55),0);
        if(station.role==="steer"&&!moored)oars[boat](p,time,boat);
      });
      buildingPeople.forEach(({rig:p,...site},i)=>{
        const idle=idleMotion(i+900,time,seed);
        p.group.position.set(site.x,site.y+idle.breath,site.z);
        p.group.rotation.y=i>1?Math.PI/2:0;
        p.rightArm.rotation.x=i>1?-1.3+Math.sin(time*1.5+i)*.28:-.6;
        p.leftArm.rotation.x=-.65;p.head.rotation.y=idle.look;
      });
      for(const vessel of [...boats,...moored])for(const child of vessel.children){
        if(child.name.startsWith('boat-detail-'))child.visible=child.name==='boat-detail-'+(plantShown===0?0:2);
      }
      [...boats,...moored].forEach((v,i)=>{
        if(!hullWashes[i])return;
        const c=Math.cos(REFERENCE_AZIMUTH),s=Math.sin(REFERENCE_AZIMUTH);
        const {x,z}=v.position,a=REFERENCE_AZIMUTH+Math.PI/2-v.rotation.y;
        const half=boatLayouts[i].length*.4;
        hullWashes[i].set(c*x-s*z,s*x+c*z,half*Math.cos(a),half*Math.sin(a));
      });
      // Lines follow the gently bobbing boats while their shore posts stay fixed.
      ties.forEach(({ vessel, index, side, point, rope }) => {
        const b = MOORED_BOATS[index];
        vessel.updateWorldMatrix(true, false);
        const start = vessel.localToWorld(
          new THREE.Vector3((b.side === "far" ? 1 : -1) * b.width * 0.5, 0.3, side * b.length * 0.31),
        );
        const end = new THREE.Vector3(point.x, GROUND_Y+0.2, point.z),
          positions = rope.geometry.getAttribute("position");
        for (let i = 0; i <= 8; i++) {
          const t = i / 8,
            p = start.clone().lerp(end, t);
          p.y -= Math.sin(t * Math.PI) * 0.06;
          positions.setXYZ(i, p.x, p.y, p.z);
        }
        positions.needsUpdate = true;
      });
      crossroadsPeople.forEach((p,i)=>animatePerson(p,900+i,time,loiterPose(i,time,seed)));
      riderHorses.forEach((horse,i)=>{
        const main=i<MAIN_STREET_RIDERS,
          street=main?null:streetRiderPose(i-MAIN_STREET_RIDERS,time,seed),
          road=main?mainRiderPose(i,time):null,
          pose=(road??street)!,
          heading=pose.angle,
          moving=pose.moving,
          distance=road?road.traveled:street!.stride/15,
          stride=distance/RIDING_HORSE_SCALE/.87*2*Math.PI;
        // Centre the horse on its footprint.
        const pitch=road?Math.atan(road.slope):0;
        const back=RIDING_HORSE_CENTRE*RIDING_HORSE_SCALE*Math.cos(pitch);
        horse.group.position.copy(scrollPoint(pose.s-Math.cos(heading)*back,pose.d-Math.sin(heading)*back));
        horse.group.position.y=pose.y-back*Math.tan(pitch);
        horse.group.rotation.set(0,REFERENCE_AZIMUTH-heading,pitch,"YXZ");
        horse.animal!.pose(distance/RIDING_HORSE_SCALE,time,moving);
        const p=riders[i],idle=idleMotion(i+600,time,seed);
        // Hips on the saddle, legs astride the barrel, hands forward on the reins.
        const hip=.265*p.group.scale.y;
        p.group.position.set(.591,1.39-hip+(moving?Math.abs(Math.sin(stride))*.02:0)+idle.breath,0);
        p.group.rotation.set(idle.lean*.5,Math.PI/2+idle.look*.6,0);
        p.torso.rotation.set((moving?.108+.028*Math.sin(stride*2):.02)-pitch*.68,0,moving?.035*Math.cos(stride):0);
        p.left.rotation.set(-.43,0,-.39);p.right.rotation.set(-.43,0,.39);
        p.group.userData.bones["left-shin"].rotation.x=.81;
        p.group.userData.bones["right-shin"].rotation.x=.81;
        p.leftArm.rotation.set(-.48,0,0);p.rightArm.rotation.set(-.46,0,0);
        p.leftElbow.rotation.x=-.43;p.rightElbow.rotation.x=-.45;
        p.head.rotation.set(0,idle.look,0);
        horse.reins(p);
      });
      const top=new THREE.Vector3(0,mainRig.userData.mastHeight,0);
      mainMast.updateWorldMatrix(true,false);
      top.applyMatrix4(mainMast.matrixWorld).applyMatrix4(boats[0].matrixWorld.clone().invert());
      tension(top,new THREE.Vector3(.28,.46,BOATS[0].length*.4));
      contact();
      crowd.update(camera, viewportHeight, preview);
    },
  };
}
