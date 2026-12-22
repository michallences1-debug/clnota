import {nominalCandela} from './optics.js';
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
 uniform float natural,cloudy,twilight,rain,haze;
 uniform vec3 solar,moon;
 float noise2(vec2 uv){return texture2D(seed,uv/256.).x;}
 float fbm(vec2 p){
   return .54*noise2(p)+.25*noise2(p*2.15+4.)+.135*noise2(p*4.6)+.075*noise2(p*9.5+17.);
 }
 void main(){
   vec3 ray=normalize(vDir);
   if(natural>.5){
     float y=clamp(ray.y,0.,1.);
     // Rotate the photographic sky with solar azimuth. Its light is allowed
     // to fade all the way to night, independently of the visible moon.
     float a=atan(ray.x,-ray.z)-atan(solar.x,-solar.z);
     vec2 st=vec2(.594+a*.15915494,.5+asin(y)*.318309886);
     st.y=max(.511,st.y);
     vec3 clear=texture2D(panorama,st).rgb;
     vec3 low=texture2D(front,vec2(st.x+time*.00015,st.y)).rgb;
     float cloud=clamp(dot(clear,vec3(.21,.72,.07))*.76,0.,1.);
     vec3 daylight=mix(clear*1.16,low*(.88-.18*cloudy),cloudy);
     float sunDot=max(0.,dot(ray,solar)),moonDot=max(0.,dot(ray,moon));
     float air=1.-exp(-y*3.1);
     float dusk=twilight*(1.-cloudy*.8);
     vec3 hazeColour=mix(horizon,zenith,air);
     vec3 col=mix(daylight,hazeColour*(.53+.66*cloud),twilight*.79);
     col*=1.-.53*rain;
     col=mix(hazeColour*(.77+.38*cloud),col,1.-night);
     col=mix(horizon,col,smoothstep(-.005,.074,ray.y));
     float transmittance=(1.-.95*cloudy)*(1.-rain*.75)*(1.-haze*.82);
     vec3 direct=mix(vec3(1.,.88,.62),vec3(1.,.331,.069),twilight);
     float sunDisc=1.-smoothstep(.0041,.0062,distance(ray,solar));
     float glare=pow(sunDot,820.)*.91+pow(sunDot,51.)*(.06+.33*dusk);
     float horizonGlow=pow(sunDot,5.)*dusk*(1.-air)*.69;
     float above=smoothstep(-.012,.025,solar.y)*smoothstep(-.013,.003,ray.y);
     col+=direct*transmittance*((glare+sunDisc*2.7)*above+horizonGlow);
     if(night>.004){
       float visibility=transmittance*night;
       vec2 grid=ray.xz/(y+.18)*157.;
       float star=noise2(floor(grid)+.5);
       float point=1.-smoothstep(.022,.196,length(fract(grid)-.5));
       float stars=smoothstep(.991,1.,star)*point*smoothstep(.05,.46,y);
       col+=vec3(.51,.667,1.)*stars*visibility;
       float radius=distance(ray,moon);
       float halo=pow(moonDot,115.)*.068+pow(moonDot,1106.)*.159;
       float disc=1.-smoothstep(.0044,.0063,radius);
       float maria=.75+.21*noise2((ray.xy-moon.xy)*361.);
       col+=vec3(.734,.862,1.)*(halo+disc*maria)*visibility*smoothstep(-.006,.032,moon.y);
     }
     col=mix(col,horizon,clamp((1.-y)*(.19*rain+.67*haze),0.,1.));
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
   this.dir=new T.Vector3(...dir).normalize();this.shadowDir=new T.Vector3();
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
    solar:this.dir,moon:new T.Vector3(0,-1,0),twilight:0,rain:0,haze:0,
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
   const v=this.shadowDir.copy(this.dir);v.y=Math.max(this.city?.09:.48,v.y);v.normalize();
   this.sun.position.copy(target).addScaledVector(v,this.shadowD);
   this.sun.target.updateMatrixWorld();
 }
 dispose(){this.sun.shadow.dispose();if(this.city){this.uniforms.panorama.value.dispose();this.uniforms.front.value.dispose()}this.noise.dispose();this.dome.geometry.dispose();this.dome.material.dispose();this.scene.remove(this.sun,this.sun.target,this.ambient,this.dome)}
}

