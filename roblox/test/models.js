// Checks that the exported models fit what the game expects: node roblox/test/models.js
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const dir=path.join(__dirname,'../models'),fail=m=>{console.log('FAIL',m);process.exitCode=1};
const sizes=JSON.parse(fs.readFileSync(path.join(dir,'sizes.json'),'utf8')),glb=fs.readFileSync(path.join(dir,'models.glb'));
const file=JSON.parse(glb.slice(20,20+glb.readUInt32LE(12))),had={};
for(const line of execFileSync(process.env.LUAU||'luau',[path.join(__dirname,'models_print.luau')],{encoding:'utf8'}).trim().split(/\r?\n/)){
  const[model,mesh,...n]=line.split(/\s+/),s=sizes[mesh];had[mesh]=1;if(!s){fail(mesh+' was not exported');continue}
  // the body of the puffball sits on its foot, 2.2 studs up
  const want=[...s.size,s.at[0],s.at[1]+(mesh==='PuffBody'?2.2:0),s.at[2]];if(want.some((w,i)=>Math.abs(w-n[i])>.002))fail(mesh+': '+n.join(' ')+' in the game, '+want.join(' ')+' in the file');
  for(const name of[mesh,mesh+'_screen']){const node=file.nodes.find(q=>q.name===name),prims=node&&file.meshes[node.mesh].primitives;if(!prims||prims.length!==1||prims[0].attributes.COLOR_0===undefined){fail(name+' is not one mesh with colors');continue}
    const tri=file.accessors[prims[0].indices].count/3;if(tri>20000)fail(name+' is too big for Roblox: '+tri+' triangles')}}
for(const k in sizes)if(!had[k])fail(k+' is not used in the game');
const of=(...m)=>m.reduce((a,k)=>a+sizes[k].triangles,0);
if(of('AphidBody','AphidLegsA','AphidLegsB')>4000||of('PuffBody','PuffFoot')>4000)fail('a pest has more than 4000 triangles');
if(!process.exitCode)console.log('same as the file ('+Object.keys(had).length+' meshes)');
