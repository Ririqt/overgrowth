// The 3D version of Overgrowth. The rules, waves, menus and sound are the ones in index.html.
// This file only draws the same game in 3D, from behind the farmer, and turns the crosshair into an aim point.
// 1 meter here is 40 units in the rules. Models face +X, and Y is up.
window.overgrowth3D=async o=>{
'use strict';
const[THREE,{Sky},{EffectComposer},{Pass,FullScreenQuad},{ShaderPass},{RenderPass},{UnrealBloomPass}]=await Promise.all(['three',...['objects/Sky','postprocessing/EffectComposer','postprocessing/Pass','postprocessing/ShaderPass','postprocessing/RenderPass','postprocessing/UnrealBloomPass'].map(f=>'three/addons/'+f+'.js')].map(f=>import(f))); // both addresses are in the import map in index.html
const {G,input,W,H,CX,CY,FOES,PLANTS,cv,mouse,calm}=o,S=1/40,TAU=Math.PI*2;
const PX=x=>(x-W/2)*S,PZ=y=>(y-H/2)*S,FW=W*S,FH=H*S;
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),col=c=>new THREE.Color(c),UP=V(0,1,0),DARK='#1a1410';
const turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
let seed=7;const sr=(a=0,b=1)=>{seed=(seed*16807)%2147483647;return a+seed/2147483647*(b-a)}; // same scenery every time

/* ---------- renderer, sky and light ---------- */
const canvas=document.createElement('canvas');canvas.id='gl';canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;display:none';cv.before(canvas);
const gl=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFShadowMap;gl.info.autoReset=false;
// How bright light turns into screen colors: AgX, which rolls bright light off the way film does, kept a little muted and earthy.
// Low uses it while drawing; the other levels use the same function in the color pass at the end.
{const C=THREE.ShaderChunk,k='tonemapping_pars_fragment',a='vec3 CustomToneMapping( vec3 color ) { return color; }';if(!C[k].includes(a))console.warn('Three.js changed its tone mapping code; colors will look different');
  C[k]=C[k].replace(a,`vec3 CustomToneMapping( vec3 color ) { vec3 c = AgXToneMapping( color ); c = pow( c, vec3( 1.05 ) ); float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); return saturate( mix( vec3( l ), c, 0.93 ) ); }`)}
gl.toneMapping=THREE.CustomToneMapping;gl.toneMappingExposure=1.08;
// Soft shadows: twelve taps in a spiral (six when the radius is small, for Medium), turned differently at every pixel, that fade out at the edge of the shadowed area.
// With PCFShadowMap the map is a sampler2DShadow, so each tap is a comparison the graphics chip already smooths.
{const C=THREE.ShaderChunk,k='shadowmap_pars_fragment',a=C[k].indexOf('shadow = ('),end=') * 0.2;',b=C[k].indexOf(end,a);if(a<0||b<0)console.warn('Three.js changed its shadow code; using its own filter');
  else C[k]=C[k].slice(0,a)+`shadow = 0.0;
				int taps = shadowRadius > 3.0 ? 12 : 6;
				for ( int i = 0; i < taps; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, taps, phi ) * radius, shadowCoord.z ) );
				vec2 rim = abs( shadowCoord.xy * 2.0 - 1.0 );
				shadow = mix( shadow / float( taps ), 1.0, smoothstep( 0.86, 0.99, max( rim.x, rim.y ) ) );`+C[k].slice(b+end.length)}
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,1,.12,260);scene.fog=new THREE.Fog('#c9ecf2',42,150);
const rgb=c=>{const q=col(c);return[q.r,q.g,q.b]},sunDir=V();
// The light of each part of a run; G.mood in the rules says which one it is. el and az are where the sun stands, in degrees. sky is how bright each color of the sky is.
// The sun always stands low behind the windmill and the barn, so things are lit from the side and from behind. cool and warm tint the dark and the bright colors of the finished picture.
// mist is how thick the fog near the ground is, haze how much the air hides far hills.
const DAYS=[
  {el:17,az:-126,sun:rgb('#ffd9a6'),power:4.5,fill:.06,dome:rgb('#cfdcea'),env:.3,ground:.55,turbidity:4.5,rayleigh:1.1,cover:.46,dense:.45,sky:[.27,.27,.28],night:0,dew:.55,wind:1,near:30,far:150,shafts:.55,cool:[.95,1.01,1.05],warm:[1.04,1.0,.94],sat:.98,lift:1.75,gloom:0,edge:.3,mist:1,haze:1},
  {el:28,az:-105,sun:rgb('#bccad6'),power:2,fill:.12,dome:rgb('#b9c8d6'),env:.5,ground:.4,turbidity:8,rayleigh:.9,cover:.97,dense:1,sky:[.19,.21,.235],night:.1,dew:.85,wind:2.1,near:20,far:105,shafts:.08,cool:[.92,1,1.07],warm:[.98,1,1.02],sat:.86,lift:1.8,gloom:.96,edge:.34,mist:1.5,haze:1.6},
  {el:10,az:-134,sun:rgb('#ff8c42'),power:5,fill:.1,dome:rgb('#e8c3a4'),env:.42,ground:.45,turbidity:6,rayleigh:2.1,cover:.52,dense:.45,sky:[.36,.29,.27],night:.2,dew:.6,wind:1,near:30,far:135,shafts:.72,cool:[.95,.98,1.08],warm:[1.07,1,.88],sat:.98,lift:1.85,gloom:0,edge:.34,mist:.9,haze:1.1},
  {el:16,az:-118,sun:rgb('#a3b2eb'),power:2.4,fill:.2,dome:rgb('#9fa9dd'),env:.7,ground:.35,turbidity:3,rayleigh:1.5,cover:.55,dense:.6,sky:[.085,.05,.14],night:1,dew:.6,wind:1.3,near:26,far:120,shafts:.58,cool:[.95,.95,1.1],warm:[1.03,.98,1.03],sat:1.02,lift:1.9,gloom:0,edge:.38,mist:1.3,haze:.9}];
const VIOLET=col('#b24dff'),copyDay=d=>Object.fromEntries(Object.entries(d).map(([k,v])=>[k,Array.isArray(v)?[...v]:v])),day=copyDay(DAYS[0]);
const setSun=()=>{const a=day.el*Math.PI/180,b=day.az*Math.PI/180;sunDir.set(Math.cos(b)*Math.cos(a),Math.sin(a),Math.sin(b)*Math.cos(a))};setSun();
// the real sky and the one baked into the light need their own materials, because only one of them shows the sun disc
function makeSky(size,disc){const k=new Sky(),u=k.material.uniforms;k.scale.setScalar(size);
  for(const[n,v]of Object.entries({mieCoefficient:.004,mieDirectionalG:.8,cloudElevation:.5,cloudScale:.00022,cloudSpeed:.00003,showSunDisc:disc,time:40}))u[n].value=v;
  u.gain={value:V()};u.eclipse={value:0};u.warm={value:V(1,1,1)};u.squash={value:disc};u.gloom={value:0};k.material.fragmentShader=k.material.fragmentShader.replace('void main() {',`uniform vec3 gain,warm;uniform float eclipse,squash,gloom;
    // King Rot's eclipse: a black sun with a glowing rim, and spores that swirl around it
    vec3 dark(vec3 c,vec3 d){c*=gain;if(gloom>0.){float l=dot(c,vec3(.3,.5,.2));c=mix(c,vec3(.86,.97,1.08)*min(l,.62+.1*d.y)*.8,gloom);}float R=acos(clamp(dot(d,vSunDirection),-1.,1.)),m=max(c.r,max(c.g,c.b));if(squash>.5){c/=1.+max(0.,m-.34)*1.9;c*=mix(vec3(1.),warm,exp(-R*2.4)*.85);c+=warm*(3.2*smoothstep(.026,.02,R)+.55*exp(-R*16.))*(1.-eclipse)*(1.-gloom*.9);}if(eclipse<=0.)return c;vec3 X=normalize(cross(vSunDirection,vec3(0.,1.,0.))),Y=cross(X,vSunDirection);float r=acos(clamp(dot(d,vSunDirection),-1.,1.)),a=atan(dot(d,Y),dot(d,X));
      float w=(sin(a*3.+r*9.-time*.5)*.5+.5)*(sin(a*5.-r*13.+time*.3)*.5+.5);vec3 s=mix(vec3(.045,.012,.1),vec3(.3,.05,.46),w*smoothstep(1.9,.12,r)*.8);s+=vec3(1.7,.62,2.2)*exp(-max(0.,r-.12)*13.);s*=smoothstep(.112,.122,r);return mix(c,s,eclipse);}
    void main() {`).replace('vec4( texColor, 1.0 )','vec4( dark( texColor, direction ), 1.0 )')
    .replace('cloudColor *= max( dayFactor, 0.03 );','cloudColor = mix( vec3( dot( cloudColor, vec3( 0.333 ) ) ), cloudColor, 0.35 ) * vec3( 1.5, 1.38, 1.22 );');paintSky(k);return k} // warm white clouds; blue light made them lavender, too close to the mold
function paintSky(k){const u=k.material.uniforms;u.sunPosition.value.copy(sunDir);u.turbidity.value=day.turbidity;u.rayleigh.value=day.rayleigh;const pour=clamp((G.rain-.6)/.4,0,1);u.cloudCoverage.value=lerp(day.cover,1,pour);u.cloudDensity.value=day.dense+pour*.4;u.gain.value.set(...day.sky);u.warm.value.set(...day.sun);u.gloom.value=Math.max(day.gloom,pour*.9)}
const sky=makeSky(100,1);sky.renderOrder=9;scene.add(sky); // drawn after the solid things, so hidden sky costs nothing
// The light that comes from the sky: the sky without its sun disc, baked into a blurred picture that every material reads. It is baked again as the day changes.
const fogTo=col('#fff'),rebakeEnv=(()=>{const e=new THREE.Scene(),s=makeSky(100,0),g=new THREE.Mesh(new THREE.CircleGeometry(48,32).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial()),pm=new THREE.PMREMGenerator(gl);g.position.y=-2;e.add(s,g);let old=null;
  // the haze takes the color the sky has at the horizon, so far hills melt into it
  const t=new THREE.WebGLRenderTarget(8,1,{type:THREE.HalfFloatType}),c=new THREE.PerspectiveCamera(4,8,.1,400),px=new Uint16Array(32);
  return()=>{const sum=[0,0,0];paintSky(s);s.material.uniforms.eclipse.value=sky.material.uniforms.eclipse.value;s.material.uniforms.time.value=sky.material.uniforms.time.value;g.material.color.set('#4d5230').multiplyScalar(day.ground);g.visible=false;
  for(let i=0;i<8;i++){const a=i/8*TAU;c.lookAt(Math.cos(a),.05,Math.sin(a));gl.setRenderTarget(t);gl.render(e,c);gl.readRenderTargetPixels(t,0,0,8,1,px);for(let j=0;j<8;j++)for(const k of[0,1,2])sum[k]+=Math.log(Math.max(1e-3,THREE.DataUtils.fromHalfFloat(px[j*4+k])))/64}
  gl.setRenderTarget(null);fogTo.setRGB(...sum.map(Math.exp));const l=fogTo.r*.3+fogTo.g*.5+fogTo.b*.2;fogTo.lerp(col('#fff').setRGB(l*1.02,l,l*.95),.5*(1-day.night));g.visible=true;
  const m=pm.fromScene(e,.03,.1,400);old?.dispose();old=m;envMap=m.texture;if(scene.environment)scene.environment=envMap}})();
let envMap=null;rebakeEnv();scene.environment=envMap;scene.fog.color.copy(fogTo);
const hemi=new THREE.HemisphereLight('#dfeeff','#6d8a4a',.1);scene.add(hemi);
const sun=new THREE.DirectionalLight('#ffe0a8',4.6);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:130});sun.shadow.bias=-.0005;sun.shadow.normalBias=.035;scene.add(sun,sun.target);

/* ---------- building models out of simple shapes ---------- */
const BALL=new THREE.SphereGeometry(1,18,12),FINE=new THREE.SphereGeometry(1,36,24),LOW=new THREE.SphereGeometry(1,8,5),ROD=new THREE.CylinderGeometry(1,1,1,12),CONE=new THREE.ConeGeometry(1,1,7),BOX=new THREE.BoxGeometry(1,1,1),RING=new THREE.TorusGeometry(1,.22,6,16);
// a tube that follows points and gets thicker or thinner along the way
function taper(pts,rad,seg=12,n=8){const c=new THREE.CatmullRomCurve3(pts.map(p=>V(...p))),f=c.computeFrenetFrames(seg,false),len=c.getLength(),p=[],q=[],ix=[];
  for(let i=0;i<=seg;i++){const u=i/seg,P=c.getPointAt(u),r=rad(u),a0=Math.max(0,u-.03),a1=Math.min(1,u+.03),slope=(rad(a1)-rad(a0))/((a1-a0)*len);for(let j=0;j<=n;j++){const a=j/n*TAU,N=f.normals[i].clone().multiplyScalar(-Math.cos(a)).addScaledVector(f.binormals[i],Math.sin(a));p.push(P.x+N.x*r,P.y+N.y*r,P.z+N.z*r);N.addScaledVector(f.tangents[i],-slope).normalize();q.push(N.x,N.y,N.z);
    if(i&&j){const w=n+1,A=w*(i-1)+j-1,B=w*i+j-1,C=w*i+j,D=w*(i-1)+j;ix.push(A,B,D,B,C,D)}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(q,3));g.setIndex(ix);return g}
// a cupped leaf along +X, one unit long
const LEAF=(()=>{const p=[],ix=[],n=9;for(const s of[1,-1]){const o=p.length/3;for(let i=0;i<=n;i++){const u=i/n,w=Math.sin(Math.PI*u**.75)*.5,y=.22*Math.sin(u*2.4)-.12*u;for(const k of[-1,0,1])p.push(u,y+(k?.13*w*2:0)+s*.006,k*w)}
  for(let i=0;i<n;i++)for(const k of[0,1]){const a=o+i*3+k,b=a+1,c=a+3,d=a+4;s>0?ix.push(a,b,c,b,d,c):ix.push(a,c,b,b,c,d)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g})();
// a mushroom cap, one unit wide and high, open side down
const DOME=new THREE.LatheGeometry([[.001,.1],[.5,.07],[.9,-.05],[.98,-.04],[1.02,.06],[1,.2],[.93,.42],[.8,.63],[.6,.82],[.35,.95],[.15,.99],[.001,1]].map(p=>new THREE.Vector2(...p)),26);
// natural shapes: push a ball in and out around given spots [x, y, z, how much, how wide], or bend any shape with a function
const warp=(g,f)=>{g=g.clone();const P=g.attributes.position,v=V();for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);f(v);P.setXYZ(i,v.x,v.y,v.z)}g.computeVertexNormals();g.boundingBox=null;g.solid=true;return g};
const sculpt=(list,w=30,h=20,after)=>{const n=V(),g=warp(new THREE.SphereGeometry(1,w,h),v=>{let k=1;n.copy(v);for(const[x,y,z,a,s]of list)k+=a*Math.exp(-((n.x-x)**2+(n.y-y)**2+(n.z-z)**2)/(s*s));v.multiplyScalar(k);after?.(v,n)}),N=g.attributes.normal;
  for(let j=0;j<=h;j++){const a=j*(w+1),b=a+w;n.set(N.getX(a)+N.getX(b),N.getY(a)+N.getY(b),N.getZ(a)+N.getZ(b)).normalize();N.setXYZ(a,n.x,n.y,n.z);N.setXYZ(b,n.x,n.y,n.z)}return g};
// a pod along +X from [radius, place] pairs, with ribs that run along it
let lite=0; // while this is on, shapes are built with fewer pieces, for the small plants in the backpack
const pod=(line,n=28,ribs=0,deep=.05,steps=3)=>{if(lite){n=Math.ceil(n*.6);steps=1}const c=new THREE.CatmullRomCurve3(line.map(([r,x])=>V(Math.max(.0005,r),x,0))),pts=c.getPoints((line.length-1)*steps).map(p=>new THREE.Vector2(Math.max(.0005,p.x),p.y)),g=new THREE.LatheGeometry(pts,n).rotateZ(-Math.PI/2);return ribs?warp(g,v=>{const k=1+deep*(Math.abs(Math.cos(Math.atan2(v.z,v.y)*ribs/2))*2-1);v.y*=k;v.z*=k}):g};
// a leaf with a toothed edge, one unit long, both sides
const toothed=(n,jag,full,curl)=>{const p=[],ix=[];for(const s of[1,-1]){const o=p.length/3;for(let i=0;i<=n;i++){const u=i/n,w=Math.sin(Math.PI*u**full)*.5*(i%2?1+jag:1-jag*.4),y=.2*Math.sin(u*2.4)-curl*u*u;for(const k of[-1,-.5,0,.5,1])p.push(u+(Math.abs(k)>.9&&i%2?.03:0),y+Math.abs(k)*.1*w*2-(Math.abs(k)===.5?.02:0)+s*.005,k*w)}for(let i=0;i<n;i++)for(let k=0;k<4;k++){const a=o+i*5+k,b=a+1,c=a+5,d=a+6;s>0?ix.push(a,b,c,b,d,c):ix.push(a,c,b,b,c,d)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g},SERRATE=toothed(12,.2,.75,.25),BROAD=toothed(12,.3,.55,.35),PETAL=toothed(5,.07,.85,.1);
// radial blades under a mushroom cap, one unit wide, facing down; the deep edges are the dark ones
const GILLS=(()=>{const n=132,p=[],ix=[];for(let i=0;i<=n;i++){const a=i/n*TAU,d=i%2;for(const[r,y]of[[.16,-.1],[.5,-.06],[.8,-.02],[.985,.03]])p.push(Math.cos(a)*r,y+(d?.075*(1-r*.7):0),Math.sin(a)*r)}for(let i=0;i<n;i++)for(let k=0;k<3;k++){const a=i*4+k,b=a+1,c=a+4,d=a+5;ix.push(a,b,c,b,d,c)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g})();
const HAIRPIN=new THREE.ConeGeometry(1,1,4,1,true),TINY=new THREE.SphereGeometry(1,5,3),mixc=(()=>{const m={},k=x=>m[x]||=col(x),o=col('#fff');return(a,b,t)=>o.copy(k(a)).lerp(k(b),clamp(t,0,1))})(),blot=(x,y,z,f)=>.5+.27*(Math.sin(x*f+1.3)*Math.cos(y*f*1.3+.7)+Math.sin(z*f*1.1+2)*Math.cos(x*f*1.7+y*f*.6))+.1*Math.sin(y*f*3.1+z*f*2.3);
class Build{
  constructor(){this.at=[];this.uv=[];this.count=0;this.p=[];this.n=[];this.c=[];this.i=[];this.f=[];this.g=[];this.solid=[];this.feel=[0,0]}
  next(){this.g.push(this.i.length);return this} // from here on, use the next material of the list

  // what the next shapes are like: glow is how much sunlight shines through (0 uses the material's own, below 0 is none), rough is the roughness (0 uses the material's own, add 1 for metal)
  tag(glow=0,rough=0){this.feel=[glow,rough];return this}
  // color is one color, [top, bottom], or a function of the shape's own x, y, z
  add(g,color,pos=[0,0,0],size=1,rot=[0,0,0]){
    const m=new THREE.Matrix4().compose(V(...pos),rot.isQuaternion?rot:new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),V(...(size.length?size:[size,size,size]))),N=new THREE.Matrix3().getNormalMatrix(m);
    if(!g.boundingBox)g.computeBoundingBox();const{min,max}=g.boundingBox,P=g.attributes.position,Q=g.attributes.normal,o=this.p.length/3,v=V(),sz=size.length?size:[size,size,size],dim=[0,1,2].map(i=>(max.getComponent(i)-min.getComponent(i))*Math.abs(sz[i])),L=dim.indexOf(Math.max(...dim)),ax=[[1,0,2],[0,1,2],[0,2,1]][L],off=++this.count,T2=g.attributes.uv;if(g===BALL||g===FINE||g===LOW||g===DOME||g.solid)this.solid.push([m.clone().invert(),Math.abs(m.determinant()),o,o+P.count]);const two=Array.isArray(color)&&color.map(col),one=typeof color==='string'&&col(color),t=col('#fff');
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);this.at.push(v.getComponent(ax[0])*sz[ax[0]]+off*.377,v.getComponent(L)*sz[L]+off*1.713,v.getComponent(ax[2])*sz[ax[2]]+off*.731);this.uv.push(T2?T2.getX(i):0,T2?T2.getY(i):0);const c=one||(two?t.copy(two[1]).lerp(two[0],clamp((v.y-min.y)/(max.y-min.y||1),0,1)):t.set(color(v.x,v.y,v.z)));this.c.push(c.r,c.g,c.b);v.applyMatrix4(m);this.p.push(v.x,v.y,v.z);this.f.push(...this.feel);v.fromBufferAttribute(Q,i).applyMatrix3(N).normalize();this.n.push(v.x,v.y,v.z)}
    for(const k of g.index.array)this.i.push(k+o);return this}
  ball(c,p,s,r){return this.add(BALL,c,p,s,r)}
  low(c,p,s,r){return this.add(LOW,c,p,s,r)}
  tube(c,pts,rad,seg,n){if(lite){seg=Math.ceil(seg*.45);n=Math.max(4,n*.6|0)}return this.add(taper(pts,typeof rad==='function'?rad:()=>rad,seg,n),c)}
  leaf(c,p,len,wid,r){const was=this.feel;this.tag(.55,was[1]);this.add(LEAF,c,p,[len,len,wid],r);this.feel=was;return this}
  beam(c,a,b,w=.1,d=w,turn=0){const A=V(...a),B=V(...b),D=B.clone().sub(A),l=D.length();return this.add(BOX,c,A.add(B).multiplyScalar(.5).toArray(),[w,l,d],new THREE.Quaternion().setFromUnitVectors(UP,D.normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP,turn)))}
    spots(list,cy,w,h,c='#fff4e0'){for(const[a,f,r]of list){const n=V(Math.cos(a)*Math.sin(f),Math.cos(f),Math.sin(a)*Math.sin(f)),e=V(n.x/w,n.y/h,n.z/w).normalize();this.low(c,[n.x*w*.985,cy+n.y*h*.985,n.z*w*.985],[r,r*.3,r],new THREE.Quaternion().setFromUnitVectors(UP,e))}return this}
  around(g,c,x,r,a,t,size){const was=this.feel;if(!was[0])this.tag(.45,was[1]);this.add(g,c,[x,Math.cos(a)*r,Math.sin(a)*r],size,new THREE.Quaternion().setFromAxisAngle(V(1,0,0),a).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,t))));this.feel=was;return this}
  bead(p,r,c='#0d0907'){const was=this.feel;this.tag(-1,.07);this.ball(c,p,r);this.feel=was;return this} // a small dark shiny eye
  vent(c,p,s,r){const was=this.feel;this.tag(-2,.4);this.low(c,p,s,r);this.feel=was;return this} // an opening that glows
  // darken the creases where shapes meet, and what is close to the ground when the model stands on it
  crease(ground){const big=this.solid.sort((a,b)=>b[1]-a[1]).slice(0,9),v=V();for(let i=0;i<this.p.length/3;i++){let k=1;const y=this.p[i*3+1];if(ground)k-=.42*(1-clamp(y/.32,0,1))**2;for(const[m,,a,b]of big)if(i<a||i>=b){v.set(this.p[i*3],y,this.p[i*3+2]).applyMatrix4(m);const q=v.length();if(q<1.35)k*=1-.42*clamp((1.35-q)/.38,0,1)}for(let j=0;j<3;j++)this.c[i*3+j]*=Math.max(.35,k)}return this}
  done(){const g=new THREE.BufferGeometry();for(const[k,a]of[['position',this.p],['normal',this.n],['color',this.c],...(this.grain?[['at',this.at]]:[])])g.setAttribute(k,new THREE.Float32BufferAttribute(a,3));if(this.cards)g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));g.setAttribute('feel',new THREE.Float32BufferAttribute(this.f,2));g.setIndex(this.i);if(this.g.length)[0,...this.g].forEach((a,i,l)=>g.addGroup(a,(l[i+1]??this.i.length)-a,i));g.computeBoundingSphere();return g}}
/* ---------- surfaces ---------- */
const state=new Float32Array(CX*CY*3),bytes=new Uint8Array(CX*CY*4),stateTex=new THREE.DataTexture(bytes,CX,CY);stateTex.magFilter=stateTex.minFilter=THREE.LinearFilter;stateTex.needsUpdate=true;
const U={uState:{value:stateTex},uT:{value:0},uHero:{value:V()},uField:{value:new THREE.Vector2(FW,FH)},uDetail:{value:1},uDew:{value:.35},uBlow:{value:0},uRain:{value:0},uEye:{value:V()},uNight:{value:0},uWind:{value:1},uKing:{value:V()},uSplash:{value:0},uMirror:{value:null},uMirrorOn:{value:0},uMirrorM:{value:new THREE.Matrix4()}};
// One 256x256 picture of noise that repeats without seams, shared by every shader:
// R soft clouds (4 octaves), G distance to the nearest cell center, B fine grain, A ridges.
const noiseTex=(()=>{const n=256,out=new Uint8Array(n*n*4),was=seed;seed=4711;
  const perlin=per=>{const g=Array.from({length:per*per},()=>{const a=sr(0,TAU);return[Math.cos(a),Math.sin(a)]}),f=t=>t*t*t*(t*(t*6-15)+10);return(x,y)=>{x*=per;y*=per;const i=x|0,j=y|0,u=x-i,v=y-j,d=(a,b)=>{const q=g[(j+b)%per*per+(i+a)%per];return q[0]*(u-a)+q[1]*(v-b)};return lerp(lerp(d(0,0),d(1,0),f(u)),lerp(d(0,1),d(1,1),f(u)),f(v))}};
  const soft=[4,8,16,32].map(perlin),sharp=[4,8,16,32].map(perlin),C=8,dots=Array.from({length:C*C},()=>[sr(),sr()]);
  const cell=(x,y)=>{x*=C;y*=C;const i=x|0,j=y|0;let m=9;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const q=dots[(j+b+C)%C*C+(i+a+C)%C];m=Math.min(m,Math.hypot(i+a+q[0]-x,j+b+q[1]-y))}return m};
  [(x,y)=>soft.reduce((s,f,i)=>s+f(x,y)/2**i,0),cell,()=>sr(),(x,y)=>sharp.reduce((s,f,i)=>s+(1-Math.abs(f(x,y))*1.6)**2/2**i,0)].forEach((f,k)=>{const v=new Float32Array(n*n);for(let i=0;i<v.length;i++)v[i]=f(i%n/n,(i/n|0)/n);
    const s=v.slice().sort(),lo=s[v.length*.01|0],hi=s[v.length*.99|0];for(let i=0;i<v.length;i++)out[i*4+k]=clamp((v[i]-lo)/(hi-lo),0,1)*255}); // stretch each one to use the full range
  seed=was;const t=new THREE.DataTexture(out,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=4;t.generateMipmaps=true;t.needsUpdate=true;return t})();U.uNoise={value:noiseTex};
// Seven 512x512 pictures of natural stuff that repeat without seams. Red is how light the stuff is; green and blue are how its height changes to the right and upward,
// so a shader gets sharp, steady bumps from one look at the picture.
const SLOPE=40,SKINS=(()=>{const n=512,D=noiseTex.image.data,frac=v=>v-Math.floor(v),step=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
  const at=(c,u,v)=>{u=frac(u)*256;v=frac(v)*256;const i=u|0,j=v|0,a=u-i,b=v-j,I=i+1&255,J=j+1&255;return((D[(j*256+i)*4+c]*(1-a)+D[(j*256+I)*4+c]*a)*(1-b)+(D[(J*256+i)*4+c]*(1-a)+D[(J*256+I)*4+c]*a)*b)/255};
  const soft=(u,v)=>at(0,u,v),cell=(u,v)=>at(1,u,v),speck=(u,v)=>at(2,u,v),ridge=(u,v)=>at(3,u,v),hash=i=>frac(Math.sin(i*91.7+4.1)*437.5);
  // each one returns [height, lightness], both 0 to 1
  const make={
    // four split planks with grain, a knot each, and cracks that follow the grain
    wood(u,v){const i=Math.floor(u*4),x=u*4-i,e=Math.abs(x-.5)*2,V=v+hash(i),kx=(x-.3-.4*hash(i+9))*.25,ky=(frac(V*1+.2)-.5)*.42,d=Math.hypot(kx,ky),near=Math.exp(-d*d/.0011),w=soft(u*2,V)*.03,f=ridge(u*5+w+near*kx*3,V)*(1-near)+near*(.5+.5*Math.sin(d*420+soft(u*4,v*4)*4)),split=step(.84,.97,ridge(u*3+.31+w,V+.5))*step(.35,.7,soft(u+.4,V*2)),gap=step(.9,.985,e+soft(u*3,v*3)*.03);
      return[clamp(.58+.34*f-.5*split-.75*gap-.1*near,0,1),(.5+.42*f+.1*speck(u*2,v*2))*(1-.55*split)*(1-.8*gap)*(.78+.34*hash(i+3))*(1-.45*Math.exp(-d*d/.0004))]},
    // clods, grit and little stones
    mud(u,v){const c=1-cell(u*3+soft(u*2,v*2)*.12,v*3),f=soft(u*2,v*2),g=speck(u*2,v*2),st=step(.62,.86,1-cell(u*7+.3,v*7+.1))*step(.55,.7,soft(u*3+.5,v*3));return[clamp(.1+.38*f+.28*c+.1*g+.3*st,0,1),.42+.3*f+.2*c+.14*g+.22*st]},
    // threads that go over and under each other, some thicker than others
    weave(u,v){const x=u*64,y=v*64,i=Math.floor(x),j=Math.floor(y),o=(i+j)%2,a=Math.sin(Math.PI*(x-i))*(.8+.3*hash(i)),b=Math.sin(Math.PI*(y-j))*(.8+.3*hash(j+70)),h=Math.max(a*(o?1:.5),b*(o?.5:1)),wear=soft(u*2,v*2);return[clamp(h*.8,0,1),(.44+.42*h+.2*hash(o?i:j+70)*.6)*(.78+.34*wear)]},
    // long furrows between corky plates
    bark(u,v){const w=soft(u*2,v*2)*.09,r=ridge(u*2+w,v),q=ridge(u*3+.4,v*3+w),h=clamp(.72*r+.34*q,0,1);return[h,.24+.72*h+.12*(speck(u,v)-.5)]},
    // coarse hair, all lying one way, clumped together by dirt
    hide(u,v){const w=soft(u*2,v*2),f=ridge(u+w*.05,v*7+w*.35),q=ridge(u*2+.3,v*5+w*.5);return[clamp(.5*f+.4*q+.15*w,0,1),.34+.42*f+.2*q+.2*w]},
    // the net of veins in a leaf
    vein(u,v){const k=soft(u*2,v*2)*.1,big=step(.5,.86,cell(u*2+k,v*2+k)),fine=step(.45,.85,cell(u*5-k,v*5+k)),g=speck(u*2,v*2),f=soft(u*3,v*3);return[clamp(.45+.3*f+.05*g-.24*fine+.36*big,0,1),.56+.24*f+.06*g-.1*fine+.22*big]},
    // fungus: long fibres, pits and bruises
    flesh(u,v){const w=soft(u*2,v*2),f=ridge(u*6+w*.2,v),pit=step(.7,.95,1-cell(u*5,v*5)),b=step(.55,.85,soft(u+.5,v+.3));return[clamp(.3+.45*f+.2*w-.4*pit,0,1),(.5+.3*f+.24*w-.16*pit)*(1-.28*b)]}};
  return Object.fromEntries(Object.entries(make).map(([name,f])=>{const h=new Float32Array(n*n),out=new Uint8ClampedArray(n*n*4);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=f((i+.5)/n,(j+.5)/n);h[j*n+i]=q[0];out[(j*n+i)*4]=q[1]*255}
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=(j*n+i)*4,d=(a,b)=>(a-b)*n/2/SLOPE*127.5+127.5;out[k+1]=d(h[j*n+(i+1)%n],h[j*n+(i+n-1)%n]);out[k+2]=d(h[(j+1)%n*n+i],h[(j+n-1)%n*n+i]);out[k+3]=255}
    const e=document.createElement('canvas');e.width=e.height=n;e.getContext('2d').putImageData(new ImageData(out,n,n),0,0);const t=new THREE.CanvasTexture(e);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return[name,{value:t}]}))})();U.uMud=SKINS.mud;
