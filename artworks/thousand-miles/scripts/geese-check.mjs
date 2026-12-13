import assert from 'node:assert/strict';
import {Box3,MeshBasicMaterial,PerspectiveCamera,Vector3} from 'three';
import {createFlock,filmSeed} from '../src/geese.js';
import {filmPose,duration} from '../src/geese-film.js';
import {terrainHeight} from '../src/terrain.js';

const material=new MeshBasicMaterial();
const flock=createFlock(material,filmSeed);
const camera=new PerspectiveCamera(32,16/9,.12,1500);
function visible(seconds){
 flock.update(seconds);
 flock.group.updateMatrixWorld();
 return flock.group.children.filter(b=>b.visible);
}
function pose(t){
 visible(t);
 const result=[];
 flock.group.traverseVisible(o=>result.push(...o.matrixWorld.elements));
 return result;
}
const first=pose(19.25);
assert.equal(visible(19.25).length,9);
assert.notDeepEqual(pose(19.4),first);
assert.notDeepEqual(pose(19.25+156),first);
assert.deepEqual(pose(19.25),first);
flock.setSeed(123);assert.notDeepEqual(pose(19.25),first);
flock.setSeed(filmSeed);assert.deepEqual(pose(19.25),first);

const point=new Vector3(),bounds=new Box3();
let separation=Infinity,clearance=Infinity;
for(let i=0;i<duration*24;i++){
 const t=i/24;
 const shot=filmPose(t);
 camera.position.set(...shot.position);camera.lookAt(...shot.target);
 camera.fov=shot.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
 const [x,y,z]=shot.position;
 assert(y>Math.max(0,terrainHeight(x,z))+1,'Camera below surface at '+t);
 const birds=visible(t);
 for(const [j,b] of birds.entries()){
  const {x,y,z}=b.position;
  clearance=Math.min(clearance,y-Math.max(0,terrainHeight(x,z)));
  for(let k=0;k<j;k++)separation=Math.min(separation,b.position.distanceTo(birds[k].position));
 }
 if(t<17.5||t>=23)continue;
 flock.group.traverseVisible(m=>{
  if(!m.isMesh)return;
  const a=m.geometry.attributes.position;
  for(let j=0;j<a.count;j++)bounds.expandByPoint(point.fromBufferAttribute(a,j).applyMatrix4(m.matrixWorld).project(camera));
 });
}
// On the extended scroll, every bird must clear the side ridges and
// leave the panorama before its formation resets.
camera.position.set(0,58,220);camera.lookAt(0,29,-105);
camera.aspect=3558/801;camera.fov=32;
camera.updateProjectionMatrix();camera.updateMatrixWorld();
for(const seed of [filmSeed,123,54321]){
 flock.setSeed(seed);
 for(let i=-244;i<380;i++){
  for(const bird of visible(i/4)){
   const {x,y,z}=bird.position;
   assert(y>terrainHeight(x,z)+2,'Flock crosses a ridge');
   if(i===-244||i===379)assert(Math.abs(point.copy(bird.position).project(camera).x)>1.01,'Visible formation reset');
  }
 }
}
assert(separation>2.35,'Wing overlap');
assert(clearance>2,'Flock hits ground');
assert(new Box3(new Vector3(-.95,-.95,-1),new Vector3(.95,.95,1)).containsBox(bounds),'Birds left tracking frame');
console.log('Flight, formation, replay and framing passed',{separation,clearance,bounds});
