import {panel} from './devpanel.js';
import {Helm} from '../src/helm.js';
import css from '../src/game.css' with {type:'text'};
document.head.insertAdjacentHTML('beforeend','<style>'+css+'</style>');
document.body.innerHTML=`<main id="game"><canvas id="world" aria-label="Simulácia člna"></canvas>
<div id="veil"></div><div id="ui"><div id="loading"><strong>Člnota</strong><span class="minor">Načítavam Šaľu a koryto Váhu</span></div></div><div id="notice"></div></main>`;
const channel=panel();
let revision=0;
const helm=window.clnota=new Helm(true);
channel.addEventListener('message',e=>{
 const u=JSON.parse(e.data);
 if(revision&&u.revision>revision){helm.save();location.reload();return}
 revision=u.revision;
});
helm.start().catch(error=>{
 console.error(error);
 const p=document.getElementById('loading')||document.getElementById('notice');
 p.innerText='Skúšobná verzia · '+error.message;p.classList.add('active');
});
