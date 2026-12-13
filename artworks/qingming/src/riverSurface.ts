import * as THREE from "three";
import { SHORELINES, SHORE_TANGENTS } from "./passageLayout";
import { scrollPoint } from "./scrollLayout";

// The same analytic surface supports GPU water and CPU wake ribbons. Its
// crests stay below the low quays; no frame history is needed when seeking.
// The shallows follow the smooth traced banks; their zigzag is bank geometry.
export const WATER_LEVEL = -0.045;
export function waterHeight(s: number, d: number, time: number) {
  return (
    WATER_LEVEL +
    Math.sin(s * 1.8 + d * 3.1 - time * 1.1) * 0.009 +
    Math.sin(s * 4.7 - d * 6.3 - time * 1.7) * 0.004 +
    Math.sin(s * 0.55 + d * 1.4 - time * 0.55) * 0.008
  );
}
export const riverShader = `
  vec2 riverPoint(vec3 p){return vec2(p.x*.64278761+p.z*.76604444,-p.x*.76604444+p.z*.64278761);}
  float waterHeight(vec2 p,float t){return -.045+sin(p.x*1.8+p.y*3.1-t*1.1)*.009
    +sin(p.x*4.7-p.y*6.3-t*1.7)*.004+sin(p.x*.55+p.y*1.4-t*.55)*.008;}
  ${(["far", "near"] as const)
    .map(
      (side) =>
        `float ${side}Shore(float s){float d=${SHORELINES[side][0].d.toFixed(4)};${SHORELINES[
          side
        ]
          .slice(1)
          .map(({ s, d }, i) => {
            const previous = SHORELINES[side][i];
            const dx=s-previous.s;
            return `{float t=clamp((s-(${previous.s.toFixed(4)}))/${dx.toFixed(4)},0.,1.);float t2=t*t,t3=t2*t;d+=(-2.*t3+3.*t2)*${(d-previous.d).toFixed(6)}+(t3-2.*t2+t)*${(dx*SHORE_TANGENTS[side][i]).toFixed(6)}+(t3-t2)*${(dx*SHORE_TANGENTS[side][i+1]).toFixed(6)};}`;
          })
          .join("")}return d;}`,
    )
    .join("\n")}
  float shoreDistance(vec2 p){return max(farShore(p.x)-p.y,p.y-nearShore(p.x));}
`;

/** Tessellation makes the highlights follow a real, shallow 3D surface. */
export function riverGeometry() {
  const g = new THREE.PlaneGeometry(104, 62, 360, 220);
  g.rotateX(-Math.PI / 2);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const q = scrollPoint(p.getX(i)-10, p.getZ(i));
    p.setXYZ(i, q.x, WATER_LEVEL, q.z);
  }
  g.computeVertexNormals();
  return g;
}

// Run a wet brush along the channel. The long and short marks have separate
// rhythms, but each mark keeps its own pressure and curvature as it moves.
export const waterBrushShader = `
  vec2 streamCoords(vec2 p) {
    if(p.x < -60.) return vec2(p.y,-p.x);
    // In an oblique basis neither leg of the bend is vertical. A smoothed
    // hinge in the transverse coordinate turns the strokes into the reach.
    float u=dot(p,vec2(.82,.57));
    float v=dot(p,vec2(-.57,.82));
    float b=u+11.;
    return vec2(u,v+.695*u-.565*(b-sqrt(b*b+31.)));
  }

  // Analytic anti-aliasing keeps the tapered ends soft on the wide shot.
  float brushLine(float y,float width,float aa){
    return (1.-smoothstep(max(0.,width-aa),width+aa,abs(y)))*min(1.,width/aa);
  }
  // x = ink, y = reserved silk. Stagger the rows before choosing a seed.
  vec2 waterMark(vec2 uv,float t,float seed){
    vec2 pixel=fwidth(uv);
    uv.x+=hash(vec3(floor(uv.y),seed,7.));
    vec3 cell=vec3(floor(uv),seed);
    vec2 local=fract(uv)-.5;
    vec3 a=vec3(hash(cell),hash(cell+15.),hash(cell+31.));
    vec3 b=vec3(hash(cell+47.),hash(cell+81.),hash(cell+103.));
    float phase=6.283*b.z+t*(.46+.42*a.x);
    float reach=.17+.30*a.y;
    float x=(local.x-(.47-reach)*(2.*b.x-1.))/reach;
    float envelope=max(0.,1.-x*x);
    float arc=(.25*a.x-.09)*envelope+.056*sin(x*3.55+phase)*envelope;
    float y=local.y-.29*(a.z-.5)-.27*(b.y-.5)*x-arc;
    float aa=clamp(.6*pixel.y+.28*pixel.x,.009,.28);
    float taper=sqrt(envelope)*(.86+.29*x*(2.*b.x-1.));
    float pressure=(.028+.046*b.y)*taper;
    float edge=1.-smoothstep(.36,.5,abs(local.y));
    float dry=.26+.74*smoothstep(-.6,.38,sin(x*8.+phase)+.42*sin(x*17.-phase));
    float ink=brushLine(y,pressure,aa)*(.68+.32*dry);
    float glint=brushLine(y+.092*taper,pressure*.92,aa)*dry;
    // Occasionally the tip splits, leaving a shorter parallel filament.
    float split=max(0.,1.-abs(x+.29*b.x)*1.52);
    ink+=smoothstep(.12,.54,b.z)*brushLine(y-.132-.069*x,pressure*.66,aa)*sqrt(split);
    glint+=smoothstep(.37,.9,a.x)*brushLine(y+.22+.11*x,pressure*.56,aa)*sqrt(split);
    float life=smoothstep(-1.12,.52,sin(phase))*(.83+.17*a.y);
    return vec2(ink,glint*(.18+.82*b.x))*edge*life;
  }
  vec2 riverMarks(vec2 uv,float t,float breeze,float flow){
    float eddy=noise(vec3(uv*vec2(.39,.88)-vec2(.097,.04)*t,23.));
    float curl=noise(vec3(uv*vec2(1.15,.72)-vec2(.14,.11)*t,51.));
    uv+=vec2(.48*(eddy-.5),.39*(eddy-.5)+.21*(curl-.5)+.079*(flow-.5));
    vec2 longMarks=waterMark((uv-t*vec2(.115,.079))/vec2(3.36,1.09),t,7.);
    vec2 shortMarks=waterMark((uv-t*vec2(.17,.11))/vec2(1.78,.66),1.32*t,61.);
    vec2 flicks=waterMark((uv+vec2(.13*uv.y,.13*uv.x)-t*vec2(.2,.069))/vec2(1.08,.51),t,87.);
    return longMarks*(.71+.46*breeze)+shortMarks*(.48+.67*breeze)+flicks*(.15+.60*breeze);
  }
`;
