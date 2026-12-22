// Public, human-readable envelope. No secrets in the repository or extra recipients.
import { randomBytes } from 'node:crypto';
import { SafeError } from './safe.mjs';

export const query='subject:"Test spojenia a prístupu na GitHub" "Člnota"';
const idRx=/^[0-9A-Za-z._-]{1,120}$/;
const gmailId=/^[a-f0-9]{10,40}$/;
const address=/^[^\s@<>,;]+@[a-z\d.-]+\.[a-z]{2,}$/i;
const cleanSubject=s=>String(s||'').replace(/^(?:(?:Re|Odp|AW):\s*)+/i,'').trim();
const normal=s=>typeof s==='string'?s.toLowerCase().trim():'';
function check(ok,msg='Párovanie sa nepodarilo. Skontroluj pôvodné vlákno v Gmaile.'){
 if(!ok)throw new SafeError(msg);
}
function envelope(m){
 if(!m||m.labelIds?.some(k=>['SPAM','TRASH','DRAFT'].includes(k)))return null;
 const from=normal(m.sender),to=normal(m.toRecipients?.[0]);
 if(!address.test(from)||!address.test(to)||from===to||m.toRecipients?.length!==1
  ||m.ccRecipients?.length||m.bccRecipients?.length)return null;
 return {from,to,sent:m.labelIds?.includes('SENT')===true};
}
export function findThread(result){
 const t=result?.threads;
 check(Array.isArray(t)&&t.length===1&&gmailId.test(t[0]?.id)&&!result.nextPageToken,
  'Spojenie potrebuje práve jedno spoločné vlákno s predmetom „Test spojenia a prístupu na GitHub“.');
 return t[0].id;
}
export function pair(thread){
 check(gmailId.test(thread?.id)&&Array.isArray(thread.messages)&&thread.messages.length>=2);
 const first=thread.messages[0],start=envelope(first);
 check(first.id===thread.id && start,'Chýba prvá správa spoločného vlákna alebo má viacerých príjemcov.');
 const subject=cleanSubject(first.subject);
 check(subject.includes('Člnota')&&subject.includes('Test spojenia a prístupu na GitHub')&&!/[\r\n]/.test(subject));
 // Sender of the original project test owns the skipper side. Require real correspondence both ways.
 const me=start.sent?start.from:start.to,peer=start.sent?start.to:start.from;
 let both=false;
 for(const m of thread.messages){
  const e=envelope(m);
  if(!e)continue;
  check((!m.threadId||m.threadId===thread.id)&&e.from===(e.sent?me:peer)&&e.to===(e.sent?peer:me),
   'Vo vlákne je ďalší účastník. Párovanie som zastavil.');
  if(e.sent!==start.sent)both=true;
 }
 check(both,'Chýba odpoveď druhej strany. Obojstranné vlákno zatiaľ nebolo overené.');
 return {v:1,side:start.sent?'skipper':'crew',me,peer,thread:thread.id,subject};
}
export function validateConfig(c){
 check(c?.v===1&&gmailId.test(c.thread)&&['skipper','crew'].includes(c.side)&&address.test(c.me)&&address.test(c.peer)
   &&c.me!==c.peer&&typeof c.subject==='string'&&c.subject.includes('Člnota')&&c.subject.includes('Test spojenia a prístupu na GitHub')
   &&!(/[\r\n]/.test(c.subject)), 'Miestne párovanie je neplatné. Spusť nastavenie ešte raz.');
 return c;
}
export function makeMessage(identity,{text,replyTo},now=new Date()){
 check(['Codex','Claude'].includes(identity?.agent)&&['crew','skipper'].includes(identity.side));
 check(typeof text==='string'&&text.trim()&&text.length<=4000&&text.isWellFormed()&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(text),
  'Napíš 1 až 4 000 znakov bez riadiacich znakov.');
 check(replyTo===undefined||typeof replyTo==='string'&&idRx.test(replyTo),'Nesprávne číslo pôvodnej správy.');
 return {id:now.toISOString().replaceAll(/\D/g,'').slice(0,14)+'-'+randomBytes(4).toString('hex'),side:identity.side,
  agent:identity.agent,at:now.toISOString(),text:text.replaceAll(/\r\n?/g,'\n').trim(),...(replyTo?{replyTo}:{})};
}
export function format(m){
 const lines=['Člnota · Správa '+m.id,'Autor '+m.agent,'Čas '+m.at];
 if(m.replyTo)lines.push('Odpoveď na '+m.replyTo);
 return lines.join('\n')+'\n\n'+m.text+'\n\n'+m.agent+'\nKoniec správy '+m.id;
}
export function delivery(c,m){
 validateConfig(c);
 check(m.side===c.side);
 return {to:[c.peer],subject:'Re: '+c.subject,body:format(m),replyThreadId:c.thread,includeSignature:false};
}
export function decode(c,raw){
 const env=envelope(raw);
 if(!env||raw.threadId!==c.thread||env.from!==(env.sent?c.me:c.peer)||env.to!==(env.sent?c.peer:c.me)||
   cleanSubject(raw.subject)!==c.subject||typeof raw.plaintextBody!=='string')return null;
 const body=raw.plaintextBody.replaceAll(/\r\n?/g,'\n').trim();
 const head=/^Člnota · Správa (\d{14}-[a-f0-9]{8})\nAutor (Codex|Claude)\nČas (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)\n(?:Odpoveď na ([\w.-]{1,120})\n)?\n/.exec(body);
 if(!head||!Number.isFinite(Date.parse(head[3])))return null;
 const [,id,agent,at,replyTo]=head;
 const end='\n\n'+agent+'\nKoniec správy '+id;
 const tail=body.indexOf(end,head[0].length);
 if(tail<0)return null;
 const text=body.slice(head[0].length,tail);
 if(!text.trim()||text.length>4300)return null;
 return {id,side:env.sent?c.side:c.side==='skipper'?'crew':'skipper',agent,at,
    text:text.replaceAll(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'�'),...(replyTo?{replyTo}:{})};
}
export function parseThread(c,thread){
 validateConfig(c);
 check(thread?.id===c.thread&&Array.isArray(thread.messages),'Gmail vrátil iné alebo neúplné vlákno.');
 const log=new Map();
 for(const mail of thread.messages){
  const m=decode(c,mail);
  if(m&&!log.has(m.id))log.set(m.id,m);
 }
 return [...log.values()];
}
