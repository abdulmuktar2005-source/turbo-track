import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, buildTrack, sample, project, wrap, clamp } from '../src/track.js';
import { createRace, advanceRace, standings, trackProgress } from '../src/race.js';

const idle={gas:false,brake:false,steer:0,drift:false};
const tick=1/120;

function cross(race,car,index,time,backward=false) {
  const gate=race.track.gates[index];
  const points=[-3,3].map(offset=>({x:gate.x+gate.tx*offset,y:gate.y+gate.ty*offset}));
  if (backward) points.reverse();
  trackProgress(race,car,...points,time);
}

test('only ordered, forward gates complete a lap',()=>{
  const race=createRace(buildTrack(TRACKS[0]));
  const [car]=race.cars;
  cross(race,car,0,1,true);
  assert.equal(car.started,false);
  cross(race,car,0,2);
  assert.equal(car.started,true);
  cross(race,car,2,5);
  cross(race,car,0,7);
  assert.equal(car.nextGate,1);
  assert.equal(car.laps,0);
  for (let lap=0;lap<3;lap++) {
    for (let gate=1;gate<9;gate++) cross(race,car,gate,10+lap*20+gate);
    cross(race,car,0,30+lap*20,true);
    assert.equal(car.laps,lap);
    cross(race,car,0,30+lap*20);
  }
  assert.equal(car.laps,3);
  assert(car.finish>69);
  assert(Math.abs(car.bestLap-20)<.001);
});

test('braking, reverse, boost expiry and car contact use race physics',()=>{
  const race=createRace(buildTrack(TRACKS[0]));
  race.time=0;
  const [car,rival]=race.cars;
  for (const opponent of race.cars.slice(1)) opponent.finish=0;
  const start=sample(race.track,175);
  Object.assign(car,start,{angle:Math.atan2(start.ty,start.tx)});
  for (let i=0;i<75;i++) advanceRace(race,{...idle,gas:true},tick);
  assert(Math.hypot(car.vx,car.vy)>120);
  for (let i=0;i<85;i++) advanceRace(race,{...idle,brake:true},tick);
  assert(car.vx*Math.cos(car.angle)+car.vy*Math.sin(car.angle)<0);
  const pad=race.track.pads[0];
  Object.assign(car,pad,{angle:Math.atan2(pad.ty,pad.tx),vx:pad.tx*100,vy:pad.ty*100});
  advanceRace(race,idle,tick);
  assert(car.boost>1.6);
  assert(race.events.some(event=>event.type==='boost' && event.car===car));
  const point=sample(race.track,260);
  Object.assign(car,point,{vx:0,vy:0});
  for(let i=0;i<210;i++) advanceRace(race,idle,tick);
  assert.equal(car.boost,0);
  Object.assign(car,point,{angle:Math.atan2(point.ty,point.tx),vx:point.tx*180,vy:point.ty*180,contact:0});
  Object.assign(rival,{finish:null,x:point.x+point.tx*18,y:point.y+point.ty*18,vx:0,vy:0,contact:0});
  advanceRace(race,idle,tick);
  assert(race.events.some(event=>event.type==='impact' && event.car===car));
  assert(Math.hypot(rival.x-car.x,rival.y-car.y)>27);
});

function driver(track,car) {
  const now=project(track,car.x,car.y);
  const speed=Math.hypot(car.vx,car.vy);
  const aim=sample(track,now.s+49+speed*.16,-4);
  const angle=(a,b)=>wrap(a-b+Math.PI,2*Math.PI)-Math.PI;
  const turn=angle(Math.atan2(aim.y-car.y,aim.x-car.x),car.angle);
  const bend=Math.abs(angle(Math.atan2(aim.ty,aim.tx),Math.atan2(now.ty,now.tx)));
  const targetSpeed=Math.max(105,304-bend*156-Math.abs(turn)*94);
  return {...idle,gas:speed<targetSpeed,brake:speed>targetSpeed+22,steer:clamp(turn*3,-1,1)};
}

for (const spec of TRACKS) {
  test(`${spec.name} completes with player controls and three live opponents`,()=>{
    const track=buildTrack(spec);
    const race=createRace(track);
    for (let i=0;i<7200 && race.finished<4;i++) {
      advanceRace(race,driver(track,race.cars[0]),1/60);
      race.events.length=0;
    }
    const sorted=standings(race);
    assert.deepEqual(sorted.map(car=>car.laps),[3,3,3,3]);
    assert.deepEqual(sorted.map(car=>car.place),[1,2,3,4]);
    assert(sorted.every(car=>car.bestLap>8 && car.finish<117));
    assert(sorted.every((car,i)=>i===0 || car.finish>=sorted[i-1].finish));
    assert(race.cars[0].place<=3);
  });
}
