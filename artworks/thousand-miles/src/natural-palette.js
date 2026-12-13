import * as THREE from 'three';

// Mineral pigment, unpainted silk and daylight are separate color sources.
// Swatches are sRGB. Convert once before mixing washes in linear space.
export const naturalPalette={
 paper:'#c3c9bb',earth:'#917e5e',sandstone:'#ccb58c',sage:'#88b989',
 rock:'#419b99',slate:'#16699e',cleft:'#17423f',water:'#5e8072',
 meadow:'#8da86e',rush:'#477f66',path:'#c6ad83',leaves:'#345748',leafTips:'#627d52',bark:'#654c39',timber:'#7b543c',
 roof:'#293b3c',horizon:'#e4eddf',sky:'#76afc8',fog:'#c1dcda',
};
const glsl=hex=>{const c=new THREE.Color(hex);return `vec3(${[c.r,c.g,c.b].map(v=>v.toFixed(5)).join(',')})`;};
export const naturalColorsGLSL=Object.entries(naturalPalette).map(([key,color])=>`const vec3 natural_${key}=${glsl(color)};`).join('\n');

export const naturalTerrainGLSL=`
vec3 naturalTerrain(float rel,float face,float wash,float grain,vec3 n){
 // Carry the blue down selected shaded ribs. On projecting green spurs
 // even the exposed summit keeps its pale green wash.
 float rock=step(.5,abs(rockField.w));
 float blue=mix(.35,rockField.z,rock);
 if(detailKind>8.5)blue=.32+.65*noise(restPoint*.23);
 float shadow=1.-face;
 float flank=noise(restPoint*vec3(.105,.035,.11));
 float band=rel+.23*(flank-.5)+.085*(grain-.5)+.13*(shadow-.5);
 float malachite=smoothstep(.08,.49,band);
 float azurite=smoothstep(.36,.89,band+.43*(blue-.5))*smoothstep(.03,.68,blue+.13*shadow);
 vec3 earth=mix(natural_earth,natural_sandstone,.16+.59*wash);
 vec3 green=mix(natural_cleft,natural_sage,.28+.66*face);
 green=mix(green,vec3(.43,.59,.31),.35*smoothstep(.66,.96,band)*face);
 vec3 stone=mix(natural_slate,natural_rock,.07+.52*face*(1.-blue*.73));
 vec3 hue=mix(mix(earth,green,malachite),stone,azurite);
 hue*=.81+.31*wash+.13*(grain-.5);
 return mix(earth*.88,hue,clamp(layerAmount,0.,1.));
}
`;
