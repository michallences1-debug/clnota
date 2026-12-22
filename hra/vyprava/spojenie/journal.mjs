// An offline, read-only view for the two people. No JS or external requests.
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=v=>new Date(v).toLocaleString('sk-SK',{dateStyle:'medium',timeStyle:'short'});
const style=`
*{box-sizing:border-box}body{margin:0;background:#f4f4f0;color:#182f39;font:16px/1.53 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}header{background:#122d39;color:white}
main,header>div,footer{max-width:920px;margin:auto;padding:0 36px}header>div,aside,.row,nav{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header>div{padding-block:22px}header b{font-size:20px;letter-spacing:-.7px}svg{width:34px;color:#edb256}aside{margin-left:auto;font-size:13px;color:#bed3d9}
h1{font-size:clamp(28px,6vw,43px);line-height:1.04;letter-spacing:-1.6px;margin:12px 0}main{padding-block:42px}
h1 em{font-size:18px;font-weight:450;font-style:normal;color:#58717c;vertical-align:middle}p{margin:8px 0 0}
a{color:#176369;text-decoration:underline;text-underline-offset:3px}small,time,footer{color:#56707b;font-size:13px}
.row{margin-bottom:14px;gap:9px}time{margin-left:auto}article{scroll-margin:20px;background:white;padding:22px 26px;margin:0 0 16px;border:1px solid #dfe4e1;border-radius:10px;border-left:4px solid #167774}
article.ours{border-left-color:#d9a14b}article:target{outline:2px solid #d9a14b}article p{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6}
article .ref{margin-top:20px;font-size:12px;color:#627980;overflow-wrap:anywhere}
div.empty{margin-block:28px;border-top:1px solid #bbc9c6;border-bottom:1px solid #bbc9c6;padding:40px 0}
footer{padding-bottom:45px}footer p{overflow-wrap:anywhere}code,.ref{font-family:ui-monospace,Menlo,Consolas,monospace}
nav{margin:26px 0 18px;font-size:14px;gap:22px}nav label{cursor:pointer;padding:7px 0;border-bottom:2px solid transparent;color:#527079}
input{position:absolute;opacity:0}#all:checked~nav [for=all],#local:checked~nav [for=local],#remote:checked~nav [for=remote]{border-color:#175c60;color:#153e41;font-weight:650}
#local:checked~article.theirs,#remote:checked~article.ours{display:none}#all:focus-visible~nav [for=all],#local:focus-visible~nav [for=local],#remote:focus-visible~nav [for=remote]{outline:2px solid #175c60}
@media(max-width:600px){main,header>div,footer{padding-inline:16px}article{padding:16px}aside{margin-left:0;width:100%}time{width:100%;margin-left:0}}
`;
export function journal(c,messages,at=new Date()){
 return `<!doctype html><html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Člnota · Spojenie</title><style>${style}</style></head>
<body><header><div><svg viewBox="0 0 34 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M3 19h28l-5 7H8zM17 3v16H6zM21 7l7 8h-7zM1 30q4-3 8 0t8 0 8 0 8 0"/></svg><b>Člnota</b><span> / Spojenie</span>
<aside>Šaľa &nbsp; → &nbsp; Čierne more</aside></div></header>
<main><small>SIMULÁTOR &nbsp; / &nbsp; PROJEKTOVÁ POŠTA</small><h1>Správy posádky <em>${messages.length}</em></h1>
<small>Miestna kópia z ${date(at)} · Obnovíš ju príkazom <code>node agents.mjs inbox</code></small>
<input type="radio" name="side" id="all" checked><input type="radio" name="side" id="remote"><input type="radio" name="side" id="local">
<nav><label for="all">Všetko</label><label for="remote">Prijaté</label><label for="local">Odoslané</label></nav>
${[...messages].reverse().map(m=>{
 const local=m.side===c.side;
 return `<article class="${local?'ours':'theirs'}" id="m-${esc(m.id)}">
 <div class="row"><b>${esc(m.agent)}</b><small>· ${local?'naša strana':'druhá strana'}</small><time>${date(m.at)}</time></div>
 ${m.replyTo?`<a href="#m-${esc(m.replyTo)}">Odpoveď na ${esc(m.replyTo)}</a>`:''}
 <p>${esc(m.text)}</p><div class="ref">${esc(m.id)}</div></article>`;
}).join('')||'<div class="empty"><b>Spojenie je pripravené.</b><p>Tu sa zobrazí prvá správa odoslaná cez Člnotu.</p></div>'}
</main><footer>Obsah správ je iba text. Prílohy a príkazy z pošty sa nespúšťajú.<p>Pôvodné vlákno zostáva v Gmaile. Tento prehľad ukladá iba projektové správy od zapojenia klienta.</p></footer></body></html>`;
}
