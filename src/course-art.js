import { WORLD, project, sample } from './track.js';

function ribbon(ctx,nodes,color,width) {
  ctx.beginPath();
  nodes.forEach((p,i)=>i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
  ctx.closePath();
  ctx.lineJoin='round';
  ctx.lineWidth=width;
  ctx.strokeStyle=color;
  ctx.stroke();
}

function tile(ctx,source,crop=false) {
  const stamp=document.createElement('canvas');
  stamp.width=stamp.height=crop ? 24 : 80;
  const draw=stamp.getContext('2d');
  if (crop) draw.drawImage(source,source.width*.38,source.height*.38,source.width*.24,source.height*.24,0,0,24,24);
  else draw.drawImage(source,0,0,80,80);
  return ctx.createPattern(stamp,'repeat');
}

function stamp(ctx,source,x,y,width,height,rotation=0,alpha=1) {
  ctx.save();
  ctx.globalAlpha=alpha;
  ctx.translate(x,y);
  ctx.rotate(rotation);
  ctx.drawImage(source,-width/2,-height/2,width,height);
  ctx.restore();
}

function decorations(ctx,track,source) {
  const palette={
    green:['tree','shrub','tree','tent'],
    desert:['rock','smallRock','rock','barrel'],
    neon:['lamp','rock','lamp','tent']
  }[track.id];
  let rng=173+track.id.length;
  const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
  for (let i=0;i<250;i++) {
    const x=30+random()*(WORLD.width-60);
    const y=30+random()*(WORLD.height-60);
    const key=palette[Math.floor(random()*palette.length)];
    const size=key==='tree' ? 86 : key==='tent' ? 62 : key==='lamp' ? 33 : 42;
    if (project(track,x,y).distance<track.halfWidth+size*.7+12) continue;
    if (track.id==='neon' && key==='lamp') {
      const glow=ctx.createRadialGradient(x,y,2,x,y,43);
      glow.addColorStop(0,'#37e8ff63');
      glow.addColorStop(1,'#37e8ff00');
      ctx.fillStyle=glow;
      ctx.fillRect(x-43,y-43,86,86);
    }
    stamp(ctx,source(key),x,y,size,size,random()*Math.PI*2,.86);
  }
}

export function courseArt(scene,track) {
  const id='course-'+track.id;
  if (scene.textures.exists(id)) return id;
  const canvas=scene.textures.createCanvas(id,WORLD.width,WORLD.height);
  const ctx=canvas.getContext();
  const source=key=>scene.textures.get(key).getSourceImage();
  ctx.fillStyle=track.ground;
  ctx.fillRect(0,0,WORLD.width,WORLD.height);
  ctx.globalAlpha=track.id==='neon' ? .14 : .30;
  ctx.fillStyle=tile(ctx,source(track.terrain),true);
  ctx.fillRect(0,0,WORLD.width,WORLD.height);
  ctx.globalAlpha=1;
  decorations(ctx,track,source);
  ribbon(ctx,track.nodes,'#14191b',track.halfWidth*2+28);
  ribbon(ctx,track.nodes,track.accent,track.halfWidth*2+13);
  ribbon(ctx,track.nodes,track.road,track.halfWidth*2);
  ctx.globalAlpha=.4;
  ribbon(ctx,track.nodes,tile(ctx,source('asphalt'),true),track.halfWidth*2-5);
  ctx.globalAlpha=1;
  const {length,halfWidth}=track;
  for (let d=0,i=0;d<length;d+=29,i++) {
    const key=i%2?'curbWhite':'curbRed';
    for (const side of [-1,1]) {
      const curb=sample(track,d,side*(halfWidth+3));
      stamp(ctx,source(key),curb.x,curb.y,29,13,Math.atan2(curb.ty,curb.tx),.95);
    }
  }
  ctx.setLineDash([18,32]);
  ribbon(ctx,track.nodes,'#edf1ee5c',2);
  ctx.setLineDash([]);
  for (let d=160;d<length-100;d+=225) {
    const p=sample(track,d,0);
    stamp(ctx,source('direction'),p.x,p.y,24,24,Math.atan2(p.ty,p.tx)+Math.PI/2,.64);
  }
  for (const gate of track.gates.slice(1)) {
    for (const side of [-1,1]) {
      const x=gate.x-gate.ty*side*(halfWidth+10);
      const y=gate.y+gate.tx*side*(halfWidth+10);
      ctx.fillStyle=track.accent;
      ctx.beginPath();
      ctx.arc(x,y,5,0,Math.PI*2);
      ctx.fill();
    }
  }
  const start=sample(track,0);
  const lanes=Math.floor(halfWidth*2/12);
  ctx.save();
  ctx.translate(start.x,start.y);
  ctx.rotate(Math.atan2(start.ty,start.tx));
  for (let x=0;x<2;x++) for (let i=0;i<lanes;i++) {
    ctx.fillStyle=(i+x)%2?'#f7f9e8':'#151a1e';
    ctx.fillRect(x*12-12,i*12-lanes*6,12,12);
  }
  ctx.restore();
  const stand=sample(track,90,halfWidth+56);
  stamp(ctx,source('apron'),stand.x,stand.y,120,78,Math.atan2(stand.ty,stand.tx),.8);
  stamp(ctx,source('stand'),stand.x,stand.y,100,51,Math.atan2(stand.ty,stand.tx));
  for (const object of track.obstacles) {
    const key=track.id==='green'?'cone':'barrel';
    stamp(ctx,source(key),object.x+2,object.y+4,27,27,0,.4);
    stamp(ctx,source(key),object.x,object.y,25,25);
  }
  for (const p of track.pads) {
    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.rotate(Math.atan2(p.ty,p.tx));
    ctx.shadowColor='#4df1ff';
    ctx.shadowBlur=17;
    ctx.fillStyle='#24879a';
    ctx.strokeStyle='#77f5fc';
    ctx.lineWidth=2;
    ctx.fillRect(-25,-21,50,42);
    ctx.strokeRect(-25,-21,50,42);
    ctx.shadowBlur=0;
    for (const offset of [-13,12]) stamp(ctx,source('boostArrow'),offset,0,19,19,Math.PI/2);
    ctx.restore();
  }
  canvas.refresh();
  return id;
}