// the same helpers for every shader; one unit of p is about one blob, one cell or one ridge, and all of them return 0 to 1
const NOISE=`uniform sampler2D uNoise;
float fbm(vec2 p){return texture2D(uNoise,p*.25).r;}
float worley(vec2 p){return texture2D(uNoise,p*.125).g;}
float grain(vec2 p){return texture2D(uNoise,p*.25).b;} // 64 specks per unit
float ridged(vec2 p){return texture2D(uNoise,p*.25).a;}
vec2 domainWarp(vec2 p,float k){return p+(vec2(fbm(p+vec2(1.7,3.2)),fbm(p.yx+vec2(2.3,.8)))-.5)*k;} // bends p, so patterns flow instead of looking like a grid
`;
// The ground is not flat: low rolls, hollows where water collects, and a bank of earth under the fence. basin runs from about -1.5 (a hollow) to 1.5 (a rise).
// The same two functions exist here and in the shaders, so everything stands on the ground it is drawn on.
const basin=(x,z)=>Math.sin(x*.43+1.1)*Math.sin(z*.37+.6)+.5*Math.sin(x*.21-z*.29+2),ease=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const groundY=(x,z)=>{const e=Math.max(Math.abs(x)-FW/2,Math.abs(z)-FH/2);return(.044*basin(x,z)+.01*Math.sin(x*1.9+z*.7)*Math.sin(z*1.6-x*.4))*(1-ease(-1,1.2,e))+.085*Math.exp(-((e-.75)**2)/.16)};
const LAND=`float basin(vec2 p){return sin(p.x*.43+1.1)*sin(p.y*.37+.6)+.5*sin(p.x*.21-p.y*.29+2.);}
float groundY(vec2 p){vec2 d=abs(p)-uField*.5;float e=max(d.x,d.y);return (.044*basin(p)+.01*sin(p.x*1.9+p.y*.7)*sin(p.y*1.6-p.x*.4))*(1.-smoothstep(-1.,1.2,e))+.085*exp(-(e-.75)*(e-.75)/.16);}
`;
const lin=c=>{const q=col(c);return`vec3(${q.r.toFixed(4)},${q.g.toFixed(4)},${q.b.toFixed(4)})`};
// Fine bumps from a height in meters, worked out from how the height changes between neighbouring pixels.
const BUMP=`vec3 tilt(vec3 N,vec3 P,vec2 hd,float face){vec3 X=dFdx(P),Y=dFdy(P),a=cross(Y,N),b=cross(N,X);float d=dot(X,a)*face;vec3 g=sign(d)*(hd.x*a+hd.y*b)/max(abs(d),1e-12);return normalize(N-g*min(1.,.95/max(length(g),1e-5)));}
vec3 bump(vec3 N,vec3 P,float h,float face){return tilt(N,P,vec2(dFdx(h),dFdy(h)),face);}
`;
// Every kind of surface sets h (height in meters), rf (how rough, times the material's own) and c (its color).
// p is the place on the model itself, so the pattern stays put while the model walks, turns and grows. T(f,q) looks at a pattern from three sides and blends them.
// skin(p,size,depth) does the same with the baked picture of the kind: size is how many pictures fit in a meter, depth how deep its bumps are in meters. It returns how light the spot is.
const SKIN_OF={plant:'vein',wax:'vein',timber:'wood',wood:'bark',velvet:'flesh',spore:'flesh',rage:'flesh',bristle:'hide',fur:'hide',chitin:'flesh',cloth:'weave',straw:'weave',leather:'flesh',brass:'flesh',boards:'wood',shingle:'wood',bark:'bark',stone:'mud',hill:'mud',rock:'mud',hay:'hide',shell:'bark'};
const SURF={
  plant:'float a=skin(p,2.6,.009),b=T(fbm,p*5.);rf=.8+.5*a;c*=(.5+.66*a)*(.82+.32*b);c=mix(c,c*vec3(1.25,.9,.5),smoothstep(.66,.95,b)*.5);',
  wax:'float a=skin(p,1.7,.004),b=T(fbm,p*4.),s=smoothstep(.78,.96,T(grain,p*.9));h=b*.003;rf=.7+.5*b;c*=(.62+.5*a)*(.86+.24*b);c=mix(c,c*.45,s*.5);',
  // cut timber: the grain runs along the longest side of each piece
  timber:'vec3 q=vAt,fx=dFdx(q),fy=dFdy(q);n=normalize(cross(fx,fy)+1e-9);p=q;W3=pow(abs(n),vec3(4.));W3/=W3.x+W3.y+W3.z;float a=skin(p,1.25,.022),b=T(fbm,p*vec3(3.,.8,3.));rf=.9+.2*a;c*=(.34+.95*a)*(.78+.4*b);',
  wood:'float a=skin(p,2.,.03),b=T(fbm,p*3.);rf=.86+.2*b;c*=(.34+.95*a)*(.8+.34*b);',
  velvet:'float a=skin(p,1.8,.015),b=T(fbm,p*4.);rf=.7+.6*b;c*=(.42+.85*a)*(.8+.34*b);',
  rage:'float a=skin(p,1.8,.015),b=T(fbm,p*4.),v=1.-abs(T(fbm,p*2.6+3.)*2.-1.);rf=.7+.6*b;c*=(.34+.75*a)*(.7+.34*b);hot=smoothstep(.93,1.,v)*smoothstep(.42,.62,b)*(.5+.3*sin(uT*4.+p.y*3.))+.012;',
  bristle:'float a=skin(p.yzx,3.1,.011),b=T(fbm,p*3.);rf=.9+.2*a;c*=(.62+.6*a)*(.66+.5*b);c=mix(c,vec3(.085,.06,.04)*(.7+.6*b),smoothstep(.5,.85,b+(.5-p.y)*.55)*.75);',
  fur:'float a=skin(p.xzy,3.2,.012),b=T(fbm,p*4.);rf=.86+.3*a;c*=(.5+.72*a)*(.8+.34*b);',
  chitin:'float a=skin(p,3.,.0035),b=T(fbm,p*6.);rf=.7+.8*a;c*=(.62+.5*a)*(.72+.5*b);',
  cloth:'float a=skin(p,3.4,.008),b=T(fbm,p*3.),f=T(ridged,p*vec3(2.2,1.,2.2));h=f*.012;c*=(.42+.8*a)*(.72+.34*f);c=mix(c,vec3(.13,.095,.065),smoothstep(.5,.9,b)*.4);',
  straw:'float a=skin(p,2.,.012),b=T(fbm,p*4.);c*=(.3+.95*a)*(.72+.45*b);',
  // old brass: dull, dented, green where water sat
  brass:'float a=skin(p,2.,.012),b=T(fbm,p*3.),g=smoothstep(.56,.84,b+(a-.5)*.4);rf=mix(.8+.5*a,2.,g);c*=(.5+.66*a)*(.7+.5*b);c=mix(c,vec3(.085,.17,.13)*(.5+.8*a),g*.85);metal=1.-g*.9;',
  leather:'float a=skin(p,3.,.009),b=T(fbm,p*7.);rf=.75+.6*b;c*=(.5+.66*a)*(.72+.45*b);',
  skin:'float a=T(worley,p*44.),b=T(fbm,p*7.);h=a*.0006+b*.0015;rf=.9+.2*a;c*=.84+.26*b;',
  // old barn boards: red paint that has peeled down to grey wood in places
  boards:'float a=skin(p,.74,.032),b=T(fbm,p*vec3(1.6,.5,1.6)),f=T(grain,p*.35),peel=smoothstep(.68,.84,b+(a-.5)*.35+(f-.5)*.16);c=mix(c,vec3(.19,.165,.14),peel*.8);c*=.4+1.25*a;rf=mix(.86,1.1,peel);',
  shingle:'vec2 s=vec2(p.z/.34+floor(p.y/.24)*.5,p.y/.24),e=fract(s);float id=fract(sin(dot(floor(s),vec2(12.9,78.2)))*437.5),gap=max(smoothstep(.88,.98,abs(e.x-.5)*2.),smoothstep(.16,.0,e.y)),a=skin(p,1.1,.02),mo=smoothstep(.56,.78,T(fbm,p*.9));h=(1.-e.y)*.022-gap*.022+id*.006;rf=.95;c*=(.5+.75*id)*(.5+.7*a)*(1.-.65*gap);c=mix(c,vec3(.075,.1,.035)*(.6+.8*a),mo*.6);',
  // galvanized plates with ribs, tarnish and rust that runs down in streaks
  metal:'float w=sin(p.y*21.),b=T(fbm,p*1.4),an=atan(p.z+26.5,p.x-9.4)*9.,st=fbm(vec2(an*2.3,p.y*.16)),run=smoothstep(.62,.92,st*.7+b*.5+(.5-abs(fract(p.y/1.4)-.5))*.12-.08);h=w*.011+b*.004;rf=mix(1.15+.5*b,2.2,run);c*=(.7+.4*b)*(.86+.1*w);c=mix(c,vec3(.107,.04,.012)*(.6+.9*b),run*.85);',
  hay:'float a=skin(p*vec3(1.,1.6,1.),2.,.03),b=T(ridged,p*vec3(5.,17.,9.));h=b*.02;c*=(.3+.75*a)*(.6+.6*b);',
  gourd:'float b=T(fbm,p*3.),s=smoothstep(.7,.95,T(grain,p*.7));h=b*.01;rf=.9+.5*b;c*=.55+.66*b;c=mix(c,vec3(.13,.11,.05),s*.35);',
  // rough field stones in old mortar
  stone:'float k=T(fbm,p*.9),a=T(worley,domain(p)*1.15),e=smoothstep(.5,.8,a),s=skin(p,.8,.05);h=-e*.1+k*.02;c*=(.5+.7*s)*(.7+.5*k);c=mix(c,vec3(.1,.085,.065)*(.6+.8*s),e*.75);rf=.95;',
  hill:'float a=fbm(p.xz*.12),b=fbm(p.xz*.55),d=ridged(p.xz*.3),s=skin(p,.3,.12);h=b*.22+d*.12;c*=(.5+.5*a+.3*b)*(.6+.6*s);c=mix(c,vec3(.16,.12,.05),smoothstep(.55,.95,b*.55+a*.45)*.6);',
  bark:'float a=skin(p,1.3,.11),b=T(fbm,p*3.);c*=(.24+1.2*a)*(.75+.4*b);c=mix(c,vec3(.06,.085,.025),smoothstep(.55,.85,b)*.5);',
  rock:'float a=skin(p,1.6,.03),b=T(fbm,p*3.1);h=b*.02;c*=(.5+.8*a)*(.7+.5*b);rf=.8+.3*b;',
  shell:'float a=skin(p,1.55,.055),b=T(fbm,p*4.);rf=.85+.3*a;c*=(.2+1.15*a)*(.76+.4*b);',
  pebble:'float b=T(fbm,p*.9);h=b*.004;c*=.7+.5*b;rf=.8+.3*b;',
  // mold fruit: the tips glow and pulse, each one in its own time
  // a spray of leaves painted on a card: bumps and roughness come from a picture that matches the leaves
  card:'vec3 a=texture2D(uSkin,vMapUv).rgb;vec2 sl=(a.gb*2.-1.)*1.1;hd=vec2(dot(sl,dFdx(vMapUv)),dot(sl,dFdy(vMapUv)));rf=.6+.7*a.r;',
  spore:'float a=skin(p,3.,.008),b=T(fbm,p*7.);rf=.7+.5*b;c*=(.5+.7*a)*(.86+.2*b);float tip=smoothstep(.22,.5,p.y);totalEmissiveRadiance+=c*tip*(.5+.35*sin(uT*2.6+vPhase)+uNight*1.3);',
  none:''};
