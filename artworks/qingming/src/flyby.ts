// The same scroll coordinates as the street, approach, river and panorama shots.
type Pose = [s:number, depth:number, height:number, width:number, yaw:number, elevation:number];
type Shot = [start:number, end:number, from:Pose, to:Pose];
const shots: Shot[] = [
  [0,5,[-37.8,7.4,1.05,18,-17,44],[-33,5,1,21,-6,41]],
  [5,11,[8.7,6,1.25,13.5,35,29],[8,2.3,1.65,15,51,34]],
  [11,18,[6.8,-.4,1.6,20,-79,17],[8,-1.3,1.4,23,-56,24]],
  [18,34,[7.7,0,1.35,23,12,48],[-30,0,1.15,155,30,30]],
];
export const tourDuration = 39;
export function flybyPose(time:number, aspect:number) {
  const [start,end,a,b]=shots.find(shot=>time<shot[1]) ?? shots[3];
  const r=Math.min(1,Math.max(0,(time-start)/(end-start)));
  const smooth=r*r*(3-2*r);
  const wide=start===18;
  const k=wide ? .7*r*r*r*(10+r*(6*r-15))+.3*smooth : .44*r+.56*smooth;
  const at=(i:number,u=k)=>u===1?b[i]:a[i]+(b[i]-a[i])*u;
  const width=a[3]*Math.pow(b[3]/a[3],k);
  // Preserve the frame on wide screens. On phones ease from a closer crop
  // into the entire scroll so foreground figures stay legible on the way.
  const crop=Math.pow(Math.min(1,aspect*9/16),.40*(wide?1-k:1));
  return {
    s:at(0,wide?k*(.44+.56*k):k), depth:at(1), height:at(2),
    width:width*crop*Math.max(1,aspect*9/16), yaw:at(4), elevation:at(5)
  };
}