// Vertex coordinates stay relative to the water mesh. Both camera transforms
// are composed in double precision before upload, even at the end of the Danube.
const waterVert=`
 varying vec3 ws;
 varying vec4 refl;
 varying vec2 slope;
 uniform mat4 mirror;
 uniform float time,sea,city,gridDecay,hasWaves;
 uniform vec2 mapAnchor;
 uniform vec4 seaWaves[14];
 void main(){
    ws=position;
    slope=vec2(0.);
    if(city>.5){
      vec2 a=position.xz;
      float r2=dot(a,a);
      // The mesh is dense at the hull. Filter unresolved short crests on
      // coarser rings instead of flickering as the boat crosses a wave.
      if(hasWaves>.5&&r2<62500.){
        float footprint=.14+gridDecay*r2;
        for(int i=0;i<14;i++){
          vec4 q=seaWaves[i];
          float phase=q.z-dot(q.xy,a);
          float amp=q.w*(1.-smoothstep(1.05,3.8,footprint*length(q.xy)));
          ws.y+=amp*cos(phase);
          slope+=amp*sin(phase)*q.xy;
        }
      }
    }else{
      vec2 p=position.xz+mapAnchor;
      float waves=.023*sin(p.x*1.65+p.y*.89+time*2.35)+.017*sin(p.y*2.57-time*1.69+p.x*.87)+.013*sin(p.y*4.31+p.x*2.11+time*2.);
      ws.y+=waves*(.75+sea*.32);
    }
    refl=mirror*vec4(ws,1.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(ws,1.);
 }`;
