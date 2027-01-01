// Turns the web version's models into files that Roblox can import: node roblox/export.js, then open the address it prints.
// The pests and plants come from the cute look (branch realistic-cute), the straw hat from the view3d.js next to this folder.
const fs=require('fs'),path=require('path'),http=require('http'),{execFileSync}=require('child_process');
const root=path.join(__dirname,'..'),out=path.join(__dirname,'models'),PORT=4190;
const FILES={
  '/':()=>['text/html',fs.readFileSync(path.join(__dirname,'export.html'))],
  '/cute.js':()=>['text/plain',execFileSync('git',['show',(process.argv[2]||'realistic-cute')+':view3d.js'],{cwd:root,maxBuffer:1e8})],
  '/straw.js':()=>['text/plain',fs.readFileSync(path.join(root,'view3d.js'))]};
http.createServer((q,r)=>{
  const url=q.url.split('?')[0];
  // the page sends the finished files back, and only these two names are accepted
  if(q.method==='POST'&&['/models.glb','/sizes.json'].includes(url)){const parts=[];q.on('data',d=>parts.push(d)).on('end',()=>{fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,url.slice(1)),Buffer.concat(parts));r.end('saved');console.log('saved '+url.slice(1))});return}
  try{const[type,body]=FILES[url]();r.writeHead(200,{'content-type':type+'; charset=utf-8','cache-control':'no-store'});r.end(body)}catch{r.writeHead(404);r.end()}
}).listen(PORT,'127.0.0.1',()=>console.log('ready: http://localhost:'+PORT));
