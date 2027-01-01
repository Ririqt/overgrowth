// Packs roblox/src into a place file that Roblox Studio opens: node roblox/build.js
const fs=require('fs'),path=require('path');
const WHERE={shared:'ReplicatedStorage',server:'ServerScriptService',client:'StarterPlayerScripts'};
let refs=0;
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const item=(cls,name,inside='',props='')=>`<Item class="${cls}" referent="R${refs++}"><Properties><string name="Name">${esc(name)}</string>${props}</Properties>${inside}</Item>\n`;
function script(file,text){
  text=text.replace(/\r\n/g,'\n');
  if(text.includes(']]>'))throw Error(file+' contains ]]>, which would cut the place file short');
  const base=path.basename(file),[cls,name]=base.endsWith('.server.luau')?['Script',base.slice(0,-12)]:base.endsWith('.client.luau')?['LocalScript',base.slice(0,-12)]:['ModuleScript',base.slice(0,-5)];
  return item(cls,name,'',`<ProtectedString name="Source"><![CDATA[${text}]]></ProtectedString>`)}
// returns the text of the place and the files that went into it
function pack(src){
  refs=0;const files=[],made={};
  for(const dir in WHERE){const full=path.join(src,dir);
    made[dir]=(fs.existsSync(full)?fs.readdirSync(full).filter(f=>f.endsWith('.luau')).sort():[]).map(f=>{files.push(dir+'/'+f);return script(f,fs.readFileSync(path.join(full,f),'utf8'))}).join('')}
  const xml='<roblox version="4">\n'+item('ReplicatedStorage','ReplicatedStorage',item('Folder','Shared',made.shared))+item('ServerScriptService','ServerScriptService',made.server)
    +item('StarterPlayer','StarterPlayer',item('StarterPlayerScripts','StarterPlayerScripts',made.client))+item('Players','Players','','<int name="MaxPlayersInternal">4</int><bool name="CharacterAutoLoads">false</bool>')
    +item('Workspace','Workspace',item('Terrain','Terrain'),'<bool name="StreamingEnabled">false</bool>')+'</roblox>\n';
  return{xml,files}}
module.exports={pack};
if(require.main===module){const out=path.join(__dirname,'Overgrowth.rbxlx'),{xml,files}=pack(path.join(__dirname,'src'));fs.writeFileSync(out,xml);console.log(files.length+' files packed into '+out)}
