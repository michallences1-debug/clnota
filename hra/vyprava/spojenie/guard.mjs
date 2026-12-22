// Temporary PreToolUse filter for one Claude Code process. No change to global hooks.
import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { join } from 'node:path';

try {
 const call=JSON.parse(readFileSync(0,'utf8'));
 if (call.tool_name==='ToolSearch')process.exit(0);
 const folder=process.env.CLNOTA_REQUEST_DIR;
 const approved=JSON.parse(readFileSync(join(folder,'request.json'),'utf8'));
 if(call.tool_name===approved.tool && isDeepStrictEqual(call.tool_input,approved.input)){
   // Exclusive creation blocks a second invocation even on a retry.
   writeFileSync(join(folder,'once'),'ok',{flag:'wx',mode:0o600});
   process.exit(0);
 }
} catch {}
process.stderr.write('Člnota povoľuje iba jednu vopred určenú operáciu s presnými parametrami.\n');
process.exitCode=2;
