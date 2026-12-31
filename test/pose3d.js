// Test helper: stand every pest in a line in front of you, frozen, to look at the 3D models.
window.pose3d=async(list,{gap=70,far=190,hud=false}={})=>{const o=overgrowth,G=o.G;await o.load3D();o.begin();G.queue=[];G.foes=[];G.wave=5;list.forEach(([k,t=0,x={}],i)=>{const f=o.spawn(k,1000+30+(i-(list.length-1)/2)*gap,700-far,t);Object.assign(f,{born:0,under:false,ph:.4+i},x)});
  G.mode='pause';o.G.boss=null;document.getElementById('hud').hidden=!hud;await new Promise(r=>setTimeout(r,900));return G.foes.length};
// Test helper: play a busy fight by itself for a few seconds, then stop so it can be looked at.
window.fight3d=async(plant,secs,wave=7,setup)=>{const o=overgrowth,G=o.G,v=(await o.load3D(),window.v3);o.begin();for(const p of['corn','cactus','sun','melon','vine','chili','frost','garlic'])o.apply(p);o.startWave(wave);o.select(plant);setup?.(G,o);
  const t0=performance.now();let n=0;while(performance.now()-t0<secs*1000){const p=G.p,f=G.foes.filter(f=>!f.under&&f.born<=0).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];p.hp=100;p.water=Math.max(p.water,50);o.input.fire=!!f;
    if(f&&o.V3)o.V3.view.yaw+=Math.atan2(Math.sin(Math.atan2(f.y-p.y,f.x-p.x)-o.V3.view.yaw),Math.cos(Math.atan2(f.y-p.y,f.x-p.x)-o.V3.view.yaw))*.25;await new Promise(r=>requestAnimationFrame(r));n++}
  G.mode='pause';return Math.round(n/secs)+' frames a second, '+G.foes.length+' enemies '+JSON.stringify(o.V3?.test.info())};
// Test helper: milliseconds the graphics chip needs for one picture, and the script time for one step and one update.
window.cost3d=(n=15)=>{const o=overgrowth,v=o.V3,t=v.test,g=t.gl.getContext(),px=new Uint8Array(4),wait=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);for(let i=0;i<8;i++)t.drawTime(1);const draw=t.drawTime(n);let s;t.render();const inf=t.info();
  const c=document.getElementById('game').getContext('2d');s=performance.now();for(let i=0;i<n;i++)v.draw(c,.016);wait();const all=(performance.now()-s)/n;return JSON.stringify({draw:+draw.toFixed(1),withScript:+all.toFixed(1),triangles:inf.triangles,calls:inf.calls,quality:inf.quality,foes:o.G.foes.length})};
// Test helper: the same busy corner of the farm every time (barn, fence, mold, rot, turrets, pests), to compare how the picture looks.
window.farm3d=async(level,{x=1060,y=330,yaw=-1.45,pitch=-.1}={})=>{const o=overgrowth,G=o.G;await pose3d([]);if(level!==undefined)o.V3.test.setQuality(level);const p=G.p;p.x=x;p.y=y;G.sel=0;G.own.fill(true);
  for(const[k,X,Y,t]of[['cap',1010,130,0],['aphid',1090,190,1],['boar',1170,130,0],['twin',930,170,1],['puff',1240,190,0]]){const f=o.spawn(k,X,Y,t);Object.assign(f,{born:0,ph:.7})}
  for(const[k,X,Y]of[['pea',1150,250],['sun',960,235]])G.turrets.push({k,x:X,y:Y,hp:50,max:50,cd:.4,a:-1.6,t:0,r:20,flash:0});G.walls.push({x:1075,y:235,hp:240,max:240,r:24,t:0,flash:0});
  for(let j=0;j<3;j++)for(let i=0;i<5;i++){const q=o.at(1200+i*40,240+j*40);G.tile[q]=1;G.age[q]=3;const z=o.at(780+i*40,210+j*40);G.tile[z]=2}
  G.balls.push({x:1130,y:160,vx:0,vy:0,r:10,life:2});G.shots.push({k:'pea',x:1050,y:260,vx:0,vy:-1,r:6,life:2,_h:1.1,_s:0,_x:1050,_y:260});const v=o.V3.view;await new Promise(r=>setTimeout(r,200));v.yaw=yaw;v.pitch=pitch;await new Promise(r=>setTimeout(r,1400));return JSON.stringify(o.V3.test.info())};
// Test helper: drawing time at every level of detail.
window.levels3d=(n=8)=>{const v=overgrowth.V3,t=v.test,was=t.info().quality,out=[];for(let q=0;q<9;q++){try{t.setQuality(q)}catch(e){break}t.render();for(let i=0;i<4;i++)t.drawTime(1);out.push(q+': '+t.drawTime(n).toFixed(1)+' ms')}t.setQuality(was);return out};
// Test helper: look at the farmer up close. turn is the side you see (0 is from behind); spot is an optional animation state.
window.farmer3d=async(plant,turn=0,{own=true,walk=0,run=0,kick=0,roll=0,att='',up=.25,d=7,fov=17}={})=>{const o=overgrowth,G=o.G,v=o.V3||(await pose3d([]),o.V3);if(G.mode!=='pause')await pose3d([]);G.foes=[];const p=G.p;p.x=1000;p.y=800;G.sel=plant;G.own.fill(own);G.att[o.PLANTS[plant].id]=att;document.getElementById('pause').hidden=true;
  const draw=v._draw||=v.draw;p.face=-Math.PI/2;v.view.yaw=-Math.PI/2;v.view.pitch=0;p.walk=walk/2.4;p.vx=0;p.vy=-218*run;p.kick=kick;p.roll=roll;
  v.draw=(c,dt)=>{draw(c,dt);const cam=v.test.camera,a=Math.PI/2+turn,x=(p.x-1000)/40,z=(p.y-700)/40;cam.fov=fov;cam.updateProjectionMatrix();cam.position.set(x+Math.cos(a)*d,.95+d*up,z+Math.sin(a)*d);cam.lookAt(x,.88,z);v.test.render()};await new Promise(r=>setTimeout(r,700))};
window.farmer3dOff=()=>{const v=overgrowth.V3;if(v._draw)v.draw=v._draw;delete v._draw};