// One material maker for everything. kind picks the surface; sss is how much sunlight shines through; tint is its color; see says it turns see-through when it is between you and the farmer; move is shader code that moves the points.
// grime is how high, in meters, mud and damp climb up from the ground. map is a picture of leaves with holes around them.
const paint=({kind='plant',sss=.25,tint='#d9ef6a',see=true,edge=0,move='',grime=0,Base,...x}={})=>{const m=new(Base||(x.clearcoat?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial))({vertexColors:true,roughness:.5,...x}),own={uSss:{value:sss},uTint:{value:col(tint)},uEdge:{value:edge},uSkin:kind==='card'?LEAVES.skin:SKINS[SKIN_OF[kind]]||{value:null}},tex=kind==='card'||!!SKIN_OF[kind],timber=kind==='timber';
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,own);
    s.vertexShader=`attribute vec2 feel;${timber?'attribute vec3 at;varying vec3 vAt;':''}varying vec2 vFeel;varying vec3 vLocalPos,vLocalNorm${grime?',vWorld':''};varying float vPhase;uniform float uT,uWind;\n`+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLocalPos=position;vLocalNorm=normal;vFeel=feel;vPhase=0.;'+(timber?'vAt=at;':'')+'\n#ifdef USE_INSTANCING\nvPhase=instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.3;\n#endif\n'+move+(grime?'\nvWorld=(modelMatrix*vec4(transformed,1.)).xyz;':''));
    s.fragmentShader=`varying vec2 vFeel;varying vec3 vLocalPos,vLocalNorm${timber?',vAt':''}${grime?',vWorld':''};varying float vPhase;uniform float uSss,uEdge,uDetail,uT,uNight;uniform vec3 uTint;${NOISE}${BUMP}vec3 W3,lean;float hot=0.;
#define T(f,q) (f((q).zy)*W3.x+f((q).xz)*W3.y+f((q).xy)*W3.z)
vec3 domain(vec3 p){return p+(vec3(fbm(p.xy*.7),fbm(p.yz*.7+.3),fbm(p.zx*.7+.6))-.5)*.9;}
${tex?`uniform sampler2D uSkin;float skin(vec3 p,float size,float depth){vec3 a=texture2D(uSkin,p.zy*size).rgb,b=texture2D(uSkin,p.xz*size).rgb,c=texture2D(uSkin,p.xy*size).rgb;vec2 A=a.gb*2.-1.,B=b.gb*2.-1.,C=c.gb*2.-1.;lean+=(W3.x*vec3(0.,A.y,A.x)+W3.y*vec3(B.x,0.,B.y)+W3.z*vec3(C.x,C.y,0.))*(size*depth*${SLOPE.toFixed(1)});return a.r*W3.x+b.r*W3.y+c.r*W3.z;}`:''}\n`+s.fragmentShader
      .replace('#include <clipping_planes_fragment>',see?`float near=length(vViewPosition);if(near<3.3&&fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>mix(.16,1.,smoothstep(2.7,3.3,near)))discard;`:'')
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>'+(kind==='card'?'\nnormal=normalize(vNormal);':''))
      .replace('#include <color_fragment>',`#include <color_fragment>
        ${kind==='card'?'{vec2 tq=vMapUv*vec2(1024.,512.),X=dFdx(tq),Y=dFdy(tq);diffuseColor.a*=1.+.13*max(0.,.5*log2(max(dot(X,X),dot(Y,Y))));}':''}
        float h=0.,rf=1.,metal=1.;vec2 hd=vec2(0.);lean=vec3(0.);if(uDetail>0.&&vFeel.x>=0.){vec3 p=vLocalPos,n=normalize(vLocalNorm);W3=pow(abs(n),vec3(4.));W3/=W3.x+W3.y+W3.z;vec3 c=diffuseColor.rgb;${SURF[kind]}
          ${grime?`{vec3 w=vWorld;float f=fbm(w.xz*1.7+w.y*.9),g=fbm(w.zx*.6-w.y*.5),lo=smoothstep(${grime.toFixed(2)},0.,w.y+(f-.5)*.5),mo=smoothstep(.48,.72,g+(f-.5)*.3)*smoothstep(${(grime*2.6).toFixed(2)},.1,w.y);c=mix(c,vec3(.06,.08,.022)*(.6+.9*f),mo*.7);c=mix(c,vec3(.062,.042,.026)*(.55+.9*f),lo*.88);rf=mix(rf,1.1-.5*lo*step(.6,f),max(lo,mo));}`:''}
          diffuseColor.rgb=mix(diffuseColor.rgb,c,uDetail);hd=(hd+vec2(dFdx(h),dFdy(h))+vec2(dot(lean,dFdx(p)),dot(lean,dFdy(p))))*uDetail;}`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=vFeel.y>0.?fract(vFeel.y):clamp(roughness*rf,.04,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=vFeel.y>1.?1.:metalness*metal;')
      .replace('#include <normal_fragment_maps>','if(uDetail>0.)normal=tilt(normal,-vViewPosition,hd*smoothstep(50.,12.,length(vViewPosition)),faceDirection);\n#if NUM_DIR_LIGHTS > 0\n{vec3 L=directionalLights[0].direction;float g=dot(nonPerturbedNormal,L),k=dot(normal,L);if(k>0.)normal=normalize(normal-L*k*(1.-smoothstep(-.02,.14,g)));}\n#endif')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.85,.045,.06)*hot;if(vFeel.x<-1.5){float q=saturate(dot(normalize(vViewPosition),normal));totalEmissiveRadiance+=diffuseColor.rgb*mix(.12,1.9,q*q*q)*(.8+.35*sin(uT*2.3+vLocalPos.x*9.+vLocalPos.y*7.)+uNight*.6);diffuseColor.rgb*=.2;}') // glowing spore vents
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>\n${GLOW('vFeel.x>0.?vFeel.x:vFeel.x<0.?0.:uSss','uTint','diffuseColor.rgb')}`)
      .replace('#include <opaque_fragment>','outgoingLight+=pow(1.-saturate(dot(geometryViewDir,normal)),4.)*uEdge*uTint;\n#include <opaque_fragment>')};
  m.customProgramCacheKey=()=>'paint '+kind+see+move+grime;return m};
// Sunlight in soft things. After the shader has added the sun it still knows its direction and, in directLight.color, how much of it got past the shadows.
// Light wraps a little around the edge of the shadow, and shines through toward you when the sun is behind the thing.
function GLOW(amount,tint,color){return`
#if NUM_DIR_LIGHTS > 0
{float s=${amount};if(s>0.){vec3 full=directionalLights[0].color,L=directionalLights[0].direction;float lit=directLight.color.g/max(full.g,1e-4),nl=dot(normal,L),w=min(.6,s*1.1);
 float wrap=max(0.,(nl+w)/(1.+w))-saturate(nl),back=pow(saturate(dot(geometryViewDir,-normalize(L+normal*.35))),3.)*2.6;
 reflectedLight.directDiffuse+=(wrap*mix(.35,1.,lit)*mix(vec3(1.),${tint},.5)+back*s*mix(.35,1.,lit)*${tint})*full*${color}*RECIPROCAL_PI;}}
#endif
`}
// what each thing is made of
const PLANT=paint({kind:'plant',roughness:.55,sss:.3}),WAXY=paint({kind:'wax',roughness:.36,sss:.07,clearcoat:.4,clearcoatRoughness:.22,tint:'#c9562e'}),WOOD=paint({kind:'wood',roughness:.85,sss:0}),EARTH=paint({kind:'rock',roughness:.97,sss:0}),NUTTY=paint({kind:'shell',roughness:.72,sss:0}),FUNGI=paint({kind:'velvet',roughness:.48,sss:.16,tint:'#c9a98f',edge:.03}),PEST=paint({kind:'bristle',roughness:.72,sss:0,edge:.05,tint:'#c9b08a'}),
  CHITIN=paint({kind:'chitin',roughness:.42,clearcoat:.35,clearcoatRoughness:.25,sss:.04,edge:.05,tint:'#5f8f4a'}),FEATHER=paint({kind:'fur',roughness:.58,sss:0,edge:.05,tint:'#465a8f'}),MOLEFUR=paint({kind:'fur',roughness:.8,sss:.05,edge:.12,tint:'#a89a90'}),BRASS=paint({kind:'brass',roughness:.46,metalness:.5,sss:0}),
  CLOTH=paint({kind:'cloth',roughness:.92,sss:.2,tint:'#d9c29a'}),STRAW=paint({kind:'straw',roughness:.9,sss:.12,tint:'#e6cf8a'}),LEATHER=paint({kind:'leather',roughness:.58,sss:0}),FACES=paint({kind:'skin',roughness:.56,sss:.09,tint:'#c9684a'});
const MADE_OF=[[/^aphid/,CHITIN],[/^boar/,PEST],[/^crow/,FEATHER],[/^(mole-helmet|king-crown)/,BRASS],[/^mole(?!-dirt)/,MOLEFUR],[/^(mini|puff|cap|twin|king|lob-pod)/,FUNGI],[/^nut/,NUTTY],[/^(mound|mole-dirt)/,EARTH],[/^f-handle/,WOOD],[/^f-(boot|glove|satchel)/,LEATHER],[/^f-(hat|pack)/,STRAW],[/^(head-melon|head-chili|lob-cherry|lob-melon|lob-chili|shell)/,WAXY],[/^f-(torso|coat|arm|fore|thigh|shin)/,CLOTH],[/^f-head/,FACES]];
const madeOf=key=>MADE_OF.find(([r])=>r.test(key))?.[1]||PLANT;
// what things look like for a moment: just hit, frozen, chilled, furious
const HIT=paint({kind:'none',emissive:'#ffffff',emissiveIntensity:.75}),ICE=paint({kind:'wax',emissive:'#2f7fa3',emissiveIntensity:.3,roughness:.1,sss:.5,tint:'#a8d4e0',edge:.55}),COLD=paint({kind:'velvet',emissive:'#1f5f8a',emissiveIntensity:.16,roughness:.3,tint:'#a8d4e0',edge:.3}),DRY=paint({kind:'plant',color:'#c9a878',roughness:.85,sss:.15}),DEWY=paint({kind:'plant',roughness:.2,sss:.4,tint:'#e6f58a'}),RAGE=paint({kind:'rage',roughness:.44,sss:.15,tint:'#c9586a',edge:.1});
const made={};const STANDS=/^(aphid|mini|puff-foot|boar\d|cap\d|twin|mole\d|king$|nut|mound|f-boot)/,geo=(key,fn)=>made[key]||=(()=>{const b=new Build();fn(b);return b.crease(STANDS.test(key)).done()})();
const part=(key,fn,at=[0,0,0],mat=madeOf(key))=>{const m=new THREE.Mesh(geo(key,fn),mat);m.castShadow=m.receiveShadow=true;m.position.set(...at);return m};
const group=(at,...kids)=>{const g=new THREE.Group();g.position.set(...at);if(kids.length)g.add(...kids);return g};
// dress a whole model in one material, or in its own ones again with null
const wear=(m,mat)=>{if(m.mat===mat)return;m.mat=mat;m.root.traverse(q=>{if(q.isMesh&&!q.userData.own){q.userData.baseMat??=q.material;q.material=mat&&!(mat===RAGE&&q.userData.baseMat===BRASS)?mat:q.userData.baseMat}})};

/* ---------- the farm ---------- */
// Water shows the picture that the mirror camera draws once per frame (see mirror()), bent by small waves and by rings around your boots.
// More of it shows at a flat angle, as with real water. Without a mirror picture, water shines with the baked sky only.
const notMirrored=[],MIRROR=`uniform sampler2D uMirror;uniform float uMirrorOn,uSplash,uRain;uniform mat4 uMirrorM;uniform vec3 uHero;
float drops(vec2 p){if(uRain<=0.)return 0.;vec2 i=floor(p);float h=fract(sin(dot(i,vec2(12.9898,78.233)))*43758.55),a=fract(uT*.9+h);h=fract(h*91.7+floor(uT*.9+h)*.37);vec2 f=fract(p)-.3-.4*vec2(h,fract(h*17.3));float r=length(f)-a*.42;return sin(r*48.)*smoothstep(.09,0.,abs(r))*(1.-a)*step(h,uRain)*.5;}
float ripple(vec2 p){float d=length(p-uHero.xz);return (fbm(p*2.3+uT*.21)+fbm(p.yx*3.1-uT*.17)-1.)*.35+sin(d*21.-uT*11.)*exp(-d*1.7)*uSplash*.55+drops(p*1.7)+drops(p.yx*2.3+3.7);}
vec3 mirrored(vec3 c,vec2 p,float k,vec3 N,vec3 E){if(uMirrorOn<.5||k<.01)return c;vec4 q=uMirrorM*vec4(p.x,0.,p.y,1.);vec2 b=vec2(ripple(p+vec2(.04,0.)),ripple(p+vec2(0.,.04)))-ripple(p);float F=.03+.97*pow(1.-min(1.,abs(dot(N,E))),4.);return mix(c,texture2D(uMirror,q.xy/q.w+b*.09).rgb,k*min(1.,F*1.35+.04));}
`;
{// the field: grass, mold and rotten ground blend into each other from the same tiles the rules use
  const m=new THREE.MeshStandardMaterial({roughness:.85});m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader='varying vec3 vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader='varying vec3 vW;uniform sampler2D uState,uMud;uniform vec2 uField;uniform float uT,uDetail,uDew,uNight;'+LAND+NOISE+BUMP+MIRROR+s.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=vW.xz;float n=fbm(p*.8),k=fbm(p*2.6),dust=grain(p*.6);vec4 q=texture2D(uState,(p+vec2(n-.5,k-.5)*.7)/uField+.5);vec2 rimd=abs(p)-uField*.5;q*=smoothstep(.55,.1,max(rimd.x,rimd.y));
      // one look at the mud picture, larger and smaller, gives clods and grit
      vec3 m1=texture2D(uMud,p*.42).rgb,m2=texture2D(uMud,p.yx*.13+.37).rgb;float clod=m1.r*.6+m2.r*.4;vec2 slope=((m1.gb*2.-1.)*.42*.05+(m2.bg*2.-1.)*.13*.045)*${SLOPE.toFixed(1)};
      // healthy ground: damp moss with dark loam showing through
      float moss=smoothstep(.04,.42,fbm(p*1.3+3.)+(k-.5)*.5);vec3 g=mix(${lin('#2b2117')}*1.5,mix(${lin('#28461c')},${lin('#3f5724')},smoothstep(.2,.8,fbm(p*.16))),.1+.88*moss)*(.3+1.05*clod)*(.85+.2*dust);
      float h=k*.012,R=.92;slope*=1.-.45*moss;
      // burnt ground is black with pale ash in it
      g=mix(g,mix(${lin('#14110f')},${lin('#4d4742')},smoothstep(.6,.95,k*.6+dust*.4))*(.5+.8*clod),q.a*.9);
      // rotten ground: dry and cracked, darkest in the cracks
      float rot=smoothstep(.3,.62,q.r+(k-.5)*.25)*step(.02,q.r),mo=smoothstep(.25,.6,q.g+(n-.5)*.3)*step(.02,q.g);vec3 shine=vec3(0.);
      if(rot>0.){float cell=worley(domainWarp(p*1.5,.5)),crack=smoothstep(.5,.78,cell);vec3 soil=mix(${lin('#211711')},${lin('#402f22')},fbm(p*1.1))*1.7*(1.12-.35*cell)*(1.-.75*crack)*(.4+1.1*clod);g=mix(g,soil,rot);h=mix(h,-crack*.08+k*.012,rot);R=mix(R,.96,rot);}
      // mold: threads that swell and glow, damp along the veins
      if(mo>0.){float th=ridged(domainWarp(p*.7+uT*.02,.9)),vein=smoothstep(.5,.9,th),beat=.75+.25*sin(uT*2.2+n*11.);
      g=mix(g,mix(${lin('#331a4d')},${lin('#7a3ea8')},th)*(.45+.95*clod),mo);h=mix(h,vein*.05+k*.012,mo);R=mix(R,mix(.5,.3,vein),mo);
      shine=mix(${lin('#7a1fd0')},${lin('#ff4fd8')},vein)*(vein*vein*beat*(.42+uNight*.5)+.025)*mo;}
      // wet ground: water fills the holes, so it gets darker and smoother; dew settles in the low spots
      float low=smoothstep(.62,1.12,-basin(p)+(n-.5)*.7+(k-.5)*.3),wet=clamp(max(q.b*1.15,low*uDew)*(1.-mo*.7)+(k-.5)*.25*step(.02,q.b+uDew*low),0.,1.);
      g*=mix(1.,mix(.75,.5,uDetail),wet);R=mix(R,.14,smoothstep(.15,.8,wet));float pool=smoothstep(.3,.8,wet);slope*=1.-pool;if(pool>0.)h=mix(h,ripple(p)*.05,pool);
      vec2 hd=vec2(dFdx(h)+dot(slope,dFdx(p)),dFdy(h)+dot(slope,dFdy(p)));diffuseColor.rgb=g;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=R;').replace('#include <normal_fragment_maps>','if(uDetail>0.)normal=tilt(normal,-vViewPosition,hd*uDetail*smoothstep(50.,10.,length(vViewPosition)),faceDirection);')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=shine;').replace('#include <opaque_fragment>','outgoingLight=mirrored(outgoingLight,p,pool,normal,geometryViewDir);\n#include <opaque_fragment>')};
  const g=new THREE.PlaneGeometry(FW+3.4,FH+3.4,80,56).rotateX(-Math.PI/2),P=g.attributes.position;for(let i=0;i<P.count;i++)P.setY(i,groundY(P.getX(i),P.getZ(i)));g.computeVertexNormals();const f=new THREE.Mesh(g,m);f.receiveShadow=true;scene.add(f);notMirrored.push(f)}
// One picture, painted here, with a spray of oak leaves on a twig on the left and wild meadow weeds on the right; everything around them is a hole.
// A second one, painted with the same strokes, holds their height, and becomes bumps and roughness.
const LEAVES=(()=>{const w=1024,h=512,was=seed;seed=90210;const mk=()=>{const e=document.createElement('canvas');e.width=w;e.height=h;return e.getContext('2d',{willReadFrequently:true})},A=mk(),B=mk();B.fillStyle='#000';B.fillRect(0,0,w,h);
  const mix=(a,b,t)=>'#'+col(a).lerp(col(b),t).getHexString();
  const both=(f)=>{f(A,0);f(B,1)};
  // a lobed leaf with a toothed edge, a midrib and side veins
  const leaf=(x,y,a,l,wd,c,lobes=4)=>{const pts=[];for(const s of[1,-1]){const q=[];for(let i=0;i<=22;i++){const u=i/22,k=Math.sin(Math.PI*u**.8)*(.72+.28*Math.cos(u*lobes*TAU))*(i%2?1:.9);q.push([u*l,s*k*wd])}pts.push(...(s>0?q:q.reverse()))}
    both((g,hi)=>{g.save();g.translate(x,y);g.rotate(a);g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();const t=g.createLinearGradient(0,-wd,0,wd);if(hi){t.addColorStop(0,'#555');t.addColorStop(.48,'#ccc');t.addColorStop(.5,'#888');t.addColorStop(.52,'#ccc');t.addColorStop(1,'#555')}else{t.addColorStop(0,mix(c,'#0c1206',.35));t.addColorStop(.5,c);t.addColorStop(1,mix(c,'#a9a860',.16))}g.fillStyle=t;g.fill();
      g.strokeStyle=hi?'#fff':mix(c,'#b9b878',.45);g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(l*.95,0);g.stroke();g.lineWidth=1;g.beginPath();for(let i=1;i<7;i++)for(const s of[-1,1]){const u=i/7.5*l;g.moveTo(u,0);g.lineTo(u+l*.13,s*wd*.62*Math.sin(Math.PI*(i/7.5)**.8))}g.stroke();
      if(!hi&&sr()<.3){g.fillStyle='#5a431f99';for(let i=0;i<3;i++){g.beginPath();g.arc(sr(.3,.9)*l,sr(-.4,.4)*wd,sr(1,4),0,TAU);g.fill()}}g.restore()})};
  const twig=(pts,r,c='#2e2318')=>both((g,hi)=>{g.lineCap='round';for(let i=1;i<pts.length;i++){g.strokeStyle=hi?'#bbb':c;g.lineWidth=r*(1.1-i/pts.length);g.beginPath();g.moveTo(...pts[i-1]);g.lineTo(...pts[i]);g.stroke()}});
  const GREEN=['#32481c','#3d5423','#48602a','#2b3f18','#566630','#6b6a33'];
  {const spine=[];for(let i=0;i<=9;i++)spine.push([6+i*46,256+Math.sin(i*.8)*13]);const tips=[];twig(spine,11);for(let i=1;i<9;i++)for(const s of[-1,1]){const[x,y]=spine[i],a=s*(.95-.06*i)+sr(-.15,.15),l=(150-Math.abs(i-3.5)*16)*sr(.85,1.1),q=[[x,y]];for(let k=1;k<=4;k++)q.push([x+Math.cos(a*(1-.05*k))*l*k/4,y+Math.sin(a*(1-.05*k))*l*k/4]);twig(q,5);tips.push(...q.slice(1).map(p=>[...p,a]))}tips.push([...spine[9],0],[...spine[8],.3]);
    for(let r=0;r<3;r++)for(const[x,y,a]of tips)for(const s of[-1,1])if(sr()<[.5,.5,.42][r])leaf(clamp(x+sr(-10,10),12,455),clamp(y+sr(-10,10),50,462),a+s*sr(.3,1.2),sr(34,54),sr(9,14),r?GREEN[sr(0,5.99)|0]:['#141d0c','#1b2610','#212c13'][sr(0,2.99)|0])}
  // weeds: blades, thin leafy stems and dry seed heads, growing up from the bottom edge (y=512 is the ground)
  for(let i=0;i<58;i++){const x=768+sr(-205,205),t=sr(190,470)*(1-Math.abs(x-768)/420),d=sr(-70,70)+(x-768)*.16,dry=sr()<.16,c=dry?['#8c7d4b','#6e6338','#9a8b58'][i%3]:GREEN[i%5],wd=sr(4,8);both((g,hi)=>{g.beginPath();g.moveTo(x-wd,512);g.quadraticCurveTo(x+d*.15-wd*.8,512-t*.6,x+d,512-t);g.quadraticCurveTo(x+d*.15+wd*.8,512-t*.55,x+wd,512);g.closePath();const q=g.createLinearGradient(0,512,0,512-t);if(hi){q.addColorStop(0,'#777');q.addColorStop(1,'#ccc')}else{q.addColorStop(0,mix(c,'#0d140a',.6));q.addColorStop(.5,c);q.addColorStop(1,mix(c,'#8c7d4b',.5))}g.fillStyle=q;g.fill()})}
  for(let i=0;i<9;i++){const x=768+sr(-150,150),t=sr(330,480),d=sr(-50,50),q=[];for(let k=0;k<=8;k++)q.push([x+d*(k/8)**2,512-t*k/8]);twig(q,5,i%2?'#5a5a2c':'#6e6338');if(i%2)for(let k=2;k<8;k++)leaf(...q[k],-Math.PI/2+(k%2?1:-1)*sr(.7,1.1),sr(30,58),sr(6,10),GREEN[k%5],6);else for(let k=0;k<16;k++)both((g,hi)=>{g.fillStyle=hi?'#ddd':k%3?'#8a7443':'#a8935c';g.beginPath();g.ellipse(q[8][0]-d*.03*k/4+(k%2?5:-5),q[8][1]+k*6,4,8,k%2?.4:-.4,0,TAU);g.fill()})}
  seed=was;const a=A.getImageData(0,0,w,h).data,b=B.getImageData(0,0,w,h).data,C=new Uint8Array(a.length),K=new Uint8Array(a.length);
  // rows go from the bottom up; holes keep the color of a leaf, so no dark edge shows around the leaves
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const o=((h-1-j)*w+i)*4,k=(j*w+i)*4,hole=a[o+3]<8,q=(x,y)=>b[(((h-1-clamp(y,0,h-1))*w)+clamp(x,0,w-1))*4];C[k]=hole?62:a[o];C[k+1]=hole?76:a[o+1];C[k+2]=hole?36:a[o+2];C[k+3]=a[o+3];K[k]=120+((i*7+j*13)%64);K[k+1]=clamp(127.5+(q(i+1,j)-q(i-1,j))*1.2,0,255);K[k+2]=clamp(127.5+(q(i,j+1)-q(i,j-1))*1.2,0,255);K[k+3]=255}
  const t=(d,srgb)=>{const t=new THREE.DataTexture(d,w,h);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t};return{map:t(C,true),skin:{value:t(K)}}})();
// what the farm is built of
const SWAY='float up=max(0.,position.y-.25);transformed.x+=(sin(uT*1.1+vPhase+position.y)*.022+sin(uT*3.9+position.x*4.+vPhase)*.012)*up*uWind;transformed.z+=(cos(uT*.9+vPhase)*.014+sin(uT*4.7+position.z*5.)*.008)*up*uWind;';
const FARM=Object.fromEntries(Object.entries({timber:{kind:'timber',roughness:.86,grime:.55},barn:{kind:'boards',roughness:.84,grime:.95},roof:{kind:'shingle',roughness:.92},metal:{kind:'metal',roughness:.4,metalness:.72,grime:.9},hay:{kind:'hay',roughness:.95,sss:.12,grime:.3},gourd:{kind:'gourd',roughness:.5,grime:.3},stone:{kind:'stone',roughness:.93,grime:.95},canvas:{kind:'cloth',roughness:.9,sss:.35,tint:'#ffe9c4',side:THREE.DoubleSide},hill:{kind:'hill',roughness:.95},bark:{kind:'bark',roughness:.95},rock:{kind:'rock',roughness:.85},reed:{kind:'plant',roughness:.6,sss:.45,tint:'#e6e08a',move:SWAY},
  card:{kind:'card',map:LEAVES.map,alphaTest:.42,side:THREE.DoubleSide,roughness:.78,sss:.34,tint:'#dfe07a',move:SWAY}}).map(([k,x])=>[k,paint({sss:0,see:false,...x})]));
const outside=(x,z)=>Math.hypot(Math.max(0,Math.abs(x)-FW/2),Math.max(0,Math.abs(z)-FH/2));
// a farm pond outside the north-west corner, near the windmill; shore() is 1 at the water's edge and gets bigger outside it
const POND={x:-28.2,z:-23.4,a:5.4,b:3.7},shore=(x,z)=>{const u=(x-POND.x)/POND.a,v=(z-POND.z)/POND.b,a=Math.atan2(v,u);return Math.hypot(u,v)/(1+.13*Math.sin(a*3+1)+.07*Math.sin(a*5))};
const hill=(x,z)=>{const d=outside(x,z),k=clamp((d-9)/45,0,1),q=shore(x,z),s=clamp((1.12-q)/.6,0,1);return k*k*(3-2*k)*(9+5*Math.sin(x*.045+1)+4*Math.cos(z*.06))-s*s*(3-2*s)*.75+.2*Math.exp(-(((q-1.18)/.16)**2))};
// the bank of the pond is wet, dark and shiny
SURF.hill+=`vec2 e=(p.xz-vec2(${POND.x.toFixed(2)},${POND.z.toFixed(2)}))/vec2(${POND.a.toFixed(2)},${POND.b.toFixed(2)});float an=atan(e.y,e.x),rim=length(e)/(1.+.13*sin(an*3.+1.)+.07*sin(an*5.)),wet=smoothstep(1.5,1.12,rim+(b-.5)*.5);c=mix(c,vec3(.045,.031,.019)*(.5+.9*s),wet);rf=mix(rf,.095,wet*smoothstep(.3,.55,s+(1.3-rim)*.5));`;
{const g=new THREE.PlaneGeometry(300,300,110,110);g.rotateX(-Math.PI/2);const P=g.attributes.position,c=[],a=col('#3c4c1f'),b=col('#6b6636'),q=col('#fff'),mud=col('#3a2b1c'),wide=v=>{const u=Math.abs(v)/150;return Math.sign(v)*(u<.62?u/.62*38:38+((u-.62)/.38)**1.5*112)}; // most of the squares are near the farm, where you can see them
  for(let i=0;i<P.count;i++){const x=wide(P.getX(i)),z=wide(P.getZ(i)),h=hill(x,z);P.setXYZ(i,x,h-(outside(x,z)>0?.04:.35),z);q.copy(a).lerp(b,clamp(h/13+.25*Math.sin(x*.13)*Math.cos(z*.11)+.2,0,1)).lerp(mud,clamp((1.16-shore(x,z))/.12,0,1));c.push(q.r,q.g,q.b)}
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();const m=new THREE.Mesh(g,FARM.hill);m.receiveShadow=true;scene.add(m)}
const still=(mat,fn,shadow=true)=>{const b=new Build();b.grain=mat==='timber';b.cards=mat==='card';fn(b);const m=new THREE.Mesh(b.crease(mat!=='card').done(),FARM[mat]);m.castShadow=shadow;m.receiveShadow=true;scene.add(m);return m};
const OLD=['#8f8779','#665f54'],BEAM=['#5d5143','#3c342b'],IRON='#2a2623',GLASS='#06090b';
// the fence: hand-cut posts that lean a little, and rails nailed between them
const fencePosts=[];
still('timber',b=>{const w=FW/2+.75,h=FH/2+.75,hewn=new THREE.CylinderGeometry(.86,1.08,1,7,3);{const P=hewn.attributes.position;for(let i=0;i<P.count;i++){const a=Math.atan2(P.getZ(i),P.getX(i)),k=1+.1*Math.sin(a*3+P.getY(i)*5)+.05*Math.sin(a*7);P.setX(i,P.getX(i)*k);P.setZ(i,P.getZ(i)*k)}hewn.computeVertexNormals()}
  const run=(pts)=>{const at=pts.map(([x,z])=>{const t=1.02+sr(-.1,.17),y=groundY(x,z),lx=sr(-.06,.06),lz=sr(-.06,.06),r=sr(.075,.1);b.add(hewn,OLD,[x+lx*.4,y+t/2-.14,z+lz*.4],[r,t+.28,r],[lz,sr(0,6),-lx]);b.add(new THREE.ConeGeometry(1,1,7),OLD,[x+lx*(t*.95),y+t+.03,z+lz*(t*.95)],[r*.86,.07,r*.86],[lz,0,-lx]);fencePosts.push([x,z]);return{x,y,z,lx,lz}});
    for(let i=1;i<at.length;i++){const p=at[i-1],q=at[i];for(const k of[.4,.79]){const e=sr(-.045,.045),f=sr(-.045,.045),side=.085*(k>.5?1:-1),nx=Math.sign(q.z-p.z)*side,nz=Math.sign(q.x-p.x)*side;b.beam(OLD,[p.x+p.lx*k+nx*.5,p.y+k+e,p.z+p.lz*k+nz*.5],[q.x+q.lx*k+nx*.5,q.y+k+f,q.z+q.lz*k+nz*.5],.045,.125+sr(-.02,.02),Math.abs(q.x-p.x)>Math.abs(q.z-p.z)?0:Math.PI/2)}}};
  const nx=Math.round(w*2/2.2),nz=Math.round(h*2/2.2),line=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));run(line(nx,u=>[-w+u*w*2,-h]));run(line(nx,u=>[-w+u*w*2,h]));run(line(nz,u=>[-w,-h+u*h*2]));run(line(nz,u=>[w,-h+u*h*2]))});
{// the barn, the silo, hay and pumpkins behind the north fence, each made of its own stuff
  const x=3,z=-FH/2-9,F=z+3,red=['#5e221b','#3d1511'];
  const RIM=[[-4,4.2],[-2.7,6.1],[0,7.1],[2.7,6.1],[4,4.2]];
  still('stone',b=>{b.add(BOX,'#877f72',[x,.3,z],[8.34,.95,6.34]);b.add(new THREE.CylinderGeometry(1.72,1.8,.7,28),'#7d766b',[x+6.4,.25,z]);b.add(BOX,'#7d766b',[x,.06,F+.75],[3.2,.16,1.3])});
  still('barn',b=>{b.add(BOX,red,[x,2.45,z],[8,3.5,6]);const gable=k=>{const g=new THREE.BufferGeometry(),p=[];for(let i=1;i<4;i++)for(const q of k>0?[0,i,i+1].reverse():[0,i,i+1])p.push(RIM[q][0],RIM[q][1],0);g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(p.map((v,i)=>i).filter(i=>i<p.length/3));g.computeVertexNormals();b.add(g,red[0],[x,0,z+k*3.001])};gable(1);gable(-1);
    for(const s of[-1,1])b.add(BOX,['#4a1a14','#2e100d'],[x+s*.72,1.95,F+.05],[1.38,2.5,.07]);b.add(BOX,['#4a1a14','#2e100d'],[x,5.25,F+.05],[1.1,1.2,.07])});
  still('roof',b=>{for(const s of[-1,1]){b.add(BOX,'#332721',[x+s*3.69,5.07,z],[3.05,.17,7.5],[0,0,-s*.97]);b.add(BOX,'#3a2d26',[x+s*1.42,6.74,z],[3.12,.17,7.5],[0,0,-s*.36])}});
  // heavy frame, trim, doors, windows, rafters and a hoist beam
  still('timber',b=>{for(const sx of[-1,1])for(const sz of[-1,1])b.beam(BEAM,[x+sx*4,.7,z+sz*3],[x+sx*4,4.35,z+sz*3],.26);for(const q of[-1,1]){const Z=z+q*3.06;b.beam(BEAM,[x-4.1,.82,Z],[x+4.1,.82,Z],.2);b.beam(BEAM,[x-4.1,4.2,Z],[x+4.1,4.2,Z],.22)}for(const q of[-1,1]){b.beam(BEAM,[x+q*4.06,.82,z-3],[x+q*4.06,.82,z+3],.2);b.beam(BEAM,[x+q*4.06,2.5,z-3],[x+q*4.06,2.5,z+3],.14)}
    // boards along the edge of the roof, front and back, and the rafter ends under the eaves
    for(const q of[-1,1])for(const s of[-1,1]){const Z=z+q*3.72;b.beam(BEAM,[x+s*4.5,3.82,Z],[x+s*2.78,6.25,Z],.07,.3,0);b.beam(BEAM,[x+s*2.86,6.17,Z],[x,7.2,Z],.07,.3,0)}for(const s of[-1,1])for(let i=0;i<10;i++){const Z=z-3.5+i*.778;b.beam(BEAM,[x+s*4.44,3.82,Z],[x+s*3.9,4.58,Z],.09,.13)}b.beam(BEAM,[x,7.27,z-3.75],[x,7.27,z+3.75],.16);b.beam(BEAM,[x,6.55,z+2.5],[x,6.55,z+4.6],.18);
    // door frame and braces
    for(const s of[-1,1]){b.beam(BEAM,[x+s*1.52,.7,F+.08],[x+s*1.52,3.35,F+.08],.2);const a=x+s*.06,c=x+s*1.38;b.beam(OLD,[a+s*.03,.8,F+.12],[c,3.1,F+.12],.06,.15,Math.PI/2);for(const y of[.8,1.95,3.12])b.beam(OLD,[a,y,F+.13],[c,y,F+.13],.05,.16);for(const X of[a+s*.06,c-s*.03])b.beam(OLD,[X,.72,F+.125],[X,3.2,F+.125],.14,.05)}b.beam(BEAM,[x-1.75,3.42,F+.1],[x+1.75,3.42,F+.1],.2);
    b.beam(OLD,[x-.55,4.66,F+.1],[x+.55,5.84,F+.1],.05,.13);for(const s of[-1,1]){b.beam(OLD,[x+s*.58,4.6,F+.1],[x+s*.58,5.9,F+.1],.12,.07);b.beam(OLD,[x-.62,5.25+s*.64,F+.11],[x+.62,5.25+s*.64,F+.11],.12,.07)}
    // windows: dark glass set back in a wooden frame
    const pane=(X,Y,Z,w,h,turn)=>{const P=(u,v,d)=>turn?[X+turn*d,Y+v,Z+u]:[X+u,Y+v,Z+d];b.tag(-1,.08);b.add(BOX,GLASS,P(0,0,.015),turn?[.02,h,w]:[w,h,.02]);b.tag();for(const s of[-1,1]){b.beam(OLD,P(s*w/2,-h/2-.08,.06),P(s*w/2,h/2+.08,.06),.11,.11);b.beam(OLD,P(-w/2-.1,s*h/2,.06),P(w/2+.1,s*h/2,.06),.11,.11)}b.beam(OLD,P(0,-h/2,.045),P(0,h/2,.045),.045);b.beam(OLD,P(-w/2,0,.045),P(w/2,0,.045),.045);b.beam(BEAM,P(-w/2-.16,-h/2-.1,.1),P(w/2+.16,-h/2-.1,.1),.09,.2)};
    for(const s of[-1,1]){pane(x+s*2.75,2.35,F,.85,1.05,0);pane(x+s*4,2.3+.9,z-1.4,.8,.8,s);pane(x+s*4,2.3+.9,z+1.4,.8,.8,s)}
    // iron strap hinges, rail and handles
    b.tag(-1,1.55);for(const s of[-1,1]){for(const y of[1.12,2.78])b.add(BOX,IRON,[x+s*1.1,y,F+.165],[.72,.075,.02]);b.add(BOX,IRON,[x+s*.2,1.9,F+.17],[.05,.34,.05])}for(const s of[-1,1])b.add(BOX,IRON,[x+s*.36,5.25,F+.15],[.34,.06,.02]);b.tube(IRON,[[x,6.45,z+4.45],[x,6.2,z+4.45],[x+.08,6.05,z+4.45],[x,5.97,z+4.45]],.022,8,5);b.tag();
    // silo ladder and grain chute frame
    const sx=x+6.4,a=1.75,c=Math.cos(a),d=Math.sin(a);b.tag(-1,1.5);for(const s of[-1,1])b.beam('#4d4f50',[sx+c*1.66-d*s*.2,.5,z+d*1.66+c*s*.2],[sx+c*1.66-d*s*.2,7.5,z+d*1.66+c*s*.2],.04);for(let i=0;i<20;i++){const y=.75+i*.35;b.beam('#53402f',[sx+c*1.66-d*.2,y,z+d*1.66+c*.2],[sx+c*1.66+d*.2,y,z+d*1.66-c*.2],.026)}b.tag()});
  still('metal',b=>{const X=x+6.4;b.add(new THREE.CylinderGeometry(1,1,1,40,8),['#8e989c','#5d666b'],[X,3.7,z],[1.5,7,1.5]);b.add(new THREE.SphereGeometry(1,32,10,0,TAU,0,Math.PI/2),['#7c8589','#5d666b'],[X,7.2,z],[1.56,1.05,1.56]);b.add(new THREE.CylinderGeometry(.2,.26,.3,14),'#5d666b',[X,8.25,z]);for(const y of[1.1,2.5,3.9,5.3,6.7])b.add(new THREE.CylinderGeometry(1,1,1,40),['#5c301c','#48281a'],[X,y,z],[1.535,.05,1.535]);
    // the chute that feeds the barn
    b.beam('#7c8589',[X-1.3,6.3,z+.6],[x+3.7,5,z+.6],.3,.3);b.add(BOX,'#6a7276',[X+.3,1,z+1.62],[.8,.9,.32])});
  still('hay',b=>{for(const[a,c,r]of[[-6.5,4.6,.2],[-8.1,4.2,.9],[-7.2,2.8,2]]){b.add(new THREE.CylinderGeometry(1,1,1,26,4),['#9c803b','#6d5626'],[x+a,.72,z+c],[.75,1.2,.75],[Math.PI/2,0,r]);b.add(ROD,'#7a6230',[x+a,.72,z+c],[.4,1.22,.4],[Math.PI/2,0,r])}for(let i=0;i<60;i++){const X=x-7.3+sr(-1.9,1.9),Z=z+3.9+sr(-1.6,1.6),a=sr(0,6),l=sr(.15,.4);b.tube('#9c803b',[[X,.03,Z],[X+Math.cos(a)*l*.5,sr(.05,.12),Z+Math.sin(a)*l*.5],[X+Math.cos(a)*l,.03,Z+Math.sin(a)*l]],.008,2,3)}});
  const GOURD=new THREE.SphereGeometry(1,40,12);{const P=GOURD.attributes.position;for(let i=0;i<P.count;i++){const X=P.getX(i),Y=P.getY(i),Z=P.getZ(i),q=(.8+.2*Math.sqrt(Math.abs(Math.cos(Math.atan2(Z,X)*5))))*(1-.18*Math.max(0,Math.abs(Y)-.75)*4);P.setXYZ(i,X*q,Y*(1-.2*(1-Math.min(1,Math.hypot(X,Z)*2.2))),Z*q)}GOURD.computeVertexNormals()}
  still('gourd',b=>{for(let i=0;i<16;i++){const a=sr(-20,20),r=sr(.2,.44),w=-FH/2-2.4-sr(0,1.8);b.add(GOURD,i%5===4?['#8f8a72','#5f6248']:['#9e4e1c','#6b3010'],[a,r*.68,w],[r*sr(.95,1.15),r*sr(.66,.85),r],[sr(-.15,.15),sr(0,6),sr(-.2,.2)]);b.tube(['#5d5a35','#3b3a20'],[[a,r*1.25,w],[a+.01,r*1.5,w],[a+.08,r*1.66,w+.04]],u=>.045-.02*u,4,6);if(i%2)b.tube('#3b4a20',[[a+.03,r*1.2,w],[a+r,.1,w+.2],[a+r*2,.05,w-.1],[a+r*2.8,.04,w+.25]],u=>.016-.01*u,9,4)}})}
const mill=(()=>{const x=-19,z=-FH/2-10;still('stone',b=>{b.add(new THREE.CylinderGeometry(1.12,1.95,7,28,6),['#877f72','#756d61'],[x,3.5,z]);b.add(new THREE.CylinderGeometry(1.3,1.18,.28,28),'#6d665b',[x,6.95,z]);b.add(BOX,'#6d665b',[x,.05,z+2.1],[1.5,.18,.8])});
  still('roof',b=>{b.add(new THREE.ConeGeometry(1,1,24,4),'#332721',[x,8.05,z],[1.62,2,1.62])});
  still('timber',b=>{b.add(BOX,['#4a3c2e','#32281f'],[x,1.05,z+1.72],[1,2,.2],[-.1,0,0]);for(const s of[-1,1])b.beam(BEAM,[x+s*.56,0,z+1.95],[x+s*.56,2.15,z+1.74],.16);b.beam(BEAM,[x-.7,2.18,z+1.74],[x+.7,2.18,z+1.74],.2);b.tag(-1,.08);b.add(BOX,GLASS,[x,4.9,z+1.38],[.5,.7,.1]);b.tag();for(const s of[-1,1]){b.beam(OLD,[x+s*.3,4.5,z+1.44],[x+s*.3,5.3,z+1.4],.1);b.beam(OLD,[x-.35,4.9+s*.4,z+1.42],[x+.35,4.9+s*.4,z+1.42],.1)}b.beam(OLD,[x,4.5,z+1.43],[x,5.3,z+1.4],.04);b.beam(BEAM,[x,6.6,z+.6],[x,6.6,z+1.95],.22)});
  // four sails: a lattice of laths with worn canvas on it
  const f=still('timber',b=>{b.add(ROD,BEAM,[0,0,.12],[.3,.34,.3],[Math.PI/2,0,0]);for(let i=0;i<4;i++){const a=i/4*TAU,c=Math.cos(a),d=Math.sin(a),P=(u,v,w=0)=>[c*u-d*v,d*u+c*v,w];b.beam(BEAM,P(.1,0),P(3.85,0),.12);b.beam(OLD,P(1,.82,.03),P(3.8,.82,.03),.05);for(let k=0;k<8;k++)b.beam(OLD,P(1+k*.4,-.06,.03),P(1+k*.4,.86,.03),.035)}});
  const sails=still('canvas',b=>{for(let i=0;i<4;i++){const a=i/4*TAU,g=new THREE.PlaneGeometry(2.75,.78,10,4),P=g.attributes.position;for(let k=0;k<P.count;k++){const u=P.getX(k),v=P.getY(k);P.setZ(k,.08*Math.sin((u+1.4)*3.6)*(.4-Math.abs(v))+.05);if(i===1&&u>.9&&v>.1)P.setY(k,v-.3*(u-.9))}g.computeVertexNormals();b.add(g,['#b5aa94','#94886f'],[Math.cos(a)*2.4-Math.sin(a)*.41,Math.sin(a)*2.4+Math.cos(a)*.41,.05],1,[0,0,a])}});scene.remove(sails);f.add(sails);f.position.set(x,6.6,z+2);return f})();
// a ball pushed in and out by noise, for leafy crowns and stones
const lumpy=(w,h,k,f,sd)=>{const g=new THREE.SphereGeometry(1,w,h),P=g.attributes.position,v=V();for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);const q=1+k*(Math.sin(v.x*f+sd)*Math.cos(v.y*f*1.3+sd*2)+Math.sin(v.z*f*1.1-sd)*.7+Math.cos((v.x+v.z)*f*1.9+sd)*.4);P.setXYZ(i,v.x*q,v.y*q,v.z*q)}g.computeVertexNormals();return g};
// A card carries a piece of the leaf picture. part 0 is the oak spray, lying along +X; part 1 is the weeds, standing up. Both are bent a little, so they never look like paper.
const cardGeo=part=>{const g=part?new THREE.PlaneGeometry(1,1,2,2):new THREE.PlaneGeometry(1,1,2,2),P=g.attributes.position,T=g.attributes.uv;for(let i=0;i<P.count;i++){const u=T.getX(i),v=T.getY(i);if(part)P.setXYZ(i,u-.5,v,.16*v*v+.1*Math.sin(u*3));else P.setXYZ(i,u,.1*Math.sin(u*2.6)-.16*u*u-.14*Math.abs(v-.5)*2,v-.5);T.setXY(i,part*.5+.01+u*.48,.008+v*.984)}g.computeVertexNormals();return g},SPRAY=cardGeo(0),WEED=cardGeo(1);
const withShadow=[],weeds=[];
{// trees grow here: a gnarled trunk, limbs, twigs, and sprays of leaves on the twigs; leaves deep inside the crown are darker
  const X=V(1,0,0),spray=(b,p,dir,size,mid,r,roll)=>{const from=b.n.length,d=Math.min(1,Math.hypot(p[0]-mid[0],(p[1]-mid[1])*1.15,p[2]-mid[2])/r),l=.3+.75*d*d+.1*clamp((p[1]-mid[1])/r,-1,1);b.add(SPRAY,'#'+col('#fff').setRGB(l,l*.99,l*.9).getHexString(),p,size,new THREE.Quaternion().setFromUnitVectors(X,dir).multiply(new THREE.Quaternion().setFromAxisAngle(X,roll)));
    for(let i=from;i<b.n.length;i+=3){const n=V(b.p[i]-mid[0],(b.p[i+1]-mid[1])*1.1+.35*r,b.p[i+2]-mid[2]).normalize();b.n[i]=n.x;b.n[i+1]=n.y;b.n[i+2]=n.z}};
  const tree=(sd,tall,wide,limbs)=>{const was=seed;seed=sd;const b=new Build(),BARK=['#4a3a2a','#2c2118'],tips=[],top=tall*.72,mid=[0,tall*.74,0],R=wide*1.25;b.cards=true;const line=[[0,-.35,0],[sr(-.1,.1),tall*.16,sr(-.1,.1)],[sr(-.16,.16),tall*.34,sr(-.16,.16)],[sr(-.14,.14),tall*.52,sr(-.14,.14)],[sr(-.1,.1),top,sr(-.1,.1)]],trunk=new THREE.CatmullRomCurve3(line.map(p=>V(...p))),r0=.075*tall;
    b.tube(BARK,line,u=>r0*(1-.72*u)+(u<.14?(.14-u)*r0*4:0)+r0*.07*Math.sin(u*31),9,9);for(let i=0;i<4;i++){const a=i/4*TAU+.5;b.tube(BARK,[[Math.cos(a)*r0*.6,.2,Math.sin(a)*r0*.6],[Math.cos(a)*r0*1.8,.02,Math.sin(a)*r0*1.8],[Math.cos(a)*r0*3,-.14,Math.sin(a)*r0*3]],u=>r0*.5*(1-u*.7),3,5)}
    for(let i=0;i<limbs;i++){const u=.42+.56*i/(limbs-1),q=trunk.getPoint(u),a=i*2.4+sr(-.3,.3),l=wide*(1.15-.62*(u-.42)/.56)*sr(.85,1.1),up=.3+.75*(u-.42)/.56,P=k=>[q.x+Math.cos(a+k*.25)*l*k,q.y+l*up*k+Math.sin(k*5+i)*.07,q.z+Math.sin(a+k*.25)*l*k],r=r0*(.5-.28*(u-.42)/.56);b.tube(BARK,[P(0),P(.35),P(.7),P(1)],k=>r*(1-.78*k),4,5);
      for(let j=0;j<4;j++){const k=.42+.19*j,o=P(k),c=a+(j%2?.95:-.95)+sr(-.3,.3),m=l*.42*sr(.8,1.2),e=[o[0]+Math.cos(c)*m,o[1]+m*sr(.05,.75),o[2]+Math.sin(c)*m];b.tube(BARK,[o,[(o[0]+e[0])/2,(o[1]+e[1])/2+.05,(o[2]+e[2])/2],e],k=>r*.36*(1-.7*k),2,3);tips.push([o,e])}tips.push([P(.7),P(1)])}
    b.next();for(const[o,e]of tips)for(let k=0;k<5;k++){const t=.15+.24*k,p=[0,1,2].map(i=>o[i]+(e[i]-o[i])*t),d=V(e[0]-o[0]+sr(-.5,.5),(e[1]-o[1])+sr(-.25,.6),e[2]-o[2]+sr(-.5,.5)).normalize();spray(b,p,d,tall*sr(.2,.29),mid,R,sr(-.9,.9))}seed=was;return b.done()};
  const bush=sd=>{const was=seed;seed=sd;const b=new Build();b.cards=true;for(let i=0;i<5;i++){const a=i*2.4;b.tube(['#4a3a2a','#2c2118'],[[0,-.1,0],[Math.cos(a)*.2,.25,Math.sin(a)*.2],[Math.cos(a)*.45,.55,Math.sin(a)*.45]],u=>.03-.02*u,3,4)}b.next();for(let i=0;i<24;i++){const a=i*2.4,e=.1+1.2*((i*7)%24)/24,r=.34*((i*5)%7)/7,d=V(Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e));spray(b,[d.x*r,.08+d.y*r,d.z*r],d,sr(.5,.74),[0,.12,0],.85,sr(-1,1))}seed=was;return b.done()};
  // weeds: a few crossed cards; they also get the light of the open sky
  const weed=n=>{const b=new Build();b.cards=true;for(let i=0;i<n;i++){const a=i/n*Math.PI+.3,from=b.n.length;b.add(WEED,['#ffffff','#5c5c50'],[Math.cos(a*3)*.12*(i?1:0),-.04,Math.sin(a*3)*.12*(i?1:0)],[1,.95-.12*i,1],[0,a,0]);for(let q=from;q<b.n.length;q+=3){const v=V(b.n[q]*.5,.9,b.n[q+2]*.5).normalize();b.n[q]=v.x;b.n[q+1]=v.y;b.n[q+2]=v.z}}return b.done()};
  const free=(x,z)=>z<-FH/2&&z>-FH/2-17&&(x>-13&&x<13||x<-15&&x>-23),sides=(g,mats,n,spots,shadow)=>{const q=new THREE.Matrix4(),side=[0,1,2,3].map(()=>{const m=new THREE.InstancedMesh(g,mats,n);m.count=0;return m});for(const[x,y,z,k,t,l]of spots){q.compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(sr(-.05,.05),sr(0,TAU),sr(-.05,.05))),V(k,k*t,k));const m=side[(Math.atan2(z,x)/TAU*4+4.5|0)%4];m.setMatrixAt(m.count,q);m.setColorAt(m.count++,col('#fff').setRGB(l*sr(.92,1.18),l,l*sr(.78,1)))}for(const m of side){m.receiveShadow=true;m.computeBoundingSphere();scene.add(m);if(shadow)withShadow.push(m);if(mats===FARM.card){m.max=m.count;weeds.push(m)}}};
  const place=(mats,g,n,near,far,a,b,shadow)=>{const s=[];while(s.length<n){const x=sr(-FW/2-far,FW/2+far),z=sr(-FH/2-far,FH/2+far),d=outside(x,z);if(d<near||d>far||shore(x,z)<1.5||free(x,z))continue;s.push([x,hill(x,z)-.05,z,sr(a,b),sr(.9,1.2),sr(.8,1.15)])}sides(g,mats,n,s,shadow)};
  const both=[FARM.bark,FARM.card];place(both,tree(11,4.4,1.75,7),34,7,52,.95,1.8,true);place(both,tree(77,4.9,1.5,8),30,7,52,.9,1.7,true);place(both,tree(301,3.6,2,6),22,8,52,1,1.7,true);place(both,bush(5),60,2.2,30,.8,1.9);place(both,bush(9),54,2.2,30,.7,1.5);
  // brambles and weeds hug every fence post, and rough meadow runs up to the hills
  {const s=[];for(const[x,z]of fencePosts)for(let i=0;i<3;i++){const X=x+sr(-.55,.55),Z=z+sr(-.3,.3);s.push([X,groundY(X,Z)-.02,Z,sr(.42,.8),sr(.8,1.25),sr(.75,1.15)])}sides(weed(2),FARM.card,s.length,s)}
  place(FARM.card,weed(2),2300,1.2,13,.45,1);place(FARM.card,weed(2),700,10,36,.8,1.5)}
{// the pond: water, stones and reeds on the bank, lily pads
  const g=new THREE.CircleGeometry(1,64).rotateX(-Math.PI/2);const m=new THREE.MeshStandardMaterial({color:'#14221c',roughness:.15,transparent:true,depthWrite:false});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader='varying vec3 vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');s.fragmentShader='varying vec3 vW;uniform float uT,uDetail;'+NOISE+BUMP+MIRROR+s.fragmentShader
    .replace('#include <color_fragment>',`vec2 p=vW.xz,e=(p-vec2(${POND.x.toFixed(2)},${POND.z.toFixed(2)}))/vec2(${POND.a.toFixed(2)},${POND.b.toFixed(2)});float a=atan(e.y,e.x),rim=length(e)/(1.+.13*sin(a*3.+1.)+.07*sin(a*5.)),deep=smoothstep(1.02,.45,rim);
      diffuseColor.rgb=mix(${lin('#3a3220')},${lin('#0d1a17')},deep);diffuseColor.a=smoothstep(1.13,.86,rim)*mix(.6,.96,deep);float h=ripple(p)*.05;`)
    .replace('#include <normal_fragment_maps>','if(uDetail>0.)normal=bump(normal,-vViewPosition,h,faceDirection);').replace('#include <opaque_fragment>','outgoingLight=mirrored(outgoingLight,p,1.,normal,geometryViewDir);\n#include <opaque_fragment>')};
  const water=new THREE.Mesh(g,m);water.scale.set(POND.a*1.35,1,POND.b*1.35);water.position.set(POND.x,0,POND.z);water.receiveShadow=true;water.renderOrder=1;scene.add(water);notMirrored.push(water);
  const edge=(a,q)=>{const k=q*(1+.13*Math.sin(a*3+1)+.07*Math.sin(a*5));return[POND.x+Math.cos(a)*k*POND.a,POND.z+Math.sin(a)*k*POND.b]};
  still('rock',b=>{const R=[1,2].map(q=>lumpy(9,6,.12,2.3,q));for(let i=0;i<26;i++){const[x,z]=edge(sr(0,TAU),sr(1.02,1.2)),r=sr(.1,.34);b.add(R[i%2],['#6b665c','#3f3b34'],[x,hill(x,z)+r*.15,z],[r*sr(1,1.5),r*.7,r],[0,sr(0,6),0])}});
  // sedge in clumps, cattails, lily pads
  const BLADE=(()=>{const g=new THREE.PlaneGeometry(1,1,1,5),P=g.attributes.position;for(let i=0;i<P.count;i++){const u=P.getY(i)+.5;P.setXYZ(i,P.getX(i)*(1-u**2.2)*(.7+.6*u),u*(1-.14*u*u),.34*u*u)}g.computeVertexNormals();return g})();FARM.reed.side=THREE.DoubleSide;
  still('reed',b=>{b.tag(.45);for(let i=0;i<64;i++){const[x,z]=edge(sr(1.5,4.6)+(i%3?0:2.7),sr(.88,1.2)),y=Math.min(0,hill(x,z))-.06;for(let k=0;k<8;k++){const l=sr(.6,1.35);b.add(BLADE,i%4?['#6e733b','#28401a']:['#8c7d4b','#4a4a22'],[x+sr(-.14,.14),y,z+sr(-.14,.14)],[.034,l,l],[0,sr(0,6.28),0])}
    if(i%3===0){const l=sr(1.1,1.7),q=sr(-.12,.12);b.tube(['#6e733b','#3a4a20'],[[x,y,z],[x+q*.4,y+l*.5,z],[x+q,y+l,z+q]],u=>.013-.006*u,4,5);b.add(ROD,['#4a2d18','#35200f'],[x+q*.84,y+l*.84,z+q*.7],[.032,.2,.032],[q*.3,0,-q*.4]);b.add(CONE,'#8c7d4b',[x+q*1.02,y+l*1.02,z+q],[.008,.14,.008])}}
    for(let i=0;i<13;i++){const[x,z]=edge(sr(0,TAU),sr(.25,.78)),r=sr(.16,.36);b.add(new THREE.CircleGeometry(1,18,.3,TAU-.55).rotateX(-Math.PI/2),i%4?['#44562a','#33461f']:['#6a5f30','#4c4420'],[x,.025,z],[r,1,r],[0,sr(0,6),0]);if(i%5===0)for(let k=0;k<7;k++)b.add(LEAF,['#d8cfc4','#a894a0'],[x,.03,z],[.11,.11,.05],[0,k/7*TAU,.7])}},false)}
// pebbles along the fence, and here and there in the field
const pebbles=(()=>{const n=420,m=new THREE.InstancedMesh(lumpy(7,5,.13,2.4,5),paint({kind:'pebble',vertexColors:false,roughness:.85,sss:0,see:false}),n),q=new THREE.Matrix4();for(let i=0;i<n;i++){const e=i%4;let x=sr(-FW/2,FW/2),z=sr(-FH/2,FH/2);if(e<3){const d=sr(-.5,.9)*sr(.3,1);if(sr()<FW/(FW+FH))z=(sr()<.5?-1:1)*(FH/2+d);else x=(sr()<.5?-1:1)*(FW/2+d)}const r=sr(.025,e<3?.12:.06);q.compose(V(x,groundY(x,z)+r*.2,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(sr(-.3,.3),sr(0,6),0)),V(r*sr(1,1.6),r*.75,r));m.setMatrixAt(i,q);const l=sr(.14,.42);m.setColorAt(i,col('#fff').setRGB(l,l*.93,l*.82))}m.receiveShadow=true;m.max=n;m.computeBoundingSphere();scene.add(m);return m})();
/* ---------- grass that sways, bends around you and dies under mold ---------- */
// A tuft of curved blades. Each blade is a strip that gets thinner toward the tip and leans over; tall is 0 at the root and 1 at the tip.
function tuft(blades,seg,wide){const p=[],n=[],h=[],ix=[],T=V(),N=V(),side=V();for(let i=0;i<blades;i++){const a=i/blades*TAU+.4+(i%2)*.5,r=.03+.075*(i%4),tall=.25+.2*((i*3)%5)/4,lean=.11+.15*((i*2)%3)/2,q=a+(i%2?1.1:-.9),w=wide*(.85+.3*((i*7)%4)/3),o=p.length/3;side.set(-Math.sin(q),0,Math.cos(q));
    for(let s=0;s<=seg;s++){const u=s/seg,x=Math.cos(a)*r+Math.cos(q)*lean*u*u,z=Math.sin(a)*r+Math.sin(q)*lean*u*u,y=tall*(u-.16*u*u),k=w*(1-u**1.7);T.set(Math.cos(q)*2*lean*u,tall*(1-.32*u),Math.sin(q)*2*lean*u).normalize();N.crossVectors(T,side).normalize();if(N.y<0)N.negate();
      for(const e of s<seg?[-1,1]:[0]){p.push(x+side.x*k*e,y,z+side.z*k*e);n.push(N.x+side.x*e*.35,N.y,N.z+side.z*e*.35);h.push(u)}
      if(s<seg)ix.push(o+s*2,o+s*2+1,o+s*2+2);if(s<seg-1)ix.push(o+s*2+1,o+s*2+3,o+s*2+2)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('tall',new THREE.Float32BufferAttribute(h,1));g.setIndex(ix);return g}
const TUFT=tuft(10,3,.012),TUFT_MID=tuft(9,2,.017),TUFT_FAR=tuft(9,1,.027),grassParts=[],PER=360;
// a tall stalk with a seed head, for the unkempt look
const STALK=(()=>{const p=[],n=[],h=[],ix=[];for(let s=0;s<3;s++){const a=s*2.2,x=Math.cos(a)*.06,z=Math.sin(a)*.06,t=.62+.12*s,l=.1+.05*s,at=u=>[x+Math.cos(a)*l*u*u,t*u,z+Math.sin(a)*l*u*u],W=[[0,.006],[.45,.005],[.72,.005],[.78,.017],[.88,.014],[1,.001]];for(const q of[0,Math.PI/2]){const o=p.length/3,c=Math.cos(a+q),d=Math.sin(a+q);for(const[u,w]of W){const P=at(u);for(const e of[-1,1]){p.push(P[0]-d*w*e,P[1],P[2]+c*w*e);n.push(c,.35,d);h.push(1.001+u)}}for(let i=0;i<W.length-1;i++)ix.push(o+i*2,o+i*2+1,o+i*2+2,o+i*2+1,o+i*2+3,o+i*2+2)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('tall',new THREE.Float32BufferAttribute(h,1));g.setIndex(ix);return g})();
// High detail uses a shiny material; the lighter one is for slower computers. Both get the same movement and colors.
const grassMat=Base=>{const m=new Base({side:THREE.DoubleSide,...(Base===THREE.MeshStandardMaterial?{roughness:.62}:{})});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader='attribute float tall;uniform sampler2D uState;uniform vec2 uField;uniform float uT,uWind,uBlow;uniform vec3 uHero,uKing;varying vec3 vTint;varying float vTall;'+NOISE+LAND+'\n'+s.vertexShader.replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(mix(vec3(0.,1.,0.),normal,.85));').replace('#include <project_vertex>',`
      float seedy=step(1.0005,tall),tall=seedy>.5?tall-1.001:tall;vec4 wp=instanceMatrix*vec4(transformed,1.);vec2 o=(instanceMatrix*vec4(0.,0.,0.,1.)).xz;vec4 st=texture2D(uState,o/uField+.5);float dead=clamp(st.r+st.g,0.,1.),clump=fbm(o*.42),r=fract(o.x*7.31+o.y*3.77);
      // wilted grass is shorter, twisted and flat; it is also short where water stands
      float hollow=smoothstep(.7,1.15,-basin(o));wp.y*=mix(.66+.8*clump,.34+.2*r,dead)*(1.-.6*st.b)*(1.-.55*hollow)*(1.-.8*st.a);vec2 rel=wp.xz-o;wp.y*=1.-dead*step(.45,r)*.99;float tw=dead*tall*(r-.5)*5.;wp.xz=o+mat2(cos(tw),sin(tw),-sin(tw),cos(tw))*rel*(1.+.5*dead)*(1.-dead*step(.45,r));
      // gusts roll over the field as waves, and every tuft shivers a little by itself
      float gust=fbm(o*.05-vec2(.11,.07)*uBlow);vec2 w=vec2(.8,.6)*(smoothstep(.3,.9,gust)*.17*uWind+.02)+vec2(sin(uT*1.7+o.x*.55+o.y*.3),cos(uT*1.3+o.y*.6))*.035+sin(uT*5.+o.x*3.)*.011*uWind;
      vec2 aw=o-uHero.xz;float d=length(aw);w+=aw/(d+.01)*smoothstep(.95,.2,d)*.22;aw=o-uKing.xz;d=length(aw);w+=aw/(d+.01)*smoothstep(uKing.y+1.6,uKing.y,d)*.3*step(.01,uKing.y);
      wp.xz+=w*tall*tall*1.5*(1.-dead);wp.y-=dot(w,w)*tall*1.6*(1.-dead);wp.y+=groundY(o)-.01;
      // dark at the root, olive in the middle, dry at the tip; some tufts are dead straw
      float t=smoothstep(.25,.75,fbm(o*.16)),straw=max(smoothstep(.82,.9,r+t*.1),seedy);vec3 mid=mix(${lin('#3a5a21')},${lin('#566b2b')},t*.6+r*.4),tip=mix(mid*1.35,${lin('#6e733b')},.35+.65*r*t);
      vTint=mix(${lin('#193013')},mid,smoothstep(0.,.45,tall));vTint=mix(vTint,tip,smoothstep(.45,1.,tall));vTint=mix(vTint,${lin('#8c7d4b')}*(.45+.6*tall),straw*.85);
      vTint=mix(vTint,mix(${lin('#33261a')},${lin('#7d6a45')},r)*(.5+.6*tall),st.r);vTint=mix(vTint,mix(${lin('#331a4d')},${lin('#7a3ea8')},tall),st.g);vTint=mix(vTint,${lin('#1a1613')},st.a);vTint*=1.25*(.32+.68*tall);vTall=tall*(1.-dead*.7)*(1.-st.a);
      vec4 mvPosition=viewMatrix*modelMatrix*wp;gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader='varying vec3 vTint;varying float vTall;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb=vTint;')
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+GLOW('.72*vTall','vec3(1.,.98,.42)','diffuseColor.rgb'))};return m};
const GRASS={rich:grassMat(THREE.MeshStandardMaterial),light:grassMat(THREE.MeshLambertMaterial)};
{const q=new THREE.Matrix4(),nx=12,ny=9,per=PER;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=new THREE.InstancedMesh(TUFT,GRASS.light,per);for(let a=0;a<per;a++){const s=rnd(.8,1.35);q.compose(V(-FW/2+(i+Math.random())*FW/nx,0,-FH/2+(j+Math.random())*FH/ny),new THREE.Quaternion().setFromAxisAngle(UP,rnd(TAU)),V(s,s*rnd(.85,1.15),s));k.setMatrixAt(a,q)}
    k.at=[-FW/2+(i+.5)*FW/nx,-FH/2+(j+.5)*FH/ny];k.receiveShadow=true;k.computeBoundingSphere();scene.add(k);grassParts.push(k);notMirrored.push(k)}}
// seed stalks stand in loose groups; they are thinned out and dressed like the grass
const stalks=[];{const q=new THREE.Matrix4(),nx=4,ny=3,per=110;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=new THREE.InstancedMesh(STALK,GRASS.light,per);let x=0,z=0;for(let a=0;a<per;a++){if(a%7===0){x=(i+Math.random())*FW/nx-FW/2;z=(j+Math.random())*FH/ny-FH/2}const s=rnd(.7,1.25);q.compose(V(clamp(x+rnd(-.7,.7),-FW/2,FW/2),0,clamp(z+rnd(-.7,.7),-FH/2,FH/2)),new THREE.Quaternion().setFromAxisAngle(UP,rnd(TAU)),V(s,s,s));k.setMatrixAt(a,q)}k.max=per;k.computeBoundingSphere();scene.add(k);stalks.push(k);notMirrored.push(k)}}

/* ---------- many small copies of one shape ---------- */
const M4=new THREE.Matrix4(),QU=new THREE.Quaternion(),PO=V(),SC=V(),CO=col('#fff'),ZERO=new THREE.Quaternion(),EU=new THREE.Euler();
function swarm(g,mat,max,shadow){const m=new THREE.InstancedMesh(g,mat,max);m.frustumCulled=false;m.castShadow=!!shadow;m.count=0;m.setColorAt(0,CO);scene.add(m);
  return{m,start(){m.count=0},put(x,y,z,s,c,q=ZERO,sy=s,sz=s){if(m.count>=max)return;M4.compose(PO.set(x,y,z),q,SC.set(s,sy,sz));m.setMatrixAt(m.count,M4);m.setColorAt(m.count,CO.set(c||'#fff'));m.count++},end(){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}}}
