import {it,expect} from 'vitest';
import {flybyPose,tourDuration} from '../src/flyby';
it('visits the market, bridge landing and low upstream view before revealing the whole district',()=>{
  expect(flybyPose(0,16/9).s).toBe(-37.8);
  expect(flybyPose(5,16/9).yaw).toBe(35);
  expect(flybyPose(11,16/9).yaw).toBe(-79);
  for(const aspect of [0.49,1,16/9,2.5]){
    let width=0;
    for(let f=18*24;f<=tourDuration*24;f++){
      const p=flybyPose(f/24,aspect);
      expect(p.width).toBeGreaterThanOrEqual(width-1e-7);
      width=p.width;
    }
    expect(width).toBeGreaterThanOrEqual(113.49);
    expect(flybyPose(34,aspect)).toEqual(flybyPose(39,aspect));
    expect(flybyPose(39,aspect)).toMatchObject({yaw:30,elevation:30,s:-10});
  }
});
