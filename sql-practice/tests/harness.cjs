const fs=require('fs');
const norm=v=>{if(v==null)return'NULL';const s=typeof v==='object'?JSON.stringify(v):String(v);return /^-?\d+(\.\d+)?$/.test(s)?Number(s).toFixed(2):s;};
const canon=(r,o)=>{const x=r.rows.map(row=>r.fields.map(f=>norm(row[f.name])).join('|'));return o?x:x.slice().sort();};
const strip=s=>s.replace(/--.*$/gm,'');
const test=(c,sql,dia)=>{const re=dia==='ss'?(c.ss||c.pg):c.pg; const nt=dia==='ss'?(c.ssNot||c.not):c.not; return re.test(strip(sql)) && !(nt&&nt.test(strip(sql)));};
(async()=>{ const {PGlite}=await import('@electric-sql/pglite'); const db=new PGlite({parsers:{1082:v=>v,1114:v=>v,1184:v=>v}}); await db.exec(fs.readFileSync('seed.sql','utf8'));
 let bad=0;
 for (const f of process.argv.slice(2)) { fs.copyFileSync(f, f+'.cjs'); const topics=require('./'+f+'.cjs');
  for (const tp of topics) for (const [i,q] of tp.qs.entries()) { let base=null, line=`${tp.name.slice(0,12)} Q${i+1} ${q.ways.length}w:`;
   for (const [j,w] of q.ways.entries()) { if (w.pg.trim().startsWith('--')) { line+=` W${j+1}ssOnly`; continue; } try { await db.exec('BEGIN'); const res=await db.exec(w.pg); await db.exec('ROLLBACK'); const r=res.filter(x=>x.fields.length).pop(); const c=canon(r,q.ordered); if(!base){base=c; line+=` rows=${c.length}`;} else if(JSON.stringify(c)!==JSON.stringify(base)){bad++; line+=` W${j+1}DIFF`;} } catch(e){ await db.exec('ROLLBACK').catch(()=>{}); bad++; line+=` W${j+1}ERR(${e.message})`; } }
   if (q.ways.length>1) for (const [j,w] of q.ways.entries()) { if(!w.check){bad++;line+=` W${j+1}NOCHECK`;continue;}
     for (const dia of ['pg','ss']) { const own=dia==='ss'?(w.ss||w.pg):w.pg; if(own.trim().startsWith('--')) continue; if(!test(w.check,own,dia)){bad++;line+=` W${j+1}${dia}OWNFAIL`;}
       q.ways.forEach((o,k)=>{ if(k===j)return; const os=dia==='ss'?(o.ss||o.pg):o.pg; if(os.trim().startsWith('--'))return; if(test(w.check,os,dia)){bad++;line+=` W${j+1}${dia}ACCEPTS${k+1}`;} }); } }
   if (base && base.length===0) line+=' EMPTY!';
   console.log(line); } }
 console.log('BAD',bad); })();
