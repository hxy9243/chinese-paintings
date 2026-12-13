import * as THREE from 'three';
import {settlementSites} from './terrain.js';

// Bake soft ink beneath rooted objects in ground coordinates once. This is
// only the local contact tone, so it stays put as leaves and water move.
const size=1536, span=384, left=-192, back=-250;
export function contactMap(model){
 const pixels=new Uint8Array(size*size);
 function dab(x,z,rx,rz,opacity){
  const cx=(x-left)*size/span,cz=(z-back)*size/span;
  rx*=size/span;rz*=size/span;
  for(let j=Math.max(0,Math.floor(cz-rz));j<=Math.min(size-1,cz+rz);j++){
   for(let i=Math.max(0,Math.floor(cx-rx));i<=Math.min(size-1,cx+rx);i++){
    const q=1-((i+.5-cx)/rx)**2-((j+.5-cz)/rz)**2;
    if(q>0){
     const k=j*size+i;
     pixels[k]+=Math.round((255-pixels[k])*opacity*q*q);
    }
   }
  }
 }
 for(const {x,z,height:h} of model.forest.records){
  dab(x,z,.33+h*.17,.27+h*.13,.68);
  dab(x+h*.18,z-h*.09,h*.84,h*.52,.36);
 }
 for(const [x,z] of settlementSites)dab(x,z,6.2,4.8,.88);
 for(const {x,z,radius:r=1} of model.rocks.records)dab(x,z,r*1.8,r*1.28,.65);
 for(const [x,,z] of model.bridge.group.userData.supports){
  dab(x,z,3,4.1,.25);
 }
 for(const [x,z] of model.bridge.group.userData.pileCenters)dab(x,z,.53,1.35,.76);
 const hall=model.bridge.hall.position;
 dab(hall.x,hall.z,10,6,.42);
 const map=new THREE.DataTexture(pixels,size,size,THREE.RedFormat);
 map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}
export const contactGLSL=`
uniform sampler2D groundInk;
float contact(vec2 point){
 vec2 uv=(point-vec2(${left}.,${back}.))/${span}.;
 // Clamp-to-edge would project a single tree shadow across a remote peak.
 vec2 edge=min(uv,1.-uv);
 return texture2D(groundInk,uv).r*smoothstep(0.,.012,min(edge.x,edge.y));
}
`;
