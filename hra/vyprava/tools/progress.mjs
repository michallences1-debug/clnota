// Publish one short, explicit game development note. Nothing from a system
// log, message inbox, path, process or local git history is published.
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {homedir} from 'node:os';
import {randomUUID} from 'node:crypto';
const text=process.argv.slice(2).join(' ').trim();
if(!text||text.length>360||/[\\/@<>\n\r]/.test(text))throw Error('Zadaj krátku verejnú poznámku o vývoji bez odkazov.');
const dir=resolve(process.env.CLNOTA_PUBLIC||join(homedir(),'.clnota','server'));
const dest=join(dir,'vyvoj.json'),tmp=dest+'.'+randomUUID()+'.tmp';
await mkdir(dir,{recursive:true,mode:0o700});
let list=await readFile(dest,'utf8').then(JSON.parse).catch(()=>[]);
if(!Array.isArray(list))throw Error('Nesprávny formát oznamov.');
if(list[0]?.text!==text){
 list=[{at:Date.now(),text},...list].slice(0,7);
 await writeFile(tmp,JSON.stringify(list)+'\n',{mode:0o600,flag:'wx'});
 await rename(tmp,dest);
}
console.log('Verejný vývoj ·',list.length);
