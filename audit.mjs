import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const sortId=(a,b)=>a<b?-1:a>b?1:0;
const POLICY='line-half-up-explicit-bps';
const MAX=BigInt(Number.MAX_SAFE_INTEGER);
class Invalid extends Error {}
function integer(v,name,{min=0,max=Number.MAX_SAFE_INTEGER}={}) {
  if (!Number.isSafeInteger(v)||v<min||v>max) throw new Invalid(name+' must be an integer in the supported range');
  return BigInt(v);
}
function safe(v,name) {
  if(v<0n||v>MAX)throw new Invalid(name+' exceeds safe minor-unit range');
  return Number(v);
}
function sum(values){return values.reduce((a,b)=>a+b,0n)}
export function calculateQuote(q) {
  if(!q||typeof q!=='object'||Array.isArray(q))throw new Invalid('quote document required');
  if(!/^[A-Z]{3}$/.test(q.currency??''))throw new Invalid('explicit three-letter currency required');
  if(q.taxPolicy!==POLICY)throw new Invalid('unsupported or missing tax policy');
  if(!Array.isArray(q.lines)||q.lines.length<1||q.lines.length>1000)throw new Invalid('1 to 1000 lines required');
  const ids=new Set();
  const rows=q.lines.map((l,i)=>{
    if(!l||typeof l!=='object'||typeof l.id!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(l.id)||ids.has(l.id))throw new Invalid('invalid or duplicate line id at '+i);
    ids.add(l.id);
    if(l.currency!==undefined&&l.currency!==q.currency)throw new Invalid('mixed currency on '+l.id);
    const qty=integer(l.quantity,l.id+' quantity',{min:1});
    const unit=integer(l.unitMinor,l.id+' unitMinor');
    const rate=integer(l.taxBps,l.id+' taxBps',{max:10000});
    const gross=qty*unit;safe(gross,l.id+' gross');
    return {id:l.id,gross,rate,discount:0n};
  });
  const gross=sum(rows.map(l=>l.gross));safe(gross,'gross');
  const discount=integer(q.discountMinor,'discountMinor');if(discount>gross)throw new Invalid('discount exceeds gross');
  if(gross>0n) {
    for(const l of rows){const p=discount*l.gross;l.discount=p/gross;l.remainder=p%gross;}
    const remainder=discount-sum(rows.map(l=>l.discount));
    const sorted=rows.filter(l=>l.gross>0n).sort((a,b)=>a.remainder>b.remainder?-1:a.remainder<b.remainder?1:sortId(a.id,b.id));
    for(let j=0;j<Number(remainder);j++)sorted[j].discount++;
  }
  for(const l of rows){if(l.discount>l.gross)throw new Invalid('allocation overdraw');l.net=l.gross-l.discount;l.tax=(2n*l.net*l.rate+10000n)/20000n;l.final=l.net+l.tax;}
  if(sum(rows.map(l=>l.discount))!==discount)throw new Invalid('allocation not conserved');
  const fields=['gross','discount','net','tax','final'];
  const totals=Object.fromEntries(fields.map(f=>[f,safe(sum(rows.map(l=>l[f])),f+' total')]));
  const lines=rows.sort((a,b)=>sortId(a.id,b.id)).map(l=>({id:l.id,...Object.fromEntries(fields.map(f=>[f,safe(l[f],l.id+' '+f)]))}));
  return {currency:q.currency,policy:POLICY,lines,totals};
}
export function auditQuote(q){
  try {
    const computed=calculateQuote(q),declared=q.declared;
    if(!declared||!Array.isArray(declared.lines)||!declared.totals||typeof declared.totals!=='object')throw new Invalid('complete declared lines and totals required');
    const expectedIds=new Set(computed.lines.map(l=>l.id));
    const byId=new Map();
    for(const l of declared.lines){if(!l||!expectedIds.has(l.id)||byId.has(l.id))throw new Invalid('extra or duplicate declared line id');byId.set(l.id,l);}
    if(byId.size!==expectedIds.size)throw new Invalid('missing declared line id');
    const fields=['gross','discount','net','tax','final'],mismatches=[];
    for(const l of computed.lines){const actual=byId.get(l.id);for(const f of fields){integer(actual[f],'declared '+l.id+'.'+f);if(actual[f]!==l[f])mismatches.push({path:'lines.'+l.id+'.'+f,claimed:actual[f],expected:l[f]});}}
    for(const f of fields){integer(declared.totals[f],'declared totals.'+f);if(declared.totals[f]!==computed.totals[f])mismatches.push({path:'totals.'+f,claimed:declared.totals[f],expected:computed.totals[f]});}
    return {status:mismatches.length?'MISMATCH':'PASS',computed,mismatches};
  } catch(e){if(e instanceof Invalid)return {status:'ABSTAIN',reason:e.message};throw e}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  if(process.argv.length!==3){console.error('Usage: node audit.mjs <quote.json>');process.exitCode=2;}
  else{try{const result=auditQuote(JSON.parse(readFileSync(process.argv[2],'utf8')));console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='PASS'?0:result.status==='MISMATCH'?1:2;}catch(e){console.error('Invalid JSON or read error: '+e.message);process.exitCode=2}}
}
