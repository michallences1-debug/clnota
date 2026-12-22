import * as T from 'three';
import waterfront from '../assets/dunaj/nabrezie.json' with {type:'json'};
import rail from '../assets/sala/rail.json' with {type:'json'};
import streetsData from '../assets/sala/streets.json' with {type:'json'};
import roofs from '../assets/sala/roofs.json' with {type:'json'};
import tilePhoto from '../assets/sala/materials/roof_tiles_diff_1k.webp';
import tileOcclusion from '../assets/sala/materials/roof_tiles_ao_1k.webp';
import stuccoPhoto from '../assets/sala/materials/white_plaster_rough_01_diff_1k.webp';

// The two source layers have the same packing. Coordinates and heights
// are decimetres, followed by the outer ring and any inner courtyards.
const {round,floor,abs,min,max,sqrt}=Math;
const pick=(a,r)=>a[floor(r()*a.length)];
const clamp=(v,a,b)=>min(b,max(a,v));
const noise=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const tileSide=250,detailSide=54;
const levelsByBuilding=new Map(streetsData.levels.map(([i,levels,type])=>[i,{levels,type}]));
const shopByBuilding=new Map(streetsData.shops.map(([i,sign,x,z])=>[i,{sign,x:x*.1,z:z*.1}]));
const widths=[5.4,4.6,4.4,3.8,2.7,3.3,1.95];
const signs=[0x86563d,0x354c56,0x9b4838,0x467766,0x385d82,0x6f484e,0x647541];
function signColour(i){
  const label=streetsData.labels[i];
  return label==='Lekáreň'?0x267451:label==='Pošta'?0x225784:signs[i%signs.length];
}
const palette={
  house:[0xf6e2b9,0xeee8d7,0xf5ddb7,0xdbbca0,0xffe6c6,0xece7df,0xe4c3a3,0xf6ce9e,0xcacdb0,0xe6ccbb,0xd4e1d8,0xe0d4c0,0xf2d092],
  panel:[0xe2ded2,0xf3eddf,0xf2e5c4,0xe8eced,0xe5e2cc,0xe9e6d9,0xe9e4d7,0xe4dad3],
  accent:[0xcf7750,0xe7a857,0xc59a70,0xb7bd79,0x88afba,0xb2cace,0x9faf8c,0xa7bab3,0xd88969],
  utility:[0xdbcdb1,0xc8bea8,0xc1bcae,0xc3b3a5,0xc7c8bb,0xdedacc,0xa49d88],
  works:[0xb6b8ae,0xe4dfd6,0xd6d0be,0xa7b4b1,0x9aaab0,0xd3c9b8,0xc4c4bf],
  roof:[0xb85836,0xc66841,0x965039,0xb3583e,0xb46140,0x964f3a,0x84554a,0x69625b,0x6a6e70,0x994937,0x594e47,0x735147],
  bitumen:[0x858684,0x787c7e,0x7d7a71,0x818586,0x8c8d8a,0x7c7165],
  metal:[0x9fa19d,0x898c8b,0xab9d84,0x928e86,0x909a9d,0x788b91,0x797d7d],
};
const swatch=new Map();
function shade(c,f=1){
  const key=c+round(f*64)*0x1000000;
  if(!swatch.has(key)){
    const col=new T.Color(c).multiplyScalar(f);
    swatch.set(key,[round(255*min(1,col.r)),round(255*min(1,col.g)),round(255*min(1,col.b))]);
  }
  return swatch.get(key);
}

