import { LAPS, sample, WORLD } from './track.js';
import { standings } from './race.js';

const get=id=>document.getElementById(id);
const storage='turbo-track-records-v1';
let records={};
try { records=JSON.parse(localStorage.getItem(storage)) || {}; } catch { /* Private browsing can block storage. */ }
const panels=['title','select','pause','result'];
const ordinal=['','1st','2nd','3rd','4th'];
export const clock=value=>{
  if (!Number.isFinite(value)) return '—';
  const hundredths=Math.max(0,Math.floor(value*100));
  return `${Math.floor(hundredths/6000)}:${String(Math.floor(hundredths/100)%60).padStart(2,'0')}.${String(hundredths%100).padStart(2,'0')}`;
};

function map(canvas,track,cars=[]) {
  const ctx=canvas.getContext('2d');
  const zoom=Math.min((canvas.width-12)/WORLD.width,(canvas.height-10)/WORLD.height);
  const x=(canvas.width-WORLD.width*zoom)/2;
  const y=(canvas.height-WORLD.height*zoom)/2;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(zoom,zoom);
  ctx.lineJoin='round';
  ctx.lineWidth=120;
  ctx.strokeStyle='#ffffff26';
  ctx.beginPath();
  track.nodes.forEach((p,i)=>i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
  ctx.closePath();
  ctx.stroke();
  ctx.lineWidth=48;
  ctx.strokeStyle=track.accent;
  ctx.stroke();
  const start=sample(track,0);
  ctx.fillStyle='#fff';
  ctx.fillRect(start.x-26,start.y-65,52,130);
  for (const car of cars) {
    ctx.beginPath();
    ctx.arc(car.x,car.y,car.id?34:47,0,Math.PI*2);
    ctx.fillStyle=car.id ? car.color : '#fff';
    ctx.fill();
    ctx.lineWidth=12;
    ctx.strokeStyle='#111';
    ctx.stroke();
  }
  ctx.restore();
}

export class Interface {
  constructor(tracks) {
    this.tracks=tracks;
    this.mode='title';
    this.muted=false;
  }
  connect(game) {
    this.game=game;
    const act=(id,handler)=>{get(id).onclick=handler;};
    act('select',()=>this.choose());
    act('back',()=>this.title());
    act('pause',()=>this.race?.togglePause());
    act('mute',()=>this.toggleMute());
    act('resume',()=>this.race?.togglePause());
    act('restart',()=>this.race?.restart());
    act('replay',()=>this.race?.restart());
    act('exit',()=>this.race?.leave());
    act('circuits',()=>this.race?.leave());
    window.addEventListener('keydown',event=>{
      if (!event.repeat && event.code==='KeyM') this.toggleMute();
      if (!event.repeat && event.code==='Escape') {
        if (this.mode==='select') this.title();
        else if (this.mode==='race' || this.mode==='pause') this.race?.togglePause();
      }
      if (!event.repeat && event.code==='KeyR' && ['race','pause','result'].includes(this.mode)) {
        event.preventDefault();
        this.race?.restart();
      }
    });
    window.addEventListener('blur',()=>{ if (this.mode==='race') this.race?.pauseRace(); });
  }
  toggleMute() {
    this.muted=!this.muted;
    this.game.sound.setMute(this.muted);
    get('mute').textContent=this.muted?'Sound off':'Sound on';
    get('mute').setAttribute('aria-pressed',String(this.muted));
  }
  panel(mode,focus) {
    this.mode=mode;
    get('overlay').hidden=mode==='race';
    get('overlay').classList.toggle('modal',['pause','result','select'].includes(mode));
    for (const name of panels) get(name+'-panel').hidden=name!==mode;
    get('pause').disabled=!['race','pause'].includes(mode);
    get('pause').textContent=mode==='pause'?'Resume':'Pause';
    if (focus) get(focus)?.focus({preventScroll:true});
  }
  title() {
    this.titleScene.sound.play('menu',{volume:.24});
    this.panel('title','select');
  }
  ready(scene,failed) {
    this.titleScene=scene;
    this.race=null;
    this.count('');
    get('hud').hidden=true;
    get('map').hidden=true;
    get('boost').hidden=true;
    this.panel('title','select');
    get('select').disabled=failed;
    get('select').textContent=failed ? 'Assets unavailable' : 'Choose circuit';
    if (!failed) get('select').focus({preventScroll:true});
  }
  choose() {
    if (this.titleScene.sound.locked) this.titleScene.sound.unlock();
    this.titleScene.sound.play('menu',{volume:.28});
    const cards=this.tracks.map((track,index)=>{
      const open=index===0 || records[this.tracks[index-1].id]?.qualified;
      const button=document.createElement('button');
      button.type='button';
      button.id='course-'+track.id;
      button.className='card';
      button.style.setProperty('--track',track.accent);
      button.disabled=!open;
      const preview=document.createElement('canvas');
      preview.width=236;
      preview.height=140;
      preview.setAttribute('aria-hidden','true');
      map(preview,track);
      const tag=document.createElement('span');
      tag.className='tag';
      tag.textContent=open ? track.difficulty : 'Locked';
      const name=document.createElement('strong');
      name.textContent=track.name;
      const copy=document.createElement('span');
      copy.className='course-copy';
      copy.textContent=track.description;
      const record=document.createElement('span');
      record.className='record';
      record.textContent='Best '+clock(records[track.id]?.time);
      button.append(preview,tag,name,copy,record);
      button.onclick=()=>{
        this.titleScene.sound.play('menu',{volume:.25,rate:1.18});
        this.titleScene.scene.start('race',{track});
      };
      return button;
    });
    get('tracks').replaceChildren(...cards);
    this.panel('select','course-green');
  }
  running(scene) {
    this.race=scene;
    this.panel('race');
    get('track').textContent=scene.model.track.name;
    get('hud').hidden=false;
    get('map').hidden=false;
    document.activeElement?.blur();
    this.update(scene.model);
  }
  count(caption) {
    const box=get('countdown');
    if (box.textContent===caption) return;
    box.hidden=!caption;
    box.textContent=caption;
    box.classList.remove('flash');
    if (caption) {
      void box.offsetWidth;
      box.classList.add('flash');
    }
  }
  update(model) {
    const player=model.cars[0];
    const order=standings(model);
    get('lap').value=`${Math.min(player.laps+1,LAPS)} / ${LAPS}`;
    get('position').value=`${ordinal[order.indexOf(player)+1]} / 4`;
    get('speed').value=Math.round(Math.hypot(player.vx,player.vy)*.76);
    get('time').value=clock(player.finish??model.time);
    get('best').value=clock(player.bestLap);
    get('boost').hidden=!player.boost || player.finish!==null;
    get('boost').querySelector('progress').value=player.boost;
    map(get('map'),model.track,model.cars);
    if (this.mode==='result') this.table(order);
  }
  table(order) {
    const key=order.map(car=>car.id+':'+car.finish).join('|');
    if (key===this.lastTable) return;
    this.lastTable=key;
    get('results').replaceChildren(...order.map((car,i)=>{
      const li=document.createElement('li');
      const driver=document.createElement('span');
      driver.textContent=`${i+1}. ${car.name}`;
      const time=document.createElement('span');
      time.textContent=car.finish===null?'On track':clock(car.finish);
      if (!car.id) li.className='you';
      li.append(driver,time);
      return li;
    }));
  }
  results(model) {
    const player=model.cars[0];
    const {track}=model;
    const previous=records[track.id]??{};
    const index=this.tracks.indexOf(track);
    const qualified=player.place<=3;
    records[track.id]={
      qualified:previous.qualified || qualified,
      time:Math.min(previous.time??Infinity,player.finish),
      lap:Math.min(previous.lap??Infinity,player.bestLap)
    };
    try { localStorage.setItem(storage,JSON.stringify(records)); } catch { /* Race still works without browser storage. */ }
    get('result-track').textContent=track.name;
    get('result-heading').textContent=player.place===1?'Race winner':ordinal[player.place]+' place';
    const next=this.tracks[index+1];
    const unlock=qualified && !previous.qualified && next ? ' · Unlocked '+next.name : '';
    get('result-details').textContent=clock(player.finish)+' total · '+clock(player.bestLap)+' best lap'+unlock;
    this.lastTable='';
    this.table(standings(model));
    this.panel('result','replay');
    this.count('');
  }
}
