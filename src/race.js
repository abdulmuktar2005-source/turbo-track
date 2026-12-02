import { LAPS, clamp, wrap, sample, project, crossesGate } from './track.js';

export const DRIVERS = [
  {name:'You', color:'#b8fb64', texture:'player', pace:309, lane:0},
  {name:'Mara', color:'#ff716d', texture:'red', pace:266, lane:-23},
  {name:'Ivo', color:'#69d7ff', texture:'blue', pace:255, lane:22},
  {name:'Sol', color:'#ffd071', texture:'yellow', pace:244, lane:0}
];
const BODY = 14;
const FIXED = 1/120;
const dot = (x,y,point)=>(x-point.x)*point.tx+(y-point.y)*point.ty;
const angleDifference = (a,b)=>wrap(a-b+Math.PI,2*Math.PI)-Math.PI;

export function createRace(track) {
  const cars=DRIVERS.map((driver,i)=>{
    const origin=sample(track,-42-36*Math.floor(i/2),i%2 ? 24 : -24);
    return {
      ...driver,id:i,x:origin.x,y:origin.y,angle:Math.atan2(origin.ty,origin.tx),
      vx:0,vy:0,nextGate:0,started:false,laps:0,lapStart:null,bestLap:null,
      finish:null,place:null,boost:0,pad:-1,progress:-42-36*Math.floor(i/2),
      contact:0,fx:0,stuck:0,drifting:false
    };
  });
  return {track,cars,time:-3,accumulator:0,finished:0,events:[]};
}

export function trackProgress(race,car,before,after,elapsed) {
  const {track}=race;
  const gate=track.gates[car.nextGate];
  if (!crossesGate(before,after,gate,track.halfWidth)) return;
  const a=dot(before.x,before.y,gate);
  const b=dot(after.x,after.y,gate);
  const timestamp=elapsed-FIXED+FIXED*(-a/(b-a));
  if (car.nextGate===0) {
    if (car.started) {
      const lap=timestamp-car.lapStart;
      car.bestLap=car.bestLap===null ? lap : Math.min(lap,car.bestLap);
      car.laps++;
      race.events.push({type:'lap',car});
      if (car.laps===LAPS) {
        car.finish=timestamp;
        race.events.push({type:'finish',car});
      }
    } else car.started=true;
    car.lapStart=timestamp;
  }
  car.nextGate=(car.nextGate+1)%track.gates.length;
}

function aiInput(race,car) {
  const {track}=race;
  const now=project(track,car.x,car.y);
  const speed=Math.hypot(car.vx,car.vy);
  const lead=48+speed*.18;
  let lane=car.lane+Math.sin(now.s*.006+car.id)*9;
  for (const hazard of track.obstacles) {
    if (wrap(hazard.s-now.s,track.length)>115) continue;
    const middle=sample(track,hazard.s);
    const side=(hazard.x-middle.x)*-middle.ty+(hazard.y-middle.y)*middle.tx;
    lane=side<0 ? 19 : -19;
  }
  const aim=sample(track,now.s+lead,lane);
  const heading=Math.atan2(aim.y-car.y,aim.x-car.x);
  const turn=angleDifference(heading,car.angle);
  const bend=Math.abs(angleDifference(Math.atan2(aim.ty,aim.tx),Math.atan2(now.ty,now.tx)));
  const targetSpeed=Math.max(110,car.pace-bend*122-Math.abs(turn)*80);
  if (speed<30 && Math.abs(turn)>1.05) car.stuck+=FIXED;
  else car.stuck=Math.max(0,car.stuck-FIXED*2);
  if (car.stuck>1.1) {
    const recovery=sample(track,now.s,0);
    car.x=recovery.x;
    car.y=recovery.y;
    car.angle=Math.atan2(recovery.ty,recovery.tx);
    car.vx=car.vy=car.stuck=0;
  }
  return {steer:clamp(turn*2.75,-1,1), gas:speed<targetSpeed, brake:speed>targetSpeed+27, drift:false};
}

function drive(car,input,dt) {
  const fx=Math.cos(car.angle);
  const fy=Math.sin(car.angle);
  let forward=car.vx*fx+car.vy*fy;
  let side=-car.vx*fy+car.vy*fx;
  const boost=car.boost>0;
  const limit=car.pace+(boost ? 132 : 0);
  if (input.gas) forward+=((boost ? 535 : 316)-Math.max(0,forward)*.34)*dt;
  else if (input.brake) {
    forward-= (forward>10 ? 520 : 205)*dt;
    forward=Math.max(-115,forward);
  } else forward*=Math.exp(-1.45*dt);
  if (car.id && input.brake) forward=Math.max(0,forward);
  if (forward>limit) forward=Math.max(limit,forward-290*dt);
  const steering=clamp(Math.abs(forward)/58,0,1)*(3.28-Math.min(Math.abs(forward)/355,1)*.97);
  car.drifting=input.drift && Math.abs(forward)>70;
  if (car.drifting) forward*=Math.exp(-1.28*dt);
  const rotation=input.steer*steering*(car.drifting?1.32:1)*Math.sign(forward)*dt;
  car.angle+=rotation;
  const grip=Math.exp(-(car.drifting ? 2.5 : 14)*dt);
  const slide=(side*Math.cos(rotation)-forward*Math.sin(rotation))*grip;
  forward=forward*Math.cos(rotation)+side*Math.sin(rotation);
  side=slide;
  const nx=Math.cos(car.angle);
  const ny=Math.sin(car.angle);
  car.vx=forward*nx-side*ny;
  car.vy=forward*ny+side*nx;
  car.x+=car.vx*dt;
  car.y+=car.vy*dt;
}

