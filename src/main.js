import Phaser from 'phaser';
import './style.css';
import { ART, AUDIO, asset } from './assets.js';
import { TRACKS, WORLD, buildTrack, sample } from './track.js';
import { createRace, advanceRace } from './race.js';
import { courseArt } from './course-art.js';
import { Interface } from './ui.js';

const tracks=TRACKS.map(buildTrack);
const ui=new Interface(tracks);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

class Title extends Phaser.Scene {
  constructor() { super('title'); }
  init(data={}) { this.reopen=!!data.choose; }
  preload() {
    if (this.textures.exists('player')) return;
    this.load.on('loaderror',file=>{
      this.registry.set('failed',true);
      console.error('Asset unavailable',file.key,file.src);
    });
    for (const [key,name] of Object.entries(ART)) this.load.image(key,asset(name,'png'));
    for (const [key,name] of Object.entries(AUDIO)) this.load.audio(key,asset(name,'ogg'));
  }
  create() {
    const failed=this.registry.get('failed');
    ui.ready(this,failed);
    if (failed) return;
    const track=tracks[0];
    const zoom=.74;
    this.add.image(652,245,courseArt(this,track)).setScale(zoom);
    const racer=this.add.image(0,0,'player').setDisplaySize(53,82).setDepth(2);
    const shadow=this.add.ellipse(0,0,60,45,0x05090a,.55).setDepth(1);
    const shot={s:0};
    const draw=()=>{
      const p=sample(track,shot.s,14);
      const x=652+(p.x-WORLD.width/2)*zoom;
      const y=245+(p.y-WORLD.height/2)*zoom;
      racer.setPosition(x,y).setRotation(Math.atan2(p.ty,p.tx)+Math.PI/2);
      shadow.setPosition(x+5,y+9).setRotation(racer.rotation);
    };
    shot.s=track.length*.12;
    draw();
    if (!reduced) this.tweens.add({
      targets:shot,s:shot.s+track.length,duration:18000,repeat:-1,ease:'Linear',onUpdate:draw
    });
    if (this.reopen) ui.choose();
  }
}

