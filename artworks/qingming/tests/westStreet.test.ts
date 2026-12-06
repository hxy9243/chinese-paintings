import {expect,it} from "vitest";
import {HALLS} from "../src/passageLayout";
import {CROSSROADS_ROUTES,CROSSROADS_PEOPLE,CROSSROADS_CARTS} from "../src/crossroads";
import {roofClear} from "../src/passageSpace";

it("forms an open diagonal crossroads street between flanking shops and angled foreground roofs",()=>{
  const west=[34,33].map(i=>HALLS[i]);
  const east=[31,23,7].map(i=>HALLS[i]);
  // Upper-west shops face east-southeast onto the diagonal street; east shops face west with backs to the river bend.
  for(const h of west)expect(-Math.sin(h.angle)).toBeGreaterThan(.85);
  for(const h of east)expect(-Math.sin(h.angle)).toBeLessThan(-.75);
  // Every sampled point along the diagonal street stays clear of flanking walls and eaves.
  const route=CROSSROADS_ROUTES[1];
  for(let i=1;i<route.length;i++)for(let t=0;t<=1;t+=.1){
    const p={s:route[i-1][0]+(route[i][0]-route[i-1][0])*t,d:route[i-1][1]+(route[i][1]-route[i-1][1])*t};
    expect(roofClear(p,.45),`diagonal street ${p.s},${p.d}`).toBe(true);
  }
  expect(route.at(-1)![1]).toBeGreaterThan(25);
  // Foreground SW/SE crossroads roofs frame the diagonal ox-cart street cleanly.
  for(const i of [19,10,30])expect(Math.abs(HALLS[i].angle)).toBeLessThan(.6);
});

it("keeps crossroads residents clear of the complete ox-cart footprints",()=>{
  for(const [s,d,angle]of CROSSROADS_CARTS)
    for(const p of CROSSROADS_PEOPLE){
      const ds=p.s-s,dd=p.d-d,u=ds*Math.cos(angle)+dd*Math.sin(angle),v=-ds*Math.sin(angle)+dd*Math.cos(angle);
      expect(Math.abs(u)>2.1||Math.abs(v)>.97,`resident ${p.s},${p.d} beside cart ${s},${d}`).toBe(true);
    }
});
