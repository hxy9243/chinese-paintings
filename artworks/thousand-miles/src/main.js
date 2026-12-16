import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {sunlight} from './sunlight.js';
import {terrainHeight} from './terrain.js';
import {buildLandscape,addAtmosphere} from './scene.js?v=19';
import {createInkLab} from './ink.js?v=19';
import {filmPose,duration as filmDuration} from './geese-film.js';
import {filmSeed} from './geese.js';
import {createRenderQuality,projectionExtent} from './render-quality.js?v=19';
const capture=new URLSearchParams(location.search).has('capture');
const liveSeed=capture?filmSeed:Math.floor(Math.random()*4294967295);
const scene=new THREE.Scene(),model=buildLandscape({flockSeed:liveSeed});scene.add(model.root);addAtmosphere(scene);
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;renderer.domElement.tabIndex=0;document.body.prepend(renderer.domElement);
const renderQuality=createRenderQuality(renderer,{capture,pixelRatio:devicePixelRatio,onRefine:()=>{if(!document.hidden)render();}});
const camera=new THREE.PerspectiveCamera(32,innerWidth/innerHeight,.12,1500),controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.minDistance=.75;controls.maxDistance=600;controls.maxPolarAngle=Math.PI*.89;
const H=model.bridge.hall.position;
const views={
 west:{position:[-2,15,56],target:[-32,4,21],fov:42},
 east:{position:[56,23,64],target:[87,3,8],fov:43},
 pass:{position:[98,29,-19],target:[129,6,-58],fov:43},
 arch:{position:[H.x,H.y+3,H.z+109],target:[H.x,5,H.z],fov:33},pavilion:{position:[H.x,H.y+4.8,H.z+24],target:[H.x,H.y+2.4,H.z],fov:46},entry:{position:[H.x+5,10.5,H.z+24],target:[-22,4,37],fov:48},painting:{position:[0,58,220],target:[0,29,-105],fov:32,fit:true},bridge:{position:[H.x,H.y+5,H.z+38],target:[H.x,H.y+2.3,H.z],fov:48},gallery:{position:[H.x,H.y+1.8,H.z+.6],target:[H.x,H.y+1.8,H.z-80],fov:50},left:{position:[-20,terrainHeight(-36,18)+10,32],target:[-36,terrainHeight(-36,18)+2,18],fov:46},right:{position:[145,terrainHeight(119,14)+10,50],target:[119,terrainHeight(119,14)+2,14],fov:44},mountains:{position:[-5,42,86],target:[-72,24,0],fov:45},foothills:{position:[-110,23,146],target:[-90,5,35],fov:46},woodland:{position:[128,27,132],target:[91,4,14],fov:46},mist:{position:[4,11,-33],target:[15,8,-210],fov:44},lake:{position:[0,7,-4],target:[20,9,-170],fov:46}};