// A compact set of painted, repeatable surfaces. The alpha byte is a
// colour mask: plaster and tile take the building colour while glass,
// curtains, woodwork and flower boxes keep their own colours.
function townAtlas(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas'),mask=document.createElement('canvas');
  canvas.width=canvas.height=mask.width=mask.height=256;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  const m=mask.getContext('2d',{willReadFrequently:true});
  if(!c||!m)return null;
  const r=noise(58493);
  const surface=(x,y,w,h,tone)=>{c.fillStyle=tone;c.fillRect(x,y,w,h);};
  const fixed=(x,y,w,h)=>{m.fillStyle='#000';m.fillRect(x,y,w,h);};
  const pane=(x,y,w,h)=>{m.fillStyle='#5e5e5e';m.fillRect(x,y,w,h);};
  const ramp=(x,y,w,h,a,b,across=false)=>{
    const g=c.createLinearGradient(x,y,x+(across?w:0),y+(across?0:h));
    g.addColorStop(0,a);g.addColorStop(1,b);
    surface(x,y,w,h,g);
  };
  function glass(x,y,w,h,n,rows,style='family'){
    const office=style==='office',shop=style==='shop';
    const casing=shop||office?'#516166':pick(['#ede9db','#fffaeb','#eaeae7','#f0ece9','#83634e'],r);
    const frame=shop?5:3;
    surface(x-4,y-4,w+8,h+8,'#493e3449');
    surface(x-2,y-2,w+4,h+4,'#423e3d');
    surface(x,y,w,h,casing);
    fixed(x-2,y-2,w+4,h+4);
    for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
      const W=(w-frame)/n,H=(h-frame)/rows;
      const X=x+frame+W*i,Y=y+frame+H*j,A=W-frame,B=H-frame;
      const sky=pick(['#7ca5b5','#a9bfc4','#76969f','#667f89','#74a2b1','#86adb6'],r);
      const base=pick(['#28424b','#19333d','#252e34','#465355','#415964'],r);
      ramp(X,Y,A,B,sky,base);pane(X,Y,A,B);
      // A broken skyline and the darker interior behind the glazing.
      const horizon=Y+B*(.47+.13*r());
      for(let k=0;k<6;k++){
        const w=A*.17,t=horizon-B*.085*r();
        surface(X+w*k,t,min(w,A-w*k),Y+B-t,'#19282e32');
      }
      surface(X,Y+B-5,A,5,'#030e1966');
      if(!shop&&r()>.71){
        const pot=pick(['#b68360','#749697','#c9beb0'],r);
        const mid=X+A*.5;
        surface(mid-5,Y+B-10,10,9,pot);
        for(let l=0;l<9;l++)surface(mid-8+r()*13,Y+B-10-r()*12,4,8,'#465844');
      }
      surface(X,Y,A,3,'#1826338c');
      surface(X,Y,2,B,'#27383f73');
      surface(X+A-1,Y,1,B,'#ffffff8a');
      const curtains=r();
      if(curtains<.22&&!office&&!shop){
        const q=pick(['#e4d6c6aa','#fbf3d9aa','#d4e4e6ac','#fbeace9c'],r);
        for(let l=0;l<A;l+=4)surface(X+l,Y,2,B,q);
      }else if(curtains<.48&&!shop){
        const b=B*(.18+r()*.64);
        surface(X,Y,A,b,'#d7d3b6b0');
        for(let k=0;k<b;k+=4)surface(X,Y+k,A,1.3,'#303a3e64');
        surface(X,Y+b,A,2,'#242f36aa');fixed(X,Y,A,b+2);
      }else{
        surface(X,Y+A*.19,A*.38,1,'#e1eff458');
        c.fillStyle='#bee1ec2c';c.beginPath();c.moveTo(X,Y);
        c.lineTo(X+A*.4,Y);c.lineTo(X+A,Y+B*.64);
        c.lineTo(X+A,Y+B*.85);c.fill();
      }
      if(shop&&j===rows-1){
        for(let k=0;k<4;k++){
          const a=Y+B*(.59+.115*k);
          for(let l=0;l<4;l++){
            surface(X+A*(.10+l*.21),a,A*.135,B*.065,pick(['#d29d6d','#81895c','#ce7851','#bfc9bf','#745144'],r));
            fixed(X+A*(.10+l*.21),a,A*.135,B*.065);
          }
          surface(X,a+B*.065,A,2,'#333d39');fixed(X,a+B*.065,A,2);
        }
      }
    }
    ramp(x-4,y+h+4,w+11,12,'#4039305c','#40393000');
    surface(x-6,y+h,w+12,4,'#eee9d9');
    surface(x-6,y+h+4,w+12,2,'#878579');
    fixed(x-6,y+h,w+12,6);
  }
  function boxFlowers(x,y,w){
    surface(x,y,w,12,'#704632');
    surface(x-1,y,w+2,3,'#c27747');
    fixed(x-2,y-20,w+4,32);
    for(let k=0;k<47;k++){
      const X=x+r()*(w-6),Y=y-4-r()*13;
      surface(X,Y,4+r()*4,7+r()*8,pick(['#4d7039','#35492b','#638345'],r));
      if(k%2===0)surface(X,Y,5,4,k%3?'#d04428':'#f6c093');
    }
  }
  function door(x,y,w,h,variant,metal=false){
    const timber=metal?'#485a60':['#7c5037','#64402d','#42645f','#966841'][variant%4];
    surface(x-8,y-7,w+16,h+8,'#332c214b');
    surface(x-3,y-3,w+6,h+3,'#312b28');
    surface(x,y,w,h,timber);
    fixed(x-3,y-3,w+6,h+3);
    const n=metal?2:1;
    for(let j=0;j<n;j++){
      const span=w/n,X=x+span*j;
      const gh=metal?h*.78:variant===1?h*.29:h*.47;
      ramp(X+6,y+7,span-12,gh,'#8eacb4','#2e434b');pane(X+6,y+7,span-12,gh);
      surface(X+span*.43,y+7,3,gh,timber);
      surface(X+6,y+gh*.57,span-12,3,timber);
      surface(X+6,y+gh+13,span-12,h-gh-20,'#00000035');
      surface(X+9,y+gh+16,span-18,h-gh-26,'#ffffff17');
      surface(X+span-7,y+h*.51,3,12,'#e6b964');
    }
    surface(x-5,y+h-5,w+10,5,'#b1aa9c');
    surface(x+w+7,y+h*.42,9,16,'#4d514f');
    surface(x+w+9,y+h*.44,5,3,'#d9cdad');
    surface(x-12,y-11,w+24,6,metal?'#545f62':'#6a5041');
    fixed(x-12,y-11,w+24,6);
  }
  function roller(x,y,w,h,variant){
    const base=pick(['#8a958c','#819092','#bcae91','#8b8b7e','#76685d','#919791'],r);
    surface(x-4,y-4,w+8,h+4,'#333b3d');
    fixed(x-4,y-4,w+8,h+4);
    ramp(x,y,w,h,base,'#535756');
    const horizontal=variant%3!==0;
    for(let i=0;i<(horizontal?h:w);i+=horizontal?12:9){
      if(horizontal){
        surface(x,y+i,w,1.6,'#282e33a0');
        surface(x,y+i+2,w,1,'#ffffff61');
      }else surface(x+i,y,2,h,'#332c1e39');
    }
    if(variant%2===1){
      for(let j=0;j<4;j++)glass(x+w*(.08+j*.22),y+h*.23,w*.176,h*.15,1,1,'office');
    }
    surface(x+5,y+h-9,w-10,5,'#2c3231');
    surface(x+w*.46,y+h*.64,w*.08,3,'#333532');
  }
  function lettershop(id){
    // Four 4:1 illuminated fascias on each of the last eight tiles.
    for(let n=0;n<4;n++){
      const i=(id-56)*4+n,label=streetsData.labels[i],y=n*64;
      if(!label)continue;
      const col='#'+signColour(i).toString(16).padStart(6,'0');
      surface(0,y,256,64,col);
      surface(3,y+3,250,1,'#faf6d988');
      surface(3,y+60,250,1,'#faf6d988');
      const cross=label==='Lekáreň';
      if(cross){
        surface(10,y+27,30,10,'#faf6da');
        surface(20,y+17,10,30,'#faf6da');
      }
      c.save();
      c.fillStyle='#fffaeb';c.font='bold 34px Arial, sans-serif';
      c.textBaseline='middle';c.textAlign='center';
      c.fillText(label.toLocaleUpperCase('sk'),cross?146:128,y+34,cross?196:232);
      c.restore();fixed(0,y,256,64);
    }
  }
  function paint(i){
    surface(0,0,256,256,'#f8f6f2');
    m.fillStyle='#fff';m.fillRect(0,0,256,256);
    if(i>=56){lettershop(i);return;}
    if(i===7){surface(0,0,256,256,'#ffffff');return;}
    if(i<4){
      if(i===0)return;
      if(i===3){
        for(let x=0;x<256;x+=16){
          ramp(x,0,12,256,'#d0d5d3','#fafaf6',true);
          surface(x,0,2,256,'#9b9d97');
        }
      }else{
        const w=i===1?64:32,h=i===1?32:16;
        surface(0,0,256,256,i===1?'#aca9a3':'#d5cdc1');
        for(let y=0;y<256;y+=h)for(let x=y/h%2?-w/2:0;x<256;x+=w){
          const a=round(199+55*r());
          surface(x+1,y+1,w-2,h-2,'rgb('+a+','+a+','+(a-5)+')');
          surface(x+1,y+1,w-2,1,'#ffffff7f');
        }
      }
      return;
    }
    if(i===4||i===5||i===6){
      if(i===4){
        for(let y=0;y<256;y+=32)for(let x=0;x<256;x+=16){
          ramp(x,y,16,32,'#b2a898','#fffdf5',true);
          surface(x,y,3,32,'#5f554432');
          surface(x,y,16,2,'#50493e8c');
          surface(x,y+30,16,2,'#ffffffaa');
          surface(x,y,16,32,'rgba(61,50,45,'+r()*.12+')');
        }
      }else if(i===5){
        for(let y=0;y<256;y+=64)for(let x=0;x<256;x+=128){
          surface(x+1,y+1,126,62,'#6a6f6f2a');
          surface(x,y,128,2,'#7c7c7c');
          surface(x,y,2,64,'#acacac');
        }
      }else{
        for(let x=0;x<256;x+=32){
          surface(x,0,3,256,'#777875');
          surface(x+3,0,2,256,'#ffffff');
          ramp(x+5,0,12,256,'#636d715d','#ffffff00',true);
        }
      }
      return;
    }
    if(i>=8&&i<20){
      const offset=i%4;
      const w=[138,151,108,159][offset],h=[109,123,131,117][offset];
      const x=(256-w)/2,y=61;
      if(i%5===0)surface(x-9,y-9,w+18,h+18,'#8f887952');
      glass(x,y,w,h,offset===2?2:3,1);
      if(i%3===0)boxFlowers(x+8,y+h-12,w*.8);
      if(i%4===0&&i!==8){
        for(const X of [x-27,x+w+6]){
          surface(X,y,20,h,'#576757');
          fixed(X,y,20,h);
          for(let l=0;l<h;l+=6)surface(X,y+l,20,2,'#344e42');
        }
      }
      return;
    }
    if(i<24){door(76,74,95,182,i);return;}
    if(i<32){
      surface(0,0,256,3,'#7166564c');surface(0,3,256,2,'#ffffffa1');
      surface(0,0,2,256,'#52483c28');
      if(i===30){
        glass(48,26,160,197,3,2,'office');
      }else if(i===31){
        door(54,50,148,206,i,true);
      }else{
        const w=i%3===1?186:141;
        if(i%2===1)surface(0,49,256,131,'#846e5531');
        glass((256-w)/2,52,w,123,i%3===1?4:3,1);
      }
      return;
    }
    if(i<35){
      surface(0,0,256,256,'#46382b25');
      glass(24,52,115,123,2,1);
      glass(145,52,84,191,1,1);
      if(i===34)boxFlowers(36,159,86);
      return;
    }
    if(i===35){
      ramp(0,0,256,256,'#fff','#c8c4ba');
      for(let x=0;x<256;x+=16)surface(x,0,3,256,'#635b4b4c');
      surface(0,0,256,9,'#3f4a48');surface(0,246,256,10,'#66655a');
      fixed(0,0,256,9);fixed(0,246,256,10);return;
    }
    if(i<40){roller(20,54,216,202,i);return;}
    if(i<44){
      surface(0,10,256,32,['#bd623c','#486f70','#70514b','#375265'][i-40]);
      fixed(0,10,256,32);
      surface(0,38,256,3,'#f8d37b');
      if(i===43)door(48,55,160,201,1,true);
      else glass(7,55,242,173,3,1,'shop');
      return;
    }
    if(i<48){
      surface(0,0,256,5,'#61594954');
      const inset=i%2===0?10:29;
      glass(inset,39,256-2*inset,145,i===46?4:3,1,i%2===0?'office':'civic');
      return;
    }
    if(i<52){
      for(let x=0;x<256;x+=13)surface(x,0,2,256,'#28343a29');
      if(i===49||i===51)roller(21,62,214,194,i);
      else glass(7,38,242,75,5,1,'office');
      return;
    }
    if(i===52){glass(61,70,134,103,2,1);return;}
    if(i===53){
      surface(43,74,170,112,'#454e50');
      for(let j=0;j<7;j++)surface(45,76+j*15,166,8,'#828985');
      fixed(43,74,170,112);return;
    }
    if(i===54){
      for(let y=0;y<256;y+=16) {
        ramp(0,y,256,14,'#848579','#d3cbbb');
        surface(0,y+14,256,2,'#625f55');
      }
      return;
    }
    if(i===55){
      for(let x=0;x<256;x+=64){
        surface(x,0,32,256,'#fff5dc');fixed(x,0,32,256);
      }
      return;
    }
  }
  const stride=256,side=stride*8;
  const pixels=new Uint8Array(side*side*4);
  // 8-pixel wrapping gutters let the GPU filter along oblique facades.
  const source=Uint16Array.from({length:stride},(_,i)=>floor(((i+232)%240)*256/240));
  for(let id=0;id<64;id++){
    paint(id);
    const art=c.getImageData(0,0,256,256).data,alpha=m.getImageData(0,0,256,256).data;
    const strength=id===7?0:id===5?26:id<7?14:7;
    for(let y=0;y<256;y++){
      let d=((floor(id/8)*256+y)*side+(id%8)*256)*4;
      for(let x=0;x<256;x++){
        const s=(source[y]*256+source[x])*4,n=(r()-.53)*strength;
        pixels[d++]=clamp(art[s]+n,0,255);
        pixels[d++]=clamp(art[s+1]+n,0,255);
        pixels[d++]=clamp(art[s+2]+n,0,255);
        pixels[d++]=alpha[s];
      }
    }
  }
  const map=new T.DataTexture(pixels,side,side);
  map.name='Šaľa • omietky, krytiny a výklady';
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.anisotropy=4;
  map.needsUpdate=true;
  return map;
}

