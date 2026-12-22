export const modes={paddle:'Pádla',motor:'Motor',sail:'Plachta',reef:'Malá plachta',roof:'Strecha'};
export const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
export const mix=(a,b,t)=>a+(b-a)*t;
export const damp=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-rate*dt));
export function rng(seed){let n=seed|0;return ()=>{n=(n+0x6d2b79f5)|0;let x=Math.imul(n^(n>>>15),1|n);x^=x+Math.imul(x^(x>>>7),61|x);return ((x^(x>>>14))>>>0)/4294967296}}
export const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};