// Offset the lens to follow the handscroll without rotating its perspective.
views.spread={...views.painting,span:2};
views.westScroll={...views.painting,shift:-1};
views.eastScroll={...views.painting,shift:1};
const flightPoints=[[0,58,220],[7,39,159],[12,20,104],[H.x-3,H.y+5,H.z+38],[H.x+2,H.y+3.1,H.z+20],[H.x,H.y+1.8,H.z+7],[H.x,H.y+1.8,H.z+.6]],targetPoints=[[0,29,-105],[0,18,-80],[15,8,18],[H.x,H.y+2,H.z],[H.x,H.y+1.8,H.z],[H.x,H.y+1.8,H.z-10],[H.x,H.y+1.8,H.z-80]];
const route=new THREE.CatmullRomCurve3(flightPoints.map(p=>new THREE.Vector3(...p)),false,'centripetal'),aims=new THREE.CatmullRomCurve3(targetPoints.map(p=>new THREE.Vector3(...p)),false,'centripetal'),duration=20;
// Set up the camera and ink passes before drawing the first frame.
let renderEffect=null,environmentTicker=null,locked=true,playing=false,progress=0,flightStart=0,free=false,clay=false,baseFov=32,fit=true,last=performance.now(),clayMat=null,timeObserver=null,changingView=false,exporting=false;
let cinema=false;
const keys=new Set();
let lastDraw=-Infinity;
function render(){if(locked)return;lastDraw=performance.now();if(renderEffect&&!clay)renderEffect();else renderer.render(scene,camera);}
function cameraExtent(){
 // Free-flight's OrbitControls target is stale; eye height is a conservative
 // proxy for scene scale when walking around houses or high above the valley.
 const distance=free?Math.max(8,(camera.position.y-model.height(camera.position.x,camera.position.z))*3):camera.position.distanceTo(controls.target);
 return projectionExtent(distance,camera.fov);
}
function cameraMoved(continuous=false){renderQuality.cameraMoved(continuous,cameraExtent());}
function settleQuality(){renderQuality.settle(cameraExtent());}
function drawDue(now){return now-lastDraw>=1000/renderQuality.metadata().fps-2;}
let span=1, shift=0;
function projection(){
 const referenceAspect=1779/801;
 const zoomOut=1+Math.max(0,span*referenceAspect/camera.aspect-1)*Number(fit);
 camera.fov=2*Math.atan(Math.tan(baseFov*Math.PI/360)*zoomOut)*180/Math.PI;
 if(shift){
  const w=camera.aspect*801;
  camera.setViewOffset(w,801,shift*889.5/zoomOut,0,w,801);
 }else camera.clearViewOffset();
}
function centerLens(){
 span=1;shift=0;
}
function resize(w=innerWidth,h=innerHeight){camera.aspect=w/h;projection();renderQuality.resize(w,h,{exact:capture||locked,extent:cameraExtent()});render();}
function stop(){if(cinema)exitFilm();if(playing){playing=false;settleQuality();render();}playing=false;document.querySelector('#play').textContent='▶';document.querySelector('#fly').textContent='Fly to the bridge';}
function setFree(value){free=value;controls.enabled=!value;document.querySelector('#free').setAttribute('aria-pressed',String(value));if(value){centerLens();projection();renderer.domElement.focus();}else controls.target.copy(camera.position).add(new THREE.Vector3(0,0,-8).applyQuaternion(camera.quaternion));settleQuality();document.querySelector('#help').textContent=value?'Drag to look · W/A/S/D move · Q/E descend or rise · Shift faster':'Drag to orbit · scroll closer · H hides controls';}
function view(name){stop();if(free)setFree(false);const v=views[name];camera.position.set(...v.position);controls.target.set(...v.target);baseFov=v.fov;fit=!!v.fit;span=v.span??1;shift=v.shift??0;projection();camera.lookAt(controls.target);changingView=true;try{controls.update();}finally{changingView=false;}settleQuality();document.querySelector('#view').value=name;render();}
function setFlight(t){centerLens();progress=THREE.MathUtils.clamp(t,0,1);if(!locked)timeObserver?.(progress*duration);const p=route.getPoint(progress),aim=aims.getPoint(progress);p.y=Math.max(p.y,model.height(p.x,p.z)+1.2);camera.position.copy(p);controls.target.copy(aim);camera.lookAt(aim);baseFov=THREE.MathUtils.lerp(32,48,Math.sin(progress*Math.PI/2));fit=1-THREE.MathUtils.smoothstep(progress,0,.30);projection();if(!locked)cameraMoved(playing);document.querySelector('#timeline').value=String(Math.round(progress*1000));document.querySelector('#time').textContent=`0:${String(Math.floor(progress*duration)).padStart(2,'0')} / 0:20`;}
function play(){if(playing){stop();return;}if(free)setFree(false);if(progress>.999)progress=0;playing=true;flightStart=performance.now()-progress*duration*1000;document.querySelector('#play').textContent='Ⅱ';document.querySelector('#fly').textContent='Pause flight';}
let clayPresentation=null;
function applyClay(value){
 clay=value;
 if(!clayPresentation){
  const lights=[];scene.traverse(o=>{if(o.isLight)lights.push([o,o.visible]);});
  const group=new THREE.Group(),hemi=new THREE.HemisphereLight('#ffffff','#77777d',.9),key=new THREE.DirectionalLight('#ffffff',1.8);key.position.copy(sunlight).multiplyScalar(150);group.add(hemi,key);group.visible=false;scene.add(group);
  clayPresentation={lights,group,fog:scene.fog,background:scene.background,sky:scene.getObjectByName('Distant atmospheric sky')};
 }
 if(!clayMat){
 clayMat=new THREE.MeshStandardMaterial({color:'#969696',roughness:1,side:THREE.DoubleSide});
 clayMat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','');};
 valley.shadeMaterial(clayMat);
 }
 model.root.traverse(o=>{if(o.isMesh)o.material=clay?clayMat:model.saved.get(o);});
 for(const [light,visible]of clayPresentation.lights)light.visible=clay?false:visible;
 clayPresentation.group.visible=clay;clayPresentation.sky.visible=!clay;scene.fog=clay?null:clayPresentation.fog;scene.background=clay?new THREE.Color('#bdbdbd'):clayPresentation.background;
 document.querySelector('#clay').setAttribute('aria-pressed',String(clay));render();
}
async function exportModel(part='all'){
 const components={all:model.root,bridge:model.bridge.group,architecture:model.villages,mountains:model.mountains,water:model.water,trees:model.forest.group},source=components[part],original=[];source.traverse(o=>{if(o.isMesh)original.push(o);});const copy=source.clone(true);let n=0;
 copy.traverse(o=>{if(o.isMesh){o.material=model.saved.get(original[n++]);if(o.geometry.hasAttribute('aAnchor')||o.geometry.hasAttribute('aMineral')){o.geometry=o.geometry.clone();o.geometry.deleteAttribute('aAnchor');o.geometry.deleteAttribute('aMineral');o.geometry.deleteAttribute('aRock');}}});
 const out=new THREE.Scene();out.name='Blue-green waterways · '+part;out.add(copy);if(part==='all'){const c=camera.clone();c.name='Painting camera';out.add(c);}out.userData={source:'User-supplied blue-green landscape screenshot',interpretation:true,sourceProjection:false,seed:model.stats.seed,stats:model.stats,cameraRoute:{duration,positions:flightPoints,targets:targetPoints}};return await new GLTFExporter().parseAsync(out,{binary:true,onlyVisible:true,maxTextureSize:1024});
}
function save(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);}
async function saveDetailedView(){
 const previous=renderQuality.snapshot(),aspect=camera.aspect,button=document.querySelector('#save');
 const scale=Math.min(2,3840/previous.width,2160/previous.height);
 const width=Math.round(previous.width*scale),height=Math.round(previous.height*scale);
 exporting=true;button.disabled=true;button.textContent='Saving…';
 try{
  renderQuality.resize(width,height,{exact:true});camera.aspect=width/height;projection();render();locked=true;
  const blob=await new Promise((resolve,reject)=>renderer.domElement.toBlob(b=>b?resolve(b):reject(Error('Could not capture this view')),'image/png'));
  save(blob,'blue-green-waterways-detail.png');
 }finally{locked=false;renderQuality.restore(previous);camera.aspect=aspect;projection();exporting=false;button.disabled=false;button.textContent='Save detailed view';render();}
}
const valley={ready:true,scene,model,camera,controls,renderer,renderQuality,views,flightPoints,targetPoints,duration,view,setFlight,applyClay,resize,render,stop,exportModel,saveDetailedView,setRenderEffect(fn){renderEffect=fn;render();},setEnvironmentTicker(fn){environmentTicker=fn;},setTimeObserver(fn){timeObserver=fn;},frame(t,{viewName=null,width=1280,height=576,clayMode=false}={}){locked=true;stop();if(clay!==clayMode)applyClay(clayMode);resize(width,height);if(viewName)view(viewName);else setFlight(t);locked=false;render();return renderer.domElement.toDataURL('image/png');},metadata(){let triangles=0;model.root.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);});return{stats:model.stats,triangles,views,treePositions:model.forest.records,roads:model.roads.records,bridge:model.bridge.group.userData,cameraRoute:{duration,positions:flightPoints,targets:targetPoints},camera:{type:camera.type,near:camera.near,far:camera.far,fov:camera.fov},sourceProjection:false};}};
window.valley=valley;const requestedView=new URLSearchParams(location.search).get('view');view(views[requestedView]?requestedView:'painting');const lab=createInkLab(valley);window.inkLab=lab;if(new URLSearchParams(location.search).has('clay'))applyClay(true);let timeBase=0,wallBase=performance.now();
valley.setTimeObserver(seconds=>{if(!lab.settings.motion)return;timeBase=seconds;wallBase=performance.now();lab.setTime(seconds);});valley.setEnvironmentTicker(now=>{if(capture||!lab.settings.motion){timeBase=lab.settings.seconds;wallBase=now;return false;}lab.setTime(timeBase+(now-wallBase)/1000);return !clay;});
for(const key of ['lines','layers','wash','paper','wind','water','atmosphere'])document.querySelector('#'+key).oninput=e=>lab.set({[key]:+e.target.value});document.querySelector('#motion').onchange=e=>lab.set({motion:e.target.checked});
for(const key of ['foldBrush','mineralStudy'])document.querySelector('#'+key).onchange=e=>lab.set({[key]:e.target.checked?1:0});
if(new URLSearchParams(location.search).has('study')){document.querySelector('#brushStudy').open=true;for(const key of ['foldBrush','mineralStudy'])document.querySelector('#'+key).checked=true;lab.set({foldBrush:1,mineralStudy:1});}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{lab.set({mode:b.dataset.mode});for(const e of document.querySelectorAll('[data-mode]'))e.setAttribute('aria-pressed',String(e===b));for(const key of ['lines','layers','wash','paper','wind','water','atmosphere','motion','foldBrush','mineralStudy'])document.querySelector('#'+key).disabled=b.dataset.mode!=='ink';};
document.querySelector('#quality').onchange=e=>{renderQuality.setMode(e.target.value);resize();};document.querySelector('#view').onchange=e=>view(e.target.value);document.querySelector('#fly').onclick=play;document.querySelector('#play').onclick=()=>cinema?toggleFilm():play();document.querySelector('#timeline').oninput=e=>{
 if(cinema){
  const time=+e.target.value/1000*filmDuration;
  if(soundOn && score.readyState)score.currentTime=time;
  last=performance.now();showFilmFrame(time);return;
 }
 stop();if(free)setFree(false);setFlight(+e.target.value/1000);render();};document.querySelector('#free').onclick=()=>{stop();setFree(!free);};document.querySelector('#clay').onclick=()=>applyClay(!clay);document.querySelector('#source').onclick=()=>{const e=document.querySelector('#source'),shown=e.getAttribute('aria-pressed')!=='true';e.setAttribute('aria-pressed',String(shown));document.querySelector('#reference').style.display=shown?'block':'none';};document.querySelector('#save').onclick=()=>saveDetailedView().catch(e=>{document.querySelector('#status').textContent=e.message;});document.querySelector('#about').onclick=()=>{stop();document.querySelector('#modal').style.display='grid';};document.querySelector('#closeModal').onclick=()=>document.querySelector('#modal').style.display='none';
