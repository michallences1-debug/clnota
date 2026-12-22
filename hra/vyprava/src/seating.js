// Seat choices live on the server. Display only the confirmed decision.
import {button,esc,fmt} from './icons.js';
export const labels=['Zadák','Predák','Stred'];
export const anchors=['#zadak','#predak','#stred'];
const roles=['Kormidlo, motor a pádlo','Pádlo na prove','Pádlo uprostred'];
export function crewDrawer(link){
 const {app,seat,occupied,present,own,votes}=link;
 const active=occupied.length===3;
 const officer=seat===0||seat===1;
 const voted=officer&&votes[seat];
 const ok=present[0]&&present[1]&&!own[1-seat];
 const params=app.town.config;
 const massC=params.massC??90;
 const invitation=new URL(location.href);
 invitation.search='';invitation.hash='stred';
 const message=active?'Obaja ste súhlasili. Tretia osoba je v člne aj vtedy, keď ešte nikto neovláda jej pádlo.':
  !present[0]||!present[1]?'Počkajte, kým budú na palube zadák aj predák.':
  !officer?'Stred môžu spoločne otvoriť zadák a predák.':!ok?'Každý potvrďte zo svojho profilu prehliadača.':
  voted?'Čaká sa na súhlas druhého hráča.':votes[1-seat]?'Spoluhráč už súhlasil. Otvorenie je na tebe.':'Zadák aj predák musia tretie miesto povoliť osobitne.';
 const entry=i=>{
  const mine=i===seat,other=own[i],held=occupied[i];
  const state=mine?'Ty':other?'Tvoja karta':present[i]?'Na palube':held?'Rezervované':'Voľné';
  const canJoin=seat<0&&(!held||other);
  const which=['A','B','C'][i];
  return `<li class="${mine?'aboard':''}">
  <div><strong>${labels[i]}</strong><span>${roles[i]}</span></div>
  <div><strong>${fmt(params['mass'+which],0)} kg</strong><span>${fmt(params['force'+which],0)} N · ${fmt(params['rate'+which],0)}/min</span></div>
  ${canJoin?button('seat'+i,labels[i]+' · '+state,'',other?'Prevziať':'Nastúpiť'):'<b>'+state+'</b>'}
  </li>`;
 };
 const row=i=>`<div><span>${labels[i]}</span><b class="${votes[i]?'yes':''}">${votes[i]?'Súhlasí':present[i]?'Čaká sa':'Mimo člna'}</b></div>`;
 const toggle=active?'Zavrieť stred':voted?'Odvolať súhlas':'Povoliť stred';
 app.drawer('Posádka',`<section class="crewPage">
  <p>${link.ready?(seat<0?'Sleduješ spoločný čln. Vyber si miesto alebo spusti vlastnú skúšku.':'Tvoje miesto je '+labels[seat].toLocaleLowerCase('sk')+'. Každý hráč ovláda svoj záber a náklon.'):'Obnovujem spojenie…'}</p>
  <ul>${(active?[1,2,0]:[1,0]).map(entry).join('')}</ul>
  <section class="middleBallot">
  <h3>Tretie miesto <b>+${fmt(massC,0)} kg</b></h3>
  <div class="approval">${row(0)+row(1)}</div>
  <p role="status">${message} Hmotnosť, silu a tempo nastavíš cez <kbd>T</kbd>.</p>
  ${officer&&link.ready?`<button type="button" class="${active||voted?'':'primary'}" data-act="${active?'closeMiddle':voted?'cancelMiddle':'openMiddle'}" ${!voted&&!ok?'disabled':''}>${toggle}</button>`:''}
  <section id="confirmMiddle" hidden><p>Vrátiť čln na dve miesta? Tretia osoba vystúpi a jej hráč prejde medzi pozorovateľov. Plavba zostane zachovaná.</p>
  ${button('dropMiddle','Zavrieť stred a ponechať dve miesta','','Zavrieť stred','primary')}${button('keepMiddle','Ponechať tri miesta','','Ponechať')}</section>
  ${active?`<label class="invite">Odkaz pre tretieho hráča<input type="text" readonly id="inviteMiddle" value="${esc(invitation.href)}" aria-label="Odkaz na stredné sedadlo"></label>
  ${button('copyMiddle','Skopírovať odkaz pre tretieho hráča','','Kopírovať odkaz')}<span role="status" id="inviteResult"></span>`:''}
  </section>
  <div class="seatActions">${button('tools','Nastavenia fyziky · T','tools','Fyzika')}${seat>=0?button('observe','Uvoľniť miesto a sledovať spoločnú plavbu','','Uvoľniť miesto'):''}${button('localRide','Uvoľniť miesto a pokračovať súkromne','','Hrať sám')}</div>
  </section>`);
}

export function seatingAction(link,c){
 if(c==='openMiddle'||c==='cancelMiddle'||c==='dropMiddle'){
  link.action('middle',{on:c==='openMiddle'});return true;
 }
 if(c==='closeMiddle'||c==='keepMiddle'){
  const confirm=document.getElementById('confirmMiddle');
  if(confirm){
   confirm.hidden=c==='keepMiddle';
   document.querySelector('[data-act=closeMiddle]').hidden=!confirm.hidden;
  }
  return true;
 }
 if(c==='copyMiddle'){
  const el=document.getElementById('inviteMiddle'),msg=document.getElementById('inviteResult');
  if(el&&msg){
   Promise.resolve().then(()=>navigator.clipboard.writeText(el.value)).then(()=>msg.textContent='Skopírované').catch(()=>{
    el.focus();el.select();msg.textContent='Označené na kopírovanie';
   });
  }
  return true;
 }
 return false;
}