function houseMaterial(){
  const map=townAtlas();
  const mat=new T.MeshLambertMaterial({vertexColors:true,map,shadowSide:T.DoubleSide});
  const night={value:0};
  mat.userData.setNight=f=>night.value=clamp(f||0,0,1);
  if(map){
    const fetchPhoto=(url,color)=>{
      const t=new T.TextureLoader().load(url);
      if(color)t.colorSpace=T.SRGBColorSpace;
      t.wrapS=t.wrapT=T.RepeatWrapping;
      t.anisotropy=4;
      return t;
    };
    const clay=fetchPhoto(tilePhoto,true),occlusion=fetchPhoto(tileOcclusion,false),
      plaster=fetchPhoto(stuccoPhoto,true);
    mat.addEventListener('dispose',()=>{clay.dispose();occlusion.dispose();plaster.dispose();});
    // One wall remains two triangles regardless of its number of windows.
    // The alpha component of the vertex colour selects its atlas tile.
    mat.onBeforeCompile=shader=>{
      shader.uniforms.night=night;
      shader.uniforms.clay={value:clay};
      shader.uniforms.underTiles={value:occlusion};
      shader.uniforms.plaster={value:plaster};
      shader.vertexShader='varying vec2 wall;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nwall = vec2(dot(position.xz,vec2(normal.z,-normal.x)),position.y);');
      shader.fragmentShader=`
        varying vec2 wall;
        uniform float night;
        uniform sampler2D clay;
        uniform sampler2D underTiles;
        uniform sampler2D plaster;
      `+shader.fragmentShader
        .replace('#include <color_fragment>','')
        .replace('#include <map_fragment>',`
          float slot = floor(vColor.a*255.+.5);
          vec2 bay = floor(vMapUv);
          vec3 a = fract((bay.xyx + slot) * vec3(.1031,.11369,.13787));
          a += dot(a,a.yzx+19.19);
          float occupancy = fract((a.x+a.y)*a.z);
          if(slot >= 8. && slot < 20.)slot = 8. + mod(slot,4.) + 4.*floor(3.*occupancy);
          else if(slot >= 24. && slot < 30.)slot = 24. + mod(slot,3.) + 3.*floor(2.*occupancy);
          else if(slot >= 32. && slot < 35.)slot = 32. + floor(3.*occupancy);
          vec2 offset = vec2(mod(slot,8.),floor(slot/8.))*.125;
          vec2 grad = vMapUv*.1171875;
          vec2 st = offset + vec2(.00390625) + fract(vMapUv)*.1171875;
          vec4 ink = textureGrad(map,st,clamp(dFdx(grad),-.022,.022),clamp(dFdy(grad),-.022,.022));
          float shade = .54 + .46*smoothstep(-.31,1.52,wall.y);
          if(slot==4.){
            vec2 tile = vMapUv*vec2(1.41,-1.41);
            vec3 clayColor = texture2D(clay,tile).rgb * vec3(2.28,3.54,6.12);
            float occlusion = texture2D(underTiles,tile).r;
            ink.rgb = mix(clayColor,vec3(dot(clayColor,vec3(.39,.44,.17))),.61)*occlusion;
          }else if(slot>=56.){
            totalEmissiveRadiance+=night*ink.rgb*.82;
          }else if(slot==0.||slot>=8.){
            vec3 grain = texture2D(plaster,wall*.45).rgb;
            float luminosity = clamp(dot(grain,vec3(1.58,3.19,1.16)),.58,1.39);
            shade *= mix(.79+.38*occupancy,mix(1.,luminosity,.62),ink.a);
            // Oblique glazing reflects more of the sky than a head-on pane.
            if(ink.a>.04&&ink.a<.68&&slot>=8.&&slot<53.){
              float glass=smoothstep(.04,.31,ink.a)*(1.-smoothstep(.415,.68,ink.a));
              ink.a*=1.-glass;
              float facing = abs(dot(normalize(vNormal),normalize(vViewPosition)));
              float glint=pow(1.-clamp(facing,0.,1.),2.);
              ink.rgb+=vec3(.09,.15,.19)*glint;
              float lightOn=slot>=40.&&slot<=43.?1.:smoothstep(.42,.54,occupancy);
              vec3 warmth=mix(vec3(1.,.51,.21),vec3(.92,.81,.56),fract(occupancy*5.19));
              totalEmissiveRadiance+=night*glass*lightOn*warmth*(.14+ink.g*.71)*(1.-.53*glint);
            }
          }
          diffuseColor.rgb *= ink.rgb * mix(vec3(1.),vColor.rgb,ink.a) * shade;
        `);
    };
    mat.customProgramCacheKey=()=> 'town-atlas-3';
  }
  return mat;
}

// A square uses one material, indexed, hard-edged vertices and packed
// normals. Positions are relative to the square to retain centimetre detail.
class Cell {
  constructor(x,z){
    this.x=x;this.z=z;
    this.p=[];this.n=[];this.c=[];this.uv=[];this.index=[];
  }
  face(points,col,slot=7,wide=1,high=1,roof=false,coords=null){
    const [a,b,c]=points,dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],
      px=c[0]-a[0],py=c[1]-a[1],pz=c[2]-a[2];
    let x=dy*pz-dz*py,y=dz*px-dx*pz,z=dx*py-dy*px;
    const length=sqrt(x*x+y*y+z*z);
    if(length<.0000001)return;
    const reverse=roof&&y<0;
    const inv=(reverse?-127:127)/length;
    x=round(x*inv);y=round(y*inv);z=round(z*inv);
    const start=this.p.length/3;
    // Whole-tile UV offsets vary the occupants without a discontinuity on the
    // diagonal of a wall. Fragment interpolation retains all frame edges.
    const phase=slot>=8&&slot<56?round((a[0]*x+a[2]*z)*.053)%128:0;
    for(let i=0;i<points.length;i++){
      const q=points[i];
      this.p.push(q[0]-this.x,q[1],q[2]-this.z);
      this.n.push(x,y,z);
      this.c.push(col[0],col[1],col[2],slot);
      if(coords)this.uv.push(coords[i][0],coords[i][1]);
      else this.uv.push(phase+(i===1||i===2?wide:0),i<2?high:0);
      if(i>1){
        if(reverse)this.index.push(start,start+i,start+i-1);
        else this.index.push(start,start+i-1,start+i);
      }
    }
  }
  mesh(mat){
    const geo=new T.BufferGeometry();
    geo.setIndex(this.index);
    geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    geo.setAttribute('normal',new T.Int8BufferAttribute(this.n,3,true));
    geo.setAttribute('color',new T.Uint8BufferAttribute(this.c,4,true));
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,mat);
    mesh.name='Šaľa • '+this.x+' / '+this.z;
    mesh.position.set(this.x,0,this.z);
    mesh.matrixAutoUpdate=false;
    mesh.updateMatrix();
    mesh.receiveShadow=true;
    mesh.castShadow=true;
    return mesh;
  }
}

function inside(ring,x,z){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a.y>z)!==(b.y>z)&&x<(b.x-a.x)*(z-a.y)/(b.y-a.y)+a.x)hit=!hit;
  }
  return hit;
}
function readRing(points,hole){
  const ring=[];
  for(let i=0;i<points.length;i+=2){
    const p=new T.Vector2(points[i]*.1,points[i+1]*.1);
    if(!ring.length||!p.equals(ring.at(-1)))ring.push(p);
  }
  if(ring.length>1&&ring[0].equals(ring.at(-1)))ring.pop();
  if((T.ShapeUtils.area(ring)<0)!==hole)ring.reverse();
  return ring;
}

