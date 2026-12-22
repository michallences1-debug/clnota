// Produce an offline, single-file game. No CDN, file: fetch, server or tracking.
import {build,transform} from 'esbuild';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFile(resolve(root,f),'utf8');
let fonts='',licenses='';
for(const [id,family,weight] of [['anton','Anton',400],['barlow-condensed','Barlow Condensed',700],['barlow-condensed','Barlow Condensed',800],['barlow','Barlow',500],['ibm-plex-mono','Plex',500]]){
 const dir='node_modules/@fontsource/'+id;
 for(const set of ['latin-ext','latin']){
  const src=await readFile(resolve(root,dir,'files',id+'-'+set+'-'+weight+'-normal.woff2'));
  fonts+=`@font-face{font-family:"${family}";font-weight:${weight};font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${src.toString('base64')}) format("woff2");${set==='latin'?'unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD':''}}`;
 }
 if(weight!==800)licenses+=family+'\n'+await read(dir+'/LICENSE')+'\n\n';
}
licenses+='Three.js\n'+await read('node_modules/three/LICENSE');
const developer=process.argv.includes('--dev');
const output=resolve(root,'dist',developer?'test.html':'Clnota.html');
const js=await build({entryPoints:[resolve(root,'src/game.js')],target:'es2022',platform:'browser',format:'iife',minify:!developer,
 loader:{'.obj':'text','.webp':'dataurl'},bundle:true,charset:'utf8',legalComments:'inline',write:false,
 define:{__CLNOTA_TEST__:developer?'true':'false'},
});
const script=js.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script');
const {code:css}=await transform(await read('src/game.css'),{loader:'css',minify:!developer,charset:'utf8'});
const version=createHash("sha256").update(script).update(css).update(fonts).digest("hex").slice(0,9);
const html=`<!DOCTYPE html>
<html lang="sk" data-version="${version}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<meta name="theme-color" content="#0a191a"><title>Člnota · Zo Šale do Čierneho mora</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='13' fill='%23102220'/%3E%3Cpath d='M10 38L29 10V38ZM34 9L55 38H34ZM8 43H56L48 52H16Z' fill='%23ffac37'/%3E%3C/svg%3E">
<style>${fonts}${css}</style></head>
<body><main id="game">
<div id="art"></div><canvas id="world" aria-label="3D pohľad"></canvas>
<div id="grain"></div><div id="veil"></div>
<div id="startup" role="status"><div><span class="loader-icon"><svg viewBox="0 0 96 48" width="70" height="42" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"><path d="M12 25h72L69 36H24zM44 25V3L20 21h18m12 4V8l18 13H56M4 42q11-5 22 0t22 0t22 0t22 0"/></svg></span>
<strong>Člnota</strong><small>Šaľa &nbsp;·&nbsp; Váh &nbsp;·&nbsp; Dunaj &nbsp;·&nbsp; Čierne more</small>
<div class="loadline"></div><span id="loadText">Načítavam simulátor…</span></div></div><div id="ui"></div><div id="notice" role="status" aria-live="polite"></div>
</main><noscript>Na spustenie Člnoty je potrebný JavaScript a WebGL 2.</noscript>
<template id="licences">${licenses.replaceAll('&','&amp;').replaceAll('<','&lt;')}</template>
<script>${script}</script></body></html>`;
await mkdir(dirname(output),{recursive:true});
await writeFile(output,html);
const size=(await stat(output)).size;
if(!developer)await writeFile(resolve(root,'dist/version.json'),JSON.stringify({
  version,bytes:size,sha256:createHash('sha256').update(html).digest('hex')
})+'\n');
console.log('Člnota · '+output+' · '+(size/1048576).toFixed(2)+' MiB');

