import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createWaterReflections,reflectedCamera} from '../src/water-reflections.js';

const level=-.045, surface=new THREE.Vector3(1,level,-2);
for(const view of [new THREE.PerspectiveCamera(50,1.7,.1,500),new THREE.OrthographicCamera(-15,15,9,-9,.1,500)]){
 view.setViewOffset(1600,800,200,0,1000,800);
 view.position.set(10,8,14);view.lookAt(0,0,0);view.rotateZ(.14);view.updateMatrixWorld();
 const reflected=reflectedCamera(view,level);
 assert(reflected);
 assert(Math.abs(reflected.position.y-(2*level-view.position.y))<1e-9);
 // Every point on the plane has the same projected vertical coordinate;
 // reflection flips the horizontal axis, and the texture projection accounts for it.
 const normal=surface.clone().project(view),mirror=surface.clone().project(reflected);
 assert(Math.abs(normal.x+mirror.x)<1e-8&&Math.abs(normal.y-mirror.y)<1e-8);
 assert(Math.abs(mirror.z+1)<1e-8);
 assert(new THREE.Vector3(1,level+2,-2).project(reflected).z>-1);
 assert(new THREE.Vector3(1,level-2,-2).project(reflected).z<-1);
}
const scene=new THREE.Scene(),water=new THREE.Mesh(),house=new THREE.Mesh(),sky=new THREE.Mesh();
scene.add(water,house,sky);sky.visible=false;const background=scene.background=new THREE.Color('white');
const view=new THREE.PerspectiveCamera(50,2,.1,500);view.position.set(8,8,8);view.lookAt(0,0,0);
const previous={};let target=previous,clear=new THREE.Color('white'),alpha=1,draws=0,fail=false;
const renderer={
 autoClear:false,
 getRenderTarget:()=>target,
 setRenderTarget:t=>{target=t;},
 getDrawingBufferSize:v=>v.set(1600,800),
 getClearAlpha:()=>alpha,
 getClearColor:c=>c.copy(clear),
 setClearColor:(c,a)=>{clear.set(c);alpha=a;},
 render(s,c){
  draws++;assert.equal(s.background,null);assert.equal(alpha,0);
  assert.equal(water.visible,false);assert.equal(sky.visible,false);assert.equal(house.visible,true);
  assert.equal(target.width,640);assert.equal(target.height,320);
  assert(c.position.y<level);
  if(fail)throw Error('simulated render failure');
 }
};
const reflection=createWaterReflections(renderer,level);
reflection.render(scene,view,[water,sky]);
assert.equal(draws,1);assert.equal(reflection.uniforms.reflectionEnabled.value,1);
assert.equal(target,previous);assert.equal(scene.background,background);assert(water.visible&&!sky.visible);
assert.equal(alpha,1);assert.equal(renderer.autoClear,false);
fail=true;assert.throws(()=>reflection.render(scene,view,[water,sky]),/simulated/);
assert(water.visible&&!sky.visible);assert.equal(target,previous);assert.equal(scene.background,background);
assert.equal(reflection.uniforms.reflectionEnabled.value,0);
view.position.y=level-.1;reflection.render(scene,view,[water]);assert.equal(draws,2);
reflection.dispose();
console.log('Perspective and orthographic reflection alignment, underwater clipping, target sizing, and render-state restoration passed');
