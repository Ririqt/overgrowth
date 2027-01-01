// How hard is each team size? Automatic players play 200 runs with 1, 2, 3 and 4 farmers: node roblox/test/balance.js [runs]
// LUAU is the path of the luau program. The runs are split into pieces that are played at the same time.
const path=require('path'),os=require('os'),{execFile}=require('child_process');
const luau=process.env.LUAU||'luau',runs=+process.argv[2]||200,PIECE=25,sums={},jobs=[];
for(let players=4;players>=1;players--)for(let first=1;first<=runs;first+=PIECE)jobs.push([players,Math.min(PIECE,runs-first+1),first]);
const play=([players,n,first])=>new Promise((done,fail)=>execFile(luau,['-O2','--codegen',path.join(__dirname,'bot.luau'),'-a',players,n,first].map(String),{encoding:'utf8'},(e,out,err)=>{
  if(e)return fail(Error((out+err).trim()||e.message));
  const got=Object.fromEntries(out.trim().split('\n').pop().split(' ').map(p=>{const[k,v]=p.split('=');return[k,+v]})),s=sums[players]||={};
  for(const k in got)s[k]=k==='biggest'||k==='longest'?Math.max(s[k]||0,got[k]):k==='players'?players:(s[k]||0)+got[k];done()}));
const worker=async()=>{while(jobs.length)await play(jobs.shift())};
Promise.all(Array.from({length:Math.max(1,os.cpus().length-1)},worker)).then(()=>{
  const won=[];
  for(const p of[1,2,3,4]){const s=sums[p],rate=s.wins/s.runs*100;won.push(rate);
    console.log(`${p} ${p>1?'farmers':'farmer '}: won ${rate.toFixed(1)}% of ${s.runs}, lost in wave 1/2/3: ${s.lost1}/${s.lost2}/${s.lost3}, health left ${(s.health/Math.max(1,s.wins)*100).toFixed(0)}%, falls ${(s.falls/s.runs).toFixed(1)} and helped up ${(s.helped/s.runs).toFixed(1)} a run, ${(s.seconds/s.runs).toFixed(0)} s a run, largest message ${s.biggest} bytes`)}
  console.log(`from easiest to hardest: ${(Math.max(...won)-Math.min(...won)).toFixed(1)} points`)}).catch(e=>{console.log(e.message);process.exit(1)});
