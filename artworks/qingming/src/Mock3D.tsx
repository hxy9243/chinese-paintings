import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  Minus,
  Plus,
  RotateCcw,
  Move,
  Rotate3D,
  Pause,
  Play,
  X,
} from "lucide-react";
import {
  createBridgeStudy,
  ELEVATION,
  CAMERA_LIMITS,
  DEFAULT_VIEW_ANGLE,
  VIEW_ANGLE,
} from "./bridgeStudy";
import "./mock3d.css";
import "../../../apps/gallery/controls.css";
import {mountControls,captureColors} from "../../../apps/gallery/controls.js";
import {flybyPose, tours, tourStart, type TourId} from "./flyby";
import { RenderDemand } from "./renderDemand";
import { createInkFinish } from "./inkFinish";
import { createSunShadows } from "./sunShadows";
import { riverReflectionUniforms } from "./paintMaterial";
import { WATER_LEVEL } from "./riverSurface";
import { createWaterReflections } from "../../thousand-miles/src/water-reflections.js";
import { advanceSceneTime } from "./peopleMotion";
import { PALETTES, ART_STYLES, ART_STYLE_LIST, type ScenePalette, type ArtStyleId } from "./scenePalette";
import { boatPose } from "./passageLife";
import { BOATS } from "./passageLayout";
import { REFERENCE_AZIMUTH, SCROLL_STOPS, type ScrollStop, scrollPoint } from "./scrollLayout";