// Orient the roof along the long axis of a tight bounding rectangle,
// not the map grid. The actual outline and any holes are never replaced.
function envelope(ring){
  let best=Infinity,axis;
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length];
    const d=a.distanceTo(b);
    if(d<.02)continue;
    const x=(b.x-a.x)/d,z=(b.y-a.y)/d;
    let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
    for(const p of ring){
      const u=p.x*x+p.y*z,v=-p.x*z+p.y*x;
      u0=min(u0,u);u1=max(u1,u);v0=min(v0,v);v1=max(v1,v);
    }
    const area=(u1-u0)*(v1-v0);
    if(area>=best)continue;
    best=area;
    if(v1-v0>u1-u0)axis={x:-z,z:x,u0:v0,u1:v1,v0:-u1,v1:-u0};
    else axis={x,z,u0,u1,v0,v1};
  }
  if(!axis)return null;
  axis.length=axis.u1-axis.u0;
  axis.width=axis.v1-axis.v0;
  return axis;
}

function streets(roads){
  if(!roads?.length)return null;
  const bins=new Map(),scale=1/32;
  for(const [kind,,flags,points] of roads){
    if(kind>6||(flags&3))continue;
    for(let i=2;i<points.length;i+=2){
      const a=points[i-2]*.1,b=points[i-1]*.1,x=points[i]*.1,z=points[i+1]*.1;
      const len=(x-a)**2+(z-b)**2;
      if(len<.01)continue;
      const edge={x:a,z:b,dx:x-a,dz:z-b,inv:1/len,cost:kind>3?3:0,kind};
      const l=floor(min(a,x)*scale),r=floor(max(a,x)*scale);
      const t=floor(min(b,z)*scale),u=floor(max(b,z)*scale);
      for(let j=t;j<=u;j++)for(let k=l;k<=r;k++){
        const key=j*2048+k;
        let bin=bins.get(key);
        if(!bin)bins.set(key,bin=[]);
        bin.push(edge);
      }
    }
  }
  return (x,z,nx,nz,edge)=>{
    let best=48;
    const ix=floor(x*scale),iz=floor(z*scale);
    for(let j=iz-1;j<=iz+1;j++)for(let k=ix-1;k<=ix+1;k++){
      const edges=bins.get(j*2048+k);
      if(!edges)continue;
      for(const q of edges){
        const t=clamp(((x-q.x)*q.dx+(z-q.z)*q.dz)*q.inv,0,1);
        const dx=q.x+t*q.dx-x,dz=q.z+t*q.dz-z;
        const d=sqrt(dx*dx+dz*dz);
        const dot=(dx*nx+dz*nz)/(d+.01);
        const cost=d+(1-dot)*9+q.cost;
        if(dot>.24&&cost<best){
          best=cost;
          // Capture the perpendicular setback only on long, parallel segments.
          const parallel=abs(q.dx*nx+q.dz*nz)*sqrt(q.inv)<.2;
          edge.setback=dot>.96&&parallel&&q.kind<5?d-widths[q.kind]:0;
          edge.pavement=q.kind<4?1.39:0;
        }
      }
    }
    return best;
  };
}

function building(record,skip,street,id){
  const [height,use,raw,...insideRings]=record;
  const ring=readRing(raw,false);
  if(ring.length<3||height<=0)return null;
  const holes=insideRings.map(a=>readRing(a,true)).filter(q=>q.length>2);
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  for(const p of ring){
    minX=min(minX,p.x);maxX=max(maxX,p.x);minZ=min(minZ,p.y);maxZ=max(maxZ,p.y);
  }
  for(const [x,z] of skip){
    if(x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ&&inside(ring,x,z)&&!holes.some(h=>inside(h,x,z)))return null;
  }
  const axis=envelope(ring);
  if(!axis||axis.width<.08)return null;
  const area=T.ShapeUtils.area(ring)+holes.reduce((v,p)=>v+T.ShapeUtils.area(p),0);
  const x=(minX+maxX)/2,z=(minZ+maxZ)/2,h=height*.1;
  const seed=Math.imul(raw[0],475631)^Math.imul(raw[1],3676417)^Math.imul(height,10313);
  const r=noise(seed);
  const source=levelsByBuilding.get(id),retail=shopByBuilding.get(id),shape=source?.type||0;
  const works=use===4||use===5||(!use&&area>550&&h<11);
  const shop=use===6||use===9;
  const publicHall=use===7||use===8||use===10;
  const tower=use===2||(!works&&!shop&&!publicHall&&h>12.2);
  const garage=(!retail&&!tower&&!shop&&!publicHall&&!works)&&(use===3||(!use&&h<4.2)||area<26);
  const house=!(works||shop||publicHall||tower||garage);
  const kind=works?'works':garage?'utility':house?'house':'panel';
  const base=pick(palette[kind],r),accent=pick(palette.accent,r);
  const roofable=shape!==3&&(shape||house||garage||works||tower&&h<10.8&&area<520||publicHall&&area<230);
  let rise=0;
  if(roofable&&h>3.9&&axis.width>2.65&&!holes.length){
    const slope=works?.124:garage?.181:.289+.101*r();
    const minWall=source?.levels?max(2.6,source.levels*2.52):2.95;
    rise=min(h*.423,axis.width*slope,max(0,h-minWall),works||garage?2.16:3.74);
  }
  const eave=h-rise;
  const hip=rise>.5&&(shape?shape===2||shape===4||shape===5:!works&&!garage&&r()>.39);
  const planes=[];
  const {x:ux,z:uz,u0,u1,v0,v1,width,length}=axis;
  if(rise>0){
    planes.push(p=>(-p.x*uz+p.y*ux-v0)*2/width,
                p=>(v1+p.x*uz-p.y*ux)*2/width);
    if(hip){
      const cut=shape===4?length*.5:min(length*.42,width*(.26+.2*r()));
      planes.push(p=>(p.x*ux+p.y*uz-u0)/cut,p=>(u1-p.x*ux-p.y*uz)/cut);
    }
  }
  const floors=source?.levels||(works?1:max(1,round(eave/(shop||publicHall?3.72:house?3.57:3.01))));
  const cover=rise>0&&!works&&!garage?'roof':works||garage?'metal':'bitumen';
  const fallback=pick(palette[cover],r),photo=roofs.colour[id];
  const roofColor=photo?new T.Color(fallback).lerp(new T.Color(photo),.82).getHex():fallback;
  const roofSlot=cover==='roof'?4:cover==='metal'?6:5;
  const edges=[];
  let front=-1,best=Infinity;
  for(const contour of [ring,...holes]){
    for(let i=0;i<contour.length;i++){
      const a=contour[i],b=contour[(i+1)%contour.length];
      const length=a.distanceTo(b);
      if(length<.01)continue;
      const nx=(b.y-a.y)/length,nz=(a.x-b.x)/length;
      const main=contour===ring;
      const edge={a,b,nx,nz,length,main};
      if(main&&length>2.28){
        const cx=(a.x+b.x)*.5,cz=(a.y+b.y)*.5;
        const away=retail?min(3,Math.hypot(retail.x-cx,retail.z-cz)*.09):0;
        const cost=(street?street(cx,cz,nx,nz,edge):0)-min(19,length)*.29+away;
        if(cost<best){best=cost;front=edges.length;}
      }
      edges.push(edge);
    }
  }
  return {x,z,h,axis,area,ring,holes,edges,front,seed,base,accent,rise,eave,planes,retail,
    floors,roofColor,roofSlot,house,works,garage,tower,shop,publicHall,use};
}

