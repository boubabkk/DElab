const Component = require('/tmp/c.js');
(async()=>{
 const { PGlite } = await import('@electric-sql/pglite');
 const c = new Component({}); c.db = await PGlite.create({ parsers: {1082:v=>v,1114:v=>v,1184:v=>v} });
 await c.db.exec(c.seedSql()); c.state.engine='ready';
 let v=c.renderVals(); console.log('topics', v.topics.map(t=>t.count).join(' '), 'total', v.totalCount);
 let fails=0, n=0;
 for (let t=0;t<v.topics.length;t++){ c.state.t=t; c.state.q=0; const nq=c.renderVals().pages.length;
  for (let q=0;q<nq;q++){ c.state.q=q; const vv=c.renderVals(); 
   for (let w=0; w<vv.ways.length; w++){ c.state.w=w; c.state.dia=0; const sol=c.renderVals().solution; if (sol.trim().startsWith('--')) continue;
     const k=`${t}-${q}-${w}-0`; c.state.answers={[k]:sol}; c.state.verdict=null; await c.renderVals().submit(); n++;
     if(!c.state.verdict||!c.state.verdict.ok){fails++; console.log('FAIL',t+1,q+1,w+1,c.state.verdict&&c.state.verdict.msg, c.state.out&&c.state.out.msg);} } } }
 v=c.renderVals(); console.log('submitted',n,'fails',fails,'solved',v.doneCount,'/',v.totalCount, v.topics.map(t=>t.count).join(' '));
})();
