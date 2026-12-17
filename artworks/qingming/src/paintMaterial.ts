import * as THREE from "three";
import { PAINTING_BOUNDS, paintingBoundaryShader } from "./paintingBoundary";
import {
  paletteAmount,
  palettePaper,
  paletteInk,
  indigoPigment,
  silkPigment,
  PALETTES,
  ART_STYLES,
  currentArtStyleUniforms,
} from "./scenePalette";
import { roadUniforms, roadShader } from "./roadSurface";
import { riverShader, waterBrushShader, WATER_LEVEL } from "./riverSurface";
import { castShadowGLSL, shadowUniforms } from "./sunShadows";
import { reflectionGLSL } from "../../thousand-miles/src/water-reflections.js";

// All water surfaces (including the moat) share the same reflection buffer.
export const riverReflectionUniforms = {
  reflectedColor: { value: null as THREE.Texture | null },
  reflectedView: { value: new THREE.Matrix4() },
  reflectedTexel: { value: new THREE.Vector2(1,1) },
  reflectionEnabled: { value: 0 },
  reflectionLevel: { value: WATER_LEVEL },
};

// Geometry-space pigment stays attached while subjects and camera move.
// Song tile/timber grain and five-tone ink shading are shared across styles.
export const paintingAmount = { value: 1 };
export const hullWashes = Array.from({length:16},()=>new THREE.Vector4(1e3,1e3,0,0));
export const waterTime = { value: 0 };

// Bend branches, dry-ink outlines and leaf anchors together in world space.
// Rooted bark stays still; the tips of individual leaves flutter separately.
const crownWind = `
  float windPhase=world.x*.61+world.z*.43-waterTime*1.34;
  float bow=smoothstep(.9,5.7,world.y);
  world.xyz+=vec3(1.,.09,.57)*bow*(.063*sin(windPhase)+.019*sin(windPhase*2.3+world.y));
`;

function classifySurface(color: number, ground: boolean, bank: boolean, water: boolean, foliage: boolean): number {
  if (water) return 4;
  if (foliage) return 3;
  if (ground || bank) return 0;
  // Tile roofs (charcoal/warm gray/brown-gray)
  if (color === 0x786746 || color === 0x8b7854 || color === 0x64665f || color === 0x66675f) return 1;
  // Plaster / lime walls
  if (color === 0xc8b486 || color === 0xc5b58b) return 2;
  // Reference houses share a vertex-painted batch with timber. Keep the
  // base and raised tile caps distinct within it for directional glints.
  if (color === 0x686352) return 6;
  if (color === 0x756f5d) return 7;
  // Timber, bamboo, hulls, and props
  return 5;
}