function wall(g,edge){
  const {b:origin,nx,nz,length:L}=edge;
  const at=(u,y,v=0)=>[origin.x+u*nz+v*nx,y,origin.y-u*nx+v*nz];
  function panel(l,r,low,high,tile,col,count=1,rows=1,depth=0){
    if(high-low<.001||r-l<.001)return;
    g.face([at(l,low,depth),at(r,low,depth),at(r,high,depth),at(l,high,depth)],
      col,tile,count,rows);
  }
  function lip(l,r,y,h,d,col,finish=false,slot=7,count=1){
    const top=y+h;
    panel(l,r,y,top,slot,shade(col),count,1,d);
    g.face([at(l,top,d),at(r,top,d),at(r,top),at(l,top)],shade(col,1.08));
    g.face([at(l,y),at(r,y),at(r,y,d),at(l,y,d)],shade(col,.66));
    if(finish){
      g.face([at(l,y),at(l,y,d),at(l,top,d),at(l,top)],shade(col,.78));
      g.face([at(r,y,d),at(r,y),at(r,top),at(r,top,d)],shade(col,.78));
    }
  }
  function box(l,r,low,top,back,d,col){
    if(r-l<.002||top-low<.002||d-back<.002)return;
    const c=shade(col);
    panel(l,r,low,top,7,c,1,1,d);
    if(abs(back)>.002)g.face([at(l,top,back),at(r,top,back),at(r,low,back),at(l,low,back)],shade(col,.72));
    g.face([at(l,top,d),at(r,top,d),at(r,top,back),at(l,top,back)],shade(col,1.08));
    g.face([at(l,low,back),at(r,low,back),at(r,low,d),at(l,low,d)],shade(col,.58));
    g.face([at(l,low,back),at(l,low,d),at(l,top,d),at(l,top,back)],shade(col,.83));
    g.face([at(r,low,d),at(r,low,back),at(r,top,back),at(r,top,d)],shade(col,.83));
  }
  return {at,panel,lip,box,L};
}

function signBoard(g,edge,id,x){
  const {at,box,L}=wall(g,edge),{level}=edge.detail;
  const h=min(.84,level*.18,L*.217),w=4*h,l=clamp(x-w/2,.055,L-w-.055),r=l+w;
  const y=level*.80+.325,top=y+h,slot=56+floor(id/4),v=(id%4)*.25;
  box(l-.05,r+.05,y-.036,top+.036,0,.146,0x353c3e);
  const corners=[at(l,y,.152),at(r,y,.152),at(r,top,.152),at(l,top,.152)];
  g.face(corners,shade(0xffffff),slot,1,1,false,
    [[.004,v+.246],[.996,v+.246],[.996,v+.004],[.004,v+.004]]);
}

// Clip each roof triangle to the lower envelope of two (gable) or four
// (hip) planes. Concave wings and through-courtyards retain the source mesh.
function roofPatch(points,planes,index){
  const plane=planes[index];
  let out=points;
  for(let j=0;j<planes.length;j++){
    if(j===index)continue;
    const other=planes[j],input=out;
    out=[];
    let a=input.at(-1),da=plane(a)-other(a);
    for(const b of input){
      const db=plane(b)-other(b);
      if((da<0&&db>0)||(da>0&&db<0)){
        const q=a.clone().lerp(b,da/(da-db));
        if(!out.length||out.at(-1).distanceToSquared(q)>1e-14)out.push(q);
      }
      if(db<=0&&(!out.length||out.at(-1).distanceToSquared(b)>1e-14))out.push(b);
      a=b;da=db;
    }
    if(out.length>1&&out.at(-1).distanceToSquared(out[0])<1e-14)out.pop();
    if(out.length<3)return null;
  }
  return out;
}

function roof(g,b){
  const {ring,holes,axis,roofColor,roofSlot,planes,h,rise,eave}=b;
  const corners=ring.concat(...holes);
  const faces=T.ShapeUtils.triangulateShape(ring,holes);
  const col=shade(roofColor);
  const size=roofSlot===4?2.82:5.4;
  const uv=p=>[(p.x*axis.x+p.y*axis.z-axis.u0)/size,(-p.x*axis.z+p.y*axis.x-axis.v0)/size];
  const xyz=p=>[p.x,h,p.y];
  const start=g.p.length;
  let best=0,peak=0;
  for(const ids of faces){
    const tri=ids.map(i=>corners[i]);
    if(!planes.length)g.face(tri.map(xyz),col,roofSlot,1,1,true,tri.map(uv));
    else for(let j=0;j<planes.length;j++){
      const q=roofPatch(tri,planes,j);
      if(!q)continue;
      const pts=q.map(p=>{
        const height=eave+rise*clamp(planes[j](p),0,1);
        peak=max(peak,height);
        return [p.x,height,p.y];
      });
      g.face(pts,col,roofSlot,1,1,true,q.map(p=>j<2?uv(p):uv(p).reverse()));
    }
    if(rise>.8&&b.house||!rise&&b.area>95){
      const [a,c,d]=tri;
      const area=abs((a.x-d.x)*(c.y-d.y)-(a.y-d.y)*(c.x-d.x))*.5;
      if(area>best){
        best=area;
        b.anchor=new T.Vector2((a.x+c.x+d.x)/3,(a.y+c.y+d.y)/3);
      }
    }
  }
  // On a U-shaped house the nominal ridge may lie in the open yard.
  // Lift the eaves only enough for the highest real facet to match the survey.
  if(peak&&h-peak>.00001){
    for(let i=start+1;i<g.p.length;i+=3)g.p[i]+=h-peak;
    b.eave+=h-peak;
  }
}

function pitchedWall(g,b,edge){
  const {planes,eave,rise}=b;
  if(!rise)return;
  const {a,b:end}=edge;
  for(let i=0;i<planes.length;i++){
    const p=planes[i];
    let lo=0,hi=1;
    for(let j=0;j<planes.length;j++){
      if(j===i)continue;
      const d0=p(a)-planes[j](a),d1=p(end)-planes[j](end);
      if(d0>0&&d1>0){hi=0;break;}
      if(d0>0)lo=max(lo,d0/(d0-d1));
      if(d1>0)hi=min(hi,d0/(d0-d1));
    }
    if(hi-lo<.00001)continue;
    const u=a.clone().lerp(end,lo),v=a.clone().lerp(end,hi);
    const y=eave+rise*clamp(p(u),0,1),z=eave+rise*clamp(p(v),0,1);
    if(max(y,z)<eave+.001)continue;
    const pts=[[u.x,eave,u.y]];
    if(y>eave+.00001)pts.push([u.x,y,u.y]);
    if(z>eave+.00001)pts.push([v.x,z,v.y]);
    pts.push([v.x,eave,v.y]);
    g.face(pts,shade(b.base),0);
    if(!edge.slopes)edge.slopes=[];
    edge.slopes.push([(1-hi)*edge.length,(1-lo)*edge.length,z,y]);
  }
}

function elevation(g,b,index,r){
  const edge=b.edges[index],f=wall(g,edge),L=edge.length;
  const {floors,eave,house,tower,garage,works,base,accent}=b;
  const front=index===b.front,outer=edge.main,shop=b.shop||!!b.retail&&front;
  const plain=works?3:garage?1:0;
  let bay=house?3.13:garage?3.64:works?6.48:shop?3.97:tower?3.36:4.08;
  const n=max(1,round(L/bay));
  bay=L/n;
  const covered=min(eave,floors*(house?3.57:garage?3.48:works?5.3:5.1));
  const level=covered/floors;
  const broad=outer&&L>max(6,b.axis.width*.69);
  const blank=L<(works?3.4:garage?2.36:1.88)||eave<2.17||
    (!front&&!broad&&r()<.32&&!(edge.setback>0&&edge.setback<13))||(!front&&garage&&r()<.74);
  const bare=shade(base,blank?.95:1);
  const family=8+floor(r()*12),panel=24+floor(r()*6);
  const ordinary=house?family:tower?panel:works?48:garage?36+floor(r()*4):44+floor(r()*4);
  const door=shop?43:house?20+floor(r()*4):garage?36+floor(r()*4):works?49:31;
  const columns=broad&&tower&&floors>2&&n>=4;
  const entry=front&&!blank?floor(n*.5):-1;
  const balconies=[];
  const bottom=shop?40+floor(r()*3):ordinary;
  if(blank){
    f.panel(0,L,0,eave,plain,bare,max(1,round(L/3)),max(1,floors));
  }else{
    // One uninterrupted strip covers repeated bays. Only actual entrances,
    // stair towers and projecting loggias require a break in the strip.
    if(covered<eave)f.panel(0,L,covered,eave,plain,bare,n);
    if(entry<0&&!columns&&!shop){
      f.panel(0,L,0,covered,ordinary,bare,n,floors);
    }else{
      const k=entry<0?n:entry;
      f.panel(0,k*bay,0,level,bottom,bare,k);
      if(k<n){
        f.panel(k*bay,(k+1)*bay,0,level,door,shade(tower?accent:base));
        f.panel((k+1)*bay,L,0,level,bottom,bare,n-k-1);
      }
      if(floors>1){
        let start=0;
        for(let i=0;i<n;i++){
          const stair=i===entry&&tower;
          const balcony=columns&&i!==entry&&(i%4===1||n>8&&i===n-2);
          if(!stair&&!balcony)continue;
          f.panel(start*bay,i*bay,level,covered,ordinary,bare,i-start,floors-1);
          f.panel(i*bay,(i+1)*bay,level,covered,stair?30:32+floor(r()*3),shade(accent),1,floors-1);
          if(balcony)balconies.push(i);
          start=i+1;
        }
        f.panel(start*bay,L,level,covered,ordinary,bare,n-start,floors-1);
      }
    }
  }
  pitchedWall(g,b,edge);
  edge.detail={bay,n,level,entry,balconies,blank,front,bottom,ordinary,door,shop};
}

