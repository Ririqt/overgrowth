// Compares the Roblox numbers with the web version's: node roblox/test/numbers.js
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const html=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
const from=html.indexOf('const W=2000'),to=html.indexOf('/* ---------- state');
if(from<0||to<0)throw Error('the tuning part of index.html was not found');
const web=Function('clamp','luck','G',html.slice(from,to)+';return{PLANTS,FOES,TIERS,WAVES,UPS,waveHp,W,H,T,CX,CY,MAXSTACK}')((v,a,b)=>Math.max(a,Math.min(b,v)),Math.random,{p:{hp:0,water:0}});
const out=execFileSync(process.env.LUAU||'luau',[path.join(__dirname,'numbers_print.luau')],{encoding:'utf8'});
const got=Object.fromEntries(out.trim().split(/\r?\n/).map(l=>l.split('=')));
const want={W:web.W,H:web.H,TILE:web.T,CX:web.CX,CY:web.CY,MAX_STACK:web.MAXSTACK};
for(const id of['pea','corn']){const p=web.PLANTS.find(q=>q.id===id);want[id+'.cost']=p.cost;want[id+'.cd']=p.cd}
for(const k of['aphid','puff'])for(const q of['hp','speed','r','dmg','pack'])want[k+'.'+q]=web.FOES[k][q]||1;
web.TIERS.forEach((t,i)=>{for(const q of['hp','size','dmg'])want['tier'+i+'.'+q]=t[q]});
for(let w=1;w<=8;w++)want['waveHp'+w]=web.waveHp(w);
[[7,0],[8,2],[9,4]].forEach(([a,p],i)=>{want[`wave${i+1}.aphid`]=a;want[`wave${i+1}.puff`]=p;want[`wave${i+1}.over`]=web.WAVES[i+1].over;
  if(web.WAVES[i+1].aphid!==a||(web.WAVES[i+1].puff||0)!==p)throw Error('the web waves changed')});
for(const id of['thorns','sap','bark','roots','boots']){const u=web.UPS.find(q=>q.id===id),s={dmg:1,rate:1,hpMax:100,waterMax:100,regen:1,speed:1,rollCd:.95};u.fn(s);
  for(const q in s)want[id+'.'+q]=s[q];want[id+'.name']=u.name;want[id+'.desc']=u.desc}
let bad=0;for(const k in want){const a=want[k],b=got[k],same=typeof a==='number'?Math.abs(a-Number(b))<1e-9:a===b;if(!same){bad++;console.log('different:',k,'web',a,'roblox',b)}}
if(bad){console.log(bad+' different');process.exit(1)}console.log('same ('+Object.keys(want).length+' numbers and texts)');
