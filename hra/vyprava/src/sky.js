import blue from '../assets/nature/kloofendal_48d_partly_cloudy_puresky.webp';
import grey from '../assets/nature/farm_field_puresky.webp';
import * as T from 'three';
import {rng,clamp} from './route.js';
import {noiseMap} from './geometry.js';

// Zenith, horizon, light, skylight, ambient bounce, river, sun direction, fog, strength.
const lightPlans={
 dawn:[0x558da2,0xffd69a,0xffdc9d,0xc0e1f4,0xbe9a73,0x195158,[.46,.205,-.87],.0078,2.4,1.93],
 clear:[0x287aaf,0xe3edda,0xffe6be,0xc2e1ff,0xd1ae87,0x105259,[.64,.77,-.33],.0064,2.12,2.14],
 gold:[0x457a8c,0xffbb77,0xffc97e,0xbfd2ec,0xbe8965,0x18424a,[.47,.16,-.95],.0084,2.42,1.78],
 sunset:[0x405e78,0xffa05a,0xffbb67,0xadc4e7,0xcc8867,0x17414a,[.20,.12,-.97],.008,2.5,1.72],
 mist:[0x78949a,0xe7dcbf,0xffeba9,0xc6e8fe,0xacc5b3,0x1b4647,[-.5,.39,-.9],.0165,1.77,1.86],
 rain:[0x364c60,0xa9bbc0,0xe1e7eb,0xb4d8ee,0x98b1a4,0x173b42,[-.28,.6,-1],.012,1.18,1.94],
 night:[0x08142c,0x325774,0xc7e4ff,0x7eafeb,0x6a7584,0x092331,[-.43,.44,-.89],.0096,1.38,1.18],
 storm:[0x172b42,0x728a94,0x9ec5dc,0xa0ceec,0x6c767b,0x0b2a34,[.37,.4,-.92],.0145,1.05,1.38],
 city:[0x709bca,0xd1d8da,0xfff0d7,0xdde8fd,0xcab89a,0x314942,[-.54,.74,-.40],.00039,2.36,1.95],
 hangar:[0x162e39,0x647773,0xffc580,0xc9eaff,0x878a91,0x091b1e,[-.55,.61,.47],.036,2.08,2.38]
};
const independentUniforms=u=>Object.fromEntries(Object.entries(u).map(([k,value])=>[k,{value}]));
const vert=`
 varying vec3 vDir;
 void main(){
   vDir=position;
   vec4 sunPos=projectionMatrix*modelViewMatrix*vec4(position,1.0);
   gl_Position=sunPos.xyww;
 }`;
