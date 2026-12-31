// Rule checks. See "Changing the game" in the README for how to run them.
window.rules=()=>{
  const o=window.overgrowth,G=o.G,I=o.input,out=[];
  const ok=(n,c,x='')=>out.push((c?'ok   ':'FAIL ')+n+(x===''?'':' ('+x+')'));
  const fresh=(...ids)=>{o.begin();G.queue=['ember'];G.spawnT=1e9;Object.assign(I,{x:0,y:0,fire:false});ids.forEach(i=>o.apply(i));G.p.water=G.s.waterMax;return G.p};
  const run=(s,f)=>{for(let i=0;i<s*60;i++){G.spawnT=1e9;f&&f(i);o.step(1/60)}};
  const foe=(k,dx,dy)=>{const f=o.spawn(k,G.p.x+dx,G.p.y+dy);f.born=0;return f};
  const aim=(dx,dy)=>{I.ax=G.p.x+dx;I.ay=G.p.y+dy};
  let p,f,w;
  p=fresh();ok('only the Pea Shooter is unlocked',G.own.join()==='true,false,false,false,false');
  f=foe('brute',200,0);aim(200,0);w=p.water;I.fire=true;run(1);ok('pea damages and is free',f.hp<f.max&&p.water>=w,Math.round(f.max-f.hp)+' in 1s');
  for(const[id,d]of[['cactus',120],['melon',250],['vine',90],['chili',250]]){p=fresh(id);f=foe('brute',d,0);aim(d,0);w=p.water;I.fire=true;o.step(1/60);I.fire=false;const c=w-p.water;run(.9);ok(id+' damages and costs water',f.hp<f.max&&c>3,Math.round(f.max-f.hp)+' damage, '+c.toFixed(1)+' water')}
  p=fresh('melon');o.ignite(p.x+200,p.y);aim(200,0);I.fire=true;o.step(1/60);I.fire=false;run(.8);ok('melon puts out fire and saves the grass',G.tile[o.at(p.x+200,p.y)]===0&&G.fires===0);
  p=fresh('chili');aim(300,0);I.fire=true;o.step(1/60);I.fire=false;run(.9);ok('chili sets grass alight',G.fires>3,G.fires);
  p=fresh('vine');G.balls.push({x:p.x+80,y:p.y,vx:0,vy:0,r:9,d:9,life:2});aim(80,0);I.fire=true;o.step(1/60);ok('vine clears fireballs',G.balls.length===0);
  p=fresh('cactus');p.water=0;aim(100,0);I.fire=true;o.step(1/60);ok('no water, no shot',G.shots.length===0);
  // turrets
  p=fresh();aim(100,0);o.plantTurret();f=foe('brute',300,0);run(1.5);ok('pea turret shoots',G.turrets.length===1&&f.hp<f.max);
  p=fresh('cactus');aim(100,0);o.plantTurret();f=foe('brute',130,0);run(1);ok('cactus turret hurts on touch',f.hp<f.max);
  p=fresh('melon');aim(100,0);o.plantTurret();o.ignite(p.x+140,p.y);run(1.5);ok('melon turret douses',G.fires===0);
  p=fresh('vine');aim(100,0);o.plantTurret();f=foe('brute',150,0);run(.1);ok('vine turret slows',f.slow<1);
  p=fresh('chili');aim(100,0);o.plantTurret();f=foe('brute',160,0);run(1);ok('chili turret explodes',G.turrets.length===0&&f.hp<f.max-100);
  p=fresh();p.water=500;G.s.waterMax=500;for(const d of[-150,-50,50,150]){aim(d,60);o.plantTurret()}ok('three turrets at most, oldest goes',G.turrets.length===3&&G.turrets[0].x>p.x-100);
  p=fresh();G.tile[o.at(p.x+100,p.y)]=2;aim(100,0);o.plantTurret();ok('no planting on scorched ground',G.turrets.length===0);
  p=fresh();aim(100,0);o.plantTurret();const t=G.turrets[0];o.ignite(t.x,t.y);run(1);ok('fire burns turrets',t.hp<t.max);
  // ground
  p=fresh();p.x=100;o.ignite(1500,700);run(25);const ash=G.tile.filter(v=>v===2).length;ok('fire scorches, then dies out',ash>=1&&G.fires===0,ash+' tiles from one spark');
  p=fresh();for(let i=0;i<900;i++)o.ignite(Math.random()*2000,Math.random()*1400);ok('fire is capped',G.fires<=25,G.fires);
  p=fresh();p.water=0;run(2);const a=p.water;p=fresh();G.tile.fill(2);p.water=0;run(2);ok('water refills faster on grass',a>p.water*1.8,a.toFixed(0)+' against '+p.water.toFixed(0));
  p=fresh();G.tile.fill(2);p.hp=50;G.seeds.push({x:p.x+10,y:p.y,t:9,pull:0});run(.3);ok('seed regrows and heals',o.grassLeft()>0&&p.hp>50);
  p=fresh();o.ignite(p.x,p.y);run(1);ok('standing in fire hurts',p.hp<100);
  // player
  p=fresh();foe('ember',20,0);run(.2);ok('touching an enemy hurts',p.hp<100);
  p=fresh();I.x=1;o.roll();foe('brute',10,0);run(.2);ok('dodge blocks damage',p.hp===100);
  p=fresh();const x0=p.x;I.x=1;run(1);ok('moves',p.x-x0>180);
  // enemies
  p=fresh();foe('torch',300,0);run(4);ok('torchling fires',p.hp<100||G.balls.length>0||G.fires>0);
  p=fresh();f=foe('brute',600,0);run(3);ok('brute burns its trail',G.fires>2);
  p=fresh();aim(150,0);o.plantTurret();G.turrets[0].cd=99;f=foe('moth',350,0);G.turrets[0].k='melon';run(5);ok('moth attacks turrets',!G.turrets[0]||G.turrets[0].hp<G.turrets[0].max);
  // upgrades, boss, ending
  let first=true;for(let i=0;i<60;i++){fresh();G.queue=[];G.foes=[];for(let k=0;k<120&&G.mode==='play';k++)o.step(1/60);if(G.mode!=='pick'||G.offer.length!==3||!G.offer.some(u=>u.plant))first=false}ok('first pick has three cards with a new plant',first);
  let all=true;for(const u of o.UPS){fresh();const b=JSON.stringify([G.s,G.own]);G.p.hp=40;o.apply(u.id);if(b===JSON.stringify([G.s,G.own]))all=false}ok('every upgrade changes something',all);
  p=fresh();G.queue=[];o.startWave(9);const seen=new Set();f=G.boss;for(let i=0;i<60*30;i++){p.hp=100;o.step(1/60);if(f.tell>0)seen.add(f.move)}ok('boss uses all three attacks',seen.size===3,[...seen].join());
  f.hp=f.max*.49;p.hp=100;o.step(1/60);ok('boss speeds up at half health',f.mad===true);
  f.hp=.1;f.born=0;G.shots.push({x:f.x,y:f.y,vx:0,vy:0,d:5,r:5,life:1,k:'pea',p:0,hit:null});for(let i=0;i<240&&G.mode==='play';i++){o.step(1/60)}ok('beating the boss wins',G.mode==='win');
  p=fresh();p.hp=0;o.step(1/60);ok('no health ends the run',G.mode==='dead');
  I.fire=false;I.x=0;return out};
