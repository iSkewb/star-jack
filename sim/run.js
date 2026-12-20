// node run.js <matches> <N> [jsonOpts]  -> prints aggregate stats
const {chromium}=require('playwright-core');  // run from a folder where playwright-core is installed
(async()=>{
  const M=+process.argv[2]||50, N=+process.argv[3]||5, opts=JSON.parse(process.argv[4]||'{}'), page=process.argv[5]||'index.html';
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
  const p=await (await b.newContext()).newPage(); p.on('pageerror',e=>console.log('ERR',e.message));
  await p.goto((process.env.SJ_URL||'http://localhost:8765/')+page); await p.addScriptTag({path:process.env.SJ_SIM||'/home/user/sim/sim.js'});
  const out=await p.evaluate(({M,N,opts})=>{
    const evs=[]; for(let i=0;i<M;i++) evs.push(SIM.match(N,opts));
    const agg={matches:M,N}, by=(key)=>{ const o={}; for(const e of evs) for(const b of e.bots){ const k=b[key]; o[k]=o[k]||{n:0,win:0,place:0}; o[k].n++; o[k].win+=b.place===1; o[k].place+=b.place; }
      for(const k in o) o[k]={n:o[k].n,winPct:Math.round(100*o[k].win/o[k].n),avgPlace:+(o[k].place/o[k].n).toFixed(2)}; return o; };
    const avg=f=>+(evs.reduce((a,e)=>a+f(e),0)/M).toFixed(2), sum=f=>evs.reduce((a,e)=>a+f(e),0);
    agg.rounds=avg(e=>e.rounds); agg.comebackPct=Math.round(100*evs.filter(e=>e.bottom5&&e.bottom5.includes(e.winner)).length/M); agg.closePct=Math.round(100*sum(e=>e.close||0)/sum(e=>e.duels)); agg.dmgPerDuel=+(sum(e=>e.dmg||0)/sum(e=>e.duels)).toFixed(2); agg.minutes=avg(e=>e.secs/60); agg.firstOut=avg(e=>e.firstOut); agg.spectateRoundsPerPlayer=avg(e=>e.spectateRounds);
    agg.blowout3Pct=Math.round(100*sum(e=>e.blowout3)/sum(e=>e.duels)); agg.cappedPct=Math.round(100*sum(e=>e.capped)/sum(e=>e.duels));
    agg.leader5WinsPct=Math.round(100*evs.filter(e=>e.leader5&&e.leader5===e.winner).length/evs.filter(e=>e.leader5).length);
    agg.byArch=by('arch'); agg.byUpg=by('upg'); agg.avgUpgradesBought=+(evs.flatMap(e=>e.bots).filter(b=>b.upg).reduce((a,b)=>a+b.nUp,0)/Math.max(1,evs.flatMap(e=>e.bots).filter(b=>b.upg).length)).toFixed(1); agg.byClass=by('cls'); { const g={}; for(const e of evs){ const x=g[e.sector]=g[e.sector]||{n:0,rounds:0,blow:0,duels:0,arch:{},cls:{}}; x.n++; x.rounds+=e.rounds; x.blow+=e.blowout3; x.duels+=e.duels;
      for(const b of e.bots){ for(const [m,key] of [[x.arch,b.arch],[x.cls,b.cls]]){ m[key]=m[key]||[0,0]; m[key][0]++; m[key][1]+=b.place===1; } } }
    agg.bySector=Object.fromEntries(Object.entries(g).map(([k,x])=>[k,{n:x.n,rounds:+(x.rounds/x.n).toFixed(1),blow3:Math.round(100*x.blow/x.duels),arch:Object.fromEntries(Object.entries(x.arch).map(([a,v])=>[a,Math.round(100*v[1]/v[0])])),cls:Object.fromEntries(Object.entries(x.cls).map(([a,v])=>[a,Math.round(100*v[1]/v[0])]))}])); }
    const A=evs.flatMap(e=>e.auc); agg.auction={n:A.length,avgPrice:+(A.reduce((a,x)=>a+x.price,0)/A.length).toFixed(1),avgBidders:+(A.reduce((a,x)=>a+x.bidders,0)/A.length).toFixed(1),wonByHullLeaderPct:Math.round(100*A.filter(x=>x.rankHull===0).length/A.length)};
    const bw=evs.flatMap(e=>e.bots); const lw=bw.filter(b=>b.legs>0), ln=bw.filter(b=>b.legs===0);
    agg.legendaryOwnersWinPct=Math.round(100*lw.filter(b=>b.place===1).length/lw.length); agg.noLegendaryWinPct=Math.round(100*ln.filter(b=>b.place===1).length/ln.length);
    const B=evs.flatMap(e=>e.bounty); agg.bounty={n:B.length,claimedPct:Math.round(100*B.filter(x=>x.claimed).length/B.length),byLeaderPct:Math.round(100*B.filter(x=>x.byLeader).length/Math.max(1,B.filter(x=>x.claimed).length))};
    const bc={}; for(const x of B){ bc[x.k]=bc[x.k]||[0,0]; bc[x.k][0]++; bc[x.k][1]+=x.claimed; } agg.bountyClaimByType=Object.fromEntries(Object.entries(bc).map(([k,v])=>[k,Math.round(100*v[1]/v[0])]));
    agg.pileOnRoundsPct=Math.round(100*sum(e=>e.pileOn)/sum(e=>e.rounds)); agg.hexesPerRound=+(sum(e=>e.hexTargets.length)/sum(e=>e.rounds)).toFixed(2);
    const sr={}; for(const e of evs) for(const [r,a] of Object.entries(e.scoreByRound)){ (sr[r]=sr[r]||[]).push(...a); }
    agg.medianScoreByRound=Object.fromEntries(Object.entries(sr).map(([r,a])=>{ a.sort((x,y)=>x-y); return [r,a[a.length>>1]]; }));
    agg.spreadByRound=Object.fromEntries(Object.entries(sr).map(([r,a])=>{ a.sort((x,y)=>x-y); return [r,+(a[Math.floor(a.length*0.9)]/Math.max(1,a[Math.floor(a.length*0.1)])).toFixed(1)]; }));
    const lk={}; for(const e of evs) for(const a of e.auc){ } 
    const own={}; for(const e of evs){ for(const b of e.bots) for(const k of (b.legKeys||[])){ own[k]=own[k]||[0,0]; own[k][0]++; own[k][1]+=b.place===1; } }
    agg.legKeyWinPct=Object.fromEntries(Object.entries(own).map(([k,v])=>[k,Math.round(100*v[1]/v[0])]));
    const wl=evs.map(e=>e.bots.find(b=>b.place===1)); agg.winnerAvgLegs=+(wl.reduce((a,b)=>a+b.legs,0)/M).toFixed(2); agg.allAvgLegs=+(evs.flatMap(e=>e.bots).reduce((a,b)=>a+b.legs,0)/(M*N)).toFixed(2);
    const mo={},mf={}; for(const e of evs) for(const b of e.bots){ for(const k of b.owned||[]){ mo[k]=mo[k]||[0,0]; mo[k][0]++; mo[k][1]+=b.place===1; } for(const k of new Set(b.fin||[])){ mf[k]=mf[k]||[0,0]; mf[k][0]++; mf[k][1]+=b.place===1; } }
    agg.modOwnedWinPct=Object.fromEntries(Object.entries(mo).sort((a,b)=>b[1][1]/b[1][0]-a[1][1]/a[1][0]).map(([k,v])=>[k,[Math.round(100*v[1]/v[0]),v[0]]]));
    agg.modFinalWinPct=Object.fromEntries(Object.entries(mf).sort((a,b)=>b[1][1]/b[1][0]-a[1][1]/a[1][0]).map(([k,v])=>[k,[Math.round(100*v[1]/v[0]),v[0]]]));
    return agg; },{M,N,opts});
  console.log(JSON.stringify(out));
  await b.close();
})();
