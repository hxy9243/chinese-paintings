import * as THREE from 'three';
import {terrainBounds} from './terrain.js';


// The terrain is a closed regular grid. Re-index its original vertices at
// a coarser spacing, retaining normals, pigment fields and boundary corners.
// All attributes are shared with the original rather than copied or rebuilt.
export function coarseGrid(geometry,nx,nz,stride=2){
 const axis=n=>{const out=[];for(let i=0;i<n;i+=stride)out.push(i);out.push(n);return out;};
 const xs=axis(nx),zs=axis(nz),width=nx+1,topCount=width*(nz+1);
 const baseEdge=[];
 for(let i=0;i<=nx;i++)baseEdge.push(i);
 for(let j=1;j<=nz;j++)baseEdge.push(j*width+nx);
 for(let i=nx-1;i>=0;i--)baseEdge.push(nz*width+i);
 for(let j=nz-1;j>0;j--)baseEdge.push(j*width);
 const bottom=new Map(baseEdge.map((v,i)=>[v,topCount+i]));
 const center=topCount+baseEdge.length;
 const indices=[];
 for(let j=1;j<zs.length;j++)for(let i=1;i<xs.length;i++){
  const a=zs[j-1]*width+xs[i-1],b=zs[j-1]*width+xs[i],c=zs[j]*width+xs[i],d=zs[j]*width+xs[i-1];
  indices.push(a,c,b,a,d,c);
 }
 const edge=[...xs];
 for(const z of zs.slice(1))edge.push(z*width+nx);
 for(const x of xs.slice(0,-1).reverse())edge.push(nz*width+x);
 for(const z of zs.slice(1,-1).reverse())edge.push(z*width);
 for(let i=0;i<edge.length;i++){
  const a=edge[i],b=edge[(i+1)%edge.length],lo=bottom.get(a),hi=bottom.get(b);
  indices.push(a,b,hi,a,hi,lo,center,hi,lo);
 }
 return reindex(geometry,indices);
}
function reindex(geometry,indices){
 const result=new THREE.BufferGeometry();
 for(const [name,attribute] of Object.entries(geometry.attributes))result.setAttribute(name,attribute);
 result.setIndex(indices);
 result.boundingBox=geometry.boundingBox?.clone()??null;result.boundingSphere=geometry.boundingSphere?.clone()??null;
 return result;
}

// Reuse every second longitudinal cross-section of the existing cupped
// leaf or curved reed blade. Instanced color, wind anchors and all plant
// positions remain unchanged, including the tip and the root of each blade.
export function coarsePlant(geometry,{leaf}){
 const rows=leaf?7:5,columns=leaf?3:2,blades=leaf?1:5,indices=[];
 if(geometry.attributes.position.count!==rows*columns*blades)return null;
 for(let k=0;k<blades;k++)for(let row=0;row<rows-1;row+=2)for(let col=0;col<columns-1;col++){
  const a=k*rows*columns+row*columns+col,b=a+2*columns;
  if(leaf)indices.push(a,b,a+1,a+1,b,b+1);
  else indices.push(a,a+1,b+1,a,b+1,b);
 }
 return reindex(geometry,indices);
}

// Only distant views use this LOD. All trees, houses, people and boats retain
// their transforms and instance counts. The original geometry is restored
// after each draw, so shadow baking, GLB export and detail capture stay intact.
export function createSceneLOD(model){
 const entries=[];
 let active=false;
 function add(mesh,low){
  if(!low)return;
  const full=mesh.geometry,instances=mesh.isInstancedMesh?mesh.count:1;
  entries.push({mesh,full,low,fullTriangles:full.index.count/3*instances,lowTriangles:low.index.count/3*instances});
 }
 function prepare(){
  if(entries.length)return;
  for(const [mesh,material] of model.saved){
   const grid=mesh.userData.grid??(mesh.name==='Blue-green mountain terrain'?terrainBounds:null);
   if(grid)add(mesh,coarseGrid(mesh.geometry,grid.nx,grid.nz,2));
   else if(mesh.isInstancedMesh&&(material===model.materials.leafSmall||material===model.materials.reed)){
    const low=coarsePlant(mesh.geometry,{leaf:material===model.materials.leafSmall});
    add(mesh,low);
   }
  }
 }
 return{
  apply(quality){
   if(quality?.tier!=='far'||quality.exact||quality.mode==='detail')return;
   prepare();
   for(const {mesh,low} of entries)mesh.geometry=low;
   active=true;
  },
  restore(){if(!active)return;for(const {mesh,full} of entries)mesh.geometry=full;active=false;},
  metadata(){return{active,fullTriangles:entries.reduce((n,e)=>n+e.fullTriangles,0),lowTriangles:entries.reduce((n,e)=>n+e.lowTriangles,0)};}
 };
}
