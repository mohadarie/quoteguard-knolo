import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateQuote,auditQuote} from '../audit.mjs';
const q=(lines,discountMinor=0)=>({currency:'AED',taxPolicy:'line-half-up-explicit-bps',lines,discountMinor});
const l=(id,unitMinor,taxBps=0,quantity=1)=>({id,unitMinor,taxBps,quantity});
function declared(input){const c=calculateQuote(input);return {...input,declared:{lines:structuredClone(c.lines),totals:{...c.totals}}}}
test('one minor unit split is conserved and stable across input order',()=>{
 const a=q([l('b',1),l('a',1)],1),b=q([...a.lines].reverse(),1);
 assert.deepEqual(calculateQuote(a),calculateQuote(b));
 assert.deepEqual(calculateQuote(a).lines.map(x=>x.discount),[1,0]);
});
test('line tax half-up differs from aggregate rounding',()=>{const out=calculateQuote(q([l('a',1,5000),l('b',1,5000)]));assert.equal(out.totals.tax,2);assert.equal(out.totals.final,4)});
test('realistic synthetic shop quote',()=>{
 const c=calculateQuote(q([l('T01',2700,500,50),l('SETUP',3500,500)],6750));
 assert.equal(c.totals.gross,138500);assert.equal(c.totals.discount,6750);assert.equal(c.totals.net,131750);
 assert.equal(c.lines.reduce((s,x)=>s+x.final,0),c.totals.final);
});
test('valid fixture passes',()=>assert.equal(auditQuote(declared(q([l('a',100),l('b',300)],15))).status,'PASS'));
test('same grand total but wrong discount allocation is flagged',()=>{
 const input=declared(q([l('a',100),l('b',100)],1));
 input.declared.lines[0].discount=0;input.declared.lines[0].net=100;input.declared.lines[0].final=100;
 input.declared.lines[1].discount=1;input.declared.lines[1].net=99;input.declared.lines[1].final=99;
 const r=auditQuote(input);assert.equal(r.status,'MISMATCH');assert.equal(r.mismatches.length,6);assert.ok(r.mismatches.every(x=>x.path.startsWith('lines.')));
});
test('missing declaration or line ID, unknown rates, currencies, duplicates abstain',()=>{
 const base=q([l('x',1)]);
 for(const input of [base,{...base,taxPolicy:'invoice-round'},q([l('x',1),l('x',2)]),q([{...l('x',1),currency:'USD'}]),q([{id:'x',unitMinor:1,quantity:1}]),q([l('x',1)],2),q([l('x',1.1)]),q([l('x',-1)]),{...declared(base),declared:{lines:[],totals:{}}}])assert.equal(auditQuote(input).status,'ABSTAIN');
});
test('zero gross conserves zero discount, no division by zero',()=>assert.equal(calculateQuote(q([l('zero',0,500)],0)).totals.final,0));
test('huge arithmetic uses BigInt; unsafe outputs abstain',()=>{const base=q([l('a',9007199254740990),l('b',1)],0);assert.equal(calculateQuote(base).totals.final,Number.MAX_SAFE_INTEGER);assert.equal(auditQuote(q([l('a',Number.MAX_SAFE_INTEGER,10000)])).status,'ABSTAIN')});
test('exhaustive small gross allocations preserve all invariants and permutation independence',()=>{
 let n=0;
 for(let a=0;a<=12;a++)for(let b=0;b<=12;b++)for(let c=0;c<=12;c++)for(let d=0;d<=a+b+c;d++){
   const inq=q([l('c',c),l('a',a),l('b',b)],d),r=calculateQuote(inq),reverse=calculateQuote({...inq,lines:[...inq.lines].reverse()});
   assert.equal(r.totals.discount,d);assert.equal(r.totals.net,a+b+c-d);assert.deepEqual(r,reverse);
   for(const row of r.lines)assert.ok(row.discount>=0&&row.discount<=row.gross);
   n++;
 }
 assert.equal(n,41743);
});
