import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('.',import.meta.url)), cli=path.join(root,'node_modules','.bin','knolo');
const pack=path.join(root,'pack','skills.v5'), pin=JSON.parse(readFileSync(path.join(root,'pack','pins.json')));
const evidence=path.join(root,'evidence');
const env={...process.env};const temp=mkdtempSync(path.join(os.tmpdir(),'quote-audit-verify-'));env.HOME=temp;
const run=args=>JSON.parse(execFileSync(cli,args,{encoding:'utf8',env,stdio:['ignore','pipe','pipe'],timeout:20000}));
function topic(bundle,marker){const json=JSON.parse(readFileSync(bundle));assert.ok(json.receipt.queryResult.plan.textQuery.terms.some(t=>t.text===marker.toLowerCase()),'wrong-topic receipt');assert.ok(!json.receipt.caller&&json.redacted?.caller===true,'caller not redacted');}
try{
 assert.equal(createHash('sha256').update(readFileSync(pack)).digest('hex'),pin.sha256);
 const report=run(['verify',pack]);assert.equal(report.verified,true);assert.equal(report.stateRoot,pin.stateRoot);
 const topics=[['allocation','QA-ALLOC-1'],['tax','QA-TAX-1'],['reconcile','QA-RECON-1']];
 for(const [n,m] of topics){const bundle=path.join(evidence,n+'.receipt.json');topic(bundle,m);const v=run(['receipt','verify',bundle,'--pack',pack]);assert.equal(v.ok,true);assert.equal(v.integrity,'record-and-replay');assert.equal(v.stateRoot,pin.stateRoot);const c=run(['receipt','cite',bundle,'--pack',pack]);assert.equal(c.pack.stateRoot,pin.stateRoot);console.log(n+': verified and cited '+v.receiptId)}
 let swaps=0;for(const [a] of topics)for(const [b,m] of topics)if(a!==b){assert.throws(()=>topic(path.join(evidence,a+'.receipt.json'),m),/wrong-topic/);swaps++}
 const bad=path.join(temp,'tampered.v5'),bytes=readFileSync(pack);bytes[bytes.length-1]^=1;writeFileSync(bad,bytes);
 assert.throws(()=>run(['receipt','verify',path.join(evidence,'allocation.receipt.json'),'--pack',bad]));
 console.log('Tampered pack rejected; '+swaps+' wrong-topic evidence swaps rejected by contract checks.');
}finally{rmSync(temp,{recursive:true,force:true})}
