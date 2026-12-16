import type * as THREE from "three";
export function reflectedCamera<T extends THREE.Camera>(view:T,level:number):T|null;
export function createWaterReflections(renderer:THREE.WebGLRenderer,level:number,maxSize?:number):{
 uniforms:{
  reflectedColor:{value:THREE.Texture};
  reflectedView:{value:THREE.Matrix4};
  reflectedTexel:{value:THREE.Vector2};
  reflectionEnabled:{value:number};
  reflectionLevel:{value:number};
 };
 render(scene:THREE.Scene,view:THREE.Camera,excluded?:THREE.Object3D[],scale?:number):void;
 dispose():void;
};
export const reflectionGLSL:string;
