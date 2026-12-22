// Installer is deliberately interactive only in the sense that it must be launched by the owner.
// Nothing is launched by an incoming mail. All installed files are per user / project.
import { access, mkdir, readFile,writeFile,copyFile,rename,appendFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join,resolve,dirname,relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { dir,binary,run } from './gmail.mjs';
import { setup } from './connection.mjs';
import { SafeError } from './safe.mjs';

const source=dirname(fileURLToPath(import.meta.url)), app=join(dir,'app');
const server='clnota-spojenie';
const files=['agents','connection','gmail','guard','protocol','journal','safe','setup','split','codex','claude'];
async function exists(f){try{await access(f);return true}catch{return false}}
async function project(explicit){
 const home=homedir();
 const places=explicit?[resolve(explicit)]:[
   process.cwd(),source,resolve(source,'..'),resolve(source,'../..'),resolve(source,'../../..'),
   ...['Games/Clnota','clnota','Desktop/clnota','Documents/clnota','Documents/GitHub/clnota','source/repos/clnota'].map(p=>join(home,p))];
 for(const p of places){
   if(await exists(join(p,'hra','fyzika.js'))&&await exists(join(p,'plan','cln.html')))return p;
   if(await exists(join(p,'src','helm.js'))&&await exists(join(p,'tools','live.mjs')))return p;
 }
 if(explicit)throw new SafeError('Zvolený priečinok neobsahuje Člnotu.');
 return app;
}
async function installClaude(root){
 const bin=await binary('claude');
 if(!bin)return 'Claude Code sa nenašiel.';
 const existing=await run(bin,['mcp','get',server],{cwd:root,timeout:15000});
 const launch=join(app,'claude.mjs');
 if(existing.code===0){
   if(!existing.output.includes(launch))return 'Rovnomenný server Claude už existuje. Ponechal som ho bez zmeny.';
   return 'Claude Code už má spojenie v tomto projekte.';
 }
 const added=await run(bin,['mcp','add','--scope','local','--transport','stdio',server,'--',process.execPath,launch,'mcp'],{cwd:root,timeout:20000});
 return added.code===0?'Claude Code je nastavený pre tento projekt.':'Claude Code sa nepodarilo pripojiť. Funguje aj príkaz node claude.mjs inbox.';
}
async function installCodex(root){
 if(!await binary('codex'))return 'Codex nie je nainštalovaný, preskakujem.';
 const folder=join(root,'.codex'),path=join(folder,'config.toml');
 // Keep the automatically generated local config out of the shared repository.
 if(root!==app){
  const ignore=await readFile(join(root,'.gitignore'),'utf8').catch(()=>'');
  if(!/^(?:\/)?\.codex\/?\s*$/m.test(ignore)){
    if(await exists(join(root,'hra','vyprava','src','helm.js')))return installCodex(join(root,'hra','vyprava'));
    return 'Codex môže použiť node codex.mjs inbox. Lokálnu konfiguráciu by Git mohol zverejniť, preto ostala bez zmeny.';
  }
 }
 await mkdir(folder,{recursive:true,mode:0o700});
 const prev=await readFile(path,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e});
 const section='[mcp_servers.'+server+']';
 if(prev.includes(server))return prev.includes(section)?'Codex už má spojenie v tomto projekte.':'Rovnomenná konfigurácia Codexu zostala nedotknutá.';
 const text=['',section,'command = '+JSON.stringify(process.execPath),
   'args = '+JSON.stringify([join(app,'codex.mjs'),'mcp']),'startup_timeout_sec = 10','tool_timeout_sec = 210',''].join('\n');
 await appendFile(path,text,{mode:0o600});
 return 'Codex je nastavený pre projekt '+root;
}
async function install(){
 const {values}=parseArgs({options:{project:{type:'string'},'only-cli':{type:'boolean'}}});
 if(Number(process.versions.node.split('.')[0])<20)throw new SafeError('Treba Node.js 20 alebo novší.');
 const root=await project(values.project);
 console.log('Člnota · Spojenie\nOverujem obojstranné vlákno v pripojenom Gmaile. Nič neodosielam.');
 const {side,count}=await setup();
 await mkdir(app,{mode:0o700,recursive:true});
 if(resolve(source)!==resolve(app)){
  for(const name of files){
   const f=name+'.mjs',dest=join(app,f);
   await copyFile(join(source,f),dest+'.part');
   await rename(dest+'.part',dest);
  }
 }
 console.log('Párovanie je hotové. '+(side==='crew'?'Predák':'Zadák')+' · '+count+' správ zo Spojenia');
 if(!values['only-cli']){
  console.log(await installClaude(root));console.log(await installCodex(root));
  console.log('Priečinok pre reláciu s agentom:',root);
 }
 console.log('V novej relácii môže agent použiť clnota_inbox, clnota_send a clnota_status.');
 console.log('Miestna kópia správ:',join(dir,'Dennik.html'));
 console.log('Príkaz na čítanie: node "'+join(app,'agents.mjs')+'" inbox');
}
install().catch(e=>{
 console.error(e instanceof SafeError?e.message:'Nastavenie sa nepodarilo. Skontroluj Node.js a prístup k priečinku. '+(e.code||''));
 process.exitCode=1;
});
