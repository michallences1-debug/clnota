// tools/crew-server.mjs: posádka Člnoty s voliteľným tretím miestom cez WebSocket (Node 22+, npm ws).
//
// Klient → server: {type:'join',seat:0|1|2|-1,key?,take?}, {type:'leave'} a od posádky input / set / action.
// Server → klient: hello, seat, busy, crew, state a prípadná odpoveď z room.handle().
//
// Kľúč platí na jedno obnovenie, potom server vydá nový. Platný kľúč prevezme sedadlo aj vtedy,
// keď server výpadok ešte nezistil. Pozorovateľ má seat -1 a prázdny kľúč.
// Room musí pri presence(index, false) pustiť všetky držané ovládače toho hráča.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';

const MAX_PEERS = 6;
const GRACE_MS = 10_000;
const TICK_MS = 16;
const STATE_EVERY = 4; // každý 4. tik, približne 15 Hz
const MAX_DT = 0.25; // po uspaní Macu nedobiehame celý výpadok
const HEARTBEAT_MS = 5_000; // allow slow shader compilation on software renderers
const RATE = 90; // správ za sekundu
const BURST = 180;
const JOIN_COST = 15;
const MAX_OVER = 500; // správ nad limit za jeden heartbeat
const JOIN_SLACK = 16 * 1024;
const MAX_BUFFER = 256 * 1024;

const sameKey = (key, given) => {
  if (typeof given !== 'string') return false;
  const a = Buffer.from(key);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
};

// A browser session may have several tabs. The opaque marker is never put
// in the page, telemetry, stored voyage or a message to another browser.
const marker = 'clnota_tabs_v1';
const browserId = req => req.headers.cookie?.split(';').map(v=>v.trim())
  .find(v=>v.startsWith(marker+'=') && /^[A-Za-z0-9_-]{32}$/.test(v.slice(marker.length+1)))
  ?.slice(marker.length+1);
export function markBrowser(req, res, prefix='', secure=false) {
  if(req.method!=='GET'||browserId(req))return;
  res.setHeader('Set-Cookie',marker+'='+randomBytes(24).toString('base64url')+
    '; Path='+prefix+'/; HttpOnly; SameSite=Strict'+(secure?'; Secure':''));
}

