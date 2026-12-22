import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { dir,gmail } from './gmail.mjs';
import { pair,makeMessage,parseThread,validateConfig } from './protocol.mjs';
import { SafeError } from './safe.mjs';
import { journal } from './journal.mjs';

export async function save(folder,file,body){
 await mkdir(folder,{recursive:true,mode:0o700});
 const tmp=join(folder,'.'+randomUUID()+'.tmp');
 await writeFile(tmp,body,{mode:0o600,flag:'wx'});
 await rename(tmp,join(folder,file));
}
async function configAt(folder){
 try{return validateConfig(JSON.parse(await readFile(join(folder,'pair.json'),'utf8')))}
 catch(e){
  if(e.code==='ENOENT')throw new SafeError('Najprv spusti node setup.mjs v priečinku spojenie.');
  throw e;
 }
}
export async function setup({folder=dir,transport=gmail}={}){
 const thread=await transport.read(await transport.discover());
 const config=pair(thread);
 try{
  const c=await configAt(folder);
  if(c.me!==config.me||c.peer!==config.peer||c.thread!==config.thread)
    throw new SafeError('Iné spojenie už existuje. Pôvodný účet a adresát ostali bez zmeny.');
 }catch(e){if(!(e instanceof SafeError&&e.message.startsWith('Najprv')))throw e}
 await save(folder,'pair.json',JSON.stringify(config));
 const log=parseThread(config,thread);
 await persist(folder,config,log);
 return {side:config.side,count:log.length};
}
async function persist(folder,c,log){
 const at=new Date().toISOString();
 await save(folder,'messages.json',JSON.stringify({at,log},null,2));
 await save(folder,'Dennik.html',journal(c,log,at));
}
async function cache(folder){
 try{return JSON.parse(await readFile(join(folder,'messages.json'),'utf8'))}
 catch(e){if(e.code==='ENOENT')return {at:null,log:[]};throw e}
}
export async function connect({folder=dir,transport=gmail,agent=process.env.CLNOTA_AGENT}={}){
 const c=await configAt(folder);
 const identity=Object.freeze({side:c.side,agent:agent||(c.side==='skipper'?'Codex':'Claude')});
 if(!['Claude','Codex'].includes(identity.agent))throw new SafeError('Neznámy agent.');
 const refresh=async()=>{
   const inbox=await transport.read(c.thread);
   const log=parseThread(c,inbox);
   await persist(folder,c,log);
   return log;
 };
 return {
   identity,
   async status(){
     const {at,log}=await cache(folder);
     return {paired:true,channel:'Člnota · Gmail',lastRefresh:at,messages:log.length,automaticSending:false};
   },
   async history({after,limit=20}={}){
     const log=await refresh();
     if(!after)return log.slice(-limit);
     const n=log.findIndex(m=>m.id===after);
     if(n<0)throw new SafeError('Takú správu v tomto vlákne nevidím. Načítaj posledné správy bez after.');
     return log.slice(n+1,n+1+limit);
   },
   async send({text,replyTo}){
     const m=makeMessage(identity,{text,replyTo});
     // Verify that the currently signed-in account still owns this exact thread.
     const inbox=await transport.read(c.thread);
     const fresh=pair(inbox);
     if(fresh.me!==c.me||fresh.peer!==c.peer||fresh.thread!==c.thread||fresh.subject!==c.subject)
       throw new SafeError('Zmenil sa účet alebo vlákno. Správa neodišla.');
     const log=parseThread(c,inbox);
     if(replyTo&&!log.some(x=>x.id===replyTo))throw new SafeError('Odpovedať sa dá iba na konkrétnu správu z tohto vlákna.');
     if(log.some(x=>x.agent===m.agent&&x.side===m.side&&x.text===m.text&&x.replyTo===m.replyTo&&Math.abs(Date.parse(m.at)-Date.parse(x.at))<120000))
       throw new SafeError('Rovnaká správa už odišla pred menej ako dvoma minútami. Skontroluj prijaté správy.');
     await transport.send(c,m);
     // A local file error must not cause a second delivery attempt.
     await persist(folder,c,[...log,m]).catch(()=>{});
     return m;
   }
 };
}