const skyFrag=`
 varying vec3 vDir;
 uniform vec3 zenith, horizon, sun, light;
 uniform float time,night,storm,flash;
 uniform sampler2D seed,panorama,front;
 uniform float natural,cloudy;
 float noise2(vec2 uv){return texture2D(seed,uv/256.).x;}
 float fbm(vec2 p){
   return .54*noise2(p)+.25*noise2(p*2.15+4.)+.135*noise2(p*4.6)+.075*noise2(p*9.5+17.);
 }
 void main(){
   vec3 ray=normalize(vDir);
   if(natural>.5){
     float a=atan(ray.x,-ray.z)-atan(sun.x,-sun.z);
     vec2 st=vec2(.594+a*.15915494,.5+asin(clamp(ray.y,0.,1.))*.318309886);
     st.y=max(.511,st.y);
     vec3 clear=texture2D(panorama,st).rgb;
     vec3 low=texture2D(front,vec2(st.x+time*.00015,st.y)).rgb;
     vec3 col=mix(clear*1.16,low*(.88-.18*cloudy),cloudy);
     col=mix(mix(horizon,vec3(.46,.51,.55),cloudy),col,smoothstep(-.005,.074,ray.y));
     col+=pow(max(0.,dot(ray,sun)),820.)*vec3(1.,.88,.62)*(.92-.84*cloudy);
     gl_FragColor=vec4(col+flash,1.);
     #include <colorspace_fragment>
     return;
   }
   float y=clamp(ray.y,0.,1.);
   float d=max(0.,dot(ray,sun));
   vec3 base=mix(horizon,zenith,1.-exp(-y*3.25));
   float r=distance(ray,sun);
   float warmth=clamp(.65-sun.y,0.,.6);
   vec3 glow=mix(vec3(1.,.52,.11),vec3(.39,.66,1.),night);
   base+=glow*(.21+warmth)*pow(d,7.)*(1.-storm)*(.31+warmth);
   vec2 p=ray.xz/(y+.082)*vec2(1.05,1.95)+vec2(.032*time,-.003*time);
   float a=fbm(p*1.52+sin(p.y*.54)+2.17);
   float density=smoothstep(.43-storm*.15,.66-storm*.1,a)*smoothstep(0.,.18,y);
   vec3 cloudTop=mix(vec3(1.,.97,.92),light,clamp(.24+d,0.,1.))*(1.-.74*storm)*(1.-.90*night);
   vec3 cloudBottom=mix(zenith*.87,horizon*.52,.48);
   vec3 cloud=mix(cloudTop,cloudBottom,smoothstep(.46-storm*.13,.8,a));
   base=mix(base,cloud,density*.85);
   base+=glow*(pow(d,54.)*.58+pow(d,360.)*.98)*(1.-storm)*mix(1.,.26,night);
   float disk=1.-smoothstep(.030,.032,r);
   base=mix(base,light*2.8+vec3(.31),disk*(1.-.95*storm));
   if(night>.5&&y>.025){
     vec2 stars=ray.xz/(y+.10)*230.;
     float pt=step(.992,noise2(floor(stars)+.5))*(1.-smoothstep(.06,.27,length(fract(stars)-.5)));
     base+=vec3(.65,.82,1.)*pt*smoothstep(.025,.33,y);
   }
   base+=flash*vec3(.5,.62,.8);
   gl_FragColor=vec4(base,1.);
   #include <colorspace_fragment>
 }`;

export class Sky {
 constructor(scene,style,quality='high',city=false){
   this.scene=scene;this.style=style;this.city=city;
   const [top,low,sun,hemi,bounce,water,dir,density,power,ambient]=lightPlans[style];
   this.noise=noiseMap();
   this.dir=new T.Vector3(...dir).normalize();
   this.night=style==='night';this.storm=style==='storm'||style==='rain';
   this.waterColor=new T.Color(water);this.horizon=new T.Color(low);
   this.sunColor=new T.Color(sun);
   this.ambient=new T.HemisphereLight(hemi,bounce,ambient);
   this.sun=new T.DirectionalLight(sun,power);
   this.basePower=power;this.baseAmbient=ambient;
   this.sun.castShadow=true;
   this.shadowR=city?105:style==='hangar'?6:31;
   this.shadowD=city?208:94;
   this.ambient.position.y=50;
   scene.add(this.ambient,this.sun,this.sun.target);
   scene.fog=new T.FogExp2(new T.Color(low).lerp(new T.Color(top),.16),density);
   const skyImage=src=>{
      if(!city)return this.noise;
      const t=new T.TextureLoader().load(src);
      t.wrapS=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
   };
   this.uniforms=independentUniforms({panorama:skyImage(blue),front:skyImage(grey),natural:city?1:0,cloudy:0,zenith:new T.Color(top),horizon:this.horizon,sun:this.dir,
    light:this.sunColor,night:this.night?1:0,storm:this.storm?.97:style==='mist'?.34:0,
    time:0,seed:this.noise,flash:0});
   this.dome=new T.Mesh(new T.SphereGeometry(1,36,22),new T.ShaderMaterial({
     uniforms:this.uniforms,vertexShader:vert,fragmentShader:skyFrag,side:T.BackSide,depthWrite:false,depthTest:true}));
   this.dome.frustumCulled=false;this.dome.renderOrder=7000;
   scene.add(this.dome);
   this.setQuality(quality);
 }
 setQuality(q){
   const shadow=this.sun.shadow,hw=this.shadowR;
   const res=(q==='high'?2048:1024);
   Object.assign(shadow.camera,{left:-hw,right:hw,top:hw,bottom:-hw,near:.5,far:2*this.shadowD+20});
   shadow.camera.updateProjectionMatrix();
   shadow.radius=2.2;
   shadow.bias=this.city?-.00048:-.00022;
   shadow.normalBias=this.city?.105:.043;
   if(shadow.mapSize.width!==res){shadow.map?.dispose();shadow.map=null;shadow.mapSize.set(res,res)}
   this.sun.castShadow=q!=='low';
 }
 update(camera,target,t,flash=0){
   this.uniforms.time.value=t;this.uniforms.flash.value=flash;
   this.sun.intensity=this.basePower+flash*2.3;this.ambient.intensity=this.baseAmbient+flash;
   this.dome.position.copy(camera.position);
   this.sun.target.position.copy(target);
   const v=this.dir.clone();v.y=Math.max(.48,v.y);v.normalize();
   this.sun.position.copy(target).addScaledVector(v,this.shadowD);
   this.sun.target.updateMatrixWorld();
 }
 dispose(){this.sun.shadow.dispose();if(this.city){this.uniforms.panorama.value.dispose();this.uniforms.front.value.dispose()}this.noise.dispose();this.dome.geometry.dispose();this.dome.material.dispose();this.scene.remove(this.sun,this.sun.target,this.ambient,this.dome)}
}

