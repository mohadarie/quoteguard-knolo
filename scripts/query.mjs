import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve(new URL('..',import.meta.url).pathname);
const receiver=process.env.QUOTE_AUDIT_RECEIVER||path.join(root,'.build','receiver');
const env={...process.env,HOME:receiver};
const bin=n=>path.join(root,'node_modules','.bin',n);
const config=path.join(receiver,'knolo-mcp.json'), pack=path.join(receiver,'image','skills.v5');
const evidence=process.env.QUOTE_AUDIT_EVIDENCE||path.join(root,'evidence');mkdirSync(evidence,{recursive:true});
const cp=spawn(bin('knolo-mcp'),['--config',config],{env,stdio:['pipe','pipe','pipe']});
let id=0,buffer='',errors='',pending=new Map();
cp.stderr.on('data',x=>errors+=x.toString());
cp.stdout.setEncoding('utf8');
cp.stdout.on('data',text=>{buffer+=text;let i;while((i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i);buffer=buffer.slice(i+1);if(!line.trim())continue;const m=JSON.parse(line),p=pending.get(m.id);if(p){clearTimeout(p.timer);pending.delete(m.id);if(m.error)p.reject(new Error(JSON.stringify(m.error)));else p.resolve(m.result);}}});
function call(method,params){const n=++id;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(n);reject(new Error('timeout '+method+' '+errors))},15000);pending.set(n,{resolve,reject,timer});cp.stdin.write(JSON.stringify({jsonrpc:'2.0',id:n,method,params})+'\n')})}
const notify=method=>cp.stdin.write(JSON.stringify({jsonrpc:'2.0',method})+'\n');
const tool=async(name,args)=>{const r=await call('tools/call',{name,arguments:args});assert.equal(r.isError??false,false,JSON.stringify(r));return r.structuredContent};
function cli(args){return execFileSync(bin('knolo'),args,{env,encoding:'utf8',timeout:20000})}
const verified=[];
try{
 const init=await call('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'quote-audit-demo',version:'1.0.0'}});assert.equal(init.serverInfo.name,'knolo');notify('notifications/initialized');
 const listed=await call('tools/list',{});assert.ok(listed.tools.some(x=>x.name==='knolo_search'));
 const status=await tool('knolo_status',{});assert.equal(status.mounts[0].imageId??status.mounts[0].id,'skills');
 const verify=await tool('knolo_verify',{imageId:'skills'});assert.equal(verify.results[0].valid,true);
 for(const [name,query,marker] of [['allocation','QA-ALLOC-1 proportional discount allocation','QA-ALLOC-1'],['tax','QA-TAX-1 line tax boundary','QA-TAX-1'],['reconcile','QA-RECON-1 reconciliation abstention','QA-RECON-1']]){
  const s=await tool('knolo_search',{query,imageIds:['skills']});
  assert.ok(s.hits.length>0,'empty '+name);const hit=s.hits.find(h=>h.excerpt.includes(marker))??s.hits[0];
  const got=await tool('knolo_get',{imageId:hit.imageId,objectId:hit.objectId,stateRoot:hit.stateRoot});
  assert.ok(got.content.includes(marker),'retrieved wrong guide '+name+' '+got.content);
  const receipt=s.receipts[0].receiptId;assert.match(receipt,/^qr_/);
  const bundle=path.join(evidence,name+'.receipt.json');
  cli(['receipt','export',receipt,'--config',config,'--out',bundle,'--redact']);
  const v=JSON.parse(cli(['receipt','verify',bundle,'--pack',pack]));assert.equal(v.ok,true);assert.equal(v.integrity,'record-and-replay');
  const c=JSON.parse(cli(['receipt','cite',bundle,'--pack',pack]));assert.equal(c.version,'knolo-verified-answer-v1');
  writeFileSync(path.join(evidence,name+'.verify.json'),JSON.stringify(v,null,2)+'\n');writeFileSync(path.join(evidence,name+'.cite.json'),JSON.stringify(c,null,2)+'\n');
  // Never publish a raw audit or the absolute-path receiver config. Sanitized proof only.
  verified.push({guide:marker,query,retrievedMarker:true,receiptId:receipt,integrity:v.integrity,decision:v.decision});
 }
 writeFileSync(path.join(evidence,'query-summary.json'),JSON.stringify(verified,null,2)+'\n');
 console.log(JSON.stringify(verified,null,2));
}finally{cp.kill();for(const p of pending.values())clearTimeout(p.timer);}