// A few metres from the pavement the relief of balconies, downspouts,
// parapets and canopies is visible above the painted window modules.
function relief(g,b,edge){
  const {bay,n,level,entry,balconies,front,shop}=edge.detail;
  const {eave,roofColor,accent,base,garage,works,house,tower}=b;
  const {at,panel,lip,L}=wall(g,edge);
  if(!edge.main||L<1.6)return;
  const top=(p)=>b.rise?eave+b.rise*min(...b.planes.map(fn=>fn(p))):eave;
  const a=top(edge.a),d=top(edge.b);
  const middle=top(edge.a.clone().lerp(edge.b,.5));
  const flatEdge=max(a,d,middle)-eave<.14;
  const trim=b.rise?0x65594e:0x777e7a;
  if(flatEdge&&L>2.7){
    const t=eave-min(.125,eave*.09);
    panel(0,L,t-.14,t,7,shade(base,.63),1,1,.024);
    lip(0,L,t,.124,b.rise?.18:.073,b.rise?roofColor:trim);
  }else if(edge.slopes){
    for(const [l,r,yl,yr] of edge.slopes){
      const fascia=[at(l,yl-.163,.088),at(r,yr-.163,.088),at(r,yr,.088),at(l,yl,.088)];
      g.face(fascia,shade(roofColor,.83));
      g.face([fascia[3],fascia[2],at(r,yr),at(l,yl)],shade(roofColor,1.12));
    }
  }
  const plinth=min(level*.117,.46);
  const baseColor=shade(works?0x888981:0xa99c86);
  const pslot=house||garage?1:7;
  const courses=max(1,round(L/2.5));
  if(entry<0)panel(0,L,.009,plinth,pslot,baseColor,courses,.43,.038);
  else{
    panel(0,entry*bay,.009,plinth,pslot,baseColor,courses,.43,.038);
    panel((entry+1)*bay,L,.009,plinth,pslot,baseColor,courses,.43,.038);
  }
  if(front&&L>3.2&&!garage&&(!works||shop)){
    const x=(entry+.5)*bay;
    if(entry>=0){
      const size=min(1.48,bay*.42),height=level*(tower||shop?.845:.752);
      const left=x-size,right=x+size;
      const col=house?0x75513c:0x8a8882;
      if(shop){
        const canopy=b.retail?signColour(b.retail.sign):accent;
        const full=abs(b.seed)%3===0,offset=full?.99:.57;
        const l=max(.05,x-(full?L:bay*1.46)),u=min(L-.05,x+(full?L:bay*1.46));
        const bottom=level*.79,top=bottom+.14;
        panel(l,u,bottom,top,full?55:7,shade(canopy),n*3,1,offset);
        g.face([at(l,top+.11),at(l,top,offset),at(u,top,offset),at(u,top+.11)],
          shade(canopy),full?55:7,n*3,1,true);
        g.face([at(l,bottom+.11),at(u,bottom+.11),at(u,bottom,offset),at(l,bottom,offset)],shade(canopy,.55));
        for(const t of [l,u]){
          const end=[at(t,bottom+.11),at(t,bottom,offset),at(t,top,offset),at(t,top+.11)];
          g.face(t===l?end:end.reverse(),shade(canopy,.78));
        }
        if(b.retail)signBoard(g,edge,b.retail.sign,x);
      }else{
        lip(left,right,height,.13,.735,col,true);
        lip(left-.04,right+.04,.016,.105,.48,0xb7af9f,true);
        panel(left+.06,right-.06,height-.124,height,7,shade(base,.51),1,1,.022);
      }
    }
  }
  if(L>5.5&&flatEdge&&!garage){
    const x=L-.23;
    lip(x-.047,x+.047,.12,eave-.27,.093,trim,true);
  }
  if(house&&L>3.9&&middle>eave+1.23&&abs(a-d)<.45){
    const mid=L*.5;
    panel(mid-.72,mid+.72,eave+.017,eave+1.11,52,shade(base),1,1,.029);
  }
  for(const k of balconies){
    const left=k*bay+.086,right=(k+1)*bay-.086;
    for(let i=1;i<b.floors;i++){
      const y=level*i;
      const rail=shade(accent),back=shade(0xd3cfc5);
      lip(left,right,y-.118,.178,.927,0xd3cfc5,true);
      panel(left,right,y+.06,y+.988,35,rail,1,1,.893);
      for(const x of [left,right]){
        const face=[at(x,y+.06),at(x,y+.06,.893),at(x,y+.988,.893),at(x,y+.988)];
        g.face(x===right?face.reverse():face,back);
      }
      g.face([at(left,y+.988,.893),at(right,y+.988,.893),
        at(right,y+.988,.802),at(left,y+.988,.802)],shade(0x42494a));
    }
  }
}

function chimney(g,b){
  const p=b.anchor;
  if(!p||!b.rise||b.area<42||b.seed%5===0)return;
  const roof=b.eave+b.rise*min(...b.planes.map(f=>f(p)));
  if(b.h-roof<.46)return;
  const dx=b.axis.x,dz=b.axis.z;
  const point=(x,z)=>new T.Vector2(p.x+x*dx-z*dz,p.y+x*dz+z*dx);
  const corners=[point(-.32,-.22),point(.32,-.22),point(.32,.22),point(-.32,.22)];
  if(corners.some(q=>!inside(b.ring,q.x,q.y)))return;
  const crown=[];
  for(let i=0;i<4;i++){
    const a=corners[i],c=corners[(i+1)%4];
    const y0=roof-.39,y1=b.h-.15,y2=b.h-.025;
    g.face([[a.x,y0,a.y],[a.x,y1,a.y],[c.x,y1,c.y],[c.x,y0,c.y]],shade(0xab684c),2,.45,.75);
    g.face([[a.x,y1,a.y],[a.x,y2,a.y],[c.x,y2,c.y],[c.x,y1,c.y]],shade(0x4a4643));
    crown.push([a.x,y2,a.y]);
  }
  g.face(crown,shade(0x706967),53,1,1,true);
}

// Pixel bounds are shared with the atlas above. Near the player the reveals,
// lintels and thresholds project out of the brickwork with the same opening.
function opening(tile){
  if(tile<20){
    const w=[138,151,108,159][tile%4];
    return [(256-w)*.5,61,w,[109,123,131,117][tile%4]];
  }
  if(tile<24)return [76,74,95,182];
  if(tile<30){const w=tile%3===1?186:141;return [(256-w)*.5,52,w,123]}
  if(tile===30)return [48,26,160,197];
  if(tile===31)return [54,50,148,206];
  if(tile<40)return [20,54,216,202];
  if(tile<43)return [7,55,242,173];
  if(tile===43)return [48,55,160,201];
  if(tile<48){const x=tile%2===0?10:29;return [x,39,256-2*x,145]}
  return tile===49||tile===51?[21,62,214,194]:[7,38,242,75];
}

