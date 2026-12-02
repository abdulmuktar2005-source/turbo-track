export const WORLD = { width: 1760, height: 1220 };
export const LAPS = 3;
export const TRACKS = [
  {
    id:'green', name:'Green Circuit', difficulty:'Rookie', terrain:'grass',
    description:'Wide straights and sweeping bends through the park.',
    accent:'#b8fb64', ground:'#284c36', road:'#474e53',
    halfWidth:88, points:[[480,925],[1040,1000],[1430,850],[1510,530],[1300,270],[900,230],[540,240],[265,480],[265,780]],
    hazards:[[.27,-54],[.75,59]], boosts:[[.13,16],[.64,-26]]
  },
  {
    id:'desert', name:'Desert Dash', difficulty:'Sport', terrain:'sand',
    description:'Thread the canyon through tighter bends and roadside barrels.',
    accent:'#ffb15e', ground:'#915b3a', road:'#4b4446',
    halfWidth:76, points:[[495,982],[990,1005],[1430,870],[1500,635],[1340,455],[1490,290],[1180,195],[840,220],[675,465],[410,390],[255,580],[265,855]],
    hazards:[[.17,-42],[.38,48],[.61,-49],[.84,36]], boosts:[[.08,15],[.55,-20]]
  },
  {
    id:'neon', name:'Neon Speedway', difficulty:'Expert', terrain:'grass',
    description:'Link sharp corners and chain boost pads under the lights.',
    accent:'#71ecff', ground:'#202941', road:'#34364f',
    halfWidth:72, points:[[480,991],[990,1015],[1410,875],[1460,670],[1145,625],[1110,440],[1490,380],[1430,205],[1010,205],[680,270],[620,605],[375,445],[240,640],[255,865]],
    hazards:[[.24,43],[.41,-44],[.74,42],[.89,-39]], boosts:[[.09,-20],[.31,15],[.62,-20],[.95,19]]
  }
];

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const wrap = (value, range) => ((value % range) + range) % range;

function spline(a,b,c,d,t) {
  return .5 * ((2*b) + (-a+c)*t + (2*a-5*b+4*c-d)*t*t + (-a+3*b-3*c+d)*t*t*t);
}

export function buildTrack(spec) {
  const nodes = [];
  const anchors = spec.points;
  for (let i=0; i<anchors.length; i++) {
    const [a,b,c,d] = [-1,0,1,2].map(offset=>anchors[wrap(i+offset,anchors.length)]);
    for (let step=0; step<20; step++) {
      const t=step/20;
      nodes.push({ x:spline(a[0],b[0],c[0],d[0],t), y:spline(a[1],b[1],c[1],d[1],t) });
    }
  }
  let length=0;
  const segments=nodes.map((a,i)=>{
    const b=nodes[(i+1)%nodes.length];
    const size=Math.hypot(b.x-a.x,b.y-a.y);
    const segment={ ...a, start:length, size, tx:(b.x-a.x)/size, ty:(b.y-a.y)/size };
    length+=size;
    return segment;
  });
  const track={ ...spec, nodes, segments, length };
  track.gates=Array.from({length:9},(_,i)=>sample(track,i*length/9));
  track.obstacles=spec.hazards.map(([d,lane])=>sample(track,d*length,lane));
  track.pads=spec.boosts.map(([d,lane])=>sample(track,d*length,lane));
  return track;
}

export function sample(track,distance,lane=0) {
  const s=wrap(distance,track.length);
  const segment=track.segments.find(part=>s<part.start+part.size) ?? track.segments[0];
  const {tx,ty}=segment;
  const offset=s-segment.start;
  return { x:segment.x+tx*offset-ty*lane, y:segment.y+ty*offset+tx*lane, tx,ty,s };
}

export function project(track,x,y) {
  let nearest;
  let best=Infinity;
  for (const segment of track.segments) {
    const {tx,ty}=segment;
    const distance=clamp((x-segment.x)*tx+(y-segment.y)*ty,0,segment.size);
    const px=segment.x+distance*tx;
    const py=segment.y+distance*ty;
    const square=(x-px)**2+(y-py)**2;
    if (square>=best) continue;
    best=square;
    nearest={ x:px,y:py,tx,ty,s:wrap(segment.start+distance,track.length) };
  }
  nearest.distance=Math.sqrt(best);
  return nearest;
}

export function crossesGate(before,after,gate,halfWidth) {
  const a=(before.x-gate.x)*gate.tx+(before.y-gate.y)*gate.ty;
  const b=(after.x-gate.x)*gate.tx+(after.y-gate.y)*gate.ty;
  if (a>=0 || b<0) return false;
  const t=-a/(b-a);
  const x=before.x+(after.x-before.x)*t-gate.x;
  const y=before.y+(after.y-before.y)*t-gate.y;
  return Math.abs(x*gate.ty-y*gate.tx)<=halfWidth;
}
