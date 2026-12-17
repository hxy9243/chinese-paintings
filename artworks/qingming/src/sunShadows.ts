import * as THREE from "three";
import { paintingBoundaryShader } from "./paintingBoundary";

const originalSun = new THREE.Vector3(-.58, 1, .74).normalize();
// Across the river from the bridge camera, high enough for daylight.
const silverSun = new THREE.Vector3(.025, .82, -1).normalize();
export const sunDirection = originalSun.clone();
export function setSilverSun(enabled: boolean) {
  sunDirection.copy(enabled ? silverSun : originalSun);
}
// Shared by all paint materials, including the instanced crowd's clones.
export const shadowUniforms = {
  sunDir: { value: sunDirection },
  castDepth: { value: null as THREE.DepthTexture | null },
  castProjection: { value: new THREE.Matrix4() },
  castTexel: { value: new THREE.Vector2(1, 1) },
  castRight: { value: new THREE.Vector3() },
  castUp: { value: new THREE.Vector3() },
  castStep: { value: 1 },
  castEnabled: { value: 0 },
};
const RANGE=230, SPAN=166;
export const castShadowGLSL = `
uniform sampler2D castDepth;
uniform mat4 castProjection;
uniform vec2 castTexel;
uniform vec3 castRight,castUp;
uniform float castStep,castEnabled;
float paintedShadow(vec3 point,vec3 normal,vec3 sun){
 if(castEnabled<.5)return 0.;
 vec3 p=(castProjection*vec4(point,1.)).xyz*.5+.5;
 vec3 edge=min(p,1.-p);
 if(min(edge.x,min(edge.y,edge.z))<=0.)return 0.;
 // Receiver-plane correction rejects self-shadow acne even on sloping tiles.
 float cosine=dot(normal,sun);
 vec2 slope=vec2(dot(normal,castRight),dot(normal,castUp))/max(abs(cosine),.2)*sign(cosine);
 float total=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec2 offset=vec2(float(i),float(j));
  float depth=texture2D(castDepth,p.xy+offset*castTexel).r;
  float delta=(p.z-depth)*${RANGE}.+castStep*dot(slope,offset);
  total+=smoothstep(.20*castStep,.70*castStep,delta);
 }
 return total/9.*smoothstep(0.,.025,min(edge.x,edge.y))*mix(.52,1.,smoothstep(.0,.4,cosine));
}
`;

export function createSunShadows(renderer:THREE.WebGLRenderer) {
 const camera=new THREE.OrthographicCamera(-SPAN/2,SPAN/2,SPAN/2,-SPAN/2,1,RANGE+1);
 // Center of the entire scroll, not the current view. This includes the
 // western gate and moat as well as the Rainbow Bridge and far bank.
 const center=new THREE.Vector3(-19,5,-23);
 const size=Math.min(renderer.capabilities.maxTextureSize,3072);
 const target=new THREE.WebGLRenderTarget(size,size,{format:THREE.RedFormat,depthBuffer:true,depthTexture:new THREE.DepthTexture(size,size,THREE.UnsignedIntType)});
 target.depthTexture!.minFilter=target.depthTexture!.magFilter=THREE.NearestFilter;
 shadowUniforms.castDepth.value=target.depthTexture;
 shadowUniforms.castTexel.value.setScalar(1/size);
 shadowUniforms.castStep.value=SPAN/size;
 // Crowd uses InstancedBufferGeometry with a custom articulated matrix,
 // rather than THREE.InstancedMesh; preserve that transform in the depth pass.
 function depth(crowd:boolean) {
  return new THREE.ShaderMaterial({
   side:THREE.DoubleSide,colorWrite:false,
   vertexShader:`${crowd?"attribute mat4 crowdMatrix;":""}
    varying vec3 point;
    void main(){vec4 local=vec4(position,1.);
    ${crowd?"local=crowdMatrix*local;":""}
    #ifdef USE_INSTANCING
     local=instanceMatrix*local;
    #endif
    vec4 world=modelMatrix*local;point=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`,
   fragmentShader:`varying vec3 point;${paintingBoundaryShader}
    void main(){if(paintingEdgeAlpha(point)<.15)discard;gl_FragColor=vec4(0.);}`
  });
 }
 const solid=depth(false),crowd=depth(true);
 return {
  render(scene:THREE.Scene,preview=false){
   // The same direction drives the shadow map, crowd bounds and specular light.
   camera.position.copy(center).addScaledVector(sunDirection,RANGE/2);
   camera.lookAt(center);camera.updateMatrixWorld(true);
   shadowUniforms.castProjection.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   shadowUniforms.castRight.value.setFromMatrixColumn(camera.matrixWorld,0);
   shadowUniforms.castUp.value.setFromMatrixColumn(camera.matrixWorld,1);
   shadowUniforms.castEnabled.value=0;
   const pixels=preview?Math.min(size,2048):size;
   if(target.width!==pixels){
    target.setSize(pixels,pixels);
    shadowUniforms.castTexel.value.setScalar(1/pixels);
    shadowUniforms.castStep.value=SPAN/pixels;
   }
   const previous=renderer.getRenderTarget(),auto=renderer.autoClear;
   const restore:Array<{object:THREE.Mesh|THREE.Line,material:THREE.Material|THREE.Material[],visible:boolean}>=[];
   try {
    scene.traverseVisible(object=>{
     if(!(object instanceof THREE.Mesh||object instanceof THREE.Line))return;
     const material=object.material;
     restore.push({object,material,visible:object.visible});
     // Only actual pigment geometry casts: no wake, contact quads, outlines,
     // river or transparent ground overlay. All visible architecture,
     // moving boats and people use the same world-space sun.
     const paint=material instanceof THREE.ShaderMaterial&&material.uniforms.surfaceKind&&!material.uniforms.ground?.value;
     if(!(object instanceof THREE.Mesh)||!paint){object.visible=false;return;}
     object.material=object.geometry.hasAttribute("crowdMatrix")?crowd:solid;
    });
    renderer.autoClear=true;renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    shadowUniforms.castEnabled.value=1;
   } finally {
    for(const {object,material,visible} of restore){object.material=material;object.visible=visible;}
    renderer.autoClear=auto;renderer.setRenderTarget(previous);
   }
  },
  dispose(){target.dispose();solid.dispose();crowd.dispose();shadowUniforms.castEnabled.value=0;shadowUniforms.castDepth.value=null;}
 };
}