const waterFrag=`
 varying vec3 ws;
 varying vec4 refl;
 varying vec2 slope;
 uniform vec3 sun,sky,lit,deep,boat,fog,zenith;
 uniform vec3 eyeLocal,lamp,lampDir,mast;
 uniform vec2 lampCos;
 uniform vec2 forward,mapAnchor,drift;
 uniform float time,sea,density,speed,reflection,night,city,daylight,rain,beam,white;
 uniform sampler2D seed,rtt;
 uniform vec3 waves[4];
 vec2 ripple(vec2 p){return texture2D(seed,p/256.).rg-.5;}
 vec2 drops(vec2 p){
    vec3 drop=texture2D(seed,(floor(p)+.5)/256.).rgb;
    float age=fract(time*(1.9+.38*drop.b)+drop.b*17.);
    vec2 delta=fract(p)-(.33+.34*drop.xy);
    float rad=length(delta);
    float x=rad-.295*age;
    float ring=sin(97.*x)*exp(-abs(x)*29.)*(1.-age)*smoothstep(0.,.09,age);
    return delta/max(.015,rad)*ring;
 }
 vec3 illumination(vec3 N,vec3 r){
    vec3 shine=vec3(0.);
    if(beam>.0){
      vec3 delta=ws-lamp;
      float d2=max(dot(delta,delta),.04);
      vec3 travel=delta*inversesqrt(d2);
      // Same profile, axis and inverse-square attenuation as the scene lamp.
      float spot=smoothstep(lampCos.x,lampCos.y,dot(travel,lampDir));
      float intensity=${nominalCandela.toFixed(5)}*beam*spot/d2;
      float irradiance=intensity*max(.007,dot(-travel,N));
      float glitter=pow(max(0.,dot(r,-travel)),152.);
      float scatter=(1.-exp(-.009*irradiance))*.237;
      float sparkle=(1.-exp(-.009*intensity*glitter))*.96;
      shine+=vec3(.771,.903,1.)*(scatter+sparkle);
    }
    if(white>.0){
      vec3 toMast=mast-ws;
      float inv=inversesqrt(max(.25,dot(toMast,toMast)));
      float gleam=pow(max(dot(r,toMast*inv),0.),108.);
      shine+=vec3(1.,.945,.854)*(.05+.85*gleam)*inv*inv;
    }
    return shine;
 }
 void main(){
    vec3 dp=eyeLocal-ws;
    float dist=length(dp);
    vec3 eye=dp/max(.0001,dist);
    vec2 p=ws.xz+mapAnchor;
    float t=time;
    float farfade=1.-smoothstep(3.,68.,dist);
    vec2 wind=city>.5?drift:vec2(.43*t,-.28*t);
    // City noise frequencies are multiples of 1/8, so tile wrapping at
    // 2048 m cannot make the seed texture jump at the edge of a cell.
    vec2 m=ripple(p*mix(vec2(.45,1.05),vec2(.5,1.),city)+wind);
    m+=ripple(p*mix(vec2(1.31,2.67),vec2(1.375,2.625),city)-wind*1.41+m*.56)*.67;
    m+=ripple(p*mix(vec2(3.47,6.53),vec2(3.5,6.5),city)+wind*1.8)*.43;
    vec2 grain=ripple(p*vec2(12.,27.)-wind*3.2+m);
    vec2 cap=ripple(p*vec2(43.,28.)+wind*5.+grain);
    float detail=1.-smoothstep(8.,66.,dist);
    m+=(grain*.27+cap*.145)*detail;
    if(rain>.001&&dist<19.)m+=drops(p*2.125)*rain*1.79*(1.-smoothstep(6.,19.,dist));
    vec2 after=ws.xz-boat.xz;
    float lateral=dot(after,vec2(-forward.y,forward.x));
    float stern=-dot(after,forward);
    float right=abs(lateral);
    vec2 hull=vec2(lateral,stern);
    float near=length(hull*vec2(1.,.36));
    float ruffle=1.-smoothstep(.36,1.65,near);
    float rear=clamp(speed/mix(13.,5.,city),0.,1.);
    float spread=1.1+.246*stern+.09*abs(sin(stern*2.-3.*time));
    float arms=(1.-smoothstep(.02,.6+.22*rear,abs(right-spread+m.x*.20)))*smoothstep(-2.,.35,stern)*(1.-smoothstep(1.7,9.+rear*10.,stern));
    float tail=(1.-smoothstep(.20,1.15+max(0.,stern)*.06,right+.33*m.y))*smoothstep(1.7,2.7,stern)*(1.-smoothstep(2.4,7.8,stern));
    float wake=clamp((arms*.77+tail*.85)*(.4+rear*.6)+ruffle*.38,0.,1.)*smoothstep(.2,4.,speed);
    float energy=(.092+sea*.047+wake*.15)*(.56+.44*farfade);
    if(city>.5){
      float a=exp(-abs(right-(.48+stern*.27))*1.6)*smoothstep(-2.,.6,stern);
      float ripples=sin((right-stern*.27)*11.+time*2.)*a*smoothstep(.15,2.,speed)*(1.-smoothstep(4.,15.,stern));
      m+=vec2(sign(lateral),-1.)*ripples*1.45;
      energy*=.63+.19*min(1.,sea)+.12*sin(dot(p,vec2(212.,75.))*.003067961576-time*.3)+.24*grain.x;
      wake*=.52*smoothstep(.1,2.3,speed);
    }
    vec2 tilt=m*energy-slope;
    vec3 N=normalize(vec3(tilt.x,.95,tilt.y));
    vec3 r=reflect(-eye,N);
    float facing=clamp(dot(N,eye),0.,1.);
    float fresnel=city>.5?.055+.712*pow(1.-facing,4.35):.18+.76*pow(1.-facing,3.8);
    vec2 coords=refl.xy/max(.001,refl.w)*.5+.5;
    coords+=clamp(tilt*vec2(.20,.36),vec2(-.045),vec2(.045))*(.21+.79*farfade);
    vec3 ref=mix(sky,lit,.26)*(.42+.40*(1.-facing));
    if(city>.5)ref=mix(sky,zenith,smoothstep(.0,.78,r.y))*vec3(.24,.347,.337);
    if(reflection>.5&&refl.w>0.){
      vec2 edge=min(coords,1.-coords);
      float fade=smoothstep(.002,.04,min(edge.x,edge.y));
      vec3 reflected=texture2D(rtt,clamp(coords,.004,.996)).rgb;
      ref=mix(ref,reflected*(1.-city*.19),fade);
    }
    float glint=max(dot(r,sun),0.);
    float glitter=pow(glint,86.)*.24+pow(glint,520.)*1.5+pow(glint,1400.)*4.5;
    float caustic=(1.-smoothstep(.0,.032,abs(m.y*.53+m.x*.41+.14)))*.07*farfade;
    vec3 surface=deep*(.92+.19*m.y+caustic);
    surface+=vec3(.016,.052,.044)*(1.-facing)*(1.-night*.8)*(1.-city*.77);
    vec3 color=mix(surface,ref*.97,fresnel)+lit*glitter*daylight;
    float glitter2=smoothstep(.29,.64,m.y+.18*m.x);
    color+=lit*glitter2*.14*farfade*daylight*(1.-city*.929);
    float foam=smoothstep(.17,.95,wake*(.64+m.y*.38+m.x*.44+grain.x*.84+cap.y*1.09));
    foam*=mix(.91,.70,city);
    float surf=0.;
    if(city<.5){
      for(int i=0;i<4;i++){
        vec3 wave=waves[i];
        float f=abs(p.y-wave.x-.30*sin(p.x*.8+time*1.4)-m.x*.32);
        surf+=max(0.,1.-f*.48)*wave.y;
      }
    }
    color=mix(color,sky*.48+vec3(.24,.43,.45)*(.98-.68*night),clamp(foam+surf*(.88+m.x*.5),0.,1.));
    color+=lit*min(1.,foam+surf)*smoothstep(.22,.91,m.y+.47)*.33;
    color*=1.-.48*(1.-smoothstep(.31,1.57,near));
    if(city>.5){
       color+=pow(max(0.,dot(reflect(-eye,normalize(N+vec3(cap.x,0.,cap.y)*.035)),sun)),780.)*lit*1.8*daylight;
       color+=illumination(N,r);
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
   this.projectionWorld=new T.Matrix4();this.translation=new T.Matrix4();
   this.plane=new T.Plane();this.clip=new T.Vector4();this.corner=new T.Vector4();
   this.dir=new T.Vector3();
   this.u=independentUniforms({mirror:this.mirror,seed:sky.noise,sun:sky.dir,deep:sky.waterColor,
     lit:sky.sunColor,sky:sky.horizon,zenith:sky.uniforms.zenith.value,night:sky.night?1:0,city:city?1:0,
     daylight:sky.storm?.09:sky.night?.4:1,time:0,sea:sky.storm?1:0,boat:new T.Vector3(10000,-1,10000),
     rtt:this.tex.texture,reflection:1,forward:new T.Vector2(0,-1),density:scene.fog.density,fog:scene.fog.color,
     eyeLocal:new T.Vector3(),mapAnchor:new T.Vector2(),
     gridDecay:.0018,hasWaves:0,seaWaves:Array.from({length:14},()=>new T.Vector4(0,0,0,0)),
     rain:0,drift:new T.Vector2(),beam:0,lampCos:new T.Vector2(),lamp:new T.Vector3(),lampDir:new T.Vector3(),
     white:0,mast:new T.Vector3(),
     speed:0,offset:height,waves:Array.from({length:4},()=>new T.Vector3(99999,0,0))});
   this.mat=new T.ShaderMaterial({vertexShader:waterVert,fragmentShader:waterFrag,uniforms:this.u,side:T.DoubleSide});
   this.mesh=new T.Mesh(geo||new T.PlaneGeometry(410,430,92,155).rotateX(-Math.PI/2),this.mat);
   this.mesh.position.y=height;this.mesh.renderOrder=2;
   scene.add(this.mesh);this.quality=quality;
   this.frames=0;
 }
 update(t,root,speed,cam,showBoat=true){
    const u=this.u,pos=this.mesh.position,w=this.weather;
    u.time.value=t;u.speed.value=showBoat?speed:0;
    u.density.value=this.scene.fog.density;
    if(this.city){
      const onHull=showBoat&&cam.position.distanceToSquared(root.position)<1600;
      const focus=onHull?root.position:cam.position;
      pos.x=focus.x;pos.z=focus.z;
      u.mapAnchor.value.set(pos.x%2048,pos.z%2048);
      if(w){
        // Rebase the phase when flying far away from the hull. The shader
        // never needs to multiply a wave number by a million-metre offset.
        const dx=pos.x-w.anchor.x,dz=pos.z-w.anchor.y;
        u.gridDecay.value=this.quality==='low'?.006:this.quality==='medium'?.0034:.0018;
        const waves=u.seaWaves.value;
        let amplitude=0;
        for(let i=0;i<waves.length;i++){
          const q=w.waves[i],v=waves[i];
          v.copy(q);amplitude+=Math.abs(q.w);
          v.z=(q.z-q.x*dx-q.y*dz)%(2*Math.PI);
        }
        u.hasWaves.value=amplitude>.0001?1:0;
        u.drift.value.copy(w.drift);
        u.rain.value=w.rain;
        u.beam.value=w.beam;u.white.value=w.white;
        if(w.beam){u.lampCos.value.set(w.optics.outer,w.optics.inner);u.lamp.value.copy(w.origin).sub(pos);u.lampDir.value.copy(w.axis)}
        if(w.white)u.mast.value.copy(w.whiteOrigin).sub(pos);
      }
    }else{
      pos.x=Math.round(root.position.x/10)*10;pos.z=Math.round(root.position.z/10)*10-82;
      u.mapAnchor.value.set(pos.x,pos.z);
    }
    u.eyeLocal.value.copy(cam.position).sub(pos);
    if(showBoat){
      u.boat.value.copy(root.position).sub(pos);
      const dir=this.dir.set(0,0,-1).applyQuaternion(root.quaternion);
      u.forward.value.set(dir.x,dir.z).normalize();
    }else u.boat.value.set(88888,0,88888);
    this.translation.makeTranslation(pos.x,pos.y,pos.z);
    // Medium quality retains the previous frame's reflection for one frame.
    this.mirror.multiplyMatrices(this.projectionWorld,this.translation);
 }
 // Align the mirror camera's near plane with the water. Submerged portions
 // of pillars, the skeg and the hull must not hide the opposite bank.
 clipWaterline(){
   const {cam,plane,clip,corner,h}=this;
   plane.normal.set(0,1,0);plane.constant=-h+.018;
   plane.applyMatrix4(cam.matrixWorldInverse);
   clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
   const p=cam.projectionMatrix.elements;
   corner.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);
   const denominator=clip.dot(corner);
   if(denominator<.0001)return;
   clip.multiplyScalar(2/denominator);
   p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1-.00015;p[14]=clip.w;
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
 }
 reflect(renderer,camera,force=false){
   const on=this.quality!=='low'&&(!this.city||camera.position.y<300)&&camera.position.y>this.h+.005;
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
   cam.up.set(0,1,0).applyQuaternion(camera.quaternion);
   cam.up.x*=-1;cam.up.z*=-1;cam.lookAt(this.aim);
   cam.fov=camera.fov;cam.aspect=camera.aspect;cam.near=camera.near;cam.far=camera.far;
   cam.projectionMatrix.copy(camera.projectionMatrix);
   cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
   cam.updateMatrixWorld();
   if(this.city)this.clipWaterline();
   this.projectionWorld.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   this.mirror.multiplyMatrices(this.projectionWorld,this.translation);
   const before=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
   const visible=this.mesh.visible;
   this.mesh.visible=false;
   sky.dome.position.copy(cam.position);
   renderer.shadowMap.autoUpdate=false;
   try{
     renderer.setRenderTarget(tex);renderer.clear();renderer.render(scene,cam);
   }finally{
     renderer.shadowMap.autoUpdate=auto;renderer.setRenderTarget(before);
     sky.dome.position.copy(camera.position);this.mesh.visible=visible;
   }
 }
 dispose(){this.tex.dispose();this.mesh.geometry.dispose();this.mat.dispose();this.mesh.removeFromParent()}
}
