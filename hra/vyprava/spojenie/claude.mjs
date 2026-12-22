import { main } from './agents.mjs';
process.env.CLNOTA_AGENT='Claude';
process.exitCode=await main(process.argv.slice(2));