const plain=x=>new THREE.MeshLambertMaterial(x),hot=[],glow=({heat=1,...x}={})=>{const m=new THREE.MeshBasicMaterial({toneMapped:false,...x});if(heat!==1)hot.push([m,m.color.clone(),heat]);return m};
const FLAME=new THREE.LatheGeometry([[.001,0],[.32,.08],[.42,.28],[.33,.55],[.14,.85],[.001,1.1]].map(p=>new THREE.Vector2(...p)),14);
{const P=FLAME.attributes.position,c=[],a=col('#ffe45a'),b=col('#ff3d0a'),q=col('#fff');for(let i=0;i<P.count;i++){q.copy(a).lerp(b,clamp(P.getY(i)/.85,0,1));c.push(q.r,q.g,q.b)}FLAME.setAttribute('color',new THREE.Float32BufferAttribute(c,3))}
const FLOWER=(()=>{const b=new Build(),p=[],n=[],ix=[];for(let i=0;i<5;i++){const a=i/5*TAU,o=p.length/3;for(const[r,d,y]of[[.018,0,.012],[.07,-.5,.052],[.074,0,.034],[.07,.5,.052],[.118,-.3,.05],[.122,.3,.05],[.146,0,.022]])p.push(Math.cos(a+d)*r,y,Math.sin(a+d)*r),n.push(Math.cos(a)*-.25,1,Math.sin(a)*-.25);for(const[u,v,w]of[[0,2,1],[0,3,2],[1,2,4],[2,3,5],[2,5,4],[4,5,6]])ix.push(o+u,o+v,o+w)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setIndex(ix);b.tag(.6);b.add(g,'#ffffff');b.tag();b.add(new THREE.SphereGeometry(1,6,3),'#8a6a1c',[0,.028,0],[.036,.026,.036]);b.tube(['#4a6128','#28461c'],[[0,.01,0],[0,-.2,0]],.007,1,3);return b.done()})();
// clover: three round leaves on each stem
const CLOVER=(()=>{const b=new Build();b.tag(.5);for(let i=0;i<5;i++){const a=i*2.4,r=.035+.03*(i%3),x=Math.cos(a)*r*2,z=Math.sin(a)*r*2,y=.07+.02*(i%3);b.tube('#32501e',[[x*.4,0,z*.4],[x,y,z]],.005,1,3);for(let k=0;k<3;k++){const q=a+k/3*TAU,c=Math.cos(q),s=Math.sin(q),l=.034,g=new THREE.BufferGeometry(),P=[[0,0,0],[.5,.12,.42],[1,.05,.3],[.86,-.02,0],[1,.05,-.3],[.5,.12,-.42]];g.setAttribute('position',new THREE.Float32BufferAttribute(P.flatMap(([u,h,v])=>[(u*c-v*s)*l,h*l,(u*s+v*c)*l]),3));g.setAttribute('normal',new THREE.Float32BufferAttribute(P.flatMap(()=>[0,1,0]),3));g.setIndex([0,2,1,0,3,2,0,4,3,0,5,4]);b.add(g,k?'#3b5c24':'#4a6a2c',[x,y,z])}}return b.done()})();
// what mold grows: a cluster of stalks with caps, shelves and glowing tips
const FRUIT=(()=>{const b=new Build(),CAP=new THREE.SphereGeometry(1,8,4),DOT=new THREE.SphereGeometry(1,4,2);for(let i=0;i<5;i++){const a=i*2.4,r=i?.09+.05*(i%2):0,y=[.46,.3,.36,.22,.27][i],x=Math.cos(a)*r,z=Math.sin(a)*r,w=[.115,.08,.09,.07,.075][i];b.tube(['#b8a3b4','#4a3050'],[[x*.5,-.02,z*.5],[x*.8,y*.5,z],[x,y,z]],u=>.034-.012*u,2,5);b.add(CAP,['#7a3ea8','#331a4d'],[x,y,z],[w,w*.62,w]);b.add(DOT,'#ffd9ff',[x+w*.35,y+w*.42,z],w*.24);b.add(DOT,'#ffd9ff',[x-w*.3,y+w*.5,z+w*.2],w*.18)}for(let i=0;i<4;i++){const a=i*1.7+.6;b.add(DOT,['#5b2f80','#26133a'],[Math.cos(a)*.17,.05,Math.sin(a)*.17],[.11,.07,.11])}return b.done()})();
const soft=x=>{const m=plain({transparent:true,depthWrite:false,...x});m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=pow(saturate(dot(normalize(vNormal),geometryViewDir)),1.7);\n#include <opaque_fragment>')};return m};
const sw={blob:swarm(LOW,paint({kind:'velvet',vertexColors:false,roughness:.45,sss:.4,tint:'#e79aff'}),520),bit:swarm(LOW,plain(),420),leaf:swarm(LEAF,paint({kind:'none',vertexColors:false,side:THREE.DoubleSide,roughness:.6,sss:.5,see:false}),420),pea:swarm(LOW,paint({kind:'none',vertexColors:false,roughness:.25,sss:.55,emissive:'#4d7a14',emissiveIntensity:.5}),160),needle:swarm(CONE,plain({emissive:'#5a7a4a'}),160),ball:swarm(BALL,glow({heat:2.2}),120),halo:swarm(BALL,glow({transparent:true,opacity:.3,depthWrite:false}),160),
  fire:swarm(FLAME,(()=>{const m=glow({vertexColors:true,heat:2.1});m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader='uniform float uT;varying vec3 vF,vFN;varying float vId;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat up=position.y/1.1,id=instanceMatrix[3].x*3.1+instanceMatrix[3].z*1.7;transformed.xz*=.72+.4*sin(id*3.)*up;transformed.x+=sin(up*5.-uT*9.+id)*.2*up*up;transformed.z+=cos(up*6.-uT*8.+id*2.)*.2*up*up;transformed.y*=1.25;vF=position;vFN=normalize(normalMatrix*normal);vId=id;');
      // torn tongues: the edge and the tip break up into the dark
      s.fragmentShader='uniform float uT;varying vec3 vF,vFN;varying float vId;'+NOISE+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat u=vF.y/1.1,q=abs(vFN.z),n=fbm(vec2(atan(vF.z,vF.x)*.55+vId,u*1.1-uT*1.5));float e=q*1.15+n*1.5-1.02-u*.62;if(e<0.)discard;diffuseColor.rgb=mix(vec3(.5,.06,.01),diffuseColor.rgb,smoothstep(0.,.38,e))*mix(.35,1.,smoothstep(0.,.5,e));')};m.customProgramCacheKey=()=>'fire';return m})(),260),smoke:swarm(BALL,soft({opacity:.5}),160),fume:swarm(BALL,soft({opacity:.62}),150),petal:swarm(FLOWER,paint({kind:'none',side:THREE.DoubleSide,roughness:.6,sss:.45,tint:'#fff0c8',see:false}),1300),clover:swarm(CLOVER,paint({kind:'none',side:THREE.DoubleSide,roughness:.55,sss:.5,see:false}),520),clod:swarm(lumpy(6,4,.2,2.6,2),paint({kind:'pebble',vertexColors:false,roughness:.95,sss:0,see:false}),620),fruit:swarm(FRUIT,paint({kind:'spore',roughness:.42,sss:.5,tint:'#ff9af0',move:'transformed*=1.+.07*sin(uT*2.6+vPhase)*smoothstep(0.,.3,position.y);transformed.x+=sin(uT*1.4+vPhase)*.05*position.y;'}),190),star:swarm(LOW,glow({heat:1.8}),60),root:swarm(new THREE.CylinderGeometry(1,1,1,5,1),paint({kind:'bark',vertexColors:false,roughness:.7,sss:0,see:false,emissive:'#1fae5a',emissiveIntensity:.5}),260),pulse:swarm(LOW,glow({heat:2.2}),60)};
for(const k of['clover','petal','clod','bit','leaf'])notMirrored.push(sw[k].m);notMirrored.push(pebbles); // too small to see in a puddle, and slow to draw twice
const SLOW=['petal','clover','clod']; // these only change when the ground does
const clovers=[];for(let i=0;i<44;i++){const x=rnd(60,W-60),y=rnd(60,H-60);for(let k=0;k<11;k++)clovers.push([x+rnd(-44,44),y+rnd(-44,44),rnd(.9,1.7),rnd(TAU)])}
let lots=1,flowerT=0;const scatter=k=>{lots=k;pebbles.count=pebbles.max*k|0;for(const m of weeds)m.count=m.max*Math.min(1,k*1.3)|0;flowerT=0};
const decor=[];for(let i=0;i<260;i++)decor.push([rnd(W),rnd(H),['#d4cfc2','#c9ae52','#b07a8e'][i%3],rnd(.8,1.2)]);
const FLO=['#d4cfc2','#c9ae52','#b07a8e','#8f86a8'];
function flowers(){const s=sw.petal;s.start();const one=(x,y,c,k)=>{const X=PX(x),Z=PZ(y),h=.24+groundY(X,Z);s.put(X,h,Z,k*.62,c,QU.setFromAxisAngle(UP,x))};
  for(const[x,y,c,k]of decor)if(G.tile[o.at(x,y)]===0)one(x,y,c,k);for(let i=0;i<G.tile.length&&s.m.count<1290;i++)if(G.bloom[i]&&G.tile[i]===0)one((i%CX+.5)*40+Math.sin(i*12.9)*13,((i/CX|0)+.5)*40+Math.sin(i*78.2)*13,FLO[G.bloom[i]-1],1.45);s.end();
  const c=sw.clover;c.start();for(let i=0;i<clovers.length*lots;i++){const[x,y,k,a]=clovers[i],q=o.at(x,y);if(q>=0&&G.tile[q]===0)c.put(PX(x),groundY(PX(x),PZ(y)),PZ(y),k,i%5?'#ffffff':'#d8e0b8',QU.setFromAxisAngle(UP,a))}c.end();
  const d=sw.clod;d.start();for(let i=0;i<G.tile.length;i++)if(G.tile[i]===2)for(let k=0;k<3*lots;k++){const u=Math.sin(i*7.3+k*51.7)*.48,v=Math.cos(i*3.1+k*23.9)*.48,r=.035+.055*((i*3+k*5)%7)/6;const x=PX((i%CX+.5+u)*40),z=PZ(((i/CX|0)+.5+v)*40);d.put(x,groundY(x,z)+r*.25,z,r*1.3,k%2?'#4a3626':'#33241a',QU.setFromAxisAngle(UP,i+k),r*.75,r)}d.end()}

/* ---------- the plants: in the farmer's hands, in the basket and as turrets ---------- */
const PEEL=['#647a36','#2f4a1e'],STEM=['#5f6b35','#353f1f'],HUSK=['#a8955f','#5f6634'],BRIAR=['#4a4630','#241f16'],SPINE='#4d6b48',RX=V(1,0,0);
const dv0=V(),needle=(b,c,p,n,l,w)=>lite&&lite++%3?b:b.add(HAIRPIN,c,p,[w,l,w],new THREE.Quaternion().setFromUnitVectors(UP,n));
// every head points along +X and is about one meter long; the shot leaves at its front end
const HEADS={
  // a pitcher plant: a ribbed, fibrous tube with a dark throat, curled sepals, and an open seed pod behind the chamber
  pea(b){b.add(pod([[0,-.37],[.15,-.35],[.27,-.2],[.315,-.02],[.275,.14],[.18,.26],[.135,.36],[.15,.46],[.2,.54],[.215,.56]],36,13,.045),(x,y,z)=>x>.5?mixc('#6b2f2a','#8a7a3a',(x-.5)*9):mixc('#3a5222','#7d8f45',.35+(y+.1)*1.3+(blot(x,y,z,11)-.5)*.9));
    b.add(pod([[.212,.562],[.17,.545],[.118,.45],[.1,.3],[.001,.22]],24),(x)=>mixc('#0c0705','#4a1f1c',(x-.3)*3.4));for(let i=0;i<16;i++){const a=i/16*TAU;b.tube(['#8a5a3a','#5a2f26'],[[.545,Math.cos(a)*.2,Math.sin(a)*.2],[.585,Math.cos(a)*.222,Math.sin(a)*.222],[.6,Math.cos(a)*.25,Math.sin(a)*.25]],u=>.012-.008*u,3,4)}
    for(let i=0;i<6;i++)b.around(SERRATE,['#6b7d3a','#2c4219'],-.3,.1,i/6*TAU+.3,.62+.1*(i%2),[.46,.5,.26]);
    for(const s of[-1,1])b.leaf(['#70823f','#33491d'],[-.22,.06,s*.07],.95,.34,[s*1.15,Math.PI+s*.1,.34]);b.tag(.6,.12);for(let i=0;i<5;i++){const q=.1-.011*i;b.ball(['#b3bd78','#6f8440'],[-.36-.135*i,.15+.066*i,0],q);b.tag(-1,.04);b.add(TINY,'#e6efe0',[-.36-.135*i+q*.5,.15+.066*i+q*.72,q*.35],q*.13);b.tag(.6,.12)}b.tag();
    b.tube(STEM,[[-.9,.44,0],[-1.02,.54,.02],[-.98,.66,.07],[-.9,.64,.1]],u=>.028-.018*u,8,6)},
  // an heirloom cob in its husk, feeding three scorched reeds
  corn(b){b.ball(['#9a7630','#6b4c1c'],[.0,0,0],[.47,.235,.235]);const K=['#b8923a','#a67a2a','#c4a04e','#94682a','#7a3f22','#bb9a48'];for(let i=0;i<11;i++){const x=-.3+i*.066,r=.237*Math.sqrt(1-(x/.485)**2);for(let j=0;j<13;j++){const a=j/13*TAU;b.tag(.3,.3);b.add(TINY,K[(i*5+j*7+(i*j)%3)%6],[x,Math.cos(a)*r,Math.sin(a)*r],[.037,.038,.054],[a,0,0])}}b.tag();
    for(let i=0;i<3;i++){const a=i/3*TAU,y=Math.cos(a)*.085,z=Math.sin(a)*.085;b.add(pod([[.06,.3],[.062,.42],[.07,.45],[.058,.48],[.056,.6],[.064,.63],[.05,.64]],12),(x)=>mixc('#6e5a34','#0f0b08',(x-.42)*5),[0,y,z]);b.ball('#050302',[.625,y,z],[.02,.045,.045])}b.tube('#8a7448',[[.5,.15,0],[.5,0,.15],[.5,-.15,0],[.5,0,-.15],[.5,.15,0]],.017,20,5);
    for(let i=0;i<9;i++)b.around(SERRATE,i%2?HUSK:['#8a8a4a','#43521f'],-.1-.03*(i%3),.2,i/9*TAU,Math.PI-.42-.22*(i%3),[.62+.12*(i%3),.55,.24]);for(let i=0;i<5;i++)b.around(LEAF,['#98904f','#5f6634'],-.34,.12,i/5*TAU+.3,.22,[.36,.3,.22]);
    for(let i=0;i<14;i++){const a=i*2.4;b.tube('#6b4a24',[[-.42,Math.cos(a)*.03,Math.sin(a)*.03],[-.6,Math.cos(a)*.07+.05,Math.sin(a)*.08],[-.72-.02*(i%4),Math.cos(a)*.12-.02,Math.sin(a)*.15]],.006,4,3)}},
  // a barrel cactus: deep ribs, woolly areoles with spines on every ridge, and a dried desert bloom
  cactus(b){const n=13;b.add(pod([[0,-.42],[.14,-.4],[.27,-.27],[.325,-.03],[.3,.18],[.2,.34],[.13,.41]],78,n*2,.1),(x,y,z)=>{const k=Math.abs(Math.cos(Math.atan2(z,y)*n));return mixc('#1c2b1b','#5d7350',k*k*.95+(blot(x,y,z,9)-.5)*.3)});b.add(pod([[.13,.41],[.15,.45],[.12,.46],[.09,.38],[.001,.34]],20),(x)=>mixc('#0a0d08','#4a5235',(x-.36)*10));
    for(let j=0;j<n*2;j+=1)for(let i=0;i<4;i++){const a=j/(n*2)*TAU,x=-.27+i*.17+(j%2)*.05,r=.335*Math.sqrt(Math.max(.05,1-((x+.01)/.46)**2))*1.06;if(x>.34)continue;const N=V(x*.5,Math.cos(a),Math.sin(a)).normalize(),P=[x,Math.cos(a)*r,Math.sin(a)*r];b.add(TINY,'#b5a98c',P,.019);for(let k=0;k<3;k++){const q=k*2.1+j;dv0.copy(N).add(V(Math.cos(q)*.75,Math.sin(q)*.5*-Math.sin(a),Math.sin(q)*.5*Math.cos(a))).normalize();needle(b,['#4a2f1c','#c9bb96'],[P[0]+dv0.x*.05,P[1]+dv0.y*.05,P[2]+dv0.z*.05],dv0,.13,.007)}}
    for(let i=0;i<13;i++){const a=i*2.4,t=.3+.5*(i%3)/2;b.tag(.5,.8);b.add(PETAL,i%3?['#7a2a1f','#a3652b']:['#b07a35','#5a1f1a'],[-.13,.33,0],[.2,.24,.075],new THREE.Quaternion().setFromAxisAngle(UP,a).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,t+.3))))}b.tag();for(let i=0;i<9;i++){const a=i*2.4;b.add(TINY,'#b8923a',[-.13+Math.cos(a)*.03,.4,Math.sin(a)*.03],[.012,.03,.012])}},
  // a seed head with its seeds in a spiral, ragged ochre petals, and pollen that glows in the middle
  sun(b){for(const[n,r,l,x,t]of[[17,.25,.34,0,1.45],[17,.25,.3,-.035,1.7],[13,.24,.24,.03,1.22]])for(let i=0;i<n;i++){const a=(i+(x?.5:0)*(x>0?.6:1))/n*TAU+Math.sin(i*5)*.05,q=l*(1+.14*Math.sin(i*3.7+x*90));b.tag(.55,.7);b.around(PETAL,i%5===0?['#7a5420','#a8741f']:['#a8741f','#c9952e'],x,r,a,t+.12*Math.sin(i*2.3),[q,.4,.115])}b.tag();
    b.add(sculpt([[1,0,0,-.35,.6]]),['#2e1d10','#1c110a'],[.0,0,0],[.12,.29,.29]);const N=lite?40:150;for(let i=0;i<N;i++){const r=.275*Math.sqrt((i+.5)/N),a=i*2.39996;if(r<.07)continue;b.add(TINY,r>.21?(i%2?'#8a6224':'#a87a2c'):i%3?'#3a2413':'#57391c',[.088-.6*r*r*.25+.025*Math.sin(Math.min(1,r/.12)*1.57),Math.cos(a)*r,Math.sin(a)*r],[.03,.0125,.0125],[a,0,0])}
    b.tag(-2,.4);for(let i=0;i<12;i++){const r=.06*Math.sqrt((i+.5)/12),a=i*2.4;b.add(TINY,i%3?'#d98a1f':'#ffb83d',[.105,Math.cos(a)*r,Math.sin(a)*r],[.022,.013,.013])}b.tag();b.ball(['#56652f','#2f4a1e'],[-.09,0,0],[.09,.2,.2]);for(let i=0;i<11;i++)b.around(SERRATE,PEEL,-.09,.1,i/11*TAU,1.75,[.27,.3,.13])},
  // a mottled heirloom melon with a hollowed mouth
  melon(b){b.add(pod([[0,-.45],[.15,-.43],[.31,-.27],[.375,-.02],[.34,.2],[.24,.36],[.185,.41]],60,11,.05),(x,y,z)=>{const a=Math.atan2(z,y),s=Math.sin(a*11+Math.sin(x*13+a*3)*.9),k=blot(x,y,z,17);return mixc(s>.1?'#16281a':'#5f7350',s>.1?'#2c4228':'#8a9468',k)});b.add(pod([[.185,.41],[.19,.44],[.15,.445],[.12,.36],[.001,.28]],26),(x)=>mixc('#1c0706','#8f9468',(x-.4)*26));b.add(pod([[.152,.437],[.118,.36],[.001,.3]],22),(x)=>mixc('#260807','#8a2f2a',(x-.3)*6),[-.004,0,0],[1,.96,.96]);
    b.tube(STEM,[[-.42,.04,0],[-.55,.13,0],[-.6,.3,.05],[-.52,.4,.1]],u=>.042-.016*u+.005*Math.sin(u*30),9,7);for(const s of[-1,1]){const p=[];for(let i=0;i<=16;i++){const u=i/16;p.push([-.48+.1*Math.sin(u*3)+Math.cos(u*17)*.045*u,.2+u*.26+Math.sin(u*17)*.045*u,s*(.06+u*.3)])}b.tube(['#6b7d3a','#3f5224'],p,u=>.011-.007*u,30,4)}
    b.tag(.5);b.add(BROAD,PEEL,[-.42,.16,.04],[.56,.6,.6],[.55,Math.PI-.7,.42]);b.add(BROAD,PEEL,[-.42,.14,-.04],[.5,.6,.56],[-.55,Math.PI+.75,.36]);b.add(BROAD,['#7d8040','#3f5224'],[-.44,.22,0],[.4,.5,.42],[0,Math.PI,.95]);b.tag()},
  // a coiled briar with hooked thorns
  vine(b){const line=[[-.1,-.3,.03],[.18,-.29,-.03],[.35,-.04,.03],[.2,.26,-.02],[-.12,.3,.04],[-.3,.08,-.04],[-.16,-.14,.05],[.06,-.1,0],[.2,.02,.03],[.42,.03,0],[.6,-.02,-.04]],c=new THREE.CatmullRomCurve3(line.map(p=>V(...p)));b.tube(BRIAR,line,u=>.092-.07*u+.009*Math.sin(u*75),64,9);b.tube(['#5a6b35','#2f3f1e'],line.map(([x,y,z],i)=>[x*1.06+.03*Math.sin(i*2),y*1.06,z+.075*Math.cos(i*2.3)]),u=>.026-.016*u,50,5);
    for(let i=0;i<34;i++){const u=.02+i/36,p=c.getPointAt(Math.min(.97,u)),a=i*2.4,n=V(p.x-.03,p.y,0).normalize().multiplyScalar(Math.cos(a)).add(V(0,0,Math.sin(a))).add(c.getTangentAt(Math.min(.97,u)).multiplyScalar(.5)).normalize(),r=.092-.07*u;b.tag(-1,1.38);needle(b,['#a3ad8f',SPINE],[p.x+n.x*(r+.035),p.y+n.y*(r+.035),p.z+n.z*(r+.035)],n,.13-.06*u,.02-.01*u)}b.tag();
    b.tag(.45);for(const[x,y,z,r,t]of[[-.28,.22,0,2.4,.4],[-.08,.36,.02,1.7,-.5],[-.34,-.02,0,3.1,.6],[.14,.34,0,1.1,-.3],[.3,-.24,0,-.9,.5],[-.2,-.3,0,-2.2,-.5]])b.add(SERRATE,PEEL,[x,y,z],[.32,.34,.17],[t,0,r]);b.tag()},
  // a wrinkled old pepper whose tip smolders
  chili(b){const g=taper([[.44,-.07,0],[.24,.01,0],[0,.035,0],[-.22,.1,0],[-.42,.26,0],[-.5,.46,0]],u=>(u<.12?.13+u*1.15:.27*(1-((u-.12)/.88)**1.7)+.008),44,30);b.add(warp(g,v=>{const k=1+.045*Math.sin(v.x*26+Math.sin(v.z*18)*1.5)+.05*Math.sin(Math.atan2(v.z,v.y-.05)*5+v.x*7);v.z*=k;v.y=(v.y-.05)*k+.05}),(x,y,z)=>x>.37?mixc('#2b0907','#0c0605',(x-.37)*14):mixc('#330807','#7d1a14',.35+y*1.1+(blot(x,y,z,8)-.5)*.9));
    b.ball(['#1a0c08','#0a0504'],[.43,-.07,0],[.06,.135,.135]);b.tag(-2,.5);b.ball('#ff4a0c',[.455,-.073,0],[.045,.1,.1]);b.tag();for(let i=0;i<19;i++){const r=.108*Math.sqrt((i+.5)/19),a=i*2.4;b.low('#120806',[.492-r*r*1.9,-.073+Math.cos(a)*r,Math.sin(a)*r],[.018,.021,.023],[a,0,0])}
    for(let i=0;i<6;i++)b.add(SERRATE,['#5f6330','#33391a'],[.06,.27,0],[.25,.5,.15],[0,i/6*TAU,-.42]);b.tube(['#6b6636','#3f3a1f'],[[.06,.25,0],[.07,.4,0],[0,.52,.01],[-.05,.56,.02]],u=>.046-.01*u+.006*Math.sin(u*24),9,8)}};
const PINS={coffee(b){b.ball(['#4a2c18','#26140a'],[0,0,0],[.15,.1,.11]);b.tube('#140a05',[[-.14,.04,.01],[-.05,.1,-.02],[.05,.1,.02],[.14,.04,0]],.012,10,5)},mint(b){for(let i=0;i<7;i++)b.add(SERRATE,['#a8c4c0','#4f7a78'],[0,.02*(i%2),0],[.23,.25,.13],[0,i*2.4,.35+.1*(i%3)]);for(let i=0;i<6;i++){const a=i*2.4;b.tag(-1,.1);needle(b,'#dbeef2',[Math.cos(a)*.07,.08,Math.sin(a)*.07],V(Math.cos(a),1.4,Math.sin(a)).normalize(),.1,.012)}b.tag()},
  nettle(b){for(const[l,r,y]of[[.34,0,0],[.28,2.2,-.02],[.28,4.1,-.02]])b.add(SERRATE,['#5f7a35','#28401a'],[-.05,y,0],[l,l,.2],[0,r,.25]);for(let i=0;i<12;i++){const a=i*2.4;needle(b,'#c9c2a0',[Math.cos(a)*.1,.06,Math.sin(a)*.1],V(Math.cos(a)*.5,1,Math.sin(a)*.5).normalize(),.07,.006)}},honey(b){for(let k=0;k<3;k++){const q=k*2.1;b.tube(['#c9a552','#a8743a'],[[0,0,0],[.07*Math.cos(q),.06,.07*Math.sin(q)],[.17*Math.cos(q),.09,.17*Math.sin(q)]],u=>.012+.03*u*u,7,8);for(let i=0;i<4;i++)b.add(PETAL,'#d6c08a',[.16*Math.cos(q),.09,.16*Math.sin(q)],[.1,.1,.04],[i*1.57,-q,.5])}for(let i=0;i<3;i++)b.leaf(PEEL,[0,-.02,0],.16,.1,[0,i*2.1+1,.1])}};
// what a graft adds to the head it grows on: embers, golden petals, ice or thorns
const ICY=paint({kind:'wax',roughness:.14,sss:.5,tint:'#bcd8e0',emissive:'#1f5f80',emissiveIntensity:.3}),EMBER=paint({kind:'bark',roughness:.7,sss:.1,tint:'#ff9a4a',emissive:'#ff3d08',emissiveIntensity:.35});
const SCIONS={
  popcorn:[EMBER,b=>{for(let i=0;i<17;i++){const x=-.26+(i%6)*.1,a=i*2.4,r=.255*Math.sqrt(Math.max(.1,1-(x/.5)**2));b.tag(i%3?0:-2,.5);b.low(i%3?['#3a2012','#1a0e08']:'#ff6a1f',[x,Math.cos(a)*r,Math.sin(a)*r],[.05,.042,.06])}b.tag(-2,.5);for(let i=0;i<5;i++)b.add(FLAME,['#ffb340','#ff4a12'],[-.2+i*.1,.2+.04*Math.sin(i*2),(i%2-.5)*.14],[.07,.19,.07],[0,0,.35]);b.tag()}],
  solar:[madeOf('head-sun'),b=>{for(let i=0;i<13;i++)b.around(PETAL,['#a8741f','#d9a32e'],.3,.07,i/13*TAU,1.1+.15*(i%2),[.3,.35,.11]);b.ball(['#3a2413','#1c110a'],[.32,0,0],[.06,.1,.1]);b.tag(-2,.4);for(let i=0;i<9;i++){const a=i*2.4,r=.06*Math.sqrt(i/9);b.add(TINY,'#ffb83d',[.38,Math.cos(a)*r,Math.sin(a)*r],.014)}b.tag()}],
  cryo:[ICY,b=>{for(let i=0;i<22;i++){const a=i*2.4,x=-.3+(i%5)*.13,r=.355*Math.sqrt(Math.max(.1,1-(x/.47)**2)),n=V(x*.8,Math.cos(a)+.2,Math.sin(a)).normalize();b.add(new THREE.ConeGeometry(1,1,6),['#e6f3f5','#6f9fb0'],[x+n.x*.06,Math.cos(a)*r+n.y*.06,Math.sin(a)*r+n.z*.06],[.035+.012*(i%2),.16+.09*(i%3),.035+.012*(i%2)],new THREE.Quaternion().setFromUnitVectors(UP,n))}}],
  thornpea:[madeOf('head-cactus'),b=>{for(let i=0;i<38;i++){const a=i*2.4,x=-.26+(i%6)*.095,r=.3*Math.sqrt(Math.max(.1,1-((x+.02)/.36)**2)),n=V(x*1.2,Math.cos(a),Math.sin(a)).normalize();b.add(TINY,'#b5a98c',[x,Math.cos(a)*r,Math.sin(a)*r],.02);needle(b,['#4a2f1c','#c9bb96'],[x+n.x*.06,Math.cos(a)*(r+.07),Math.sin(a)*(r+.07)],n,.2,.014)}for(let i=0;i<9;i++){const a=i*2.4;b.tag(.5,.8);b.add(PETAL,['#7a2a1f','#a3652b'],[-.16,.3,0],[.15,.2,.06],[0,a,.6])}b.tag()}]};
// a plant's head with its attachment, its graft and its muzzle flash
function plantHead(id){
  const head=group([0,0,0],part('head-'+id,HEADS[id])),pin=group([-.1,.34,.42]);head.add(pin);const muzzle=new THREE.Mesh(BALL,glow({color:'#fff7b0',transparent:true,heat:2.6}));muzzle.userData.own=true;muzzle.position.set(.62,0,0);head.add(muzzle);let att='',gr='',scion=null;
  return{head,grafted(g){if(g!==gr){gr=g;if(scion)head.remove(scion);scion=g?part('scion-'+g,SCIONS[g][1],[0,0,0],SCIONS[g][0]):null;if(scion){scion.userData.own=true;head.add(scion)}}},pinned(a){if(a!==att){att=a;pin.clear();if(a)pin.add(part('pin-'+a,PINS[a]))}},
    tick(t,kick){pin.position.y=.34+Math.sin(t*3)*.03;pin.rotation.y=t*1.4;muzzle.scale.setScalar(.001+(id==='vine'?0:kick**2*.17));if(id==='corn'&&kick>.05)head.children[0].rotation.x+=.5}}}
function plantModel(id){
  const q=plantHead(id),head=q.head,root=group([0,0,0],head,part('mound',b=>{b.add(sculpt([],30,14,v=>{v.multiplyScalar(1+.07*Math.sin(v.x*7)*Math.cos(v.z*6)+.05*Math.sin(v.z*13+v.x*9))}),['#4a3524','#261a10'],[0,0,0],[.5,.2,.5]);for(let i=0;i<22;i++){const a=i*2.4,r=.2+.34*((i*5)%7)/7;b.low(i%2?'#3a2a1c':'#54402c',[Math.cos(a)*r,.17-r*.3,Math.sin(a)*r],[.05+.03*(i%3),.04,.05])}for(let i=0;i<5;i++){const a=i*1.3;b.tube(BRIAR,[[0,.24,0],[Math.cos(a)*.2,.17,Math.sin(a)*.2],[Math.cos(a)*.46,.02,Math.sin(a)*.46]],u=>.04-.03*u,6,6)}}),
    part('stalk',b=>{b.tube(['#5f6b35','#3a3320'],[[0,.05,0],[-.09,.4,0],[-.02,.72,0],[0,.92,0]],u=>.085-.035*u+.007*Math.sin(u*38),16,9);b.tag(.5);for(let i=0;i<5;i++)b.add(SERRATE,PEEL,[0,.2+.03*i,0],[.56-.04*i,.6,.28],[0,i*2.4+.6,.42]);b.add(SERRATE,PEEL,[-.07,.5,0],[.3,.34,.15],[0,2,.5]);b.tag()}));
  return{root,pinned:q.pinned,grafted:q.grafted,tick(t,kick){head.position.set(-kick*.13,.98+Math.sin(t*2.4)*.018,0);head.rotation.z=kick*.12;head.scale.set(1-kick*.1,1+kick*.07,1+kick*.07);q.tick(t,kick)}}}

/* ---------- you: the farmer from the 2D game, holding one plant and carrying the others ---------- */
const FACE=['#a87852','#7d5238'],SHIRT=['#9c917d','#6e6553'],DENIM=['#3a4d61','#212d3a'],BOOT=['#4a2d1b','#2b190f'],WICKER=['#8a7142','#54401f'],HAIR=['#3a2a1e','#241912'],HIDE=['#3f2817','#23150b'],COAT=['#a08c66','#5a4b35'],GLOVE=['#7a5534','#3f2918'];
// the field coat, one half at a time: open in front, slit at the back, flaring to the hem; rows are [height, width]
const coat=(s,rows,front,out=0)=>{const n=20,m=rows.length-1,p=[],ix=[];for(const[y,r]of rows)for(let i=0;i<=n;i++){const u=i/n,f=front(y),a=f+(Math.PI-f)*u-u**4*Math.max(0,.9-y)*1.1,k=(r-out)*(1+.03*Math.sin(a*7+y*11+s)*clamp((1.25-y)*3,0,1)+.02*Math.sin(y*40+a*3)*(y<1.2?1:0));p.push(Math.cos(a)*k*.76,y+.008*Math.sin(a*5+s)*(y<.7?1:0),Math.sin(a)*k*s)}
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;(s>0)!==(out>0)?ix.push(a,b,c,b,d,c):ix.push(a,c,b,b,c,d)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g};
// a wide-brimmed straw hat: a dented crown and a brim that dips in front and behind, with a worn, uneven edge; r runs from the middle to the edge
const brim=(r,a)=>{const c=Math.cos(a),s=Math.sin(a),R=.278+.006*Math.sin(a*9)+.004*Math.sin(a*23),q=r*R,k=Math.max(0,(r-.43)/.57);return[c*q*1.04,r<.43?.118*(1-(r/.43)**7)-.03*Math.exp(-((r/.2)**2))-.016*Math.exp(-((c*r-.2)**2+(Math.abs(s*r)-.16)**2)/.01):.004-.03*k*c*c+.045*k*k*s*s+.006*k*Math.sin(a*5+1),s*q]};
const HAT=(()=>{const p=[],ix=[],m=20,n=56;for(const s of[1,-1]){const o=p.length/3;for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){const q=brim(i/m,j/n*TAU);p.push(q[0],q[1]-(s<0?.009:0),q[2])}
  for(let i=0;i<m;i++)for(let j=0;j<n;j++){const a=o+i*(n+1)+j,b=a+1,c=a+n+1,d=c+1;s>0?ix.push(a,b,c,b,d,c):ix.push(a,c,b,b,c,d)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g})();
const HOLD={h:1.24,side:.3,x:.4,y:1.05,z:.27}; // where the plant is held: height and side in meters for the shots, x y z on the model
function farmer(){
  const TWIST=.62,LIMB=.33,LEG=.385,DOWN=V(0,-1,0),a=V(),n=V(),e=V(),g=V();
  const torso=group([0,0,0],part('f-torso',b=>{
    // hips, waist, chest, shoulders and neck in one piece; the cloth hangs in folds
    b.add(warp(new THREE.LatheGeometry([[.001,.72],[.12,.725],[.172,.76],[.185,.82],[.172,.9],[.163,.97],[.174,1.05],[.19,1.13],[.192,1.2],[.168,1.265],[.118,1.305],[.064,1.33],[.055,1.36],[.053,1.43]].map(q=>new THREE.Vector2(...q)),34),v=>{const f=.008*Math.sin(v.y*46+Math.atan2(v.z,v.x)*3)*Math.sin(v.y*17)*(v.y<1.28?1:0),k=1+f/.17;v.x*=k*(v.y<1.3?.66:1);v.z*=k*(v.y<1.3?1.04:1);if(v.y>1&&v.y<1.28&&v.x>0)v.x*=1.08}),(x,y,z)=>y>1.335?mixc(FACE[1],FACE[0],.4):y<.985?mixc(DENIM[1],DENIM[0],.3+.5*blot(x,y,z,9)):mixc(SHIRT[1],SHIRT[0],.35+.6*blot(x,y,z,8)));
    // bib, straps with brass rivets, a leather belt, a patch, an open collar
    b.add(warp(new THREE.BoxGeometry(.03,.23,.22,1,6,8),v=>{v.x+=.132-v.z*v.z*1.9-(v.y>.06?(v.y-.06)*.1:0)}),(x,y,z)=>mixc(DENIM[1],DENIM[0],.35+.6*blot(x,y,z,12)),[0,1.08,0]);b.add(BOX,DENIM,[.158,1.1,0],[.012,.1,.11]);
    for(const s of[-1,1]){b.tube(DENIM,[[.14,1.17,s*.085],[.118,1.25,s*.1],[.045,1.302,s*.105],[-.05,1.29,s*.095],[-.118,1.18,s*.06],[-.125,1.02,s*.03]],.0165,18,6);b.tag(-1,1.35);b.add(ROD,'#8a6a2c',[.15,1.172,s*.085],[.016,.014,.016],[0,0,1.5]);b.add(ROD,'#8a6a2c',[.121,.9,s*.1],[.01,.01,.01],[0,0,1.5]);b.tag();b.add(BOX,SHIRT,[.085,1.318,s*.045],[.07,.016,.06],[s*.5,s*.3,-.7])}
    b.tube(HIDE,Array.from({length:13},(_,i)=>{const q=i/12*TAU;return[Math.cos(q)*.12,.955,Math.sin(q)*.18]}),.017,30,5);b.tag(-1,1.35);b.add(BOX,'#7d6228',[.126,.955,0],[.014,.045,.055]);b.tag();b.add(BOX,['#5a4a33','#3f3322'],[.098,.84,-.09],[.05,.07,.06],[0,.5,0]);
    }),
    part('f-coat',b=>{const dirt=(x,y,z)=>{const k=blot(x,y,z,10);return y<.76+.1*k?mixc('#3a2c1e','#5a4a34',k):mixc(COAT[1],COAT[0],.3+.65*k)},body=[[.67,.262],[.74,.246],[.85,.222],[.955,.206],[1.05,.211],[1.14,.219],[1.2,.217],[1.245,.2],[1.285,.158],[1.315,.115],[1.335,.1]],front=y=>.5+Math.max(0,y-1)*.9-Math.max(0,y-1.24)*1.6;
      for(const s of[-1,1]){b.add(coat(s,body,front),dirt);b.add(coat(s,body,front,.01),['#4f4331','#2e2519']);
        // turned-up collar, lapel edge, patched pocket, buttons
        b.add(coat(s,[[1.3,.118],[1.345,.116],[1.385,.128],[1.41,.136]],()=>.75),COAT);b.add(coat(s,[[1.3,.118],[1.345,.116],[1.385,.128],[1.41,.136]],()=>.75,.01),['#5f5238','#3a3022']);
        b.tube(COAT,body.slice(0,9).map(([y,r])=>{const a=front(y);return[Math.cos(a)*r*.77,y,Math.sin(a)*r*s]}),.0085,24,5);b.add(BOX,COAT,[.118,.79,s*.185],[.014,.11,.1],[0,-s*.86,0]);b.add(BOX,['#9a8a68','#5f5238'],[.124,.845,s*.187],[.016,.03,.108],[0,-s*.86,0]);if(s>0)for(const y of[.86,.98,1.1]){const a=front(y)+.09;b.tag(-1,.5);b.add(ROD,'#2e2114',[Math.cos(a)*.212*.78,y,Math.sin(a)*.214],[.011,.006,.011],[0,-a,Math.PI/2]);b.tag()}}
      // the straps of the pack
      for(const s of[-1,1])b.tube(HIDE,[[-.16,1.24,s*.12],[-.04,1.335,s*.135],[.09,1.275,s*.158],[.112,1.12,s*.192],[0,.98,s*.222],[-.16,.93,s*.14]],.0125,18,5)}),
    part('f-satchel',b=>{const sag=new THREE.SphereGeometry(1,20,14);b.add(warp(sag,v=>{for(const k of['x','y'])v[k]=Math.sign(v[k])*Math.abs(v[k])**.5;if(v.y<0)v.x*=1+.12*-v.y}),(x,y,z)=>mixc('#33200f','#6b4526',.3+.7*blot(x*.3,y*.3,z,20)),[-.01,.775,-.285],[.1,.085,.036]);b.add(warp(sag,v=>{for(const k of['x','y'])v[k]=Math.sign(v[k])*Math.abs(v[k])**.45}),['#7a5230','#43290f'],[-.01,.81,-.297],[.106,.058,.033]);b.add(BOX,HIDE,[-.01,.765,-.327],[.024,.09,.008]);b.tag(-1,1.4);b.add(BOX,'#7d6228',[-.01,.77,-.333],[.034,.026,.006]);b.tag();
      b.tube(HIDE,[[.07,.84,-.27],[.135,.95,-.19],[.172,1.06,-.075],[.158,1.2,.045],[.07,1.325,.1],[-.05,1.34,.1],[-.155,1.2,.03],[-.172,1.02,-.1],[-.08,.86,-.25]],.0115,44,5)}),
    part('f-pack',b=>{b.add(warp(new THREE.CylinderGeometry(.16,.135,.36,26,9,true),v=>{v.x*=.62;const k=1+.025*((Math.round(v.y*25)+Math.round(Math.atan2(v.z,v.x)*4.1))%2);v.x*=k;v.z*=k}),(x,y,z)=>mixc(WICKER[1],WICKER[0],.3+.7*blot(x,y,z,14)),[-.235,1.04,0]);for(const[y,r]of[[.86,.136],[1.04,.152],[1.215,.166]])b.tube(WICKER,Array.from({length:17},(_,i)=>{const q=i/16*TAU;return[-.235+Math.cos(q)*r*.64,y+.006*Math.sin(q*8),Math.sin(q)*r]}),.013,40,6);b.ball('#1c130b',[-.235,1.19,0],[.095,.02,.15]);b.ball('#3a2c18',[-.235,.865,0],[.085,.02,.13]);
      // a rolled sack tied under it
      b.add(ROD,['#7d6c4a','#4f4229'],[-.25,.83,0],[.05,.3,.05],[Math.PI/2,0,0]);for(const s of[-1,1])b.add(RING,HIDE[0],[-.25,.83,s*.09],[.052,.052,.04])}));torso.rotation.y=-TWIST;
  const SKULL=sculpt([[.75,-.8,0,.13,.42],[.95,.3,0,.035,.3],[.9,.1,.4,-.07,.2],[.9,.1,-.4,-.07,.2],[.68,-.22,.66,.05,.3],[.68,-.22,-.66,.05,.3],[-.8,.25,0,.07,.6]],34,26,(v,n)=>{if(n.y<0){const k=1+.3*n.y;v.z*=k;v.x*=n.x<0?1+.22*n.y:1}});
  const head=group([.02,1.52,0],part('f-head',b=>{b.add(SKULL,(x,y,z)=>mixc(FACE[1],FACE[0],.62+y*.35-(x>0&&y<-.3?.55:0)+(blot(x,y,z,6)-.5)*.5),[0,0,0],[.112,.142,.1]);
    b.add(sculpt([],24,18),HAIR,[-.018,.022,0],[.108,.132,.106]);for(let i=0;i<13;i++){const q=(i-6)*.26;b.tube(HAIR,[[-.02-Math.cos(q)*.075,.0,Math.sin(q)*.1],[-.03-Math.cos(q)*.088,-.05,Math.sin(q)*.1],[-.025-Math.cos(q)*.082,-.088-.008*(i%3),Math.sin(q)*.092]],u=>.02-.014*u,4,5)}
    for(const s of[-1,1]){b.ball(FACE,[.002,-.012,s*.1],[.018,.03,.009],[0,s*.35,0]);b.ball('#8a7f74',[.0895,.012,s*.037],[.0125,.0095,.0145]);b.bead([.0985,.012,s*.037],[.0045,.0062,.0062],'#1a120c');b.tube(FACE,[[.1,.0205,s*.02],[.1035,.0235,s*.038],[.092,.018,s*.057]],.0058,6,5);b.tube(FACE[1],[[.1,.004,s*.022],[.1,.001,s*.038],[.091,.005,s*.055]],.0045,6,4);b.tube(HAIR,[[.108,.038,s*.016],[.11,.044,s*.036],[.095,.037,s*.062]],u=>.0065-.002*u,7,5)}
    // a short beard that follows the jaw
    b.add(warp(SKULL,v=>{const n=v.clone().normalize(),hair=(n.y<-.3&&n.x>-.35||n.x>-.2&&n.x<.42&&n.y<.12)&&!(n.x>0&&Math.abs(n.z)<.3&&n.y>-.56&&n.y<-.36);v.multiplyScalar(hair?1.045+.025*Math.sin(n.y*60+n.z*23)*Math.sin(n.z*50):.9)}),HAIR,[0,0,0],[.112,.142,.1]);
    // nose and mouth
    b.add(sculpt([[.6,-.5,0,.3,.6]],16,12),FACE,[.11,-.012,0],[.017,.033,.0135],[0,0,.16]);for(const s of[-1,1])b.low(FACE[1],[.114,-.032,s*.0125],[.009,.0075,.0075]);b.tube('#4a2820',[[.098,-.066,-.028],[.108,-.064,0],[.098,-.066,.028]],.0042,8,4);b.tube('#8f5a48',[[.099,-.0725,-.02],[.109,-.0735,0],[.099,-.0725,.02]],.0055,8,5)}),
    part('f-hat',b=>{b.add(HAT,(x,y,z)=>mixc('#5c4a26','#a8925a',.42+.55*blot(x,y,z,18)+(y>.05?.1:-.12*Math.hypot(x,z)/.28)));b.tube(HIDE,Array.from({length:17},(_,i)=>{const q=i/16*TAU;return[Math.cos(q)*.124,.017,Math.sin(q)*.12]}),.0105,44,6);
      for(let i=0;i<26;i++){const q=i*2.4,p=brim(.97,q),l=.012+.014*(i%3);b.tube('#9a8550',[p,[p[0]*1.04,p[1]+.006*Math.sin(i*3),p[2]*1.04],[p[0]*(1+l*3),p[1]+.016*Math.sin(i*5),p[2]*(1+l*3)]],.0022,2,3)}b.tag(.45);b.add(SERRATE,['#4f6b2c','#26401a'],[-.03,.03,.122],[.09,.1,.04],[.5,.35,.6]);b.tag()},[-.004,.072,0]));head.children[1].rotation.z=.07;
  // two bones each; the joint between them is worked out from where the hand or foot is
  const bone=(k,c,len,r,end,thin=.24)=>part(k,b=>{b.add(warp(taper([[0,.03,0],[.004,-len*.3,0],[-.003,-len*.7,0],[0,-len-.01,0]],u=>r*(1-u*thin),14,16),v=>{const f=1+.055*Math.sin(v.y*58+Math.atan2(v.z,v.x)*2)*Math.sin(v.y*23);v.x*=f;v.z*=f}),(x,y,z)=>mixc(c[1],c[0],.3+.65*blot(x,y,z,10)));b.ball(c[1],[0,0,0],r*1.02);end?.(b,len)});
  // leather gloves close around the grip; the coat has worn patches on the elbows and a turned-back cuff
  const glove=part('f-glove',b=>{b.add(new THREE.CylinderGeometry(.037,.044,.06,14),GLOVE,[0,.008,0]);b.ball(GLOVE,[.006,-.045,0],[.038,.05,.034]);for(let i=0;i<4;i++){const z=(i-1.5)*.0185;b.tube(GLOVE,[[.018,-.07,z],[.048,-.097,z*1.05],[.067,-.078,z*1.05],[.056,-.05,z]],u=>.0112-.002*u,9,7)}b.tube(GLOVE,[[.012,-.03,.03],[.05,-.042,.039],[.066,-.063,.025]],u=>.0135-.003*u,7,7);b.add(RING,HIDE,[0,-.002,0],[.0385,.0385,.03],[Math.PI/2,0,0])},[0,0,0]);
  const patch=(b,l)=>b.ball(['#5a3b22','#332012'],[-.03,-l*.96,0],[.034,.05,.04]),cuff=(b,l)=>{b.ball(['#5a3b22','#332012'],[-.022,.0,0],[.036,.045,.038]);b.add(new THREE.CylinderGeometry(.047,.05,.06,16,1,true),['#9a8a68','#5f5238'],[0,-l+.015,0]);b.add(RING,COAT[1],[0,-l-.015,0],[.045,.045,.04],[Math.PI/2,0,0])};
  const arms=[-1,1].map(s=>({s,at:V(-Math.sin(TWIST)*s*.205,1.245,Math.cos(TWIST)*s*.205),up:bone('f-arm',COAT,LIMB,.068,patch,.2),low:(()=>{const m=bone('f-fore',COAT,LIMB-.045,.054,cuff,.2),g=glove.clone();g.position.y=-LIMB+.03;m.add(g);return m})()}));
  const legs=[-1,1].map(s=>({s,at:V(-Math.sin(.25)*s*.085,.79,Math.cos(.25)*s*.085),up:bone('f-thigh',DENIM,LEG,.088,null,.26),low:bone('f-shin',DENIM,LEG,.066,(b,l)=>{for(const q of[.84,.9])b.add(RING,DENIM,[0,-l*q,0],[.05,.05,.1],[Math.PI/2,0,0])},.18),
    // laced work boots, caked with mud
    boot:part('f-boot',b=>{const mud=(x,y,z)=>y<.045?mixc('#3a2a1a','#241a10',blot(x,y,z,30)):mixc(BOOT[1],BOOT[0],.3+.7*blot(x,y,z,16));b.add(pod([[.052,-.02],[.055,.06],[.05,.13],[.058,.2],[.05,.205]],18).clone().rotateZ(Math.PI/2),mud,[-.012,.04,0]);b.add(sculpt([[.7,.3,0,.12,.5],[0,.6,0,.1,.5]],24,16,v=>{if(v.y<-.35)v.y=-.35}),mud,[.05,.045,0],[.125,.068,.05]);b.add(warp(new THREE.BoxGeometry(.265,.026,.098,8,1,4),v=>{const k=Math.sqrt(Math.max(0,1-(v.x/.142)**4));v.z*=.72+.28*k}),'#17100a',[.048,.008,0]);b.add(BOX,'#17100a',[-.055,.012,0],[.07,.034,.09]);
      for(let i=0;i<5;i++){const x=.1-.026*i,y=.088+.022*i;b.tube('#8a7a55',[[x-.004,y,-.026],[x+.012,y+.01,0],[x-.004,y,.026]],.0038,5,4)}})}));
  function reach(q,to,len,px,py,pz){a.subVectors(to,q.at);const d=Math.min(a.length(),len*1.998);n.copy(a).normalize();e.set(px,py,pz).addScaledVector(n,-(px*n.x+py*n.y+pz*n.z)).normalize().multiplyScalar(Math.sqrt(len*len-d*d/4)).addScaledVector(n,d/2);
    q.up.position.copy(q.at);q.low.position.copy(q.at).add(e);q.up.quaternion.setFromUnitVectors(DOWN,a.copy(e).normalize());q.low.quaternion.setFromUnitVectors(DOWN,a.copy(n).multiplyScalar(d).sub(e).normalize())}
  // every plant sits on the same handle: a bent stem wrapped in twine
  const gun=group([0,0,0],part('f-handle',b=>{const line=[[.2,-.02,0],[.12,-.13,0],[.02,-.19,0],[-.14,-.2,0],[-.3,-.16,0],[-.4,-.03,0]],c=new THREE.CatmullRomCurve3(line.map(p=>V(...p)));b.tube(['#6b5236','#35251a'],line,u=>.034+.008*Math.sin(u*11)+.004*Math.sin(u*37),30,10);b.tube(['#4f5a2c','#2c351a'],Array.from({length:22},(_,i)=>{const u=i/21,p=c.getPointAt(u),q=u*17;return[p.x,p.y+Math.cos(q)*.042,Math.sin(q)*.042]}),u=>.011-.004*u,66,5);
    // rough hemp twine where the hands go
    for(const[from,n]of[[.2,10],[.62,10]])for(let i=0;i<n;i++){const u=from+i*.0125,p=c.getPointAt(u),t=c.getTangentAt(u);b.add(RING,i%2?'#8f7d52':'#a39162',[p.x,p.y,p.z],[.0345,.0345,.03],new THREE.Quaternion().setFromUnitVectors(V(0,0,1),t))}b.tube('#8f7d52',[[-.02,-.21,.03],[-.03,-.27,.05],[-.01,-.33,.045]],.005,6,4);b.tag(.45);b.add(SERRATE,PEEL,[-.38,-.05,0],[.2,.22,.1],[.5,Math.PI-.4,.5]);b.tag();
    // the twigs that hold the plant
    for(const s of[-1,1])b.tube(BRIAR,[[.14,-.11,0],[.17,-.06,s*.08],[.2,.02,s*.13]],u=>.017-.007*u,6,5)}));
  const plants=PLANTS.map(p=>{const q=plantHead(p.id);q.head.visible=false;q.head.position.set(.2,.07,0);gun.add(q.head);return q});
  // the plants you own but are not holding look out of the basket
  const packed=PLANTS.map(p=>{const c=part('head-'+p.id+'-small',b=>{lite=1;HEADS[p.id](b);lite=0});c.castShadow=c.visible=false;torso.add(c);return c});
  const inner=group([0,0,0],torso,head,gun,...arms.flatMap(q=>[q.up,q.low]),...legs.flatMap(q=>[q.up,q.low,q.boot])),root=group([0,0,0],inner);let sel=-1,swap=0,limp=0;
  return{root,inner,gun,plants,packed,
    // walk: step phase; run: 0 to 1; fw and sd: speed forward and to the right; look: how far up the plant points
    tick(id,att,t,dt,{walk,run,fw,sd,kick,look,water}){
      if(id!==sel){sel=id;swap=1;plants.forEach((q,i)=>q.head.visible=i===id)}swap=Math.max(0,swap-dt*5);const q=plants[id],bob=Math.abs(Math.sin(walk))*.05*run,sway=Math.sin(walk)*.05*run;
      let k=0;const list=[];PLANTS.forEach((p,i)=>{packed[i].visible=!!G.own[i]&&i!==id;if(packed[i].visible)list.push(packed[i])});
      for(const m of list){const row=k%2,c=k>>1,w=Math.ceil(list.length/2)-1;m.position.set(-.215-row*.07,1.27-row*.035+Math.sin(t*3+k*2)*.005+bob*.3,(c-w/2)*.1+(row?.02:-.02));m.rotation.set((c-w/2)*.3,Math.PI,-.95+Math.sin(t*2.3+k)*.04);m.scale.setScalar(.22);k++}
      torso.rotation.x=sway*.6;head.position.y=1.52+Math.sin(t*2.2)*.004;head.rotation.set(-sway*.5,0,look*.6-.04);
      gun.position.set(HOLD.x-kick*.1,HOLD.y+Math.sin(t*2.2+.6)*.008-bob*.4-swap*.25,HOLD.z);limp=lerp(limp,water<.2?1-water*2.5:0,1-Math.exp(-dt*5));gun.rotation.set(sway*.5,0,look+kick*.13-swap*.7-limp*.3);q.pinned(att);q.grafted(G.graft[PLANTS[id].id]);q.tick(t*(1-limp*.6),kick);wear(q.skin??={root:q.head},limp>.35?DRY:water>.985?DEWY:null);q.head.scale.set(.68*(1-kick*.1),.68*(1+kick*.07),.68*(1+kick*.07));
      for(const m of arms){m.s>0?g.set(-.2,-.185,0):g.set(.03,-.19,-.03);g.applyEuler(gun.rotation).add(gun.position);reach(m,g,LIMB,-.35,-1,m.s*.6)}
      const v=Math.hypot(fw,sd)||1;legs.forEach((m,i)=>{const w=walk+i*Math.PI,s=Math.cos(w)*.3*run;m.boot.position.set(m.at.x*.6+s*fw/v,.012+Math.max(0,Math.sin(w))*.2*run-bob,m.s*.1+s*sd/v);m.boot.rotation.z=-Math.sin(w+.6)*.35*run*(fw<0?-1:1);g.copy(m.boot.position);g.y+=.1;reach(m,g,LEG,1,.15,m.s*.12)})}}}
// a giant walnut, half dug in: two furrowed halves with a raised seam
const WALNUT=sculpt([],48,34,(v,n)=>{const a=Math.atan2(n.z,n.x),r=Math.sin(a*7+Math.sin(n.y*6+a*2)*1.6)*Math.cos(n.y*5+Math.sin(a*5)*.9);let k=1+.05*r+.03*Math.sin(a*13+n.y*15);k+=.1*Math.exp(-((n.z/.09)**2));k-=.05*Math.exp(-(((Math.abs(n.z)-.2)/.09)**2));v.multiplyScalar(k);if(n.y>.8)v.y+=.06*(n.y-.8)*5});
const nutGeo=k=>part('nut'+k,b=>{b.add(WALNUT,(x,y,z)=>mixc('#2c1c10','#80603c',(Math.hypot(x,y,z)-.9)*4.6+(blot(x,y,z,7)-.5)*.5),[0,.58,0],[.43,.63,.48]);b.add(sculpt([],28,10,v=>{v.multiplyScalar(1+.08*Math.sin(v.x*8)*Math.cos(v.z*7)+.05*Math.sin(v.z*15))}),['#4a3524','#241910'],[0,0,0],[.62,.17,.64]);for(let i=0;i<18;i++){const a=i*2.4,r=.46+.14*(i%3)/2;b.low(i%2?'#3a2a1c':'#54402c',[Math.cos(a)*r,.07,Math.sin(a)*r],[.07,.045+.02*(i%3),.06])}
  if(k==='spiky')for(let i=0;i<34;i++){const a=i*2.4,y=.22+i/34*.92,q=Math.sqrt(Math.max(.05,1-((y-.58)/.66)**2)),n=V(Math.cos(a)*q,(y-.58)*1.2,Math.sin(a)*q).normalize();b.tube(['#8a7a55','#3a2818'],[[Math.cos(a)*q*.4,y,Math.sin(a)*q*.45],[Math.cos(a)*q*.4+n.x*.13,y+n.y*.13,Math.sin(a)*q*.45+n.z*.13],[Math.cos(a)*q*.4+n.x*.26,y+n.y*.26+.05,Math.sin(a)*q*.45+n.z*.26]],u=>.042*(1-u)+.003,5,6)}});
const LOBS={cherry(b){const C=sculpt([[0,1,0,-.22,.4],[.9,.1,0,-.05,.5]],28,20);for(const s of[-1,1]){b.add(C,(x,y,z)=>mixc('#33070a','#7d1016',.45+y*.35+(blot(x,y,z,5)-.5)*.7),[0,0,s*.17],[.19,.185,.19]);b.tube(['#6b6636','#4a3320'],[[0,.13,s*.17],[-.03,.3,s*.12],[-.01,.46,0]],u=>.013+.005*Math.sin(u*9),9,6)}b.ball('#4a3320',[-.01,.47,0],[.035,.025,.03]);b.tag(.45);b.add(SERRATE,PEEL,[0,.46,0],[.32,.34,.17],[0,.6,.2]);b.tag()},
  frost(b){for(let i=0;i<22;i++){const a=i*2.4,k=i/22;b.tag(.6,.25);b.add(BROAD,['#c9dcdc','#4f7f86'],[Math.cos(a)*.03,-.15+.03*k,Math.sin(a)*.03],[.33-.1*k,.4,.34-.1*k],[0,a,.35+k*1.05])}b.ball(['#dbe9e6','#7fa3a3'],[0,.04,0],[.11,.14,.11]);b.tag(-1,.08);for(let i=0;i<20;i++){const a=i*2.4,y=-.12+.3*((i*7)%20)/20,n=V(Math.cos(a),.5+y*2,Math.sin(a)).normalize();needle(b,['#f0f7f7','#8fb8c4'],[n.x*.2,y+.05,n.z*.2],n,.12+.05*(i%3),.017)}b.tag()},
  garlic(b){const C=sculpt([[0,1,0,.35,.35]],20,16);b.ball(['#b5a98c','#8a7d62'],[0,-.02,0],[.15,.18,.15]);for(let i=0;i<9;i++){const a=i/9*TAU;b.add(C,(x,y,z)=>mixc('#d9d0bc','#9a7a86',Math.max(0,Math.sin(x*14+z*11))*.55+(-y)*.2),[Math.cos(a)*.11,-.02,Math.sin(a)*.11],[.1,.19,.09],[Math.sin(a)*.2,-a,-Math.cos(a)*.2])}b.tube(['#a8996f','#cfc6b0'],[[0,.14,0],[.01,.3,0],[.06,.44,.01],[.05,.5,.02]],u=>.058-.034*u+.004*Math.sin(u*30),9,8);for(let i=0;i<14;i++){const a=i*2.4;b.tube('#7d6c4a',[[Math.cos(a)*.03,-.19,Math.sin(a)*.03],[Math.cos(a)*.07,-.25,Math.sin(a)*.07],[Math.cos(a)*.1,-.27,Math.sin(a)*.12]],.005,3,3)}},
  melon(b){b.add(pod([[0,-.31],[.12,-.29],[.25,-.14],[.27,.03],[.22,.2],[.1,.3],[0,.31]],44,11,.05),(x,y,z)=>{const a=Math.atan2(z,y),s=Math.sin(a*11+Math.sin(x*16+a*3)*.9);return mixc(s>.1?'#16281a':'#5f7350',s>.1?'#2c4228':'#8a9468',blot(x,y,z,17))});b.tube(STEM,[[-.3,0,0],[-.37,.04,0],[-.4,.1,.02]],u=>.03-.01*u,4,6)},
  chili(b){b.tube(['#7d1a14','#330807'],[[.3,-.1,0],[.05,.02,0],[-.2,0,0],[-.36,-.16,0]],u=>.12*(1-u*.93)+.006*Math.sin(u*40),24,14);b.tube(STEM,[[.3,-.1,0],[.37,-.09,0],[.43,-.05,0]],.03,4,6);b.vent('#ff5a14',[-.35,-.155,0],.03)},
  // a spore sac from King Rot: bruised skin, swollen vents
  pod(b){b.add(sculpt([],30,22,v=>{v.multiplyScalar(1+.07*Math.sin(v.x*6+1)*Math.cos(v.y*7)+.04*Math.sin(v.z*14+v.y*5))}),(x,y,z)=>mixc('#2c1230','#6e3a5e',blot(x,y,z,5)),[0,0,0],.4);for(let i=0;i<16;i++){const a=i*2.4,y=-.85+i/15*1.7,q=Math.sqrt(1-y*y),P=[Math.cos(a)*q*.4,y*.4,Math.sin(a)*q*.4];b.low('#3a1a34',P,.07+.02*(i%3));b.vent('#d93fc0',P.map(v=>v*1.13),.034)}for(let i=0;i<6;i++){const a=i*1.1;b.tube('#8a7a6a',[[Math.cos(a)*.2,-.33,Math.sin(a)*.2],[Math.cos(a)*.26,-.5,Math.sin(a)*.24],[Math.cos(a)*.2,-.66,Math.sin(a)*.28]],u=>.022-.016*u,5,4)}}};

/* ---------- pests and fungi ---------- */
// each one returns its model and a function that moves it; ph is the walk phase from the rules
// The three strengths of each pest keep clearly different colors: [light, dark].
const FOE_COL3={aphid:[['#6b7a34','#232a10'],['#a85a22','#3d1c0a'],['#4a3a6b','#120c1e']],mini:[['#8a2f1e','#3d110c'],['#a86a2a','#4a2710'],['#9a8690','#4a3444']],puff:[['#9a8d70','#5a4c36'],['#6f5d7a','#352a40'],['#45403f','#181517']],boar:[['#5a4534','#241a13'],['#5a5b5e','#1f2023'],['#332b29','#0e0b0b']],
  cap:[['#861d1a','#3d0b0b'],['#9a5422','#3f1d0c'],['#8a7488','#3a2438']],crow:[['#23252e','#0c0d12'],['#4a3038','#170d10'],['#3d4c63','#10151e']],mole:[['#4a3c34','#1e1713'],['#4a525c','#1c2025'],['#7a5a28','#33230d']],twin:[['#a8895a','#4f3a1e'],['#a34a22','#42190c'],['#9c94a0','#463a4c']],king:[['#6b1f44','#260a1c']]};
const STALK_C=['#c9bb9c','#8a7757'],BRUISE='#4f3a52',ROOTY=['#7d6a4a','#3a2c1c'],VENT='#d93fc0',SPOT=['#c9bd9f','#8f8062'];
const helmetPart=at=>part('mole-helmet',b=>{const dent=sculpt([[.3,.7,.6,-.1,.3],[-.5,.6,-.5,-.08,.35]],30,20,v=>{if(v.y<0)v.y*=.05});b.add(dent,['#8a7434','#57481f'],[0,0,0],[.3,.235,.3]);b.add(new THREE.CylinderGeometry(1,1.04,1,30),['#7d682c','#4a3d1a'],[.02,.005,0],[.345,.018,.33]);b.beam(['#8a7434','#57481f'],[-.28,.05,0],[.28,.06,0],.01,.05);
  // the miner's lamp and the hose behind it
  b.add(new THREE.CylinderGeometry(.075,.06,.07,18),['#6b5a28','#3f3416'],[.285,.12,0],1,[0,0,-1.3]);b.add(RING,'#57481f',[.318,.13,0],[.07,.07,.08],[0,Math.PI/2,.27]);b.vent('#ffd68a',[.318,.13,0],[.014,.052,.052],[0,0,.27]);b.tag(-1,1.5);b.tube('#3a342a',[[.24,.15,0],[.12,.26,.05],[-.1,.245,.06],[-.27,.08,.03]],.012,14,5);b.tag();for(const a of[.7,2.2,3.9,5.3])b.add(TINY,'#4a3d1a',[Math.cos(a)*.3,.035,Math.sin(a)*.3],.016)},at);
// a mushroom cap with a worn, wavy rim: top color m, edge d, pale warts and a fan of gills below
const WAVY=[3,7].map(q=>warp(new THREE.LatheGeometry([[.001,.16],[.5,.13],[.88,.02],[.97,-.06],[1.02,-.03],[1.02,.06],[.99,.2],[.92,.42],[.79,.63],[.6,.82],[.35,.95],[.15,.99],[.001,1]].map(p=>new THREE.Vector2(...p)),48),v=>{const a=Math.atan2(v.z,v.x),r=Math.hypot(v.x,v.z),e=r*r*(1-Math.max(0,v.y)*.7),k=1+.045*Math.sin(a*q+1)*e+.02*Math.sin(a*(q*2+5))*e;v.x*=k;v.z*=k;v.y+=e*(.05*Math.sin(a*(q-1)+2)+.022*Math.sin(a*11))-(.06*Math.exp(-((r/.25)**2)))*(v.y>.5?1:0)}));
function toadstool(b,x,y,z,w,h,m,d,{warts=16,tilt=[0,0,0],shape=0,sd=0,gill=['#2b1f1a','#54433a','#a8987c','#8f7a5f']}={}){b.add(WAVY[shape],(X,Y,Z)=>{const r=Math.hypot(X,Z),k=blot(X,Y,Z,6+sd);if(Y<.15&&r<.96)return mixc('#6b5a44','#3a2c26',r);const t=mixc(d,m,Y*1.1+(k-.5)*.7);return r>.97?t.multiplyScalar(.7):t},[x,y,z],[w,h,w],tilt);b.add(GILLS,(X,Y,Z)=>Y>.03?mixc(gill[0],gill[1],Math.hypot(X,Z)):mixc(gill[2],gill[3],Math.hypot(X,Z)),[x,y+h*.02,z],[w*.97,h*.95,w*.97],tilt);
  const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(...tilt)),e=V();for(let i=0;i<warts;i++){const a=i*2.4+sd,f=.22+1.15*Math.sqrt((i+.5)/warts),s=.045+.05*((i*5+sd*3|0)%4)/3,n=V(Math.cos(a)*Math.sin(f),Math.cos(f),Math.sin(a)*Math.sin(f));e.set(n.x*w*.985,n.y*h*.97,n.z*w*.985).applyQuaternion(q);b.add(new THREE.SphereGeometry(1,7,4),SPOT,[x+e.x,y+e.y,z+e.z],[w*s,w*s*.38,w*s*(.7+.3*(i%2))],new THREE.Quaternion().setFromUnitVectors(UP,V(n.x/w,n.y/h,n.z/w).normalize().applyQuaternion(q)))}}
// a ragged ring hanging on a stalk, and roots to walk on
const gore=k=>k===2?{gill:['#1c0507','#3a0b10','#7a1a22','#4a0f16']}:{};
const SKIRT=warp(new THREE.CylinderGeometry(.55,1,.5,34,3,true),v=>{const a=Math.atan2(v.z,v.x);v.y+=(v.y<0?.14*Math.sin(a*6)+.1*Math.sin(a*13+1):0);const k=1+.06*Math.sin(a*17);v.x*=k;v.z*=k});
const roots=(b,n,r,l,t,y=.1,c=ROOTY)=>{for(let i=0;i<n;i++){const a=i/n*TAU+.35*Math.sin(i*5),q=l*(.8+.4*((i*3)%5)/4);b.tube(c,[[Math.cos(a)*r*.6,y+t,Math.sin(a)*r*.6],[Math.cos(a)*(r+q*.35),y*.7,Math.sin(a)*(r+q*.35)],[Math.cos(a+.25)*(r+q*.75),t*.35,Math.sin(a+.25)*(r+q*.75)],[Math.cos(a+.1)*(r+q),t*.12,Math.sin(a+.1)*(r+q)]],u=>t*(1-.85*u),7,6)}};
// a fibrous stalk from [radius, height] pairs, bruised near the ground
const stem=(line,ribs=17,deep=.035)=>{const g=pod(line,44,ribs,deep,4).clone().rotateZ(Math.PI/2);g.solid=true;return g},stalkColor=(h,sd=0)=>(x,y,z)=>{const k=blot(x,y,z,7+sd);return y<h*.22+k*h*.2?mixc('#3f3022','#7d6a4a',y/h*3+k*.3):k>.72?mixc(STALK_C[1],BRUISE,(k-.72)*3):mixc(STALK_C[1],STALK_C[0],.2+k)};
const FOE3={
  // an armored beetle
  aphid(m,d,k){const legs=[0,1].map(i=>part('aphid-legs'+i,b=>{for(let q=0;q<3;q++){const s=(q+i)%2?1:-1,x=-.2+q*.2,f=(q-1)*.13;b.tube(['#2b2115','#120d08'],[[x,.27,s*.12],[x+f*.4,.42,s*.3],[x+f*.7,.33,s*.4]],u=>.027-.01*u,6,6);b.tube(['#2b2115','#120d08'],[[x+f*.7,.33,s*.4],[x+f*1.1,.12,s*.5],[x+f*1.3,.01,s*.55],[x+f*1.9,.005,s*.6]],u=>.018-.012*u,7,5);for(let j=0;j<4;j++)needle(b,'#120d08',[x+f*(.8+j*.12),.28-j*.06,s*(.42+j*.025)],V(0,-.3,s).normalize(),.04,.005)}}));
    const body=group([0,0,0],part('aphid'+k,b=>{b.ball(['#2b2115','#0f0b07'],[-.1,.27,0],[.36,.13,.24]);
      // two wing shells with rows of pits, split down the middle
      for(const s of[-1,1]){const g=warp(new THREE.SphereGeometry(1,30,20),v=>{if(v.z*s<-.12)v.z=-.12*s;if(v.y<-.25)v.y=-.25;const q=1+.016*Math.cos(v.z*30);v.y*=q});b.add(g,(x,y,z)=>{const st=Math.abs(Math.sin(z*15)),sp=blot(x*1.3,y,z,5);return mixc(d,m,.1+.5*st*Math.max(.2,y)+.5*sp+(y-.5)*.4)},[-.14,.31,s*.028],[.38,.285,.285],[0,s*.06,0])}
      b.add(sculpt([],26,16,v=>{if(v.y<-.4)v.y=-.4;v.x+=-.25*v.z*v.z}),(x,y,z)=>mixc(d,m,.1+.5*y*blot(x,y,z,5)),[.21,.34,0],[.14,.19,.24]);b.ball(['#2b2115','#0f0b07'],[.35,.29,0],[.115,.1,.13]);for(const s of[-1,1]){b.bead([.385,.335,s*.1],[.04,.048,.036]);b.tube(['#3a2c1a','#120d08'],[[.42,.24,s*.055],[.52,.21,s*.075],[.55,.2,s*.02]],u=>.022-.015*u,6,5);
        const P=[[.42,.35,s*.06],[.5,.46,s*.12],[.6,.52,s*.2],[.72,.5,s*.26]],c=new THREE.CatmullRomCurve3(P.map(p=>V(...p)));b.tube('#1a130b',P,.0075,12,4);for(let i=0;i<9;i++){const p=c.getPointAt(.15+i*.1);b.add(TINY,'#2b2115',[p.x,p.y,p.z],.0125+.0012*i)}}}));
    return{root:group([0,0,0],body,...legs),tick(f,ph){body.position.y=Math.abs(Math.sin(ph*2))*.035;body.rotation.x=Math.sin(ph*3)*.03;legs[0].rotation.y=Math.sin(ph*3)*.26;legs[1].rotation.y=-Math.sin(ph*3)*.26}}},
  // a small forest mushroom on root feet
  mini(m,d,k){const body=part('mini'+k,b=>{b.add(stem([[0,.02],[.15,.04],[.145,.14],[.095,.28],[.085,.42],[.11,.5]],15),stalkColor(.5,k),[0,0,0]);b.add(SKIRT,['#b5a686','#7d6a4c'],[0,.345,0],[.165,.15,.165]);toadstool(b,0,.44,0,.35,.33,m,d,{warts:13,sd:k+1,tilt:[.05,0,-.08],...gore(k)});roots(b,7,.1,.16,.035,.07);b.vent(VENT,[.115,.24,.03],[.012,.03,.012]);b.vent(VENT,[.117,.21,-.03],[.012,.022,.011]);b.vent(VENT,[.11,.285,-.012],[.01,.014,.01])});
    return{root:group([0,0,0],body),tick(f,ph){const j=Math.abs(Math.sin(ph*1.6));body.position.y=j*.2;body.rotation.z=Math.sin(ph*1.6)*.08;body.scale.set(1-j*.05,.95+j*.09,1-j*.05)}}},
  // a puffball with cracked, papery skin and a torn mouth that blows spores
  puff(m,d,k){const body=group([0,.55,0],part('puff'+k,b=>{b.add(sculpt([[1,-.3,0,.12,.35]],44,32,(v,n)=>{const a=Math.atan2(n.z,n.x);v.multiplyScalar(1+.035*Math.sin(a*5+n.y*3)*(1-n.y*n.y)+.02*Math.sin(n.x*17)*Math.cos(n.z*15));v.y*=.93}),(x,y,z)=>{const q=blot(x,y,z,6),c=blot(x+3,y,z,15);return c>.78?mixc('#3a2c22',d,.4):mixc(d,m,.55+y*.35+(q-.5)*.9)},[0,0,0],.43);
      for(let i=0;i<46;i++){const a=i*2.4,y=-.55+i/45*1.5,q=Math.sqrt(Math.max(0,1-y*y));if(Math.cos(a)*q>.78&&y<.1)continue;const n=V(Math.cos(a)*q,y,Math.sin(a)*q);b.add(CONE,[m,d],[n.x*.44,n.y*.41,n.z*.44],[.035+.014*(i%3),.05+.02*(i%2),.035+.014*(i%3)],new THREE.Quaternion().setFromUnitVectors(UP,n))}
      if(k===2)for(let j=0;j<9;j++){const p=[];let a=j*2.4+.4,y=-.5+j*.15;for(let i=0;i<7;i++){const q=Math.sqrt(Math.max(.02,1-y*y));p.push([Math.cos(a)*q*.437,y*.406,Math.sin(a)*q*.437]);a+=(i%2?.15:-.06)*(j%2?1:-1);y=clamp(y+(j%3?1:-1)*(.06+.07*((i*3+j)%4)/3),-.9,.95)}b.tag(-2,.4);b.tube('#9a35c9',p,u=>.013*Math.sin(Math.PI*(u*.9+.05))+.002,16,5);b.tag()}
      for(const[y,z]of[[.12,.14],[.16,-.11],[.24,.03]])b.vent(VENT,[.43*Math.sqrt(1-((y/.4)**2)-((z/.43)**2))+.012,y,z],[.014,.022,.018])})),
      lips=part('puff-mouth',b=>{for(let i=0;i<11;i++){const a=i/11*TAU;b.tube(['#8a7757','#3a2c22'],[[-.02,Math.cos(a)*.065,Math.sin(a)*.065],[.05,Math.cos(a)*.085,Math.sin(a)*.085],[.09,Math.cos(a)*(.11+.02*(i%2)),Math.sin(a)*(.11+.02*(i%2))]],u=>.026*(1-u*.8),4,5)}b.ball('#0c0608',[.0,0,0],[.03,.075,.075]);b.vent(VENT,[.018,0,0],[.018,.035,.035])},[.42,-.13,0]);body.add(lips);
    const foot=part('puff-foot',b=>{b.add(stem([[0,.0],[.17,.02],[.13,.1],[.14,.2],[.2,.28],[0,.3]],13,.06),stalkColor(.3));roots(b,8,.12,.24,.045,.07)});
    return{root:group([0,0,0],body,foot),tick(f,ph){const s=f.tell>0?1.24-Math.max(0,f.tell-.1)*.3:1+Math.sin(ph*.9)*.035;body.scale.set(s,s,s);body.position.y=.55+Math.sin(ph*1.8)*.03;body.rotation.z=f.tell>0?.18:0;lips.scale.setScalar(f.tell>0?1.7:1)}}},
  // a razorback boar
  boar(m,d,k){const legs=[[.3,-.17],[.3,.17],[-.36,-.16],[-.36,.16]].map(([x,z],i)=>part('boar-leg'+k+(i>1?'b':'f'),b=>{const back=i>1;b.tube([d,m],back?[[0,.12,0],[.06,-.06,0],[-.05,-.2,0],[0,-.35,0]]:[[0,.12,0],[.02,-.08,0],[.01,-.2,0],[.02,-.35,0]],u=>.11*(1-u)**1.4+.036,9,10);b.ball([d,m],[0,.11,0],[.155,.13,.13]);for(const s of[-1,1])b.add(CONE,['#3a3128','#15100c'],[.035,-.365,s*.024],[.042,.1,.027],[0,0,-.18]);for(const s of[-1,1])b.add(CONE,'#15100c',[-.03,-.31,s*.03],[.014,.04,.014],[Math.PI,0,.4])},[x,.41,z]));
    const HOG=sculpt([[.35,.9,0,.2,.55],[-.5,.9,0,-.02,.4],[0,-1,0,.06,.6],[.5,.1,.8,.1,.45],[.5,.1,-.8,.1,.45],[-.75,.2,.55,.1,.4],[-.75,.2,-.55,.1,.4]],44,30);
    const body=group([0,0,0],part('boar'+k,b=>{const coat=(x,y,z)=>mixc(d,m,.45+y*.45+(blot(x,y,z,5)-.5)*.8);b.add(HOG,coat,[-.08,.69,0],[.6,.33,.27]);
      // a long wedge of a head down to the snout
      b.tube((x,y,z)=>mixc(d,m,.15+(blot(x,y,z,9))*.7-(x>.9?.2:0)),[[.3,.76,0],[.5,.73,0],[.7,.65,0],[.88,.57,0],[1.0,.53,0]],u=>.245-.165*u+.018*Math.sin(u*5),20,18);b.add(new THREE.CylinderGeometry(.082,.088,.05,18),['#5d4238','#33211b'],[1.01,.528,0],[1,1,.95],[0,0,Math.PI/2+.25]);for(const s of[-1,1])b.ball('#0a0605',[1.036,.535,s*.032],[.012,.024,.016]);
      b.tube(['#33211b','#1c120e'],[[.6,.55,0],[.78,.5,0],[.92,.465,0]],u=>.085-.045*u,8,10);
      for(const s of[-1,1]){b.bead([.625,.755,s*.135],[.019,.022,.016]);b.tube(d,[[.58,.79,s*.1],[.64,.785,s*.135],[.69,.75,s*.125]],u=>.018,6,6);
        b.tag(-1,.34);b.tube(['#b5a065','#6b5630'],[[.82,.5,s*.07],[.9,.49,s*.135],[.94,.56,s*.165],[.9,.68,s*.155],[.84,.72,s*.135]],u=>.03*(1-u)**.7+.003,14,8);b.tube('#8a7444',[[.78,.53,s*.075],[.81,.55,s*.115],[.82,.6,s*.11]],u=>.018*(1-u*.8),6,6);b.tag();
        b.add(PETAL,[m,d],[.44,.885,s*.12],[.17,.25,.115],[s*.75,-s*.5,1.15])}
      // a crest of stiff bristles along the spine, and shaggy flanks
      for(let i=0;i<66;i++){const u=i/65,x=.5-u*1.05,y=.985+.075*Math.sin(Math.min(1,u*1.6)*3.1)-.16*u*u-(u<.12?(.12-u)*1.1:0),s=((i*7)%5-2)*.016;b.add(HAIRPIN,['#8a7a5c','#17110c'],[x,y+.05,s],[.011,.2+.07*(i%3)-.1*u,.011],[s*7,0,.75+.2*Math.sin(i*3)])}
      for(let i=0;i<90;i++){const a=i*2.4,x=-.58+((i*37)%90)/90*1,q=Math.sqrt(Math.max(.05,1-((x+.08)/.62)**2)),c=Math.cos(a),n=V(0,c,Math.sin(a));if(c>.75)continue;b.add(HAIRPIN,[m,d],[x,.69+c*.33*q,Math.sin(a)*.275*q],[.014,.13,.014],new THREE.Quaternion().setFromUnitVectors(UP,V(-1.5,n.y*.6-.5,n.z*.8).normalize()))}
      for(let j=0;j<k*4;j++){const s=j%2?1:-1,x=-.34+.17*(j>>1)+.05*s,p=[];for(let i=0;i<6;i++){const X=x+i*.035,c=.5-i*.19+.05*Math.sin(i*2+j),q=Math.sqrt(Math.max(.05,1-((X+.08)/.6)**2));p.push([X,.69+c*.345*q,s*Math.sqrt(1-c*c)*.288*q])}b.tube(k>1?['#6b241e','#3a100e']:['#8a6a60','#5a3f38'],p,u=>.014*Math.sin(Math.PI*(u*.9+.05)),12,5)}
      b.tube(d,[[-.64,.8,0],[-.74,.74,.02],[-.76,.6,.03],[-.75,.5,.02]],u=>.02-.011*u,8,5);for(let i=0;i<7;i++){const a=i*2.4;b.add(CONE,'#17110c',[-.75+Math.cos(a)*.012,.46,.02+Math.sin(a)*.012],[.008,.11,.008],[Math.PI+Math.sin(a)*.2,0,Math.cos(a)*.2])}}));
    const root=group([0,0,0],body,...legs);return{root,tick(f,ph,t){const run=f.st==='run',dz=f.st==='dizzy',s=dz?0:Math.sin(ph*(run?4:2))*(run?.9:.45);legs.forEach((l,i)=>l.rotation.z=i%3?s:-s);body.rotation.z=run?-.13:f.st==='tell'?-.16:0;body.position.set(f.st==='tell'?rnd(-.03,.03):0,Math.abs(s)*.07,0);body.rotation.x=dz?Math.sin(t*9)*.12:0}}},
  // a big toadstool with limbs of twisted threads
  cap(m,d,k){const body=group([0,0,0],part('cap'+k,b=>{b.add(stem([[0,.02],[.42,.05],[.44,.18],[.33,.45],[.29,.75],[.34,.98],[.4,1.06]],23,.05),stalkColor(1,k));b.add(SKIRT,['#b5a686','#6b5a44'],[0,.8,0],[.47,.34,.47]);toadstool(b,0,.95,0,.95,.72,m,d,{warts:30,shape:1,sd:k*2+2,tilt:[.03,0,-.05],...gore(k)});roots(b,11,.36,.34,.075,.12);
      // shelf fungus on one side; a row of glowing vents where a face would be
      for(const[y,z,w]of[[.34,-.3,.16],[.46,-.27,.12],[.25,.33,.14]]){b.ball(['#8a7452','#4a3826'],[-.05,y,z*1.1],[w,w*.22,w*.9]);b.ball('#c9bb9c',[-.05,y-w*.1,z*1.1],[w*.96,w*.12,w*.86])}for(const[y,z,h]of[[.71,.19,.022],[.65,.15,.034],[.585,.09,.045],[.5,.06,.05],[.42,-.01,.038],[.36,-.06,.026],[.6,-.17,.018],[.31,-.1,.016]]){const r=.325+.0*y,x=Math.sqrt(r*r-z*z);b.ball('#2b1a22',[x-.012,y,z],[.03,h*1.35,.034]);b.vent(VENT,[x+.006,y,z],[.018,h,.018])}}));
    const arms=[-1,1].map(s=>part('cap-arm'+s,b=>{const P=[[0,0,0],[.04,-.14,s*.16],[.14,-.3,s*.2],[.3,-.36,s*.17]];b.tube(STALK_C,P,u=>.075-.028*u+.008*Math.sin(u*19),16,9);for(let j=0;j<3;j++)b.tube(ROOTY,P.map(([x,y,z],i)=>[x+.05*Math.cos(j*2.1+i*1.6),y+.05*Math.sin(j*2.1+i*1.6),z+.03*Math.cos(j*2+i)]),u=>.022-.008*u,16,5);for(let i=0;i<4;i++){const q=(i-1.5)*.42;b.tube(['#6b5a44','#1f1610'],[[.28,-.36,s*.17],[.37,-.37,s*.17+q*.11],[.43,-.44,s*.17+q*.15]],u=>.027*(1-u)+.003,7,6)}},[.04,.64,s*.3]));body.add(...arms);
    return{root:group([0,0,0],body),tick(f,ph){body.rotation.x=Math.sin(ph*1.3)*.09;body.position.y=Math.abs(Math.sin(ph*1.3))*.04;arms.forEach((a,i)=>a.rotation.z=Math.sin(ph*1.3+i*Math.PI)*.5+.15)}}},
  // two mushrooms grown from one rotten bulb
  twin(m,d,k){const body=part('twin'+k,b=>{b.add(sculpt([],28,18,v=>{v.multiplyScalar(1+.06*Math.sin(v.x*7)*Math.cos(v.z*6)+.03*Math.sin(v.y*17))}),stalkColor(.5,k),[0,.21,0],[.27,.24,.3]);roots(b,9,.2,.26,.055,.1);for(const s of[-1,1]){const y=s>0?.9:.74,z=s*.25;b.tube((x,Y,Z)=>mixc(STALK_C[1],STALK_C[0],.15+blot(x,Y,Z,9)),[[0,.2,s*.06],[-.02,.48,z*.95],[.02,y+.06,z]],u=>.14-.055*u+.005*Math.sin(u*33),18,16);b.add(SKIRT,['#b5a686','#7d6a4c'],[.01,y-.12,z],[.145,.13,.145]);toadstool(b,.02,y,z,.35,.34,m,d,{warts:12,sd:k+s+3,tilt:[s*.16,0,-.08],...gore(k)});for(const[q,h]of[[-.2,.026],[-.27,.018],[-.33,.013]])b.vent(VENT,[.1+.012*h*50,y+q,z*.98+.02*Math.sin(q*40)],[.012,h,.012])}});
    return{root:group([0,0,0],body),tick(f,ph){body.rotation.x=Math.sin(ph*1.7)*.12;body.position.y=Math.abs(Math.sin(ph*1.7))*.08}}},
  // a raven
  crow(m,d,k){const plume=(b,p,l,w,r,c=[m,d])=>b.add(PETAL,c,p,[l,l*.35,w],r);
    const wing=[-1,1].map(s=>part('crow-wing'+k+s,b=>{b.tube([m,d],[[.06,0,0],[.11,.02,s*.22],[.05,.01,s*.5],[-.02,0,s*.66]],u=>.05-.034*u,10,8);
      for(let i=0;i<10;i++)plume(b,[.05-.008*i,-.006-.004*i,s*(.66-.055*i)],.5-.016*i,.085,[0,s*(-1.1-.185*i)+(s>0?0:0),0],i%2?[m,d]:[d,d]);for(let i=0;i<9;i++)plume(b,[.07,.012,s*(.07+.06*i)],.25,.085,[0,Math.PI*(1)*(s>0?1:1)+s*(.1-.06*i),0]);for(let i=0;i<8;i++)plume(b,[.1,.028,s*(.06+.065*i)],.15,.07,[0,Math.PI+s*(.15-.05*i),-.05],[m,m])},[0,.05,s*.12]));
    const body=group([0,0,0],part('crow'+k,b=>{b.tube((x,y,z)=>mixc(d,m,.3+blot(x,y,z,12)*.8),[[.33,.15,0],[.2,.09,0],[0,.0,0],[-.2,-.02,0],[-.4,.01,0]],u=>.1+.095*Math.sin(Math.min(1,u*1.25)*2.6)*(1-u*.35)-.07*u*u,22,18);b.add(sculpt([[.8,.35,0,.06,.4]],24,18),(x,y,z)=>mixc(d,m,.25+.7*blot(x,y,z,7)),[.33,.18,0],[.125,.1,.095]);
      b.tag(-1,.28);b.add(warp(pod([[.052,.4],[.05,.48],[.04,.57],[.022,.65],[.001,.7]],16),v=>{v.y=(v.y>0?v.y*1.05:v.y*.25)-.9*Math.max(0,v.x-.5)**2*1.5;v.z*=.72}),['#34302c','#15130f'],[.02,.178,0]);b.add(warp(pod([[.042,.4],[.036,.5],[.02,.6],[.001,.655]],14),v=>{v.y=v.y<0?v.y*.7:v.y*.1;v.z*=.7}),['#26231f','#0f0d0a'],[.02,.165,0]);b.tag();
      for(const s of[-1,1])b.bead([.405,.215,s*.074],[.0155,.0165,.011]);for(let i=0;i<14;i++)plume(b,[.3-.02*(i%4),.1-.015*(i%3),((i%5)-2)*.035],.13,.035,[0,Math.PI,.75+.1*(i%3)]);for(let i=0;i<26;i++){const a=i*2.4,c=Math.cos(a);plume(b,[.17-.018*i,.04+c*.15*(1-i/60),Math.sin(a)*.155*(1-i/55)],.16,.07,[Math.sin(a)*c,Math.PI,-.12*c])}
      for(let i=-3;i<4;i++)plume(b,[-.33,.0-.006*Math.abs(i),i*.022],.36-.02*Math.abs(i),.075,[0,Math.PI+i*.11,.04],[d,d]);for(const s of[-1,1]){b.tube('#1a1612',[[-.03,-.13,s*.06],[-.07,-.22,s*.065],[-.03,-.31,s*.07]],.013,6,5);for(let i=0;i<4;i++){const q=i<3?(i-1)*.5:Math.PI;b.tube('#1a1612',[[-.03,-.31,s*.07],[-.03+Math.cos(q)*.045,-.345,s*.07+Math.sin(q)*.045],[-.03+Math.cos(q)*.07,-.385,s*.07+Math.sin(q)*.06]],u=>.011-.008*u,4,4)}}}),...wing);
    return{root:group([0,0,0],body),tick(f,ph){const w=Math.sin(ph*2.6);wing[0].rotation.x=-w*.75-.1;wing[1].rotation.x=w*.75+.1;body.position.y=-w*.07;body.rotation.z=.08}}},
  // a star-nosed mole in a battered miner's helmet
  mole(m,d,k){const PINK=['#a8766a','#6b4038'],helmet=helmetPart([.05,.9,0]),claws=[-1,1].map(s=>part('mole-claw'+s,b=>{b.tube(PINK,[[-.14,.02,-s*.08],[0,.01,0],[.08,0,s*.02]],u=>.075+.03*u,8,10);b.ball(PINK,[.1,0,s*.02],[.105,.05,.12]);for(let q=-2;q<3;q++){b.tube(PINK,[[.13,0,s*.02+q*.042],[.21,.012,s*.02+q*.058],[.26,-.005,s*.02+q*.064]],u=>.026-.008*u,6,7);b.tag(-1,.3);b.tube(['#b5a582','#5d4f38'],[[.25,0,s*.02+q*.064],[.34,.0,s*.02+q*.073],[.43,-.05,s*.02+q*.076]],u=>.019*(1-u)+.002,7,6);b.tag()}},[.22,.5,s*.33]));
    const body=group([0,0,0],part('mole'+k,b=>{const coat=(x,y,z)=>mixc(d,m,.4+y*.25+(blot(x,y,z,5)-.5)*.9);b.add(sculpt([[0,-.7,0,.1,.7]],36,28),coat,[-.02,.44,0],[.34,.5,.36]);b.tube((x,y,z)=>mixc(d,m,.2+blot(x,y,z,9)*.7),[[.05,.8,0],[.24,.78,0],[.4,.73,0],[.53,.7,0]],u=>.235-.165*u,16,18);
      b.ball(PINK,[.545,.7,0],[.05,.055,.055]);for(let i=0;i<20;i++){const a=i/20*TAU,l=.105+.02*(i%2);b.tube(['#c98a80','#8a4a44'],[[.56,.7+Math.cos(a)*.03,Math.sin(a)*.03],[.6,.7+Math.cos(a)*(l*.6),Math.sin(a)*(l*.6)],[.605+.02*(i%2),.7+Math.cos(a)*l,Math.sin(a)*l]],u=>.0135-.006*u,5,5)}for(const s of[-1,1]){b.ball('#2b1210',[.594,.7,s*.017],[.01,.013,.01]);b.bead([.37,.815,s*.118],[.011,.012,.01])}
      for(let i=0;i<150;i++){const a=i*2.4,y=-.72+1.42*((i*53)%150)/150,q=Math.sqrt(Math.max(.05,1-y*y)),n=V(Math.cos(a)*q,y,Math.sin(a)*q);if(n.x>.8&&y>.3)continue;b.add(HAIRPIN,i%4?[m,d]:['#8a7a68',d],[-.02+n.x*.345,.44+n.y*.5-.03,n.z*.365],[.026,.13+.04*(i%3),.016],new THREE.Quaternion().setFromUnitVectors(UP,V(n.x*.55-.15,-1,n.z*.55).normalize()))}
      for(const s of[-1,1])for(let i=0;i<6;i++)b.tube('#8a7f70',[[.44,.71-.012*i,s*.08],[.48,.72-.022*i,s*.2],[.46,.71-.035*i,s*.28]],.0024,5,3)}),helmet,...claws);
    const dirt=part('mole-dirt',b=>{b.add(sculpt([],34,14,v=>{v.multiplyScalar(1+.1*Math.sin(v.x*7+1)*Math.cos(v.z*6)+.07*Math.sin(v.z*15+v.x*11))}),['#4a3524','#21160d'],[0,0,0],[.56,.24,.56]);for(let i=0;i<38;i++){const a=i*2.4,r=.12+.5*((i*5)%11)/11;b.low(i%3?'#3a2a1c':'#5a4630',[Math.cos(a)*r,.23-r*.33,Math.sin(a)*r],[.045+.035*(i%3)/2,.04+.02*(i%2),.05],[i,i*2,0])}for(let i=0;i<7;i++){const a=i*.95;b.tube(ROOTY,[[Math.cos(a)*.3,.1,Math.sin(a)*.3],[Math.cos(a)*.4,.24,Math.sin(a)*.42],[Math.cos(a+.3)*.5,.2,Math.sin(a+.3)*.5]],u=>.012-.008*u,5,4)}});
    return{root:group([0,0,0],body,dirt),tick(f,ph,t,dt){const up=f.under?0:1;f._up=lerp(f._up??up,up,1-Math.exp(-dt*13));body.visible=f._up>.03;helmet.visible=f.helm!==false;body.position.y=(f._up-1)*1.1;const rise=f.st==='rise';dirt.scale.set(1+(rise?.25:0),1+(rise?.7+Math.sin(t*40)*.25:Math.sin(ph*3)*.12),1+(rise?.25:0));claws.forEach((c,i)=>c.rotation.z=Math.sin(ph*2+i*Math.PI)*.6)}}},
  // King Rot: an ancient, rotting tower of fungus
  king(m,d){const body=group([0,0,0],part('king',b=>{b.add(stem([[0,.02],[1.62,.05],[1.6,.3],[1.28,.9],[1.1,1.6],[1.12,2.2],[1.4,2.62],[1.6,2.75]],41,.045),(x,y,z)=>{const k=blot(x,y,z,2.6),q=blot(x+5,y,z,1.1);return y<.5+k*.5?mixc('#1c130e','#5a4632',y*1.1+k*.3):q>.7?mixc('#5a4a3c','#3a1a34',(q-.7)*3.5):mixc('#5d4c38','#a8987a',k)});
      // ropes of thread climb the trunk and root it in the ground
      for(let j=0;j<15;j++){const a=j/15*TAU,p=[];for(let i=0;i<8;i++){const y=.05+i*.34,r=[1.72,1.5,1.33,1.2,1.13,1.11,1.16,1.38][i]+.05;p.push([Math.cos(a+i*.13*(j%2?1:-1))*r,y,Math.sin(a+i*.13*(j%2?1:-1))*r])}b.tube(['#8a7757','#3a2c20'],p,u=>.12-.075*u+.015*Math.sin(u*25+j),26,7)}roots(b,17,1.35,.95,.24,.3,['#5a4632','#1c130e']);
      toadstool(b,0,2.35,0,2.55,1.75,m,d,{warts:54,shape:1,sd:4,tilt:[.03,0,-.04]});b.add(SKIRT,['#8a7a62','#3a2a26'],[0,2.12,0],[1.72,.62,1.72]);
      // shelves of bracket fungus stacked on the shoulders and back
      for(const[a,y,w]of[[1.15,2.05,.85],[1.3,1.72,.68],[1.05,1.45,.5],[-1.15,2.0,.85],[-1.3,1.66,.7],[-1.0,1.38,.48],[2.4,1.6,.75],[2.7,1.2,.6],[-2.4,1.5,.72],[-2.75,1.05,.55],[3.1,1.95,.7]]){const X=Math.cos(a)*1.25,Z=Math.sin(a)*1.25,r=[0,-a,-.1];b.add(WAVY[0],(x,Y,z)=>{const q=Math.hypot(x,z);return mixc('#8a5a34','#2b1712',Math.abs(Math.sin(q*9))*.75+.15*blot(x,Y,z,5))},[X,y,Z],[w,w*.3,w*.85],r);b.add(GILLS,(x,Y)=>Y>.03?'#1c1210':'#8a7757',[X,y+.01,Z],[w*.96,w*.35,w*.82],r)}
      // no eyes: clusters of glowing vents, sunk in rotten sockets
      for(const[y,z,r]of[[2.02,.62,.05],[1.92,.5,.075],[1.84,.34,.1],[1.9,.16,.07],[1.8,.02,.055],[1.95,-.1,.045],[1.72,.6,.045],[1.86,-.42,.06],[1.7,-.5,.085],[1.56,-.62,.06],[.62,.6,.07],[.5,-.52,.08],[.8,-.74,.05]]){const R=y>1.5?1.12:1.5-y*.28,x=Math.sqrt(Math.max(.1,R*R-z*z));b.ball('#140a10',[x-.03,y,z],[.1,r*1.5,r*1.35]);b.vent(VENT,[x+.045,y,z],[.05,r,r*.85])}
      // it drips glowing spores from the rim
      for(let i=0;i<26;i++){const a=i*2.4,l=.12+.3*((i*7)%5)/4,X=Math.cos(a)*2.42,Z=Math.sin(a)*2.42;b.tube(['#6b2f5a','#3a1a34'],[[X,2.36,Z],[X,2.3-l*.5,Z],[X,2.28-l,Z]],u=>.035-.018*u,4,5);b.vent(VENT,[X,2.25-l,Z],[.036,.055,.036])}}),
      // a crown of old bronze gone green, half buried in moss and small glowing fungus
      part('king-crown',b=>{const band=warp(new THREE.CylinderGeometry(.84,.76,.42,40,3,true),v=>{const a=Math.atan2(v.z,v.x),k=1+.02*Math.sin(a*5+v.y*4);v.x*=k;v.z*=k});b.add(band,['#8a7434','#4f421c'],[0,4.13,0]);b.add(new THREE.CylinderGeometry(.79,.72,.42,40,1,true).scale(-1,1,1),['#57481f','#2b2410'],[0,4.13,0]);for(const y of[3.94,4.33])b.add(new THREE.TorusGeometry(.815,.042,7,40).rotateX(Math.PI/2),['#a38a3f','#57481f'],[0,y,0],[y>4?1.03:.96,1,y>4?1.03:.96]);
        for(let i=0;i<9;i++){const a=i/9*TAU,x=Math.cos(a)*.83,z=Math.sin(a)*.83,h=[.72,.5,.64,.2,.7,.56,.68,.34,.6][i],lean=.08*Math.sin(i*3);b.add(new THREE.ConeGeometry(1,1,5),['#8a7434','#57481f'],[x*(1+lean),4.3+h/2,z*(1+lean)],[.15,h,.06],[lean*2,-a+Math.PI/2,lean]);b.tag(-1,.2);b.ball(['#3a0f18','#10262b','#2b1a33'][i%3],[x*1.02,4.13,z*1.02],[.07,.085,.07]);b.tag();b.add(RING,'#8a7434',[x*1.03,4.13,z*1.03],[.075,.09,.07],[0,Math.PI/2-a,0])}
        b.tag(-1,.95);for(let i=0;i<60;i++){const a=i*2.4+Math.sin(i)*.3,y=3.92+.2*((i*7)%10)/10*(Math.sin(a*2)>0?1.8:.7);b.low(i%3?'#2c3a16':'#43521f',[Math.cos(a)*.85,y,Math.sin(a)*.85],[.05+.035*(i%3)/2,.03,.06],[0,-a,1.3])}b.tag();for(let i=0;i<13;i++){const a=i*2.4,x=Math.cos(a)*.88,z=Math.sin(a)*.88,y=4+.05*(i%4);b.tag(-1,.5);b.tube('#8a7757',[[x*.97,y,z*.97],[x*1.06,y+.07,z*1.06],[x*1.07,y+.15,z*1.07]],.014,4,5);b.tag();b.vent(VENT,[x*1.07,y+.16,z*1.07],[.05,.033,.05])}}));
    const mouth=part('king-mouth',b=>{b.add(sculpt([],30,20,v=>{const a=Math.atan2(v.z,v.y);v.y*=1+.1*Math.sin(a*7);v.z*=1+.07*Math.sin(a*9+1)}),(x,y,z)=>mixc('#050204','#2b0d1c',Math.hypot(y,z)**3),[-.06,0,0],[.12,.34,.56]);b.vent('#8a1f6e',[.03,-.06,0],[.02,.1,.26]);
      // threads of fungus stretch across it like teeth
      for(let i=0;i<17;i++){const z=(i/16-.5)*.98,h=.33*Math.sqrt(Math.max(.02,1-(z/.55)**2)),l=.55+.45*Math.abs(Math.sin(i*2.7));for(const s of[-1,1])b.tube(['#a8987a','#4a3a2c'],[[.03,s*h*1.05,z],[.085,s*h*(1-l*.45),z+.012*Math.sin(i)],[.06,s*h*(1-l*.85),z]],u=>.032*(1-u)+.004,5,5)}for(let i=0;i<26;i++){const a=i/26*TAU;b.low(i%2?'#3a1a2c':'#5a3a44',[0,Math.cos(a)*.35,Math.sin(a)*.57],[.07,.055,.065])}},[1.27,1.1,0]);
    const arms=[-1,1].map(s=>part('king-arm'+s,b=>{const P=[[0,0,0],[.15,-.3,s*.75],[.65,-.4,s*1.05],[1.05,.02,s*1.0]];b.tube((x,y,z)=>mixc('#4a3a2a','#a8987a',blot(x,y,z,4)),P,u=>.25-.09*u+.02*Math.sin(u*21),30,14);for(let j=0;j<6;j++){const c=new THREE.CatmullRomCurve3(P.map(p=>V(...p)));b.tube(ROOTY,Array.from({length:14},(_,i)=>{const u=i/13,p=c.getPointAt(u),q=u*7+j*1.05,r=.24-.07*u;return[p.x+Math.cos(q)*r*.5,p.y+Math.sin(q)*r,p.z+Math.cos(q)*r*.7]}),u=>.055-.03*u,34,6)}
      b.ball(['#8a7757','#4a3a2a'],[1.1,.1,s*1],[.25,.22,.24]);for(let i=0;i<4;i++){const q=(i-1.5)*.24;b.tube(['#8a7757','#15100c'],[[1.18,.16,s+q*.6],[1.42,.36,s+q*1.2],[1.5,.62,s+q*1.35],[1.38,.86,s+q*1.2]],u=>.085*(1-u)**.8+.006,14,8)}for(const[x,y,r]of[[.12,-.12,.3],[.45,-.3,.22]])b.add(WAVY[1],(X,Y,Z)=>mixc('#2b1712','#8a5a34',Math.hypot(X,Z)),[x,y,s*(x<.2?.5:.98)],[r,r*.35,r],[0,0,.1]);for(const[x,y,z]of[[.3,-.1,.95],[.75,-.12,1.12],[.2,-.05,.72]])b.vent(VENT,[x,y+.06,s*z],[.04,.04,.04])},[.1,1.75,s*1.0]));body.add(mouth,...arms);
    return{root:group([0,0,0],body),tick(f,ph,t){const tell=f.tell>0,k=f.mad?1.6:1;body.rotation.x=Math.sin(ph*.7*k)*.045;body.position.y=Math.abs(Math.sin(ph*.7*k))*.08;f._a=lerp(f._a||0,tell?1:0,.14);arms.forEach((a,i)=>{a.rotation.z=f._a*1.15+Math.sin(t*2+i*2)*.12;a.rotation.y=(i?-1:1)*f._a*.25});mouth.scale.set(1,1+f._a*.75+(f.mad?.25:0),1);body.scale.set(1+f._a*.03,1-f._a*.05,1+f._a*.03)}}}};
const TALL={aphid:.75,mini:.85,puff:1.1,boar:1.3,cap:1.85,twin:1.4,mole:1.25,king:5};

/* ---------- things on the ground ---------- */
const disc=new THREE.RingGeometry(.001,1,40,5).rotateX(-Math.PI/2),hoop=new THREE.RingGeometry(.93,1,56).rotateX(-Math.PI/2),rim=new THREE.RingGeometry(.8,1,40).rotateX(-Math.PI/2);
function pool(make){const all=[];let n=0;return{start(){n=0},get(){if(n===all.length){const m=make();scene.add(m);all.push(m)}const m=all[n++];m.visible=true;return m},end(){for(let i=n;i<all.length;i++)all[i].visible=false}}}
// hug: lift every point of a flat shape by the height of the ground under it
const hug=m=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uField:U.uField});s.vertexShader='uniform vec2 uField;\n'+LAND+s.vertexShader.replace('#include <project_vertex>','vec4 hw=modelMatrix*vec4(transformed,1.);hw.y+=groundY(hw.xz)+.03;vec4 mvPosition=viewMatrix*hw;gl_Position=projectionMatrix*mvPosition;')};m.customProgramCacheKey=()=>'hug';return m};
const flat=(g,x={},high)=>()=>{const m=new THREE.Mesh(g,glow({transparent:true,depthWrite:false,side:THREE.DoubleSide,...x}));if(!high)hug(m.material);m.renderOrder=2;return m};
const rings=pool(flat(rim)),marks=pool(flat(disc)),hoops=pool(flat(hoop)),booms=pool(flat(BALL,{side:THREE.FrontSide},true));
// the wall of light on King Rot's shock ring: bright at the ground, gone at the top
const shocks=pool(flat((()=>{const g=new THREE.CylinderGeometry(1,1,1,72,1,true).translate(0,.5,0),P=g.attributes.position,c=[];for(let i=0;i<P.count;i++){const k=P.getY(i)>.5?0:1;c.push(k,k*.12,k*.36)}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));return g})(),{vertexColors:true,heat:1.6,blending:THREE.AdditiveBlending}));
// Marks that a fight leaves on the ground: 48 patches that bend with it. Kind 0 is a burnt crater with ash, 1 is mud thrown up, 2 is grass trodden into the dirt.
// Each kind has its own share of the patches and uses its oldest one again, which fades away first.
const decals=(()=>{const N=[20,16,12],FIRST=[0,20,36],n=48,g=new THREE.PlaneGeometry(2,2,9,9).rotateX(-Math.PI/2),info=new Float32Array(n*4),at=new THREE.InstancedBufferAttribute(info,4);g.setAttribute('mark',at);
  const m=new THREE.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:.95,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader='attribute vec4 mark;varying vec4 vMark;varying vec2 vAt,vW;uniform vec2 uField;\n'+LAND+s.vertexShader.replace('#include <project_vertex>','vMark=mark;vAt=position.xz;vec4 hw=instanceMatrix*vec4(transformed,1.);hw.y=groundY(hw.xz)+.012;vW=hw.xz;vec4 mvPosition=viewMatrix*hw;gl_Position=projectionMatrix*mvPosition;').replace('#include <worldpos_vertex>','vec4 worldPosition=hw;');
    s.fragmentShader='varying vec4 vMark;varying vec2 vAt,vW;uniform sampler2D uMud;\n'+NOISE+BUMP+s.fragmentShader.replace('#include <color_fragment>',`
      vec3 mud=texture2D(uMud,vW*.5+vMark.z).rgb;float r=length(vAt),a=atan(vAt.y,vAt.x),n=fbm(vW*1.9+vMark.z*7.),s=fbm(vec2(a*1.9+vMark.z*9.,r*.7)),al,h=0.;vec3 c;
      if(vMark.x<.5){float e=r+(n-.5)*.45+(s-.5)*.5;al=smoothstep(.98,.4,e);float ash=smoothstep(.5,.78,n*.6+grain(vW*.5)*.5)*smoothstep(.15,.5,e);c=mix(vec3(.008,.007,.006),vec3(.13,.12,.11),ash*.75)*(.4+1.1*mud.r);h=smoothstep(.1,.55,e)*.09;}
      else if(vMark.x<1.5){float e=r+(s-.5)*.95;al=smoothstep(.85,.55,e)*(.55+.45*smoothstep(.3,.55,n));c=vec3(.085,.058,.036)*(.35+1.2*mud.r);h=al*.03;}
      else{float e=r+(n-.5)*.9;al=smoothstep(.8,.3,e)*.72;c=vec3(.1,.075,.045)*(.4+1.1*mud.r);}
      vec2 slope=(mud.gb*2.-1.)*.5*.05*${SLOPE.toFixed(1)},hd=vec2(dFdx(h)+dot(slope,dFdx(vW)),dFdy(h)+dot(slope,dFdy(vW)));diffuseColor.rgb=c;diffuseColor.a=al*vMark.y;if(diffuseColor.a<.01)discard;`)
      .replace('#include <normal_fragment_maps>','normal=tilt(normal,-vViewPosition,hd,faceDirection);')};
  const k=new THREE.InstancedMesh(g,m,n),slots=Array.from({length:n},()=>null),turnN=[0,0,0];k.frustumCulled=false;k.receiveShadow=true;k.renderOrder=1;scene.add(k);notMirrored.push(k);for(let i=0;i<n;i++)k.setMatrixAt(i,M4.makeScale(0,0,0));
  return{mesh:k,slots,add(kind,x,z,r,turn=rnd(TAU),long=1){const i=FIRST[kind]+turnN[kind]++%N[kind];slots[i]={born:turnN[kind],a:0};info.set([kind,0,rnd(),0],i*4);k.setMatrixAt(i,M4.compose(PO.set(x,0,z),QU.setFromAxisAngle(UP,turn),SC.set(r*long,1,r)));k.instanceMatrix.needsUpdate=true},
    clear(){slots.fill(null);for(let i=0;i<n;i++)info[i*4+1]=0;at.needsUpdate=true},
    step(dt){for(let i=0;i<n;i++){const s=slots[i];if(!s)continue;const d=i<20?0:i<36?1:2,old=turnN[d]-s.born;s.a=Math.min(1,s.a+dt*8);info[i*4+1]=s.a*clamp((N[d]-old)/3,0,1)}at.needsUpdate=true}}})();
