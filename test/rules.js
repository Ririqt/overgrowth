// Rule checks. See "Changing the game" in the README for how to run them.
window.rules=()=>{
  const o=window.overgrowth,G=o.G,I=o.input,out=[];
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
  p=fresh();p.x=100;o.infect(1500,700);run(25);const rot=G.tile.filter(v=>v===2).length;ok('mold rots the ground, then dies out',rot>=1&&G.molds===0,rot+' tiles from one spore');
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
  // choices, boss, endings
  let first=true;for(let i=0;i<60;i++){fresh();G.queue=[];G.foes=[];for(let k=0;k<120&&G.mode==='play';k++)o.step(1/60);if(G.mode!=='pick'||G.stage!=='grow'||G.offer.length!==3||!G.offer.some(u=>u.kind==='plant'))first=false}ok('first choice has three cards with a DPS plant',first);
  fresh('corn');G.mode='pick';G.stage='grow';G.offer=[{id:'coffee',name:'Coffee Bean',kind:'attach'}];o.choose(0,true);const s1=G.stage;o.choose(1,true);ok('attaching asks which plant, then offers a boost',s1==='attach'&&G.att.corn==='coffee'&&G.stage==='boost');o.choose(0,true);ok('then the next wave starts',G.mode==='play'&&G.wave===2);
  let all=true;for(const u of [...o.UPS,...o.PLANTS.slice(1),...o.GRENADES.slice(1),...o.SHIELDS]){fresh();const b=JSON.stringify([G.s,G.own,G.kit,G.perk]);o.apply(u.id);if(b===JSON.stringify([G.s,G.own,G.kit,G.perk]))all=false}ok('every packet changes something',all);
  p=fresh();G.queue=[];o.startWave(9);const seen=new Set();f=G.boss;for(let i=0;i<60*30;i++){p.hp=100;o.step(1/60);if(f.tell>0)seen.add(f.move)}ok('King Rot uses all three attacks',seen.size===3,[...seen].join());
  f.hp=f.max*.49;p.hp=100;o.step(1/60);ok('King Rot speeds up at half health',f.mad===true);
  const beat=()=>{const k=G.boss;k.hp=.1;k.born=0;G.shots.push({x:k.x,y:k.y,vx:0,vy:0,d:5,r:5,life:1,k:'pea',p:0,hit:null});for(let i=0;i<240&&G.mode==='play';i++){G.p.hp=100;o.step(1/60)}};
  beat();ok('beating King Rot wins',G.mode==='win');
  o.keepGoing();for(let i=0;i<3&&G.mode==='pick';i++)o.choose(0,true);ok('you can keep going to wave 10',G.mode==='play'&&G.wave===10&&G.endless&&G.queue.length>50,G.queue.length+' groups');
  o.startWave(18);const k18=G.boss.max;beat();ok('King Rot returns stronger on wave 18',k18>o.FOES.king.hp&&G.mode==='pick',Math.round(k18)+' health');
  p=fresh();p.hp=0;o.step(1/60);ok('no health ends the run',G.mode==='dead');
  I.fire=false;I.x=0;return out};
