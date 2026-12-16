import { expect, it } from "vitest";
import * as THREE from "three";
import { createSunShadows, shadowUniforms, sunDirection } from "../src/sunShadows";
import { paintMaterial } from "../src/paintMaterial";
import { scrollPoint } from "../src/scrollLayout";

it("covers the entire scroll and casts live crowd geometry, not the water or contact decals",()=>{
 const scene=new THREE.Scene(),house=new THREE.Mesh(new THREE.BoxGeometry(),paintMaterial(0xc8b486));
 const crowdGeometry=new THREE.InstancedBufferGeometry();
 crowdGeometry.setAttribute("crowdMatrix",new THREE.InstancedBufferAttribute(new Float32Array(16),16));
 const crowd=new THREE.Mesh(crowdGeometry,paintMaterial(0x716053));
 const water=new THREE.Mesh(new THREE.PlaneGeometry(),paintMaterial(0xcfbd8e,true,false,true));
 const line=new THREE.Line(),ground=new THREE.Mesh(new THREE.PlaneGeometry(),paintMaterial(0xb09a6d,true));
 scene.add(house,crowd,water,line,ground);const original=house.material,originalCrowd=crowd.material;
 let target:THREE.WebGLRenderTarget|null=null,draws=0;
 const renderer={
  capabilities:{maxTextureSize:4096},autoClear:false,
  getRenderTarget:()=>target,setRenderTarget:(next:THREE.WebGLRenderTarget|null)=>{target=next;},
  render:(_scene:THREE.Scene,camera:THREE.Camera)=>{
   draws++;
   expect(house.visible&&crowd.visible).toBe(true);
   expect(water.visible||line.visible||ground.visible).toBe(false);
   expect((crowd.material as THREE.ShaderMaterial).vertexShader).toContain("local=crowdMatrix*local");
   expect((house.material as THREE.ShaderMaterial).colorWrite).toBe(false);
   for(const s of [-99,39])for(const d of [-28,28]){
    const p=scrollPoint(s,d);p.y=6;p.project(camera);
    expect(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))).toBeLessThan(1);
   }
   const roof=new THREE.Vector3(0,5,0);
   const tip=roof.clone().addScaledVector(sunDirection,-roof.y/sunDirection.y);
   roof.project(camera);tip.project(camera);
   expect(Math.abs(roof.x-tip.x)+Math.abs(roof.y-tip.y)).toBeLessThan(1e-8);
   expect(tip.z).toBeGreaterThan(roof.z);
  }
 };
 const shadow=createSunShadows(renderer as unknown as THREE.WebGLRenderer);
 shadow.render(scene);
 expect(draws).toBe(1);expect(shadowUniforms.castEnabled.value).toBe(1);
 expect(house.material).toBe(original);expect(crowd.material).toBe(originalCrowd);
 expect(water.visible&&line.visible&&ground.visible).toBe(true);
 expect(renderer.autoClear).toBe(false);expect(target).toBe(null);
 shadow.render(scene,true);expect(shadowUniforms.castStep.value).toBeCloseTo(166/2048);
 shadow.dispose();expect(shadowUniforms.castEnabled.value).toBe(0);
});
