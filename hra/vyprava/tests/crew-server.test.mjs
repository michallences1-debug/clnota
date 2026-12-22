// tests/crew-server.test.mjs: spustenie: node --test tests/crew-server.test.mjs
import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';
import test from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { WebSocket } from 'ws';
import { attachCrew, markBrowser } from '../tools/crew-server.mjs';

const options = { timeout: 8_000 };
const until = async (check) => { while (!check()) await new Promise(setImmediate); };
const crewIs = (...occupied) => (msg) => isDeepStrictEqual(msg.occupied, occupied);

async function start(t) {
  const calls = { handle: [], presence: [], dt: [], decisions:[] };
  let flow = 1;
  const room = {
    handle(index, msg) {
      calls.handle.push([index, msg]);
      if (msg.type !== 'set') return undefined;
      flow = msg.flow;
      return { type: 'ok', flow };
    },
    setMiddle: open => calls.decisions.push(open),
    presence: (index, on) => calls.presence.push([index, on]),
    advance: (dt) => calls.dt.push(dt),
    snapshot: () => ({ type: 'state', flow }),
  };
  const server = http.createServer((req, res) => res.end());
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const crew = attachCrew(server, { room, prefix: '/tajna', publicHost: 'clnota.example', version: 'v1' });
  t.after(() => { crew.close(); server.close(); });
  const host = `127.0.0.1:${server.address().port}`;

  async function connect(path = '/posadka', origin = `http://${host}`, cookie) {
    const ws = new WebSocket(`ws://${host}${path}`, { origin, headers:cookie?{Cookie:cookie}:{} });
    const inbox = [];
    ws.on('error', () => {});
    ws.on('message', (data) => { inbox.push(JSON.parse(data.toString())); ws.emit('inbox'); });
    await once(ws, 'open');
    return {
      ws,
      send: (msg) => ws.send(JSON.stringify(msg)),
      // Vráti prvú vyhovujúcu správu a zahodí všetko pred ňou.
      async next(type, match = () => true) {
        for (;;) {
          const i = inbox.findIndex((msg) => msg.type === type && match(msg));
          if (i >= 0) return inbox.splice(0, i + 1).at(-1);
          await once(ws, 'inbox');
        }
      },
    };
  }

  const refused = (path, origin = `http://${host}`) => new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://${host}${path}`, { origin });
    ws.on('error', () => {});
    ws.on('open', () => { ws.terminate(); reject(new Error('spojenie malo byť odmietnuté')); });
    ws.on('unexpected-response', (req, res) => { resolve(res.statusCode); req.destroy(); });
  });
  return { calls, connect, refused };
}

test('pustí len povolenú cestu, origin a najviac 6 spojení', options, async (t) => {
  const { connect, refused } = await start(t);
  assert.equal(await refused('/ine'), 404);
  assert.equal(await refused('/posadka', 'https://utocnik.example'), 403);
  const first = await connect('/tajna/posadka', 'https://clnota.example');
  assert.deepEqual(await first.next('hello'), { type: 'hello', version: 'v1', occupied: [false, false] });
  for (let i = 0; i < 5; i++) await connect();
  assert.equal(await refused('/posadka'), 503);
});

test('dvaja hráči, obsadené miesto, zmena parametra a pozorovateľ', options, async (t) => {
  const { calls, connect } = await start(t);
  const [a, b, watcher] = [await connect(), await connect(), await connect()];

  watcher.send({ type: 'input', left: true });
  watcher.send({ type: 'join', seat: -1 });
  assert.deepEqual(await watcher.next('seat'), { type: 'seat', seat: -1, key: '' });
  await watcher.next('state');
  assert.equal(calls.handle.length, 0);
  assert.equal(calls.dt.length, 0);

  a.send({ type: 'join', seat: 0 });
  assert.ok((await a.next('seat')).key.length >= 32);
  await a.next('state');
  b.send({ type: 'join', seat: 0, key: 'zly' });
  assert.deepEqual(await b.next('busy'), { type: 'busy', seat: 0 });
  b.send({ type: 'join', seat: 1 });
  assert.equal((await b.next('seat')).seat, 1);
  await watcher.next('crew', crewIs(true, true));

  const change = { type: 'set', flow: 2.5 };
  b.send(change);
  assert.deepEqual(await b.next('ok'), { type: 'ok', flow: 2.5 });
  for (const client of [a, b, watcher]) await client.next('state', (msg) => msg.flow === 2.5);
  assert.deepEqual(calls.handle, [[1, change]]);
  await until(() => calls.dt.length > 3);
  assert.ok(calls.dt.every((dt) => dt > 0 && dt <= 0.25));
});