function windowFrame(g,f,b,tile,u,y,bay,level,entry,seed){
  const {panel,lip,at,box}=f;
  const [x,t,w,h]=opening(tile);
  const l=u+bay*x/256,r=l+bay*w/256,top=y+level*(256-t)/256,low=top-level*h/256;
  const shop=tile>=40&&tile<44,metal=tile>=36||tile===31;
  const frame=metal?0x4e5e62:b.house?0xe1d5bc:0xf5f2e8;
  const border=min(bay*(x-1)/256,shop?.048:entry?.091:.065);
  const d=entry?.133:shop?.092:.074;
  const side=shade(frame,.61);
  panel(l-border,l,low,top,7,shade(frame),1,1,d);
  panel(r,r+border,low,top,7,shade(frame),1,1,d);
  for(const a of [l,r]){
    const p=[at(a,low),at(a,low,d),at(a,top,d),at(a,top)];
    g.face(a===l?p.reverse():p,side);
  }
  // A darker lintel and its underside cast an actual thin shadow.
  lip(l-border,r+border,top,min(.095,level*.031),d,frame,entry);
  if(!entry){
    const sill=metal?0xb7b9b1:b.tower?0xd4d8d5:0xede7d7;
    lip(l-border,r+border,low-.063,.069,d+.093,sill,true);
    if(b.house&&seed%6===0&&w>112){
      const m=(l+r)*.5;
      box(m-.35,m+.35,low+.026,low+.186,.04,.235,0x985434);
      box(m-.37,m+.37,low+.153,low+.201,.035,.25,0xbb6d49);
      for(let j=0;j<5;j++){
        const a=m-.334+j*.137;
        box(a,a+.134,low+.20,low+.27+.028*(j%3),.054,.211,j%2?0x47692d:0x6a863a);
        if(j%2===0)box(a+.024,a+.095,low+.262,low+.314,.16,.224,0xb73831);
      }
    }
    return;
  }
  if(b.garage||b.works&&!shop)return;
  // Entrance detailing is in metres, independent of storey proportions.
  const intercom=metal?.20:.13;
  lip(r+.072,r+.072+intercom,1.27,metal?.31:.21,.056,0x434942,true);
  for(let i=0;i<3;i++)panel(r+.109,r+.14,1.31+i*.053,1.332+i*.053,7,shade(0xe4ddbb),1,1,.058);
  const ax=metal?(l+r)*.5-.078:r-.085;
  box(ax-.017,ax+.017,.86,1.22,.04,.082,0xcec6b0);
  for(const y of [.89,1.19])box(ax-.018,ax+.018,y,y+.028,0,.063,0x837b67);
  lip(l-.09,r+.09,.009,.067,.37,0x918c84,true);
  if(b.house&&!shop&&r-l>1.0){
    const col=seed%2?0x505c52:0x735145;
    box(l-.35,l-.108,1.024,1.31,0,.125,col);
    panel(l-.322,l-.132,1.234,1.265,7,shade(0x282620),1,1,.127);
    box(l-.37,l-.09,1.306,1.35,0,.144,col);
  }
  if(!shop&&top+.32<level){
    for(const a of [l+.035,r-.035]){
      box(a-.018,a+.018,top-.074,top,0,.47,0x4e5756);
      box(a-.025,a+.025,top-.28,top-.074,0,.054,0x4e5756);
    }
  }
}

function balconyFinish(f,left,right,y,seed,accent){
  const {panel,box}=f,railing=0x505b5e;
  for(const x of [left+.027,right-.027]){
    box(x-.022,x+.022,y+.059,y+1.079,.871,.916,railing);
    box(x-.018,x+.018,y+1.053,y+1.083,0,.903,railing);
  }
  box(left,right,y+1.053,y+1.094,.858,.928,railing);
  const count=3+seed%2;
  for(let i=1;i<count;i++){
    const x=left+(right-left)*i/count;
    panel(x-.012,x+.012,y+.067,y+1.065,7,shade(railing),1,1,.899);
  }
  if(seed%4===0){
    const a=left+.15,b=a+min(right-left-.3,.91);
    box(a,b,y+.917,y+1.098,.878,1.094,seed%3===0?0x9b543c:accent);
    box(a-.012,b+.012,y+1.052,y+1.111,.862,1.11,0xc17b59);
    box(a+.015,b-.015,y+1.1,y+1.199,.882,1.095,0x547439);
    for(let i=0;i<4;i++){
      const u=a+.042+i*(b-a)*.236;
      box(u,u+.11,y+1.16,y+1.233+(i%2)*.034,.962,1.113,seed%3?0xc04547:0xf1dca5);
    }
  }else if(seed%11===1){
    const h=y+1.132,span=(right-left)*.75;
    box(left+.1,left+.1+span,h,h+.055,.841,.914,0xf7f0df);
    for(let i=0;i<3;i++){
      const u=left+.1+span*i/3;
      panel(u,u+span*.273,h-(.5+i*.06),h+.045,7,
        shade([0x8cadbd,0xede1c5,0xd18c66][i]),1,1,.923);
    }
  }
}

function compressor(f,left,bottom){
  const {box,panel}=f;
  for(const u of [left+.13,left+.66])box(u,u+.036,bottom-.062,bottom,0,.40,0x707678);
  box(left,left+.79,bottom,bottom+.497,.043,.363,0xd9d7c7);
  panel(left+.04,left+.5,bottom+.032,bottom+.46,53,shade(0xcfd4d0),1,1,.368);
  panel(left+.583,left+.716,bottom+.39,bottom+.433,7,shade(0x548290),1,1,.368);
  box(left+.731,left+.766,bottom-.282,bottom,.01,.095,0x99978b);
}

function frontYard(g,f,b,edge){
  const {setback:d,pavement}=edge,{entry,bay,shop}=edge.detail;
  if(entry<0||!d||d<1.6||d>17||b.works||b.garage)return;
  const {L,at,box}=f,c=(entry+.5)*bay;
  const half=min(c-.08,L-c-.08,b.house&&!shop?.71:b.tower?1.20:1.75);
  const far=max(.4,d-.07);
  // A short drive meets the pavement. Keep it close to the terrain and
  // below the kerb, including the tapered ends of the adjoining slabs.
  const quad=(l,r,y,v0,v1,col,id=1,sx=1,sz=1)=>g.face(
    [at(l,y,v1),at(r,y,v1),at(r,y,v0),at(l,y,v0)],shade(col),id,sx,sz,true);
  if(shop||b.publicHall){
    quad(0,L,.0053,0,far,0xc6beb1,1,L*.51,far*.66);
    quad(c-half,c+half,.0062,0,far,0xd7d1c1,1,half,far*.66);
  }else{
    quad(c-half,c+half,.0059,0,far,0xb8b3a5,1,1,far*.65);
    for(const x of [c-half,c+half])quad(x-.063,x+.063,.0071,0,far,0xdbd6c6,7);
  }
  if(!b.house||shop||L<5.4||d<4.2||d>12.2||abs(b.seed)%6===1)return;
  const v=d-pavement-.36;
  if(v<2.1)return;
  const metal=abs(b.seed)%2?0x535f5b:0x654e3f;
  const wall=abs(b.seed)%3?0xb6ab99:0xab856b;
  for(const [a,end] of [[.11,c-half-.12],[c+half+.12,L-.11]]){
    if(end-a<1.21)continue;
    const count=Math.ceil((end-a)/2.56),span=(end-a)/count;
    box(a,end,-.02,.315,v-.145,v+.065,wall);
    for(let i=0;i<=count;i++){
      const x=a+i*span;
      box(x-.12,x+.12,.002,1.225,v-.174,v+.12,wall);
      box(x-.147,x+.147,1.224,1.301,v-.203,v+.15,0x837d75);
      if(i<count){
        const l=x+.1,r=x+span-.1;
        for(let j=0;j<5;j++)box(l,r,.372+j*.175,.497+j*.175,v-.044,v+.017,metal);
      }
    }
  }
}

function fineFacade(g,b,edge){
  const {bay,n,level,entry,balconies,front,bottom,ordinary,door,blank}=edge.detail;
  const f=wall(g,edge),{L,box,panel}=f;
  const {house,tower,eave,works,garage}=b;
  if(!blank){
    for(let i=0;i<n;i++)for(let j=0;j<b.floors;j++){
      const left=i*bay,y=j*level;
      const seed=abs(b.seed+4253*i+7997*j);
      if(j&&balconies.includes(i)){
        balconyFinish(f,left+.086,left+bay-.086,y,seed,b.accent);
        continue;
      }
      const tile=j?(i===entry&&tower?30:ordinary):i===entry?door:bottom;
      windowFrame(g,f,b,tile,left,y,bay,level,i===entry&&!j,seed);
      if(j&&tile!==30&&tower&&seed%16===0&&bay>2.9)
        compressor(f,left+.17,y+.24);
    }
    if(front)frontYard(g,f,b,edge);
  }
  if(!garage&&!works&&L>5.5){
    const a=pt=>eave+b.rise*min(...b.planes.map(fn=>fn(pt)));
    const flat=!b.rise||max(a(edge.a),a(edge.b),a(edge.a.clone().lerp(edge.b,.5)))<eave+.14;
    if(flat){
      const x=L-.23;
      if(house)box(-.047,L+.048,eave-.154,eave-.051,.142,.263,0x645e58);
      box(x-.062,x+.062,.024,.237,0,.135,0x5e5955);
      box(x-.063,x+.063,eave-.336,eave-.132,0,.178,0x72685d);
      for(let y=.35;y<eave-.33;y+=2.79)box(x-.056,x+.056,y,y+.066,0,.123,0x514f4b);
    }
    if(tower){
      for(let j=1;j<b.floors;j++){
        const y=j*level;
        panel(0,L,y-.043,y-.007,7,shade(0x9b998d),1,1,.013);
      }
    }
  }
}

