import * as THREE from 'three';
import {random} from './materials.js';

// Local +X is the bill, +Z the right wing. The body, neck and tail share
// one mesh. Each wing bends at the shoulder and wrist independently.
const ink='#222a2c', neck='#403933', down='#e8dbc1', mantle='#807666', quill='#38383a';
function plumage(build){
 const points=[],colors=[],indices=[];
 function ring(x,y,z,ry,rz,color,underside=color){
  const start=points.length/3;
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6;
   points.push(x,y+ry*Math.sin(a),z+rz*Math.cos(a));
   new THREE.Color(Math.sin(a)<-.1?underside:color).toArray(colors,colors.length);
  }
  return start;
 }
 function profile(rows){
  let prev;
  for(const row of rows){
   const next=ring(...row);
   if(prev!==undefined)for(let i=0;i<12;i++){
    const j=(i+1)%12;
    indices.push(prev+i,prev+j,next+i,prev+j,next+j,next+i);
   }
   prev=next;
  }
 }
 // Contoured, overlapping flight feathers with a fine dark outside edge.
 function feather(x,z,dx,dz,width,tint,lift=0){
  const start=points.length/3;
  for(const [i,t] of [0,.36,.74,.95,1].entries()){
   const r=width*[.54,1,.92,.54,.04][i];
   for(const s of [-1,0,1]){
    points.push(x+dx*t+r*s,lift*t+.026*Math.sin(t*Math.PI)-.012*Math.abs(s),z+dz*t);
    new THREE.Color(tint).multiplyScalar(s===0?1.12:s===1?.88:.65).toArray(colors,colors.length);
   }
   if(i)for(let j=0;j<2;j++){
    const n=start+3*i+j;
    indices.push(n-3,n,n-2,n-2,n,n+1);
   }
  }
 }
 build(profile,feather);
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
 const pigment=new THREE.Float32BufferAttribute(colors,3);
 geo.setAttribute('color',pigment);geo.setAttribute('aMineral',pigment);
 geo.setIndex(indices);geo.computeVertexNormals();
 return geo;
}
function shapes(){
 const body=plumage((profile,feather)=>{
  profile([
   [-.50,.015,0,.005,.11,ink],[-.37,.02,0,.04,.132,down],
   [-.26,0,0,.098,.139,mantle,down],[-.06,0,0,.145,.16,mantle,down],
   [.10,.01,0,.144,.155,mantle,down],[.23,.02,0,.11,.12,neck,down],
   [.30,.038,0,.069,.067,neck,down],[.38,.061,0,.052,.049,neck,down],
   [.53,.091,0,.041,.042,neck,down],[.59,.103,0,.055,.055,neck,down],
   [.65,.11,0,.074,.068,neck,down],[.71,.109,0,.061,.057,neck,down],
   [.725,.104,0,.034,.039,ink],[.81,.093,0,.018,.025,'#975c35'],[.828,.089,0,.003,.008,ink]
  ]);
  for(const side of [-1,1]){
   const z=.061*side;
   profile([[.65,.13,z,.001,.001,ink],[.665,.13,z,.013,.01,ink],[.68,.13,z,.001,.001,ink]]);
   profile([[-.446,-.029,z,.005,.008,ink],[-.409,-.032,z,.012,.024,ink],[-.195,-.064,z,.018,.012,neck]]);
  }
 });
 const arm=plumage((_,f)=>{
  f(.018,0,.026,.54,.166,mantle,.015);
  for(let i=0;i<10;i++)f(-.07,.012+i*.043,-.105,.125,.064,i%2?quill:neck,-.014);
  f(.055,0,.03,.53,.114,'#968972',.026);
 });
 const hand=plumage((_,f)=>{
  for(let i=0;i<9;i++){
   const k=i/8;
   f(-.103+.221*k,0,-.158+.144*k,.14+.4*Math.sin(k*1.75),.051-.017*k,i%2?ink:quill,-.057*k);
  }
  f(.036,-.035,.034,.326,.113,mantle,.009);
 });
 return {body,arm,hand};
}
export const filmSeed=93523;
export const filmFlight={speed:6.7,depth:-45,height:42,center:17.2,drift:.74};
export function createFlock(material,seed){
 const group=new THREE.Group(),shape=shapes(),birds=[];
 group.name='Wild geese over the lake';
 function part(parent,geometry,name){
  const mesh=new THREE.Mesh(geometry,material);mesh.name=name;parent.add(mesh);return mesh;
 }
 for(let i=0;i<11;i++){
  const body=part(group,shape.body,'Wild goose');
  const wings=[-1,1].map(side=>{
   const arm=part(body,shape.arm,'Wing coverts');
   arm.scale.z=side;arm.position.set(0,.05,.072*side);
   const hand=part(arm,shape.hand,'Primary feathers');hand.position.set(0,.016,.497);
   return {arm,hand,side};
  });
  birds.push({body,wings});
 }
 let pass,flight;
 function arrange(index){
  const r=random((seed+Math.imul(index,0x9e3779b9))>>>0||1);
  const count=7+Math.floor(r()*5),movie=seed===filmSeed&&index===0;
  const dir=movie?1:r()<.5?-1:1;
  flight=movie?{dir,...filmFlight}:{dir,speed:6.3+r()*1.35,height:44+7*r(),
   depth:-42-25*r(),center:index===0?13+2*r():16+r()*4,drift:.55+r()*.37};
  const ranks=[0,0];
  for(const [i,bird] of birds.entries()){
   bird.body.visible=i<count;
   const side=i%2,rank=i?++ranks[side]:0;
   const scale=.93+.16*r();bird.body.scale.setScalar(scale);
   Object.assign(bird,{lag:rank*(side?2.23:2.87)+.47*r(),offset:(side?-1:1)*(rank*2.44+.32*r()),
    elevation:(r()-.5)*1.18,phase:r()*Math.PI*2,rate:2.23+r()*.46,rests:r()*5});
  }
  pass=index;
 }
 function update(seconds){
  // No incremental simulation. Replaying a camera shot restores the exact pose.
  // Keep the entire pass continuous across both extensions. Change formations
  // only once even the trailing birds have flown beyond the wide camera.
  const period=156,index=Math.floor((seconds+61)/period);
  if(index!==pass)arrange(index);
  const u=seconds-index*period-flight.center;
  const {dir,speed,height,depth,drift}=flight;
  const yaw=(dir<0?Math.PI:0)+dir*Math.atan2(drift,speed);
  const x=dir*(17+speed*u),z=depth-drift*u;
  for(const b of birds){
   if(!b.body.visible)continue;
   const beat=seconds*b.rate*Math.PI*2+b.phase+.32*Math.sin(seconds*2.2+b.phase);
   const flap=THREE.MathUtils.smoothstep(Math.cos(seconds*1.09+b.rests),-.68,.02);
   const climb=23*THREE.MathUtils.smoothstep(Math.abs(x),112,188);
   const rise=height+climb+THREE.MathUtils.clamp(u,-17,22)*.15+.68*Math.sin(u*.57)+b.elevation+.22*Math.sin(seconds*.94+b.phase);
   b.body.position.set(x-dir*b.lag+.3*Math.sin(u+b.phase),rise-.071*flap*Math.sin(beat),z+b.offset+.22*Math.cos(.93*u+b.phase));
   b.body.rotation.set(.058*Math.sin(u*1.2+b.phase),yaw+.018*Math.sin(u+b.phase),.036+.021*flap*Math.sin(beat-.3),'YZX');
   for(const {arm,hand,side} of b.wings){
    arm.rotation.x=-side*(.12+.67*flap*Math.sin(beat));
    hand.rotation.x=.08+flap*(.49*Math.cos(beat)-.15*Math.sin(beat));
    hand.rotation.y=-.07-.19*flap*(.5+.5*Math.cos(beat));
   }
  }
 }
 update(0);
 return {group,update,setSeed(value){
  if(seed===value)return;
  seed=value;
  pass=undefined;
 }};
}
