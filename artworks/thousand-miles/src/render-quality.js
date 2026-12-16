// The canvas still fills the viewport in CSS. Only its backing buffer changes.
// Camera extent is the half-height (in world units) at the point of interest.
export function projectionExtent(distance,fov){
 return Math.max(0,distance)*Math.tan(fov*Math.PI/360);
}

// Hysteresis keeps zooming around a tier boundary from reallocating targets.
export function chooseDistanceTier(extent,previous){
 if(previous==='near'&&extent<=36)return 'near';
 if(previous==='middle'&&extent>=28&&extent<=88)return 'middle';
 if(previous==='far'&&extent>=72)return 'far';
 return extent<=32?'near':extent<=80?'middle':'far';
}

// Landscape and portrait share the same pixel/edge budgets. Explicit
// Detail and capture calls bypass automatic distance and motion scaling.
const budgets={
 near:{still:[1600,900,1.25],moving:[1152,648,.85],fast:[960,540,.75]},
 middle:{still:[1280,720,1],moving:[960,540,.75],fast:[864,486,.65]},
 far:{still:[960,540,.80],moving:[768,432,.65],fast:[768,432,.65]}
};
function fitRatio(width,height,pixelRatio,long,short,dpr){
 return Math.max(1/Math.min(width,height),Math.min(Math.max(pixelRatio,.5),dpr,long/Math.max(width,height),short/Math.min(width,height)));
}
export function chooseRenderSize(width,height,{pixelRatio=1,mode='auto',moving=false,exact=false,tier='near'}={}){
 width=Math.max(1,width);height=Math.max(1,height);
 const detailedRatio=fitRatio(width,height,pixelRatio,2560,1440,1.5);
 const full=exact||mode==='detail';
 const budget=budgets[tier]??budgets.near;
 const ratio=exact?1:full?detailedRatio:fitRatio(width,height,pixelRatio,...budget[mode==='fast'?'fast':moving?'moving':'still']);
 const w=Math.max(1,Math.floor(width*ratio)),h=Math.max(1,Math.floor(height*ratio));
 // The normal/depth pass is sampled for contours, not displayed as a color
 // image. Avoid costly MSAA resolves there during interactive rendering.
 const samples=full?(w*h>1000000?2:4):(!moving&&mode==='auto'&&tier==='near'?2:0);
 const fps=exact?60:mode==='detail'?30:moving?30:mode==='fast'?20:({near:30,middle:24,far:15}[tier]??30);
 return{width:w,height:h,ratio,tier,preview:!full&&(mode==='fast'||moving||tier==='far'),
  samples,normalSamples:full?samples:0,fps,
  referenceWidth:exact?w:Math.max(1,Math.floor(width*detailedRatio)),referenceHeight:exact?h:Math.max(1,Math.floor(height*detailedRatio))};
}

export function createRenderQuality(renderer,{capture=false,pixelRatio=1,width=innerWidth,height=innerHeight,onRefine=()=>{},initialExtent=Infinity}={}){
 let mode='auto',moving=false,exact=capture,timer=null,size,tier=chooseDistanceTier(initialExtent);
 function cancel(){clearTimeout(timer);timer=null;}
 function updateTier(extent){if(extent!==undefined)tier=chooseDistanceTier(extent,tier);}
 function apply(){
  const next=chooseRenderSize(width,height,{pixelRatio,mode,moving,exact,tier});
  // setDrawingBufferSize sets width, height and DPR in one allocation.
  if(!size||size.ratio!==next.ratio||size.logicalWidth!==width||size.logicalHeight!==height||
    renderer.domElement.width!==next.width||renderer.domElement.height!==next.height)
   renderer.setDrawingBufferSize(width,height,next.ratio);
  size={...next,logicalWidth:width,logicalHeight:height};
  return size;
 }
 function refine(){cancel();moving=false;apply();onRefine();}
 apply();
 return{
  resize(w,h,{exact:fixed=capture,extent}={}){cancel();width=w;height=h;exact=fixed;moving=false;updateTier(extent);return apply();},
  cameraMoved(continuous=false,extent){
   updateTier(extent);
   if(capture||exact||mode==='detail'){apply();return;}
   cancel();moving=true;apply();
   if(!continuous)timer=setTimeout(refine,350);
  },
  settle(extent){cancel();moving=false;updateTier(extent);return apply();},
  setMode(next){if(!['auto','fast','detail'].includes(next))throw Error('Unknown render quality');cancel();mode=next;moving=false;return apply();},
  snapshot(){return{mode,moving,exact,width,height,tier};},
  restore(state){cancel();({mode,moving,exact,width,height,tier}=state);apply();if(moving&&!capture&&!exact&&mode!=='detail')timer=setTimeout(refine,350);},
  metadata(){return{mode,moving,exact,...size};},
  dispose:cancel
 };
}
