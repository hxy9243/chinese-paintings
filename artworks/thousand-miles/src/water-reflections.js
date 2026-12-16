import * as THREE from 'three';

// A small, linear-color reflection buffer shared by both scrolls. Rendering
// real geometry keeps boats, people, roofs and trees in the correct place
// from both the scroll camera and a low, moving perspective camera.
export function reflectedCamera(view, level) {
 view.updateMatrixWorld();
 const camera=view.clone();
 const position=new THREE.Vector3().setFromMatrixPosition(view.matrixWorld);
 const direction=view.getWorldDirection(new THREE.Vector3());
 const up=new THREE.Vector3().setFromMatrixColumn(view.matrixWorld,1);
 position.y=2*level-position.y;direction.y*=-1;up.y*=-1;
 camera.position.copy(position);camera.up.copy(up);
 camera.lookAt(position.clone().add(direction));
 camera.updateMatrixWorld(true);
 camera.projectionMatrix.copy(view.projectionMatrix);
 // Reflect the principal point too: the widened handscroll uses a shifted
 // lens, and the opposing camera basis flips its horizontal projection.
 camera.projectionMatrix.elements[8]*=-1;
 camera.projectionMatrix.elements[12]*=-1;
 // Oblique near-plane clipping works for both perspective and orthographic
 // cameras (including lens shifts). Submerged terrain must not occlude the
 // mirrored buildings when the virtual camera looks up through the lake.
 const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-level)
  .applyMatrix4(camera.matrixWorldInverse);
 const clip=new THREE.Vector4(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
 const p=camera.projectionMatrix, e=p.elements;
 const corner=new THREE.Vector4(Math.sign(clip.x)||1,Math.sign(clip.y)||1,1,1)
  .applyMatrix4(p.clone().invert());
 const denominator=clip.dot(corner);
 if(denominator<=1e-7)return null;
 clip.multiplyScalar(2/denominator);
 e[2]=clip.x-e[3];e[6]=clip.y-e[7];e[10]=clip.z-e[11];e[14]=clip.w-e[15];
 camera.projectionMatrixInverse.copy(p).invert();
 return camera;
}

export function createWaterReflections(renderer,level,maxSize=768) {
 const target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
 const uniforms={
  reflectedColor:{value:target.texture},
  reflectedView:{value:new THREE.Matrix4()},
  reflectedTexel:{value:new THREE.Vector2(1,1)},
  reflectionEnabled:{value:0},
  reflectionLevel:{value:level}
 };
 const size=new THREE.Vector2(),clear=new THREE.Color();
 function render(scene,view,excluded=[],scale=.40) {
  uniforms.reflectionEnabled.value=0;
  view.updateMatrixWorld();
  if(view.matrixWorld.elements[13]<=level+.01)return;
  const camera=reflectedCamera(view,level);
  if(!camera)return;
  renderer.getDrawingBufferSize(size);
  const ratio=Math.min(scale,maxSize/Math.max(size.x,size.y,1));
  const w=Math.max(1,Math.round(size.x*ratio)),h=Math.max(1,Math.round(size.y*ratio));
  if(w!==target.width||h!==target.height)target.setSize(w,h);
  uniforms.reflectedTexel.value.set(1/w,1/h);
  uniforms.reflectedView.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const previous=renderer.getRenderTarget(),background=scene.background;
  const alpha=renderer.getClearAlpha(),autoClear=renderer.autoClear;
  renderer.getClearColor(clear);
  const visibility=excluded.filter(Boolean).map(o=>[o,o.visible]);
  try{
   for(const [o] of visibility)o.visible=false;
   scene.background=null;
   renderer.setClearColor(0x000000,0);renderer.autoClear=true;
   renderer.setRenderTarget(target);renderer.render(scene,camera);
   uniforms.reflectionEnabled.value=1;
  }finally{
   for(const [o,visible] of visibility)o.visible=visible;
   scene.background=background;renderer.setClearColor(clear,alpha);
   renderer.autoClear=autoClear;renderer.setRenderTarget(previous);
  }
 }
 return {uniforms,render,dispose(){target.dispose();uniforms.reflectionEnabled.value=0;}};
}

// The render buffer stores premultiplied coverage over transparent paper.
// Blurring both pigment and coverage together creates soft wet edges and
// avoids black fringes. World-space ripples, not scrolling screen UVs,
// break the silhouette into horizontal washes.
export const reflectionGLSL=`
uniform sampler2D reflectedColor;
uniform mat4 reflectedView;
uniform vec2 reflectedTexel;
uniform float reflectionEnabled,reflectionLevel;
vec3 reflectionWash(vec3 waterColor,vec3 point,vec2 ripple,float strength){
 if(reflectionEnabled<.5)return waterColor;
 vec4 p=reflectedView*vec4(point.x+ripple.x,reflectionLevel,point.z+ripple.y,1.);
 if(p.w<=0.)return waterColor;
 vec2 uv=p.xy/p.w*.5+.5;
 vec2 edge=min(uv,1.-uv);
 float fade=smoothstep(0.,.035,min(edge.x,edge.y));
 if(fade<=0.)return waterColor;
 vec2 dx=vec2(reflectedTexel.x*2.2,0.),dy=vec2(0.,reflectedTexel.y*1.2);
 vec4 ink=texture2D(reflectedColor,uv)*.36+
  (texture2D(reflectedColor,uv+dx)+texture2D(reflectedColor,uv-dx)+
   texture2D(reflectedColor,uv+dy)+texture2D(reflectedColor,uv-dy))*.16;
 vec3 hue=ink.rgb/max(ink.a,.001);
 // The paper/water color remains visible even in the darkest reflection.
 hue=mix(hue,waterColor,.21);
 return mix(waterColor,hue,clamp(ink.a*strength*fade,0.,.65));
}
`;