export function paintMaterial(
  color: number,
  ground = false,
  bank = false,
  water = false,
  treePart?: "leaf" | "bark",
  vertexPaint = false,
) {
  const foliage = treePart === "leaf";
  const surfaceKind = classifySurface(color, ground, bank, water, foliage);
  return new THREE.ShaderMaterial({
    clipping: true,
    uniforms: {
      pigment: { value: new THREE.Color(silkPigment(color)) },
      alternatePigment: { value: new THREE.Color(indigoPigment(color)) },
      paletteAmount,
      palettePaper,
      paletteInk,
      silverRiver: currentArtStyleUniforms.silverRiver,
      styleSurface: currentArtStyleUniforms.styleSurface,
      ...(bank ? { silverRoad: { value: new THREE.Color(ART_STYLES["silver-river"].road) } } : {}),
      styleFinish: currentArtStyleUniforms.styleFinish,
      surfaceKind: { value: surfaceKind },
      bank: { value: bank ? 1 : 0 },
      ...(bank ? roadUniforms : {}),
      roadPigment: { value: new THREE.Color(PALETTES.silk.road) },
      alternateRoadPigment: {
        value: new THREE.Color(PALETTES["indigo-amber"].road),
      },
      painting: paintingAmount,
      ground: { value: ground ? 1 : 0 },
      water: { value: water ? 1 : 0 },
      waterTime,
      hullWashes:{value:hullWashes},
      ...shadowUniforms,
      ...(water ? riverReflectionUniforms : {}),
    },
    transparent: true,
    depthWrite: !ground,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      ${vertexPaint?"attribute vec3 silkWash; attribute vec4 mineralWash; varying vec3 silkTone; varying vec4 mineralTone;":""}
      varying vec3 point; varying vec3 facing; varying vec3 brushPoint;
      uniform float water;uniform float waterTime;
      ${foliage ? "attribute vec3 leafData; varying vec2 leafWash;" : ""}
      ${riverShader}
      void main(){vec4 world=modelMatrix*vec4(position,1.);point=world.xyz;brushPoint=position;
        ${vertexPaint?"silkTone=silkWash; mineralTone=mineralWash;":""}
        facing=normalize(mat3(modelMatrix)*normal);
        if(water>.5){world.y=waterHeight(riverPoint(world.xyz),waterTime);}
        ${treePart ? crownWind : ""}
        ${foliage ? `
        leafWash=leafData.xy;
        float wave=world.x*.78+world.z*.45-waterTime*1.42;
        float breeze=(.58+.42*sin(wave))*(.029*sin(wave*2.1+world.y)+.012*cos(world.z*4.3-waterTime*4.1));
        world.xyz+=vec3(1.,.32,.54)*breeze*leafData.z;` : ""}
        point=world.xyz;
        vec4 mvPosition=viewMatrix*world;gl_Position=projectionMatrix*mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      uniform vec4 hullWashes[16];
      ${foliage ? "varying vec2 leafWash;" : ""}
      ${vertexPaint?"varying vec3 silkTone; varying vec4 mineralTone;":""}
      uniform vec3 pigment;uniform vec3 alternatePigment;uniform float paletteAmount;uniform vec3 palettePaper;uniform vec3 paletteInk;
      uniform float silverRiver;
      ${bank ? "uniform vec3 silverRoad;" : ""}
      uniform vec4 styleSurface;uniform vec4 styleFinish;uniform float surfaceKind;
      uniform vec3 roadPigment;uniform vec3 alternateRoadPigment;uniform float bank;
      uniform float painting;uniform float ground;uniform float water;uniform float waterTime;
      varying vec3 point;varying vec3 facing;varying vec3 brushPoint;
      float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
      ${paintingBoundaryShader}
      ${bank ? roadShader : ""}
      ${castShadowGLSL}
      ${water ? waterBrushShader + reflectionGLSL : ""}
      ${riverShader}
      void main(){
        #include <clipping_planes_fragment>
        vec3 stroke=brushPoint;
        vec3 n=normalize(facing);
        float aoStrength=styleSurface.x, tileDetail=styleSurface.y, mineralSat=styleSurface.z, shadowContrast=styleSurface.w;
        float wash=noise(stroke*1.8)*.62+noise(stroke*7.5)*.38;
        vec3 sunDir=normalize(vec3(-.58,1.,.74));
        // The two roof slopes have opposite triangle winding.
        float roofPart=${vertexPaint?"mineralTone.a":"max(0.,surfaceKind-5.)*.5"};
        bool tile=(surfaceKind>.5 && surfaceKind<1.5) || (silverRiver>.5 && roofPart>.25);
        if(silverRiver>.5 && tile && n.y<0.)n=-n;
        float sunDot=max(0.,dot(n,sunDir));
        float silver=0.;
        float shade=.68+.32*sunDot;
        vec3 paper=palettePaper;
        float mineralMix=clamp(max(paletteAmount,mineralSat),0.,1.);
        vec3 localPigment=${vertexPaint?"mix(silkTone,mineralTone.rgb,mineralMix)":"mix(pigment,alternatePigment,mineralMix)"};
        ${foliage ? `
        // Mineral green in the shade, gamboge at the ends of the shoots.
        float light=clamp(leafWash.x+.19*(wash-.5),0.,1.);
        vec3 green=mix(vec3(.027,.068,.055),vec3(.152,.291,.121),smoothstep(.04,.65,light));
        green=mix(green,vec3(.604,.626,.182),smoothstep(.58,1.,light));
        vec3 silkLeaf=mix(pigment*.51,vec3(.54,.50,.172),light*light);
        localPigment=mix(silkLeaf,green,mineralMix);
        vec3 petal=mix(vec3(.696,.186,.122),vec3(1.,.86,.688),light);
        localPigment=mix(localPigment,petal,leafWash.y*(.65+.35*mineralMix));` : ""}
        // Xieyi Splash-Ink (mineralSat < 0) pulls pigments into 5-tone pine-soot ink washes
        if(mineralSat<0.){
          float lum=clamp(dot(localPigment,vec3(.299,.587,.114))*1.12,.08,.94);
          vec3 shuimoTone=mix(paletteInk*1.15,paper,pow(lum,.88));
          localPigment=mix(localPigment,shuimoTone,clamp(-mineralSat,0.,.82));
        }
        vec2 scrollCoord=vec2(point.x*.64278761+point.z*.76604444,-point.x*.76604444+point.z*.64278761);
        ${bank ? `
        vec3 clay=mix(roadPigment,alternateRoadPigment,mineralMix);
        clay=mix(clay,silverRoad,silverRiver);
        if(mineralSat<0.)clay=mix(clay,mix(paletteInk,paper,.47),clamp(-mineralSat,0.,.75));
        localPigment=wornRoad(scrollCoord,localPigment,clay,paletteInk,mineralMix);` : ""}
        // Two translucent pigment glazes over raw silk substrate
        float glaze=noise(stroke*vec3(2.1,3.8,2.6));
        float second=noise(stroke*9.2+vec3(17.,4.,9.));
        float groundSoft=ground>.5 ? .22 : 1.;
        float rim=(1.-smoothstep(.025,.09,abs(glaze-.53)))*groundSoft;
        float dry=smoothstep(.66,.88,second)*(.065+.08*max(0.,styleFinish.z-.5))*groundSoft;
        vec3 refSilk=vec3(.78,.68,.46);
        vec3 transmission=clamp(localPigment/refSilk,vec3(.015),vec3(1.25));
        vec3 firstGlaze=paper*pow(transmission,vec3(.46+glaze*.18*groundSoft));
        vec3 painted=firstGlaze*pow(transmission,vec3(.28+second*.18*groundSoft));
        painted=mix(painted,paper,.025+wash*.075*groundSoft+dry);
        painted*=.95+glaze*.15*groundSoft-rim*(.075+.09*max(0.,styleFinish.z-.4));

        // Material-specific Song brushwork & surface relief
        if(tile){
          // Song Xiaowa (小瓦) semi-cylindrical tile courses & lap shadows
          float course=sin((stroke.x+stroke.z*.15)*56.);
          float lap=sin((stroke.z-stroke.x*.15)*26.+floor((stroke.x+stroke.z*.15)*8.9)*1.57);
          float trough=smoothstep(-.2,.75,-course)*.20*tileDetail;
          float ridgeHighlight=smoothstep(.65,.98,course)*.08*tileDetail;
          float joint=smoothstep(.86,.99,lap)*.11*tileDetail;
          if(silverRiver>.5){
            // Broken highlights along raised courses. Integrate the thin lines at distance.
            float phase=(stroke.x+stroke.z*.15)*56.;
            float detail=1.-smoothstep(2.6,5.4,fwidth(phase));
            float crest=mix(.13,smoothstep(.58,.99,course),detail);
            float lightSide=smoothstep(.32,.86,sunDot)*smoothstep(.35,.75,n.y);
            float sheen=smoothstep(.28,.77,glaze);
            float cap=step(.75,roofPart);
            silver=lightSide*mix(crest,.28+.32*crest,cap)*(.14+.58*sheen);
          }
          painted=mix(painted,paletteInk,clamp(trough+joint,0.,.42));
          painted=mix(painted,paper,ridgeHighlight);
        } else if(surfaceKind>1.5 && surfaceKind<2.5){
          // Plaster walls: base dampness & deep under-eave ink shadow (Mo Fen Wu Se)
          float heightAboveGround=max(0.,point.y-.42);
          float baseWeathered=1.-smoothstep(0.,.42,heightAboveGround);
          float eaveShadow=smoothstep(.82,1.35,heightAboveGround)*(1.-abs(n.y));
          painted=mix(painted,paletteInk,clamp((baseWeathered*.16+eaveShadow*.34)*aoStrength,0.,.48));
        } else if(surfaceKind>4.5){
          // Timber & woven bamboo mats: directional dry-brush fibers (feibai)
          float fiber=sin((stroke.x*18.+stroke.y*34.+stroke.z*18.)+glaze*2.5);
          float underArch=clamp(-n.y,0.,1.)*.32*aoStrength;
          painted*=1.-smoothstep(.45,.95,fiber)*.08*tileDetail-underArch;
        }

        if(surfaceKind>2.5 && surfaceKind<3.5){
          float pooledInk=noise(stroke*.9+vec3(6.1,1.2,8.));
          painted=mix(painted,localPigment*(.71+pooledInk*.77),.75);
        }
        // Five-Tone Ink AO & Directional Raking Light
        float cavity=(1.-sunDot)*shadowContrast*.26 + clamp(-n.y,0.,1.)*aoStrength*.28;
        ${foliage ? "cavity*=.38;" : ""}
        painted=mix(painted,paletteInk,clamp(cavity,0.,.52));
        // Subtle warm raking highlight on sunlit roofs & bridge timbers in high-contrast styles
        float sunHighlight=pow(sunDot,3.)*max(0.,shadowContrast-.75)*.14;
        painted=mix(painted,paper*1.06,clamp(sunHighlight,0.,.18));

        vec2 river=riverPoint(point);
        float shore=river.x < -60. ? abs(river.x+76.)-3.16 : shoreDistance(river);
        if(bank>.5 && river.x < -60. && shore<0.)discard;
        ${water ? `{
          vec2 stream=streamCoords(river);
          float flow=noise(vec3((stream.x-waterTime*.09)*.62,stream.y*2.3,4.));
          float underwash=noise(vec3(river*.65,19.));
          vec2 slope=vec2(waterHeight(river+vec2(.025,0),waterTime)-waterHeight(river-vec2(.025,0),waterTime),
            waterHeight(river+vec2(0,.025),waterTime)-waterHeight(river-vec2(0,.025),waterTime))/.05;
          vec3 normal=normalize(vec3(-slope.x*.64278761+slope.y*.76604444,1.,-slope.x*.76604444-slope.y*.64278761));
          vec3 eye=normalize(cameraPosition-point);
          float fresnel=pow(1.-max(0.,dot(normal,eye)),3.);
          vec3 jadeTint=mineralSat>.4 ? vec3(.34,.58,.54) : vec3(.46,.57,.44);
          vec3 bed=mix(localPigment,jadeTint,.24+underwash*.20+max(0.,mineralSat)*.18);
          vec3 sky=mix(paper,vec3(.68,.79,.74),.35);
          float shallows=1.-smoothstep(.1,1.6,-shore);
          if(silverRiver>.5){
            bed=mix(vec3(.043,.138,.165),vec3(.120,.319,.355),underwash);
            sky=vec3(.54,.75,.80);
          }
          painted=mix(bed,sky,.13+fresnel*.42+flow*.19);
          painted=mix(painted,paper,shallows*(.12+underwash*.18));
          // Optical reflection follows the actual roofs, bridge, figures,
          // and moving boats; the local hull wash below remains contact ink.
          vec2 ripple=vec2(sin(river.y*12.-waterTime*1.6),sin(river.x*8.+river.y*5.-waterTime*1.2));
          painted=reflectionWash(painted,point,ripple*vec2(.08,.045),
            (.31+.24*fresnel+.10*mineralMix)*(.78+.22*flow));
          float soak=0.;
          vec2 q=river+vec2(.045*sin(river.y*27.+waterTime),.065*sin(river.x*4.-waterTime)+.03*sin(river.x*30.));
          for(int k=0;k<16;k++){
            vec4 hull=hullWashes[k];
            vec2 rel=q-hull.xy-vec2(.04,.18);
            float along=clamp(dot(rel,hull.zw)/max(.01,dot(hull.zw,hull.zw)),-1.,1.);
            float r=length(rel-along*hull.zw);
            float radius=clamp(length(hull.zw)*.28,.46,1.15);
            soak=max(soak,1.-smoothstep(radius*.18,radius*1.28,r));
          }
          painted=mix(painted,vec3(.03,.09,.085),soak*(.34+.32*flow));
          painted=mix(painted,vec3(.034,.175,.16),(.21+.23*flow)*(1.-shallows)*mineralMix);
          float t=waterTime;
          float gust=noise(vec3(river*vec2(.43,.72)-vec2(.19,.09)*t,8.));
          // Reserve the continuous wave slopes for the translucent wash.
          // Isolated ink contours and unpainted silk describe the crests.
          float breeze=smoothstep(.17,.84,gust);
          float fold=dot(slope,vec2(6.,8.))*(.38+.62*breeze);
          vec3 deep=mix(paletteInk,vec3(.034,.159,.153),.72);
          painted=mix(painted,deep,.14*max(0.,-fold)+.13*(1.-underwash));
          painted=mix(painted,sky,.12*max(0.,fold));
          vec2 marks=riverMarks(stream,t,breeze,flow);
          marks*=(1.-.52*shallows)*(1.-.35*soak);
          painted=mix(painted,deep,min(.45,.37*marks.x));
          painted=mix(painted,mix(sky,paper,.55),min(.55,.57*marks.y)*(1.-.64*soak));
          if(silverRiver>.5){
            // Broken, view-dependent sunlight in two open reaches of the painted river.
            // Coordinates follow the scroll, so a pan never drags the glints along.
            vec2 lane=(river-vec2(-.7,-.50))/vec2(6.8,1.55);
            vec2 bend=(river-vec2(-20.,-6.))/vec2(1.9,6.);
            float reachLight=exp(-dot(lane,lane))+.68*exp(-dot(bend,bend));
            float sunPath=clamp(reachLight*(.76+.50*gust),0.,1.);
            float exposed=(1.-soak)*(1.-shallows);
            float tilt=dot(normal,normalize(sunDir+eye));
            float sparkle=smoothstep(.45,.99,tilt);
            // A wide and a fine family of short strokes, filtered at scroll zoom.
            vec2 uv=river*vec2(7.5,19.);
            float footprint=max(fwidth(uv.x),fwidth(uv.y));
            float fine=1.-smoothstep(.68,1.55,footprint);
            float crest=noise(vec3(uv+vec2(-t*.42,flow*2.1),t*.62));
            float flecks=smoothstep(.54,.76,crest+.12*fold+.08*(breeze-.5));
            float strokes=mix(.10,flecks,fine);
            silver=exposed*(.17*marks.y+.09*sunPath+
              strokes*(.032+2.7*sunPath*sunPath)*(.52+.48*sparkle));
          }
          // The solar map also covers the lower timber crossing and moat.
          if(river.x < -60.)painted=mix(painted,vec3(.065,.11,.089),.11*shallows);
          // Small pockets of disturbed water catch the light along the quay.
          float lip=shore+.16*(flow-.5)+.18*(gust-.5);
          float lap=sin(lip*13.+t*1.65+flow*3.);
          painted=mix(painted,sky,smoothstep(.49,1.,lap)*shallows*.26*smoothstep(.34,.72,flow));
        }` : ""}
        if(bank>.5){
          painted=mix(painted,localPigment,.46);
          // Let the earth wash disperse ahead of the outer silk fade.
          // Keep buildings, trunks and traffic on their shared edge mask.
          vec2 margin=abs(scrollCoord-vec2(${PAINTING_BOUNDS.centerS}.,0.))-vec2(${PAINTING_BOUNDS.halfS}.,${PAINTING_BOUNDS.halfD}.);
          float wick=noise(vec3(scrollCoord*.45,12.))*.7+noise(vec3(scrollCoord*1.9,10.))*.3;
          float bleed=smoothstep(-2.1,5.2,max(margin.x,margin.y)+(wick-.5)*2.7);
          painted=mix(painted,paper,bleed*(.45+.42*wick));
          float grassy=noise(vec3(scrollCoord*vec2(.66,1.4),8.));
          float moss= (1.-smoothstep(.18,1.55,abs(shore-.28))) * (.12+.54*grassy);
          painted=mix(painted,vec3(.21,.31,.118),moss*.74*mineralMix);
          float wet=1.-smoothstep(-.15,.75,shore);
          painted*=1.-wet*(.11+noise(vec3(river*9.,2.))*.14);
          painted=mix(painted,paper,wet*noise(vec3(river*4.,9.))*.15);
        }
        // Cast shadows wash the receiving pigment, rather than painting an
        // opaque black patch. Stronger in color, still restrained on silk.
        float castAmount=paintedShadow(point,n,sunDir);
        float castStrength=water>.5 ? .40+.10*mineralMix : .25+.13*mineralMix;
        if(silverRiver>.5){
          castStrength+=.13;
          if(tile)painted=mix(painted,vec3(.026,.038,.057),.69);
          if(bank>.5)painted*=vec3(1.24,1.17,1.12);
          if(water>.5)painted*=vec3(.68,.81,.90);
          if(surfaceKind>4.5)painted*=1.+.19*sunDot;
        }
        painted*=1.-castAmount*castStrength*vec3(.94,.85,.72);
        // Depth-layered far-bank river mist in world scroll coordinates (scrollCoord.y < 0 is far bank)
        if(styleFinish.y>.35){
          float farMist=smoothstep(2.,-13.,scrollCoord.y)*(.65+.35*noise(vec3(scrollCoord*.22,3.1)));
          float riverMist=water>.5 ? (.22+.18*noise(vec3(river*.35,1.7))) : 0.;
          painted=mix(painted,mix(paper,vec3(.92,.94,.91),.35),clamp((farMist*.48+riverMist)*max(0.,styleFinish.y-.2),0.,.58));
        }
        // A thin, broken veil ties the far buildings together.
        float distanceWash=1.-smoothstep(-21.,-5.,scrollCoord.y);
        painted=mix(painted,paper,distanceWash*(.10+.08*wash));
        if(surfaceKind>.5 && surfaceKind<1.5){
          vec3 tileShade=mix(vec3(.045,.057,.072),vec3(.18,.19,.17),wash);
          painted=mix(painted,tileShade,.26*mineralMix);
        }
        painted=mix(painted,pow(max(painted,vec3(0.)),vec3(1.12)),.68*mineralMix);
        // Deep shade under the city tower continues across the road, door
        // leaves and through-traffic so the open tunnel reads at a low angle.
        float passage=(1.-smoothstep(2.2,4.92,abs(scrollCoord.x+89.)))*
          (1.-smoothstep(2.15,2.43,abs(scrollCoord.y-7.8)))*(1.-smoothstep(4.,4.38,point.y));
        painted*=1.-.64*passage;
        if(silverRiver>.5){
          vec3 highlight=vec3(1.,.985,.918);
          ${foliage ? `
          // Leaf tone rises from heel to tip, even as the crown moves in the wind.
          float tip=smoothstep(.60,.91,light);
          silver=tip*(.39+.56*abs(dot(n,sunDir)))*(1.-leafWash.y);
          highlight=vec3(1.,.98,.64);` : ""}
          float direct=1.-smoothstep(.05,.85,castAmount);
          painted=mix(painted,highlight,clamp(silver*direct,0.,1.));
        }
        vec3 result=mix(localPigment*shade*(1.-castAmount*.24),painted,painting);
        float alpha=paintingEdgeAlpha(point);
        if(alpha<.001)discard;
        if(bank>.5)alpha*=smoothstep(-.30,.24,shore+(noise(vec3(river*12.,5.))-.5)*.15);
        gl_FragColor=vec4(result,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function createDryInk(fade = 1, tree = false) {
  return new THREE.ShaderMaterial({
    clipping: true,
    transparent: true,
    depthWrite: false,
    uniforms: {
      painting: paintingAmount,
      fade: { value: fade },
      ...(tree ? {waterTime} : {}),
      paletteInk,
      styleLineWeight: currentArtStyleUniforms.styleLineWeight,
    },
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      varying vec3 point;varying vec3 strokePoint;
      ${tree ? "uniform float waterTime;" : ""}
      void main(){vec4 world=modelMatrix*vec4(position,1.);
        ${tree ? crownWind : ""}
        point=world.xyz;strokePoint=position;
        vec4 mvPosition=viewMatrix*world;gl_Position=projectionMatrix*mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      uniform float painting;uniform float fade;uniform vec3 paletteInk;uniform float styleLineWeight;
      varying vec3 point;varying vec3 strokePoint;
      ${paintingBoundaryShader}
      void main(){
        #include <clipping_planes_fragment>
        float grain=fract(sin(dot(floor(strokePoint*95.),vec3(127.1,311.7,74.7)))*43758.5453);
        float flow=.5+.5*sin(strokePoint.x*41.+strokePoint.y*29.+strokePoint.z*37.);
        float opacity=mix(.65,(.30+flow*.42+grain*.18)*styleLineWeight,painting);
        if(painting>.5 && grain>.91)opacity*=.20;
        float edgeAlpha=paintingEdgeAlpha(point);
        if(edgeAlpha<.001)discard;
        gl_FragColor=vec4(paletteInk,clamp(opacity*fade*edgeAlpha,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Fast, low-allocation calligraphic edge subdivision with compact segment counts. */
export function brushEdges(geometry: THREE.BufferGeometry) {
  const source = new THREE.EdgesGeometry(geometry, 24),
    pos = source.getAttribute("position"),
    arr = pos.array as Float32Array;
  const points: number[] = [];
  for (let i = 0; i < pos.count; i += 2) {
    const i3 = i * 3;
    const ax = arr[i3], ay = arr[i3 + 1], az = arr[i3 + 2];
    const bx = arr[i3 + 3], by = arr[i3 + 4], bz = arr[i3 + 5];
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const dist = Math.hypot(dx, dy, dz);
    const count = Math.max(1, Math.min(5, Math.ceil(dist / 0.35)));
    for (let j = 0; j < count; j++) {
      const t0 = j / count, t1 = (j + 1) / count;
      const w0 = Math.sin(t0 * count * 2.1 + i) * Math.sin(t0 * Math.PI);
      const w1 = Math.sin(t1 * count * 2.1 + i) * Math.sin(t1 * Math.PI);
      points.push(
        ax + dx * t0 + 0.0035 * w0,
        ay + dy * t0 + 0.0045 * w0,
        az + dz * t0 + 0.003 * w0,
        ax + dx * t1 + 0.0035 * w1,
        ay + dy * t1 + 0.0045 * w1,
        az + dz * t1 + 0.003 * w1,
      );
    }
  }
  source.dispose();
  return new THREE.BufferGeometry().setAttribute(
    "position",
    new THREE.Float32BufferAttribute(points, 3),
  );
}
