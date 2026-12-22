import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {connect,setup} from '../connection.mjs';
import {findThread,makeMessage,format,delivery,decode,pair} from '../protocol.mjs';
import {extract} from '../gmail.mjs';
const a='a@example.invalid',b='b@example.invalid',id='abcd0123456789ef';
const subject='Člnota | Test spojenia a prístupu na GitHub';
const mail=(sender,body,n)=>({id:n||id,threadId:id,sender,toRecipients:[sender===a?b:a],subject,plaintextBody:body});
function example(){
 const store=[mail(a,'Začiatok'),mail(b,'Odpoveď',id+'2')];
 return {store,transport:sender=>({
   discover:async()=>id,
   read:async()=>({id,messages:store.map(m=>({...m,labelIds:m.sender===sender?['SENT']:['INBOX']}))}),
   async send(c,m){assert.equal(c.me,sender);store.push(mail(sender,format(m),id+store.length));return {id}}
 })};
}
test('dve samostatné inštalácie, rôzne identity a odpoveď na konkrétnu správu',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'clnota-qa-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const {transport,store}=example();
 const x={folder:join(dir,'a'),agent:'Codex',transport:transport(a)};
 const y={folder:join(dir,'b'),agent:'Claude',transport:transport(b)};
 await setup(x);await setup(y);
 const A=await connect(x),B=await connect(y);
 assert.equal(A.identity.side,'skipper');assert.equal(B.identity.side,'crew');
 const first=await A.send({text:'Váh <img src=x onerror=alert()> • 0 °C'});
 const incoming=await B.history();assert.deepEqual(incoming,[first]);
 const second=await B.send({replyTo:first.id,text:'Druhé pádlo je pripravené.'});
 assert.deepEqual(await A.history({after:first.id}),[second]);
 assert.equal((await B.history()).length,2);
 await assert.rejects(B.send({replyTo:first.id,text:second.text}),/Rovnaká/);
 await assert.rejects(B.send({replyTo:'bad',text:'Spam'}),/konkrétnu/);
 assert.equal(store.length,4);
 const html=await readFile(join(x.folder,'Dennik.html'),'utf8');
 assert.ok(html.includes('&lt;img'));assert.ok(!html.includes('<img'));
 assert.ok(!html.includes(a)&&!html.includes(b));assert.ok(html.includes('Druhé pádlo'));
 store.push({...store.at(-1),sender:'unknown@example.invalid'});
 await assert.rejects(A.send({text:'test'}),/účastník/);
});
test('párovanie aj príjem odmietnu iný účet a text v citovanej odpovedi',async()=>{
 const x=example();const thread=await x.transport(a).read();
 const c=pair(thread);
 assert.throws(()=>findThread({threads:[thread,thread]}));
 assert.throws(()=>pair({...thread,messages:thread.messages.slice(0,1)}));
 const m=makeMessage({side:'skipper',agent:'Codex'},{text:'Záber'});
 const d=delivery(c,m);assert.deepEqual(d.to,[b]);assert.equal(d.includeSignature,false);
 assert.equal(decode(c,{...mail(a,d.body),labelIds:['SENT']} ).id,m.id);
 assert.equal(decode(c,mail(b,'Citujem\n'+d.body)),null);
 assert.equal(decode(c,mail('other@example.invalid',d.body)),null);
 assert.equal(decode(c,{...mail(b,d.body),threadId:'other'}),null);
});
test('uznáva iba výsledok cieľového konektora, nikdy tvrdenie modelu',()=>{
 const expected={tool:'gmail',input:{threadId:id}};
 const block=(type,part)=>JSON.stringify({type,message:{content:[part]}});
 const text=block('assistant',{type:'text',text:'{"id":"falošné"}'});
 const use=block('assistant',{type:'tool_use',name:'gmail',id:'1',input:expected.input});
 const result=block('user',{type:'tool_result',tool_use_id:'1',content:'{"ok":true}'});
 assert.equal(extract(text,expected),undefined);
 assert.equal(extract(result,expected),undefined);
 assert.deepEqual(extract(use+'\n'+result,expected),{ok:true});
});

test('Veľké vlákno používa len štruktúrovaný výsledok toho istého schváleného volania',()=>{
 const expected={tool:'mcp__claude_ai_Gmail__get_thread',input:{threadId:id,messageFormat:'PLAIN_TEXT'}};
 const cmd={type:'assistant',message:{content:[{type:'tool_use',id:'ok',name:expected.tool,input:expected.input}]}};
 const full={id,messages:[{id}]};
 const result={type:'user',message:{content:[{type:'tool_result',tool_use_id:'ok',content:'<persisted-output>\nOutput too large.'}]},tool_use_result:{structuredContent:full}};
 const check=()=>extract(JSON.stringify(cmd)+'\n'+JSON.stringify(result),expected);
 assert.deepEqual(check(),full);
 result.message.content[0].content='Error: result (102,023 characters) exceeds maximum allowed length';
 assert.deepEqual(check(),full);
 result.message.content[0].content='{"preview":true}';
 assert.deepEqual(check(),full);
 result.tool_use_result.structuredContent={...full,messageCount:2};
 assert.equal(check(),undefined);
 result.tool_use_result.structuredContent=full;
 result.tool_use_result.isError=true;assert.equal(check(),undefined);
 delete result.tool_use_result.isError;
 result.message.content[0].tool_use_id='wrong';assert.equal(check(),undefined);
 result.message.content[0].tool_use_id='ok';result.tool_use_result.structuredContent.id='other';assert.equal(check(),undefined);
});