// Reflect using a mirrored camera. Project world coordinates back into that render,
// then distort with travelling ripples and the four local hull wake waves.
const waterVert=`
 varying vec3 ws;
 varying vec4 refl;
 uniform mat4 mirror;
 uniform float time,sea;
 void main(){
    ws=(modelMatrix*vec4(position,1.)).xyz;
    vec2 p=ws.xz;
    float waves=.023*sin(p.x*1.65+p.y*.89+time*2.35)+.017*sin(p.y*2.57-time*1.69+p.x*.87)+.013*sin(p.y*4.31+p.x*2.11+time*2.);
    ws.y+=waves*(.75+sea*.32);
    refl=mirror*vec4(ws,1.);
    gl_Position=projectionMatrix*viewMatrix*vec4(ws,1.);
 }`;
const waterFrag=`
 varying vec3 ws;
 varying vec4 refl;
 uniform vec3 sun,sky,lit,deep,boat,fog;
 uniform vec2 forward;
 uniform float time,sea,density,speed,reflection,offset,night,city,daylight;
 uniform sampler2D seed,rtt;
 uniform vec3 waves[4];
 vec2 ripple(vec2 p){return texture2D(seed,p/256.).rg-.5;}
 void main(){
    vec3 dp=cameraPosition-ws;
    float dist=length(dp);
    vec3 eye=dp/dist;
    vec2 p=ws.xz;
    float t=time;
    float farfade=1.-smoothstep(3.,68.,dist);
    vec2 wind=vec2(.43*t,-.28*t);
    vec2 m=ripple(p*vec2(.45,1.05)+wind);
    m+=ripple(p*vec2(1.31,2.67)-wind*1.41+m*.56)*.67;
    m+=ripple(p*vec2(3.47,6.53)+wind*1.8)*.43;
    vec2 grain=ripple(p*vec2(12.,27.)-wind*3.2+m);
    vec2 cap=ripple(p*vec2(43.,28.)+wind*5.+grain);
    float detail=1.-smoothstep(8.,66.,dist);
    m+=(grain*.27+cap*.145)*detail;
    vec2 after=p-boat.xz;
    float lateral=dot(after,vec2(-forward.y,forward.x));
    float stern=-dot(after,forward);
    float right=abs(lateral);
    vec2 hull=vec2(lateral,stern);
    float near=length(hull*vec2(1.,.36));
    float ruffle=1.-smoothstep(.36,1.65,near);
    float rear=clamp(speed/mix(13.,5.,city),0.,1.);
    float spread=1.1+.246*stern+.09*abs(sin(stern*2.-3.*time));
    float arms=(1.-smoothstep(.02,.6+.22*rear,abs(right-spread+m.x*.20)))*smoothstep(-2.,.35,stern)*(1.-smoothstep(1.7,9.+rear*10.,stern));
    float tail=(1.-smoothstep(.20,1.15+stern*.06,right+.33*m.y))*smoothstep(1.7,2.7,stern)*(1.-smoothstep(2.4,7.8,stern));
    float wake=clamp((arms*.77+tail*.85)*(.4+rear*.6)+ruffle*.38,0.,1.)*smoothstep(.2,4.,speed);
    float energy=(.092+sea*.047+wake*.15)*(.56+.44*farfade);
    if(city>.5){
      float a=exp(-abs(right-(.48+stern*.27))*1.6)*smoothstep(-2.,.6,stern);
      float ripples=sin((right-stern*.27)*11.+time*2.)*a*smoothstep(.15,2.,speed)*(1.-smoothstep(4.,15.,stern));
      m+=vec2(sign(lateral),-1.)*ripples*1.45;
      energy*=.78+.12*sin(p.x*.65+p.y*.23-time*.3)+.24*grain.x;
      wake*=.52*smoothstep(.1,2.3,speed);
    }
    vec3 N=normalize(vec3(m.x*energy,.95,m.y*energy));
    vec3 r=reflect(-eye,N);
    float facing=clamp(dot(N,eye),0.,1.);
    float fresnel=clamp(.18+.76*pow(1.-facing,3.8),.12,.94);
    vec2 coords=refl.xy/max(.001,refl.w)*.5+.5;
    coords+=clamp(m*energy*vec2(.20,.36),vec2(-.045),vec2(.045))*(.21+.79*farfade);
    vec3 bright=mix(sky,lit,.26)*(.42+.40*(1.-facing));
    vec3 ref=texture2D(rtt,clamp(coords,.004,.996)).rgb;
    ref=mix(bright,ref,reflection);
    float glint=max(dot(r,sun),0.);
    float glitter=pow(glint,86.)*.24+pow(glint,520.)*1.5+pow(glint,1400.)*4.5;
    float caustic=(1.-smoothstep(.0,.032,abs(m.y*.53+m.x*.41+.14)))*.07*farfade;
    vec3 surface=deep*(.92+.19*m.y+caustic);
    surface+=vec3(.016,.052,.044)*(1.-facing)*(1.-night*.8);
    vec3 color=mix(surface,ref*.97,fresnel)+lit*glitter*daylight;
    float glitter2=smoothstep(.29,.64,m.y+.18*m.x);
    color+=lit*glitter2*.14*farfade*daylight;
    float foam=smoothstep(.17,.95,wake*(.64+m.y*.38+m.x*.44+grain.x*.84+cap.y*1.09));
    foam*=mix(.91,.70,city);
    float surf=0.;
    if(city<.5){
      for(int i=0;i<4;i++){
        vec3 wave=waves[i];
        float f=abs(ws.z-wave.x-.30*sin(p.x*.8+time*1.4)-m.x*.32);
        surf+=max(0.,1.-f*.48)*wave.y;
      }
    }
    color=mix(color,sky*.48+vec3(.24,.43,.45)*(.98-.68*night),clamp(foam+surf*(.88+m.x*.5),0.,1.));
    color+=lit*min(1.,foam+surf)*smoothstep(.22,.91,m.y+.47)*.33;
    color*=1.-.48*(1.-smoothstep(.31,1.57,near));
    if(city>.5){
       color=mix(color,vec3(.076,.124,.095)*(1.+m.x*.14),.125+.10*facing);
       color+=pow(max(0.,dot(reflect(-eye,normalize(N+vec3(cap.x,0.,cap.y)*.035)),sun)),780.)*lit*1.8*daylight;
    }
    float hz=exp(-density*density*dist*dist);
    gl_FragColor=vec4(mix(fog,color,hz),1.);
    #include <colorspace_fragment>
 }`;
