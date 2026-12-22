import {serveDetail} from './tiles.mjs';
// Read-only release server. Bind only to loopback, let the HTTPS proxy do TLS.
import { attachCrew, markBrowser } from './crew-server.mjs';
import { makeRoom } from './room.mjs';
import { createServer } from 'node:http';
import { readFile,writeFile,rename } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { homedir } from 'node:os';
import { createHash } from 'node:crypto';
const dir=resolve(process.env.CLNOTA_PUBLIC||join(homedir(),'.clnota','server'));
const port=Number(process.env.PORT)||8817;
const prefix=process.env.CLNOTA_PREFIX||'';
const host=process.env.CLNOTA_HOST||'';
if(host&&!/^[a-zA-Z0-9.-]+(:\d+)?$/.test(host))throw Error('Neplatný hostiteľ');
const targets=`ws://localhost:${port} ws://127.0.0.1:${port}${host?' wss://'+host:''}`;
if(!/^$|^\/[a-z0-9-]+$/.test(prefix))throw Error('Neplatná cesta');
const read=f=>readFile(join(dir,f));
let cache;
async function version(){
 const json=await read('version.json');
 const meta=JSON.parse(json);
 if(cache?.sha256===meta.sha256)return cache;
 if(!/^[a-f0-9]{64}$/.test(meta.sha256)||!/^[a-f0-9]{9}$/.test(meta.version))throw Error();
 const [html,gz]=await Promise.all([read(meta.sha256+'.html'),read(meta.sha256+'.gz')]);
 if(meta.bytes!==html.length||createHash('sha256').update(html).digest('hex')!==meta.sha256)throw Error();
 return cache={...meta,html,gz,json};
}
await version();
const server=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Frame-Options','DENY');
 res.setHeader('Permissions-Policy','geolocation=(), microphone=(), camera=(), payment=(), usb=()');
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; media-src data: blob:; font-src data:; connect-src 'self' "+targets+"; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'");
 res.setHeader('Cache-Control','no-store');
 const finish=(code=404)=>{res.writeHead(code);res.end()};
 if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return finish(405)}
 let path=req.url.split('?')[0];
 if(prefix&&path===prefix){res.setHeader('Location',prefix+'/');return finish(308)}
 if(prefix&&path.startsWith(prefix+'/'))path=path.slice(prefix.length);
 if(path==='/favicon.ico')return finish(204);
 try{
  if(path.startsWith('/sala/'))return await serveDetail(path,req,res);
  let type,body;
  if(path==='/vyvoj.json'){
   const data=await read('vyvoj.json').then(JSON.parse).catch(()=>[]);
   const notes=Array.isArray(data)?data.filter(v=>Number.isSafeInteger(v?.at)&&v.at>0&&v.at<9e13&&typeof v.text==='string'&&v.text.length<=360).slice(0,7).map(({at,text})=>({at,text})):[];
   body=Buffer.from(JSON.stringify(notes));type='application/json; charset=utf-8';
  }else if(path==='/spojenie.zip'||path==='/spojenie.sha256'){
   const zip=path.endsWith('.zip');
   try{body=await read(path.slice(1))}catch{return finish(404)}
   type=zip?'application/zip':'text/plain; charset=utf-8';
   if(zip)res.setHeader('Content-Disposition','attachment; filename="Clnota-Spojenie.zip"');
  }else if(['/', '/index.html','/version.json','/Clnota.html'].includes(path)){
   const v=await version();res.setHeader('X-Clnota-Version',v.version);
   if(path==='/version.json'){body=v.json;type='application/json; charset=utf-8'}
   else{
    type='text/html; charset=utf-8';
    if(path==='/Clnota.html')res.setHeader('Content-Disposition','attachment; filename="Clnota.html"');
    else markBrowser(req,res,prefix,!!host);
    const useGzip=/(?:^|,\s*)gzip(?:$|,|;)/i.test(req.headers['accept-encoding']||'')&&!/gzip\s*;\s*q=0(?:\.0*)?\s*(?:$|,)/i.test(req.headers['accept-encoding']||'');
    res.setHeader('Vary','Accept-Encoding');
    if(useGzip)res.setHeader('Content-Encoding','gzip');
    body=useGzip?v.gz:v.html;
   }
  }else return finish();
  res.writeHead(200,{'Content-Type':type,'Content-Length':body.length});
  res.end(req.method==='HEAD'?undefined:body);
 }catch{finish(503)}
});
server.requestTimeout=15000;
server.headersTimeout=12000;
const checkpoint=join(dir,'plavba.json');
const previous=await readFile(checkpoint,'utf8').then(JSON.parse).catch(()=>null);
const room=await makeRoom(previous);
const net=attachCrew(server,{room,prefix,publicHost:process.env.CLNOTA_HOST||'',version:()=>cache.version});
let lastSaved='',writing=null;
async function save(){
 if(writing)return;
 const data=JSON.stringify(room.checkpoint());
 if(data===lastSaved)return;
 writing=(async()=>{
   await writeFile(checkpoint+'.tmp',data,{mode:0o600});
   await rename(checkpoint+'.tmp',checkpoint);lastSaved=data;
 })();
 try{await writing}finally{writing=null}
}
const task=setInterval(()=>save().catch(()=>console.warn('Uloženie plavby zlyhalo.')),4000);
async function exit(){
 clearInterval(task);net.close();server.close();if(writing)await writing.catch(()=>{});await save().catch(()=>console.warn('Uloženie pri ukončení zlyhalo.'));
}
process.once('SIGTERM',exit);process.once('SIGINT',exit);
server.listen(port,'127.0.0.1',()=>console.log('Člnota · 127.0.0.1:'+port+' · '+cache.version));
