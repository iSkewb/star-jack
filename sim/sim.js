// Star Jack full-match bot sim. Runs inside the game page (uses its globals). window.SIM.run(opts) -> stats.
(function(){
const R=()=>Math.random(), pick=a=>a[R()*a.length|0];
const ARCH={ // human-ish archetypes: which modules they like (bias), how they spend
  flush:  {like:['beacon','ore','ice','helium','crystal','coolant','warp'], hand:'flush'},
  pairs:  {like:['clamp','hangar','burn','crew','manifold','oddorbit'], hand:'pair'},
  mult:   {like:['overdrive','supernova','squadron','dice','laststand','booster','finalburn'], hand:null},
  econ:   {like:['vault','salvage','bounty','booster','overdrive'], hand:null, saver:true},
  chaos:  {like:[], hand:null, noise:0.6},
};
function newBot(id,arch){ return {id,arch,upg:Math.random()<0.5,cls:null,money:START_MONEY,deck:newDeck(),grid:[],hull:HULL,maxHull:HULL,alive:true,total:0,
  hexed:{},hexes:[],legs:0,bounties:0,bossHits:0,hexHits:0,wins:0,outRound:0,scores:[],legPaid:[]}; }
// quick value of a grid: avg best-play total over sample hands (humans "feel" this roughly -> noise)
function gridValue(b,grid,K=4){ let t=0; for(let k=0;k<K;k++){ const h=shuffle(b.deck.slice()).slice(0,HAND_SIZE); const s=bestPlay(h,grid,{round:b.r||1,first:k===0,last:k===K-1,played:k,discardsLeft:1,money:b.money,behind:0,preview:true}); t+=s?s.total:0; } return t/K; }
function arrange(grid){ // humans: flat +Thrust first, then +Overclock, multipliers last
  const rank=g=>{ if(!g) return 9; const m=MODS[g.k]; if(m.mirror) return 7; if(m.relay) return 6; const x=['overdrive','supernova','squadron','dice','laststand','warp','quasar','paradox','tidal','horizon','crown','admiral'].includes(g.k); return x?5:(m.util||m.econ)?0:2; };
  const n=grid.length; const s=grid.slice().sort((a,b)=>rank(a)-rank(b)); return s.concat(Array(n-s.length).fill(null)); }
function valueMod(b,k){ // marginal value in score + bias + noise; econ/util get flat value
  const A=ARCH[b.arch], m=MODS[k]; let v;
  if(m.econ) v=A.saver?400:120; else if(m.util) v=k==='firewall'||k==='decoy'?60:250;
  else { const g=b.grid.slice(), free=g.indexOf(null); let base=b._gv;
    if(free>=0){ g[free]={k,paid:0,v:k==='drone'?20:k==='grudge'?6:0}; } else { // replace weakest (approx: first non-mult)
      const i=g.findIndex(x=>x&&!MODS[x.k].util); if(i<0) return 0; g[i]={k,paid:0,v:0}; }
    v=gridValue(b,arrange(g))-base; }
  if(A.like.includes(k)) v*=1.4;
  return v*(1+(A.noise||0.25)*(R()*2-1));
}
function buy(b,k,price,pool){ const free=b.grid.indexOf(null);
  if(free<0){ // scrap weakest-looking module (lowest paid)
    let wi=-1, wp=1e9; b.grid.forEach((g,i)=>{ if(g&&g.paid<wp&&MODS[g.k].rar!=='L'){ wp=g.paid; wi=i; } }); if(wi<0) return false;
    b.money+=scrapValue(b.grid[wi],b.cls); pool[b.grid[wi].k]++; b.grid[wi]=null; }
  (b.owned=b.owned||{})[k]=1;
  b.money-=price; b.grid[b.grid.indexOf(null)]={k,paid:price,v:0}; b.grid=arrange(b.grid); return true; }
function shop(b,pool,round){
  b.r=round; b._gv=gridValue(b,b.grid);
  const keep=ARCH[b.arch].saver&&round<6?Math.min(25,5*Math.floor(b.money/5)):0;
  let offers=rollShop(pool,R,shopSize(b.cls)).mods, rerolls=0, buys=0;
  for(let pass=0;pass<3;pass++){
    const sc=offers.filter(k=>k&&pool[k]>0).map(k=>({k,v:valueMod(b,k),p:priceFor(k,b.cls)})).filter(o=>o.v>0).sort((x,y)=>y.v/y.p-x.v/x.p);
    let bought=false;
    for(const o of sc){ const worth=o.v>Math.max(40,b._gv*0.08); if(worth&&b.money-o.p>=keep&&buy(b,o.k,o.p,pool)){ pool[o.k]--; offers[offers.indexOf(o.k)]=null; buys++; bought=true; b._gv=gridValue(b,b.grid); } }
    if(!bought){ const rc=rerollCost(b.cls,rerolls+1); if(b.money-rc>=keep+8&&rerolls<2){ b.money-=rc; rerolls++; offers=rollShop(pool,R,shopSize(b.cls)).mods; } else break; }
  }
  if(b.upg){ // upgrade-loving bots use every card upgrade they can afford, sensibly
    for(const u of rollShop(pool,R,0).ups){ const U=UPGRADES[u.k]; if(!U||b.money-U.cost<keep) continue; const P=U.picks||1; let ids=[];
      const sample=shuffle(b.deck.slice()).slice(0,typeof PICK_SHOW==='number'?PICK_SHOW:8);
      if(u.k==='refit'){ const cnt={}; b.deck.forEach(c=>cnt[c.s]=(cnt[c.s]||0)+1); const fav=Object.keys(cnt).sort((x,y)=>cnt[y]-cnt[x])[0]; if(u.s!==fav&&b.arch!=='flush') continue; ids=sample.filter(c=>c.s!==u.s).sort((x,y)=>x.r-y.r).slice(0,P); }
      else if(u.k==='tuner') ids=sample.filter(c=>c.r>=9&&c.r<14).slice(0,P);
      else if(u.k==='plating') ids=sample.slice().sort((x,y)=>y.r-x.r).slice(0,P);
      else if(u.k==='replicator') ids=sample.slice().sort((x,y)=>y.r-x.r).slice(0,1);
      else if(u.k==='purge'){ if(typeof MIN_DECK!=='number'||b.deck.length<=MIN_DECK) continue; ids=sample.filter(c=>c.r<=5).slice(0,Math.min(P,b.deck.length-MIN_DECK)); }
      if(!ids.length) continue; b.money-=U.cost; b.nUp=(b.nUp||0)+1; for(const c of ids) applyUpgrade(b.deck,u,c.id,9000+(b.nid=(b.nid||0)+1)); } }
  return {buys,rerolls};
}
function playRound(b,ctxExtra,bounty,claimT){ // human-ish play: best play with noise + simple discard rule
  const hx=b.hexes.filter(h=>h.n===ctxExtra.round), bk=ctxExtra.boss;
  const nH=handsFor()-(bk&&bk.k==='onehand'?1:0); let discards=hx.some(h=>h.k==='lock')?0:Math.max(0,discardsFor(b.grid,b.cls)-(bk&&bk.k==='nodisc'?2:0));
  const deck=shuffle(b.deck.map(c=>({...c}))); for(let i=0;i<JUNK_N*hx.filter(h=>h.k==='junk').length;i++) deck.splice(R()*deck.length|0,0,{id:-1-i,r:0,s:'junk',b:0});
  const hs=handSizeFor(b.grid,b.cls)-(bk&&bk.k==='small'?1:0); let hand=[], score=0, log=[], prev=null, disc=0;
  const draw=()=>{ while(hand.length<hs&&deck.length) hand.push(deck.pop()); };
  const grid=b.grid.map(g=>g&&({...g})); hx.filter(h=>h.k==='blockade'&&h.hit).forEach(h=>{ if(grid[h.slot]&&grid[h.slot].k!=='decoy') grid[h.slot].off=ctxExtra.round; });
  draw(); let t=0;
  for(let h=nH;h>0&&hand.some(c=>!isJunk(c));h--){
    const ctx={...ctxExtra, first:h===nH, last:h===1, played:nH-h, prevKey:prev, money:b.money, discarded:disc, discardsLeft:discards, jams:hx.filter(x=>x.k==='jam').map(x=>x.s)};
    let best=bestPlay(hand,grid,ctx);
    while(discards>0&&h>1&&best&&['high','pair'].includes(best.key)&&R()<0.85){ // fish for something better
      const keep=new Set(best.scoring.map(c=>c.id)); const out=hand.filter(c=>!keep.has(c.id)).slice(0,5); if(!out.length) break;
      hand=hand.filter(c=>!out.includes(c)); discards--; disc+=out.length; for(const g of b.grid) if(g&&g.k==='drone') g.v=Math.min(60,(g.v||0)+out.length); draw(); ctx.discardsLeft=discards; best=bestPlay(hand,grid,ctx); t+=4; }
    if(!best) break;
    if(R()<0.15){ const alt=bestPlay(shuffle(hand.slice()).slice(0,Math.max(1,hand.length-2)),grid,ctx); if(alt) best=alt; } // human miss
    const real=scoreFull(best.cards,grid,{...ctx,preview:false});
    score+=real.total; log.push(real); prev=real.key; t+=6+real.steps.length*0.3*1.3;
    if(bounty&&!bounty.claimed&&BOUNTIES[bounty.k].ok(real,bounty)) claimT.push({id:b.id,t:t+R()*8});
    const ids=new Set(best.cards.map(c=>c.id)); hand=hand.filter(c=>!ids.has(c.id)); draw();
  }
  return {score,log,secs:t};
}
function match(N,opts={}){
  const archs=Object.keys(ARCH), bots=Array.from({length:N},(_,i)=>newBot('p'+i,opts.arch?opts.arch[i%opts.arch.length]:pick(archs)));
  SECTOR=opts.sector?{k:opts.sector,s:SUITS[Math.random()*4|0]}:opts.noSector?null:rollSector(); if(SECTOR&&!SECTORS[SECTOR.k].suit) SECTOR.s=null;
  const pool=newPool(); let met={}, prevScores={}, last={}; const ev={rounds:0,duels:0,blowout3:0,capped:0,ghost:0,auc:[],bounty:[],boss:[],hexTargets:[],firstOut:0,leader5:null,pileOn:0,secs:0,scoreByRound:{},cutoffs:0,legWinners:[]};
  for(const b of bots){ const ch=classChoices(); b.cls=opts.cls||pick(ch); b.grid=Array(slotsFor(b.cls)).fill(null); b.deck=newDeck(opts.noDeck?null:b.cls); const d=CLASSES[b.cls].hull||0; b.hull+=d; b.maxHull+=d; }
  for(let r=1;r<=MAX_DUEL_ROUNDS;r++){
    const al=bots.filter(b=>b.alive); if(al.length<=1) break; ev.rounds=r;
    const tot=b=>b.total;
    // --- shop extras
    let A=null; const legs=LEGS.filter(k=>pool[k]>0);
    if(r>=AUC_FROM&&legs.length&&!opts.noAuc){ const k=pick(legs); pool[k]=0; A={k,min:openingBid(),live:isLive(r)}; }
    const bounty=r>=BOUNTY_FROM&&!opts.noBounty?rollBounty(r):null;
    let boss=null; const bp=r>=BOSS_FROM&&!opts.noBoss?bossPair(al.map(b=>({id:b.id,hull:b.hull,total:tot(b)}))):null;
    if(bp){ const opts3=bossOptions(); boss={...bp,pick:pick(opts3)}; ev.boss.push(bp.leader); }
    // draft
    if(r%DRAFT_EVERY===0){ const pile=drawPile(pool,al.length+1); const order=draftOrder(al.map(b=>({id:b.id,hull:b.hull,total:tot(b)})));
      for(const id of order){ const b=bots.find(x=>x.id===id); b._gv=gridValue(b,b.grid); const best=pile.map(k=>({k,v:valueMod(b,k)})).sort((x,y)=>y.v-x.v)[0]; if(!best) break; pile.splice(pile.indexOf(best.k),1); if(buy(b,best.k,0,pool)) b.grid.find(g=>g&&g.k===best.k&&g.paid===0)&&(b.grid.find(g=>g&&g.k===best.k).paid=MODS[best.k].cost); }
      pile.forEach(k=>pool[k]++); }
    for(const b of al) shop(b,pool,r);
    // auction: valuation = marginal value converted to $ (score per $ ~ gv/money_spent heuristic) w/ human noise
    if(A){ const vals=al.filter(b=>b.legs<(typeof LEG_MAX==='number'?LEG_MAX:99)).map(b=>{ b._gv=gridValue(b,b.grid); const v=valueMod(b,A.k); const pct=v/Math.max(200,b._gv); return {b, cap:Math.min(b.money, Math.round((ARCH[b.arch].saver?6:4)+pct*12*(0.7+R()*0.6)))}; }).filter(x=>x.cap>=A.min);
      vals.sort((x,y)=>y.cap-x.cap||x.b.hull-y.b.hull);
      if(vals.length){ const w=vals[0]; const price=A.live?Math.max(A.min,(vals[1]?vals[1].cap+1:A.min)):Math.max(A.min,Math.round(w.cap*(0.6+R()*0.3)));
        const pay=Math.min(price,w.b.money); w.b.money-=pay; buy(w.b,A.k,0,pool)&&(w.b.grid.find(g=>g&&g.k===A.k).paid=pay); w.b.legs++; (w.b.legKeys=w.b.legKeys||[]).push(A.k); w.b.legPaid.push(pay); ev.auc.push({k:A.k,price:pay,live:A.live,bidders:vals.length,hull:w.b.hull,rankHull:al.slice().sort((a,b)=>b.hull-a.hull).indexOf(w.b)}); ev.legWinners.push(w.b.id); }
      else pool[A.k]++; }
    // hexes: humans hex the leader (or whoever beat them), if they have spare money
    if(r>=HEX_FROM&&!opts.noHex){ const lead=al.slice().sort((a,b)=>b.hull-a.hull||b.total-a.total)[0]; const got={};
      for(const b of al){ if(b===lead||b.money<9||R()>0.45) continue; const t=R()<0.7?lead:pick(al.filter(x=>x!==b)); const k=pick(Object.keys(HEXES)); const H=HEXES[k]; if(b.money<H.cost) continue;
        b.money-=H.cost; got[t.id]=(got[t.id]||0)+1; ev.hexTargets.push(t.id);
        if(countMod(t.grid,'firewall')&&t._fw!==r){ t._fw=r; continue; }
        const h={k,n:r}; if(k==='jam') h.s=pick(SUITS); if(k==='blockade'){ h.slot=R()*t.grid.length|0; h.hit=!!t.grid[h.slot]; } t.hexes.push(h); t.hexHits++; }
      if(boss&&(got[boss.leader]||0)>=2) ev.pileOn++; }
    // --- launch
    const scores={}, claims=[];
    for(const b of al){ const ctx={round:r,behind:Math.max(...al.map(x=>x.hull))-b.hull,boss:boss&&boss.leader===b.id?boss.pick:null};
      if(ctx.boss&&ctx.boss.k==='toll'){ const t=Math.min(TOLL,b.money); b.money-=t; bots.find(x=>x.id===boss.picker).money+=t; }
      const res=playRound(b,ctx,bounty,claims); scores[b.id]=res.score; b.total+=res.score; b.scores.push(res.score); b._hands=res.log.length; ev.secs=Math.max(ev.secs,0)+0; b._secs=res.secs; (ev.scoreByRound[r]=ev.scoreByRound[r]||[]).push(res.score); }
    const launchSecs=Math.max(...al.map(b=>b._secs)); ev.secs+=launchSecs+ (opts.shopSecs||40) + 12;
    if(bounty){ claims.sort((a,b)=>a.t-b.t); const c=claims[0]; ev.bounty.push({k:bounty.k,claimed:!!c,byLeader:c?al.slice().sort((a,b)=>b.hull-a.hull)[0].id===c.id:false}); if(c){ const b=bots.find(x=>x.id===c.id); b.money+=bounty.pay; b.bounties++; } }
    const swiss=()=>{ // pair neighbours in the standings (hull, then total), avoiding an immediate rematch when a swap fixes it
      const o=al.slice().sort((a,b)=>b.hull-a.hull||b.total-a.total||R()-0.5).map(b=>b.id), ps=[];
      for(let i=0;i+1<o.length;i+=2){ if(i+2<o.length&&last[o[i]]===o[i+1]){ [o[i+1],o[i+2]]=[o[i+2],o[i+1]]; } ps.push([o[i],o[i+1]]); }
      if(o.length%2) ps.push([o[o.length-1],null]); return ps; };
    const pairs=opts.pairing==='swiss'?swiss():pairUp(al.map(b=>b.id),met), ghostFor=a=>{ const o=al.filter(x=>x.id!==a); const f=pick(o); return {from:f.id,score:prevScores[f.id]!=null?prevScores[f.id]:scores[f.id]}; };
    const res=resolveDuels(r,pairs,scores,ghostFor);
    for(const d of res){ if(d.b!=null){ last[d.a]=d.b; last[d.b]=d.a; } met[meetKey(d.a,d.b)]=(met[meetKey(d.a,d.b)]||0)+1; ev.duels++; if(d.b==null) ev.ghost++;
      const hi=Math.max(d.sa,d.sb), lo=Math.min(d.sa,d.sb); if(lo>0&&hi>=3*lo) ev.blowout3++; if(d.dmgA===DMG_CAP||d.dmgB===DMG_CAP) ev.capped++; if(lo>0&&lo>=0.8*hi) ev.close=(ev.close||0)+1; ev.dmg=(ev.dmg||0)+d.dmgA+d.dmgB;
      for(const [id,dm,won] of [[d.a,d.dmgA,d.win===d.a],[d.b,d.dmgB,d.win===d.b]]){ if(id==null) continue; const b=bots.find(x=>x.id===id);
        b.hull=Math.max(0,b.hull-dm); if(won) b.wins++; onRoundEnd(b.grid,won);
        const my=scores[id], th=id===d.a?d.sb:d.sa; const p=payday(b.grid,b.money,won,b._hands,won&&my>=2*th,b.cls); b.money+=p.total;
        if(b.hull<=0){ b.alive=false; b.outRound=r; if(!ev.firstOut) ev.firstOut=r; } } }
    prevScores=scores;
    if(r===5){ const o5=bots.filter(b=>b.alive).sort((a,b)=>b.hull-a.hull||b.total-a.total); ev.leader5=o5[0]&&o5[0].id; ev.bottom5=o5.slice(Math.ceil(o5.length/2)).map(b=>b.id); }
  }
  const st=bots.slice().sort((a,b)=>(b.alive-a.alive)||(b.alive?b.hull-a.hull:b.outRound-a.outRound)||b.total-a.total);
  ev.sector=SECTOR?SECTOR.k:'none'; ev.winner=st[0].id; ev.bots=bots.map(b=>({id:b.id,arch:b.arch,cls:b.cls,place:st.indexOf(b)+1,legs:b.legs,bounties:b.bounties,hexHits:b.hexHits,outRound:b.outRound,legPaid:b.legPaid,legKeys:b.legKeys||[],owned:Object.keys(b.owned||{}),fin:b.grid.filter(Boolean).map(g=>g.k),upg:b.upg,nUp:b.nUp||0}));
  ev.spectateRounds=bots.reduce((a,b)=>a+(b.outRound?ev.rounds-b.outRound:0),0)/N;
  return ev;
}
window.SIM={match,ARCH};
})();
