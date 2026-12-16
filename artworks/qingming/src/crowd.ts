import * as THREE from "three";
import { FIGURE_HEIGHT } from "./figures";
import { dragDetail, projectedHeightPixels, type DetailLevel } from "../../../packages/scene-kit/lod";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FIGURE_TYPES, figureDetail } from "./figureTypes";
import { reflectedCamera } from "../../thousand-miles/src/water-reflections.js";
import { WATER_LEVEL } from "./riverSurface";
import { sunDirection } from "./sunShadows";

// Logical articulated actors feed compact instance buffers. Each level owns
// genuinely different geometry; distant detail is not just a smaller framebuffer.
const dyePalette=[0x345a78,0xa94931,0xf1d9ab,0x377065,0x375168,0xb67b3c,
  0x8c4437,0x65867b,0xd1ad74,0x435960,0x665069,0xc66a44,0xe0c990,0x2f7778,
  0x859a83,0x557797].map(c=>new THREE.Color(c));
export function createCrowd(parent: THREE.Group,
  prototype: (variant: number, detail: DetailLevel) => THREE.Group) {
  const templates = FIGURE_TYPES.map((_, i) => [0, 1, 2].map(l => prototype(i, l as DetailLevel)));
  const actors: THREE.Group[] = [];
  const pools: { source: THREE.Mesh | THREE.Line; variant: number; variants?:number[]; level: DetailLevel;
    bone: string; local: THREE.Matrix4; geometry?: THREE.InstancedBufferGeometry;
    dye?: THREE.InstancedBufferAttribute; attribute?: THREE.InstancedBufferAttribute; drawable?: THREE.Mesh | THREE.LineSegments; actors?: THREE.Group[] }[] = [];
  templates.forEach((levels, variant) => levels.forEach((template, level) => {
    template.updateMatrixWorld(true);
    template.traverse(n => {
      if (!(n instanceof THREE.Mesh || n instanceof THREE.Line)) return;
      let bone: THREE.Object3D = n.parent!;
      while (bone !== template && !bone.name) bone = bone.parent!;
      pools.push({source:n, variant, level:level as DetailLevel,
        bone:bone === template ? "" : bone.name,
        local:bone.matrixWorld.clone().invert().multiply(n.matrixWorld)});
    });
  }));
  const buckets=new Map<string,typeof pools>();
  for(const p of pools){
    const key=[p.variant,p.level,p.bone,(p.source.material as THREE.Material).uuid,p.source instanceof THREE.Line].join(":");
    const entries=buckets.get(key)??[];entries.push(p);buckets.set(key,entries);
  }
  pools.length=0;
  for(const entries of buckets.values()){
    const p=entries[0];const geos=entries.map(e=>{
      let geo=e.source.geometry.clone();if(geo.index){const flat=geo.toNonIndexed();geo.dispose();geo=flat;}
      return geo.applyMatrix4(e.local);
    });
    const geometry=mergeGeometries(geos);geos.forEach(g=>g.dispose());
    if(!geometry)throw Error("Incompatible crowd geometry attributes");
    const source=p.source instanceof THREE.Line?new THREE.LineSegments(geometry,p.source.material):new THREE.Mesh(geometry,p.source.material);
    // All figures use the same leg meshes within a material and detail
    // level. One instance buffer per side and joint keeps knees affordable.
    const shared=/-(leg|shin)$/.test(p.bone) && pools.find(other=>
      other.level===p.level && other.bone===p.bone &&
      other.source.material===source.material &&
      other.source.geometry.attributes.position.count===geometry.attributes.position.count);
    if(shared){
      shared.variants!.push(p.variant);
      geometry.dispose();
    }else pools.push({...p,variants:[p.variant],source,local:new THREE.Matrix4()});
  }
  return {
    add(owner: THREE.Object3D, variant: number, name: string) {
      variant = variant % templates.length;
      function skeleton(source: THREE.Group): THREE.Group {
        const node = new THREE.Group(); node.name=source.name;
        node.position.copy(source.position); node.quaternion.copy(source.quaternion); node.scale.copy(source.scale);
        source.children.filter(n => n instanceof THREE.Group).forEach(n => node.add(skeleton(n as THREE.Group)));
        return node;
      }
      const actor=skeleton(templates[variant][2]); actor.name=name;
      actor.userData.variant=variant; actor.userData.figureType=FIGURE_TYPES[variant].name;
      actor.userData.detail=1;actor.userData.lod=1;actor.userData.bones={};
      actor.traverse(n=>{if(n.name)actor.userData.bones[n.name]=n;});
      const index=actors.length;
      actor.userData.fabric=dyePalette[(index*11+Math.floor(index/7)*5+variant*2+Math.floor(index/3))%dyePalette.length];
      owner.add(actor); actors.push(actor); return actor;
    },
    finish() {
      for (const pool of pools) {
        pool.actors=actors.filter(a=>pool.variants!.includes(a.userData.variant));
        const count=pool.actors.length;
        if (!count) continue;
        const geo=new THREE.InstancedBufferGeometry().copy(pool.source.geometry as THREE.InstancedBufferGeometry);
        geo.instanceCount=0;
        const attr=new THREE.InstancedBufferAttribute(new Float32Array(count*16),16).setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute("crowdMatrix",attr); pool.geometry=geo;pool.attribute=attr;
        const material=(pool.source.material as THREE.ShaderMaterial).clone();
        material.uniforms=(pool.source.material as THREE.ShaderMaterial).uniforms;
        material.vertexShader="attribute mat4 crowdMatrix;\n"+material.vertexShader
          .replace("modelMatrix*vec4(position,1.)","modelMatrix*crowdMatrix*vec4(position,1.)")
          .replace("mat3(modelMatrix)*normal","mat3(modelMatrix*crowdMatrix)*normal");
        if(material.userData.dyed){
          pool.dye=new THREE.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage);
          geo.setAttribute("clothColor",pool.dye);
          material.vertexShader="attribute vec3 clothColor; varying vec3 dyeColor;\n"+material.vertexShader.replace("void main(){","void main(){dyeColor=clothColor;");
          material.fragmentShader="varying vec3 dyeColor;\n"+material.fragmentShader.replace("mix(pigment,alternatePigment,mineralMix)","mix(pigment,dyeColor,mineralMix)");
        }
        const drawable=pool.source instanceof THREE.Line ? new THREE.LineSegments(geo,material) : new THREE.Mesh(geo,material);
        drawable.name="animated-crowd"; drawable.userData.level=pool.level;
        drawable.frustumCulled=false; parent.add(drawable);pool.drawable=drawable;
      }
      templates.flat().forEach(t=>t.traverse(n=>{if(n instanceof THREE.Mesh||n instanceof THREE.Line)n.geometry.dispose();}));
      pools.forEach(p=>p.source.geometry.dispose());
    },
    update(camera?: THREE.Camera, viewportHeight=800, preview=false) {
      parent.updateMatrixWorld(true);
      const inverse=parent.matrixWorld.clone().invert(), matrix=new THREE.Matrix4(), center=new THREE.Vector3(),scale=new THREE.Vector3();
      const frustum=new THREE.Frustum(),sphere=new THREE.Sphere(),mirrorFrustum=new THREE.Frustum();
      const mirror=camera&&camera.position.y>WATER_LEVEL?reflectedCamera(camera,WATER_LEVEL):null;
      if(mirror)mirrorFrustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse));
      if(camera){camera.updateMatrixWorld();frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));}
      for(const actor of actors) {
        if(!camera){actor.userData.inView=true;continue;}
        actor.getWorldPosition(center);actor.getWorldScale(scale);
        const ortho=camera as THREE.OrthographicCamera,perspective=camera as THREE.PerspectiveCamera;
        const pixels=projectedHeightPixels({height:FIGURE_HEIGHT*scale.y,viewportHeight,zoom:ortho.zoom??1,
          orthographicSpan:ortho.isOrthographicCamera?ortho.top-ortho.bottom:undefined,
          distance:center.distanceTo(camera.position),verticalFov:perspective.fov});
        // Keep the chosen level for hysteresis. Drag frames step down one level,
        // so close figures stay articulated instead of collapsing to stubs.
        actor.userData.lod=figureDetail(pixels,actor.userData.lod);
        actor.userData.detail=preview?dragDetail(actor.userData.lod):actor.userData.lod;
        sphere.center.copy(center);sphere.center.y+=FIGURE_HEIGHT*scale.y*.5;sphere.radius=FIGURE_HEIGHT*scale.y*.85;
        // Include people just outside the direct view if their reflected
        // figure or projected shadow can still appear on screen.
        const reflected=!!mirror&&mirrorFrustum.intersectsSphere(sphere);
        const visible=frustum.intersectsSphere(sphere);
        sphere.center.addScaledVector(sunDirection,-FIGURE_HEIGHT*scale.y*.65/sunDirection.y);
        actor.userData.inView=visible||reflected||frustum.intersectsSphere(sphere);
      }
      for(const pool of pools) {
        if(!pool.attribute||!pool.geometry||!pool.drawable)continue;
        let count=0;
        for(const actor of pool.actors??[]) {
          if(actor.userData.detail!==pool.level||actor.userData.inView===false)continue;
          let visible=true;
          for(let n:THREE.Object3D|null=actor;n;n=n.parent)visible&&=n.visible;
          if(!visible)continue;
          const bone=pool.bone?actor.userData.bones[pool.bone] as THREE.Group:actor;
          matrix.multiplyMatrices(inverse,bone.matrixWorld).multiply(pool.local);
          if(pool.dye)actor.userData.fabric.toArray(pool.dye.array,count*3);
          matrix.toArray(pool.attribute.array,count++*16);
        }
        pool.geometry.instanceCount=count;pool.drawable.visible=count>0;
        pool.attribute.needsUpdate=true;if(pool.dye)pool.dye.needsUpdate=true;
      }
    },
    metadata() {
      return {variants:templates.length,levels:[0,1,2].map(level=>({level,actors:actors.filter(a=>a.userData.detail===level).length,visibleActors:actors.filter(a=>a.userData.detail===level&&a.userData.inView!==false).length,
        triangles:pools.filter(p=>p.level===level&&p.source instanceof THREE.Mesh&&p.geometry).reduce((n,p)=>n+(p.geometry!.index?.count??p.geometry!.attributes.position.count)/3*p.geometry!.instanceCount,0)}))};
    },
    actors,
  };
}