// fire also burns the grass: it stays short and black for a while
const burn=new Float32Array(CX*CY);function scorch(x,y,r){decals.add(0,PX(x),PZ(y),r*S*.95);const a=Math.max(0,(x-r)/40|0),b=Math.min(CX-1,(x+r)/40|0),c=Math.max(0,(y-r)/40|0),d=Math.min(CY-1,(y+r)/40|0);for(let j=c;j<=d;j++)for(let i=a;i<=b;i++)burn[j*CX+i]=Math.max(burn[j*CX+i],clamp(1.35-Math.hypot((i+.5)*40-x,(j+.5)*40-y)/r*1.1,0,1))}
// a root on the ground from one point to another, with light running along it
const rootLine=(x,z,X,Z,grow,seed,thick,t)=>{const l=Math.hypot(X-x,Z-z)||1,nx=-(Z-z)/l,nz=(X-x)/l,n=Math.max(4,Math.min(16,l*2.2|0)),at=u=>{const w=Math.sin(u*9+seed)*.24*Math.sin(u*Math.PI);return[x+(X-x)*u+nx*w,z+(Z-z)*u+nz*w]};let[a,b]=at(0);
  for(let i=1;i<=n;i++){const u=i/n*grow,[c,d]=at(u),r=thick*(1.15-u*.5);dv.set(c-a,0,d-b);const len=dv.length()||.01;sw.root.put((a+c)/2,groundY((a+c)/2,(b+d)/2)+.05+.03*Math.sin(u*20+seed),(b+d)/2,r,'#4a3a28',QU.setFromUnitVectors(UP,dv.divideScalar(len)),len*1.12,r);a=c;b=d}
  for(let i=0;i<2;i++){const u=(t*.45+i/2+seed)%1*grow,[c,d]=at(u);sw.pulse.put(c,.11+groundY(c,d),d,thick*1.25,'#8dff9a')}};