test('kľúč obnoví sedadlo práve raz', options, async (t) => {
  const { calls, connect } = await start(t);
  const a = await connect();
  a.send({ type: 'join', seat: 0 });
  const { key: firstKey } = await a.next('seat');
  a.ws.terminate();

  const back = await connect();
  back.send({ type: 'join', seat: 0, key: firstKey });
  const { seat, key: secondKey } = await back.next('seat');
  assert.equal(seat, 0);
  assert.notEqual(secondKey, firstKey);

  const other = await connect();
  other.send({ type: 'join', seat: 0, key: firstKey });
  await other.next('busy');

  // Platný kľúč prevezme aj spojenie, ktoré server ešte považuje za živé.
  const replaced = once(back.ws, 'close');
  other.send({ type: 'join', seat: 0, key: secondKey });
  assert.equal((await other.next('seat')).seat, 0);
  await replaced;
  assert.deepEqual(calls.presence, [[0, true], [0, false], [0, true], [0, false], [0, true]]);
});

test('sedadlo je po výpadku chránené 10 s, leave ho uvoľní hneď', options, async (t) => {
  const { calls, connect } = await start(t);
  const [a, b] = [await connect(), await connect()];
  a.send({ type: 'join', seat: 0 });
  await b.next('crew', crewIs(true, false));

  t.mock.timers.enable({ apis: ['setTimeout'] });
  a.ws.terminate();
  await until(() => calls.presence.length === 2);
  t.mock.timers.tick(9_999);
  b.send({ type: 'join', seat: 0 });
  await b.next('busy');
  t.mock.timers.tick(1);
  await b.next('crew', crewIs(false, false));

  b.send({ type: 'join', seat: 1 });
  await b.next('crew', crewIs(false, true));
  b.send({ type: 'leave' });
  assert.equal((await b.next('seat')).seat, -1);
  await b.next('crew', crewIs(false, false));
  assert.deepEqual(calls.presence, [[0, true], [0, false], [1, true], [1, false]]);
});

test('spam sa obmedzí, posledný vstup prejde a binárna správa odpojí', options, async (t) => {
  const { calls, connect } = await start(t);
  const a = await connect();
  a.send({ type: 'join', seat: 0 });
  await a.next('seat');
  for (let n = 1; n <= 400; n++) a.send({ type: 'input', n });
  await until(() => calls.handle.at(-1)?.[1].n === 400);
  assert.ok(calls.handle.length < 400);

  const closed = once(a.ws, 'close');
  a.ws.send(Buffer.from([1, 2, 3]));
  assert.equal((await closed)[0], 1003);
});

test('Stratená odpoveď pri obnove miesta, pôvodný kľúč po potvrdení zanikne',options,async t=>{
 const {connect,calls}=await start(t);
 const a=await connect();
 a.send({type:'join',seat:0});
 const key=(await a.next('seat')).key;
 a.ws.terminate();await until(()=>calls.presence.length===2);
 const b=await connect();b.send({type:'join',seat:0,key});
 await b.next('seat');b.ws.terminate();await until(()=>calls.presence.length===4);
 const c=await connect();c.send({type:'join',seat:0,key});
 assert.equal((await c.next('seat')).seat,0);
 c.send({type:'input',steer:0});await until(()=>calls.handle.length===1);
 c.ws.terminate();await until(()=>calls.presence.length===6);
 const d=await connect();d.send({type:'join',seat:0,key});
 assert.equal((await d.next('busy')).seat,0);
});

test('Miesto možno vedome prevziať len vo vlastnej relácii, stará karta sleduje',options,async t=>{
 const {connect,calls}=await start(t);
 const marker='clnota_tabs_v1='+'a'.repeat(32);
 const arrive=cookie=>connect(undefined,undefined,cookie);
 const first=await arrive('other=test; '+marker);
 first.send({type:'join',seat:1});
 const prior=(await first.next('seat')).key;
 const second=await arrive(marker);
 const info=await second.next('hello');
 assert.deepEqual(info.own,[false,true]);
 assert.ok(!JSON.stringify(info).includes(prior));
 assert.ok(!JSON.stringify(info).includes(marker.slice(-32)));
 const other=await arrive('clnota_tabs_v1='+'b'.repeat(32));
 for(const client of [other,await arrive(),await arrive('clnota_tabs_v1=bad')]){
  assert.equal((await client.next('hello')).own,undefined);
  client.send({type:'join',seat:1,take:true});
  assert.equal((await client.next('busy')).seat,1);
 }
 second.send({type:'join',seat:1});
 await second.next('busy');
 second.send({type:'join',seat:1,take:true});
 const moved=await second.next('seat');
 assert.equal(moved.seat,1);assert.notEqual(moved.key,prior);
 assert.deepEqual(await first.next('seat'),{type:'seat',seat:-1,key:'',moved:true});
 assert.deepEqual((await first.next('crew')).own,[false,true]);
 assert.equal((await second.next('crew')).own,undefined);
 first.send({type:'set',flow:98});
 first.send({type:'join',seat:1,key:prior});await first.next('busy');
 second.send({type:'set',flow:3});await second.next('ok');
 await first.next('state',m=>m.flow===3);
 assert.deepEqual(calls.handle,[[1,{type:'set',flow:3}]]);
 second.send({type:'leave'});await second.next('seat');
 other.send({type:'join',seat:1});await other.next('seat');
 first.send({type:'join',seat:1,take:true});
 assert.equal((await first.next('busy')).seat,1);
});