type StudyApi = {
  snapshot:()=>void;
  tour:(seconds:number|null,playing:boolean)=>void;
  invalidate:()=>void;
  view: (angle: number, pitch?: number) => void;
  roll: (angle: number) => void;
  travel: (stop?:ScrollStop) => void;
  zoom: (factor: number) => void;
  reset: () => void;
  painting: (enabled: boolean) => void;
  softness: (amount: number) => void;
  colors: (style:ArtStyleId,palette:ScenePalette) => void;
};
// Each swatch drives the material pigments and the paper/ink shader together.
const looks = [
  ["baimiao-mineral","silk","Baimiao on silk","白描青绿",["#eae1c4","#9aaf9d","#b58453","#51473a"]],
  ["baimiao-mineral","indigo-amber","River & ochre","碧水赭彩",["#efdbb1","#51837b","#b54b36","#334f61"]],
  ["silver-river","silk","Silver River","波光",["#fff9e9","#548991","#d4a975","#424f5d"]],
  ["anamorphic-scroll","silk","Aged scroll","古绢设色",["#dbc294","#b69561","#855537","#48372d"]],
  ["river-mist-cinema","silk","Morning mist","汴河晨雾",["#e1e6dc","#a4b9b0","#739196","#384b55"]],
  ["jiehua-ink","silk","Jiehua ink","界画五色",["#eee5cb","#c4ad87","#8a725c","#332e26"]],
  ["xieyi-poetic","silk","Xieyi wash","写意泼墨",["#efe8d6","#bbb7a9","#797c73","#353631"]],
] as const;
export default function Mock3D() {
  // A shared study link previews the look without changing saved preferences.
  const [previewSilver] = useState(() => new URLSearchParams(location.search).get("style") === "silver-river");
  const host = useRef<HTMLDivElement>(null),
    api = useRef<StudyApi | null>(null);
  const originalDialog = useRef<HTMLDialogElement>(null),
    originalStrip = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const toolbar=useRef<ReturnType<typeof mountControls>|null>(null);
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState(false);
  const [originalOpen, setOriginalOpen] = useState(false);
  const [referenceArea,setReferenceArea]=useState<"bridge"|"bend"|"crossroads"|"gate">("bridge");
  const [lang, setLang] = useState<"en" | "zh">("en"),
    [angle, setAngle] = useState(DEFAULT_VIEW_ANGLE),
    [pitch, setPitch] = useState(0),
    [roll, setRoll] = useState(0),
    [painted, setPainted] = useState(true),
    [palette,setPalette]=useState<ScenePalette>(()=>{if(previewSilver)return "silk";try{return localStorage.getItem('qingming.palette')==='indigo-amber'?'indigo-amber':'silk';}catch{return 'silk';}}),
    [artStyle,setArtStyle]=useState<ArtStyleId>(()=>{if(previewSilver)return "silver-river";try{const v=localStorage.getItem('qingming.artStyle') as ArtStyleId|null;return v&&v in ART_STYLES?v:'baimiao-mineral';}catch{return 'baimiao-mineral';}}),
    [softness, setSoftness] = useState(70),
    [ready, setReady] = useState(false),
    [error, setError] = useState(false);
  const [mono,setMono]=useState(()=>{if(previewSilver)return false;try{return localStorage.getItem("qingming.mono")==="true";}catch{return false;}});
  function selectColors(style:ArtStyleId,pigment:ScenePalette,gray=false){
    setPalette(pigment);setArtStyle(style);setMono(gray);
    api.current?.colors(style,pigment);
    try{
      localStorage.setItem("qingming.artStyle",style);
      localStorage.setItem("qingming.palette",pigment);
      localStorage.setItem("qingming.mono",String(gray));
    }catch{}
  }
  const [openingRoute]=useState<TourId>(() => {
    const id=new URLSearchParams(location.search).get("tour");
    return id && Object.hasOwn(tours,id) ? id as TourId : "passage";
  });
  const activeRoute=useRef({id:openingRoute,offset:0});
  const [duration,setDuration]=useState<number>(tours[openingRoute].duration);
  const [tour,setTour]=useState<"off"|"playing"|"paused">("off");
  const [sound,setSound]=useState(false);
  const [soundError,setSoundError]=useState(false);
  const audio=useRef<HTMLAudioElement>(null);
  const mutedByUser=useRef(false);
  const progress=useRef<HTMLInputElement>(null);
  const clock=useRef<HTMLOutputElement>(null);

  const pauseButton=useRef<HTMLButtonElement>(null);
  const syncSound=(enabled:boolean)=>{
    const player=audio.current!;
    if (!enabled) {player.pause();setSound(false);return;}
    setSoundError(false);
    player.play().catch((e)=>{
      if (e.name!=="AbortError") {setSound(false);setSoundError(true);}
    });
  };
  function toggleSound(){
    mutedByUser.current=sound;
    syncSound(!sound);
  }
  function startTour(id:TourId,offset=0){
    activeRoute.current={id,offset};
    setDuration(tours[id].duration-offset);
    if(!sound&&!mutedByUser.current)syncSound(true);
    api.current?.tour(0,true);
  }
  const touring=tour!=="off";
  useEffect(()=>{
    if(touring)pauseButton.current?.focus({preventScroll:true});
  },[touring]);
  const t = (en: string, zh: string) => (lang === "en" ? en : zh);
  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setError(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    // Geometry dissolves through the shared world-space paper mask.
    const finish = createInkFinish(renderer);
    let paintingEnabled = true,
      inkSoftness = 0.7;
    renderer.domElement.setAttribute(
      "aria-label",
      "Rainbow Bridge constrained 3D study",
    );
    renderer.domElement.setAttribute("role", "img");
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff8e5, 0x888c79, 2.4));
    const sunlight = new THREE.DirectionalLight(0xfff0d3, 2);
    sunlight.position.set(-5, 12, 8);
    scene.add(sunlight);
    const capture=new URLSearchParams(location.search).has("capture");
    const study = createBridgeStudy(9243);
    scene.add(study.group);
    const shadows=createSunShadows(renderer);
    const reflections=createWaterReflections(renderer,WATER_LEVEL);
    // No water, wakes, or contact-shadow decals in the virtual camera.
    const reflectionExcluded:THREE.Object3D[]=[];
    study.group.traverse(object=>{
      if(object instanceof THREE.Mesh){
        const material=object.material;
        if(material instanceof THREE.ShaderMaterial&&
          (material.uniforms.water?.value||!material.uniforms.surfaceKind))reflectionExcluded.push(object);
      }else if(object instanceof THREE.Line)reflectionExcluded.push(object);
    });
    function draw(view:THREE.Camera,preview=false){
      shadows.render(scene,preview);
      reflections.render(scene,view,reflectionExcluded,preview ? .27 : .40);
      const r=reflections.uniforms;
      riverReflectionUniforms.reflectedColor.value=r.reflectedColor.value;
      riverReflectionUniforms.reflectedView.value.copy(r.reflectedView.value);
      riverReflectionUniforms.reflectedTexel.value.copy(r.reflectedTexel.value);
      riverReflectionUniforms.reflectionEnabled.value=r.reflectionEnabled.value;
      finish.render(scene,view,paintingEnabled?inkSoftness:0);
    }
    study.setPainting(true);
    // Keep the default silk rendering and give the other styles their own
    // ink and paper. The explicit ochre palette takes precedence.
    function applyColors(style:ArtStyleId,pigment:ScenePalette){
      study.setPalette(pigment);
      const spec=study.setArtStyle(style);
      if(style==="baimiao-mineral"||pigment==="indigo-amber"){
        study.setPalette(pigment);finish.setPaper(PALETTES[pigment].paper);
      }else finish.setPaper(spec.paper);
    }
    applyColors(artStyle,palette);
    const camera = new THREE.OrthographicCamera(-12, 12, 9, -9, 0.1, 250);
    const demand=new RenderDemand();
    let frame=0,timer:ReturnType<typeof setTimeout>|null=null,last=performance.now(),pending=false,previewResolution=false,draws=0;
    const fullRatio=Math.min(window.devicePixelRatio,2);
    // Drag frames trade resolution for speed, but keep at least 0.8 device px per CSS px.
    const PREVIEW_RATIO=Math.min(fullRatio,Math.max(.8,fullRatio*.5));
    function schedule(delay=0){
      if(capture||frame||timer!==null||document.hidden)return;
      if(delay>0)timer=setTimeout(()=>{timer=null;schedule();},delay);
      else frame=requestAnimationFrame(animate);
    }
    function invalidate(preview=false){
      demand.invalidate(performance.now(),preview);
      if(timer!==null){clearTimeout(timer);timer=null;}
      schedule();
    }
    demand.invalidate(performance.now(),true);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableRotate = true;
    // The reverse crossing starts on the far bank, beyond the normal
    // orbit limits. Let a linked or interrupted flight keep its exact
    // framing, then narrow the limits again as the viewer turns back.
    function includeHeading(yaw:number){
      controls.minAzimuthAngle=VIEW_ANGLE+THREE.MathUtils.degToRad(Math.min(-CAMERA_LIMITS.yaw,yaw));
      controls.maxAzimuthAngle=VIEW_ANGLE+THREE.MathUtils.degToRad(Math.max(CAMERA_LIMITS.yaw,yaw));
    }
    includeHeading(0);
    controls.minPolarAngle = ELEVATION - THREE.MathUtils.degToRad(CAMERA_LIMITS.pitchMax);
    controls.maxPolarAngle = ELEVATION - THREE.MathUtils.degToRad(CAMERA_LIMITS.pitchMin);
    controls.rotateSpeed = 0.45;
    controls.addEventListener("change", () => {
      invalidate(true);
      const yaw=THREE.MathUtils.radToDeg(controls.getAzimuthalAngle()-VIEW_ANGLE);
      includeHeading(yaw);
      setAngle(Math.round(yaw));
      setPitch(
        Math.round(
          THREE.MathUtils.radToDeg(ELEVATION - controls.getPolarAngle()),
        ),
      );
    });
    controls.addEventListener("start",()=>{demand.interaction(true,performance.now());invalidate();});
    controls.addEventListener("end",()=>{demand.interaction(false,performance.now());invalidate();});
    let rollAngle = 0;
    controls.enableDamping = false;
    controls.dampingFactor = 0.12;
    controls.screenSpacePanning = true;
    controls.minZoom = 0.3;
    controls.maxZoom = 4.5;
    controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
    controls.touches.ONE = THREE.TOUCH.ROTATE;
    controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    controls.target.copy(scrollPoint(-10, 1));
    controls.target.y = 1.1;
    const position = (
      degrees: number,
      pitch = THREE.MathUtils.radToDeg(ELEVATION - controls.getPolarAngle()),
    ) => {
      const azimuth =
        VIEW_ANGLE +
        THREE.MathUtils.degToRad(
          THREE.MathUtils.clamp(degrees, THREE.MathUtils.radToDeg(controls.minAzimuthAngle-VIEW_ANGLE), THREE.MathUtils.radToDeg(controls.maxAzimuthAngle-VIEW_ANGLE)),
        );
      const offset = new THREE.Vector3().setFromSphericalCoords(
        110,
        ELEVATION -
          THREE.MathUtils.degToRad(
            THREE.MathUtils.clamp(pitch, CAMERA_LIMITS.pitchMin, CAMERA_LIMITS.pitchMax),
          ),
        azimuth,
      );
      camera.position.copy(controls.target).add(offset);
      camera.lookAt(controls.target);
      controls.update();
    };
    const defaultAngle = DEFAULT_VIEW_ANGLE;
    const defaultZoom = .55;
    camera.zoom = defaultZoom;
    camera.updateProjectionMatrix();
    position(defaultAngle, 0);
    const resize = () => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      invalidate();
      renderer.setSize(w, h);
      finish.resize(w, h);
      const aspect = w / h;
      const span = Math.max(10, 26 / aspect);
      camera.left = -span * aspect;
      camera.right = span * aspect;
      camera.top = span;
      camera.bottom = -span;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    let tourTime:number|null=null, running=false;
    const player=audio.current!;
    function setTourClock(time:number|null, play:boolean){
      tourTime=time;
      running=play;
      last=performance.now();
      setTour(time===null?"off":play?"playing":"paused");
      if(time===null){
        controls.enabled=true;
        controls.update();
        if(document.activeElement?.closest(".gallery-transport"))toolbar.current?.fly.focus({preventScroll:true});
      }else{
        controls.enabled=false;
        rollAngle=0;setRoll(0);
      }
      invalidate();
    }
    function interrupt(){if(tourTime!==null)setTourClock(null,false);}
    function escape(e:KeyboardEvent){
      if(e.key!=="Escape"||originalDialog.current?.open)return;
      if(tourTime!==null)interrupt();
      else toolbar.current?.close();
    }
    document.addEventListener("keydown",escape);
    renderer.domElement.addEventListener("pointerdown",interrupt,true);
    renderer.domElement.addEventListener("wheel",interrupt,true);
    function applyShot(seconds:number){
      const {id,offset}=activeRoute.current;
      const p=flybyPose(seconds+offset,el.clientWidth/Math.max(1,el.clientHeight),id);
      includeHeading(p.yaw);
      controls.target.copy(scrollPoint(p.s,p.depth));
      controls.target.y=p.height;
      camera.zoom=(camera.right-camera.left)/p.width;
      camera.updateProjectionMatrix();
      camera.position.setFromSphericalCoords(110,THREE.MathUtils.degToRad(90-p.elevation),REFERENCE_AZIMUTH+THREE.MathUtils.degToRad(p.yaw)).add(controls.target);
      camera.lookAt(controls.target);
      if(progress.current)progress.current.value=String(seconds);
      if(clock.current)clock.current.value='0:'+String(Math.floor(seconds)).padStart(2,'0')+' / 0:'+(tours[id].duration-offset);
    }
    api.current = {
      snapshot(){
        // Render the current pose synchronously before WebGL discards its buffer.
        setSaving(true);setSaveError(false);
        try{
          renderer.setPixelRatio(fullRatio);
          renderer.setSize(el.clientWidth,el.clientHeight);
          finish.resize(el.clientWidth,el.clientHeight);
          previewResolution=false;
          study.update(animationTime,camera,el.clientHeight,false);
          draw(camera);
          captureColors(renderer.domElement).toBlob(blob=>{
            setSaving(false);
            if(!blob){setSaveError(true);return;}
            const url=URL.createObjectURL(blob);
            const a=document.createElement("a");
            a.href=url;
            a.download="Qingming-"+new Date().toISOString().slice(0,19).replaceAll(":","-")+".png";
            document.body.append(a);a.click();a.remove();
            setTimeout(()=>URL.revokeObjectURL(url),60000);
          },"image/png");
        }catch{setSaving(false);setSaveError(true);}
      },
      tour:setTourClock,
      invalidate:()=>{last=performance.now();invalidate();},
      view: position,
      roll(degrees) {
        invalidate();
        rollAngle = THREE.MathUtils.degToRad(
          THREE.MathUtils.clamp(degrees, -CAMERA_LIMITS.roll, CAMERA_LIMITS.roll),
        );
      },
      travel(stop) {
        interrupt();
        controls.target.copy(scrollPoint(stop?.s??-30,stop?.depth??-1));
        controls.target.y=stop?.height??1.1;
        camera.zoom=stop ? stop.zoom??1.8 : Math.min((camera.right-camera.left)/146,(camera.top-camera.bottom)/43);
        camera.updateProjectionMatrix();
        rollAngle=0;
        setRoll(0);
        if(stop)setReferenceArea(stop.reference);
        position(stop?.yaw??0,stop?.pitch??0);
        invalidate();
      },
      painting(enabled) {
        invalidate();
        paintingEnabled = enabled;
        study.setPainting(enabled);
      },
      colors(style,pigment){applyColors(style,pigment);invalidate();},
      softness(amount) {
        invalidate();
        inkSoftness = Math.max(0, Math.min(1, amount));
      },
      zoom(factor) {
        invalidate(true);
        camera.zoom = THREE.MathUtils.clamp(camera.zoom * factor, 0.3, 4.5);
        camera.updateProjectionMatrix();
      },
      reset() {
        controls.target.copy(scrollPoint(-10, 1));
        controls.target.y = 1.1;
        camera.zoom = defaultZoom;
        camera.updateProjectionMatrix();
        rollAngle = 0;
        setRoll(0);
        position(defaultAngle, 0);
      },
    };
    let animationTime = 0;
    const requestedView=new URLSearchParams(location.search).get("view");
    const initialStop=SCROLL_STOPS.find(stop=>stop.id===requestedView);
    if(initialStop||requestedView==="whole")api.current.travel(initialStop);
    else if(new URLSearchParams(location.search).get("tour")===openingRoute){
      applyShot(0);
      animationTime=tourStart;
    }
    study.update(animationTime);
    let resumeSound=false;
    const resetFrameClock=()=>{
      last=performance.now();
      if(document.hidden){
        resumeSound=!player.paused;
        player.pause();
      }else{
        if(resumeSound)syncSound(true);
        invalidate();
      }
    };
    document.addEventListener('visibilitychange',resetFrameClock);
    function animate(now:number){
      frame=0;
      if(capture||document.hidden)return;
      const delta=(now-last)/1000;last=now;
      const {id,offset}=activeRoute.current;
      const tourDuration=tours[id].duration-offset;
      if(tourTime!==null){
        if(running)tourTime=Math.min(tourDuration,tourTime+Math.min(.5,Math.max(0,delta)));
        applyShot(tourTime);
        animationTime=tourStart+offset+tourTime;
      }else{
        animationTime=advanceSceneTime(animationTime,delta,pausedRef.current);
        controls.update();
      }
      const animated=tourTime!==null?running:!pausedRef.current;
      const plan=demand.takeFrame(now,animated,pending);
      if(tourTime!==null && running && tourTime<tourDuration-tours[id].hold)plan.preview=true;
      if(plan.draw){
        if(previewResolution!==plan.preview){
          previewResolution=plan.preview;
          renderer.setPixelRatio(plan.preview?PREVIEW_RATIO:fullRatio);
          renderer.setSize(el.clientWidth,el.clientHeight);
          finish.resize(el.clientWidth,el.clientHeight);
        }
        camera.rotateZ(rollAngle);
        study.update(animationTime,camera,el.clientHeight,plan.preview);
        pending=false;
        draw(camera,plan.preview);
        renderer.domElement.dataset.quality=plan.preview?"preview":"refined";
        renderer.domElement.dataset.frames=String(++draws);
      }
      if(tourTime===tourDuration&&running){interrupt();return;}
      const delay=demand.nextDelay(now,animated,pending);
      if(delay!==null)schedule(delay);
    }
    schedule();
    const reviewApi={
      frame(seconds:number,options:{zoom?:number;angle?:number;pitch?:number;target?:[number,number];palette?:ScenePalette;style?:ArtStyleId;eye?:[number,number,number];look?:[number,number,number];fov?:number;aboard?:number;preview?:boolean}={}){
        if(options.palette){study.setPalette(options.palette);finish.setPaper(PALETTES[options.palette].paper);setPalette(options.palette);}
        if(options.style){const spec=study.setArtStyle(options.style);finish.setPaper(spec.paper);setArtStyle(options.style);}
        if(options.target){controls.target.copy(scrollPoint(...options.target));controls.target.y=1.1;}
        if(options.zoom!==undefined){camera.zoom=options.zoom;camera.updateProjectionMatrix();}
        position(options.angle??0,options.pitch??0);animationTime=seconds;
        let view:THREE.Camera=camera;
        if((options.eye || options.aboard!==undefined) && options.look){
          const immersive=new THREE.PerspectiveCamera(options.fov??55,el.clientWidth/el.clientHeight,.035,250);
          const [s,y,d]=options.eye??[0,0,0], [ts,ty,td]=options.look;
          immersive.position.copy(scrollPoint(s,d));immersive.position.y=y;
          if(options.aboard!==undefined){
            const index=options.aboard,pose=boatPose(index,seconds);
            // Follow the actual vessel transform, including its bob, pitch and roll.
            const offset=new THREE.Vector3(BOATS[index].width*.25,1.12,BOATS[index].length*.28);
            offset.applyEuler(new THREE.Euler(pose.pitch,REFERENCE_AZIMUTH+Math.PI/2-pose.angle,pose.roll));
            immersive.position.copy(scrollPoint(pose.s,pose.d)).add(offset);
            immersive.position.y+=pose.y;
          }
          const aim=scrollPoint(ts,td);aim.y=ty;immersive.lookAt(aim);
          immersive.updateMatrixWorld();view=immersive;
        }
        // `preview` reproduces the drag frame: reduced resolution and drag-time models.
        renderer.setPixelRatio(options.preview?PREVIEW_RATIO:fullRatio);renderer.setSize(el.clientWidth,el.clientHeight);finish.resize(el.clientWidth,el.clientHeight);
        study.update(seconds,view,el.clientHeight,!!options.preview);renderer.info.autoReset=false;renderer.info.reset();
        draw(view,!!options.preview);
        const stats={...study.metadata(),triangles:renderer.info.render.triangles,calls:renderer.info.render.calls};renderer.info.autoReset=true;return stats;
      },
      metadata:()=>study.metadata(),
    };
    if(capture)(window as unknown as {qingmingStudy:typeof reviewApi}).qingmingStudy=reviewApi;
    setReady(true);
    return () => {
      cancelAnimationFrame(frame);
      if(timer!==null)clearTimeout(timer);
      document.removeEventListener("visibilitychange",resetFrameClock);
      observer.disconnect();
      player.pause();
      document.removeEventListener("keydown",escape);
      renderer.domElement.removeEventListener("pointerdown",interrupt,true);
      renderer.domElement.removeEventListener("wheel",interrupt,true);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          const materials = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];
          materials.forEach((m) => m.dispose());
        }
      });
      shadows.dispose();reflections.dispose();riverReflectionUniforms.reflectionEnabled.value=0;
      finish.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      api.current = null;
      if(capture)delete (window as unknown as {qingmingStudy?:unknown}).qingmingStudy;
    };
  }, []);
  useEffect(()=>{api.current?.invalidate();},[paused]);
  const actions=useRef({toggleSound,startTour,monochrome:()=>selectColors(artStyle,palette,true)});
  actions.current={toggleSound,startTour,monochrome:()=>selectColors(artStyle,palette,true)};
  useEffect(()=>{
    const ids=Object.keys(tours) as TourId[];
    const routes=[openingRoute,...ids.filter(id=>id!==openingRoute)];
    const visit=(stop?:ScrollStop)=>{
      if(pauseButton.current)api.current?.tour(null,false);
      api.current?.travel(stop);
    };
    const tools=mountControls({
      title:"清明上河图",lang,settings:document.getElementById("settings")!,
      onCustomize:()=>{if(pauseButton.current)api.current?.tour(null,false);},
      onSound:()=>actions.current.toggleSound(),onSave:()=>api.current?.snapshot(),
      colors:[
        ...looks.map(([style,pigment,en,zh,tones])=>({
          id:style+"-"+pigment,label:t(en,zh),tones,select:()=>selectColors(style,pigment)
        })),
        {id:"mono",label:t("Monochrome","黑白"),tones:["#eee","#bbb","#777","#333"],select:()=>actions.current.monochrome()},
      ],
      groups:[
        {title:t("Guided flights","飞览路线"),tours:true,items:[
          ...routes.map((id):[string,()=>void,string]=>[
            tours[id][lang],()=>actions.current.startTour(id),tours[id].duration+"s"
          ]),
          [t("From Rainbow Bridge","从虹桥出发"),()=>actions.current.startTour("classic",5),"34s"],
          [t("Panoramic pullback","长卷远眺"),()=>actions.current.startTour("classic",18),"21s"],
        ]},
        {title:t("Views","视角"),items:[
          [t("Whole passage","全景"),()=>visit()],
          ...SCROLL_STOPS.map((stop):[string,()=>void]=>[t(stop.en,stop.zh),()=>visit(stop)])
        ]}
      ]
    });
    toolbar.current=tools;
    return ()=>{tools.destroy();toolbar.current=null;};
  },[lang]);
  useEffect(()=>{toolbar.current?.sync({ready,sound,saving,colorId:mono?"mono":artStyle+"-"+(artStyle==="silver-river"?"silk":palette)});},[lang,ready,sound,saving,artStyle,palette,mono]);
  return (
    <div
      className="study-shell" data-touring={touring}
      data-palette={palette}
      data-art-style={artStyle}
      data-painting={painted}
      data-softness={softness}
    >
      <audio ref={audio} src={import.meta.env.BASE_URL+"audio/bian.mp3"} preload="none" loop onPlaying={()=>setSound(true)} onPause={()=>setSound(false)} />
      {saveError&&<div className="sound-error" role="alert">{t("Could not save image. Try again.","无法保存，请重试。")}</div>}
      {soundError&&<div className="sound-error" role="status">{t("Sound unavailable. Tap sound to retry.","声音暂不可用，请再试。")}</div>}
      <main className="study-main">
        <div
          className="study-stage"
          data-ready={ready}
          data-angle={angle}
          data-pitch={pitch}
          data-roll={roll}
        >
          <div ref={host} className="study-canvas" />
          {touring&&<div className="gallery-transport" role="group" aria-label={t("Guided fly-by","飞览控制")}>
            <button ref={pauseButton} aria-label={tour==="playing"?t("Pause fly-by","暂停飞览"):t("Resume fly-by","继续飞览")}
              onClick={()=>api.current?.tour(Number(progress.current?.value??0),tour!=="playing")}>
              {tour==="playing"?<Pause size={17}/>:<Play size={17}/>}
            </button>
            <input type="range" min="0" max={duration} step=".01" ref={progress} defaultValue={0}
              aria-label={t("Fly-by position","飞览进度")} onInput={e=>api.current?.tour(e.currentTarget.valueAsNumber,tour==="playing")}/>
            <output ref={clock} aria-live="off">0:00 / 0:{duration}</output>
            <button aria-label={t("Exit fly-by","退出飞览")} onClick={()=>api.current?.tour(null,false)}><X size={18}/></button>
          </div>}
          {painted && <div className="study-paper" aria-hidden="true" />}
          <div className="study-stamp">
            虹<br />桥<span>小景</span>
          </div>
          <div className="study-badge">
            <Rotate3D size={13} />
            {t("TURN ±85° · TILT 8–80°", "转向 ±85° · 俯视 8–80°")}
          </div>
          {!ready && !error && (
            <div className="study-loading">
              {t("Unfolding the landscape…", "展开小景…")}
            </div>
          )}
          {error && (
            <div className="study-loading">
              {t(
                "This browser could not open the 3D view.",
                "此浏览器暂时无法显示立体小景。",
              )}{" "}
              <a href={import.meta.env.BASE_URL}>{t("Try again", "重试")}</a>
            </div>
          )}
          <div className="study-gesture">
            <Move size={13} />
            {t(
              "Drag to turn & tilt · Z slider to roll · Wheel to zoom",
              "拖动旋转与俯仰 · Z 轴倾转 · 滚轮缩放",
            )}
          </div>
        </div>
        <aside id="settings" hidden aria-label={t("Customize","自定义")}>
                  <div className="gallery-zoom">
            <button
              className="study-play"
              disabled={!ready}
              aria-pressed={paused}
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
              {paused
                ? t("Resume life", "继续生息")
                : t("Pause life", "暂停生息")}
            </button>
            <button
              aria-label={t("Zoom in", "放大")}
              disabled={!ready}
              onClick={() => api.current?.zoom(1.2)}
            >
              <Plus size={17} />
            </button>
            <button
              aria-label={t("Zoom out", "缩小")}
              disabled={!ready}
              onClick={() => api.current?.zoom(1 / 1.2)}
            >
              <Minus size={17} />
            </button>
            <button
              aria-label={t("Reset view", "重置视角")}
              disabled={!ready}
              onClick={() => {
                api.current?.reset();
                setAngle(DEFAULT_VIEW_ANGLE);
              }}
            >
              <RotateCcw size={16} />
            </button>
          </div>

        <div className="gallery-extras">
          <button onClick={()=>{setOriginalOpen(true);originalDialog.current?.showModal()}}>
            {t("Reference crop","对照原作")}
          </button>
          <button onClick={()=>setLang(lang==="en"?"zh":"en")} aria-label="Switch language / 切换语言">
            {lang==="en"?"中文":"English"}
          </button>
        </div>
        <section
          className="study-controls"
          aria-label={t("Camera views", "相机视角")}
        >
          <div>
            <span className="study-label">{t("THE CAMERA", "观看角度")}</span>
            <p>
              {t(
                "Turn gently. Stay within the scroll.",
                "轻转视角，不离画意。",
              )}
            </p>
          </div>
          <div className="study-views">
            {[-75, 0, 75].map((a) => (
              <button
                key={a}
                aria-pressed={angle === a}
                disabled={!ready}
                onClick={() => {
                  api.current?.view(a);
                  setAngle(a);
                }}
              >
                {a === 0
                  ? t("Scroll view", "画卷视角")
                  : a < 0
                    ? t("Left −75°", "左侧 −75°")
                    : t("Right +75°", "右侧 +75°")}
              </button>
            ))}
          </div>
        </section>
        <section
          className="rotation-controls"
          aria-label={t("Three-axis rotation", "三轴旋转")}
        >
          {[
            { key: "yaw", label: t("Turn · Y", "转向 · Y"), value: angle, min: Math.min(angle,-CAMERA_LIMITS.yaw), max: Math.max(angle,CAMERA_LIMITS.yaw) },
            { key: "pitch", label: t("Tilt · X", "俯仰 · X"), value: pitch, min: CAMERA_LIMITS.pitchMin, max: CAMERA_LIMITS.pitchMax },
            { key: "roll", label: t("Roll · Z", "倾转 · Z"), value: roll, min: -CAMERA_LIMITS.roll, max: CAMERA_LIMITS.roll },
          ].map(({ key, label, value, min, max }) => (
            <label className="angle-control" key={key}>
              <span>
                {label}
                <output>
                  {value > 0 ? "+" : ""}
                  {value}°
                </output>
              </span>
              <input
                type="range"
                min={min}
                max={max}
                step="1"
                value={value}
                disabled={!ready}
                aria-label={label}
                onChange={(e) => {
                  const degrees = Number(e.target.value);
                  if (key === "roll") {
                    setRoll(degrees);
                    api.current?.roll(degrees);
                  } else if (key === "pitch") api.current?.view(angle, degrees);
                  else api.current?.view(degrees, pitch);
                }}
              />
              <span className="angle-extents">
                <span>{min}°</span>
                <span>+{max}°</span>
              </span>
            </label>
          ))}
        </section>
        <section
          className="painting-controls"
          aria-label={t("Painting controls", "绘画设置")}
        >
          <label className="palette-control">
            <span>{t('Art style','画风')}</span>
            <select aria-label={t('Art style','画风')} value={artStyle} disabled={!ready}
              onChange={e=>{selectColors(e.target.value as ArtStyleId,palette)}}>
              {ART_STYLE_LIST.map(s=>(
                <option key={s.id} value={s.id}>{t(`${s.zh} · ${s.en}`, `${s.zh} · ${s.subtitleZh}`)}</option>
              ))}
            </select>
          </label>
          <label className="palette-control">
            <span>{t('Color palette','设色')}</span>
            <select aria-label={t('Color palette','设色')} value={palette} disabled={!ready}
              onChange={e=>{selectColors(artStyle,e.target.value as ScenePalette)}}>
              <option value="silk">{t('Original silk','原作绢色')}</option>
              <option value="indigo-amber">{t('River & ochre','碧水赭彩')}</option>
            </select>
          </label>
          <label className="angle-control softness-control">
            <span>
              {t("Ink softness", "墨色晕染")} <output>{softness}%</output>
            </span>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={softness}
              disabled={!ready || !painted}
              aria-label={t("Ink softness", "墨色晕染")}
              onChange={(e) => {
                const value = Number(e.target.value);
                setSoftness(value);
                api.current?.softness(value / 100);
              }}
            />
            <span className="angle-extents">
              <span>{t("Crisp", "清晰")}</span>
              <span>{t("Diffuse", "晕开")}</span>
            </span>
          </label>
          <div
            className="paint-switch"
            role="group"
            aria-label={t("Rendering style", "渲染风格")}
          >
            {[true, false].map((value) => (
              <button
                key={String(value)}
                disabled={!ready}
                aria-pressed={painted === value}
                onClick={() => {
                  setPainted(value);
                  api.current?.painting(value);
                }}
              >
                {value
                  ? t("Ink & wash", "水墨淡彩")
                  : t("Plain model", "素模对比")}
              </button>
            ))}
          </div>
        </section>
        <footer className="study-notes">
          <p>
            <strong>
              {t("Explore from three angles.", "从三轴细看画卷。")}
            </strong>{" "}
            {t(
              "Turn up to 85° each way, view from 8° to 80° above the river, and roll up to 45°. Right-drag to pan; reset to return to the original composition.",
              "转向可调至正负85°，俯视高度8°至80°，倾转正负45°。右键拖动平移，重置可返回初始构图。",
            )}
          </p>
          <p>
            {t(
              "A modeled study of the selected passage: broad roofs, working boats, and small figures in yellowed-silk ink. Interpretive, not a traced replica.",
              "选段立体习作：宽阔屋顶、行舟与小人物，施以旧绢墨色。取意原作，并非逐笔复刻。",
            )}
          </p>
          <p><a href="./figure-study.html">{t("Look closely at the people →", "放大细看人物 →")}</a></p>
        </footer>
        </aside>
        <dialog
          ref={originalDialog}
          className="original-scroll-dialog"
          onClose={() => setOriginalOpen(false)}
        >
          <header>
            <h2>
              {t("Your selected passage · 2D reference", "所选画段 · 二维对照")}
            </h2>
            <button autoFocus onClick={() => originalDialog.current?.close()}>
              {t("Close", "关闭")}
            </button>
          </header>
          <p>
            {t(
              "This reproduction preserves the painting’s own perspective. Swipe horizontally or use the arrows to explore.",
              "此复制图保留原作自身的绘画视角。横向滑动或使用箭头游览。",
            )}
          </p>
          <label>{t("Reference passage", "对照画段")} {" "}
            <select aria-label={t("Reference passage", "对照画段")} value={referenceArea} onChange={e=>setReferenceArea(e.target.value as "bridge"|"bend"|"crossroads"|"gate")}>
              <option value="bridge">{t("Rainbow Bridge", "虹桥")}</option>
              <option value="bend">{t("River bend and landings", "河湾与码头")}</option>
              <option value="gate">{t("City gate and moat","城楼与濠桥")}</option>
              <option value="crossroads">{t("Western crossroads", "西街十字路口")}</option>
            </select>
          </label>
          <div ref={originalStrip} className="original-strip">
            {originalOpen && referenceArea==="gate" && <div className="gate-strip">
              <img src={import.meta.env.BASE_URL+"reference/original-scroll.webp"} alt={t("Gate tower, moat and carts in the original scroll","原作中的城楼、濠桥与车马")}/>
            </div>}
            {originalOpen && referenceArea!=="gate" && (
              <img
                src={`${import.meta.env.BASE_URL}reference/${referenceArea==="crossroads"?"chicago-crossroads.png":referenceArea==="bend"?"chicago-river-bend.png":"chicago-rainbow-bridge.png"}`}
                alt={t(
                  referenceArea==="crossroads"?"Supplied western crossroads and joined house wings":referenceArea==="bend"?"Selected river bend and cargo landings":"Selected Rainbow Bridge and riverbank passage",
                  "所选虹桥与河岸画段",
                )}
              />
            )}
          </div>
          <footer>
            <button
              aria-label={t("Original left", "原作向左")}
              onClick={() =>
                originalStrip.current?.scrollBy({
                  left: -600,
                  behavior: "smooth",
                })
              }
            >
              ←
            </button>
            <a
              href="https://commons.wikimedia.org/wiki/File:Alongtheriver_QingMing.jpg"
              target="_blank"
              rel="noreferrer"
            >
              {t(
                "Zhang Zeduan · Palace Museum · public-domain reproduction",
                "张择端 · 故宫博物院藏 · 公版复制图",
              )}
            </a>
            <button
              aria-label={t("Original right", "原作向右")}
              onClick={() =>
                originalStrip.current?.scrollBy({
                  left: 600,
                  behavior: "smooth",
                })
              }
            >
              →
            </button>
          </footer>
        </dialog>
      </main>
    </div>
  );
}
