// A bot that plays whole runs so difficulty can be compared after a change. It is not a person:
// "skill" 0 to 1 sets how late it reacts, how badly it aims and how often it dodges.
window.bot=(skill,seed)=>{
  const o=window.overgrowth,G=o.G,I=o.input,H=Math.hypot;o.begin();let think=0,wob=0,tr=2,mx=0,my=0;const log=[];let hw=100;
  for(let n=0;n<60*60*25;n++){
    if(G.mode==='pick'){log.push(Math.round(G.p.hp));const c=G.offer;let k=c.findIndex(u=>u.plant);if(k<0||Math.random()>.6)k=Math.random()*3|0;o.choose(k,true);continue}
    if(G.mode!=='play')break;
    const p=G.p;think-=1/60;tr-=1/60;
    if(think<=0){think=.32-.2*skill;wob=(Math.random()-.5)*(.5-.42*skill);
      let ax=(1000-p.x)/2600,ay=(700-p.y)/2000;
      for(const f of G.foes){const d=H(f.x-p.x,f.y-p.y)-f.r,R=f.k==='boss'?250:f.k==='brute'?210:165;if(d<R){const w=(R-d)/R*(1.1+skill);ax-=(f.x-p.x)/(d+f.r+1)*w;ay-=(f.y-p.y)/(d+f.r+1)*w}}
      for(const b of G.balls){const d=H(b.x-p.x,b.y-p.y);if(d<170&&Math.random()<.35+.6*skill){const s=Math.sign(b.vx*(p.y-b.y)-b.vy*(p.x-b.x))||1,v=H(b.vx,b.vy);ax+=-b.vy/v*s*1.6;ay+=b.vx/v*s*1.6}}
      for(const l of G.lobs)if(l.k==='rock'){const d=H(l.x1-p.x,l.y1-p.y)||1;if(d<l.r+30&&Math.random()<.4+.6*skill){ax+=(p.x-l.x1)/d*2.5;ay+=(p.y-l.y1)/d*2.5}}
      let bs=null,bd=420;for(const s of G.seeds){const d=H(s.x-p.x,s.y-p.y);if(d<bd){bd=d;bs=s}}if(bs){ax+=(bs.x-p.x)/bd*.75;ay+=(bs.y-p.y)/bd*.75}
      for(let a=0;a<8;a++){const c=Math.cos(a*.785),s=Math.sin(a*.785);if(G.tile[o.at(p.x+c*45,p.y+s*45)]===1){ax-=c*.5;ay-=s*.5}}
      mx=ax;my=ay;const l=H(ax,ay);I.x=l>.25?ax/l:0;I.y=l>.25?ay/l:0;
      const danger=G.foes.some(f=>f.born<=0&&H(f.x-p.x,f.y-p.y)<f.r+48)||G.balls.some(b=>H(b.x-p.x,b.y-p.y)<60);if(danger&&Math.random()<.25+.6*skill)o.roll()}
    let t=null,td=620;for(const f of G.foes)if(f.born<=0){const d=H(f.x-p.x,f.y-p.y)-f.r;if(d<td){td=d;t=f}}
    I.fire=!!t;if(t){const a=Math.atan2(t.y+t.vy*td/900-p.y,t.x+t.vx*td/900-p.x)+wob,d=H(t.x-p.x,t.y-p.y);I.ax=p.x+Math.cos(a)*d;I.ay=p.y+Math.sin(a)*d;
      const near=G.foes.filter(f=>H(f.x-t.x,f.y-t.y)<100).length;let s=0;
      if(G.own[4]&&p.water>45&&(near>3||t.k==='brute'||t.k==='boss')&&td>150)s=4;else if(G.own[2]&&p.water>35&&td>110&&(near>2||G.fires>9))s=2;else if(G.own[3]&&td<105&&p.water>8)s=3;else if(G.own[1]&&td<190&&p.water>10)s=1;
      if(p.cd<=0)o.select(s)}
    if(tr<=0&&G.turrets.length<3&&p.water>62){tr=5-2*skill;const op=[0,1,2,3].filter(i=>G.own[i]),b=G.sel,q=[I.ax,I.ay];o.select(op[Math.random()*op.length|0]);const a=Math.random()*6.28;I.ax=p.x+Math.cos(a)*90;I.ay=p.y+Math.sin(a)*90;o.plantTurret();o.select(b);[I.ax,I.ay]=q}
    o.step(1/60)}
  Object.assign(I,{x:0,y:0,fire:false});return{win:G.mode==='win',wave:G.wave,time:Math.round(G.time),grass:Math.round(o.grassLeft()*100),hp:log,boss:G.boss?Math.round(G.boss.hp/G.boss.max*100):null}};
window.bots=(skill,n)=>{const r=[];for(let i=0;i<n;i++)r.push(window.bot(skill));const c={};r.forEach(x=>{const k=x.win?'win':x.wave>8?'boss':'w'+x.wave;c[k]=(c[k]||0)+1});const w=r.filter(x=>x.win);
  return{skill,reached:c,winTime:w.length?Math.round(w.reduce((a,x)=>a+x.time,0)/w.length):null,grass:Math.round(r.reduce((a,x)=>a+x.grass,0)/n),sample:r[0]}};
