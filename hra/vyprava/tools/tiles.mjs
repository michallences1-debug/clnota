// Optional, allowlisted 15 cm ground images on the same origin. No arbitrary paths.
import {homedir} from 'node:os';
import {resolve,join} from 'node:path';
import {readFile,lstat} from 'node:fs/promises';
import details from '../assets/sala/detail.json' with {type:'json'};
const directory=resolve(process.env.CLNOTA_SALA||join(homedir(),'.clnota','sala'));
const names=new Set(Object.keys(details.tiles).map(k=>'/sala/'+k+'.webp'));
export async function serveDetail(url,req,res){
 const done=(code,body,type)=>{
  if(body)res.writeHead(code,{'Content-Type':type,'Content-Length':body.length,'Cache-Control':'public, max-age='+ (type==='image/webp'?86400:15)});
  else res.writeHead(code);
  res.end(req.method==='HEAD'?undefined:body);return true;
 };
 if(url==='/sala/vrstva.json'){
  const available=await lstat(join(directory,'0_-9.webp')).then(v=>v.isFile()).catch(()=>false);
  return done(200,Buffer.from(JSON.stringify({available,grid:details.cell,source:details.source})),'application/json; charset=utf-8');
 }
 if(!names.has(url))return done(404);
 try{
  const path=join(directory,url.slice(6)),st=await lstat(path);
  if(!st.isFile()||st.size<16||st.size>2000000)return done(404);
  const bytes=await readFile(path);
  if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP')return done(404);
  return done(200,bytes,'image/webp');
 }catch{return done(404)}
}
