import {lens,lightOutput,nominalCandela} from './optics.js';
import * as T from 'three';
import {clamp,smooth,mix} from './route.js';
import {renderWaves} from './hydro.js';
import {WeatherEffects} from './weather-effects.js';

const {sin,cos,PI,max,min,pow,sqrt}=Math;
const rad=PI/180, latitude=48.1513*rad;
const sd=sin(latitude),cd=cos(latitude);
const noon=12+(30-17.8748)/15+.029; // local summer time, near the June solstice
const sane=(x,fallback=0)=>Number.isFinite(x)?x:fallback;
const palette={
 zenith:[0x709bca,0x405e87,0x060f20,0x76838e],
 horizon:[0xd1d8da,0xf5ab77,0x172b44,0xa0abb4],
 skyLight:[0xdde8fd,0xadafcb,0x9cbbe8,0xc3cfde],
 bounce:[0xcab89a,0xd1936d,0x5d7391,0x9ea5a8],
 direct:[0xfff0d7,0xffa05e,0xb4d0ff,0xdce9fc],
 river:[0x23493e,0x344138,0x071720,0x29443c]
};
for(const key of Object.keys(palette))palette[key]=palette[key].map(c=>new T.Color(c));

// Local east/up/south coordinates. The moon is a representative full-moon
// counterpart, not ephemeris data. Both vectors are unit length at all times.
function celestial(out,hour,declination){
 const a=(hour-noon)*PI/12,q=cos(declination),r=sin(declination);
 return out.set(-q*sin(a),sd*r+cd*q*cos(a),sd*q*cos(a)-cd*r);
}

export class Weather {
 constructor(sky){
  this.effects=new WeatherEffects();
  this.sun=new T.Vector3();this.moon=new T.Vector3();
  this.waves=Array.from({length:14},()=>new T.Vector4());
  this.wind=new T.Vector2();this.drift=new T.Vector2();
  this.whiteOrigin=new T.Vector3();
  this.origin=new T.Vector3();
  this.axis=new T.Vector3();
  this.day=1;this.twilight=0;this.darkness=0;
  this.rain=0;this.clouds=.07;this.fog=0;this.beam=0;this.optics=lens();this.white=0;
  this.anchor=new T.Vector2();
  this.manualPhase=0;
  const u=sky.uniforms;
  u.solar.value=this.sun;u.moon.value=this.moon;
 }
 update(world,s,t,dt,boatVisible){
  const {scene,sky,water,camera,boat}=world;
  const cfg=s.config||{};
  const hour=sane(cfg.hour,14)+(cfg.dayCycle?t/3600:0);
  const rain=clamp(sane(cfg.rain)),fog=clamp(sane(cfg.fog));
  const clouds=clamp(max(sane(cfg.clouds,.07),.74*rain));
  const sun=celestial(this.sun,hour,23.44*rad);
  const moon=celestial(this.moon,hour+12.32,-18.62*rad);
  const up=sun.y;
  const twilight=smooth(-.21,.012,up)*(1-smooth(.027,.43,up));
  const day=smooth(-.153,.143,up),darkness=1-day;
  this.hour=hour;this.day=day;this.twilight=twilight;this.darkness=darkness;
  this.rain=rain;this.clouds=clouds;this.fog=fog;
  const tint=(target,name)=>{
    const [daylight,dusk,night,grey]=palette[name];
    target.copy(daylight).lerp(dusk,twilight).lerp(grey,clouds*.82)
     .lerp(night,darkness);
  };
  const u=sky.uniforms;
  tint(u.zenith.value,'zenith');tint(sky.horizon,'horizon');
  tint(sky.ambient.color,'skyLight');tint(sky.ambient.groundColor,'bounce');
  tint(sky.sunColor,'direct');tint(sky.waterColor,'river');
  sky.sun.color.copy(sky.sunColor);
  const sunlight=2.44*pow(clamp((up+.049)/.858),.33)*smooth(-.038,.106,up)*(1-.83*clouds)*(1-.76*rain);
  const moonlight=.232*sqrt(clamp(moon.y/.485))*(1-.89*clouds);
  sky.dir.copy(sunlight>moonlight*darkness?sun:moon);
  sky.basePower=sunlight+moonlight*darkness;
  sky.baseAmbient=mix(.247-.092*clouds,2.02-.11*clouds,day)*(1-.29*twilight)*(1-.18*rain);
  sky.night=darkness>.5;
  u.cloudy.value=clouds;u.night.value=darkness;u.storm.value=rain;
  u.twilight.value=twilight;u.rain.value=rain;u.haze.value=fog;
  scene.fog.color.copy(sky.horizon).lerp(u.zenith.value,.16+.24*darkness)
   .multiplyScalar(1-.24*rain-.16*fog);
  scene.fog.density=(.00039+.0004*clouds+.0034*rain+.024*pow(fog,1.3))*
   (1-.76*smooth(50,1190,camera.position.y));
  // Wind bearing is the direction the wind comes FROM, measured clockwise
  // from true north. The river projection's convergence offsets grid north.
  const bearing=sane(s.windBearing,310)*rad-sane(s.convergence);
  const wind=clamp(sane(s.wind,cfg.wind||0)/3.6,0,34);
  this.wind.set(-sin(bearing)*wind,cos(bearing)*wind);
  // Integrate drift instead of multiplying the current gust by the elapsed
  // time. Otherwise every change in weather restarts the small ripples.
  const step=min(.25,max(0,sane(dt)));
  this.drift.x=(this.drift.x-step*(.085+.086*this.wind.x))%25600;
  this.drift.y=(this.drift.y-step*(.052+.118*this.wind.y))%25600;
  this.anchor.set(sane(s.x,boat.root.position.x),sane(s.z,boat.root.position.z));
  const phases=renderWaves(s,this.waves);
  if(!s.hydro?.phases){
    const period=clamp(sane(s.period,1.6),.2,15);
    this.manualPhase=(this.manualPhase+step*PI*2/period)%(PI*2);
    for(const q of phases)q.z+=this.manualPhase;
  }
  this.beam=0;this.white=boatVisible&&s.whiteLight?1:0;
  if(this.white){
    this.whiteLens??=boat.root.getObjectByName('Biele svetlo 360°');
    const lens=this.whiteLens||boat.root;
    lens.localToWorld(this.whiteOrigin.set(.52,1.66,2.399));
  }
  if(boatVisible&&s.beam&&boat.beamOrigin.visible){
    const lumens=clamp(sane(s.lumens??s.lux,lightOutput(cfg.lampW??108)),0,11500);
    this.optics=lens(cfg.lampAngle);
    this.beam=lumens/this.optics.solid/nominalCandela;
    boat.beamOrigin.getWorldPosition(this.origin);
    boat.beamTarget.getWorldPosition(this.axis).sub(this.origin).normalize();
    const spot=boat.beamOrigin.children.find(light=>light.isSpotLight);
    if(spot){
      spot.angle=this.optics.half;
      spot.intensity=lumens/this.optics.solid;
    }
  }
  water.u.sea.value=clamp(wind*.05+(s.wave||0)*.64,0,2);
  water.u.daylight.value=mix(.078*(1-.82*clouds),1-.91*clouds,day)*(1-.53*rain);
  water.u.night.value=darkness;
  water.weather=this;
  this.effects.update(world,this,step);
  return darkness;
 }
}
