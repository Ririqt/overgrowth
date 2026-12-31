// A bot that plays whole runs so difficulty can be compared after a change. It is not a person:
// "skill" 0 to 1 sets how late it reacts, how badly it aims and how often it dodges.
window.bot=(skill,endless)=>{
  const o=window.overgrowth,G=o.G,I=o.input,H=Math.hypot;o.begin();let think=0,wob=0,tr=2,mx=0,my=0;const log=[];let hw=100;
  for(let n=0;n<60*60*25;n++){
    if(G.mode==='pick'){if(G.stage==='grow')log.push(Math.round(G.p.hp));o.choose(Math.random()*G.offer.length|0,true);continue}
    if(G.mode==='win'&&endless){o.keepGoing();continue}
    if(G.mode!=='play')break;
    const p=G.p;think-=1/60;tr-=1/60;
    if(think<=0){think=.32-.2*skill;wob=(Math.random()-.5)*(.5-.42*skill);
      let ax=(1000-p.x)/2600,ay=(700-p.y)/2000;
      for(const f of G.foes){if(f.st==='tell'||f.st==='run'){const s=Math.sign(Math.cos(f.a)*(p.y-f.y)-Math.sin(f.a)*(p.x-f.x))||1;if(H(f.x-p.x,f.y-p.y)<420&&Math.random()<.35+.6*skill){ax-=Math.sin(f.a)*s*1.8;ay+=Math.cos(f.a)*s*1.8}}const d=H(f.x-p.x,f.y-p.y)-f.r,R=f.k==='king'?250:f.r>28?210:f.under?120:165;if(d<R){const w=(R-d)/R*(1.1+skill);ax-=(f.x-p.x)/(d+f.r+1)*w;ay-=(f.y-p.y)/(d+f.r+1)*w}}
      for(const b of G.balls){const d=H(b.x-p.x,b.y-p.y);if(d<170&&Math.random()<.35+.6*skill){const s=Math.sign(b.vx*(p.y-b.y)-b.vy*(p.x-b.x))||1,v=H(b.vx,b.vy);ax+=-b.vy/v*s*1.6;ay+=b.vx/v*s*1.6}}
      for(const l of G.lobs)if(l.k==='pod'){const d=H(l.x1-p.x,l.y1-p.y)||1;if(d<l.r+30&&Math.random()<.4+.6*skill){ax+=(p.x-l.x1)/d*2.5;ay+=(p.y-l.y1)/d*2.5}}
      let bs=null,bd=420;for(const s of G.seeds){const d=H(s.x-p.x,s.y-p.y);if(d<bd){bd=d;bs=s}}if(bs){ax+=(bs.x-p.x)/bd*.75;ay+=(bs.y-p.y)/bd*.75}
      for(let a=0;a<8;a++){const c=Math.cos(a*.785),s=Math.sin(a*.785);if(G.tile[o.at(p.x+c*45,p.y+s*45)]===1){ax-=c*.5;ay-=s*.5}}
      mx=ax;my=ay;const l=H(ax,ay);I.x=l>.25?ax/l:0;I.y=l>.25?ay/l:0;
      const danger=G.foes.some(f=>f.born<=0&&H(f.x-p.x,f.y-p.y)<f.r+48)||G.balls.some(b=>H(b.x-p.x,b.y-p.y)<60);if(danger&&Math.random()<.25+.6*skill)o.roll()}
    // King Rot's shock ring: it notices some of them, and rolls when they are close
    for(const w of G.waves){w.seen??=Math.random()<.35+.6*skill;const gap=H(p.x-w.x,p.y-w.y)-w.r;if(w.seen&&gap>10&&gap<75)o.roll()}
    let t=null,td=620;for(const f of G.foes)if(f.born<=0&&!f.under){const d=H(f.x-p.x,f.y-p.y)-f.r;if(d<td){td=d;t=f}}
    I.fire=!!t;if(t){const a=Math.atan2(t.y+t.vy*td/900-p.y,t.x+t.vx*td/900-p.x)+wob,d=H(t.x-p.x,t.y-p.y);I.ax=p.x+Math.cos(a)*d;I.ay=p.y+Math.sin(a)*d;
      const near=G.foes.filter(f=>H(f.x-t.x,f.y-t.y)<100).length;const big=t.max>150,w=p.water,has=id=>G.own[o.PLANTS.findIndex(q=>q.id===id)];let s='pea';
      if(has('chili')&&w>45&&(near>3||big)&&td>150)s='chili';else if(has('melon')&&w>35&&td>110&&(near>2||G.molds>9))s='melon';else if(has('sun')&&w>25&&near>1)s='sun';else if(has('corn')&&w>(bot.corn?6:32)&&td<400)s='corn';else if(has('vine')&&td<105&&w>8)s='vine';else if(has('cactus')&&td<190&&w>10)s='cactus';
      bot.corn=s==='corn';if(p.cd<=0)o.select(o.PLANTS.findIndex(q=>q.id===s));
      if(G.kit[G.gsel].n<1)o.cycleGrenade();if(G.kit[G.gsel].n>0&&td>120&&(near>3||t.max>400)&&Math.random()<.004+.03*Math.max(0,skill+.4))o.throwGrenade();
      if(G.kit.nut.n&&td<130&&G.foes.length>5&&Math.random()<.004+.03*Math.max(0,skill+.4))o.placeNuts()}
    if(tr<=0&&G.turrets.length<3&&p.water>62){tr=5-2*skill;const op=G.own.map((v,i)=>v&&i<6?i:-1).filter(i=>i>=0),b=G.sel,q=[I.ax,I.ay];o.select(op[Math.random()*op.length|0]);const a=Math.random()*6.28;I.ax=p.x+Math.cos(a)*90;I.ay=p.y+Math.sin(a)*90;o.plantTurret();o.select(b);[I.ax,I.ay]=q}
    if(p.water<o.PLANTS[G.sel].cost)I.fire=false; // it lets go when it runs dry, so it does not spend its health on shots
    o.step(1/60)}
  Object.assign(I,{x:0,y:0,fire:false});return{win:G.mode==='win',wave:G.wave,time:Math.round(G.time),grass:Math.round(o.grassLeft()*100),hp:log,boss:G.boss?Math.round(G.boss.hp/G.boss.max*100):null}};
window.bots=(skill,n)=>{const r=[];for(let i=0;i<n;i++)r.push(window.bot(skill));const c={};r.forEach(x=>{const k=x.win?'win':x.wave>8?'boss':'w'+x.wave;c[k]=(c[k]||0)+1});const w=r.filter(x=>x.win);
  return{skill,reached:c,winTime:w.length?Math.round(w.reduce((a,x)=>a+x.time,0)/w.length):null,grass:Math.round(r.reduce((a,x)=>a+x.grass,0)/n),sample:r[0]}};
