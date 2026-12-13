import {mountainForms} from './mountain-shapes.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
const empty={height:0,relative:0,cross:0,kind:0,seam:0,seed:0};
function hash(x,z){
 let v=Math.imul(x,1597334677)^Math.imul(z,3812015801);
 v=Math.imul(v^(v>>>16),2246822507);
 return ((v^(v>>>13))>>>0)/2147483648-1;
}
export function reliefNoise(x,z){
 const i=Math.floor(x),j=Math.floor(z),u=ease(x-i),v=ease(z-j);
 return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
}

// A peak has a preferred mineral, a direction of lean and a shoulder.
// Cool backs, pale green projecting spurs and a few exposed earth faces
// alternate across the scroll. The names refer to the traced skyline.
const faces={
 'left tall diagonal':[.96,-.27,.45],
 'left blue front':[.82,-.21,.63],
 'left green face':[.05,-.32,.78],
 'left middle shoulder':[.17,.13,.5],
 'left middle blue':[.87,.26,.66],
 'left low foreground':[.77,-.21,.52],
 'left small front':[.16,.23,.75],
 'inner long sloping crest':[.33,-.31,.8],
 'inner overlapping front':[.95,-.34,.6],
 'inner green knuckle':[.09,.32,.85],
 'village back hill':[.8,.21,.57],
 'right long back shoulder':[.67,-.31,.4],
 'right blue back':[.97,.23,.45],
 'right green diagonal':[.04,-.34,.77],
 'right front crag':[.84,-.18,.93],
 'right low green shoulder':[.14,.32,.78],
 'long low blue island':[1,-.11,.77],
};
export function buildRockFields(){
 return mountainForms.map(f=>{
  const [seed,lean,shoulder]=faces[f.name]??[.5+.39*hash(f.i,2),.22*hash(f.i,3),.48+.21*hash(f.i,4)];
  return {...f,seed:f.blue??seed,lean,shoulder};
 });
}

export function sampleRock(f,x,z){
 const dz=z-f.z,depth=Math.abs(dz)/f.wz;
 if(depth>1.28)return empty;
 // The outer slopes descend along a diagonal toward the viewer. Shear
 // their footprint toward the lake so that the outermost ridges do not
 // stretch sideways when seen at the oblique edges of the panorama.
 if(f.blue!==undefined)x*=(220-f.z)/(220-z);
 // Sweep the ribs down one side of the mass. Keep the crest landmarks fixed.
 const nodes=f.nodes,first=nodes[0],last=nodes.at(-1);
 const foot=ease(clamp((depth-.19)*1.85));
 const xx=x-foot*f.wx*(f.lean+.12*reliefNoise(x*.1,z*.06));
 const px=Math.max(first.x,Math.min(last.x,xx));
 let a=first,b=nodes[1];
 for(let j=2;j<nodes.length&&px>b.x;j++){a=b;b=nodes[j];}
 const t=(px-a.x)/(b.x-a.x),s=mix(t,ease(t),.42);
 const top=mix(a.y,b.y,s)-Math.sin(t*Math.PI)**2*Math.min(.63,f.h*.036);
 const crest=mix(a.z,b.z,s),front=z>=crest;
 const u=Math.abs(z-crest)/(front?f.front:f.back);
 if(u>=1)return empty;
 const edge=Math.abs(xx-px)/(f.front*(.20+.24*u));
 if(edge>=1)return empty;

 // A wide rib splits into finer gullies at the foot. The displacement
 // vanishes at crest and shore, so neither edge needs to be re-traced.
 const along=(xx-first.x)/(last.x-first.x)*f.folds+f.i*6.7;
 const flow=along+.36*reliefNoise(along*.92,u*2.8)+u*f.lean*2;
 const rib=reliefNoise(flow,2.2*u+f.i);
 const cut=1-Math.abs(reliefNoise(flow*2.4+.3*rib,2*u+f.i));
 const seam=cut**5;
 const chips=reliefNoise(xx*.37,z*.29);
 const split=reliefNoise(flow*4.8,5*u);
 const envelope=Math.sin(Math.PI*u);
 const bend=.17*rib-.103*seam+.043*split+.03*chips;
 const v=clamp(u-envelope*bend*(front?1:.76));
 const round=f.shoulder*(front?1:.72);
 const fall=mix((1-v)**1.72,1-ease(v),round);
 const taper=(1-edge)**1.45;
 const height=top*fall*taper;
 return {height,relative:height/f.h,cross:front?u:-u,
  kind:1+Math.floor(clamp((px-first.x)/(last.x-first.x))*f.folds),
  seam:envelope*(seam*.83+.17*(1-rib)),seed:f.seed};
}
