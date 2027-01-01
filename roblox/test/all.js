// Runs every check that does not need Studio, all at the same time: node roblox/test/all.js
// LUAU is the path of the luau program; luau-analyze is expected in the same folder.
const fs=require('fs'),path=require('path'),{execFile}=require('child_process');
const luau=process.env.LUAU||'luau',analyze=path.join(path.dirname(luau),'luau-analyze'),here=__dirname;
const shared=path.join(here,'../src/shared'),both=fs.readdirSync(shared).map(f=>path.join(shared,f));
// modules marked nocheck talk to Roblox, which the type checker does not know, so only their syntax is checked
const plain=f=>!fs.readFileSync(f,'utf8').startsWith('--!nocheck'),modules=both.filter(plain);
const scripts=['server','client'].map(d=>path.join(here,'../src',d)).filter(d=>fs.existsSync(d)).flatMap(d=>fs.readdirSync(d).map(f=>path.join(d,f))).concat(both.filter(f=>!plain(f)));
const jobs=[['rules',luau,[path.join(here,'run.luau')]],['types',analyze,modules],['syntax',path.join(path.dirname(luau),'luau-compile'),['--null',...scripts]],['numbers',process.execPath,[path.join(here,'numbers.js')]],['models',process.execPath,[path.join(here,'models.js')]],['place',process.execPath,[path.join(here,'build.js')]]];
Promise.all(jobs.map(([name,cmd,args])=>new Promise(done=>execFile(cmd,args,{encoding:'utf8'},(e,out,err)=>done({name,bad:!!e,text:(out+err).trim()}))))).then(all=>{
  for(const r of all)console.log(`${r.name}: ${r.bad?'FAILED\n':''}${r.text||'ok'}`);
  const bad=all.filter(r=>r.bad).length;console.log(bad?bad+' checks failed':'all checks passed');process.exit(bad?1:0)});
