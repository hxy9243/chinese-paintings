import {filmFlight} from './geese.js';
// Poses for the 30 second flight. The cut boundaries also anchor the score.
export const duration=30;
export function filmPose(seconds){
 const t=Math.max(0,Math.min(duration,seconds));
 const lerp=(a,b,k)=>a+(b-a)*k;
 const blend=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],k));
 function move(start,end,a,b,aimA,aimB,fovA,fovB){
  const u=(t-start)/(end-start),k=u-.40*Math.sin(2*Math.PI*u)/(2*Math.PI);
  return {position:blend(a,b,k),target:blend(aimA,aimB,k),fov:lerp(fovA,fovB,k)};
 }
 if(t<6)return move(0,6,[12,29,103],[-7,18,69],[-39,12,9],[-41,10,7],40,36);
 if(t<12){
  const k=(t-6)/6,a=lerp(-.68,.26,k),r=lerp(38,31,k);
  return {position:[17.1+Math.sin(a)*r,13.8-4.6*k,45.42+Math.cos(a)*r],target:[17.1,9,45.42],fov:33+2*k};
 }
 if(t<17.5)return move(12,17.5,[8,7,150],[24,10,141],[12,15,42],[22,18,43],32,30);
 if(t<23){
  // Keep the flock above the lake, with room to see the hills behind it.
  const u=t-filmFlight.center,k=(t-17.5)/5.5,x=17+filmFlight.speed*u,z=filmFlight.depth-filmFlight.drift*u;
  return {position:[x-23-3*k,33+2*k,z+63+4*k],
   target:[x-1,39+.15*u,z],fov:28};
 }
 const u=(t-23)/7,k=1-(1-u)**2.35;
 return {position:blend([34,27,143],[0,58,220],k),target:blend([-6,14,-14],[0,29,-105],k),fov:lerp(34,38.4,k)};
}
