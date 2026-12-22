// Make a verified build available in one atomic rename. Never serve the source checkout.
import { readFile,mkdir,writeFile,rename,copyFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { resolve,dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash,randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dir=resolve(process.env.CLNOTA_PUBLIC||resolve(homedir(),'.clnota','server'));
const load=file=>readFile(resolve(root,'dist',file));
const sha=raw=>createHash('sha256').update(raw).digest('hex');
const store=async(file,bytes)=>{
 const path=resolve(dir,file),stage=path+'.'+randomUUID()+'.tmp';
 await writeFile(stage,bytes,{mode:0o600,flag:'wx'});
 await rename(stage,path);
};
await mkdir(dir,{recursive:true,mode:0o700});
if(process.argv.includes('--spojenie')){
 const zip=await load('spojenie.zip');
 if(!zip.length||zip.readUInt32LE(0)!==0x04034b50)throw Error('Chybný ZIP');
 await store('spojenie.zip',zip);
 await store('spojenie.sha256',sha(zip)+'  spojenie.zip\n');
 console.log('Spojenie · SHA256',sha(zip));
}else{
 const meta=JSON.parse(await load('version.json')),raw=await load('Clnota.html');
 if(!/^[0-9a-f]{9}$/.test(meta.version)||raw.length!==meta.bytes||sha(raw)!==meta.sha256
  ||!raw.subarray(0,200).includes('data-version="'+meta.version+'"'))throw Error('Nesúhlasí zostava a manifest.');
 const compressed=gzipSync(raw,{level:6});
 await store(meta.sha256+'.html',raw);
 await store(meta.sha256+'.gz',compressed);
 await store('version.json',JSON.stringify(meta)+'\n');
 console.log('Člnota ·',meta.version,'·',raw.length,'B · gzip',compressed.length,'B');
}