// two lights that jump to whatever is brightest: one for shots and beams, one for fire and blasts (Ultra and High)
const flashes=[0,1].map(()=>{const l=new THREE.PointLight('#ffffff',0,13,1.8);scene.add(l);return l}),dim=[0,0];
function light(i,x,y,z,c,power){if(power>dim[i]){dim[i]=power;flashes[i].position.set(x,y,z);flashes[i].color.set(c)}}
const beams=pool(()=>{const g=new THREE.Group();for(const[r,c,a]of[[.3,'#ffb91f',.45],[.17,'#ffe98a',.8],[.07,'#ffffff',1]]){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,1,14,1,true).rotateZ(-Math.PI/2).translate(.5,0,0),glow({color:c,transparent:true,opacity:a,depthWrite:false,heat:2.4,blending:a<1?THREE.AdditiveBlending:THREE.NormalBlending}));m.userData.a=a;g.add(m)}return g});
const whips=pool(()=>{const m=part('whip',b=>{const line=[[.3,0,0],[1.2,.18,.25],[2.4,.05,.3],[3.5,-.1,-.15]],c=new THREE.CatmullRomCurve3(line.map(p=>V(...p)));b.tube(BRIAR,line,u=>.095*(1-u*.8)+.01*Math.sin(u*70),44,8);b.tube(['#5a6b35','#2f3f1e'],Array.from({length:30},(_,i)=>{const u=i/29,p=c.getPointAt(u);return[p.x,p.y+Math.cos(u*26)*.1*(1-u*.7),p.z+Math.sin(u*26)*.1*(1-u*.7)]}),u=>.03-.02*u,60,5);
  for(let i=0;i<40;i++){const u=.02+i/42,p=c.getPointAt(u),a=i*2.4,n=V(.5,Math.cos(a),Math.sin(a)).normalize(),r=.1*(1-u*.8);b.tag(-1,1.38);needle(b,['#a3ad8f',SPINE],[p.x+n.x*(r+.04),p.y+n.y*(r+.04),p.z+n.z*(r+.04)],n,.17-.07*u,.026-.012*u)}b.tag(.45);for(let i=0;i<7;i++)b.add(SERRATE,PEEL,[.6+i*.4,.14,.2],[.38,.4,.2],[0,i%2?1:-1,.5]);b.tag()});m.userData.green=m.material;return m}),LASH=paint({kind:'plant',color:'#ffd86a',emissive:'#ffb01f',emissiveIntensity:1.1,sss:.5});