function impact(race,car,force) {
  if (car.contact>0 || force<24) return;
  car.contact=.24;
  race.events.push({type:'impact',car,force});
}
function contain(race,car) {
  const {track}=race;
  const center=project(track,car.x,car.y);
  const limit=track.halfWidth-BODY;
  if (center.distance<=limit) return;
  const nx=(car.x-center.x)/center.distance;
  const ny=(car.y-center.y)/center.distance;
  car.x=center.x+nx*limit;
  car.y=center.y+ny*limit;
  const outward=car.vx*nx+car.vy*ny;
  if (outward>0) {
    car.vx=(car.vx-outward*nx*1.22)*.82;
    car.vy=(car.vy-outward*ny*1.22)*.82;
    impact(race,car,outward);
  }
}

function obstacles(race,car) {
  for (const object of race.track.obstacles) {
    const x=car.x-object.x;
    const y=car.y-object.y;
    const distance=Math.hypot(x,y);
    if (distance>=26) continue;
    const nx=distance ? x/distance : 1;
    const ny=distance ? y/distance : 0;
    car.x=object.x+nx*26;
    car.y=object.y+ny*26;
    const v=car.vx*nx+car.vy*ny;
    if (v>=0) continue;
    car.vx=(car.vx-1.4*v*nx)*.67;
    car.vy=(car.vy-1.4*v*ny)*.67;
    impact(race,car,-v);
  }
}

function resolveCars(race) {
  const {cars}=race;
  for (let i=0;i<cars.length;i++) for (let j=i+1;j<cars.length;j++) {
    const [a,b]=[cars[i],cars[j]];
    if (a.finish!==null || b.finish!==null) continue;
    const x=b.x-a.x;
    const y=b.y-a.y;
    const distance=Math.hypot(x,y);
    if (distance>=BODY*2) continue;
    const nx=distance ? x/distance : 1;
    const ny=distance ? y/distance : 0;
    const push=(BODY*2-distance)*.5;
    a.x-=nx*push;
    a.y-=ny*push;
    b.x+=nx*push;
    b.y+=ny*push;
    const speed=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
    if (speed<=0) continue;
    const impulse=speed*.62;
    a.vx-=nx*impulse;
    a.vy-=ny*impulse;
    b.vx+=nx*impulse;
    b.vy+=ny*impulse;
    impact(race,a,speed);
    impact(race,b,speed);
  }
}

function updateProgress(race,car,before) {
  const {track}=race;
  trackProgress(race,car,before,car,race.time);
  if (car.finish!==null) {
    car.progress=track.length*LAPS;
    return;
  }
  const position=project(track,car.x,car.y).s;
  if (!car.started) {
    car.progress=-wrap(track.length-position,track.length);
    return;
  }
  const span=track.length/track.gates.length;
  const previous=(car.nextGate+track.gates.length-1)%track.gates.length;
  const low=previous*span;
  const relative=wrap(position-low+track.length/2,track.length)-track.length/2;
  car.progress=car.laps*track.length+low+clamp(relative,-span,span);
}

function step(race,input) {
  race.time+=FIXED;
  if (race.time<0) return;
  const snapshots=[];
  for (const car of race.cars) {
    if (car.finish!==null) continue;
    const controls=car.id ? aiInput(race,car) : input;
    snapshots.push([car,{x:car.x,y:car.y}]);
    car.contact=Math.max(0,car.contact-FIXED);
    car.boost=Math.max(0,car.boost-FIXED);
    drive(car,controls,FIXED);
    obstacles(race,car);
    contain(race,car);
    const pad=race.track.pads.findIndex(p=>Math.abs(dot(car.x,car.y,p))<25 &&
      Math.abs((car.y-p.y)*p.tx-(car.x-p.x)*p.ty)<21);
    if (pad>=0 && car.pad!==pad && car.vx*race.track.pads[pad].tx+car.vy*race.track.pads[pad].ty>40) {
      car.boost=1.65;
      race.events.push({type:'boost',car});
    }
    car.pad=pad;
  }
  resolveCars(race);
  for (const [car,before] of snapshots) {
    contain(race,car);
    updateProgress(race,car,before);
  }
  const finishers=race.cars.filter(car=>car.finish!==null && car.place===null).sort((a,b)=>a.finish-b.finish);
  for (const car of finishers) car.place=++race.finished;
}

export function advanceRace(race,input,seconds) {
  race.accumulator+=Math.min(seconds,.15);
  while (race.accumulator>=FIXED) {
    race.accumulator-=FIXED;
    step(race,input);
  }
}
export const standings = race=>race.cars.slice().sort((a,b)=>
  (a.place??Infinity)-(b.place??Infinity) || b.progress-a.progress || a.id-b.id);

