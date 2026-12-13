import assert from 'node:assert/strict';
import {MeshBasicMaterial,Vector3,Raycaster} from 'three';
import {buildBridge} from '../src/architecture.js';
import {buildRoads} from '../src/roads.js';
import {buildTerrain,terrainHeight,ungradedTerrainHeight,nearestRoad,approachRoads,allSites,moorings,terrainBounds} from '../src/terrain.js';
import {buildRockFields,sampleRock} from '../src/rock-form.js';

const m=new MeshBasicMaterial();
const {terrain}=buildTerrain({terrain:m,water:m,rangeMiddle:m,rangeFar:m});
for(const [name,attr] of Object.entries(terrain.geometry.attributes)){
 assert(attr.array.every(Number.isFinite),name+' has non-finite samples');
}
for(const f of buildRockFields()){
 for(const node of f.nodes){
  assert(node.x>terrainBounds.x0&&node.x<terrainBounds.x1&&node.z>terrainBounds.z0&&node.z<terrainBounds.z1,f.name+' beyond mesh');
  const h=sampleRock(f,node.x,node.z).height;
  assert(Math.abs(node.y-h)<1e-6,f.name+' shifted off its crest');
 }
}
for(const [x,z] of allSites){
 assert(nearestRoad(x,z).distance>5,'Building intersects path');
 assert(terrainHeight(x,z)>0,'Building below water');
}
const materials=Object.fromEntries(['timber','timberDark','plaster','roof','stone','path'].map(name=>[name,new MeshBasicMaterial({name})]));
const bridge=buildBridge(materials),roads=buildRoads(materials);
const {supports,pileCenters,pavilionForm}=bridge.group.userData;
assert.equal(pileCenters.length,supports.length*2);
assert.equal(pavilionForm.foundationPilings,8);
assert.equal(pileCenters.filter(([x])=>Math.abs(x-bridge.hall.position.x)<5.8).length,8);
bridge.group.updateMatrixWorld(true);
const ray=new Raycaster();
for(let i=0;i<=100;i++){
 const p=bridge.point(i/100);
 ray.set(new Vector3(p.x,p.y+12,p.z),new Vector3(0,-1,0));
 assert(ray.intersectObject(bridge.group,true).some(hit=>Math.abs(hit.point.y-p.y)<.4),'Deck gap at '+i);
}
for(const [bank,road] of approachRoads.entries()){
 const {samples,widths,name}=road;
 const landing=bridge.point(bank),ribbon=roads.group.children[bank].geometry.attributes.position;
 assert(samples[0].distanceTo(landing)<.001,name+' misses the landing');
 assert(Math.abs(ribbon.getY(2)-landing.y-.08)<.001,name+' misses deck surface');
 assert(widths[0]>bridge.deckWidth*.9&&widths.at(-1)<widths[0]*.5,name+' should taper uphill');
 assert(samples.some(p=>p.y>6),name+' stops before the pass');
 for(const [i,p] of samples.entries()){
  assert(ungradedTerrainHeight(p.x,p.z)>.15,name+' crosses water');
  assert(Math.abs(terrainHeight(p.x,p.z)-p.y)<.16,name+' deviates from graded terrain at '+i);
  if(i===0)continue;
  const a=samples[i-1],run=Math.hypot(p.x-a.x,p.z-a.z);
  assert(run>0&&Math.abs(p.y-a.y)/run<.4,name+' grade too steep at '+i);
 }
}
for(const [x,z,yaw] of moorings){
 for(let u=-2.4;u<=2.41;u+=.3){
  for(const v of [-.42,0,.42]){
   const h=terrainHeight(x+u*Math.cos(yaw)+v*Math.sin(yaw),z-u*Math.sin(yaw)+v*Math.cos(yaw));
   assert(h<0,'Skiff intersects a bank');
  }
 }
}
console.log('Terrain, crests, building sites, road grades, bridge deck, foundation and skiffs passed');
