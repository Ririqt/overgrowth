// Checks the packed place file: node roblox/test/build.js
const fs=require('fs'),path=require('path'),{pack}=require('../build.js');
const src=path.join(__dirname,'../src'),fail=m=>{console.log('FAIL',m);process.exitCode=1};
const {xml,files}=pack(src);
const all=fs.readdirSync(src,{recursive:true}).filter(f=>f.endsWith('.luau')).map(f=>f.replace(/\\/g,'/')).sort();
if(JSON.stringify(files.slice().sort())!==JSON.stringify(all))fail('files: '+files+' instead of '+all);
for(const f of all){const text=fs.readFileSync(path.join(src,f),'utf8').replace(/\r\n/g,'\n');if(xml.split('<![CDATA['+text+']]>').length!==2)fail(f+' is not in the place exactly once')}
if((xml.match(/<Item /g)||[]).length!==(xml.match(/<\/Item>/g)||[]).length)fail('the file is cut off');
if(!/<int name="MaxPlayersInternal">4</.test(xml))fail('not 4 players');
if(!/<bool name="CharacterAutoLoads">false</.test(xml))fail('characters would load by themselves');
if(!/<bool name="StreamingEnabled">false</.test(xml))fail('the farm would load in pieces');
// a small made-up project: each kind of file lands in the right kind of script
const tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'og-')),put=(f,t)=>{fs.mkdirSync(path.dirname(path.join(tmp,f)),{recursive:true});fs.writeFileSync(path.join(tmp,f),t)};
put('server/Main.server.luau','print(1)');put('server/World.luau','return 2');put('client/Main.client.luau','print(3)');put('shared/A.luau','return 4');
const kind=(x,t)=>(x.match(new RegExp('class="(\\w+)"[^>]*><Properties><string name="Name">(\\w+)</string><ProtectedString name="Source"><!\\[CDATA\\['+t.replace(/[()]/g,'\\$&'))) ||[]).slice(1).join(' ');
const x=pack(tmp).xml;for(const[t,w]of[['print(1)','Script Main'],['return 2','ModuleScript World'],['print(3)','LocalScript Main'],['return 4','ModuleScript A']])if(kind(x,t)!==w)fail(t+' became '+kind(x,t)+' instead of '+w);
put('shared/Bad.luau','return "]]>"');let stopped=false;try{pack(tmp)}catch(e){stopped=/\]\]>/.test(e.message)}if(!stopped)fail('a script with ]]> was accepted');
fs.rmSync(tmp,{recursive:true});
if(!process.exitCode)console.log('place ok ('+all.length+' files)');