for(const b of document.querySelectorAll('[data-export]'))b.onclick=async()=>{const status=document.querySelector('#modelStatus');status.textContent='Preparing the modeled scene…';try{save(new Blob([await exportModel(b.dataset.export)],{type:'model/gltf-binary'}),`blue-green-${b.dataset.export}.glb`);status.textContent='Model ready.';}catch(e){status.textContent='Could not export: '+e.message;console.error(e);}};
controls.addEventListener('start',stop);controls.addEventListener('change',()=>{if(locked||changingView)return;if(!free)camera.position.y=Math.max(camera.position.y,model.height(camera.position.x,camera.position.z)+.85);cameraMoved();render();});
let dragging=false,yaw=0,pitch=0;renderer.domElement.addEventListener('pointerdown',e=>{if(!free)return;dragging=true;const q=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ');yaw=q.y;pitch=q.x;renderer.domElement.setPointerCapture(e.pointerId);});renderer.domElement.addEventListener('pointerup',()=>dragging=false);renderer.domElement.addEventListener('pointermove',e=>{if(!free||!dragging)return;yaw-=e.movementX*.003;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.003,-1.45,1.45);camera.rotation.set(pitch,yaw,0,'YXZ');cameraMoved();render();});renderer.domElement.addEventListener('wheel',e=>{if(!free)return;e.preventDefault();camera.position.addScaledVector(new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),-e.deltaY*.012);camera.position.y=Math.max(camera.position.y,model.height(camera.position.x,camera.position.z)+1.1);cameraMoved();render();},{passive:false});
addEventListener('keydown',e=>{if(e.code==='KeyH'&&!['INPUT','SELECT'].includes(e.target.tagName))document.body.classList.toggle('hide-ui');if(e.code==='Escape'){stop();if(free)setFree(false);document.querySelector('#modal').style.display='none';}if(!free||['INPUT','SELECT'].includes(e.target.tagName))return;if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft'].includes(e.code)){keys.add(e.code);e.preventDefault();}});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());addEventListener('resize',()=>resize());
// The camera follows scene time even if audio is muted, blocked or unavailable.
const score=document.querySelector('#score'),filmButton=document.querySelector('#film');
const playButton=document.querySelector('#play'),help=document.querySelector('#help');
let priorHelp='',priorMode,priorClay,priorTime,filmTime=0;
const soundButton=document.querySelector('#sound');
let filmPaused=false, soundOn=false, mutedByUser=false;
function updateSound(){
 soundButton.textContent=soundOn?'Sound on':'Sound off';
 soundButton.setAttribute('aria-pressed',String(soundOn));
 if(!soundOn||document.hidden||(cinema&&filmPaused)){score.pause();return;}
 score.play().catch(e=>{
  if(e.name==='AbortError')return;
  soundOn=false;
  soundButton.textContent='Retry sound';
  soundButton.setAttribute('aria-pressed','false');
 });
}
soundButton.onclick=()=>{
 soundOn=!soundOn;mutedByUser=!soundOn;
 if(soundOn&&cinema)score.currentTime=filmTime;
 updateSound();
};
document.addEventListener('visibilitychange',()=>{last=performance.now();updateSound();if(!document.hidden)render();});
function toggleFilm(){
 filmPaused=!filmPaused;last=performance.now();
 if(filmPaused){settleQuality();render();}
 playButton.textContent=filmPaused?'▶':'Ⅱ';
 playButton.setAttribute('aria-label',filmPaused?'Resume fly-by':'Pause fly-by');
 updateSound();
}

function showFilmFrame(seconds){
 centerLens();
 filmTime=seconds;
 const pose=filmPose(seconds);
 camera.position.set(...pose.position);
 controls.target.set(...pose.target);
 camera.lookAt(controls.target);baseFov=pose.fov;
 fit=camera.aspect<16/9?(16/9-camera.aspect)/(1779/801-camera.aspect):0;
 projection();if(filmPaused)settleQuality();else cameraMoved(true);lab.setTime(seconds);
 document.querySelector('#timeline').value=String(Math.round(1000*seconds/filmDuration));
 document.querySelector('#time').textContent='0:'+String(Math.floor(seconds)).padStart(2,'0')+' / 0:30';
 render();
}
function exitFilm(){
 cinema=false;filmPaused=false;updateSound();
 document.body.classList.remove('cinema');
 filmButton.textContent='Fly-by · 30s';filmButton.setAttribute('aria-pressed','false');
 playButton.setAttribute('aria-label','Play camera flight');help.textContent=priorHelp;playButton.textContent='▶';
 document.querySelector('#time').textContent='0:00 / 0:20';
 document.querySelector('#timeline').value='0';progress=0;
 model.flock.setSeed(liveSeed);
 lab.settings.mode=priorMode;
 lab.setTime(priorTime);timeBase=priorTime;wallBase=performance.now();
 if(priorClay)applyClay(true);
 settleQuality();render();
}
filmButton.onclick=()=>{
 if(cinema){exitFilm();view('painting');return;}
 stop();if(free)setFree(false);
 priorHelp=help.textContent;priorMode=lab.settings.mode;priorClay=clay;priorTime=lab.settings.seconds;
 if(clay)applyClay(false);
 cinema=true;lab.settings.mode='ink';model.flock.setSeed(filmSeed);
 document.body.classList.add('cinema');
 filmButton.textContent='Exit fly-by';filmButton.setAttribute('aria-pressed','true');
 help.textContent='Wild Geese at Dawn · H hides controls · Esc exits';
 filmPaused=false;last=performance.now();
 playButton.textContent='Ⅱ';playButton.setAttribute('aria-label','Pause fly-by');
 if(!mutedByUser){soundOn=true;score.currentTime=0;updateSound();}
 showFilmFrame(0);
};
function animate(now){
 requestAnimationFrame(animate);
 // No background GPU work while hidden or during an explicit PNG export.
 if(document.hidden||exporting){last=now;return;}
 if(cinema){
  if(filmPaused){last=now;return;}
  if(!drawDue(now))return;
  // Preserve the existing bounded advance after a slow shader compilation.
  const elapsed=Math.min(.5,Math.max(0,(now-last)/1000));last=now;
  showFilmFrame(Math.min(filmDuration,filmTime+elapsed));
  if(filmTime>=filmDuration){exitFilm();view('painting');}
  return;
 }
 const dt=Math.min((now-last)/1000,.05);last=now;
 // Move continuously at the original speed but do not render a second time
 // for environmental motion on the same frame.
 const navigating=free&&keys.size>0;
 if(navigating){
  const speed=dt*(keys.has('ShiftLeft')?27:8),forward=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);
  forward.y=right.y=0;forward.normalize();right.normalize();
  for(const[key,dir,sign]of[['KeyW',forward,1],['KeyS',forward,-1],['KeyA',right,-1],['KeyD',right,1]])if(keys.has(key))camera.position.addScaledVector(dir,speed*sign);
  if(keys.has('KeyQ'))camera.position.y-=speed*.7;
  if(keys.has('KeyE'))camera.position.y+=speed*.7;
  camera.position.y=Math.max(camera.position.y,model.height(camera.position.x,camera.position.z)+1.1);cameraMoved();
 }
 if(!drawDue(now))return;
 const needs=environmentTicker?.(now);
 if(playing){
  progress=(now-flightStart)/20000;
  const finished=progress>=1;
  setFlight(Math.min(progress,1));if(finished)stop();else render();
 }else if(needs||navigating)render();
}
locked=false;render();lab.ready=true;document.querySelector('#loading').style.display='none';document.querySelector('#status').textContent='Azurite blue · malachite green · jade water · morning mist';document.querySelector('#stats').textContent=`${model.stats.trees} slender trees · ${model.stats.bridgeSupports} bridge supports · ${model.stats.shoreBuildings} shore buildings · continuous 3D mountains and water`;requestAnimationFrame(animate);
