import {foreshore} from './foreshore.js';
import {viewerStation} from './crew.js';
import * as T from 'three';
import map from '../assets/sala/map.json' with {type:'json'};
import buildings from '../assets/sala/buildings.json' with {type:'json'};
import '../../fyzika.js';
import '../../data.js';
import {expandVah} from './vah.js';
import {trainLine} from './sala-rail.js';
import {basin} from './basin.js';
import {Town,places} from './town.js';
import {salaLandmarks,replaceBuildings} from './sala-landmarks.js';
import {salaBridges,bridgeHeight} from './sala-bridges.js';
import {makeHouses} from './sala-houses.js';
import {makeRoads} from './sala-roads.js';
import {terrain,bankStones} from './scenery.js';
import {trees} from './woods.js';
import {makeWagon,makeWalker} from './wagon.js';
import {spray} from './stage3d.js';
import {clamp,damp,smooth} from './route.js';
import {Batch,shade,disposeTree} from './geometry.js';

export {Town,places,map};
const {cos,sin,abs,min,max,atan2,PI,hypot}=Math;
const V=T.Vector3;
let original;
export async function makeTown(visited=[]){
 const F=globalThis.FYZ,D=globalThis.VAH;
 if(!F||!D)throw Error('Chýbajú podklady Váhu.');
 original??=await expandVah(D,F);
 const town=new Town(original,visited);
 town.jump(477,-855,'boat');
 town.windBearing=310;
 town.manualSail=true;
 return town;
}
export class City {
 constructor(town){
  this.town=town;
  this.city=true;this.sky='city';
  this.view=0;
  this.orbit=true;
  this.mode='';this.flash=0;
  this.wind={x:.77,z:.64};
  this.carHome=new V(-136,0,-115);this.heading=0;
  this.roll=0;this.pitch=0;this.eye=new V();this.look=new V();this.lastZoom=1;
 }
 attach(world){
  const {scene}=world;
  this.world=world;
  this.margin=foreshore();
  this.objects=[this.margin.root,terrain(()=>{world.pendingImage=true}),makeHouses([...buildings.build,...map.build],replaceBuildings,map.roads),
   makeRoads(map),salaLandmarks(),salaBridges(),trees(),bankStones(map),trainLine(),basin(this.town,()=>{world.pendingImage=true})];
  scene.add(...this.objects);
  this.spray=spray(scene);
  this.car=makeWagon();this.walker=makeWalker();
  scene.add(this.car.root,this.walker.root);
  this.boatLight=new T.PointLight(0xffd8a1,0,4,.9);
  scene.add(this.boatLight);
  const u=world.sky.uniforms;
  this.ready=Promise.all([u.panorama,u.front].map(v=>new Promise(resolve=>{
    const t=v?.value;if(!t||t.image){resolve();return}
    const timer=setInterval(()=>{if(t.image){clearInterval(timer);resolve()}},30);
    setTimeout(()=>{clearInterval(timer);resolve()},5500);
  })));
  this.lastRoadCheck=0;
 }
 dispose(){
   for(const e of this.objects){e.userData.dispose?.();if(e.parent)disposeTree(e)}
   this.car.dispose();this.walker.dispose();
   this.world=null;
 }
 changeView(){this.view=(this.view+1)%3;this.world.center();this.world.force=true}
 cameraPosition(world,t,dt,reset){
  const {camera:cam,boat,focal,prefs}=world,s=this.town;
  const {mode,x,y,z,yaw}=s,v=this.view;
  const target=this.look;
  const compact=cam.aspect<1.10;
  const smoothRate=reset?1:1-Math.exp(-dt*5.2);
  if(reset)this.heading=yaw;
  else this.heading+=Math.atan2(sin(yaw-this.heading),cos(yaw-this.heading))*smoothRate;
  const aim=this.heading+world.orbit;
  focal.set(x,y+.34,z);
  if(mode==='boat'&&v===0){
   // The rig places the eye at the selected head. Offset toward the working
   // side of that seat so a forward passenger does not fill the centre.
   const people=s.config?.people??2,station=viewerStation(s.seat,people);
   const middle=station===1;
   const root=boat.root;
   root.updateMatrixWorld(true);
   const p=this.eye;
   if(boat.eye)p.copy(boat.eye);
   else p.set(0,.98,station===0 ? 1.78 : middle ? .35 : -.90);
   // The next bench is only 1.25 m ahead. Look over the right shoulder
   // so the bow paddler clears the sightline and the bucket stays in frame.
   p.y+=middle ? .12 : .09;
   p.z+=middle ? .274 : .14;
   p.x+=middle ? .22 : station===2&&people===2 ? .12 : -.12;
   const movement=prefs.motion!==false;
   if(movement)p.x-=(middle ? .018 : .042)*sin(t*1.17);
   p.y+=movement?.009*sin(t*1.89):0;
   root.localToWorld(p);cam.position.copy(p);
   const a=yaw+world.orbit;
   const pitch=.115+world.pitch+(movement?-root.rotation.x*.41:0);
   target.set(p.x+sin(a)*cos(pitch)*9,p.y-9*sin(pitch),p.z-cos(a)*cos(pitch)*9);
   cam.lookAt(target);
   if(movement)cam.rotateZ(root.rotation.z*.41);
   const field=middle?(compact?84:76):(compact?82:67);
   world.lens(clamp(field*world.zoom,34,98));
  }else if(mode==='fly'){
    const a=aim,angle=clamp((v===0?.55:v===1?1.54:.10)+world.pitch,-.97,1.569);
    cam.position.set(x,y,z);
    cam.lookAt(x+sin(a)*cos(angle)*100,y-sin(angle)*100,z-cos(a)*cos(angle)*100);
    world.lens(clamp(58*world.zoom,24,94));
  }else if(mode==='walk'&&v===0){
    const a=yaw+world.orbit, angle=clamp(world.pitch+.05,-1.47,1.47);
    cam.position.set(x,y+1.695+(prefs.motion===false?0:.027*min(1,abs(s.speed)*.5)*sin(t*9)),z);
    const p=cam.position;
    cam.lookAt(p.x+sin(a)*cos(angle),p.y-sin(angle),p.z-cos(a)*cos(angle));
    world.lens(clamp((compact?73:63)*world.zoom,35,94));
  }else{
    const car=mode==='car',walk=mode==='walk',sail=['sail','reef'].includes(s.power)&&!car&&!walk;
    const overhead=v===2;
    focal.y=y+(walk?1.25:car?.95:sail?1.1:.54);
    const a=aim+(v===1&&car?-.52:0),angle=clamp((overhead?.91:car?.27:walk?.25:sail?.28:.30)+world.pitch,.035,1.53);
    let distance=(overhead?17.5:car?7.46:walk?4.03:sail?10.3:7.91)*world.zoom;
    if(compact)distance*=1.33;
    const dx=-sin(a)*cos(angle),dy=sin(angle),dz=cos(a)*cos(angle);
    // Pull the lens in before intersecting façades and the overhead deck of either bridge.
    let safe=distance;
    for(let d=.55;d<=distance;d+=.39){
      const X=x+d*dx,Z=z+d*dz,Y=focal.y+d*dy;
      const roof=bridgeHeight(X,Z);
      if((roof!==null&&Y>roof-1.6&&Y<roof+.26&&focal.y<roof-1.7)
          ||(mode!=='boat'&&s.obstacle(X,Z)>Y-.17)){safe=max(.42,d-.53);break}
    }
    const last=reset?safe:this.lastZoom;
    this.lastZoom=min(safe,damp(last,safe,6.2,dt));
    cam.position.set(x+dx*this.lastZoom,focal.y+dy*this.lastZoom,z+dz*this.lastZoom);
    const ahead=overhead?1.55:walk?1:car?3:2.56;
    target.set(x-dx*ahead,focal.y+(overhead?-.1:.04),z-dz*ahead);
    cam.lookAt(target);
    world.lens(compact?67:overhead?54:car?56:walk?54:51);
  }
  const near=cam.position.y>180?1:cam.position.y>30?.35:mode==='boat'&&v===0?.047:.11;
  const far=cam.position.y>170?14000:5100;
  if(cam.near!==near||cam.far!==far){cam.near=near;cam.far=far;cam.updateProjectionMatrix()}
 }
 update(world,t,dt){
  const {camera,boat,scene,sky,water,prefs}=world;
  const focus=this.town,{mode,x,y,z}=focus;
  this.margin.update(x,z,world.prefs.quality,t);
  const s=this.shared||focus,{yaw,roll,power}=s;
  const watercraft=mode==='boat',walk=mode==='walk',car=mode==='car';
  const reset=world.force||mode!==this.mode||this.prevView!==this.view;
  if(mode!==this.mode){world.center();this.mode=mode}
  this.prevView=this.view;
  const param=s.config||{};
  const boatVisible=watercraft||!!this.shared&&hypot(x-s.x,z-s.z)<4400;
  this.speed=boatVisible?abs(s.ship.u):0;
  const wave=s.wave||.03,phase=s.wavePhase??t*2.33;
  const crossWind=sin((s.windBearing??310)*PI/180-yaw-(s.convergence||0));
  const amplitude=clamp(wave*.37,.009,.38);
  const waterY=-1.7+(s.waterLevel||0);
  water.mesh.position.y=water.h=waterY;
  boat.root.visible=boatVisible;
  if(boatVisible){
   const draft=s.draft||s.vah.models[power].ponor;
   const dy=(s.hydro?.heave??0)+(.153313-draft);
   boat.root.position.set(s.x,waterY+dy,s.z);
   boat.root.rotation.set((s.hydro?.pitch??0)+.004*s.ship.u,-yaw,-roll,'YXZ');
   boat.update({time:t,dt,mode:power,motorOn:s.motorOn,paddleOn:s.paddleOn,speed:this.speed,steer:s.steer,lean:s.lean||0,wind:-crossWind*s.wind,
    water:clamp((s.litres||0)*.43,0,100),stroke:s.stroke||0,bailing:s.bailing||0,boom:s.boom,
    seat:s.seat??0,crewInput:s.crewInput??s.soloInput,leftWave:s.hydro?.leftWave,rightWave:s.hydro?.rightWave,
    bowWave:s.hydro?.bowWave,middleWave:s.hydro?.middleWave,
    board:s.hydro?.board,trimA:param.trimA||0,trimB:param.trimB||0,trimC:param.trimC||0,
    litres:s.litres,slope:s.hydro?.slope,draft:.153313-dy,mast:param.mast,net:param.net,
    lightbar:param.lightbar||false,beam:!!s.beam,lampAngle:param.lampAngle,lampTilt:param.lampTilt,lumens:s.lumens??s.lux,whiteLight:!!s.whiteLight,canopy:param.canopy,tankOffset:param.tankOffset,
    people:param.people??2,tanks:param.tanks??true,motorFitted:param.motor??true,resting:(s.paddleOn??power==='paddle')&&s.stroke<.015,
    planV2:param.planV2===true,widthExtra:param.widthExtra,heightExtra:param.heightExtra,skin:param.skin,ribHeight:param.ribHeight,ribWidth:param.ribWidth,ribSpace:param.ribSpace,
    firstPerson:watercraft&&this.view===0,reverse:s.ship.u<-.05});
   this.spray(boat.root,t,this.speed*1.25,s.splash||0);
  }else this.spray(boat.root,t,0,0);
  this.car.root.visible=car;
  this.walker.root.visible=walk&&this.view!==0;
  if(car){const {yaw}=focus;
    const o=this.car.root;
    o.position.set(x,y+.021,z);
    o.rotation.set(focus.pitch||0,-yaw,0,'YXZ');
    this.car.update({time:t,dt,speed:focus.speed,steer:focus.steer,brake:focus.brake||false,lights:focus.lights||false,driver:true});
  }
  if(walk&&this.walker.root.visible){const {yaw}=focus;
    const o=this.walker.root;
    o.position.set(x,y+.02,z);o.rotation.y=-yaw;
    this.walker.update({time:t,dt,speed:abs(focus.speed)});
  }
  this.cameraPosition(world,t,dt,reset);
  const night=world.weather(s,t,dt,boatVisible);
  if(this.night===undefined||abs(night-this.night)>.001||night!==this.night&&(night===0||night===1)){
   this.night=night;
   for(const o of this.objects)o.userData.setNight?.(night);
  }
  this.reflect=watercraft||camera.position.y<90&&(mode==='fly'||t<this.lastRoadCheck+.18);
  if(!watercraft&&t>this.lastRoadCheck+.75){
    const ctx=s.vah.flow(x,z,s.world.line);
    this.lastRoadCheck=ctx.dist<195?t:t-.6;
    this.reflect=ctx.dist<195;
  }
  for(const o of this.objects)o.userData.tick?.(camera,prefs.quality,t,focus);
 }
}
