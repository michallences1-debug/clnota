const d={
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 graph:'M3 3v18h18M6 14l4-6 4 5 7-10M6 17l3-3 5 3 6-5',
 roof:'M3 8h18L18 4H6L3 8Zm2 0v12m14-12v12M3 20h18',
 boat:'M2 14l3-1 7-2 7 2 3 1-3 5M5 19l-3-5M6 12V6h12v6M12 6V3m-8 18q2-2 4 0t4 0q2-2 4 0t4 0',
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16',
 full:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
 camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 sound:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
 tools:'M4 5h4m4 0h8M4 12h10m4 0h2M4 19h2m4 0h10M8 3v4h4V3Zm6 7v4h4v-4Zm-8 7v4h4v-4Z',
 play:'M6 3l14 9-14 9Z',pause:'M7 4h3v16H7ZM15 4h3v16h-3Z',close:'M5 5l14 14m0-14L5 19',back:'M20 12H4l7-7m-7 7 7 7',
 info:'M12 21a9 9 0 1 1 .01 0M12 11v5m0-9v.5',help:'M12 21a9 9 0 1 1 .01 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v-.2',
 wind:'M2 8h9a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h10a3 3 0 1 1-3 3',
 water:'M2 7q2-2 5 0t5 0 5 0 5 0M2 12q2-2 5 0t5 0 5 0 5 0M2 17q2-2 5 0t5 0 5 0 5 0',
 fish:'M3 10q8-10 15 0l4-3v10l-4-3q-7 10-15 0l-2-2Zm4 1h.1',
 paddle:'M4 21l4-1 4-5-3-3-5 4Zm6.5-7.5L20 4m-2-2 4 4M20 21l-4-1-4-5m3-3 5 4ZM4 4l5 5M2 6l4-4',
 sail:'M3 17h18l-3 4H6ZM11 3v11H3Zm3 1v10h6Z',
 motor:'M3 4h14l2 3v5H4ZM9 12l1 7h4l2-7m-4 7v3M5 9h10M2 7h2M8 3V2h4v1',
 anchor:'M12 8a3 3 0 1 1 .01 0M12 8v13M3 14c2 9 16 9 18 0M2 18l1-4 4 2m10 0 4-2 1 4M8 11h8',
 wheel:'M12 21a9 9 0 1 1 .01 0M12 15a3 3 0 1 1 .01 0M3 10l6 2m6 0 6-2m-9 5v6',
 walk:'M13 6a2 2 0 1 1 .01 0M6 14l2-5 5-1 3 4 4 1m-7-5-2 7-4 6m4-6 4 2 2 5',
 fly:'M4 4l16 16M20 4 4 20m1-12a3 3 0 1 1 .01 0M19 8a3 3 0 1 1 .01 0M5 22a3 3 0 1 1 .01 0M19 22a3 3 0 1 1 .01 0',
 log:'M4 4q4-2 8 0 4-2 8 0v16q-4-2-8 0-4-2-8 0ZM12 4v16',
 reset:'M4 4v6h6M4 10a8.2 8.2 0 1 1 .7 6',pin:'M12 22c-2-3-8-9-8-13a8 8 0 1 1 16 0c0 4-6 10-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 plus:'M4 12h16M12 4v16',minus:'M4 12h16',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',flag:'M5 22V4c6-5 8 5 15 0v11c-7 5-9-5-15 0'
};
export const icon=(name,size=21)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${d[name]||d.boat}"/></svg>`;
export const esc=t=>String(t??'').replace(/[<>"'&]/g,v=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[v]));
export const fmt=(n,dec=1)=>(Number.isFinite(n)?Number(Math.abs(n)<.5*10**(-dec)?0:n).toFixed(dec).replace('.',','):'—');
export const clock=sec=>new Date((sec%86400)*1000).toISOString().slice(11,19);
export const deg=deg=>String(Math.round((deg%360+360)%360)%360).padStart(3,'0')+'°';
export const button=(cmd,title,symbol,label='',cls='')=>`<button type="button" class="${cls}" data-act="${cmd}" title="${esc(title)}" aria-label="${esc(title)}">${symbol?icon(symbol):''}${label}</button>`;
