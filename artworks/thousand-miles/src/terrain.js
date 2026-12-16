import * as THREE from 'three';
import {outerHouses} from './scroll-wings.js';
import {ravine} from './cascade.js';
import {naturalPalette} from './natural-palette.js';
import {buildRockFields,sampleRock,reliefNoise} from './rock-form.js';
export const WATER=0;
import {peaks,referenceToWorld} from './mountain-shapes.js';
import {shoreDistanceExact,shoreDistanceGLSL,shoreRegions,distantRidgeTraces} from './reference-composition.js';
export {shoreDistanceMap} from './reference-composition.js';
import {lowlandRelief,foothills,spurHeight} from './lowlands.js';
export {peaks};
export function smoothstep(a,b,x){let t=THREE.MathUtils.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}
// Retained alignment guides for bridge landings and sparse detail sampling.
// The actual coast is defined by the authored shoreline footprints.
function shoreFringe(z){return smoothstep(72,105,z)*(1.7*Math.sin(z*.085)+.7*Math.sin(z*.27+1.2));}
export function leftEdge(z){return -46+7*Math.sin((z+25)*.027)+6*Math.exp(-(((z-27)/30)**2))+25*Math.exp(-(((z-45)/47)**2))+shoreFringe(z);}
export function rightEdge(z){return 53+10*Math.sin((z+10)*.021)-22*Math.exp(-(((z+90)/55)**2))-8*Math.exp(-(((z-45)/45)**2))-shoreFringe(z+9);}
export function bankDistance(x,z){return shoreDistanceExact(x,z);}
export function riverCenter(z){return (leftEdge(z)+rightEdge(z))/2;}
export function riverWidth(z){return (rightEdge(z)-leftEdge(z))/2;}
export const shoreGLSL=shoreDistanceGLSL;
export const bridgeBanks={left:[leftEdge(45)-1.5,2.30,45],right:[rightEdge(46)+1.5,2.30,46]};
// Limit relief sampling to the nearby depth band of each terrain row.
const rows=new Map();
for(const field of buildRockFields()){
 for(let band=Math.floor((field.z-field.wz*1.3)/12);band<=Math.floor((field.z+field.wz*1.3)/12);band++){
  if(!rows.has(band))rows.set(band,[]);
  rows.get(band).push(field);
 }
}
function rawTerrainInfo(x,z){
 const d=bankDistance(x,z),shore=smoothstep(-3.5,3.5,d);
 const chips=reliefNoise(x*.48,z*.48),beds=reliefNoise(x*.11,z*.17);
 const fine=.18*chips+.37*beds;
 let h=-1.3+shore*(2.6+fine+.18*Math.sin(x*.14+z*.08)),rel=0,mh=0,runner=0,fold=0,rock=[0,0,0,0];
 const relief=(lowlandRelief(x,z)*.57+spurHeight(x+beds*1.5,z+chips)*(.91+.18*beds+.11*chips))*smoothstep(.2,11,d),lowHill=-1.3+shore*(2.6+relief+fine*.5);
 if(lowHill>h){h=lowHill;rel=.08+Math.min(.39,relief*.043);}
 for(const field of rows.get(Math.floor(z/12))??[]){
  if(Math.abs(x-field.x)>field.wx*2.7+(field.blue===undefined?0:field.wz*1.6)||Math.abs(z-field.z)>field.wz*2.7)continue;
  const info=sampleRock(field,x,z),v=info.height;
  if(v>mh){runner=mh;mh=v;rel=info.relative;fold=info.kind>0?.35:0;rock=[info.seam,info.cross,info.seed,[0,16,31,32].includes(field.i)?-1:info.kind];}else runner=Math.max(runner,v);
 }
 if(mh-1.65>h){h=mh-1.65+fine*.12;rock[0]=Math.max(rock[0],(1-smoothstep(0,3.6,mh-runner))*.85);}else{rel=relief>.12?.08+Math.min(.39,relief*.043):0;rock=[0,0,0,0];}

 // The extended apron finishes underwater, beyond the flight, rather than
 // exposing a vertical rectangular wall at the old foreground boundary.
 const rim=smoothstep(-563,-530+5*Math.sin(z*.043),x)*(1-smoothstep(542+5*Math.sin(z*.039),574,x))*(1-smoothstep(282+9*Math.sin(x*.035),331,z))*smoothstep(-359,-341,z);
 h=THREE.MathUtils.lerp(-5,ravine(x,z,h),rim);
 return{height:h,relative:rel,shore:Math.max(0,1-Math.abs(d)/10),fold,rock};
}
export const moorings=[[41,48,.12],[34,51,-.22]];
export const settlementSites=[[-119,-16],[-111,-9],[-100,-10],[-36,18],[-39,6],[94,-16],[111,-11],[119,14],[-50,-9]];
export const allSites=[...settlementSites,...outerHouses];
const plateaus=settlementSites.map(([x,z])=>({x,z,y:Math.min(rawTerrainInfo(x,z).height+.10,bankDistance(x,z)<13?5.6:12)}));
for(const [x,z,y,s] of outerHouses)plateaus.push({x,z,y,radius:5.6*s+.6});
function ungradedInfo(x,z){
 const info=rawTerrainInfo(x,z);
 for(const p of plateaus){
  if(Math.abs(x-p.x)>13||Math.abs(z-p.z)>13)continue;
  const radius=p.radius??4.6;
  const blend=1-smoothstep(radius,p.radius?radius+6:8.2,Math.hypot(x-p.x,z-p.z));
  info.height=THREE.MathUtils.lerp(info.height,p.y,blend);
  info.relative*=1-blend*.82;info.fold*=1-blend;
 }
 return info;
}
export const ungradedTerrainHeight=(x,z)=>ungradedInfo(x,z).height;
// Authored [x, height, z] stations follow the shoulders of the terrain.
// Each route is one continuous curve, from a tangent at the bridge deck
// through the village and up to a pass hidden behind the facing slope.
export const approachRoads=[
 {name:'Left bank wooded road',width:1.95,controls:[
  bridgeBanks.left,[-14,2.29,44.96],[-18,2.02,44],[-22,1.79,40],[-25,1.7,34],
  [-26,1.88,28],[-29.8,2.16,22],[-30.5,2.68,16],[-33,3.61,10],
  [-33.7,4.52,5],[-35.6,4.86,-2],[-36,4.56,-7],[-39,4.14,-11],
  [-43.5,3.94,-12.6],[-48,3.73,-15],[-53,3.61,-16.7],[-57,3.17,-18.3],
  [-64,2.28,-20],[-74,2.4,-20],[-82,4,-17],[-87,3.42,-13],[-90,2.54,-7],[-96,2.36,-3.5],
  [-103,2.85,-3],[-110,2.94,-2.9],[-118,3.3,-5.6],[-124.5,3.66,-12],
  [-124.7,3.72,-17.3],[-122.55,4.65,-21.5],[-120.7,6.02,-26],[-121.4,6.55,-32],
  [-122.7,5.83,-36],[-124.4,3.78,-42],[-129,2.23,-48]
 ]},
 {name:'Right terrace footpath',width:1.95,controls:[
  bridgeBanks.right,[58,2.27,46.03],[61,1.96,43.7],[62.4,1.8,38.2],[66,2.07,32],
  [73,2.72,27],[77,3.04,22],[78,3.08,15],[81,2.63,9],[89,1.98,3],
  [94,1.8,-4],[102,1.73,-10],[105,1.83,-16],[110,2.22,-21],[114,2.58,-28],
  [119,2.22,-36],[129,1.65,-39],[134,1.66,-46],[132,2.56,-56],
  [134,3.57,-63],[138,5.48,-69],[141,6.52,-68],[143,7.25,-62],[145,8.01,-62],
  [145,8.88,-68],[141,9.12,-78],[136,9,-84],[129,6.85,-85],
  [124,5.12,-84],[119,3.24,-89],[118,2.02,-97],[113,1.75,-105]
 ]}
].map(road=>{
 const curve=new THREE.CatmullRomCurve3(road.controls.map(p=>new THREE.Vector3(...p)),false,'centripetal');
 const length=curve.getLength(),count=Math.ceil(length/.38);
 const samples=curve.getSpacedPoints(count);
 const widths=samples.map((p,i)=>{
  const d=length*i/count;
  const landing=1.12*(1-smoothstep(0,7,d));
  const trail=smoothstep(24,105,d);
  return landing+road.width-.86*trail+.14*reliefNoise(p.x*.41,p.z*.41);
 });
 return {...road,curve,samples,widths};
});
const roadBins=new Map();
for(const road of approachRoads)for(let i=1;i<road.samples.length;i++){
 const a=road.samples[i-1],b=road.samples[i],record={a,b,road,width:road.widths[i-1]};
 for(let x=Math.floor((Math.min(a.x,b.x)-5)/8);x<=Math.floor((Math.max(a.x,b.x)+5)/8);x++)for(let z=Math.floor((Math.min(a.z,b.z)-5)/8);z<=Math.floor((Math.max(a.z,b.z)+5)/8);z++){const key=x+','+z;if(!roadBins.has(key))roadBins.set(key,[]);roadBins.get(key).push(record);}
}
export function nearestRoad(x,z){
 let distance=Infinity,height=0,road=null,width=0;
 for(const s of roadBins.get(Math.floor(x/8)+','+Math.floor(z/8))||[]){const dx=s.b.x-s.a.x,dz=s.b.z-s.a.z,t=THREE.MathUtils.clamp(((x-s.a.x)*dx+(z-s.a.z)*dz)/(dx*dx+dz*dz),0,1),d=Math.hypot(x-s.a.x-dx*t,z-s.a.z-dz*t);if(d<distance){distance=d;height=THREE.MathUtils.lerp(s.a.y,s.b.y,t);road=s.road;width=s.width;}}
 return{distance,height,road,width};
}
export function terrainInfo(x,z){
 const info=ungradedInfo(x,z),road=nearestRoad(x,z);
 if(!road.road)return info;
 const half=road.width*.5;
 const blend=1-smoothstep(half+.43,half+2.12,road.distance);
 info.height=THREE.MathUtils.lerp(info.height,road.height,blend);
 info.relative*=1-blend*.62;
 info.fold*=1-blend;
 return info;
}
// Finer samples reduce stair steps on the narrow rock shoulders. All roots
// and brush ribbons interpolate the triangles from this same grid.
export const terrainBounds={nx:1290,nz:765,x0:-379.5652173913044-210*769.1304347826087/870,x1:389.5652173913044+210*769.1304347826087/870,z0:-360,z1:-360+490/360*510};
const terrainGrid={...terrainBounds,heights:null},shoalGrids=[];
export function terrainHeight(x,z){
 let height=gridHeight(terrainGrid,x,z);
 for(const g of shoalGrids)height=Math.max(height,gridHeight(g,x,z));
 return Number.isFinite(height)?height:terrainInfo(x,z).height;
}
function gridHeight(g,x,z){
 if(!g.heights||x<g.x0||x>g.x1||z<g.z0||z>g.z1)return -Infinity;
 // Sample the exact two triangles of the existing terrain mesh. Roots,
 // downhill brush ribbons and camera collision then agree with the surface,
 // without rebuilding every mountain field for every tiny brush step.
 const xx=(x-g.x0)/(g.x1-g.x0)*g.nx,zz=(z-g.z0)/(g.z1-g.z0)*g.nz,i=Math.min(g.nx-1,Math.floor(xx)),j=Math.min(g.nz-1,Math.floor(zz)),fx=xx-i,fz=zz-j,a=j*(g.nx+1)+i;
 const h=g.heights,h00=h[a],h10=h[a+1],h01=h[a+g.nx+1],h11=h[a+g.nx+2];
 return fx>=fz?h00+(h10-h00)*fx+(h11-h10)*fz:h00+(h11-h01)*fx+(h01-h00)*fz;
}
function closedGrid(nx,nz,bounds,heightField,material,name,mineral=true){
 const [x0,x1,z0,z1]=bounds,p=[],uv=[],color=[],min=[],strata=[],idx=[];
 const turf=new THREE.Color(naturalPalette.meadow),rush=new THREE.Color(naturalPalette.rush);
 const ochre=new THREE.Color(naturalPalette.earth),blue=new THREE.Color(naturalPalette.slate),green=new THREE.Color(naturalPalette.sage);
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz,info=heightField(x,z),h=info.height;
  p.push(x,h,z);uv.push(x*.1,z*.1);min.push(info.relative||0,info.shore||0,info.fold||0);strata.push(...(info.rock||[0,0,0,0]));
  const relative=info.relative||0,blueWeight=info.rock?.[2]??.5,c=ochre.clone().lerp(green,smoothstep(.08,.49,relative)).lerp(blue,smoothstep(.36,.89,relative+.43*(blueWeight-.5))*smoothstep(.03,.68,blueWeight));
  if(mineral){
   const meadow=rush.clone().lerp(turf,smoothstep(.25,4.2,h));
   c.lerp(meadow,(1-smoothstep(2.5,11,h))*(.6+.15*reliefNoise(x*.12,z*.12)));
  }
  color.push(c.r,c.g,c.b);
 }
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+2,d=a+nx+1;idx.push(a,c,b,a,d,c);}
 const edge=[];for(let i=0;i<=nx;i++)edge.push(i);for(let j=1;j<=nz;j++)edge.push(j*(nx+1)+nx);for(let i=nx-1;i>=0;i--)edge.push(nz*(nx+1)+i);for(let j=nz-1;j>0;j--)edge.push(j*(nx+1));
 const low=[];for(const v of edge){low.push(p.length/3);p.push(p[v*3],-36,p[v*3+2]);uv.push(0,0);min.push(0,0,0);strata.push(0,0,0,0);color.push(ochre.r*.55,ochre.g*.55,ochre.b*.55);}
 for(let j=0;j<edge.length;j++){const k=(j+1)%edge.length;idx.push(edge[j],edge[k],low[k],edge[j],low[k],low[j]);}
 const center=p.length/3;p.push((x0+x1)/2,-36,(z0+z1)/2);uv.push(0,0);min.push(0,0,0);strata.push(0,0,0,0);color.push(.1,.09,.04);for(let j=0;j<low.length;j++)idx.push(center,low[j],low[(j+1)%low.length]);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));g.setAttribute('aMineral',new THREE.Float32BufferAttribute(min,3));g.setAttribute('aRock',new THREE.Float32BufferAttribute(strata,4));g.setIndex(idx);g.computeVertexNormals();
 const mesh=new THREE.Mesh(g,material);mesh.name=name;mesh.receiveShadow=true;mesh.userData={closedVolume:true,referenceProjection:false,grid:{nx,nz}};return mesh;
}
export function buildTerrain(m){
 shoalGrids.length=0;
 const group=new THREE.Group();group.name='Connected mineral mountains and shores';const mountains=new THREE.Group();mountains.name='Complete mineral terrain, low foothills and distant shores';mountains.userData.lowlandFoothills=foothills;group.add(mountains);
 const land=closedGrid(terrainGrid.nx,terrainGrid.nz,[terrainGrid.x0,terrainGrid.x1,terrainGrid.z0,terrainGrid.z1],terrainInfo,m.terrain,'Blue-green mountain terrain');mountains.add(land);
 const heights=new Float32Array((terrainGrid.nx+1)*(terrainGrid.nz+1));for(let i=0;i<heights.length;i++)heights[i]=land.geometry.attributes.position.getY(i);terrainGrid.heights=heights;
 const water=new THREE.Mesh(new THREE.PlaneGeometry(1800,2200,1,1).rotateX(-Math.PI/2),m.water);water.position.set(0,WATER,-400);water.name='Broad jade lake';water.receiveShadow=true;group.add(water);
 const far=new THREE.Group();far.name='Traced distant ridges and separated jade shoals';const records=[],fields=[];
 for(const spec of distantRidgeTraces){
  const nodes=spec.trace.map(p=>referenceToWorld(p,spec.z)),taper=65,x0=nodes[0].x-taper,x1=nodes.at(-1).x+taper;
  const field=(x,z)=>{
   let top=-5;
   for(let j=1;j<nodes.length;j++){const a=nodes[j-1],b=nodes[j];if(x<a.x||x>b.x)continue;const t=(x-a.x)/(b.x-a.x);// Keep the traced endpoints while breaking the connecting arcs.
    const rough=reliefNoise(x*.087,spec.z*.025)+.47*reliefNoise(x*.31,spec.z*.11);
    top=a.y+(b.y-a.y)*t-1.65+Math.sin(Math.PI*t)*rough*2.1;break;}
   if(x<nodes[0].x)top=-5+(nodes[0].y-1.65+5)*smoothstep(x0,nodes[0].x,x);
   if(x>nodes.at(-1).x)top=-5+(nodes.at(-1).y-1.65+5)*(1-smoothstep(nodes.at(-1).x,x1,x));
   const u=Math.abs(z-spec.z)/(z>spec.z?spec.front:spec.back);
   const streak=x*.039+u*.85+.32*reliefNoise(x*.052,z*.037);
   const fold=reliefNoise(streak,z*.019)+.37*reliefNoise(streak*3,z*.033);
   const v=THREE.MathUtils.clamp(u+.18*Math.sin(Math.PI*u)*fold,0,1);
   const profile=(1-v*v)**2;
   const strength=smoothstep(0,16,top)*smoothstep(x0,nodes[0].x+22,x)*(1-smoothstep(nodes.at(-1).x-30,x1,x));
   return{height:-5+(top+5)*profile,relative:profile*strength,fold:.5+.35*fold,shore:0};
  };
  fields.push(field);far.add(closedGrid(420,64,[x0,x1,spec.z-spec.back,spec.z+spec.front],field,m[spec.z> -800?'rangeMiddle':'rangeFar'],spec.name,false));
  records.push({name:spec.name,centerZ:spec.z,closedVolume:true,trace:spec.trace});
 }
 // Shoals lie beyond the main mesh. Their thin rounded volumes share the
 // authored water-plane footprints and can be explored from every direction.
 for(const region of shoreRegions.slice(2)){
  const [x0,x1,z0,z1]=region.bounds;
  const field=(x,z)=>{if(x<x0-5||x>x1+5||z<z0-5||z>z1+5)return{height:-36};const d=shoreDistanceExact(x,z);return{height:-2.2+smoothstep(-1.2,1.2,d)*(3.1+.8*smoothstep(0,7,d)),relative:.38,shore:1-smoothstep(0,8,Math.abs(d))};};
  fields.push(field);const mesh=closedGrid(240,96,[x0-5,x1+5,z0-5,z1+5],field,m.terrain,region.name);far.add(mesh);
  const heights=new Float32Array(241*97);for(let i=0;i<heights.length;i++)heights[i]=mesh.geometry.attributes.position.getY(i);shoalGrids.push({nx:240,nz:96,x0:x0-5,x1:x1+5,z0:z0-5,z1:z1+5,heights});
 }
 mountains.add(far);return{group,mountains,terrain:land,water,background:{group:far,records,height:(x,z)=>Math.max(...fields.map(f=>f(x,z).height))}};
}
