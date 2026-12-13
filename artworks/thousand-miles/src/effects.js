import * as THREE from 'three';
import {naturalColorsGLSL} from './natural-palette.js';
import {random} from './materials.js';
export const windVertex=`
uniform float clockSeconds,windStrength,vegetation;
attribute vec4 aAnchor;
varying vec3 restPoint;varying vec2 brushUv;
vec3 bendInWind(vec3 p,inout vec3 n){
 if(vegetation<.5||aAnchor.w<.01)return p;
 float h=max(aAnchor.w,.08),flex=clamp((p.y-aAnchor.y)/h,0.,1.25);
 float phase=aAnchor.x*.075+aAnchor.z*.047;
 float breeze=.63*sin(clockSeconds*.72+phase)+.23*sin(clockSeconds*1.31+phase*.7)+.14*sin(clockSeconds*.37-phase);
 float isGrass=1.-step(1.5,h),amplitude=mix(.19,h*.25,isGrass)*windStrength;
 float sway=breeze*amplitude*flex*flex;
 vec2 direction=vec2(.93,.37);p.xz+=direction*sway;
 n.y-=dot(n.xz,direction)*(2.*amplitude*breeze*flex/h);
 // Tips have a little independent flutter, under the same spatially coherent gust.
 float flutter=sin(clockSeconds*1.9+restPoint.x*1.6+restPoint.z*1.3)*.013*windStrength*flex;
 p.x+=flutter;p.y+=flutter*.22;n=normalize(n);return p;
}`;
export function createWaterStrokes(atlas){
 const r=random(87231),p=[],uv=[],data=[],idx=[];
 for(let i=0;i<1700;i++){
  const x=-170+r()*340,z=-315+r()*630,len=1.1+r()**1.5*7.2,width=.035+r()*.12,opacity=.15+r()*.25,seed=r(),base=p.length/3;
  for(let j=0;j<=12;j++){const t=j/12,arc=Math.sin(t*Math.PI)*(.08+seed*.26);for(const side of [-1,1]){p.push(x+(t-.5)*len,.036,z+arc+side*width);uv.push(t,side*.5+.5);data.push(opacity,seed);}}
  for(let j=0;j<12;j++){const a=base+j*2;idx.push(a,a+1,a+3,a,a+3,a+2);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('stroke',new THREE.Float32BufferAttribute(data,2));g.setIndex(idx);
 const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,uniforms:{clockSeconds:{value:0},waterMotion:{value:.8},brushAmount:{value:1},atlas:{value:atlas}},vertexShader:`attribute vec2 stroke;uniform float clockSeconds,waterMotion;varying vec2 brush;varying vec2 info;void main(){
  vec3 p=position;float t=clockSeconds*waterMotion;
  p.x+=t*.11+.48*sin(position.z*.045-t*.24+stroke.y*.5);
  p.z+=t*.48+.38*sin(position.x*.033-t*.19+stroke.y*.5);
  p.z+=sin(uv.x*6.283+stroke.y*6.28-t*.7)*.07*sin(uv.x*3.14159);
  brush=uv;info=stroke;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,fragmentShader:`uniform sampler2D atlas;uniform float brushAmount;varying vec2 brush,info;void main(){float end=pow(max(0.,sin(brush.x*3.14159)),.65),edge=1.-smoothstep(.28,1.,abs(brush.y*2.-1.));float hair=.38+.62*texture2D(atlas,brush*vec2(.7,.16)+info.y).r;vec3 color=mix(vec3(.11,.15,.14),vec3(.23,.30,.26),step(.82,info.y));gl_FragColor=vec4(color,info.x*end*edge*hair*brushAmount);
 #include <colorspace_fragment>
 }`});
 const mesh=new THREE.Mesh(g,mat);mesh.name='Curved drifting lake ink strokes';mesh.visible=false;mesh.renderOrder=2;mesh.userData={strokeCount:1700,clock:'absolute',drift:[.11,.48]};return mesh;
}
export function createInkSky(noise){
 const m=new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,toneMapped:false,
  uniforms:{clockSeconds:{value:0},atmosphereAmount:{value:.9}},
  vertexShader:`
   varying vec3 direction;
   void main(){
    direction=position;
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=clip.xyww;
   }`,
  fragmentShader:`
   uniform float clockSeconds,atmosphereAmount;
   varying vec3 direction;
   ${noise}
   ${naturalColorsGLSL}
   void main(){
    vec3 ray=normalize(direction);
    float height=smoothstep(-.048,.26,ray.y);
    vec3 color=mix(natural_horizon,natural_sky,height);
    // Thin, stretched washes leave clear blue between them.
    vec3 uv=ray*vec3(5.,26.,5.)-vec3(clockSeconds*.003,0.,0.);
    float billow=noise(uv);
    float wisp=noise(uv*2.4+billow*.85);
    float cloud=smoothstep(.36,.79,.64*billow+.26*wisp+.10*noise(uv*6.5));
    color=mix(color,vec3(.95,.98,.96),cloud*height*.55*atmosphereAmount);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`
 });
 const sky=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),m);
 sky.name='Pearl horizon and morning sky';sky.visible=false;sky.frustumCulled=false;sky.renderOrder=-1;
 return sky;
}
export const atmosphereFragment=`
uniform float mistAmount;
vec3 applyAtmosphere(vec3 color,vec3 point,float depthValue){
 // Sky already carries the horizon wash. Only surfaces have a path through air.
 if(depthValue>=farPlane*.999||atmosphereAmount<.001)return color;
 vec3 origin=cameraWorld[3].xyz,delta=point-origin;
 float travel=length(delta);
 // Measure deep air continuously, including oblique views through the pass.
 float path=max(0.,travel-65.);
 float optical=mistAmount*path*(.072+.74*smoothstep(110.,1230.,path));
 // The far basin gathers humid air even above the lake mist. Both layers
 // are integrated along the ray, including the space in front of a peak.
 float basin=0.;
 // Shallow mist follows the lake. Integrate up to the visible point so
 // nearby roof lines and the bridge are never behind a distant sheet.
 float lake=0.;
 for(int i=0;i<10;i++){
  vec3 p=origin+delta*((float(i)+.5)/10.);
  float remote=smoothstep(.0,245.,-p.z);
  vec3 drift=p-vec3(clockSeconds*.72,0.,clockSeconds*.16);
  float bank=noise(drift*vec3(.009,.018,.017)+vec3(5.,1.,8.));
  float curl=noise(drift*vec3(.025,.047,.031)+vec3(12.,6.,2.));
  float h=(p.y-5.-14.*(bank-.5))/(12.+14.*curl);
  basin+=remote*(.65+.48*bank+.20*curl)*exp(-max(p.y,0.)*.0045);
  lake+=remote*exp(-h*h)*(.24+.76*smoothstep(.15,.81,bank*.68+curl*.32));
 }
 optical+=mistAmount*travel*(.067*lake+.077*basin);
 // Dissolve the last few metres at the foot in intermittent lake fog.
 float foot=1.-smoothstep(0.,27.,point.y);
 optical+=mistAmount*215.*foot*smoothstep(60.,285.,-point.z)*smoothstep(75.,380.,travel);
 // High saddle mist catches the light across the base of the far peaks.
 float veil=smoothstep(115.,250.,-point.z)*smoothstep(24.,58.,point.y);
 float wisp=noise((point-vec3(.72,0.,.16)*clockSeconds)*vec3(.019,.025,.012));
 optical+=mistAmount*veil*(540.+850.*wisp)*(1.-.62*smoothstep(56.,109.,point.y));
 vec3 air=mix(natural_fog,natural_horizon,smoothstep(470.,1640.,travel));
 return mix(color,air,1.-exp(-optical*atmosphereAmount));
}`;
