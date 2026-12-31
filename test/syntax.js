// Checks that view3d.js and the script inside index.html have no syntax errors: node test/syntax.js
const fs=require('fs'),vm=require('vm'),at=f=>__dirname+'/../'+f,html=fs.readFileSync(at('index.html'),'utf8');
const inline=[...html.matchAll(/<script(?![^>]*(?:src|importmap))[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);let bad=0;
for(const[name,code]of[['view3d.js',fs.readFileSync(at('view3d.js'),'utf8')],...inline.map((c,i)=>['index.html script '+(i+1),c])])try{new vm.Script(code,{filename:name});console.log('ok   '+name)}catch(e){bad=1;console.log('FAIL '+name+': '+e.message+'\n'+(e.stack||'').split('\n').slice(0,3).join('\n'))}
const map=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);console.log(map.imports.three.includes('three@0.187.0')&&map.imports['three/addons/']?'ok   import map':'FAIL import map');process.exitCode=bad;
