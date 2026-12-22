// Visible only on the local development server. Uses textContent for all activity details.
export function panel(){
 const on=new URLSearchParams(location.search).has('vyvoj');
 const root=document.createElement('aside');
 root.id='clnota-dev';
 root.innerHTML=`<style>
 #clnota-dev{position:fixed;z-index:10000;top:0;right:0;bottom:0;width:290px;max-width:84vw;background:#142022;color:#f1f3eb;font:500 14px/1.45 -apple-system,system-ui,sans-serif;box-shadow:-1px 0 #fff2;transition:transform .18s;user-select:text;pointer-events:auto}
 #clnota-dev section{height:100%;overflow:auto;padding:21px 18px;box-sizing:border-box}
 #clnota-dev button{border:1px solid #ffffff3b;background:#142022;color:#f4f3e8;border-radius:4px;padding:8px;cursor:pointer;font:600 12px -apple-system,system-ui,sans-serif;min-height:0;min-width:0}
 #clnota-dev button:hover{background:#304144}
 #clnota-dev b{font-weight:650}#clnota-dev .tag{font:600 10px/1.4 ui-monospace,Menlo,monospace;text-transform:uppercase;letter-spacing:1.55px;color:#99b2b1}
 #clnota-dev #devTitle{font-size:23px;font-weight:750;letter-spacing:-.7px;margin:6px 0 2px;color:#fcf9eb}
 #clnota-dev.closed{transform:translateX(100%)}
 #clnota-dev #devOpen{display:none;position:absolute;top:16%;right:100%;border-radius:4px 0 0 4px;white-space:nowrap}#clnota-dev.closed #devOpen{display:block}
 #clnota-dev #devClose{position:absolute;top:16px;right:18px}#clnota-dev .dsep{height:1px;margin:22px 0;background:#ffffff20}
 #clnota-dev .desc{font-size:12px;color:#a9bfba}
 #clnota-dev #devInfo{color:#fcdfa7;font-size:15px;font-weight:560;line-height:1.56;margin:7px 0}
 #clnota-dev #devLines{display:grid;gap:14px;margin:14px 0 20px}
 #devLines span,#devLines time{display:block;font:10px/1.6 ui-monospace,Menlo,monospace;color:#98b3b0;overflow-wrap:anywhere}
 #devLines b{display:block;font-size:13px;font-weight:570;color:#edf2ed;margin:1px 0}
 #devLines article{border-left:2px solid #fff3;padding-left:9px}
 #devLines article:first-child{border-color:#e3aa57}
 #clnota-dev a{color:#122223;background:#ffc369;text-align:center;padding:11px 6px;border-radius:4px;margin-top:12px;font-weight:720;display:block;text-decoration:none}
 #clnota-dev a[hidden]{display:none}
 @media(min-width:960px){body.showDev>canvas,body.showDev>main{width:calc(100vw - 290px)!important}}
 </style><button id="devOpen">● Vývoj</button>
 <section><button id="devClose">Skryť →</button><div class="tag" id="devConn">Pripájam</div>
 <div id="devTitle">Člnota · vývoj</div><div class="desc" id="devVer"></div><a id="devLink" hidden href="/hra?vyvoj=1">Spustiť aktuálnu hru</a>
 <div class="dsep"></div><div class="tag">Práve robím</div><div id="devInfo"></div><div class="desc" id="devJob"></div>
 <div class="dsep"></div><div class="tag">Posledné zmeny</div><div id="devLines"></div>
 <div class="desc">Pri zmene súborov sa náhľad sám obnoví. Zoznam ukazuje súbory rozpracovanej hry.</div></section>`;
 document.body.appendChild(root);
 const el=id=>root.querySelector('#dev'+id);
 function toggle(v){
   root.classList.toggle('closed',!v);
   document.body.classList.toggle('showDev',v);
   try{sessionStorage.setItem('devPanel',+v)}catch{}
   dispatchEvent(new Event('resize'));
 }
 el('Close').onclick=()=>toggle(false);el('Open').onclick=()=>toggle(true);
 const pref=sessionStorage.getItem('devPanel');toggle(pref===null?on||innerWidth>1090:pref==='1');
 if(location.pathname==='/hra'){el('Link').href='/?vyvoj=1';el('Link').textContent='Otvoriť vývojový náhľad'}
 const time=t=>new Date(t).toLocaleTimeString('sk-SK',{hour12:false});
 const channel=new EventSource('/live');
 channel.onerror=()=>el('Conn').textContent='Obnovujem spojenie';
 channel.onmessage=({data})=>{
   const u=JSON.parse(data);
   el('Conn').textContent='●  Pripojené';el('Conn').style.color='#98d6a1';
   el('Info').textContent=u.info;
   el('Job').textContent=u.state||'';
   el('Ver').textContent='Zostavené o '+time(Math.max(u.revision,u.release));
   el('Link').hidden=!u.release;
   el('Lines').replaceChildren();
   for(const e of u.feed||[]){
    const child=document.createElement('article');
    const t=document.createElement('time'),b=document.createElement('b'),a=document.createElement('span');
    t.textContent=time(e.t);b.textContent=e.name;a.textContent=e.file;
    child.append(t,b,a);el('Lines').appendChild(child);
   }
 };
 return channel;
}