const SEED=paint({kind:'wax',roughness:.25,clearcoat:.55,clearcoatRoughness:.2,sss:.4,tint:'#ffd36a',emissive:'#d98a1f',emissiveIntensity:.5});
const seeds=pool(()=>part('seed',b=>{b.ball(['#c9a552','#8a6424'],[0,0,0],[.12,.18,.1]);b.leaf(PEEL,[0,.15,0],.28,.18,[0,.3,.7]);b.leaf(PEEL,[0,.15,0],.24,.16,[0,3.3,.7])},[0,0,0],SEED));
const shade=(()=>{const e=document.createElement('canvas');e.width=e.height=64;const c=e.getContext('2d'),g=c.createRadialGradient(32,32,4,32,32,31);g.addColorStop(0,'#000000aa');g.addColorStop(.6,'#00000066');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,64,64);const s=swarm(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(e),color:'#0c3014',transparent:true,depthWrite:false}),90);s.m.renderOrder=1;s.m.material.color.set('#0c3014');return s})();
// rain: streaks in a box around the viewpoint; the ones that leave it come back in on the other side
const RAIN=900,rain=(()=>{const m=new THREE.MeshBasicMaterial({color:'#dcebf5',transparent:true,opacity:.34,depthWrite:false}),n=new THREE.InstancedMesh(new THREE.BoxGeometry(.011,.62,.011),m,RAIN),q=new THREE.Matrix4();
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader='uniform float uT;uniform vec3 uEye;\n'+s.vertexShader.replace('#include <project_vertex>',`vec3 box=vec3(24.,13.,24.),at=vec3(instanceMatrix[3]);at=mod(at+vec3(-2.6,-16.*(.85+.3*fract(at.x*7.1)),-1.)*uT-uEye,box)-box*.5;transformed.xz+=vec2(.16,.06)*transformed.y;
    vec4 mvPosition=viewMatrix*vec4(uEye+at+transformed,1.);gl_Position=projectionMatrix*mvPosition;`)};
  for(let i=0;i<RAIN;i++)n.setMatrixAt(i,q.makeTranslation(rnd(24),rnd(13),rnd(24)));n.frustumCulled=false;n.visible=false;n.renderOrder=4;scene.add(n);notMirrored.push(n);return n})();
const spot=new THREE.Mesh(hoop,hug(glow({transparent:true,depthTest:false,depthWrite:false})));spot.renderOrder=3;scene.add(spot);
const shells=[0,1,2].map(()=>{const m=part('shell',b=>{b.ball(['#a35a22','#6b3010'],[0,0,0],[.1,.42,.2]);for(const s of[-1,1])b.ball(['#94501e','#5f2a0e'],[-.03,0,s*.19],[.085,.38,.15])});scene.add(m);return m});

/* ---------- keeping models in step with the rules ---------- */
const fumes=[];const foes=new Map(),turrets=new Map(),nuts=new Map(),lobs=new Map(),debris=new Map(),spare={},dying=[];let tick=0;
function sync(map,list,key,make,place,gone){for(const q of list){let m=map.get(q);if(!m){const k=key(q);m=spare[k]?.pop()||make(q);m.key=k;map.set(q,m);scene.add(m.root);m.root.visible=true;m.root.scale.setScalar(1);m.mat=undefined;m.fresh=true}m.seen=tick;place(q,m);m.fresh=false}
  for(const[q,m]of map)if(m.seen!==tick){map.delete(q);if(gone)gone(q,m);else free(m)}}
const free=m=>{scene.remove(m.root);(spare[m.key]||=[]).push(m)};
const hero=farmer();hero.root.visible=false;hero.root.scale.setScalar(1.12);scene.add(hero.root);

/* ---------- viewpoint and aiming ---------- */
const view={late:0,warm:0,yaw:-Math.PI/2,pitch:-.12,x:0,z:0,back:3.9,hero:null,aimH:.9,aimD:10,locked:false,lostAt:-1e9,mark:0,target:null,tac:false,up:0,cx:0,cy:0},dir=V(),eye=V(),ray=V();
// up runs from 0 (behind the farmer) to 1 (the tactical view, high above the farm)
function setEye(){const u=view.up*view.up*(3-2*view.up),pitch=lerp(view.pitch,-1.13,u),c=Math.cos(pitch);dir.set(Math.cos(view.yaw)*c,Math.sin(pitch),Math.sin(view.yaw)*c);const rx=-Math.sin(view.yaw)*.85*(1-u),rz=Math.cos(view.yaw)*.85*(1-u),x=view.x*(1-u*.6),z=view.z*(1-u*.6);let b=lerp(view.back,35,u);const at=q=>eye.set(x+rx-dir.x*q,1.72*(1-u)-dir.y*q,z+rz-dir.z*q);at(b);
  const k=G.boss;if(k&&u<.05)for(;b>1.2&&Math.hypot(eye.x-PX(k.x),eye.z-PZ(k.y))<2.75;b-=.15)at(b);if(eye.y<.35)eye.y=.35}
const box=f=>{const q=f.r/FOES[f.k].r*1.12;return f.k==='crow'?[(f._h||1.5)-.35,(f._h||1.5)+.45]:[0,TALL[f.k]*q]};
// find what the crosshair is on, then tell the rules to aim there
function aim(){
  // from above, the plant points at the place on the ground under the cursor
  if(view.tac){if(!view.locked){view.cx=mouse.x;view.cy=mouse.y}ray.set(view.cx/innerWidth*2-1,1-view.cy/innerHeight*2,.5).unproject(camera).sub(camera.position);const l=ray.y<-.01?-camera.position.y/ray.y:60,x=camera.position.x+ray.x*l,z=camera.position.z+ray.z*l;
    view.target=null;input.ax=clamp(x/S+W/2,0,W);input.ay=clamp(z/S+H/2,0,H);view.aimH=.5;view.aimD=Math.max(1.5,Math.hypot(input.ax-G.p.x,input.ay-G.p.y)*S);return}
  const p=G.p,hx=PX(p.x),hz=PZ(p.y);setEye();let best=1e9,hit=null;const L=Math.hypot(dir.x,dir.z),ux=dir.x/L,uz=dir.z/L;
  for(const f of G.foes){if(f.dead||f.under)continue;const x=PX(f.x)-eye.x,z=PZ(f.y)-eye.z,u=x*ux+z*uz,v=x*uz-z*ux,r=f.r*S*1.1+.12;if(u<view.back*.8||Math.abs(v)>r)continue;const y=eye.y+dir.y/L*u,[a,b]=box(f);if(y<a-.2||y>b+.2||u>best)continue;best=u;hit=f}
  view.target=hit;let x,z;
  if(hit){x=lerp(eye.x+ux*best,PX(hit.x),.4);z=lerp(eye.z+uz*best,PZ(hit.y),.4);view.aimH=eye.y+dir.y/L*best}
  else{const g=dir.y<-.01?Math.min(24,-eye.y/dir.y*L):24;x=eye.x+ux*g;z=eye.z+uz*g;view.aimH=Math.max(.05,eye.y+dir.y/L*g)}
  // never aim behind yourself when looking down at your feet
  const f=(x-hx)*Math.cos(view.yaw)+(z-hz)*Math.sin(view.yaw);if(f<1.3){x+=Math.cos(view.yaw)*(1.3-f);z+=Math.sin(view.yaw)*(1.3-f)}
  view.aimD=Math.hypot(x-hx,z-hz);input.ax=x/S+W/2;input.ay=z/S+H/2}
// W always walks away from the viewpoint
function steer(){const x=input.x,y=input.y,c=Math.cos(view.yaw),s=Math.sin(view.yaw);input.x=-s*x-c*y;input.y=c*x-s*y}
function look(dx,dy){if(view.tac){view.cx=clamp(view.cx+clamp(dx,-160,160)*1.2,8,innerWidth-8);view.cy=clamp(view.cy+clamp(dy,-160,160)*1.2,8,innerHeight-8);return}
  view.yaw+=clamp(dx,-160,160)*.0025;view.pitch=clamp(view.pitch-clamp(dy,-160,160)*.0022,-.95,.5)}
// the rules call this every frame; dt is real time, because the game itself runs slowly up here
function tactical(on,dt){if(on&&!view.tac){view.cx=innerWidth/2;view.cy=innerHeight/2}view.tac=on;view.up=clamp(view.up+(on?dt*3.4:-dt*4.5),0,1);if(G.mode!=='play'&&G.mode!=='pause')view.up=0}
function lock(){try{const r=cv.requestPointerLock?.();r?.catch?.(()=>{})}catch(e){}}
const free2=()=>{if(document.pointerLockElement)document.exitPointerLock()};
document.addEventListener('pointerlockchange',()=>{const was=view.locked;view.locked=document.pointerLockElement===cv;if(was&&!view.locked&&view.on&&G.mode==='play'){view.lostAt=performance.now();o.pause()}});

/* ---------- the picture ---------- */
// the farm upside down, seen from below the ground, for puddles and the pond
let mirrorRT=null;const mirrorCam=new THREE.PerspectiveCamera(),q4=new THREE.Vector4(),plane=new THREE.Plane();
function mirror(){
  mirrorCam.position.set(camera.position.x,-camera.position.y,camera.position.z);const d=camera.getWorldDirection(dv);mirrorCam.up.set(0,1,0);mirrorCam.lookAt(camera.position.x+d.x,-camera.position.y-d.y,camera.position.z+d.z);mirrorCam.updateMatrixWorld();
  mirrorCam.projectionMatrix.copy(camera.projectionMatrix);U.uMirrorM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
  // tilt the near plane so that nothing under the ground is drawn
  plane.set(UP,.02).applyMatrix4(mirrorCam.matrixWorldInverse);const e=mirrorCam.projectionMatrix.elements,n=plane.normal;q4.set((Math.sign(n.x)+e[8])/e[0],(Math.sign(n.y)+e[9])/e[5],-1,(1+e[10])/e[14]);const k=2/(n.x*q4.x+n.y*q4.y+n.z*q4.z+plane.constant*q4.w);e[2]=n.x*k;e[6]=n.y*k;e[10]=n.z*k+1;e[14]=plane.constant*k;
  mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();const seen=notMirrored.filter(m=>m.visible);for(const m of seen)m.visible=false;gl.setRenderTarget(mirrorRT);gl.render(scene,mirrorCam);gl.setRenderTarget(null);for(const m of seen)m.visible=true}
function picture(){gl.info.reset();const m=LEVELS[quality].mirror>0;if(m){mirror();gl.shadowMap.autoUpdate=false}if(LEVELS[quality].post){effects();composer.render(0)}else gl.render(scene,camera);gl.shadowMap.autoUpdate=true} // the mirror picture already drew this frame's shadows

// Dust and pollen in a box of 22 meters that moves along with the viewpoint; it lights up toward the sun. Over mold and in the eclipse it turns into glowing spores.
const motes=(()=>{const n=240,g=new THREE.BufferGeometry(),p=new Float32Array(n*3);for(let i=0;i<n*3;i++)p[i]=Math.random();g.setAttribute('position',new THREE.BufferAttribute(p,3));
  const m=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:{...U,uSunW:{value:sunDir},uSunC:{value:sun.color},uEcl:{value:0},uTall:{value:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
    vertexShader:`uniform vec3 uEye,uSunW,uSunC;uniform vec2 uField;uniform sampler2D uState;uniform float uT,uEcl,uTall,uNight;varying vec3 vC;void main(){vec3 s=position,box=vec3(22.,6.,22.),w=vec3(s.x*22.+uT*.22+sin(uT*.5+s.z*40.)*.35,s.y*6.+sin(uT*.35+s.x*50.)*.4+uT*.05,s.z*22.+cos(uT*.4+s.x*30.)*.35),c=vec3(uEye.x,3.,uEye.z);
      w=c+mod(w-c+box*.5,box)-box*.5;vec3 d=w-uEye;float l=length(d),t=max(0.,dot(d/l,uSunW)),m=step(abs(w.x),uField.x*.5)*step(abs(w.z),uField.y*.5)*textureLod(uState,w.xz/uField+.5,0.).g,g=max(m*.9*smoothstep(2.6,.6,w.y),uEcl);
      float tw=.55+.45*sin(uT*1.7+s.x*90.);vC=mix(uSunC*(.05+.9*pow(t,6.))*(1.-uNight*.6),vec3(.62,.16,.85)*1.1,g)*tw*smoothstep(11.,7.,l)*smoothstep(.7,1.8,l);vec4 v=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((.011+.012*s.y+.014*g)*uTall*projectionMatrix[1][1]/-v.z,1.,16.);}`,
    fragmentShader:'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*pow(max(0.,1.-r),1.6),1.);}'}));m.frustumCulled=false;scene.add(m);notMirrored.push(m);return m})();

/* ---------- screen effects ---------- */
// Order: draw the farm into a picture with depth, add contact shading, sun shafts and spore haze, blur fast turns, add glow, then grade the colors and smooth the edges.
// Everything that needs depth reads the same depth picture. It has no multisampling, because WebGL2 cannot combine that with a depth texture; FXAA smooths the edges instead.
const HALF={type:THREE.HalfFloatType,samples:0,depthBuffer:false},shot=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:0});shot.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);shot.depthTexture.format=THREE.DepthFormat;
const E={tDepth:{value:shot.depthTexture},tShot:{value:shot.texture},uInvProj:{value:new THREE.Matrix4()},uInvView:{value:new THREE.Matrix4()},uPrev:{value:new THREE.Matrix4()},uLens:{value:new THREE.Vector2()},uPixel:{value:new THREE.Vector2()},uSunAt:{value:V()},uSunColor:{value:col('#ffd9a0')},uShafts:{value:0},uAO:{value:1},uHaze:{value:1},uRoll:{value:0},uBlur:{value:0},
  uShadowTint:{value:V(.93,1.02,1.05)},uLightTint:{value:V(1.04,1.01,.95)},uSat:{value:1},uContrast:{value:.18},uLift:{value:1},uVignette:{value:.24},uMist:{value:1},uFar:{value:1},uFogC:{value:scene.fog.color},uSunW:{value:sunDir},uFocus:{value:1},uGrain:{value:0},uFlare:{value:0},uHurt:{value:0},uNight:U.uNight,uState:U.uState,uField:U.uField,uNoise:U.uNoise,uT:U.uT};
const SEE=`varying vec2 vUv;uniform sampler2D tDepth;uniform mat4 uInvProj,uInvView;uniform vec2 uPixel,uLens;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 seen(vec2 uv){vec4 q=uInvProj*vec4(uv*2.-1.,textureLod(tDepth,uv,0.).r*2.-1.,1.);return q.xyz/q.w;}
`,QUAD='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const screen=(name,frag,extra={},x={})=>new THREE.ShaderMaterial({name,uniforms:{...E,tDiffuse:{value:null},...extra},vertexShader:QUAD,fragmentShader:frag,depthTest:false,depthWrite:false,toneMapped:false,...x});
// contact shading: from each point, look around in twelve directions, six close by and six farther out, and see how much of the view is blocked by something close
const aoRT=new THREE.WebGLRenderTarget(4,4,HALF),aoMat=screen('contact shading',SEE+`void main(){
  if(texture2D(tDepth,vUv).r>=.99999){gl_FragColor=vec4(1.,1e3,0.,1.);return;}
  vec3 P=seen(vUv),a=seen(vUv+vec2(uPixel.x,0.))-P,b=P-seen(vUv-vec2(uPixel.x,0.)),c=seen(vUv+vec2(0.,uPixel.y))-P,d=P-seen(vUv-vec2(0.,uPixel.y));
  vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));float turn=ign(gl_FragCoord.xy)*6.2832,sum=0.;
  for(int i=0;i<12;i++){float R=i<6?.28:.9,f=(mod(float(i),6.)+.7)/6.,t=turn+float(i)*2.39996;vec2 r=min(vec2(i<6?.06:.16),R*uLens*.5/-P.z);vec3 D=seen(vUv+vec2(cos(t),sin(t))*r*f)-P;float l=dot(D,D);sum+=max(0.,dot(N,D)/sqrt(l+1e-5)-.14)*(1.-smoothstep(R*R*.5,R*R*2.2,l));}
  gl_FragColor=vec4(mix(1.-.48*min(1.4,sum*.36),1.,smoothstep(26.,44.,-P.z)),-P.z,0.,1.);}`);
// sun shafts: walk from each pixel toward the sun and count how often open sky is seen on the way
const rayRT=new THREE.WebGLRenderTarget(4,4,HALF),rayMat=screen('sun shafts',SEE+`uniform vec3 uSunAt;uniform float uShafts;void main(){
  vec2 to=uSunAt.xy-vUv;float far=length(to*vec2(uLens.y/uLens.x,1.));to*=min(1.,.85/max(far,1e-3))/28.;vec2 q=vUv+to*ign(gl_FragCoord.xy);float sum=0.,w=1.;
  for(int i=0;i<28;i++){if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)sum+=step(.99999,textureLod(tDepth,q,0.).r)*w;w*=.965;q+=to;}
  gl_FragColor=vec4(vec3(sum/18.*uShafts*exp(-far*2.6)*.42),1.);}`);
const airMat=screen('air',SEE+NOISE+`uniform sampler2D tShot,tAO,tRays,uState;uniform vec2 uField;uniform vec3 uSunColor,uFogC,uSunW;uniform float uAO,uHaze,uNight,uT,uMist,uFar;void main(){
  vec3 c=min(texture2D(tShot,vUv).rgb,vec3(3.2)),P=seen(vUv);float z=-P.z,ao=0.,w=0.,ray=0.;
  // the shading and the shafts are half size: blend the nearby samples that lie at the same depth
  for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){vec2 q=vUv+(vec2(i,j)-.5)*uPixel*2.;vec2 s=textureLod(tAO,q,0.).rg;float k=exp(-abs(s.g-z)*5./(1.+z*.12))+1e-4;ao+=s.r*k;w+=k;ray+=textureLod(tRays,q,0.).r;}
  bool sky=texture2D(tDepth,vUv).r>=.99999;if(!sky)c*=mix(1.,ao/w,uAO);
  // spores hang in a low layer over the mold; add up a few steps of the way through it
  vec3 eye=uInvView[3].xyz,at=(uInvView*vec4(P,1.)).xyz,d=at-eye;
  // fog lies on the ground and gets thinner with height, added up exactly along the line of sight; it drifts, and glows toward the sun. Farther out the air itself turns things pale.
  {float len=length(d),far=max(0.,len-10.)/len,y=d.y*.5,y0=eye.y*.5,thick=.017*uMist*exp(-y0)*(abs(y)<1e-3?1.:(1.-exp(-min(y,40.)))/y)*len*far;vec3 dir=d/len;
   thick*=.55+.9*textureLod(uNoise,at.xz*.011+vec2(uT*.006,uT*.002),0.).r;float fog=1.-exp(-thick),hz=sky?0.:1.-exp(-max(0.,len-30.)*.0036*uFar),s=max(0.,dot(dir,uSunW));
   vec3 F=uFogC*.92+uSunColor*(pow(s,5.)*.22+pow(s,40.)*.3)*(1.-uNight*.5);c=mix(c,F*vec3(.95,1.,1.08),hz*.8);c=mix(c,F,min(.94,fog));}
  float top=1.,t0=0.,t1=1.;if(eye.y>top)t0=d.y<0.?(top-eye.y)/d.y:1.;if(at.y>top&&d.y>0.)t1=min(1.,(top-eye.y)/d.y);t1=min(t1,26./length(d));
  if(uHaze>0.&&t1>t0){float fog=0.,k=(t1-t0)/6.,t=t0+k*ign(gl_FragCoord.xy);for(int i=0;i<6;i++){vec3 q=eye+d*t;float g=textureLod(uState,q.xz/uField+.5,0.).g*step(abs(q.x),uField.x*.5)*step(abs(q.z),uField.y*.5);if(g>.01)fog+=g*textureLod(uNoise,(q.xz*.9+vec2(uT*.12,q.y*.8-uT*.1))*.125,0.).r*(1.-q.y/top);t+=k;}
    fog=1.-exp(-fog*k*length(d)*.55*uHaze);c=mix(c,vec3(.42,.16,.62)*(.55+uNight*.5),fog*.55);}
  gl_FragColor=vec4(c+uSunColor*uSunColor*ray/16.,1.);}`,{tAO:{value:aoRT.texture},tRays:{value:rayRT.texture}});
class AirPass extends Pass{constructor(){super();this.quad=new FullScreenQuad(airMat)}
  draw(mat,to){gl.setRenderTarget(to);this.quad.material=mat;this.quad.render(gl)}
  setSize(w,h){aoRT.setSize(w>>1,h>>1);rayRT.setSize(w>>1,h>>1)}
  render(r,write){this.draw(aoMat,aoRT);if(E.uShafts.value>0)this.draw(rayMat,rayRT);else if(this.lit){gl.setRenderTarget(rayRT);gl.clear()}this.lit=E.uShafts.value>0;this.draw(airMat,this.renderToScreen?null:write)}}
// The farm as it was drawn last frame tells how far each point moved on the screen. You and what is next to you stay sharp.
const blurMat=screen('motion blur',SEE+`uniform sampler2D tDiffuse;uniform mat4 uPrev;uniform float uBlur,uRoll;void main(){
  vec3 P=seen(vUv);vec4 was=uPrev*uInvView*vec4(P,1.);vec2 v=(vUv-(was.xy/was.w*.5+.5))*mix(uBlur,.55,uRoll)+(vUv-.5)*.035*uRoll;v*=smoothstep(4.6,7.5,-P.z);
  float px=length(v/uPixel);v*=min(1.,14./max(px,1e-3));vec3 c=texture2D(tDiffuse,vUv).rgb;if(px>.6){float j=ign(gl_FragCoord.xy)-.5;for(int i=1;i<8;i++)c+=textureLod(tDiffuse,vUv-v*((float(i)+j)/8.),0.).rgb;c/=8.;}gl_FragColor=vec4(c,1.);}`);
// A soft lens: hills, trees and sky behind the fight are a little out of focus. Near things keep their sharp edges, because only far points are mixed in.
const lensMat=screen('depth blur',SEE+`uniform sampler2D tDiffuse;uniform float uFocus;void main(){
  vec3 c=texture2D(tDiffuse,vUv).rgb;float z=-seen(vUv).z,k=smoothstep(26.,75.,z)*uFocus;if(k>.02){float w=1.,t=ign(gl_FragCoord.xy)*6.2832;vec2 r=vec2(uPixel.x/uPixel.y,1.)*.0052*k;
   for(int i=0;i<14;i++){float a=t+float(i)*2.39996;vec2 q=vUv+vec2(cos(a),sin(a))*r*sqrt((float(i)+.5)/14.);float g=smoothstep(22.,28.,-seen(q).z);c+=min(textureLod(tDiffuse,q,0.).rgb,vec3(3.))*g;w+=g;}c/=w;}
  gl_FragColor=vec4(c,1.);}`);
// The finished picture, like 35 mm film: color, fine grain, dark corners, a hint of color at the edges, and a flare when you look toward the open sun.
const gradeMat=screen('color',`#include <tonemapping_pars_fragment>
varying vec2 vUv;varying float vSun;uniform sampler2D tDiffuse;uniform vec3 uShadowTint,uLightTint,uSunColor,uSunAt;uniform vec2 uPixel;uniform float uSat,uContrast,uLift,uVignette,uHurt,uGrain;void main(){
  vec2 o=(vUv-.5)*dot(vUv-.5,vUv-.5)*.0072;vec3 raw=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);
  if(vSun>.002){vec2 A=vec2(uPixel.y/uPixel.x,1.),s=(vUv-uSunAt.xy)*A,m=(uSunAt.xy-.5)*A,p=(vUv-.5)*A;float r=length(s);raw+=uSunColor*vSun*(.17*exp(-r*5.)+.16*exp(-r*r*900.)+.05*exp(-abs(s.y)*130.)*exp(-abs(s.x)*3.5));
   float g1=length(p+m*.45),g2=length(p+m*.9),g3=length(p-m*.35);raw+=vSun*(vec3(.006,.008,.005)*smoothstep(.085,.03,g1)+vec3(.008,.005,.0035)*smoothstep(.07,0.,abs(g2-.13))+vec3(.005,.006,.009)*smoothstep(.045,.01,g3));}
  vec3 c=CustomToneMapping(max(raw,0.)*uLift);c=sRGBTransferOETF(vec4(c,1.)).rgb;float l=dot(c,vec3(.2126,.7152,.0722));
  c*=mix(uShadowTint,uLightTint,smoothstep(.12,.78,l));c=mix(c,c*c*(3.-2.*c),uContrast);c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,uSat);
  vec2 q=vUv-.5;float e=dot(q,q)*2.;c*=1.-uVignette*smoothstep(.25,1.05,e);c=mix(c,vec3(.72,.04,.12),uHurt*smoothstep(.12,.95,e));
  if(uGrain>0.){vec2 g=floor(gl_FragCoord.xy);float a=fract(sin(dot(g+uGrain*vec2(37.,17.),vec2(12.9898,78.233)))*43758.55),b=fract(sin(dot(g+uGrain*vec2(11.,59.),vec2(39.346,11.135)))*24634.63);c+=(a+b-1.)*.02*(1.25-l);}gl_FragColor=vec4(clamp(c,0.,1.),1.);}`,{},{vertexShader:`varying vec2 vUv;varying float vSun;uniform sampler2D tDepth;uniform vec3 uSunAt;uniform float uFlare;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);
  // how much of the sun is not hidden behind something
  vSun=0.;if(uFlare>0.)for(int i=0;i<16;i++){float a=float(i)*2.4;vec2 q=uSunAt.xy+vec2(cos(a),sin(a)*1.7)*.011*sqrt(float(i)/16.);if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)vSun+=step(.99999,textureLod(tDepth,q,0.).r)/16.;}vSun*=uFlare;}`});
class FarmPass extends RenderPass{constructor(){super(scene,camera);this.needsSwap=false}setSize(w,h){shot.setSize(w|0,h|0)}render(r){r.setRenderTarget(shot);r.render(this.scene,this.camera)}}
const composer=new EffectComposer(gl,new THREE.WebGLRenderTarget(4,4,HALF)),fxaa=new ShaderPass(screen('smooth edges',`varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 uPixel;float l(vec3 c){return dot(c,vec3(.299,.587,.114));}void main(){
  // FXAA: find which way an edge runs from the brightness of the corners, then blend along it
  vec3 m=texture2D(tDiffuse,vUv).rgb;float M=l(m),a=l(texture2D(tDiffuse,vUv+vec2(-1.,-1.)*uPixel).rgb),b=l(texture2D(tDiffuse,vUv+vec2(1.,-1.)*uPixel).rgb),c=l(texture2D(tDiffuse,vUv+vec2(-1.,1.)*uPixel).rgb),d=l(texture2D(tDiffuse,vUv+uPixel).rgb);
  float lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d)));gl_FragColor=vec4(m,1.);if(hi-lo<max(.03,hi*.09))return;
  vec2 D=vec2(c+d-a-b,a+c-b-d);D=clamp(D/(min(abs(D.x),abs(D.y))+max((a+b+c+d)*.03125,.0078)),-8.,8.)*uPixel;
  vec3 A=.5*(texture2D(tDiffuse,vUv-D/6.).rgb+texture2D(tDiffuse,vUv+D/6.).rgb),B=A*.5+.25*(texture2D(tDiffuse,vUv-D*.5).rgb+texture2D(tDiffuse,vUv+D*.5).rgb);float q=l(B);gl_FragColor=vec4(q<lo||q>hi?A:B,1.);}`)),pass={farm:new FarmPass(),air:new AirPass(),lens:new ShaderPass(lensMat),blur:new ShaderPass(blurMat),bloom:new UnrealBloomPass(new THREE.Vector2(256,256),.26,.45,1.08),grade:new ShaderPass(gradeMat),fxaa};for(const k in pass)composer.addPass(pass[k]);
const nowVP=new THREE.Matrix4();let still3=true; // still3: the viewpoint jumped or time stands still, so there is nothing to blur
function effects(){
  camera.updateMatrixWorld();E.uInvProj.value.copy(camera.projectionMatrixInverse);E.uInvView.value.copy(camera.matrixWorld);E.uLens.value.set(camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5]);
  if(still3)E.uPrev.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);else E.uPrev.value.copy(nowVP);nowVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const face=camera.getWorldDirection(dv).dot(sunDir);dv.copy(camera.position).addScaledVector(sunDir,100).project(camera);E.uSunAt.value.copy(dv).multiplyScalar(.5).addScalar(.5);E.uShafts.value=pass.air.enabled?clamp((face-.25)/.45,0,1)*day.shafts*(1+ecl*1.4):0;
  const p=G.p;E.uRoll.value=calm?0:clamp(p.roll/.12,0,1);E.uBlur.value=.22;pass.blur.enabled=!!LEVELS[quality].blur&&!calm&&!still3;E.uHurt.value=clamp(G.hurtA||0,0,1)*.26;
  pass.lens.enabled=pass.air.enabled&&view.up<.05;E.uFocus.value=1-view.up*20;E.uGrain.value=calm?0:1+Math.floor(time*24)%997;E.uFlare.value=face>.1?clamp((face-.1)*2,0,1)*(1-day.gloom)*(1-ecl)*(1-clamp(view.up*3,0,1)):0;
  pass.grade.textureID=pass.air.enabled?'tDiffuse':'none';if(!pass.air.enabled)gradeMat.uniforms.tDiffuse.value=shot.texture} // Medium grades the drawn picture directly

/* ---------- one frame ---------- */
let mode3='',time=0,slow=0,count=0,quality=0;
// the day moves on: when G.mood changes, everything slides from the light of now to the new one in six seconds
let from=copyDay(day),mood=0,dayT=1,baked=1,wet=0,ecl=0,eclBaked=0;
function daylight(dt){
  if(mood!==G.mood||view.snap){mood=G.mood;from=copyDay(day);dayT=dt<=0||view.snap?1:0;baked=0}view.snap=false; // a new run starts in its own light at once
  dayT=Math.min(1,dayT+dt/6);const u=dayT*dayT*(3-2*dayT),to=DAYS[mood];if(baked<1||dayT<1)for(const k in day){if(Array.isArray(to[k]))for(let i=0;i<3;i++)day[k][i]=lerp(from[k][i],to[k][i],u);else day[k]=lerp(from[k],to[k],u)}
  const L=LEVELS[quality],e=1-Math.exp(-dt*.8);wet=dt<=0?G.rain:lerp(wet,G.rain,e);
  if(baked<1){setSun();paintSky(sky);const step=L.air?.34:.55;if(dayT>=1||dayT-baked>=step&&dayT<.95){baked=dayT;rebakeEnv()}}
  // the Spore Eclipse: the second half of the fight with King Rot
  const mad=G.boss?.mad?1:0;ecl=dt<=0?mad:clamp(ecl+(mad?dt/2:-dt/1.5),0,1);sky.material.uniforms.eclipse.value=ecl*ecl*(3-2*ecl);if(eclBaked!==mad&&(ecl===mad||L.air&&Math.abs(ecl-.5)<.03)){if(ecl===mad)eclBaked=mad;rebakeEnv()}
  scene.fog.color.lerp(fogTo,dt<=0?1:1-Math.exp(-dt*1.5));scene.fog.near=L.air?9e4:day.near+view.up*45;scene.fog.far=L.air?1e5:day.far+view.up*60;E.uMist.value=day.mist*(1-.6*view.up);E.uFar.value=day.haze*(1-.8*view.up); // the view from above stays bright and clear
  sun.color.setRGB(...day.sun);sun.intensity=day.power*(1-.3*ecl);hemi.color.setRGB(...day.dome);hemi.intensity=L.reflections?day.fill:1+day.fill;scene.environmentIntensity=day.env;gl.toneMappingExposure=1.08*(L.post?1:day.lift*(1+.4*view.up));
  U.uNight.value=day.night+ecl*.5;U.uDew.value=Math.min(1,day.dew+wet*.3);U.uWind.value=calm?0:day.wind;U.uBlow.value+=calm?0:dt*(1+day.wind*.5);U.uRain.value=calm?0:wet;
  // the mood of the picture: colors drain and turn purple as the farm is lost, and King Rot makes it harsher
  const lost=clamp((1-G.green)*1.6,0,1),k=G.boss?1:0;E.uSunColor.value.setRGB(...day.sun).lerp(VIOLET,ecl*.8);E.uShadowTint.value.set(day.cool[0]+lost*.05+ecl*.03,day.cool[1]-lost*.06,day.cool[2]+lost*.05);E.uLightTint.value.set(...day.warm);E.uSat.value=day.sat-lost*.16;E.uContrast.value=lerp(E.uContrast.value,.18+k*.08,e);E.uLift.value=day.lift*(1+.6*view.up);E.uVignette.value=day.edge+k*.05;
  motes.visible=!!L.post;motes.material.uniforms.uEcl.value=ecl;motes.material.uniforms.uTall.value=gl.domElement.height*.5;rain.visible=wet>.02&&!calm;rain.count=RAIN*wet*lots|0;U.uEye.value.copy(eye)}
