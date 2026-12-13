import * as THREE from 'three';

// World direction from a surface to the morning sun. All pigment, physical
// lighting and both orthographic depth cameras share this one direction.
export const sunlight=new THREE.Vector3(-.72,1,.61).normalize();
const depthRange=1600;
export function sunView(center,width,pixels){
 const height=width*.75;
 const camera=new THREE.OrthographicCamera(-width/2,width/2,height/2,-height/2,1,1+depthRange);
 camera.position.copy(center).addScaledVector(sunlight,depthRange/2);
 camera.lookAt(center);camera.updateMatrixWorld();
 const projection=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 const target=new THREE.WebGLRenderTarget(pixels,pixels*.75,{
  format:THREE.RedFormat,depthTexture:new THREE.DepthTexture(pixels,pixels*.75,THREE.UnsignedIntType)
 });
 return {camera,projection,target,step:width/pixels};
}

// Compare with the receiver's tangent plane at each tap. This keeps low sun
// on steep slopes from producing stripes, without lifting feet off the deck.
export const shadowGLSL=`
uniform vec3 sunDirection,sunRight,sunUp;
uniform sampler2D valleyDepth,bridgeDepth;
uniform mat4 valleySun,bridgeSun;
uniform float valleyStep,bridgeStep;
float lightCoverage(vec3 p){
 vec3 edge=min(p,1.-p);
 return smoothstep(.002,.058,min(edge.x,min(edge.y,edge.z)));
}
float shadeAt(sampler2D mapDepth,vec3 p,float spacing,vec2 slope){
 vec2 dims=vec2(textureSize(mapDepth,0));
 vec2 grid=p.xy*dims;
 float total=0.,weight=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec2 pixel=floor(grid)+vec2(float(i),float(j))+.5;
  vec2 offset=pixel-grid;
  float w=max(0.,1.5-abs(offset.x))*max(0.,1.5-abs(offset.y));
  float delta=(p.z-texture2D(mapDepth,pixel/dims).r)*${depthRange}.;
  delta+=spacing*dot(slope,offset);
  total+=w*smoothstep(.09*spacing,.44*spacing,delta);
  weight+=w;
 }
 return total/weight;
}
float sunShadow(vec3 point,vec3 normal){
 vec3 nearPoint=(bridgeSun*vec4(point,1.)).xyz*.5+.5;
 float blend=lightCoverage(nearPoint);
 float cosine=dot(normal,sunDirection);
 vec2 slope=vec2(dot(normal,sunRight),dot(normal,sunUp))/max(abs(cosine),.18)*sign(cosine);
 float shade=0.;
 if(blend<1.){
  vec3 farPoint=(valleySun*vec4(point,1.)).xyz*.5+.5;
  float coverage=lightCoverage(farPoint);
  if(coverage>0.)shade=coverage*shadeAt(valleyDepth,farPoint,valleyStep,slope);
 }
 if(blend>0.)shade=mix(shade,shadeAt(bridgeDepth,nearPoint,bridgeStep,slope),blend);
 return shade*mix(.45,1.,smoothstep(.02,.42,cosine));
}
`;

export function createSunlight(renderer,model){
 const limit=renderer.capabilities?.maxTextureSize??4096;
 const wide=sunView(new THREE.Vector3(0,10,-66),864,Math.min(limit,4096));
 const close=sunView(new THREE.Vector3(21,5,45),124,Math.min(limit,2048));
 const uniforms={
  sunDirection:{value:sunlight},
  sunRight:{value:new THREE.Vector3().setFromMatrixColumn(wide.camera.matrixWorld,0)},
  sunUp:{value:new THREE.Vector3().setFromMatrixColumn(wide.camera.matrixWorld,1)},
  valleyDepth:{value:wide.target.depthTexture},valleySun:{value:wide.projection},valleyStep:{value:wide.step},
  bridgeDepth:{value:close.target.depthTexture},bridgeSun:{value:close.projection},bridgeStep:{value:close.step}
 };
 const depth=new THREE.ShaderMaterial({
  colorWrite:false,side:THREE.DoubleSide,
  vertexShader:`void main(){
   vec4 p=vec4(position,1.);
   #ifdef USE_INSTANCING
   p=instanceMatrix*p;
   #endif
   gl_Position=projectionMatrix*modelViewMatrix*p;
  }`,fragmentShader:'void main(){gl_FragColor=vec4(0.);}'
 });
 // Cast once from the static geometry, including each individual crown,
 // post and figure. Moving birds and the water surface never enter the maps.
 const {water,brook,goose,path}=model.materials;
 const skip=new Set([water,brook,goose,path]);
 for(const [mesh,material] of model.saved){
  mesh.castShadow=!skip.has(material);
  mesh.receiveShadow=true;
 }
 function bake(){
  const previous=renderer.getRenderTarget?.()??null,restore=[];
  try{
   for(const mesh of model.saved.keys()){
    restore.push([mesh,mesh.material,mesh.visible]);
    mesh.material=depth;mesh.visible=mesh.visible&&mesh.castShadow;
   }
   for(const {target,camera} of [wide,close]){
    renderer.setRenderTarget(target);renderer.render(model.root,camera);
   }
  }finally{
   for(const [mesh,mat,visible] of restore){mesh.material=mat;mesh.visible=visible;}
   renderer.setRenderTarget(previous);
  }
 }
 bake();
 renderer.domElement?.addEventListener('webglcontextrestored',bake);
 // Preserve the existing pigment hooks. Apply shadow to direct illumination
 // only, so skylight still reaches the sides of beams and the covered hall.
 function shadeMaterial(mat){
  const compile=mat.onBeforeCompile,cache=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>cache+'-sunlight';
  mat.onBeforeCompile=function(shader,context){
   compile.call(this,shader,context);
   Object.assign(shader.uniforms,uniforms);
   shader.fragmentShader=shadowGLSL+shader.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    vec3 sunPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    float inShade=sunShadow(sunPoint,inverseTransformDirection(normal,viewMatrix));
    reflectedLight.directDiffuse*=1.-inShade;
    reflectedLight.directSpecular*=1.-inShade;
   `);
  };
 }
 for(const mat of new Set(model.saved.values()))shadeMaterial(mat);
 return {uniforms,shadeMaterial};
}
