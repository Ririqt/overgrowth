// Rule checks. See "Changing the game" in the README for how to run them.
window.rules=()=>{
  const o=window.overgrowth,G=o.G,I=o.input,out=[],keep=['overgrowth-best','overgrowth-best-3d','overgrowth-daily'].map(k=>[k,localStorage.getItem(k)]); // the checks leave your saved bests alone
  const ok=(n,c,x='')=>out.push((c?'ok   ':'FAIL ')+n+(x===''?'':' ('+x+')'));
  const fresh=(...ids)=>{o.begin();G.queue=['aphid'];G.spawnT=1e9;Object.assign(I,{x:0,y:0,fire:false});ids.forEach(i=>o.apply(i));G.p.water=G.s.waterMax;return G.p};
  const run=(s,f)=>{for(let i=0;i<s*60&&G.mode==='play';i++){G.spawnT=1e9;f&&f(i);o.step(1/60)}};
  const foe=(k,dx,dy,tier=0)=>{const f=o.spawn(k,G.p.x+dx,G.p.y+dy,tier);f.born=0;return f};
  const still=(k,dx,dy)=>{const f=foe(k,dx,dy);f.hp=f.max=5000;f.frozen=99;return f}; // a target that stays put
  const aim=(dx,dy)=>{I.ax=G.p.x+dx;I.ay=G.p.y+dy};
  const dps=(id,...at)=>{fresh(id,...at);const f=still('cap',id==='vine'||id==='cactus'?90:200,0);G.s.waterMax=1e5;G.p.water=1e5;aim(id==='vine'||id==='cactus'?90:200,0);I.fire=true;run(6);I.fire=false;return(f.max-f.hp)/6};
  let p,f,g,w;
  // plants in your hands
  p=fresh();ok('only the Pea Shooter is unlocked',G.own.filter(Boolean).length===1&&G.own[0]);
  const d={};for(const q of o.PLANTS){d[q.id]=dps(q.id);ok(q.name+' does damage',d[q.id]>15,Math.round(d[q.id])+' a second')}
  ok('Corn does the most steady damage from a distance',['pea','sun','melon'].every(q=>d[q]<d.corn));
  for(const q of o.PLANTS.slice(1)){p=fresh(q.id);aim(200,0);w=p.water;I.fire=true;o.step(1/60);I.fire=false;ok(q.name+' costs water',p.water<w-1)}
  p=fresh();w=p.water;aim(200,0);I.fire=true;run(1);I.fire=false;ok('Pea Shooter is free',p.water>=w);
  p=fresh('sun');f=still('cap',150,0);g=still('cap',300,0);aim(200,0);I.fire=true;o.step(1/60);I.fire=false;ok('Sunflower goes through enemies',f.hp<f.max&&g.hp<g.max);
  p=fresh('melon');o.infect(p.x+200,p.y);aim(200,0);I.fire=true;o.step(1/60);I.fire=false;run(.8);ok('Melon washes mold away',G.tile[o.at(p.x+200,p.y)]===0&&G.molds===0);
  p=fresh('chili');o.infect(p.x+300,p.y);aim(300,0);I.fire=true;o.step(1/60);I.fire=false;run(.9);ok('Chili burns mold off and leaves flames',G.molds===0&&G.zones.length===1);
  p=fresh('vine');G.balls.push({x:p.x+80,y:p.y,vx:0,vy:0,r:9,d:9,life:2});aim(80,0);I.fire=true;o.step(1/60);I.fire=false;ok('Vine clears spores',G.balls.length===0);
  // attachments
  for(const id of['pea','corn','cactus','sun','vine']){const x=dps(id,'coffee>'+id)/d[id];ok('Coffee Bean doubles '+id,x>1.75&&x<2.25,'x'+x.toFixed(2))}
  const ne=dps('pea','nettle>pea')/d.pea;ok('Nettle adds sting damage',ne>1.25,'x'+ne.toFixed(2));
  p=fresh('mint>pea');f=foe('cap',250,0);aim(250,0);I.fire=true;run(.6);I.fire=false;ok('Mint slows',f.chill>0);
  p=fresh('honey>pea');p.hp=50;still('cap',200,0);aim(200,0);I.fire=true;run(3);I.fire=false;ok('Honeysuckle heals',p.hp>50,'+'+(p.hp-50).toFixed(1)+' in 3s');
  p=fresh('coffee>pea','cactus');I.fire=true;aim(100,0);o.step(1/60);I.fire=false;ok('an attachment only affects its own plant',p.cd>.4);
  // grenades and shields
  p=fresh();f=still('cap',250,0);aim(250,0);o.throwGrenade();run(1);ok('Cherry Bomb blasts',f.max-f.hp>=140,Math.round(f.max-f.hp));ok('grenades run out',G.kit.cherry.n===1);run(13.5);ok('grenades grow back',G.kit.cherry.n===2);
  p=fresh('frost');f=foe('cap',250,0);aim(250,0);o.throwGrenade();run(1);ok('Frost Lettuce freezes',f.frozen>1.5);
  p=fresh('garlic');f=foe('cap',250,0);aim(250,0);o.throwGrenade();run(3);ok('Garlic scares and hurts',f.hp<f.max&&f.x-p.x>280);
  p=fresh('frost','garlic');const a0=G.gsel;o.cycleGrenade();ok('grenades can be switched',G.gsel!==a0);
  p=fresh();aim(200,0);o.placeNuts();ok('Wall-nuts go up in threes',G.walls.length===3&&G.kit.nut.n===0);f=foe('cap',160,0);run(3);ok('Wall-nuts hold enemies back',f.x-p.x>90&&p.hp===100&&G.walls.some(q=>q.hp<q.max));
  p=fresh();aim(200,0);o.placeNuts();G.balls.push({x:p.x+150,y:p.y,vx:-200,vy:0,r:9,d:14,life:2});run(1);ok('Wall-nuts stop spores',p.hp===100&&!G.balls.length);
  p=fresh('spiky');aim(200,0);o.placeNuts();f=foe('cap',150,0);run(2);ok('Spiky Nuts hurt back',f.hp<f.max);
  p=fresh('shell');foe('cap',20,0);run(.1);ok('Pumpkin Shell takes the hit',p.hp===100&&p.shell<40);G.foes=[];run(10);ok('Pumpkin Shell grows back',p.shell===40);
  // turrets
  const tur=(id,...x)=>{fresh(id,...x);aim(100,0);o.plantTurret();return G.turrets.length===1};
  for(const id of['pea','corn']){tur(id);f=still('cap',300,0);run(1.5);ok(id+' turret shoots',f.hp<f.max)}
  tur('cactus');f=still('cap',130,0);run(1);ok('cactus turret hurts on touch',f.hp<f.max);
  tur('sun');G.tile.fill(2);G.p.water=0;run(2);w=G.p.water;fresh();G.tile.fill(2);G.p.water=0;run(2);ok('sunflower turret makes water',w>G.p.water+8);
  tur('melon');o.infect(G.p.x+140,G.p.y);run(1.5);ok('melon turret cleans mold',G.molds===0);
  tur('vine');f=foe('cap',150,0);run(.1);ok('vine turret slows',f.slow<1);
  tur('chili');f=foe('cap',160,0);run(1);ok('chili turret explodes',G.turrets.length===0&&f.hp<f.max-100);
  p=fresh();p.water=500;G.s.waterMax=500;for(const q of[-150,-50,50,150]){aim(q,60);o.plantTurret()}ok('three turrets at most, oldest goes',G.turrets.length===3&&G.turrets[0].x>p.x-100);
  p=fresh();G.tile[o.at(p.x+100,p.y)]=2;aim(100,0);o.plantTurret();ok('no planting on rotten ground',G.turrets.length===0);
  // ground
  p=fresh();p.x=100;o.infect(1500,700);run(25);for(let k=0;k<8&&G.molds;k++)run(15);/* now and then a patch lives longer */const rot=G.tile.filter(v=>v===2).length;ok('mold rots the ground, then dies out',rot>=1&&G.molds===0,rot+' tiles from one spore');
  p=fresh();for(let i=0;i<900;i++)o.infect(Math.random()*2000,Math.random()*1400);ok('mold is capped',G.molds<=25,G.molds);
  p=fresh();G.tile.fill(2);p.hp=50;G.seeds.push({x:p.x+10,y:p.y,t:9,pull:0});run(.3);ok('seed regrows and heals',o.grassLeft()>0&&p.hp>50);
  p=fresh();o.infect(p.x,p.y);run(1);ok('standing in mold hurts',p.hp<100);
  // you
  p=fresh();foe('aphid',20,0);run(.2);ok('touching an enemy hurts',p.hp<100);
  p=fresh();I.x=1;o.roll();foe('cap',10,0);run(.2);ok('dodge blocks damage',p.hp===100);I.x=0;
  // enemies
  p=fresh();foe('puff',300,0);run(4);ok('puffball fires spores',p.hp<100||G.balls.length>0||G.molds>0);
  p=fresh();foe('cap',600,0);run(3);ok('toadstool leaves mold',G.molds>2);
  p=fresh();f=foe('boar',300,0);f.cd=0;let top=0;run(1.6,()=>top=Math.max(top,Math.abs(f.vx)));ok('boar charges',top>400&&p.hp<100,Math.round(top)+' speed');
  p=fresh();aim(200,0);o.placeNuts();f=foe('boar',320,0);f.cd=0;let dizzy=false;run(2,()=>dizzy=dizzy||f.st==='dizzy');ok('a Wall-nut stuns a charging boar',dizzy);
  p=fresh();f=foe('mole',300,0);const safe=f.hp;aim(300,0);I.fire=true;run(.5);I.fire=false;const hid=f.hp===safe;let up=false;run(6,()=>up=up||!f.under);ok('mole is safe underground, then comes up',hid&&up);
  p=fresh();f=foe('twin',300,0);f.hp=1;aim(300,0);I.fire=true;o.step(1/60);I.fire=false;run(.7);ok('twincap splits in two',G.foes.filter(q=>q.k==='mini').length===2);
  p=fresh();aim(150,0);o.plantTurret();G.turrets[0].k='melon';foe('crow',350,0);run(5);ok('crow attacks turrets',!G.turrets[0]||G.turrets[0].hp<G.turrets[0].max);
  p=fresh();const h=[0,1,2].map(t=>foe('boar',500,0,t));ok('higher tiers are tougher and bigger',h[0].max<h[1].max&&h[1].max<h[2].max&&h[0].r<h[2].r&&h[0].dmg<h[2].dmg,h.map(q=>Math.round(q.max)).join(', '));
  // plants working together
  const lob=(k,x,y)=>G.lobs.push({k,src:k==='chili'?'chili':undefined,x0:x,y0:y,x1:x,y1:y,t:.99,dur:.1,r:k==='chili'?142:150,d:98});
  p=fresh('garlic');lob('garlic',p.x+400,p.y);run(.2);f=still('cap',560,0);const cloud=G.zones.length;lob('chili',p.x+400,p.y);run(.2);ok('fire sets a garlic cloud off',cloud===1&&!G.zones.some(z=>z.k==='garlic')&&f.max-f.hp>100&&G.texts.some(t=>t.s==='IGNITED!'),Math.round(f.max-f.hp)+' damage at 160');
  const beam=wet=>{fresh('sun');f=still('cap',200,0);if(wet)G.wet.fill(9);aim(200,0);I.fire=true;o.step(1/60);I.fire=false;return f.max-f.hp};const dry=beam(false),damp=beam(true);ok('a sunbeam makes steam on wet ground',damp>dry*1.3,Math.round(dry)+' dry, '+Math.round(damp)+' wet');
  p=fresh('vine');f=foe('cap',90,0);f.frozen=3;g=still('cap',210,0);const g2=still('cap',210,60);aim(90,0);I.fire=true;o.step(1/60);I.fire=false;ok('the Vine Whip shatters ice',f.frozen<=0&&f.max-f.hp>55&&G.shots.filter(q=>q.k==='shard').length===6);run(.4);
  p=fresh();f=still('puff',200,0);f.hp=9;f.frozen=0;f.tell=.4;g=still('cap',270,0);aim(200,0);I.fire=true;o.step(1/60);I.fire=false;run(.3,()=>f.dead||(f.tell=.4));ok('a Puffball that is about to fire pops',f.dead&&g.hp<g.max&&G.molds===0);
  p=fresh();f=foe('boar',400,0);g=foe('cap',250,0);f.st='run';f.a=Math.PI;f.tm=.8;let hitBoth=false;run(.5,()=>hitBoth=hitBoth||f.st==='dizzy'&&g.st==='dizzy');ok('a charging Boar crashes into a Toadstool',hitBoth&&g.hp<g.max&&f.hp<f.max);
  p=fresh();f=foe('mole',200,0);f.under=false;f.st='up';f.tm=9;f.hp=f.max=1e4;f.helm=true;G.shots.push({x:f.x,y:f.y,vx:1,vy:0,d:40,r:5,life:1,k:'pea',p:0,hit:null});o.step(1/60);const d1=1e4-f.hp;G.shots.push({x:f.x,y:f.y,vx:1,vy:0,d:40,r:5,life:1,k:'pea',p:0,hit:null});o.step(1/60);ok('a heavy hit knocks the Mole’s helmet off',!f.helm&&G.debris.length===1&&1e4-f.hp-d1>d1*1.2);
  // roots, sap and grafts
  const two=mold=>{p=fresh();p.water=500;G.s.waterMax=500;aim(-150,0);o.plantTurret();aim(150,0);o.plantTurret();if(mold)G.tile[o.at(p.x,p.y)]=2;o.step(1/60);return G.links.length};ok('turrets on healthy grass link up, and rot cuts the roots',two(false)===1&&two(true)===0);
  const rate=n=>{p=fresh();p.water=500;G.s.waterMax=500;for(const x of[-150,150].slice(0,n)){aim(x,0);o.plantTurret()}f=still('cap',-150,200);let c=0,t=G.turrets[0].cd;run(8,()=>{if(G.turrets[0].cd>t)c++;t=G.turrets[0].cd});return c};const alone=rate(1),linked=rate(2);ok('linked turrets work faster',linked>alone*1.08&&linked<alone*1.25,alone+' and '+linked+' shots in 8s');
  p=fresh('cactus');p.water=0;I.root=true;I.x=1;run(1);const rw=p.water,rx=p.x;p.hp=100;foe('cap',15,0);run(.1);const rh=100-p.hp;I.root=false;p=fresh('cactus');p.water=0;I.x=0;run(1);const nw=p.water;foe('cap',15,0);run(.1);ok('Root Down: no moving, more water, less damage',rx===1000&&rw>nw*1.5&&rh>0&&rh<100-p.hp,rw.toFixed(1)+' water against '+nw.toFixed(1));
  p=fresh();I.root=true;run(.1);const held=p.rooted;I.x=1;o.roll();run(.4);ok('a dodge roll pulls you out of the ground',held&&!p.rooted&&p.x>1050);I.x=0;I.root=false;
  p=fresh('chili');G.tile.fill(2);G.s.regen=0;p.water=0;aim(200,0);I.fire=true;o.step(1/60);const none=G.lobs.length;run(.6);ok('with no water, holding fire spends health instead',none===0&&G.lobs.length+G.zones.length>0&&p.hp<=100-12&&p.hp>60,Math.round(p.hp)+' health left');p.hp=19;const lh=p.hp;run(1.5);I.fire=false;ok('but never your last 20 health',p.hp>=lh);
  p=fresh('corn');G.tile.fill(0);p.water=20;aim(200,0);I.fire=true;run(8);I.fire=false;ok('holding fire on grass with a plant that refills in time costs no health',p.hp===100,Math.round(p.hp)+' health left');
  p=fresh('corn');G.mode='pick';const cards=n=>{G.wave=n;let c=0;for(let i=0;i<40;i++){G.queue=[];G.foes=[];G.mode='play';for(let k=0;k<120&&G.mode==='play';k++)o.step(1/60);if(G.stage==='grow'&&G.offer.length===3&&G.offer.filter(u=>u.kind==='graft').length===1)c++}return c};ok('one card is a graft from wave 4 on',cards(3)===0&&cards(4)===40);
  for(const[id,to]of[['popcorn','corn'],['thornpea','pea']]){const up=dps(to,id)/d[to];ok(id+' graft does more damage',up>1.2&&up<1.8,'x'+up.toFixed(2))}
  p=fresh('melon','cryo');f=foe('cap',250,0);aim(250,0);I.fire=true;o.step(1/60);I.fire=false;run(.7);ok('cryo graft chills what it splashes',f.chill>0);
  const far=(...x)=>{p=fresh('vine',...x);p.hp=50;f=still('cap',195,0);aim(195,0);I.fire=true;o.step(1/60);I.fire=false;return[f.max-f.hp,p.hp]},wv=far(),sv=far('solar');ok('solar graft reaches further and heals',wv[0]===0&&sv[0]>0&&sv[1]>50);
  // Daily Farm, Almanac, time-lapse and result card
  const daily=d=>{o.beginDaily(d);const out=[[...G.mut][0],G.queue.join()];p=G.p;G.queue=G.queue.slice(0,4);G.spawnT=0;const at0=[];for(let i=0;i<500;i++){p.inv=9;p.x=1000;p.y=700;const n=G.foes.length;o.step(1/60);if(G.foes.length>n)at0.push(...G.foes.slice(n).map(f=>f.k+f.tier+Math.round(f.x)+','+Math.round(f.y)))}out.push(at0.join());G.wave=1;out.push(o.offers('grow').map(u=>u.id).join(),o.offers('boost').map(u=>u.id).join());return out.join('|')};
  const day1=daily('2027-03-04');for(let i=0;i<7;i++)Math.random();const day2=daily('2027-03-04'),day3=daily('2027-03-05');ok('the Daily Farm is the same for everyone on one day, and different the next',day1===day2&&day1!==day3);
  {const set=new Set();for(let i=1;i<29;i++)set.add(o.pageOf('2027-02-'+String(i).padStart(2,'0')));ok('all four Almanac pages come up',set.size===4)}
  o.begin();const q1=G.queue.join();let varied=false;for(let i=0;i<9;i++){o.begin();o.startWave(4);varied||=G.queue.join()!==q1}ok('a normal run has no date and no changes',G.daily===null&&G.mut.size===0&&varied);
  const withPage=(id,fn)=>{o.mods.clear();if(id)o.mods.add(id);const v=fn();o.mods.clear();return v};
  const refill=()=>{p=fresh();p.water=0;run(1);return p.water},w1=withPage('',refill),w2=withPage('monsoon',refill),w3=withPage('drought',refill);ok('Monsoon refills water 35% faster and Drought 40% slower',Math.abs(w2/w1-1.35)<.02&&Math.abs(w3/w1-.6)<.02,[w1,w2,w3].map(v=>v.toFixed(1)).join(', '));
  const pace=()=>{p=fresh();f=foe('cap',400,0);const x=f.x;run(1);return x-f.x},v1=withPage('',pace),v2=withPage('monsoon',pace);ok('Monsoon rains all day and pests are faster',withPage('monsoon',()=>[1,7,9].every(n=>{o.begin();o.startWave(n);return G.rain===1}))&&v2>v1*1.08,v1.toFixed(0)+' to '+v2.toFixed(0));
  const drops=()=>{p=fresh();for(let i=0;i<10;i++){f=foe('cap',500,i*10);f.hp=1;G.lobs.push({k:'cherry',x0:p.x,y0:p.y,x1:f.x,y1:f.y,x:f.x,y:f.y,t:.99,T:.5,r:90,d:99})}run(.2);return G.seeds.length};ok('Drought doubles the seeds',withPage('drought',drops)===2*withPage('',drops));
  ok('Bountiful Harvest: an extra plant, 4 turrets, tougher pests',withPage('harvest',()=>{o.begin();if(G.own.filter(Boolean).length!==2)return false;const base=o.spawn('cap',100,100).max;G.mut.clear();const plain=o.spawn('cap',100,100).max;G.mut.add('harvest');G.p.water=999;for(let i=0;i<5;i++){G.p.water=99;G.sel=0;aim(-150+i*75,-90);o.plantTurret()}return Math.abs(base/plain-1.35)<.01&&G.turrets.length===4}));
  ok('Overgrown Chaos: the king comes every 6 waves',withPage('chaos',()=>{o.begin();const a=[1,5,6,9,12].map(n=>+o.isBoss(n)).join('');o.startWave(6);return a==='00101'&&G.boss&&G.boss.max<o.FOES.king.hp}));
  p=fresh();for(let n=1;n<=60;n++){G.wave=n;G.mode='play';G.queue=[];G.foes=[];G.stage='';G.clearT=9;if(!o.isBoss(n)){o.step(1/60)}}ok('the time-lapse keeps at most 25 pictures, from start to end',G.frames.length===25&&G.frames[0].w===0&&G.frames.at(-1).w>=59&&G.frames.every((q,i)=>!i||q.w>G.frames[i-1].w));
  p=fresh();o.apply('corn');o.apply('chili');o.apply('popcorn');o.apply('coffee>corn');G.tile.fill(0);G.tile.fill(1,0,350);G.tile.fill(2,350,700);p.hp=0;o.step(1/60);const crd=o.card();ok('the result card says what happened',crd.includes('🟩🟩🟩🟪🟫')&&crd.includes('60% grass')&&crd.includes('Incendiary Popcorn + Coffee Bean')&&!document.getElementById('end').hidden,crd.replace(/\n/g,' / '));
  {const b=localStorage.getItem('overgrowth-best');withPage('monsoon',()=>{o.begin();G.wave=50;G.p.hp=0;o.step(1/60)});ok('runs with the Almanac do not count for your best',localStorage.getItem('overgrowth-best')===b)}
  o.beginDaily('2027-03-04');G.wave=3;G.p.hp=0;o.step(1/60);ok('the Daily Farm keeps its own best',JSON.parse(localStorage.getItem('overgrowth-daily')).wave===3);o.begin();ok('a new run starts with a clean result',G.won===false&&G.frames.length===1);
  // weather
  ok('the light changes with the waves',[1,2,3,5,6,8,9,10,12,18].map(n=>{o.startWave(n);return G.mood}).join('')==='0011223013'&&(o.startWave(4),G.rain>0)&&(o.startWave(2),G.rain===0));
  p=fresh();o.startWave(4);G.queue=['aphid'];run(4);ok('rain leaves puddles',G.wet.filter(v=>v>0).length>20);
  // choices, boss, endings
  let first=true;for(let i=0;i<60;i++){fresh();G.queue=[];G.foes=[];for(let k=0;k<120&&G.mode==='play';k++)o.step(1/60);if(G.mode!=='pick'||G.stage!=='grow'||G.offer.length!==3||!G.offer.some(u=>u.kind==='plant'))first=false}ok('first choice has three cards with a DPS plant',first);
  fresh('corn');G.mode='pick';G.stage='grow';G.offer=[{id:'coffee',name:'Coffee Bean',kind:'attach'}];o.choose(0,true);const s1=G.stage;o.choose(1,true);ok('attaching asks which plant, then offers a boost',s1==='attach'&&G.att.corn==='coffee'&&G.stage==='boost');o.choose(0,true);ok('then the next wave starts',G.mode==='play'&&G.wave===2);
  let all=true;for(const u of [...o.UPS,...o.PLANTS.slice(1),...o.GRENADES.slice(1),...o.SHIELDS]){fresh();const b=JSON.stringify([G.s,G.own,G.kit,G.perk]);o.apply(u.id);if(b===JSON.stringify([G.s,G.own,G.kit,G.perk]))all=false}ok('every packet changes something',all);
  p=fresh();G.queue=[];o.startWave(9);const seen=new Set();f=G.boss;for(let i=0;i<60*30;i++){p.hp=100;o.step(1/60);if(f.tell>0)seen.add(f.move)}ok('King Rot uses all three attacks',seen.size===3,[...seen].join());
  f.hp=f.max*.49;p.hp=100;o.step(1/60);ok('King Rot speeds up at half health',f.mad===true);
  {let ring=false;const w0=()=>{p.hp=100;p.inv=0;p.x=clampX(G.boss.x+300);p.y=G.boss.y;G.balls=[];G.lobs=[];G.waves=[{x:G.boss.x,y:G.boss.y,r:200}]},clampX=x=>x>1950?x-600:x;for(let i=0;i<60*14&&!ring;i++){p.hp=100;G.foes=[G.boss];o.step(1/60);ring=G.waves.length>0}
    w0();for(let i=0;i<30;i++){G.balls=[];o.step(1/60)}const hit=p.hp;w0();for(let i=0;i<30;i++){G.balls=[];if(p.roll<=0&&G.waves[0]&&!G.waves[0].hit&&Math.abs(Math.hypot(p.x-G.waves[0].x,p.y-G.waves[0].y)-G.waves[0].r)<40){p.rollCd=0;I.y=1;o.roll()}o.step(1/60)}I.y=0;ok('King Rot slams a ring you can roll through',ring&&hit<100&&p.hp>hit,'hit for '+Math.round(100-hit))}
  const beat=()=>{const k=G.boss;k.hp=.1;k.born=0;G.shots.push({x:k.x,y:k.y,vx:0,vy:0,d:5,r:5,life:1,k:'pea',p:0,hit:null});for(let i=0;i<240&&G.mode==='play';i++){G.p.hp=100;o.step(1/60)}};
  beat();ok('beating King Rot wins',G.mode==='win');
  o.keepGoing();for(let i=0;i<3&&G.mode==='pick';i++)o.choose(0,true);ok('you can keep going to wave 10',G.mode==='play'&&G.wave===10&&G.endless&&G.queue.length>50,G.queue.length+' groups');
  o.startWave(18);const k18=G.boss.max;beat();ok('King Rot returns stronger on wave 18',k18>o.FOES.king.hp&&G.mode==='pick',Math.round(k18)+' health');
  p=fresh();p.hp=0;o.step(1/60);ok('no health ends the run',G.mode==='dead');
  I.fire=false;I.x=0;for(const[k,x]of keep)x===null?localStorage.removeItem(k):localStorage.setItem(k,x);return out};
