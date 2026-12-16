import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chooseRenderSize,chooseDistanceTier,projectionExtent,createRenderQuality} from '../src/render-quality.js';

const pixelCount=s=>s.width*s.height;
const oldAuto=(w,h,dpr)=>Math.min(Math.max(dpr,.5),1.5,Math.sqrt(2560*1440/(w*h)));
const mockRenderer=()=>({
 domElement:{width:0,height:0},allocations:0,
 setDrawingBufferSize(w,h,ratio){
  this.allocations++;
  this.domElement.width=Math.floor(w*ratio);
  this.domElement.height=Math.floor(h*ratio);
 }
});

test('camera distance and field of view select near, middle and wide tiers',()=>{
 assert.equal(chooseDistanceTier(projectionExtent(24,46)),'near');
 assert.equal(chooseDistanceTier(projectionExtent(123,43)),'middle');
 assert.equal(chooseDistanceTier(projectionExtent(326,44)),'far');
 assert.equal(chooseDistanceTier(projectionExtent(180,15)),'near');
 assert.equal(chooseDistanceTier(34,'near'),'near');
 assert.equal(chooseDistanceTier(34,'middle'),'middle');
 assert.equal(chooseDistanceTier(75,'far'),'far');
 assert.equal(chooseDistanceTier(75,'middle'),'middle');
 assert.equal(chooseDistanceTier(90,'middle'),'far');
});

test('panoramas are smaller even at rest; moving previews stay smaller still',()=>{
 const at=tier=>chooseRenderSize(1920,1080,{pixelRatio:2,tier});
 const near=at('near'),middle=at('middle'),far=at('far');
 assert.deepEqual([near.width,near.height],[1600,900]);
 assert.deepEqual([middle.width,middle.height],[1280,720]);
 assert.deepEqual([far.width,far.height],[960,540]);
 assert.deepEqual([far.samples,far.normalSamples,far.fps],[0,0,15]);
 assert.deepEqual([near.samples,near.normalSamples,near.fps],[2,0,30]);
 const moving=chooseRenderSize(1920,1080,{pixelRatio:2,tier:'far',moving:true});
 assert.deepEqual([moving.width,moving.height],[768,432]);
 assert(pixelCount(moving)<pixelCount(far));
 const r=oldAuto(1920,1080,2);
 assert(pixelCount(far)<Math.floor(1920*r)*Math.floor(1080*r)*.15);
});

test('portrait, ultrawide and high-DPR canvases respect the caps and aspect',()=>{
 for(const [w,h] of [[390,844],[844,390],[1363,936],[3440,1440],[7680,4320]]){
  const s=chooseRenderSize(w,h,{pixelRatio:3,tier:'far'});
  assert(Math.max(s.width,s.height)<=960&&Math.min(s.width,s.height)<=540);
  assert(Math.abs(s.width-w*s.ratio)<1&&Math.abs(s.height-h*s.ratio)<1);
  assert(pixelCount(s)<=960*540);
 }
 const tiny=chooseRenderSize(1,1,{tier:'far'});
 assert(tiny.width>=1&&tiny.height>=1);
});

test('manual Detail and exact exports bypass tier and movement limits',()=>{
 const detail=chooseRenderSize(1920,1080,{pixelRatio:2,mode:'detail',moving:true,tier:'far'});
 assert.deepEqual([detail.width,detail.height],[2560,1440]);
 const exact=chooseRenderSize(3840,2160,{pixelRatio:3,mode:'fast',moving:true,tier:'far',exact:true});
 assert.deepEqual([exact.width,exact.height,exact.referenceWidth,exact.referenceHeight],[3840,2160,3840,2160]);
 assert.equal(exact.preview,false);
 assert(detail.normalSamples>0&&exact.normalSamples>0);
});

test('quality changes allocate once, keep distance after refinement, and restore after export',async()=>{
 const renderer=mockRenderer();let refinements=0;
 const q=createRenderQuality(renderer,{width:1920,height:1080,pixelRatio:2,onRefine:()=>refinements++});
 assert.equal(q.metadata().tier,'far');
 assert.equal(renderer.allocations,1);
 q.settle(120);q.cameraMoved(false,120);q.cameraMoved(false,121);
 assert.equal(renderer.allocations,2);
 assert.equal(q.metadata().width,768);
 await new Promise(resolve=>setTimeout(resolve,400));
 assert.equal(refinements,1);
 assert.equal(q.metadata().width,960);
 assert.equal(renderer.allocations,3);
 q.cameraMoved(true,15);
 assert.equal(q.metadata().tier,'near');
 q.settle(15);
 assert.equal(q.metadata().width,1600);
 const saved=q.snapshot();
 q.resize(3840,2160,{exact:true});
 assert.equal(renderer.domElement.width,3840);
 q.restore(saved);
 assert.equal(renderer.domElement.width,1600);
 assert.deepEqual(q.snapshot(),saved);
 q.setMode('fast');q.settle(120);
 assert.equal(q.metadata().width,768);
 q.setMode('detail');
 assert.equal(q.metadata().width,2560);
 q.dispose();
});

test('paper reference remains anchored across quality tiers and resizes',()=>{
 const q=createRenderQuality(mockRenderer(),{width:1600,height:900,pixelRatio:2});
 const original=q.metadata();
 q.cameraMoved(true,16);q.settle(16);
 assert.equal(q.metadata().referenceWidth,original.referenceWidth);
 q.resize(800,1000,{extent:100});
 assert.equal(q.metadata().logicalWidth,800);
 assert.equal(q.metadata().logicalHeight,1000);
 assert(q.metadata().height<=960);
 q.dispose();
});
