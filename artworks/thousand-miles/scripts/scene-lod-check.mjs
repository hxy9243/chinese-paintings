import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BufferGeometry,Float32BufferAttribute,InstancedBufferAttribute,Mesh,InstancedMesh,MeshBasicMaterial} from 'three';
import {makeLeaf} from '../src/geometry.js';
import {coarseGrid,coarsePlant,createSceneLOD} from '../src/scene-lod.js';

function grid(nx,nz){
 const g=new BufferGeometry(),count=(nx+1)*(nz+1)+2*(nx+nz)+1;
 g.setAttribute('position',new Float32BufferAttribute(new Float32Array(count*3),3));
 g.setAttribute('aMineral',new Float32BufferAttribute(new Float32Array(count*3),3));
 // The full topology has two triangles per top quad and three per edge.
 g.setIndex(Array.from({length:(nx*nz*2+2*(nx+nz)*3)*3},(_,i)=>i%count));
 return g;
}
test('coarse terrain keeps closed boundaries even for odd grid dimensions',()=>{
 const nx=5,nz=3,full=grid(nx,nz),low=coarseGrid(full,nx,nz,2);
 assert.equal(low.attributes.position,full.attributes.position);
 assert.equal(low.attributes.aMineral,full.attributes.aMineral);
 assert(low.index.count<full.index.count);
 const edges=new Map(),ids=low.index.array;
 for(let i=0;i<ids.length;i+=3){
  const tri=[ids[i],ids[i+1],ids[i+2]];
  assert.equal(new Set(tri).size,3);
  assert(tri.every(v=>v>=0&&v<full.attributes.position.count));
  for(let j=0;j<3;j++){
   const key=[tri[j],tri[(j+1)%3]].sort((a,b)=>a-b).join(',');
   edges.set(key,(edges.get(key)??0)+1);
  }
 }
 assert([...edges.values()].every(n=>n===2),'closed mesh has no open or non-manifold edges');
 for(const i of [0,nx,nz*(nx+1),(nz+1)*(nx+1)-1])assert(ids.includes(i));
});
test('coarse leaf and reed retain all vertex data and wind anchors',()=>{
 const leaf=makeLeaf(),reed=new BufferGeometry();
 reed.setAttribute('position',new Float32BufferAttribute(new Float32Array(50*3),3));
 reed.setIndex(Array.from({length:120},(_,i)=>i%50));
 for(const [g,isLeaf] of [[leaf,true],[reed,false]]){
  const anchors=new InstancedBufferAttribute(new Float32Array(12),4);g.setAttribute('aAnchor',anchors);
  const low=coarsePlant(g,{leaf:isLeaf});
  assert.equal(low.index.count,g.index.count/2);
  assert.equal(low.getAttribute('aAnchor'),anchors);
  assert.equal(low.getAttribute('position'),g.getAttribute('position'));
  assert([...low.index.array].every(i=>i<g.attributes.position.count));
 }
});
test('only far auto/fast draws swap geometry; all exact/detail exports restore originals',()=>{
 const ground=new Mesh(grid(4,4),new MeshBasicMaterial());ground.userData.grid={nx:4,nz:4};
 const leafMat=new MeshBasicMaterial(),leaf=new InstancedMesh(makeLeaf(),leafMat,10);
 const house=new Mesh(grid(2,2),new MeshBasicMaterial());
 const saved=new Map([[ground,ground.material],[leaf,leafMat],[house,house.material]]);
 const original=[ground.geometry,leaf.geometry,house.geometry];
 const lod=createSceneLOD({saved,materials:{leafSmall:leafMat}});
 lod.apply({tier:'near',mode:'auto',exact:false});
 assert.equal(ground.geometry,original[0]);
 lod.apply({tier:'far',mode:'auto',exact:false});
 assert.notEqual(ground.geometry,original[0]);
 assert.notEqual(leaf.geometry,original[1]);
 assert.equal(leaf.count,10);
 assert.equal(house.geometry,original[2]);
 const low=ground.geometry;
 assert(lod.metadata().lowTriangles<lod.metadata().fullTriangles);
 lod.restore();
 assert.deepEqual([ground.geometry,leaf.geometry,house.geometry],original);
 for(const quality of [{tier:'far',mode:'detail',exact:false},{tier:'far',mode:'auto',exact:true}]){
  lod.apply(quality);assert.equal(ground.geometry,original[0]);
 }
 lod.apply({tier:'far',mode:'fast',exact:false});
 assert.equal(ground.geometry,low,'reuses the same indexed geometry');
 lod.restore();assert.equal(ground.geometry,original[0]);
});

// Optional geometry-only regression on the complete procedural landscape.
// No browser or GPU is required; textures are irrelevant to triangle counts.
test('full landscape LOD reduces triangle submissions and restores originals',
 {skip:process.env.CHECK_FULL_SCENE!=='1'},async()=>{
  const {buildLandscape}=await import('../src/scene.js');
  const context=new Proxy({},{get:()=>()=>{},set:()=>true});
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context})};
  try{
   const model=buildLandscape(),lod=createSceneLOD(model);
   const triangles=()=>{let total=0;model.root.traverse(o=>{if(o.isMesh)total+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);});return total;};
   const full=triangles();lod.apply({tier:'far',mode:'auto',exact:false});
   const low=triangles();lod.restore();
   assert.equal(triangles(),full);
   assert(low<full*.7,'wide-view geometry should cut at least 30% of triangles');
   console.log(JSON.stringify({full,low,reductionPercent:100*(1-low/full)}));
  }finally{delete globalThis.document;}
 });
