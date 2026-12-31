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