export function attachCrew(server, { room, prefix = '', publicHost = '', version }) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
  const paths = new Set(['/posadka', `${prefix}/posadka`]);
  const peers = new Set();
  const seats = [null, null]; // { peer | null, key, timer }
  let last = performance.now();
  let ticks = 0;

  const own = (held,peer) => !!(held?.device && held.peer!==peer && sameKey(held.device,peer.device));
  function availability(peer) {
    const occupied=seats.map(Boolean);
    const mine=seats.map(s=>own(s,peer));
    const votes=seats.slice(0,2).map(s=>!!s?.accepted);
    const msg={occupied};
    if(mine.some(Boolean))msg.own=mine;
    if(votes.some(Boolean))msg.votes=votes;
    return msg;
  }

  function push(peer, text) {
    if (peer.ws.readyState !== WebSocket.OPEN) return;
    if (peer.ws.bufferedAmount > MAX_BUFFER) peer.ws.terminate();
    else peer.ws.send(text);
  }
  const send = (peer, msg) => push(peer, JSON.stringify(msg));

  function sendCrew() {
    for (const peer of peers) send(peer, { type: 'crew', ...availability(peer) });
  }

  // Komu ešte neodišli staršie dáta, ten tento stav vynechá a dostane až niektorý novší.
  let pausedSnapshot='',pausedAt=0;
  function sendState(maxBuffered,force=false) {
    if (!peers.size) return;
    const packet=room.snapshot(true),text=JSON.stringify(packet);
    if(packet.running===false){
      const now=performance.now();
      if(!force && text===pausedSnapshot && now-pausedAt<2000)return;
      pausedAt=now;pausedSnapshot=text;
    }else pausedSnapshot='';
    for (const peer of peers) {
      if (peer.ws.bufferedAmount > MAX_BUFFER) peer.ws.terminate();
      else if (peer.ws.bufferedAmount <= maxBuffered) push(peer,text);
    }
  }

  function allow(peer, cost) {
    const now = performance.now();
    peer.tokens = Math.min(BURST, peer.tokens + ((now - peer.at) * RATE) / 1000);
    peer.at = now;
    if (peer.tokens < cost) return false;
    peer.tokens -= cost;
    return true;
  }

  // The decision belongs to the two seated paddlers, not to the boat
  // configuration or to an individual connection. A brief reconnect keeps
  // both consents; an explicit departure or expired reservation clears them.
  function closeMiddle() {
    for(const seat of seats.slice(0,2))if(seat)seat.accepted=false;
    if(seats.length<3)return;
    const held=seats.pop();
    if(held)clearTimeout(held.timer);
    if(held?.peer){
      held.peer.seat=-1;held.peer.late=null;
      send(held.peer,{type:'seat',seat:-1,key:'',closed:true});
      room.presence(2,false);
    }
    room.setMiddle(false);
  }

  function consent(peer,requested) {
    const i=peer.seat;
    const tell=text=>send(peer,{type:'warn',text});
    if(i!==0&&i!==1)return tell('Stred povoľujú len zadák a predák.');
    if(typeof requested!=='boolean'||typeof room.setMiddle!=='function')return;
    if(requested){
      if(!seats[0]?.peer||!seats[1]?.peer)return tell('Počkaj, kým budú na palube zadák aj predák.');
      if(seats[0].device&&sameKey(seats[0].device,seats[1].device))
        return tell('Každý potvrďte zo svojho profilu prehliadača.');
      if(seats[i].accepted)return;
      seats[i].accepted=true;
      if(seats[1-i].accepted){
        room.setMiddle(true);seats.push(null);
      }else send(seats[1-i].peer,{type:'warn',text:'Spoluhráč navrhuje tretie miesto. Rozhodni cez Posádku.'});
    }else if(seats.length===3)closeMiddle();
    else seats[i].accepted=false;
    sendCrew();sendState(JOIN_SLACK,true);
  }

  function vacate(peer) {
    const index = peer.seat;
    if (index < 0) return false;
    if(index<2)closeMiddle();
    seats[index] = null;
    peer.seat = -1;
    peer.late = null;
    room.presence(index, false);
    return true;
  }

  function observe(peer) {
    const changed = vacate(peer);
    send(peer, { type: 'seat', seat: -1, key: '' });
    if (changed) sendCrew();
  }

  function takeSeat(peer, index, recoveryKey, transfer) {
    vacate(peer);
    const held = seats[index];
    if (held) clearTimeout(held.timer);
    if (held?.peer) {
      held.peer.seat = -1;
      held.peer.late = null;
      if (transfer) send(held.peer,{type:'seat', seat:-1, key:'', moved:true});
      else held.peer.ws.terminate();
      // A voluntary handoff keeps the same crew member in the simulation.
      // Let go of their controls without pausing if they were the only player.
      if (transfer && room.release) room.release(index);
      else room.presence(index, false);
    }
    const continuing=transfer && held?.peer && room.release;
    seats[index] = { peer, device:peer.device, accepted:!!held?.accepted, key: randomBytes(24).toString('base64url'), recoveryKey, timer: null };
    peer.seat = index;
    if (!continuing) room.presence(index, true);
  }

  function join(peer, { seat: index, key, take }) {
    if (index === -1) {
      observe(peer);
    } else if (index === 0 || index === 1 || index === 2) {
      if(index===2&&(seats.length<3||peer.seat===0||peer.seat===1))
        return send(peer,{type:'busy',seat:2,locked:true});
      const held = seats[index];
      // If the connection died before the new seat response arrived, the
      // previous key may reattach to that otherwise empty reservation only.
      // It never replaces a live peer or survives the first confirmed input.
      const recover=held&&!held.peer&&held.recoveryKey&&sameKey(held.recoveryKey,key);
      const transfer = take === true && own(held,peer);
      if (held && held.peer !== peer && !sameKey(held.key, key) && !recover && !transfer) {
        return send(peer, { type: 'busy', seat: index });
      }
      if (peer.seat !== index) takeSeat(peer, index, held&&!transfer?key:undefined, transfer);
      send(peer, { type: 'seat', seat: index, key: seats[index].key });
      sendCrew();
    } else return;
    if(room.history && performance.now()-(peer.historyAt??-5000)>4000){
      peer.historyAt=performance.now();
      send(peer,room.history());
    }
    sendState(JOIN_SLACK,true);
  }

  function deliver(peer, msg) {
    let reply;
    try {
      reply = room.handle(peer.seat, msg);
    } catch (err) {
      console.error('posadka: room.handle zlyhalo:', err?.stack);
      return peer.ws.close(1011);
    }
    if (reply && typeof reply === 'object') send(peer, reply);
  }

  function onMessage(peer, data, isBinary) {
    if (peer.ws.readyState !== WebSocket.OPEN) return;
    if (isBinary) return peer.ws.close(1003);
    peer.missed = 0;
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return peer.ws.close(1007);
    }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return peer.ws.close(1008);

    const allowed = allow(peer, msg.type === 'join' ? JOIN_COST : 1);
    if (!allowed && ++peer.over > MAX_OVER) return peer.ws.close(1008);
    if (msg.type === 'leave') {
      if (peer.seat >= 0) observe(peer);
    } else if (msg.type === 'join') {
      if (allowed) join(peer, msg);
    } else if (peer.seat >= 0 && ['input', 'set', 'action'].includes(msg.type)) {
      seats[peer.seat].recoveryKey=undefined;
      if (msg.type === 'input') peer.late = allowed ? null : msg; // posledný vstup (pustenie šípky) sa nestratí
      if (allowed && msg.type==='action' && msg.name==='middle') consent(peer,msg.on);
      else if (allowed) deliver(peer, msg);
    }
  }

  function onClose(peer) {
    peers.delete(peer);
    const index = peer.seat;
    if (index < 0) return;
    peer.seat = -1;
    seats[index].peer = null;
    const held=seats[index];
    seats[index].timer = setTimeout(() => {
      if(seats[index]!==held)return;
      if(index<2)closeMiddle();
      seats[index] = null;
      sendCrew();
    }, GRACE_MS);
    room.presence(index, false);
  }

  function onConnection(ws,req) {
    const peer = { ws, device:browserId(req), seat: -1, tokens: BURST, at: performance.now(), over: 0, missed: 0, late: null };
    peers.add(peer);
    ws.on('error', () => {}); // po chybe vždy nasleduje close
    ws.on('pong', () => { peer.missed = 0; });
    ws.on('message', (data, isBinary) => onMessage(peer, data, isBinary));
    ws.on('close', () => onClose(peer));
    send(peer, { type: 'hello', version: typeof version==='function'?version():version, ...availability(peer) });
  }

  function originAllowed(origin) {
    if (publicHost && origin === `https://${publicHost}`) return true;
    const port = server.address()?.port;
    return origin === `http://127.0.0.1:${port}` || origin === `http://localhost:${port}`;
  }

  function refuse(socket, status) {
    socket.on('error', () => {});
    socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`, () => socket.destroy());
  }

  function onUpgrade(req, socket, head) {
    if (req.method !== 'GET' || !paths.has(req.url)) return refuse(socket, '404 Not Found');
    if (!originAllowed(req.headers.origin)) return refuse(socket, '403 Forbidden');
    if (peers.size >= MAX_PEERS) return refuse(socket, '503 Service Unavailable');
    wss.handleUpgrade(req, socket, head, onConnection);
  }
  server.on('upgrade', onUpgrade);

  const loop = setInterval(() => {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, MAX_DT);
    last = now;
    for (const seat of seats) {
      const peer = seat?.peer;
      if (!peer?.late || !allow(peer, 1)) continue;
      const msg = peer.late;
      peer.late = null;
      deliver(peer, msg);
    }
    if (seats.some(s=>s?.peer)) room.advance(dt);
    if (++ticks % STATE_EVERY === 0) sendState(0);
  }, TICK_MS);

  const heartbeat = setInterval(() => {
    for (const peer of peers) {
      peer.over = 0;
      if (peer.missed >= 3) peer.ws.terminate();
      else {
        peer.missed++;
        peer.ws.ping();
      }
    }
  }, HEARTBEAT_MS);

  return {
    close() {
      server.off('upgrade', onUpgrade);
      clearInterval(loop);
      clearInterval(heartbeat);
      for (const seat of seats) if (seat) clearTimeout(seat.timer);
      for (const peer of peers) {
        vacate(peer);
        peer.ws.terminate();
      }
      seats.fill(null);
      wss.close();
    },
  };
}