function roofFurniture(g,b){
  const p=b.anchor;
  if(!p||b.area<85)return;
  const e={nx:b.axis.x,nz:b.axis.z,b:p,length:4};
  const {box,panel}=wall(g,e);
  const r=noise(b.seed^1411);
  // Only install structures whose support points all lie on the surveyed roof.
  const fits=(w,d)=>{
    for(const x of [-w,w])for(const z of [-d,d]){
      const u=p.x+x*e.nz+z*e.nx,v=p.y-x*e.nx+z*e.nz;
      if(!inside(b.ring,u,v)||b.holes.some(q=>inside(q,u,v)))return false;
    }
    return true;
  };
  if(b.rise){
    if(!b.house||r()>.35||!fits(.73,.7))return;
    const h=b.eave+b.rise*min(...b.planes.map(fn=>fn(p)));
    const y=max(h+.82,b.h)+.55;
    box(-.024,.024,h-.66,y,.55,.598,0x484f52);
    box(-.42,.42,y-.052,y,.54,.601,0x9da098);
    for(let j=0;j<5;j++){
      const x=-.36+j*.174;
      box(x,x+.019,y,y+.024,.25+j*.035,.91-j*.035,0x827d72);
    }
    return;
  }
  if(!fits(1.02,1.27))return;
  const y=b.h-.006;
  if(b.tower&&b.floors>=4&&fits(2,1.78)){
    box(-1.83,1.83,y,y+1.79,-1.62,1.62,b.base);
    box(-1.91,1.91,y+1.77,y+1.914,-1.70,1.70,0x686b66);
    panel(-1.15,1.15,y+.54,y+1.51,53,shade(0xbabeba),3,1,1.633);
    box(-.039,.039,y+1.82,y+4.24,.39,.472,0x626461);
    for(let i=0;i<3;i++){
      const u=.4+i*.193;
      box(-.48,.48,y+3.46+u*.48,y+3.50+u*.48,.402,.455,0x828684);
    }
  }else if(!b.garage){
    box(-.94,.94,y,y+.23,-1.12,1.12,0x6a6d68);
    box(-.84,.84,y+.23,y+1.07,-1.04,1.04,0xc0c0b9);
    panel(-.75,.75,y+.25,y+1.026,53,shade(0xadb2ad),2,1,1.054);
    box(-.92,.92,y+1.07,y+1.129,-1.104,1.104,0x92958f);
    for(const x of [-.54,.54])box(x-.099,x+.099,y+1.1,y+1.53,.3,.49,0x777e7a);
  }
}

// Heavy relief is allocated by street segment, not for the whole town.
// Cache a ring beyond the draw radius to avoid churn while turning around.
function nearHouses(group,mat){
  const grid=new Map(),active=new Set();
  const bucket=(x,z)=>{
    const i=floor(x/detailSide),j=floor(z/detailSide),key=j*2048+i;
    let item=grid.get(key);
    if(!item)grid.set(key,item={x:(i+.5)*detailSide,z:(j+.5)*detailSide,walls:[],tops:[]});
    return item;
  };
  function register(b){
    if(b.anchor)bucket(b.anchor.x,b.anchor.y).tops.push(b);
    for(const edge of b.edges){
      if(!edge.main||edge.length<1.6)continue;
      bucket((edge.a.x+edge.b.x)*.5,(edge.a.y+edge.b.y)*.5).walls.push([b,edge]);
    }
  }
  function release(tile){
    if(tile.mesh){tile.mesh.removeFromParent();tile.mesh.geometry.dispose();tile.mesh=null}
    active.delete(tile);
  }
  function show(tile){
    const g=new Cell(tile.x,tile.z);
    for(const [b,edge] of tile.walls)fineFacade(g,b,edge);
    for(const b of tile.tops)roofFurniture(g,b);
    active.add(tile);
    if(!g.index.length)return;
    const mesh=tile.mesh=g.mesh(mat);
    mesh.name='Šaľa • detail ulice';
    group.add(mesh);
  }
  let prevX=Infinity,prevZ=Infinity,prevY=Infinity,prevQuality,unfinished=false;
  function tick(p,quality){
    const moved=(p.x-prevX)**2+(p.z-prevZ)**2+(p.y-prevY)**2;
    if(!unfinished&&moved<4&&prevQuality===quality)return;
    prevX=p.x;prevZ=p.z;prevY=p.y;prevQuality=quality;unfinished=false;
    const high=quality==='high',d=high?74:quality==='medium'?52:26;
    const dist=(d+detailSide*.697),visible=dist*dist,keep=(dist+46)**2;
    const h=max(0,p.y-17)**2;
    const d2=tile=>(p.x-tile.x)**2+(p.z-tile.z)**2+h;
    for(const tile of active){
      const r=d2(tile);
      if(r>keep){release(tile);continue}
      if(tile.mesh){tile.mesh.visible=r<visible;tile.mesh.castShadow=high&&r<82**2}
    }
    if(h>=visible)return;
    const waiting=[];
    for(let i=floor((p.x-dist)/detailSide);i<=floor((p.x+dist)/detailSide);i++)
      for(let j=floor((p.z-dist)/detailSide);j<=floor((p.z+dist)/detailSide);j++){
        const tile=grid.get(j*2048+i);
        if(tile&&!active.has(tile)&&d2(tile)<visible)waiting.push(tile);
      }
    waiting.sort((a,b)=>d2(a)-d2(b));
    const budget=moved>10000?waiting.length:2;
    for(let i=0;i<waiting.length;i++){
      if(i>=budget){unfinished=true;break}
      const tile=waiting[i];
      show(tile);
      if(tile.mesh)tile.mesh.castShadow=high&&d2(tile)<82**2;
    }
  }
  function dispose(){
    for(const tile of active)release(tile);
    grid.clear();
  }
  return {register,tick,dispose};
}

function buildSquare(group,x,z,blocks,mat){
  const g=new Cell(x,z);
  for(const b of blocks){
    roof(g,b);
    const r=noise(b.seed^56123);
    for(let i=0;i<b.edges.length;i++)elevation(g,b,i,r);
  }
  const base=g.index.length;
  for(const b of blocks){
    chimney(g,b);
    for(const edge of b.edges)relief(g,b,edge);
  }
  const mesh=g.mesh(mat);
  group.add(mesh);
  mesh.geometry.setDrawRange(0,base);
  const bound=mesh.geometry.boundingSphere;
  return {mesh,base,total:g.index.length,x:x+bound.center.x,z:z+bound.center.z,r:bound.radius};
}

export function makeHouses(buildList,replaceBuildings=[],roads=[]){
  const group=new T.Group();
  group.name='Šaľa • domy a sídliská';
  const skipped=[...replaceBuildings,...waterfront.replace,...rail.replace];
  const street=streets(roads),bySquare=new Map(),cells=[];
  let buildings=0;
  const surveyed=buildList.length===roofs.colour.length;
  for(let id=0;id<buildList.length;id++){
    const b=building(buildList[id],skipped,street,surveyed?id:-1);
    if(!b)continue;
    const i=floor(b.x/tileSide),j=floor(b.z/tileSide);
    const key=j*2048+i;
    let tile=bySquare.get(key);
    if(!tile)bySquare.set(key,tile={x:(i+.5)*tileSide,z:(j+.5)*tileSide,list:[]});
    tile.list.push(b);buildings++;
  }
  const mat=houseMaterial(),detail=nearHouses(group,mat);
  for(const {x,z,list} of bySquare.values()){
    cells.push(buildSquare(group,x,z,list,mat));
    for(const b of list)detail.register(b);
    list.length=0;
  }
  bySquare.clear();
  group.userData.buildingCount=buildings;
  group.userData.setNight=mat.userData.setNight;
  group.userData.tick=(camera,quality='high')=>{
    const p=camera.position||camera;
    detail.tick(p,quality);
    const range=quality==='high'?2550:quality==='medium'?1890:1370;
    const visibility=max(range,p.y*3.1);
    const near=quality==='high'?285:quality==='medium'?189:109;
    for(const c of cells){
      const dx=c.x-p.x,dz=c.z-p.z,dist2=dx*dx+dz*dz;
      c.mesh.visible=dist2<(visibility+c.r)**2;
      if(!c.mesh.visible)continue;
      c.mesh.castShadow=quality!=='low'&&dist2<(270+c.r)**2;
      const detail=p.y<near*1.36&&dist2<(near+c.r)**2;
      c.mesh.geometry.setDrawRange(0,detail?c.total:c.base);
    }
  };
  group.userData.dispose=()=>{
    group.removeFromParent();
    detail.dispose();
    for(const c of cells)c.mesh.geometry.dispose();
    cells.length=0;
    mat.map?.dispose();
    mat.dispose();
    group.clear();
  };
  return group;
}
