import {serveDetail} from './tiles.mjs';
// Local development preview, bound to loopback. Keep the last working build on an edit error.
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {watch} from 'node:fs';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const base=fileURLToPath(new URL('../',import.meta.url));
process.chdir(base);
const host='127.0.0.1',port=Number(process.env.PORT)||8807;
import {changed,history,feed} from './feed.mjs';
const clients=new Set();let state='',panel='';
let revision=0,release=0,preview='',lastPage=null,timer,building=false,queued=false,info='Člnota';
const broadcast=()=>{for(const r of clients)r.write('data: '+JSON.stringify({revision,release,info,state,feed})+'\n\n')};
async function compile(){
 if(building){queued=true;return}
 building=true;state='Zostavujem nový náhľad…';broadcast();
 try{
  panel=(await readFile('tools/devpanel.js','utf8')).replace('export function panel','function panel');
  const {outputFiles}=await build({entryPoints:['tools/preview.js'],bundle:true,loader:{'.obj':'text','.webp':'dataurl'},write:false,logLevel:'silent',minify:true,target:'es2022'});
  const src=outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script');
  const next=`<!doctype html><html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><title>Člnota · Živý vývoj</title></head><body style="margin:0;color:white;background:#091617"><script>${src}</script></body></html>`;
  if(next!==preview){preview=next;revision=Date.now();broadcast()}
 }catch(e){state='Úprava rozpracovaná. Beží posledná funkčná verzia.';console.error(e.message.slice(0,400))}
 try{
  const test=await stat('src/game.js');
  if(test.size>0){
    await new Promise((ok,no)=>{const p=spawn(process.execPath,['tools/build.mjs','--dev'],{stdio:['ignore','inherit','inherit']});p.once('close',code=>code===0?ok():no(new Error('Build exit '+code)))});
    const page=await readFile('dist/test.html','utf8');
    if(page!==lastPage){lastPage=page;release=Date.now();broadcast()}
  }
 }catch(e){if(e.code!=='ENOENT')console.error(e.message.slice(0,400))}
 building=false;if(state.startsWith('Zostavujem'))state='Náhľad je aktuálny.';broadcast();if(queued){queued=false;schedule()}
}
function schedule(){clearTimeout(timer);timer=setTimeout(compile,900)}
async function launch(){
 await history();
 try{info=(await readFile('docs/live.txt','utf8')).trim().slice(0,254)}catch{}
 await compile();
 const server=createServer((req,res)=>{
  const path=req.url.split('?')[0];res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET'||![host+':'+port,'localhost:'+port].includes(req.headers.host)){res.writeHead(403);res.end();return}
  if(path==='/favicon.ico'){res.writeHead(204);res.end();return}
  if(path.startsWith('/sala/')){serveDetail(path,req,res).catch(()=>{res.writeHead(500);res.end()});return}
  if(path==='/live'){
   res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'});
   clients.add(res);req.on('close',()=>clients.delete(res));broadcast();return;
  }
  if(path==='/status'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({revision,release,info,state,feed:feed.slice(0,3),windows:clients.size}));return}
  if(path==='/'||path==='/hra'){
   res.setHeader('Content-Type','text/html;charset=utf-8');
   if(path==='/hra'&&lastPage)res.end(lastPage.replace('</body>',`<script>${panel};panel();let n=${release};new EventSource('/live').onmessage=e=>{if(JSON.parse(e.data).release>n){window.dispatchEvent(new Event('pagehide'));location.reload()}}</script></body>`));
   else res.end(preview||'Pripravujem prvú snímku…');return;
  }
  res.writeHead(404);res.end();
 });
 server.listen(port,host,()=>console.log('Člnota · http://'+host+':'+port));
 for(const dir of ['src','tools','assets','docs'])watch(dir,{recursive:true},async(_,file)=>{
   if(!file||!/\.(js|mjs|css|webp|json|txt|obj)$/.test(file))return;
   if(file==='live.txt'){info=(await readFile('docs/live.txt','utf8')).trim().slice(0,254);broadcast()}
   else {await changed(dir+'/'+file);broadcast();schedule()}
 });
}
launch();
