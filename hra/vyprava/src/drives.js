// 'power' indexes a compatible hull model. Paddle, outboard and rig switches
// remain independent. Old checkpoints carry only the original 'power' field.
export const rig=s=>s.power==='sail'||s.power==='reef'?s.power:null;
export const engine=s=>s.motorOn??s.power==='motor';
export const paddles=s=>s.paddleOn??s.power==='paddle';
export function arrangement(s){
 return {motor:engine(s),paddle:paddles(s),sail:rig(s)};
}
export function setDrives(s,d){
 const motor=!!(d.motor&&s.config?.motor!==false);
 if(!motor||!engine(s))s.throttle=0;
 s.motorOn=motor;s.paddleOn=!!d.paddle;
 s.power=d.sail==='sail'||d.sail==='reef'?d.sail:motor?'motor':'paddle';
 if(!d.sail)s.boom=0;
 if(!s.paddleOn)s.stroke=0;
 for(const crew of [s.crewInput,s.soloInput])if(crew){
   for(const [i,a] of crew.entries())if(a&&(!s.paddleOn||!i&&motor)){
    a.stroke=a.phase=a.pull=0;a.reverse=false;
   }
 }
}
export function single(m){
 return {motor:m==='motor',paddle:m==='paddle',sail:m==='sail'||m==='reef'?m:null};
}
export function nextDrive(s,m){
 const d=arrangement(s);
 if(m==='motor'||m==='paddle')d[m]=!d[m];
 if(m==='sail')d.sail=d.sail==='sail'?'reef':d.sail==='reef'?null:'sail';
 if(m==='reef')d.sail='reef';
 if(m==='lower')d.sail=null;
 return d;
}
export function driveText(s){
 return [paddles(s)&&'Pádla',rig(s)&&(s.power==='sail'?'Plachta':'Skrátená plachta'),engine(s)&&'Motor'].filter(Boolean).join(' + ')||'Voľný dojazd';
}
// Relative to 27 N of sustained paddling per person. Keep the actual local
// stroke curve and immersion, then reduce it at high speed (project fccec4c).
export function paddleFactor(u){
 u=Math.max(0,u);
 return Math.min(1,50/(27*Math.max(.1,u)))*Math.max(0,Math.min(1,(4-u)/1.2));
}
