// Checks for the 3D view: load this on the page, then run await rules3d(). It returns the failed checks.
window.rules3d=async()=>{const o=overgrowth,G=o.G,I=o.input,out=[],ok=(n,v)=>out.push((v?'ok   ':'FAIL ')+n);
  const keep=['overgrowth-best','overgrowth-best-3d'].map(k=>[k,localStorage.getItem(k)]);
  await o.load3D();const V=o.V3,v=V.view,c=document.getElementById('game').getContext('2d'),fresh=()=>{o.begin();G.queue=['aphid'];G.spawnT=1e9;G.foes=[];V.draw(c,0)};
  // hold the frame loop still while checking
  const mode=G.mode;const near=(a,b,e=.02)=>Math.abs(a-b)<e;
  for(const yaw of[0,1,-2.2,3]){v.yaw=yaw;const go=(x,y)=>{I.x=x;I.y=y;V.steer();const l=Math.hypot(I.x,I.y);return[I.x/l,I.y/l]};let q=go(0,-1);ok('W walks away from the viewpoint, turned '+yaw,near(q[0],Math.cos(yaw))&&near(q[1],Math.sin(yaw)));q=go(1,0);ok('D walks right, turned '+yaw,near(q[0],-Math.sin(yaw))&&near(q[1],Math.cos(yaw)))}
  I.x=I.y=0;
  // turn until the crosshair is on a point, as a player would
  const point=(x,h,y)=>{for(let i=0;i<30;i++){V.aim();const e=V.eye(),dx=(x-1000)/40-e.x,dz=(y-700)/40-e.z,dy=h-e.y;v.yaw=Math.atan2(dz,dx);v.pitch=Math.atan2(dy,Math.hypot(dx,dz))}V.aim()};
  for(const k of Object.keys(o.FOES))for(const a of[.4,2.5,-1.3]){fresh();const p=G.p,d=k==='king'?330:260,f=o.spawn(k,p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,k==='king'?0:1);f.born=0;f.under=false;f.st='up';f.tm=9;f._h=1.6;const hp=f.hp;point(f.x,k==='crow'?1.65:k==='king'?2:.45,f.y);
    const on=v.target===f;I.fire=true;for(let i=0;i<45;i++){f.x=p.x+Math.cos(a)*d;f.y=p.y+Math.sin(a)*d;f.vx=f.vy=f.kx=f.ky=0;p.inv=9;o.step(1/60)}I.fire=false;ok(k+' at '+a+': crosshair finds it and peas hit it',on&&(f.dead||f.hp<hp))}
  {fresh();const p=G.p,f=o.spawn('aphid',p.x,p.y-300,0);f.born=0;point(f.x+90,.4,f.y);ok('Aiming beside a pest does not lock on',v.target===null);point(f.x,3.4,f.y);ok('Aiming above a pest does not lock on',v.target===null);point(f.x,.4,f.y);f.under=true;V.aim();ok('A mole underground cannot be targeted',v.target!==f)}
  {fresh();v.pitch=-.95;v.yaw=.7;V.aim();const p=G.p,q=(I.ax-p.x)*Math.cos(.7)+(I.ay-p.y)*Math.sin(.7);ok('Looking at your feet still aims forward',q>40)}
  {fresh();const p=G.p;v.yaw=0;v.pitch=-.3;V.aim();const x=I.ax,y=I.ay;o.throwGrenade();const l=G.lobs[0];ok('A grenade lands where the crosshair is',Math.hypot(l.x1-x,l.y1-y)<60||Math.hypot(x-p.x,y-p.y)>480)}
  {fresh();v.pitch=0;V.look(0,-1e5);for(let i=0;i<20;i++)V.look(0,-150);ok('You cannot look past straight up or down',v.pitch<=.5);for(let i=0;i<40;i++)V.look(0,150);ok('Looking down stops too',v.pitch>=-.95)}
  {fresh();for(let i=0;i<12;i++)o.spawn('puff',900+i*20,500,i%3);V.draw(c,.016);const n=V.test.foes.size;G.foes.length=0;for(let i=0;i<30;i++)V.draw(c,.03);ok('Every enemy gets a model, and it goes away after',n===12&&V.test.foes.size===0)}
  {fresh();for(let w=1;w<=9;w++){G.foes=[];o.startWave(w);for(let i=0;i<240;i++){G.p.hp=100;V.steer();V.aim();o.step(1/30);if(i%12===0)V.draw(c,.03)}}ok('Drawing nine waves gives no broken numbers',[v.x,v.z,v.yaw,I.ax,I.ay,G.p.x].every(Number.isFinite));ok('King Rot is drawn',[...V.test.foes.keys()].some(f=>f.k==='king'))}
  // the farmer
  {fresh();const h=V.test.hero,P=o.PLANTS,own=[...G.own],seen=m=>m.visible;let held=true,basket=true;for(let i=0;i<P.length;i++){G.own.fill(true);G.sel=i;V.draw(c,.016);held&&=h.plants.every((q,j)=>q.head.visible===(j===i));basket&&=h.packed.every((m,j)=>m.visible===(j!==i))}ok('The farmer holds the plant you picked, and only that one',held);ok('The other plants ride in the basket',basket);
    G.own.fill(false);G.own[0]=true;G.sel=0;V.draw(c,.016);ok('Plants you do not have yet are not in the basket',!h.packed.some(seen));own.forEach((v,i)=>G.own[i]=v);
    let fine=true;for(let i=0;i<60;i++){G.p.vx=Math.cos(i)*218;G.p.vy=Math.sin(i)*218;G.p.walk+=.3;G.p.kick=i%7/7;V.draw(c,.03);h.inner.traverse(m=>{fine&&=Number.isFinite(m.position.x+m.position.y+m.quaternion.x+m.quaternion.w)})}ok('Arms and legs never break while running and shooting',fine)}
  // levels of detail: every one draws, and a full field of mold and rot fits in it
  {fresh();const t=V.test,was=t.info().quality;G.tile.forEach((v,i)=>G.tile[i]=i%3);G.wet.fill(3);for(let q=0;q<4;q++){t.setQuality(q);V.draw(c,.4);const e=t.gl.getContext().getError();ok('Level '+q+' draws without a graphics error',e===0&&t.info().triangles>1000)}t.setQuality(was)}
  // tactical view
  {fresh();const y=V.eye().y;for(let i=0;i<40;i++){V.tactical(true,.033);V.draw(c,.033)}const high=V.eye().y;V.look(0,0);V.view.locked=true;V.view.cx=innerWidth/2;V.view.cy=innerHeight/2;V.aim();const mx=G.p.x-(G.p.x-1000)*.6,my=G.p.y-(G.p.y-700)*.6;ok('Tab shows the farm from above, aiming at the ground under the cursor',high>20&&y<6&&Math.hypot(o.input.ax-mx,o.input.ay-my)<260,Math.round(high)+' m up');
    V.look(150,0);const was=o.input.ax;V.aim();ok('the mouse moves the cursor there',o.input.ax!==was);for(let i=0;i<40;i++){V.tactical(false,.033);V.draw(c,.033)}V.view.locked=false;ok('letting go brings you back behind the farmer',V.eye().y<6)}
  // menus and scores
  {fresh();G.p.shell=0;G.p.inv=G.p.roll=0;G.wave=4;G.p.hp=0;o.step(1/60);ok('Losing in 3D shows the end screen',G.mode==='dead'&&!document.getElementById('end').hidden);const b=JSON.parse(localStorage.getItem('overgrowth-best-3d'));ok('3D keeps its own best score',b&&b.wave>=4&&localStorage.getItem('overgrowth-best')===keep[0][1])}
  o.setView(null);ok('Going back to 2D hides the 3D picture',document.getElementById('gl').style.display==='none'&&o.V3===null);
  o.begin();G.mode='menu';o.show();for(const[k,x]of keep)x===null?localStorage.removeItem(k):localStorage.setItem(k,x);
  return[out.length+' checks',...out.filter(x=>x.startsWith('FAIL'))]};