test('Dočasná značka prehliadača iba v ceste hry, bez prepisu existujúcej',()=>{
 const make=(method,cookie,secure=true)=>{
  const changes={};
  markBrowser({method,headers:{cookie}},{setHeader:(k,v)=>changes[k]=v},'/hra',secure);
  return changes['Set-Cookie'];
 };
 const value=make('GET');
 assert.match(value,/^clnota_tabs_v1=[a-zA-Z0-9_-]{32}; Path=\/hra\/; HttpOnly; SameSite=Strict; Secure$/);
 assert.equal(make('GET',value.split(';')[0]),undefined);
 assert.equal(make('HEAD'),undefined);
 assert.notEqual(make('GET'),value);
 assert.ok(!make('GET',null,false).includes('Secure'));
});

test('Stred vyžaduje dve odlišné potvrdenia, odvolanie okamžite ukončí ovládanie',options,async t=>{
 const {connect,calls}=await start(t);
 const [a,b,c,watcher]=await Promise.all([connect(),connect(),connect(),connect()]);
 const vote={type:'action',name:'middle',on:true};
 const stand=async(p,i)=>{p.send({type:'join',seat:i});assert.equal((await p.next('seat')).seat,i)};
 await stand(a,0);
 a.send(vote);await a.next('warn');
 await stand(b,1);
 c.send(vote);
 c.send({type:'join',seat:2});
 assert.equal((await c.next('busy')).locked,true);
 a.send(vote);a.send(vote);
 assert.deepEqual((await b.next('crew',m=>m.votes?.[0])).votes,[true,false]);
 c.send({type:'join',seat:2});await c.next('busy');
 assert.deepEqual(calls.decisions,[]);
 b.send(vote);
 assert.deepEqual((await c.next('crew',crewIs(true,true,false))).votes,[true,true]);
 assert.deepEqual(calls.decisions,[true]);
 a.send({type:'join',seat:2});assert.equal((await a.next('busy')).locked,true);
 await stand(c,2);c.send({...vote,on:false});await c.next('warn');
 c.send({type:'set',flow:4});await c.next('ok');
 watcher.send({type:'join',seat:2,take:true});await watcher.next('busy');
 a.send({...vote,on:false});
 assert.ok((await c.next('seat')).closed);
 c.send({type:'set',flow:7});
 c.send({type:'join',seat:2});await c.next('busy');
 assert.deepEqual(calls.handle,[[2,{type:'set',flow:4}]]);
 assert.deepEqual(calls.decisions,[true,false]);
 a.send(vote);await b.next('crew',m=>m.votes?.[0]&&!m.votes?.[1]);
 c.send({type:'join',seat:2});await c.next('busy');
});

test('Dočasný výpadok drží hlas, nový človek po uvoľnení ho nezdedí',options,async t=>{
 const {connect,calls}=await start(t);
 const [a,b,c]=await Promise.all([connect(),connect(),connect()]);
 const vote={type:'action',name:'middle',on:true};
 const sit=async(p,seat,key)=>{p.send({type:'join',seat,key});return (await p.next('seat')).key};
 const key=await sit(a,0);await sit(b,1);
 a.send(vote);await b.next('crew',m=>m.votes?.[0]);b.send(vote);
 await c.next('crew',crewIs(true,true,false));await sit(c,2);
 a.ws.terminate();await until(()=>calls.presence.some(([i,on])=>i===0&&!on));
 const back=await connect();
 assert.deepEqual((await back.next('hello')).votes,[true,true]);
 await sit(back,0,key);assert.deepEqual(calls.decisions,[true]);
 back.send({type:'leave'});await back.next('seat');
 assert.ok((await c.next('seat')).closed);
 assert.deepEqual(calls.decisions,[true,false]);
 const newcomer=await connect();
 const info=await newcomer.next('hello');
 assert.equal(info.votes,undefined);assert.deepEqual(info.occupied,[false,true]);
 await sit(newcomer,0);newcomer.send(vote);
 c.send({type:'join',seat:2});await c.next('busy');
});

test('Dve karty jedného profilu nepotvrdia stred za oboch hráčov',options,async t=>{
 const {connect,calls}=await start(t);
 const seat=async i=>{
  const p=await connect(undefined,undefined,'clnota_tabs_v1='+'c'.repeat(32));
  p.send({type:'join',seat:i});await p.next('seat');return p;
 };
 const a=await seat(0),b=await seat(1);
 for(const p of [a,b]){
  p.send({type:'action',name:'middle',on:true});
  assert.match((await p.next('warn')).text,/profilu/);
 }
 assert.deepEqual(calls.decisions,[]);
});
