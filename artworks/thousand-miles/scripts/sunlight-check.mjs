import assert from 'node:assert/strict';
import {Group,Mesh,MeshStandardMaterial,Vector3} from 'three';
import {createSunlight,sunlight} from '../src/sunlight.js';
import {allSites,bridgeBanks} from '../src/terrain.js';

const root=new Group(),saved=new Map(),materials={};
const casters=['robe','roof','leaves','bark','timber','rocks','terrain'];
for(const name of [...casters,'water','brook','goose','path']){
 const mat=new MeshStandardMaterial();
 const mesh=new Mesh(undefined,mat);
 mesh.name=name;root.add(mesh);saved.set(mesh,mat);materials[name]=mat;
}
const views=[];
const renderer={
 setRenderTarget(target){this.target=target;},
 render(group,camera){
  assert(this.target.depthTexture);
  assert.deepEqual(group.children.filter(o=>o.visible).map(o=>o.name),casters);
  views.push(camera);
 }
};
const {uniforms}=createSunlight(renderer,{root,materials,saved});
assert.equal(renderer.target,null);
assert.equal(views.length,2);
assert(uniforms.bridgeStep.value<.07);
for(const [mesh,mat] of saved){
 assert.equal(mesh.material,mat);
 assert(mesh.visible&&mesh.receiveShadow);
 assert.equal(mesh.castShadow,casters.includes(mesh.name));
}
// A person, tree and roof must all line up with their own shadow along
// the same world-space ray, in both maps, independent of the viewer camera.
for(const camera of views){
 for(const h of [1,6,12]){
  const top=new Vector3(5,h,45);
  const tip=top.clone().addScaledVector(sunlight,-h/sunlight.y);
  assert(Math.abs(tip.y)<1e-8&&tip.x>top.x&&tip.z<top.z);
  top.project(camera);tip.project(camera);
  assert(Math.hypot(tip.x-top.x,tip.y-top.y)<1e-10&&tip.z>top.z);
 }
}
function within(camera,point){
 const p=point.project(camera);
 assert(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<.98);
}
for(const [x,z] of allSites)within(views[0],new Vector3(x,5,z));
for(const p of Object.values(bridgeBanks))within(views[1],new Vector3(...p));
console.log('Shared lighting, caster selection, bridge resolution and settlement coverage passed');
