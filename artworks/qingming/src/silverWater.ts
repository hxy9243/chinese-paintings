import * as THREE from "three";
import { BOATS } from "./passageLayout";

// xy is displacement of the stern over the last few seconds in scroll space.
// z is half-beam, w is relative speed. Only underway vessels have entries.
export const wakeTracks = BOATS.map(() => new THREE.Vector4());

export const silverWaterShader = `
  uniform vec4 wakeTracks[${BOATS.length}];

  // Two asymmetric shoulders, then a widening train and a stirred centre.
  // The signed slope displaces the reflected scene and tilts the wave facets.
  vec2 boatDisturbance(vec2 river, float t, float chop) {
    vec2 wake=vec2(0.);
    for(int i=0;i<${BOATS.length};i++) {
      vec4 hull=hullWashes[i], track=wakeTracks[i];
      float len=length(hull.zw)*1.25;
      vec2 axis=hull.zw/max(.01,length(hull.zw));
      vec2 delta=river-hull.xy;
      float x=dot(delta,axis);
      if(x>len+.1 || x< -len-5. || track.w<.01)continue;
      vec2 side=vec2(-axis.y,axis.x);
      float aft=max(0.,-x-len);
      float drift=dot(track.xy,side)/max(1.,dot(track.xy,axis));
      float y=dot(delta,side)+drift*aft*smoothstep(0.,3.4,aft);
      float bow=max(0.,len-x);
      float beam=track.z;
      float shoulder=sqrt(smoothstep(0.,beam*1.65,bow));
      float radius=beam*shoulder+.13*min(bow,2.)+.24*aft;
      float fade=smoothstep(0.,.25,bow)*(1.-smoothstep(.1,4.8,aft))*track.w;
      float edge=(abs(y)-radius+.064*chop)/(.092+.025*aft);
      float train=exp(-abs(edge)*.76)*sin(edge*2.6+.65*chop);
      float churn=exp(-abs(y)/(.26+beam*.38))*smoothstep(0.,.38,aft);
      float fan=sin(aft*10.-t*2.+y*y*5.+chop);
      wake+=fade*vec2(train+churn*fan*.60,abs(train)+churn*(.36+.26*fan));
    }
    return wake;
  }

  // World-space capillary ripples. Filter unresolved crests towards their
  // average coverage so distant glitter stays luminous without pixel crawl.
  float rippleField(vec2 uv,float t,float seed){
    vec2 pixel=fwidth(uv);
    float w=1.-smoothstep(.6,1.85,max(pixel.x,pixel.y));
    return (noise(vec3(uv-vec2(.21,.78)*t,seed+t*.63))-.5)*w;
  }
  vec4 silverWater(vec3 pos,vec2 river,float shore,float t,vec3 eye,vec3 sun){
    // The orthographic scroll has parallel rays. Give the reflection alone
    // a finite viewing distance so its footprint travels across the channel.
    vec3 halfRay=normalize(eye+sun);
    vec2 required=halfRay.xz/max(.15,halfRay.y);
    vec2 wind=normalize(vec2(-sun.z,sun.x));
    vec2 p=vec2(dot(pos.xz,wind),dot(pos.xz,vec2(-wind.y,wind.x)));
    float gust=noise(vec3(p*vec2(.29,.82)-vec2(.044,.073)*t,8.));
    float swell=noise(vec3(p*vec2(.83,2.7)-vec2(.09,.33)*t,42.))-.5;
    vec2 uv=p+vec2(.07,.13)*swell;
    float chop=rippleField(uv*vec2(3.6,10.),t,16.);
    float grain=rippleField(uv*vec2(9.,23.),t*1.47,29.);
    float micro=rippleField(uv*vec2(18.,45.),t*2.1,67.);
    vec2 wake=boatDisturbance(river,t,chop+grain);
    float rough=.42+.78*gust+.46*wake.y;
    float ripple=(.42*swell+.75*chop+.55*grain)*rough+.53*wake.x;
    float shallow=1.-smoothstep(.05,1.15,-shore);
    float soak=0.;
    for(int i=0;i<16;i++){
      vec4 h=hullWashes[i];
      vec2 v=river-h.xy;
      float u=clamp(dot(v,h.zw)/max(.01,dot(h.zw,h.zw)),-1.,1.);
      float radius=clamp(length(h.zw)*.25,.38,1.);
      soak=max(soak,1.-smoothstep(.16*radius,1.38*radius,length(v-u*h.zw)+.12*ripple));
    }
    vec3 color=mix(vec3(.046,.133,.173),vec3(.177,.333,.402),
      clamp(.64-.42*eye.y+.24*swell+.45*ripple,0.,1.));
    color=mix(color,vec3(.21,.30,.26),.42*shallow);
    color=reflectionWash(color,pos,vec2(.16*chop,.43*ripple),.68+.13*(1.-eye.y));
    color*=1.-.51*soak;
    color+=vec3(.16,.23,.24)*wake.y*(.79+chop+.44*grain);

    // The broad sky reflection and the sharp flashes share a direction.
    // Local tilts shift the break-up of the light with both view and time.
    vec2 tilt=vec2(.13*swell+.15*grain,.18*ripple+.10*micro);
    vec2 miss=(required-tilt)/vec2(.14,.22);
    float lobe=exp(-dot(miss,miss));
    float patches=smoothstep(.27,.76,gust+.36*swell+.21*wake.y);
    // Each glint has its own tilt. A turn trades one set of bright
    // facets for another, even within a single patch of reflected sky.
    vec2 facetTilt=vec2(chop-grain,grain-micro);
    float facets=.38*chop+.80*grain+.97*micro+.16*swell+.19*wake.x
      +.36*dot(clamp(miss,vec2(-1.),vec2(1.)),facetTilt);
    float glints=smoothstep(.14,.48,facets+.075*patches);
    float light=lobe*(.12+.88*patches)*(1.-.86*soak)*(1.-.78*shallow);
    return vec4(color,light*(.16+2.42*glints+.49*wake.y));
  }
`;