export class Water {
 constructor(scene,sky,{height=0,quality='high',city=false,geo=null}={}){
   this.scene=scene;this.sky=sky;this.h=height;this.city=city;
   this.cam=new T.PerspectiveCamera();
   this.tex=new T.WebGLRenderTarget(680,384,{depthBuffer:true,type:T.UnsignedByteType});
   this.tex.texture.name='Zrkadlenie hladiny';
   this.mirror=new T.Matrix4();this.aim=new T.Vector3();
   this.u=independentUniforms({mirror:this.mirror,seed:sky.noise,sun:sky.dir,deep:sky.waterColor,
     lit:sky.sunColor,sky:sky.horizon,night:sky.night?1:0,city:city?1:0,
     daylight:sky.storm?.09:sky.night?.4:1,time:0,sea:sky.storm?1:0,boat:new T.Vector3(10000,-1,10000),
     rtt:this.tex.texture,reflection:1,forward:new T.Vector2(0,-1),density:scene.fog.density,fog:scene.fog.color,
     speed:0,offset:height,waves:Array.from({length:4},()=>new T.Vector3(99999,0,0))});
   this.mat=new T.ShaderMaterial({vertexShader:waterVert,fragmentShader:waterFrag,uniforms:this.u,side:T.DoubleSide});
   this.mesh=new T.Mesh(geo||new T.PlaneGeometry(410,430,92,155).rotateX(-Math.PI/2),this.mat);
   this.mesh.position.y=height;this.mesh.renderOrder=2;
   scene.add(this.mesh);this.quality=quality;
   this.frames=0;
 }
 update(t,root,speed,cam,showBoat=true){
    this.u.time.value=t;this.u.speed.value=speed;
    this.u.density.value=this.scene.fog.density;
    if(showBoat){
      this.u.boat.value.copy(root.position);
      const dir=new T.Vector3(0,0,-1).applyQuaternion(root.quaternion);
      this.u.forward.value.set(dir.x,dir.z).normalize();
    }else this.u.boat.value.set(88888,0,88888);
    if(this.city){this.mesh.position.x=Math.round(cam.position.x/3)*3;this.mesh.position.z=Math.round(cam.position.z/3)*3}
    else{this.mesh.position.x=Math.round(root.position.x/10)*10;this.mesh.position.z=Math.round(root.position.z/10)*10-82}
 }
 reflect(renderer,camera,force=false){
   const on=this.quality!=='low'&&(!this.city||camera.position.y<300);
   this.u.reflection.value=on?1:0;
   if(!on)return;
   if(!force&&this.quality==='medium'&&this.frames++%2)return;
   const {cam,tex,h,scene,sky}=this;
   const width=this.quality==='high'?Math.min(990,Math.round(renderer.domElement.width*.72)):518;
   const height=Math.min(1080,Math.round(width/camera.aspect));
   if(tex.width!==width||tex.height!==height)tex.setSize(width,height);
   camera.updateMatrixWorld();
   cam.position.copy(camera.position);
   cam.position.y=2*h-cam.position.y;
   camera.getWorldDirection(this.aim);
   this.aim.y*=-1;this.aim.add(cam.position);
   cam.up.copy(camera.up);cam.lookAt(this.aim);
   cam.fov=camera.fov;cam.aspect=camera.aspect;cam.near=camera.near;cam.far=camera.far;
   cam.updateProjectionMatrix();cam.updateMatrixWorld();
   this.mirror.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   this.mesh.visible=false;
   sky.dome.position.copy(cam.position);
   const before=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
   renderer.shadowMap.autoUpdate=false;
   renderer.setRenderTarget(tex);renderer.clear();renderer.render(scene,cam);
   renderer.shadowMap.autoUpdate=auto;renderer.setRenderTarget(before);
   sky.dome.position.copy(camera.position);this.mesh.visible=true;
 }
 dispose(){this.tex.dispose();this.mesh.geometry.dispose();this.mat.dispose();this.mesh.removeFromParent()}
}