class Race extends Phaser.Scene {
  constructor() { super('race'); }
  init(data) { this.model=createRace(data.track); }
  create() {
    const {track,cars}=this.model;
    this.paused=false;
    this.resultAt=null;
    this.countValue=null;
    this.hudAt=0;
    this.skidAt=0;
    this.fxIndex=0;
    this.controls=this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE');
    this.add.image(0,0,courseArt(this,track)).setOrigin(0);
    this.marks=Array.from({length:90},()=>this.add.image(0,0,'mark').setDisplaySize(15,24).setVisible(false).setDepth(2));
    this.sprites=cars.map(car=>{
      const shadow=this.add.ellipse(0,0,26,43,0x0c0d12,.47).setDepth(3);
      const sprite=this.add.image(car.x,car.y,car.texture).setDisplaySize(25,40).setDepth(4);
      return {shadow,sprite};
    });
    if (!this.textures.exists('dust')) {
      const draw=this.make.graphics({add:false});
      draw.fillStyle(0xffffff).fillCircle(5,5,5).generateTexture('dust',10,10);
      draw.destroy();
    }
    this.dust=this.add.particles(0,0,'dust',{
      emitting:false, lifespan:{min:330,max:620}, speed:{min:18,max:80},
      scale:{start:.85,end:.16}, alpha:{start:.58,end:0}, maxParticles:110
    }).setDepth(3);
    this.glow=this.add.ellipse(0,0,44,23,0x42ecff,.35).setDepth(3).setVisible(false);
    this.focusPoint={x:cars[0].x,y:cars[0].y};
    this.cameras.main.setBounds(0,0,WORLD.width,WORLD.height).setZoom(1.27);
    this.cameras.main.centerOn(this.focusPoint.x,this.focusPoint.y);
    this.engine=this.sound.add('engine',{loop:true,volume:.045,rate:.78});
    if (!this.sound.locked) this.engine.play();
    this.events.once('shutdown',()=>this.engine?.destroy());
    ui.running(this);
    this.countdown();
  }
  pauseRace() {
    if (this.paused || this.resultAt!==null) return;
    this.paused=true;
    this.engine.pause();
    ui.count('');
    this.scene.pause();
    ui.panel('pause','resume');
  }
  togglePause() {
    if (!this.paused) return this.pauseRace();
    this.paused=false;
    this.input.keyboard.resetKeys();
    this.engine.resume();
    this.scene.resume();
    ui.running(this);
    this.countValue=null;
  }
  restart() {
    if (this.paused) this.scene.resume();
    this.scene.restart({track:this.model.track});
  }
  leave() {
    if (this.paused) this.scene.resume();
    this.scene.start('title',{choose:true});
  }
  countdown() {
    const t=this.model.time;
    const value=t<0 ? String(Math.ceil(-t)) : t<.66?'GO':'';
    if (value===this.countValue) return;
    this.countValue=value;
    ui.count(value);
    if (value) this.sound.play('tick',{volume:.26,rate:value==='GO'?1.42:.94});
  }
  eventsFromRace() {
    for (const event of this.model.events) {
      const {car,type}=event;
      if (car.id) continue;
      if (type==='boost') {
        this.sound.play('boost',{volume:.37});
        this.dust.setParticleTint(0x5df5ff).explode(13,car.x,car.y);
      }
      if (type==='impact') {
        this.sound.play('impact',{volume:Math.min(.43,event.force/430)});
        this.dust.setParticleTint(0xffd882).explode(9,car.x,car.y);
        if (!reduced) this.cameras.main.shake(105,.0026);
      }
      if (type==='lap' && car.finish===null) {
        this.sound.play('tick',{volume:.19,rate:1.28});
      }
      if (type==='finish') {
        this.resultAt=this.model.time+1.05;
        this.engine.stop();
        this.sound.play('finish',{volume:.52});
        this.dust.setParticleTint(0xe4ff8d).explode(45,car.x,car.y);
        ui.count('FINISH');
      }
    }
    this.model.events.length=0;
  }
  drawCars(delta) {
    const player=this.model.cars[0];
    for (const car of this.model.cars) {
      const {sprite,shadow}=this.sprites[car.id];
      const rotation=car.angle+Math.PI/2;
      sprite.setPosition(car.x,car.y).setRotation(rotation);
      shadow.setPosition(car.x+3,car.y+5).setRotation(rotation);
    }
    const backX=player.x-18*Math.cos(player.angle);
    const backY=player.y-18*Math.sin(player.angle);
    this.glow.setPosition(backX,backY).setRotation(player.angle).setVisible(player.boost>0 && player.finish===null);
    this.fxIndex+=delta;
    if ((player.drifting || player.boost>0) && this.fxIndex>58 && player.finish===null) {
      this.fxIndex=0;
      if (player.drifting) {
        const mark=this.marks.shift();
        mark.setVisible(true).setPosition(backX,backY).setRotation(player.angle+Math.PI/2).setAlpha(.48);
        this.marks.push(mark);
      }
      this.dust.setParticleTint(player.boost>0?0x53e8ff:0xc3bbac).explode(3,backX,backY);
    }
    if (player.drifting && this.model.time>this.skidAt) {
      this.skidAt=this.model.time+.62;
      this.sound.play('skid',{volume:.12,rate:1.33});
    }
    const speed=Math.hypot(player.vx,player.vy);
    if (this.engine.isPlaying) {
      this.engine.setRate(.73+speed/410);
      this.engine.setVolume(.045+speed/1600);
    }
    const factor=1-Math.exp(-delta/128);
    this.focusPoint.x+=(player.x+player.vx*.28-this.focusPoint.x)*factor;
    this.focusPoint.y+=(player.y+player.vy*.28-this.focusPoint.y)*factor;
    this.cameras.main.centerOn(this.focusPoint.x,this.focusPoint.y);
  }
  update(_time,delta) {
    const keys=this.controls;
    const input={
      gas:keys.W.isDown||keys.UP.isDown,
      brake:keys.S.isDown||keys.DOWN.isDown,
      steer:Number(keys.D.isDown||keys.RIGHT.isDown)-Number(keys.A.isDown||keys.LEFT.isDown),
      drift:keys.SPACE.isDown
    };
    if (this.model.finished<4 || ui.mode!=='result') advanceRace(this.model,input,delta/1000);
    if (this.resultAt===null) this.countdown();
    this.eventsFromRace();
    this.drawCars(delta);
    if (this.resultAt!==null && this.model.time>=this.resultAt && ui.mode==='race') ui.results(this.model);
    if (this.hudAt<=this.model.time) {
      this.hudAt=this.model.time+.085;
      ui.update(this.model);
    }
  }
}

const game=new Phaser.Game({
  type:Phaser.AUTO,parent:'game',width:1000,height:600,
  scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},
  backgroundColor:'#263e32',scene:[Title,Race]
});
ui.connect(game);
