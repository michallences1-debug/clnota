import fs from 'node:fs';import {pathToFileURL} from 'node:url';const im=f=>import(pathToFileURL(process.cwd()+'/src/'+f).href);
const {expandVah}=await im('vah.js'),{Town}=await im('town.js'),{Skipper}=await im('skipper.js'),C=await im('config.js');
const c={};for(const n of ['data','fyzika'])new Function('window',fs.readFileSync('../'+n+'.js','utf8'))(c);export const base=await expandVah(c.VAH,c.FYZ);
const ticho=()=>{},R=Math.PI/180;
// voda: hladká rieka bez prúdu (všetko je voči vode), vlny a vietor zo severu
export function plav(cfg,{H,T,vietor,naraz,rel=0,sek=300,seed=0,tak='padla',kryt=0,zadok=0,vylieva=0,kotva=false,hlbka=8}){
 const v=Object.create(base);v.flow=()=>({s:0,dx:0,dz:-1,speed:0,depth:hlbka,km:null,river:'x'});v.river={hladina:0,nastav:ticho};
 const s=new Town(v);s.launch=(x,z)=>({x,z,y:-1.7,yaw:0});s.lockPosition=ticho;s.boatReadout=ticho;s.boatBlock=()=>null;s.jump(0,0,'boat');s.convergence=0;
 const p=C.configuration({people:3,planV2:true,ribWidth:45,ribHeight:40,hullMass:109,cargo:85,windBearing:0,currentScale:0,...cfg});p.manualSea=true;p.height=H;p.period=T;p.wind=vietor;p.gust=(naraz/vietor-1)*100;
 const sim=new Skipper(s,C.configuration({...p,height:0,wind:0,gust:0}));Object.assign(s.config,{manualSea:true,height:H,period:T,wind:vietor,gust:p.gust,windBearing:0,...(cfg.tvrdo||{})});
 sim.select({motor:tak==='motor',paddle:tak==='padla',sail:null});sim.running=true;
 let x=seed*7919+13;const rnd=()=>(x=(x*16807)%2147483647)/2147483647;for(let i=0;i<14;i++)s.hydro.phases[i]=rnd()*6.283;
 const ciel=rel*R;s.yaw=ciel;s.ship.a=Math.PI/2-ciel;const yaw0=s.yaw;
 let zz=0,voda=0,naliate=0,mr=0,mk=9,rib=0,dno=0,sr=0,n=0,smer=0;const dt=1/60;
 for(let i=0;i<sek*60&&!sim.loss;i++){const pred=s.litres;const e=Math.atan2(Math.sin(s.yaw-ciel),Math.cos(s.yaw-ciel));smer=Math.max(smer,Math.abs(e)/R);
  if(tak==='motor')s.throttle=globalThis.PLYN??.45;const nab=Math.min(1,.05+i/3600);s.config.height=H*nab;s.config.period=T*Math.sqrt(nab)*.5+T*.5;s.config.wind=vietor*nab;
  sim.step({boost:tak==='padla',lean:0,brake:false,hand:false,gas:0,steer:Math.max(-1,Math.min(1,-e*3))},dt,ticho);
  if(kotva){ // vlečná kotva zo šnúry na prove: drží provu do vetra, čln pomaly cúva
   const a=s.yaw-ciel,w=ciel+.21*Math.sin(i*dt*.5)-0;s.ship.w*=.96;s.ship.a+=(a-(w-ciel))*.03;s.ship.u=Math.max(-.5,Math.min(.3,s.ship.u));}
  const h=s.hydro,pri=Math.max(0,s.litres-pred),tz=h.inflow>1e-9?Math.min(1,(h.transomIngress||0)/h.inflow):0,vn=pri*(tz*(1-zadok)+(1-tz)*(1-kryt));naliate+=vn;zz+=pri*tz*(1-zadok);if(!sim.loss)s.litres=Math.max(0,pred+vn-vylieva*dt*(s.litres>3?1:0));
  voda=Math.max(voda,s.litres);mr=Math.max(mr,Math.abs(s.roll)/R);mk=Math.min(mk,s.margin);const k=s.structure;if(k&&i>3600){rib=Math.max(rib,k.rib.ratio);dno=Math.max(dno,k.bottom.ratio)}if(i>sek*30){sr+=s.ship.u;n++}}
 return{strata:sim.loss,cas:sim.elapsed,voda,naliate:naliate/sim.elapsed*60,zadkom:zz/Math.max(1e-9,naliate),naklon:mr,okraj:mk*100,rib,dno,v:n?sr/n*3.6:null,smer,bok:s.freeboard*100,ponor:s.draft*100,m:s.hydro.mass}}
export {C};