const X1=V(1,0,0),Q2=new THREE.Quaternion(),dv=V();
function world(dt){
  still3=dt<=0||view.hero!==G.p||mode3!==G.mode;mode3=G.mode;
  tick++;time+=dt;const p=G.p,t=time,play=G.mode==='play';
  if(view.hero!==p){view.hero=p;view.snap=true;view.yaw=-Math.PI/2;view.pitch=-.12;view.x=PX(p.x);view.z=PZ(p.y);flowerT=0;decals.clear();burn.fill(0);view.step=0}
  for(const k in sw)if(!SLOW.includes(k))sw[k].start();for(const q of[rings,marks,hoops,booms,beams,whips,seeds,shocks])q.start();dim[0]=dim[1]=0;
  daylight(dt);
  // ground
  const e=1-Math.exp(-dt*7);for(let i=0,n=CX*CY;i<n;i++){const T=G.tile[i],a=i*3,b=i*4;state[a]+=((T===2?1:0)-state[a])*e;state[a+1]+=((T===1?1:0)-state[a+1])*e;state[a+2]+=(Math.min(1,Math.max(0,G.wet[i])*.35)-state[a+2])*e;bytes[b]=state[a]*255;bytes[b+1]=state[a+1]*255;bytes[b+2]=state[a+2]*255;if(burn[i]>0)burn[i]=Math.max(0,burn[i]-dt*.012);bytes[b+3]=burn[i]*255;
    if(T===1){const x=PX((i%CX+.5)*40),z=PZ(((i/CX|0)+.5)*40),g=Math.min(1,state[a+1]*1.2),gy=groundY(x,z);for(let k=0;k<3;k++){const h=Math.sin(i*7.3+k*51.7)*.5,j=Math.cos(i*3.1+k*23.9)*.5,r=(.1+.07*((i+k*3)%4)/3)*(1+Math.sin(t*3+i+k*1.7)*.16)*g;sw.blob.put(x+h*.95,gy+r*.45,z+j*.95,r,k%2?'#5b2f80':'#3a1f58')}
      for(let k=0;k<1+i%2;k++)sw.fruit.put(x+Math.sin(i*5.1+k*2.6)*.3,gy,z+Math.cos(i*8.7+k*3.9)*.3,(k?.62:1.05+.3*(i%3)/2)*g,i%4?'#ffffff':'#ffd0f4',QU.setFromAxisAngle(UP,i*1.7+k))}}
  stateTex.needsUpdate=true;U.uT.value=calm?0:t;U.uHero.value.set(PX(p.x),0,PZ(p.y));{const w=G.wet[o.at(p.x,p.y)]||0,k=G.boss;U.uSplash.value=calm?0:lerp(U.uSplash.value,Math.min(1,Math.hypot(p.vx,p.vy)/218)*(w>0?1:.6),1-Math.exp(-dt*6));k?U.uKing.value.set(PX(k.x),k.r*S*.9,PZ(k.y)):U.uKing.value.y=0}flowerT-=dt;if(flowerT<=0){flowerT=.3;flowers()}
  mill.rotation.z=t*.5;if(!calm)sky.material.uniforms.time.value+=dt;
  // you
  const id=G.sel,h=hero,hx=PX(p.x),hz=PZ(p.y),sp=Math.hypot(p.vx,p.vy)/218;h.root.visible=G.mode!=='dead'&&!(p.inv>0&&p.roll<=0&&Math.sin(t*40)>.2);
  h.root.position.set(hx,groundY(hx,hz),hz);h.face=turn(h.face??p.face,p.face,1-Math.exp(-dt*24));h.root.rotation.y=-h.face;
  const w=p.walk*2.4,run=Math.min(1,sp);
  const c=Math.cos(h.face),s=Math.sin(h.face),fw=(p.vx*c+p.vy*s)/218,sd=(-p.vx*s+p.vy*c)/218;h.inner.position.y=Math.abs(Math.sin(w))*.05*run;h.tick(id,G.att[PLANTS[id].id],t,dt,{walk:w,run,fw,sd,kick:p.kick,water:p.water/G.s.waterMax,look:clamp(Math.atan2(view.aimH-HOLD.h,view.aimD),-.5,.5)});
  if(p.roll>0){dv.set(sd,0,-fw).normalize();h.inner.quaternion.setFromAxisAngle(dv,(1-p.roll/.26)*TAU);dv.set(0,.8,0).applyQuaternion(h.inner.quaternion);h.inner.position.set(-dv.x,.62-dv.y+.18*Math.abs(Math.cos(p.roll/.26*Math.PI)),-dv.z)}
  else{h.inner.position.x=h.inner.position.z=0;h.inner.rotation.set(clamp(sd,-1,1)*.13,0,-clamp(fw,-1,1)*.12)}
  // the Pumpkin Shell flashes when it is hit, and loses one of its three plates for each third that is gone
  if(p.shell<view.shell-.01)view.chip=1;view.shell=p.shell;view.chip=Math.max(0,(view.chip||0)-dt*5);
  shells.forEach((m,i)=>{m.visible=p.shell>i*13.3&&G.mode!=='dead';wear(m.skin??={root:m},view.chip>.4?HIT:null);const a=t*1.6+i/3*TAU,left=clamp((p.shell-i*13.3)/13.3,0,1),k=(.34+.2*left)*(1+view.chip*.25);m.position.set(hx+Math.cos(a)*.68,.85,hz+Math.sin(a)*.68);m.rotation.y=-a;m.scale.setScalar(k*1.4)});
  // pests and fungi
  sync(foes,G.foes,f=>f.k+f.tier,f=>{const[m,d]=FOE_COL3[f.k][f.tier];return FOE3[f.k](m,d,f.tier)},(f,m)=>{
    const D=FOES[f.k],q=f.r/D.r*1.12,x=PX(f.x),z=PZ(f.y),to=Math.atan2(p.y-f.y,p.x-f.x),v=Math.hypot(f.vx,f.vy);let a=f.st==='run'||f.st==='tell'?f.a:D.move==='shoot'||f.k==='king'||v<25?to:Math.atan2(f.vy,f.vx);
    m.face=m.fresh?to:f.frozen>0?m.face:turn(m.face,a,1-Math.exp(-dt*(f.k==='king'?4:11)));m.root.rotation.y=-m.face;let y=0;const b=f.k==='king'?1.6:.7;if(f.born>0)y=-((f.born/b)**2)*(TALL[f.k]||1.2)*q;
    if(f.k==='crow'){let low=0;for(const u of G.turrets)if(Math.hypot(u.x-f.x,u.y-f.y)<60)low=1;f._h=lerp(f._h??3.5,low?1.35:1.75+Math.sin(f.ph*.5)*.15,1-Math.exp(-dt*3));y=f._h}
    m.root.position.set(x,y+(f.k==='crow'?0:groundY(x,z)),z);m.root.scale.setScalar(q);
    // charging boars and digging moles tear the ground open
    if(f.st==='run'&&f.k==='boar'){const d=Math.hypot(x-(m.sx??1e9),z-(m.sz??1e9));if(d>.9){m.sx=x;m.sz=z;decals.add(1,x,z,.62*q,-Math.atan2(f.vy,f.vx),1.7)}}if(f.k==='mole'&&f.st==='rise'&&m.dug!==f.st)decals.add(1,x,z,1.15*q);m.dug=f.st;if(f.frozen<=0||m.fresh)m.tick(f,f.ph,t,dt);if(f.st==='dizzy'){const h=(TALL[f.k]||1.2)*q+.15,l=f.r*S*.9;for(let i=0;i<5;i++){const a=t*5+i/5*TAU;sw.star.put(x+Math.cos(a)*l,h+Math.sin(t*7+i)*.05,z+Math.sin(a)*l,.08,'#ffe066')}}wear(m,f.flash>0?HIT:f.frozen>0?ICE:f.chill>0?COLD:f.mad?RAGE:null)},
    (f,m)=>{if(f.dead){m.t=0;wear(m,HIT);dying.push(m)}else free(m)});
  for(let i=dying.length-1;i>=0;i--){const m=dying[i],k=(m.t+=dt/.22),q=1+k*.35;if(k>=1){dying.splice(i,1);free(m)}else m.root.scale.set(m.root.scale.x*(1+dt*2.5),m.root.scale.y*(1-dt*9),m.root.scale.z*(1+dt*2.5))}
  // turrets and Wall-nuts
  sync(turrets,G.turrets,q=>'turret-'+q.k,q=>plantModel(q.k),(q,m)=>{m.grow=m.fresh?0:Math.min(1,m.grow+dt*5);m.last??=q.cd;const shot=(q.k==='pea'||q.k==='corn')&&q.cd>m.last+.02;m.last=q.cd;m.kick=shot?1:Math.max(0,(m.kick||0)-dt*8);m.root.position.set(PX(q.x),groundY(PX(q.x),PZ(q.y)),PZ(q.y));m.face=turn(m.face||0,q.k==='pea'||q.k==='corn'?q.a:t*.4,1-Math.exp(-dt*12));m.root.rotation.y=-m.face;m.root.scale.setScalar((.3+.7*m.grow)*(1+.12*Math.sin(m.grow*Math.PI)));m.pinned(G.att[q.k]);m.grafted(G.graft[q.k]);m.tick(t+q.x,m.kick);wear(m,q.flash>0?HIT:null);
    if(q.k==='melon'||q.k==='vine'){const r=hoops.get();r.position.set(PX(q.x),.06,PZ(q.y));r.scale.setScalar((q.k==='melon'?150:145)*S);r.material.color.set(q.k==='melon'?'#d8f3ff':'#a9f5df');r.material.opacity=.4}});
  sync(nuts,G.walls,()=>'nut'+(G.perk.spiky?'spiky':''),()=>({root:group([0,0,0],nutGeo(G.perk.spiky?'spiky':''))}),(q,m)=>{if(m.fresh){m.pop=0;m.face=Math.atan2(q.y-p.y,q.x-p.x)}m.pop=Math.min(1,m.pop+dt*6);const k=q.hp/q.max,s=.85+.15*k;m.root.position.set(PX(q.x),groundY(PX(q.x),PZ(q.y)),PZ(q.y));m.root.rotation.set(q.flash>0?rnd(-.08,.08):0,-m.face,(1-k)*.22);m.root.scale.set(s*1.18,(s-.1*(1-k))*m.pop*1.18+.01,s*1.18);wear(m,q.flash>0?HIT:null)});
  // roots: between linked turrets, and around your boots when you stand fast
  for(const[a,b]of G.links)rootLine(PX(a.x),PZ(a.y),PX(b.x),PZ(b.y),1,a.x,.055,t);
  if(p.grip>0)for(let i=0;i<7;i++){const a=i/7*TAU+.3,l=(1.15+.35*(i%3))*p.grip;rootLine(hx,hz,hx+Math.cos(a)*l,hz+Math.sin(a)*l,p.grip,i*1.7,.045,t)}
  // King Rot's shock ring, the warning before it, and the rings of light around him in his second half
  for(const q of G.waves){const r=q.r*S,m=shocks.get();m.position.set(PX(q.x),.02,PZ(q.y));m.scale.set(r,.7+.15*Math.sin(t*20),r);m.material.opacity=.85;const h=rings.get();h.position.set(PX(q.x),.1,PZ(q.y));h.scale.setScalar(r*1.03);h.material.color.set('#ff2f78');h.material.opacity=.9;light(1,PX(q.x),1,PZ(q.y),'#ff2f8a',5)}
  if(G.boss?.mad){const f=G.boss,x=PX(f.x),z=PZ(f.y);for(let i=0;i<3;i++){const u=((calm?0:t*.3)+i/3)%1,h=hoops.get();h.position.set(x,.07,z);h.scale.setScalar(2.4+u*6);h.material.color.set('#a03cff');h.material.opacity=.5*(1-u)}if(f.move==='ring'&&f.tell>0){const m=marks.get();m.position.set(x,.08,z);m.scale.setScalar(3+Math.sin(t*28)*.25);m.material.color.set('#ff1f5a');m.material.opacity=.45}}
  // light from shots, beams, fire and blasts
  if(p.kick>.3){const c={pea:'#c8ff7a',corn:'#ffd23f',cactus:'#fff0c0',sun:'#ffcf4a',melon:'#a9f0ff',vine:'#7affd0',chili:'#ff7a2f'}[PLANTS[G.sel].id];light(0,hx+Math.cos(p.face)*1.1,1.15,hz+Math.sin(p.face)*1.1,c,7*p.kick)}
  for(const q of G.beams)light(0,PX(q.x+Math.cos(q.a)*150),1.3,PZ(q.y+Math.sin(q.a)*150),'#ffc84a',34*(1-q.t));
  for(const q of G.zones)if(q.k==='flame')light(1,PX(q.x),1.1,PZ(q.y),'#ff7a26',(15+4*Math.sin(t*17+q.x))*Math.min(1,q.t*1.5));
  for(const q of G.rings)if(q.r>90&&/^#ff/.test(q.c))light(1,PX(q.x),1.5,PZ(q.y),q.c,46*(1-q.t));
  // things that were knocked off
  sync(debris,G.debris,q=>'debris-'+q.k,()=>({root:group([0,0,0],helmetPart([0,0,0]))}),(q,m)=>{m.root.position.set(PX(q.x),.05+q.h*S+groundY(PX(q.x),PZ(q.y)),PZ(q.y));m.root.rotation.set(q.a,q.a*.7,q.h>0?q.a*.5:0);m.root.scale.setScalar(1.15*Math.min(1,q.life*3))});
  // shots; each one flies toward the height you aimed at
  for(const q of G.shots){if(q._s===undefined){const mine=Math.hypot(q.x-p.x,q.y-p.y)<44;q._h=mine?HOLD.h:1;q._s=mine?(view.aimH-HOLD.h)/Math.max(1.5,view.aimD):-.03;q._x=q.x;q._y=q.y;q._o=mine?HOLD.side:0;q._m=Math.max(1.5,view.aimD)}const d=Math.hypot(q.x-q._x,q.y-q._y)*S,y=Math.max(.12,q._h+q._s*d),v=Math.hypot(q.vx,q.vy)||1,side=(q._o||0)*Math.max(0,1-d/(q._m||1)),x=PX(q.x)-q.vy/v*side,z=PZ(q.y)+q.vx/v*side;
    if(q.k==='shard')sw.halo.put(x,y,z,.15,'#7fdcff');if(q.k==='needle'||q.k==='shard'){dv.set(q.vx,q._s*760,q.vy).normalize();sw.needle.put(x,y,z,q.k==='shard'?.07:.035,q.k==='shard'?'#d2f6ff':'#fff6d8',QU.setFromUnitVectors(UP,dv),.55)}else{const corn=q.k==='corn';sw.pea.put(x,y,z,corn?.13:.18,corn?q.graft?'#ff8a2a':'#ffd23f':'#a8ee4a');sw.halo.put(x-q.vx*S*.016,y,z-q.vy*S*.016,corn?q.graft?.17:.11:.16,corn?q.graft?'#ff5a1f':'#fff0a0':'#d6ff9a')}}
  for(const q of G.balls){const x=PX(q.x),z=PZ(q.y),y=.75+Math.sin(t*8+q.x)*.05,r=(q.r+2)*S;sw.ball.put(x,y,z,r*.72,'#ff8af0');sw.halo.put(x,y,z,r*1.35,'#a83fe0')}
  for(const q of G.zones){const r=q.r*S,x=PX(q.x),z=PZ(q.y),f=Math.min(1,q.t*1.5);if(q.k==='flame'){if(!q._d){q._d=1;scorch(q.x,q.y,q.r)}for(let i=0;i<20;i++){const a=i*2.4,d=r*.92*Math.sqrt(i/20),k=(.55+.35*Math.sin(t*11+i*2.1))*f;sw.fire.put(x+Math.cos(a)*d,0,z+Math.sin(a)*d,.6*f,'#ffffff',ZERO,k*1.2)}}
    if(q.k==='flame')for(let i=0;i<7;i++){const u=(t*.42+i*.143)%1,a=i*2.4+t*.2;sw.fume.put(x+Math.cos(a)*r*.5+u*.7,.7+u*2.9,z+Math.sin(a)*r*.5+u*.4,(.28+u*.75)*f*Math.min(1,u*5,(1-u)*2.4),i%2?'#5a504a':'#796c62')}
    else for(let i=0;i<20;i++){const a=i*2.4+t*.25,d=r*.9*Math.sqrt(i/20);sw.smoke.put(x+Math.cos(a)*d,.45+Math.sin(t*1.6+i)*.14,z+Math.sin(a)*d,(.6+.12*(i%3))*f,i%3?'#dfe59a':'#f7f8cf')}}
  // things thrown in an arc, and where they will land
  sync(lobs,G.lobs,q=>'lob-'+q.k,q=>({root:group([0,0,0],part('lob-'+q.k,LOBS[q.k]))}),(q,m)=>{const pod=q.k==='pod';m.root.position.set(PX(lerp(q.x0,q.x1,q.t)),lerp(pod?3:1.1,.2,q.t)+Math.sin(q.t*Math.PI)*(pod?5.5:2.6),PZ(lerp(q.y0,q.y1,q.t)));m.root.rotation.set(q.t*7,q.t*3,q.t*5);const a=marks.get();a.position.set(PX(q.x1),.07,PZ(q.y1));a.scale.setScalar(q.r*S*(pod?.25+.75*q.t:1));a.material.color.set(pod?'#ff1f3d':'#ffffff');a.material.opacity=pod?.42:.12;const b=hoops.get();b.position.set(PX(q.x1),.08,PZ(q.y1));b.scale.setScalar(q.r*S);b.material.color.set(pod?'#ff1f3d':'#ffffff');b.material.opacity=.85});
  for(const q of G.rings){const m=rings.get(),k=.35+.65*Math.sqrt(q.t);m.position.set(PX(q.x),.12,PZ(q.y));m.scale.setScalar(q.r*S*k);m.material.color.set(q.c);m.material.opacity=1-q.t;if(q.r<900){const b=booms.get();b.position.set(PX(q.x),.3,PZ(q.y));b.scale.setScalar(q.r*S*k*.8);b.scale.y*=.75;b.material.color.set(q.c);b.material.opacity=.5*(1-q.t)**1.5}}
  for(const q of G.rings)if(!q._f&&q.r>90&&q.r<900&&/^#(ff|9a)/.test(q.c)){q._f=1;if(q.c!=='#9a5cc4')scorch(q.x,q.y,q.r*.72);for(let i=0;i<11&&fumes.length<90;i++){const a=rnd(TAU),d=Math.sqrt(Math.random())*q.r*S*.6;fumes.push({x:PX(q.x)+Math.cos(a)*d,y:rnd(.2,.9),z:PZ(q.y)+Math.sin(a)*d,r:rnd(.35,.7),t:-rnd(0,.25),l:rnd(1.1,2.1),c:q.c==='#9a5cc4'?'#8a63a8':i%3?'#6b5f57':'#93857a'})}}
  for(let i=fumes.length-1;i>=0;i--){const q=fumes[i];q.t+=dt;if(q.t>q.l){fumes.splice(i,1);continue}const u=Math.max(0,q.t/q.l);sw.fume.put(q.x+u*.8,q.y+u*1.9,q.z+u*.45,q.r*(.7+u)*Math.min(1,u*9,(1-u)*2.2),q.c)}
  for(const q of G.beams){const m=beams.get(),y=view.aimH-HOLD.h;m.position.set(PX(q.x)-Math.sin(q.a)*HOLD.side,HOLD.h,PZ(q.y)+Math.cos(q.a)*HOLD.side);m.rotation.set(0,-q.a+Math.atan2(HOLD.side,Math.max(2,view.aimD)),0);m.children.forEach(b=>{b.scale.set(15,1-q.t*.8,1-q.t*.8);b.rotation.z=Math.atan2(y,Math.max(2,view.aimD));b.material.opacity=b.userData.a*(1-q.t)})}
  for(const q of G.swipes){const m=whips.get();m.position.set(hx,.95,hz);m.rotation.set(0,-(q.a-1.25+q.t*2.5),0);m.scale.setScalar(Math.min(1,q.t*6+.3)*(q.sun?1.3:1));m.material=q.sun?LASH:m.userData.green;if(q.sun)light(0,hx+Math.cos(q.a)*1.8,1.2,hz+Math.sin(q.a)*1.8,'#ffd04a',26*(1-q.t))}
  for(const q of G.seeds){const m=seeds.get(),x=PX(q.x),z=PZ(q.y);m.position.set(x,.5+Math.sin(t*3+q.x)*.09,z);m.rotation.y=t*2+q.x;m.scale.setScalar(q.t<3&&Math.sin(t*18)>0?.8:1.35);sw.halo.put(x,m.position.y,z,.33,'#ffe066')}
  // specks and leaves get their own height and gravity here
  for(const q of G.bits){if(q._h===undefined){q._h=rnd(.2,1);q._u=q.k==='leaf'?rnd(1.5,4):rnd(.4,2.8);q._x=q.x;q._z=q.y;q._w=q.k==='leaf'?rnd(-90,90):q.vy}q._x+=q.vx*dt;q._z+=q._w*dt;q._u-=dt*(q.k==='leaf'?7:5);q._h=Math.max(.04,q._h+q._u*dt);const k=q.life/q.max,r=q.r*S*.85*(.4+.6*k);if(q.k==='leaf'){EU.set(q.a,q.a*1.3,q.a*.7);sw.leaf.put(PX(q._x),q._h+groundY(PX(q._x),PZ(q._z)),PZ(q._z),q.r*S*1.9*Math.min(1,k*2),q.c,Q2.setFromEuler(EU))}else sw.bit.put(PX(q._x),q._h+groundY(PX(q._x),PZ(q._z)),PZ(q._z),r,q.c)}
  // your boots wear the ground down, and a dodge roll flattens it
  if(play&&dt>0&&G.mode!=='dead'){view.step=(view.step||0)+Math.hypot(p.vx,p.vy)*S*dt;if(view.step>2.6||p.roll>0&&!view.rolled){view.step=0;decals.add(2,hx,hz,p.roll>0?.9:.5,-Math.atan2(p.vy,p.vx),1.4)}view.rolled=p.roll>0}decals.step(dt);
  if(play&&!(G.winT>0)){const q=o.plantSpot();spot.visible=true;spot.position.set(PX(q.x),.09,PZ(q.y));spot.scale.setScalar(.45);spot.material.color.set(q.why?'#ff4d6d':'#ffffff');spot.material.opacity=q.why?.45:.8}else spot.visible=false;
  for(const k in sw)if(!SLOW.includes(k))sw[k].end();for(const q of[rings,marks,hoops,booms,beams,whips,seeds,shocks])q.end();for(const i of[0,1])flashes[i].intensity=lerp(flashes[i].intensity,dim[i],dt>0?1-Math.exp(-dt*(dim[i]>flashes[i].intensity?60:14)):1);
  shade.start();if(!sun.castShadow){const d=(x,y,r)=>shade.put(PX(x)+.06,.05,PZ(y)-.05,r,'#ffffff');if(G.mode!=='dead')d(p.x,p.y,.55);for(const f of G.foes)if(!f.under&&f.born<=0)d(f.x,f.y,f.r*S*1.5);for(const q of G.turrets)d(q.x,q.y,.6);for(const q of G.walls)d(q.x,q.y,.7);for(const q of G.lobs)d(lerp(q.x0,q.x1,q.t),lerp(q.y0,q.y1,q.t),.35)}shade.end();
  // thin out grass that is far away
  for(const k of grassParts){const d=Math.hypot(k.at[0]-eye.x,k.at[1]-eye.z);k.geometry=quality<2?d<12?TUFT:d<20?TUFT_MID:TUFT_FAR:quality<3&&d<7?TUFT_MID:TUFT_FAR;k.count=PER*LEVELS[quality].grass*clamp(1.25-d/26,.3,1)|0}for(const k of stalks)k.count=k.max*LEVELS[quality].grass|0;
  // viewpoint
  const f=1-Math.exp(-dt*18);view.x=lerp(view.x,hx,f);view.z=lerp(view.z,hz,f);
  if(play&&!view.locked&&!view.tac){const q=mouse.x/innerWidth,m=.13;if(q<m)view.yaw-=(m-q)/m*2.6*dt;if(q>1-m)view.yaw+=(q-1+m)/m*2.6*dt} // if the browser refuses to capture the mouse, the screen edges turn you
  if((G.mode==='win'||G.mode==='dead')&&!calm)view.yaw+=dt*.2;
  setEye();camera.position.copy(eye);if(G.shake)camera.position.add(dv.set(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(G.shake*.012));camera.lookAt(eye.x+dir.x,eye.y+dir.y,eye.z+dir.z);
  const fov=62+(p.roll>0&&!calm?6:0);camera.fov=lerp(camera.fov,fov,1-Math.exp(-dt*10));camera.updateProjectionMatrix();sky.position.copy(eye);
  const gx=Math.round((view.x+Math.cos(view.yaw)*8)*4)/4,gz=Math.round((view.z+Math.sin(view.yaw)*8)*4)/4;sun.target.position.set(gx,0,gz);sun.position.set(gx,0,gz).addScaledVector(sunDir,62);
  picture()}

/* ---------- drawn flat on top: crosshair, health, warnings ---------- */
const at2=(x,h,y)=>{dv.set(PX(x),h,PZ(y)).project(camera);return dv.z>1?null:[(dv.x*.5+.5)*innerWidth,(.5-dv.y*.5)*innerHeight]};
function overlay(c,dt){
  if(G.mode!=='play')return;const w=innerWidth,h=innerHeight,p=G.p;c.lineCap=c.lineJoin='round';
  for(const f of G.foes){if(f.k==='king'||f.under||f.born>0||f.hp>=f.max)continue;const d=Math.hypot(f.x-p.x,f.y-p.y);if(d>620&&f!==view.target&&!view.tac)continue;const q=at2(f.x,box(f)[1]+.22,f.y);if(!q)continue;const l=clamp(9000/(d+130),16,46)*(1+f.tier*.2);c.fillStyle='rgba(20,18,16,.72)';c.fillRect(q[0]-l/2-1,q[1]-1,l+2,5);c.fillStyle=f.tier>1?'#c4362f':f.tier?'#d68a2c':'#cdbb8c';c.fillRect(q[0]-l/2,q[1],l*clamp(f.hp/f.max,0,1),3)}
  c.textAlign='center';c.font='900 18px Nunito,"Trebuchet MS",sans-serif';for(const q of G.texts){const s=at2(q.x,1.5+(1.1-q.life)*.6,q.y);if(!s)continue;c.globalAlpha=Math.min(1,q.life*2);c.strokeStyle='rgba(20,18,16,.8)';c.lineWidth=3.5;c.strokeText(q.s,s[0],s[1]);c.fillStyle=q.c;c.fillText(q.s,s[0],s[1])}c.globalAlpha=1;
  // arrows for enemies you cannot see
  const off=[];if(view.up<.1)for(const f of G.foes){const a=Math.atan2(f.y-p.y,f.x-p.x)-view.yaw,r=Math.atan2(Math.sin(a),Math.cos(a)),d=Math.hypot(f.x-p.x,f.y-p.y),hot=f.st==='run'||f.st==='tell'||f.tell>0;if(Math.abs(r)>camera.fov*camera.aspect*.0076&&(d<430||G.foes.length<6))off.push([d-(hot?300:0),r,d,hot])}
  off.sort((a,b)=>a[0]-b[0]);const R=Math.min(w,h)*.3;for(const[,r,d,hot]of off.slice(0,7)){c.save();c.translate(w/2+Math.sin(r)*R*1.25,h/2-Math.cos(r)*R*.95);c.rotate(r);const s=clamp(1.35-d/600,.7,1.25)*(hot?1.3:1);c.scale(s,s);c.beginPath();c.moveTo(-12,5);c.lineTo(0,-6);c.lineTo(12,5);c.strokeStyle='rgba(20,18,16,.7)';c.lineWidth=5.5;c.stroke();c.strokeStyle=hot?'#d93a2e':'#e0a03c';c.lineWidth=2.6;c.stroke();c.restore()}
  // crosshair; it turns red on an enemy and ticks when you hit
  for(const f of G.foes)if(f.flash>.07&&Math.abs(Math.atan2(Math.sin(Math.atan2(f.y-p.y,f.x-p.x)-p.face),Math.cos(Math.atan2(f.y-p.y,f.x-p.x)-p.face)))<.25)view.mark=1;view.mark=Math.max(0,view.mark-dt*6);
  const x=view.tac?view.cx:w/2,y=view.tac?view.cy:h/2,k=8+p.kick*5;for(const[s,l]of[['rgba(20,18,16,.75)',4],[view.target?'#e0402f':'#f0dfb8',1.8]]){c.strokeStyle=s;c.lineWidth=l;c.beginPath();for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){c.moveTo(x+a*k,y+b*k);c.lineTo(x+a*(k+8),y+b*(k+8))}c.stroke()}
  for(const[s,r]of[['rgba(20,18,16,.75)',2.6],[view.target?'#e0402f':'#f0dfb8',1.5]]){c.fillStyle=s;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}if(view.mark){c.globalAlpha=view.mark;c.strokeStyle='#f5e6c4';c.lineWidth=2.2;c.beginPath();for(const[a,b]of[[1,1],[-1,1],[1,-1],[-1,-1]]){c.moveTo(x+a*7,y+b*7);c.lineTo(x+a*15,y+b*15)}c.stroke();c.globalAlpha=1}
  if(view.tac){c.font='900 16px Nunito,sans-serif';c.strokeStyle='rgba(20,18,16,.8)';c.lineWidth=4;c.fillStyle='#f5ead0';const m='Right click: plant   F: Wall-nuts   Let go of Tab to return';c.strokeText(m,w/2,h*.79);c.fillText(m,w/2,h*.79);const q=at2(p.x,1.9,p.y);if(q){c.fillStyle='#e0a03c';c.beginPath();c.moveTo(q[0]-9,q[1]-14);c.lineTo(q[0]+9,q[1]-14);c.lineTo(q[0],q[1]);c.closePath();c.stroke();c.fill()}}
  if(!view.locked&&view.tried&&!view.tac){c.font='900 15px Nunito,sans-serif';c.strokeStyle='rgba(20,18,16,.8)';c.lineWidth=4;const m='Click to capture the mouse';c.strokeText(m,x,h*.62);c.fillStyle='#fff';c.fillText(m,x,h*.62)}}

/* ---------- size and speed ---------- */
// what each level of detail turns on. shadow is the size of the shadow map, 0 for simple round shadows. mirror is the size of the puddle picture. pixels is about how many pixels a slow graphics chip has to fill, so a big window does not make it slower. post turns the screen effects on: air is contact shading, sun shafts and haze.
const LEVELS=[
  {name:'Ultra',pixelRatio:2,grass:1,rich:true,scatter:1,mirror:512,shadow:2048,detail:1,reflections:true,post:true,air:true,bloom:true,blur:true},
  {name:'High',pixelRatio:1.5,grass:.62,rich:true,scatter:.85,mirror:384,shadow:2048,detail:1,reflections:true,post:true,air:true,bloom:true},
  {name:'Medium',pixelRatio:1,pixels:76e4,grass:.42,rich:false,scatter:.5,mirror:0,shadow:1024,detail:1,reflections:true,post:true},
  {name:'Low',pixelRatio:.8,pixels:59e4,grass:.18,rich:false,scatter:.25,mirror:0,shadow:0,detail:0,reflections:false,post:false}];
const BOOT_MS=20,SLOW_MS=28; // step down if one picture takes longer than this at the start, or if frames stay slower than this while playing
const chip=(()=>{const g=gl.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return e?String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)):''})();
if(/HD Graphics|SwiftShader|Basic Render|Mali|Adreno/i.test(chip))quality=2; // basic graphics chips start at Medium
function resize(){const L=LEVELS[quality];gl.setPixelRatio(Math.min(devicePixelRatio||1,L.pixelRatio,L.pixels?Math.max(.62,Math.sqrt(L.pixels/(innerWidth*innerHeight))):9));gl.setSize(innerWidth,innerHeight,false);if(L.post){pass.air.enabled=!!L.air;pass.bloom.enabled=!!L.bloom;composer.setPixelRatio(gl.getPixelRatio());composer.setSize(innerWidth,innerHeight);gl.getDrawingBufferSize(E.uPixel.value);E.uPixel.value.set(1/E.uPixel.value.x,1/E.uPixel.value.y)}for(const m of withShadow)m.castShadow=!!L.air;for(const[m,c,k]of hot)m.color.copy(c).multiplyScalar(L.post?k:1);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();sun.castShadow=L.shadow>0;if(L.shadow){sun.shadow.mapSize.set(L.shadow,L.shadow);sun.shadow.radius=L.shadow>1024?3.5:2;sun.shadow.normalBias=.035*2048/L.shadow;sun.shadow.bias=L.shadow>1024?-.0005:-.0011}U.uDetail.value=L.detail;for(const k of[...grassParts,...stalks])k.material=L.rich?GRASS.rich:GRASS.light;scatter(L.scatter);
  if(L.mirror){mirrorRT??=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:0});mirrorRT.setSize(L.mirror,L.mirror);U.uMirror.value=mirrorRT.texture}U.uMirrorOn.value=L.mirror?1:0;scene.environment=L.reflections?envMap:null;hemi.intensity=L.reflections?day.fill:1+day.fill;for(const l of flashes)l.visible=!!L.air}
// on a slow computer, step the detail down until it runs smoothly
const pixel=new Uint8Array(4),boot=[];
// milliseconds to draw one picture, minus what it takes to draw an empty one
const empty=new THREE.Scene();
function drawTime(n=3){return Math.max(0,timed(scene,n)-timed(empty,n))}
function timed(sc,n){const g=gl.getContext(),go=()=>{sc===scene?picture():gl.render(sc,camera);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel)};go();let best=1e9;for(let i=0;i<n;i++){const t=performance.now();go();best=Math.min(best,performance.now()-t)}return best}
function watch(ms){if(ms>200||document.hidden||view.warm-->0)return;slow+=ms;if(++count<60)return;const a=slow/count;slow=count=0;if(a>SLOW_MS&&quality<LEVELS.length-1&&drawTime(3)>12){if(++view.late>1){view.late=0;quality++;resize()}}else view.late=0}
resize();
// build every model and shader now, so nothing stutters the first time it appears
{const keep=[];for(const k in FOE3)for(let t=0;t<(k==='king'?1:3);t++){const[m,d]=FOE_COL3[k][t],q=FOE3[k](m,d,t);q.key=k+t;keep.push(q);scene.add(q.root)}for(const p of PLANTS){const q=plantModel(p.id);q.key='turret-'+p.id;keep.push(q);scene.add(q.root)}
  for(const k in LOBS)geo('lob-'+k,LOBS[k]);for(const k in PINS)geo('pin-'+k,PINS[k]);for(const q of[beams,whips,seeds,rings]){q.start();q.get()}await gl.compileAsync(scene,camera);for(const q of keep)free(q);for(const q of[beams,whips,seeds,rings]){q.start();q.end()}
  // then pick the most detail this computer can draw quickly
  // The first pictures are slow because shaders and shadows are still being set up, so warm up first, and only believe a slow result that comes three times with a pause in between.
  const warm=()=>{world(0);const t=performance.now();for(let i=0;i<8||performance.now()-t<300&&i<60;i++)timed(scene,1)};warm();while(quality<LEVELS.length-1){let ok=false;for(let i=0;i<3&&!ok;i++){if(i){await new Promise(r=>setTimeout(r,180));warm()}boot.push(+drawTime(6).toFixed(1));ok=boot.at(-1)<=BOOT_MS}if(ok)break;quality++;resize();warm()}}
return{
  on(v){view.on=v;canvas.style.display=v?'block':'none';if(v){resize();view.hero=null;view.warm=60;slow=count=0}else free2()},
  mode(m){if(m==='play'){lock();setTimeout(()=>view.tried=true,600)}else free2()},
  draw(c,dt){world(dt);overlay(c,dt)},aim,steer,look,lock,resize,watch,view,tactical,justLost:()=>performance.now()-view.lostAt<250,
  eye:()=>eye,test:{drawTime,scene,camera,gl,foes,hero,render:()=>picture(),info:()=>({...gl.info.render,quality,level:LEVELS[quality].name,boot}),setQuality(q){quality=q;resize()}}}};
