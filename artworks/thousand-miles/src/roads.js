import * as THREE from 'three';
import {approachRoads,terrainHeight} from './terrain.js';

export function buildRoads(materials){
 const group=new THREE.Group();group.name='Wooded roads continuing from both bridge banks';
 const records=[];
 for(const road of approachRoads){
  const p=[],uv=[],indices=[],samples=[];
  for(let i=0;i<road.samples.length;i++){
   const center=road.samples[i],before=road.samples[Math.max(0,i-1)],after=road.samples[Math.min(road.samples.length-1,i+1)],tangent=after.clone().sub(before).setY(0).normalize(),normal=new THREE.Vector3(-tangent.z,0,tangent.x);
   const width=road.widths[i];
   // Five cross-section samples sit on the same triangles as the graded bank.
   for(let j=0;j<5;j++){
    const q=center.clone().addScaledVector(normal,(j/4-.5)*width),height=i===0?road.controls[0][1]+.08:terrainHeight(q.x,q.z)+.035;
    p.push(q.x,height,q.z);uv.push(j/4,i*.23);
   }
   samples.push([center.x,terrainHeight(center.x,center.z)+.08,center.z]);
   if(i>0)for(let j=0;j<4;j++){const a=(i-1)*5+j;indices.push(a,a+1,a+6,a,a+6,a+5);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,materials.path);mesh.name=road.name;mesh.receiveShadow=true;mesh.userData={width:road.width,continuousWithBridge:true,samples};group.add(mesh);records.push({name:road.name,width:road.width,samples});
 }
 return{group,records};
}


// Paint the trail directly onto the graded hills in ink mode. Its actual
// ribbon is retained for exported models and the unpainted material view.
const size=3072,height=1536,scale=9,x0=-155,z0=-115;
export function trailMap(){
 const pixels=new Uint8Array(size*height);
 for(const {samples,widths} of approachRoads){
  for(let k=1;k<samples.length;k++){
   const a=samples[k-1],b=samples[k],dx=b.x-a.x,dz=b.z-a.z;
   const radius=widths[k]*.5;
   const cx=(a.x-x0)*scale,cz=(a.z-z0)*scale,bound=Math.ceil((radius+1.1)*scale);
   for(let j=Math.max(0,Math.floor(cz-bound));j<Math.min(height,cz+bound);j++){
    for(let i=Math.max(0,Math.floor(cx-bound));i<Math.min(size,cx+bound);i++){
     const x=(i+.5-cx)/scale,z=(j+.5-cz)/scale;
     const t=THREE.MathUtils.clamp((x*dx+z*dz)/(dx*dx+dz*dz),0,1);
     const d=Math.hypot(x-dx*t,z-dz*t);
     const weight=1-THREE.MathUtils.smoothstep(d/radius,.30,1.52);
     const fade=THREE.MathUtils.smoothstep(samples.length-k,0,23);
     const idx=j*size+i;
     pixels[idx]=Math.max(pixels[idx],Math.round(255*weight*fade));
    }
   }
  }
 }
 const map=new THREE.DataTexture(pixels,size,height,THREE.RedFormat);
 map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}
export const trailGLSL=`
uniform sampler2D trailInk;
float trailWear(vec2 p){
 vec2 uv=(p-vec2(${x0}.,${z0}.))*${scale}./vec2(${size}.,${height}.);
 return texture2D(trailInk,uv).r;
}
`;
