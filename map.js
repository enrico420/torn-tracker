/* 3D territory map (Beta). GPL-3.0, see MAP-CREDITS.txt. Read-only: it only reads the Torn API. */
(()=>{
const $=id=>document.getElementById(id),box=$('mapbox');if(!box)return;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const gl3=$('mapgl'),ov=$('mapov'),o=ov.getContext('2d');
let gl,P,GP,U={},T=[],IDX={},BOUNDS,cam,W=0,Hh=0,dpr=1,own={},wars=[],rk=[],names={},mine=0,colors={},mode='money',ppt=0,tour=null,flat=false,sel=-1,grow=1,started=false,dirty=true,nTri=0,nLine=0,buf={},tex={},heights=[],stamp=0,busy=false,LK='';
try{names=JSON.parse(ls.get('tfn')||'{}')}catch(e){}
const note=(m,bad)=>{const n=$('mapnote');n.textContent=m;n.className=bad?'bad':'m'};

async function gz(url){const r=await fetch(url);if(!r.ok)throw new Error('Map file '+url+' is missing. Deploy the whole folder.');
 const b=new Uint8Array(await r.arrayBuffer());
 if(b[0]!==31)return JSON.parse(new TextDecoder().decode(b));
 return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json()}

/* Ear clipping */
function ears(p){const n=p.length,v=[...Array(n).keys()],out=[];let a=0;for(let i=0;i<n;i++){const q=p[i],r=p[(i+1)%n];a+=q[0]*r[1]-r[0]*q[1]}
 if(a<0)v.reverse();
 const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);let guard=n*n;
 while(v.length>3&&guard-->0){let cut=false;for(let i=0;i<v.length;i++){const i0=v[(i+v.length-1)%v.length],i1=v[i],i2=v[(i+1)%v.length],A=p[i0],B=p[i1],C=p[i2];
   if(cr(A,B,C)<=0)continue;
   if(v.some(j=>j!==i0&&j!==i1&&j!==i2&&cr(A,B,p[j])>=0&&cr(B,C,p[j])>=0&&cr(C,A,p[j])>=0))continue;
   out.push(i0,i1,i2);v.splice(i,1);cut=true;break}
  if(!cut)v.splice(0,1)}
 if(v.length===3)out.push(v[0],v[1],v[2]);return out}

const VS=`attribute vec4 a;attribute float s;uniform vec4 cam,ang,view;uniform float dist,grow,sel,lift,line;uniform sampler2D data;varying vec4 c;
void main(){float i=a.w;vec4 d=texture2D(data,vec2((mod(i,64.)+.5)/64.,(floor(i/64.)+.5)/128.));
float z=a.z*(d.a*360.*grow+1.5)+line*a.z;vec2 q=a.xy-cam.xy;float rx=q.x*ang.x-q.y*ang.y,ry=q.x*ang.y+q.y*ang.x;
float dp=dist-(ry*ang.w+z*ang.z);float px=2.*rx*cam.z*dist/view.x,py=-2.*(ry*ang.z-z*ang.w)*cam.z*dist/view.y;
gl_Position=vec4(px,py-view.w*dp,dp-dist*.28,dp);
vec3 col=d.rgb*s;if(abs(i-sel)<.5)col=mix(col,vec3(1.),.55);if(line>0.)col=mix(col,vec3(0.),.45);c=vec4(col,1.);}`;
const FS=`precision mediump float;varying vec4 c;void main(){gl_FragColor=c;}`;
const GVS=`attribute vec2 p,t;uniform vec4 cam,ang,view;uniform float dist;varying vec2 v;
void main(){vec2 q=p-cam.xy;float rx=q.x*ang.x-q.y*ang.y,ry=q.x*ang.y+q.y*ang.x;float dp=dist-ry*ang.w;
gl_Position=vec4(2.*rx*cam.z*dist/view.x,-2.*ry*ang.z*cam.z*dist/view.y-view.w*dp,0.,dp);v=t;}`;
const GFS=`precision mediump float;uniform sampler2D img;varying vec2 v;void main(){gl_FragColor=texture2D(img,v);}`;

function prog(v,f){const p=gl.createProgram();[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].forEach(([t,s])=>{const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)});gl.linkProgram(p);return p}
const vbo=d=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);return b};
function texture(unit,img,filter){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
 [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,filter));
 [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE));
 if(img)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);return t}

function groundCanvas(g){const [w,h]=g.size,c=document.createElement('canvas');c.width=2048;c.height=Math.min(2048,Math.round(2048*h/w));
 const x=c.getContext('2d'),C={field:'#0e1728',park:'#0f2630',sand:'#1c2236',shore:'#1b2942',water:'#050a14',airfield:'#152038',apron:'#1a2742',road:'#34507e',trees:'#123038',structure:'#202d4a',bg:'#0b1220'};
 x.fillStyle=C.bg;x.fillRect(0,0,c.width,c.height);x.scale(c.width/w,c.height/h);
 g.order.forEach(k=>{x.fillStyle=C[k]||C.bg;(g.shapes[k]||[]).forEach(s=>{x.beginPath();for(let i=0;i<s.length;i+=2)i?x.lineTo(s[i],s[i+1]):x.moveTo(s[i],s[i+1]);x.fill()})});
 return {c,w,h,bg:C.bg}}

async function start(){if(started)return;started=true;note('Loading the city…');
 try{
  gl=gl3.getContext('webgl',{antialias:true});if(!gl)throw new Error('This browser cannot draw 3D. Turn on hardware acceleration.');
  const [t,g]=await Promise.all([gz('territories.bin'),gz('ground.bin')]);
  BOUNDS=t.bounds;const tri=[],line=[];
  Object.entries(t.territories).forEach(([code,v],n)=>{const p=[];for(let i=0;i<v.path.length;i++)if(typeof v.path[i]==='number')p.push([v.path[i],v.path[++i]]);
   const q=p.filter((a,i)=>{const b=p[(i+1)%p.length];return a[0]!==b[0]||a[1]!==b[1]});
   IDX[code]=n;T.push({code,...v,p:q});
   ears(q).forEach(i=>tri.push(q[i][0],q[i][1],1,n,1));
   q.forEach((a,i)=>{const b=q[(i+1)%q.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,s=.5+.22*Math.abs((b[0]-a[0])/l);
    [[a,0],[b,0],[b,1],[a,0],[b,1],[a,1]].forEach(([c,z])=>tri.push(c[0],c[1],z,n,s*(z?1:.75)));
    line.push(a[0],a[1],1,n,1,b[0],b[1],1,n,1)})});
  P=prog(VS,FS);GP=prog(GVS,GFS);buf.tri=vbo(tri);buf.line=vbo(line);nTri=tri.length/5;nLine=line.length/5;
  const G=groundCanvas(g);gl3.style.background=G.bg;
  buf.g=vbo([0,0,0,0, G.w,0,1,0, 0,G.h,0,1, 0,G.h,0,1, G.w,0,1,0, G.w,G.h,1,1]);
  tex.data=texture(0,null,gl.NEAREST);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  const small=document.createElement('canvas');small.width=2048;small.height=1024;small.getContext('2d').drawImage(G.c,0,0,2048,1024);
  tex.g=texture(1,small,gl.LINEAR);
  resize();if(!W){W=360;Hh=500}home();paintData();note('');
  grow=matchMedia('(prefers-reduced-motion: reduce)').matches?1:0;
  refresh(false);run();
 }catch(e){started=false;note(e.message,true)}}

function resize(){const r=box.getBoundingClientRect();if(!r.width)return;dpr=Math.min(2,devicePixelRatio||1);W=r.width;Hh=r.height;
 [gl3,ov].forEach(c=>{c.width=W*dpr;c.height=Hh*dpr});dirty=true}

/* Same projection as Torn PDA */
function proj(){const c=cam,cy=Math.cos(c.yaw),sy=Math.sin(c.yaw),cp=Math.cos(c.pitch),sp=Math.sin(c.pitch),dist=Math.max(Hh/c.zoom*1.15,700),ox=W/2,oy=Hh*(.5+.1*sp);
 return {cy,sy,cp,sp,dist,ox,oy,at(x,y,z){const dx=x-c.x,dy=y-c.y,rx=dx*cy-dy*sy,ry=dx*sy+dy*cy,d=dist-(ry*sp+z*cp);if(d<dist*.14)return null;const k=c.zoom*dist/d;return [ox+rx*k,oy+(ry*cp-z*sp)*k,d]},
  ground(px,py){const u=(px-ox)/c.zoom;let v=(py-oy)/c.zoom;if(sp>0)v=Math.max(v,-.7*cp*dist/sp);const ry=v*dist/(cp*dist+v*sp),rx=u*(dist-ry*sp)/dist;return [c.x+rx*cy+ry*sy,c.y-rx*sy+ry*cy]}}}
const fit=()=>Math.min(W/(BOUNDS[2]-BOUNDS[0]),Hh/(BOUNDS[3]-BOUNDS[1]));
function clamp(){cam.pitch=flat?0:Math.min(1.28,Math.max(0,cam.pitch));cam.zoom=Math.min(6,Math.max(fit()*.6,cam.zoom));
 cam.x=Math.min(BOUNDS[2]+600,Math.max(BOUNDS[0]-600,cam.x));cam.y=Math.min(BOUNDS[3]+600,Math.max(BOUNDS[1]-600,cam.y));dirty=true}
/* Fit the whole city. A tall screen gets the long side of the city running up and down. */
function home(){cam={yaw:W<Hh?-1.5:-.2,pitch:flat?0:.7,zoom:fit(),x:(BOUNDS[0]+BOUNDS[2])/2,y:(BOUNDS[1]+BOUNDS[3])/2};
 const L=T.map(t=>t.label);
 for(let n=0;n<5;n++){const p=proj();let a=1e9,b=-1e9,c=1e9,d=-1e9;L.forEach(l=>{const q=p.at(l[0],l[1],30);if(!q)return;a=Math.min(a,q[0]);b=Math.max(b,q[0]);c=Math.min(c,q[1]);d=Math.max(d,q[1])});
  const g=p.ground((a+b)/2,(c+d)/2),m=p.ground(W/2,Hh/2);cam.x+=g[0]-m[0];cam.y+=g[1]-m[1];cam.zoom*=Math.min((W-20)/(b-a),(Hh-30)/(d-c))}
 dirty=true}
function fly(i,z){const l=T[i].label;cam.x=l[0];cam.y=l[1];cam.zoom=z||Math.max(cam.zoom,.8);if(!flat)cam.pitch=.85;clamp()}

const hsl=(h,s,l)=>{const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))))};return [f(0),f(8),f(4)]};
const HUES=[4,28,48,88,140,172,196,220,250,335],RING=[[.7,.55],[.65,.42],[.8,.68]];
function colorFor(id){if(colors[id])return colors[id];if(id===mine)return colors[id]=hsl(285,.85,.62);const n=((Math.imul(id,2654435761))>>>0)%30,r=RING[n/10|0];return colors[id]=hsl(HUES[n%10],r[0],r[1])}
/* What a racket pays per day, in dollars at market price. null means no price yet. */
const worth=r=>{const w=r&&r.reward;if(!w)return null;const q=+w.quantity||0;if(w.type==='money')return q;if(w.type==='points')return ppt?q*ppt:null;const it=ITEMS[w.id];return it&&it.market_value?q*it.market_value:null};
const pays=r=>{const w=r.reward;if(!w)return 'Unknown';if(w.type==='money')return 'Cash';return num(w.quantity)+' x '+(w.type==='points'?'Points':(ITEMS[w.id]&&ITEMS[w.id].name)||'item')};
const rich=()=>rk.filter(r=>IDX[r.t]!==undefined).map(r=>({...r,v:worth(r)})).sort((a,b)=>(b.v||0)-(a.v||0));
const days=c=>{const a=own[c]&&own[c].at;return a?Math.max(0,(Date.now()/1000-a)/86400):0};
function paintData(){const d=new Uint8Array(64*128*4),max=Math.max(1,...T.map(t=>days(t.code)));colors={};const R={};rich().forEach(r=>R[r.t]=r.v||0);const top$=Math.max(1,...Object.values(R));
 T.forEach((t,i)=>{const w=own[t.code];let c=w&&w.rad?[118,255,3]:w&&w.f?colorFor(w.f):[42,53,80];
  if(mode==='money'){const v=R[t.code];if(v!==undefined){const k=Math.sqrt(v/top$);c=w&&w.f===mine&&mine?[199,125,255]:[Math.round(150+105*k),Math.round(92+128*k),Math.round(30+60*k)]}else c=w&&w.f===mine&&mine?[104,62,150]:w&&w.f?[52,68,104]:[34,43,66]}
  const h=flat?0:mode==='money'?(R[t.code]!==undefined?40+Math.sqrt(R[t.code]/top$)*600:4):mode==='respect'?16+(t.respect-15)/210*330:mode==='size'?t.size*62:mode==='slots'?16+(t.slots-5)/25*320:mode==='held'?(w&&w.at?10+Math.sqrt(days(t.code)/max)*340:5):0;
  heights[i]=Math.max(0,Math.min(360,h*.55));d.set([c[0],c[1],c[2],Math.round(heights[i]/360*255)],i*4)});
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex.data);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,64,128,0,gl.RGBA,gl.UNSIGNED_BYTE,d);dirty=true;legend()}

function draw3d(){const p=proj();gl.viewport(0,0,gl3.width,gl3.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const uni=pr=>{gl.useProgram(pr);const u=n=>gl.getUniformLocation(pr,n);gl.uniform4f(u('cam'),cam.x,cam.y,cam.zoom,0);gl.uniform4f(u('ang'),p.cy,p.sy,p.cp,p.sp);gl.uniform4f(u('view'),W,Hh,0,2*p.oy/Hh-1);gl.uniform1f(u('dist'),p.dist);return u};
 const attr=(pr,n,size,stride,off)=>{const l=gl.getAttribLocation(pr,n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,size,gl.FLOAT,false,stride,off)};
 const off=()=>{for(let i=0;i<4;i++)gl.disableVertexAttribArray(i)};
 off();gl.disable(gl.DEPTH_TEST);let u=uni(GP);gl.uniform1i(u('img'),1);gl.bindBuffer(gl.ARRAY_BUFFER,buf.g);attr(GP,'p',2,16,0);attr(GP,'t',2,16,8);gl.drawArrays(gl.TRIANGLES,0,6);
 off();gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);u=uni(P);gl.uniform1i(u('data'),0);gl.uniform1f(u('grow'),grow);gl.uniform1f(u('sel'),sel);
 const geo=b=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);attr(P,'a',4,20,0);attr(P,'s',1,20,16)};
 gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);gl.uniform1f(u('line'),0);geo(buf.tri);gl.drawArrays(gl.TRIANGLES,0,nTri);
 if(cam.zoom>.3){gl.uniform1f(u('line'),.6);geo(buf.line);gl.drawArrays(gl.LINES,0,nLine)}}

const top=(p,i)=>p.at(T[i].label[0],T[i].label[1],heights[i]*grow+2);
function drawMarks(t){o.setTransform(dpr,0,0,dpr,0,0);o.clearRect(0,0,W,Hh);const p=proj();
 const tag=(x,y,s,bg,fg)=>{o.font='700 13px "Barlow Condensed",sans-serif';const w=o.measureText(s).width+12;o.fillStyle=bg;o.beginPath();o.roundRect?o.roundRect(x-w/2,y-18,w,18,4):o.rect(x-w/2,y-18,w,18);o.fill();o.fillStyle=fg;o.textAlign='center';o.fillText(s,x,y-5)};
 if($('mrk').checked)rich().forEach((r,n)=>{const i=IDX[r.t],q=top(p,i);if(!q)return;const len=(n<5?70:30)*(mode==='money'?1:.5),g=o.createLinearGradient(0,q[1],0,q[1]-len);
  g.addColorStop(0,'rgba(255,214,102,.95)');g.addColorStop(1,'rgba(255,214,102,0)');o.fillStyle=g;o.fillRect(q[0]-2,q[1]-len,4,len);o.fillStyle='#ffe29a';o.beginPath();o.arc(q[0],q[1],3,0,7);o.fill();
  if(mode==='money'&&n<5&&r.v)tag(q[0],q[1]-len+8,'$'+cf(r.v),'#ffd666','#1a1200')});
 /* faction names over their largest holdings */
 const by={};Object.entries(own).forEach(([c,w])=>{if(w.f&&IDX[c]!==undefined)(by[w.f]=by[w.f]||[]).push(IDX[c])});
 const used=[];Object.entries(by).sort((a,b)=>b[1].length-a[1].length).slice(0,mode==='money'?0:10).forEach(([f,l])=>{if(!names[f])return;
  let mx=0,my=0;l.forEach(i=>{mx+=T[i].label[0];my+=T[i].label[1]});mx/=l.length;my/=l.length;
  const i=l.reduce((a,b)=>Math.hypot(T[a].label[0]-mx,T[a].label[1]-my)<Math.hypot(T[b].label[0]-mx,T[b].label[1]-my)?a:b),q=top(p,i);
  if(!q||q[0]<0||q[0]>W||q[1]<20||q[1]>Hh||used.some(u=>Math.abs(u[0]-q[0])<90&&Math.abs(u[1]-q[1])<26))return;used.push(q);tag(q[0],q[1]-4,names[f],'rgba(10,12,14,.82)','rgb('+colorFor(+f)+')')});
 wars.forEach(w=>{const i=IDX[w.territory];if(i===undefined)return;const q=top(p,i);if(!q)return;const r=(t/1200)%1;
  o.strokeStyle='rgba(255,80,60,'+(1-r)+')';o.lineWidth=2.5;o.beginPath();o.arc(q[0],q[1],7+r*16,0,7);o.stroke();
  o.strokeStyle='#ff6b57';o.lineWidth=2;o.beginPath();o.moveTo(q[0],q[1]);o.lineTo(q[0],q[1]-24);o.stroke();tag(q[0],q[1]-22,'War '+w.territory,'#ff6b57','#000')});
 if(sel>=0){const h=heights[sel]*grow+2;o.strokeStyle='#fff';o.lineWidth=2.5;o.beginPath();T[sel].p.forEach((a,i)=>{const q=p.at(a[0],a[1],h);if(q)i?o.lineTo(q[0],q[1]):o.moveTo(q[0],q[1])});o.closePath();o.stroke()}}

let last=0,running=false;
function run(){if(running)return;running=true;requestAnimationFrame(loop)}
function loop(t){if($('mapsec').hidden){running=false;return}
 requestAnimationFrame(loop);if(document.hidden)return;
 if(grow<1){grow=Math.min(1,grow+Math.min(50,t-last)/900);dirty=true}
 if(dirty){draw3d();drawMarks(t)}else if(wars.length&&t-stamp>60){drawMarks(t);stamp=t}
 dirty=false;last=t}

/* Data: territory ownership, territory wars, rackets, faction names */
const v2=path=>api('https://api.torn.com/v2/'+path+(path.includes('?')?'&':'?')+'key='+encodeURIComponent(KEY));
const who=f=>names[f]||('Faction '+f);
async function naming(ids){const need=[...new Set(ids)].filter(f=>f&&!names[f]).slice(0,14);
 for(const f of need){try{const j=await v2('faction/'+f+'/basic');if(j.basic&&j.basic.name)names[f]=j.basic.name}catch(e){break}}
 ls.set('tfn',JSON.stringify(names));dirty=true;panels()}
function myFaction(){try{const a=EX.px&&EX.px.faction&&EX.px.faction.faction_id,b=LAST&&LAST[3]&&LAST[3].ID;return +(a||b||0)}catch(e){return 0}}
async function refresh(force){if(busy)return;mine=myFaction();
 if(!KEY){note('Add your API key on the Settings tab to see who owns what.');paintData();panels();return}
 if(!force&&LK===KEY+mine&&Date.now()-(refresh.at||0)<3e5)return;busy=true;note('Loading owners and wars…');const fail=[];
 try{const all={};for(let off=0;off<6000;off+=500){const j=await v2('faction/territoryownership?limit=500&offset='+off),a=j.territoryOwnership||[];
   a.forEach(x=>all[x.id]={f:x.owned_by||0,at:x.acquired_at||0,rad:!!x.irradiated});if(a.length<500||!(j._metadata&&j._metadata.links&&j._metadata.links.next))break}own=all}catch(e){fail.push('Owners: '+e.message)}
 try{const j=await v2('faction/warfareterritory?limit=100&sort=DESC');wars=(j.warfareterritory||[]).filter(w=>w.result==='in_progress');
   wars.forEach(w=>[w.aggressor,w.defender].forEach(s=>{if(s&&s.id&&s.name)names[s.id]=s.name}))}catch(e){fail.push('Wars: '+e.message)}
 try{const j=await v2('faction/rackets');rk=(j.rackets||[]).map(r=>({t:r.territory,f:r.faction_id,name:r.name,level:r.level,desc:r.description,reward:r.reward}))}catch(e){fail.push('Rackets: '+e.message)}
 try{const j=await api('https://api.torn.com/market/?selections=pointsmarket&key='+encodeURIComponent(KEY));const c=Object.values(j.pointsmarket||{}).map(x=>+x.cost).filter(x=>x>0);ppt=c.length?Math.min(...c):0}catch(e){fail.push('Points price: '+e.message)}
 busy=false;if(!fail.length){refresh.at=Date.now();LK=KEY+mine}
 note(fail.length?fail.join(' · '):'Updated '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),fail.length);
 paintData();panels();const c={};Object.values(own).forEach(w=>{if(w.f)c[w.f]=(c[w.f]||0)+1});
 naming([mine,...Object.keys(c).sort((a,b)=>c[b]-c[a]).slice(0,10).map(Number)])}

function legend(){$('mapleg').textContent=mode==='money'&&!flat?'Gold towers are rackets. Taller and brighter pays more per day. '+(mine?'Purple: your faction.':''):'Height: '+(flat?'off (2D)':{respect:'daily respect',size:'territory size',slots:'wall slots',held:'days held',flat:'off'}[mode])+'. Colour: owner. '+(mine?'Purple: your faction. ':'')+'Grey: unclaimed.'}
const row=(a,b)=>'<div class="row"><span>'+a+'</span><span style="text-align:right">'+b+'</span></div>';
const go=(code,a,b)=>'<div class="row" data-tc="'+esc(code)+'" style="cursor:pointer"><span>'+a+'</span><span style="text-align:right">'+b+'</span></div>';
function money(){const l=rich(),ours=l.filter(r=>mine&&r.f===mine).reduce((a,r)=>a+(r.v||0),0),all=l.reduce((a,r)=>a+(r.v||0),0);
 $('mapsum').innerHTML=l.length?'<div class="m">Rackets pay per day, at market price</div><div class="big">$'+cf(all)+'</div><div class="m">'+(mine?'Your faction’s share: $'+cf(ours):'')+'</div>':'<div class="m">'+(KEY?'No racket data yet.':'Add your API key to see racket money.')+'</div>';
 $('mappay').innerHTML=l.length?l.slice(0,8).map((r,n)=>go(r.t,'<b>'+(n+1)+'. '+esc(r.t)+'</b> '+esc(who(r.f))+'<br><span class="m">'+esc(pays(r))+'</span>',r.v===null?'No price':'$'+cf(r.v))).join(''):'<div class="m">Nothing to rank yet.</div>'}
function panels(){money();
 $('mapwars').innerHTML=wars.length?wars.map(w=>{const a=w.aggressor||{},d=w.defender||{};return go(w.territory,'<b>'+esc(w.territory)+'</b> '+esc(who(a.id))+' attacks '+esc(who(d.id)),num(a.score||0)+(w.target?' / '+num(w.target):''))}).join(''):'<div class="m">'+(KEY?'No territory wars right now.':'Add your API key to see wars.')+'</div>';
 const c={};Object.entries(own).forEach(([k,w])=>{const i=IDX[k];if(!w.f||i===undefined)return;const x=c[w.f]=c[w.f]||{n:0,r:0};x.n++;x.r+=T[i].respect});
 const l=Object.entries(c).sort((a,b)=>b[1].r-a[1].r),shown=l.slice(0,5);if(mine&&c[mine]&&!shown.some(x=>+x[0]===mine))shown.push([mine,c[mine]]);
 $('maptop').innerHTML=shown.length?shown.map(([f,x])=>'<div class="row"><span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:8px;background:rgb('+colorFor(+f)+')"></i>'+esc(who(f))+(+f===mine?' (you)':'')+'</span><span>'+x.n+' held, '+num(x.r)+' respect/day</span></div>').join(''):'<div class="m">No owner data yet.</div>';
 const tg={};if(mine)T.forEach(t=>{if(!own[t.code]||own[t.code].f!==mine)return;t.neighbors.forEach(n=>{const i=IDX[n];if(i!==undefined&&!(own[n]&&own[n].f===mine))tg[n]=T[i]})});
 const tl=Object.values(tg).sort((a,b)=>b.respect-a.respect).slice(0,6);
 $('maptgt').innerHTML=tl.length?tl.map(t=>go(t.code,'<b>'+t.code+'</b> '+esc(own[t.code]&&own[t.code].f?who(own[t.code].f):'Unclaimed'),t.respect+' respect/day')).join(''):'<div class="m">Your faction holds no territory, so there are no border targets.</div>';
 if(sel>=0)info()}
function info(){const t=T[sel],w=own[t.code]||{},r=rk.find(x=>x.t===t.code),war=wars.find(x=>x.territory===t.code),el=$('mapsel');el.hidden=false;
 el.innerHTML='<div style="display:flex;justify-content:space-between"><div class="big">'+t.code+'</div><button id="mclose" style="margin:0">Close</button></div>'+
  row('Owner',esc(w.f?who(w.f):KEY?'Unclaimed':'Unknown'))+(w.at?row('Held',Math.floor(days(t.code))+' days'):'')+row('Daily respect',t.respect)+row('Wall slots',t.slots)+row('Size / sector',t.size+' / '+t.sector)+
  (w.rad?row('Status','<span class="warn">Irradiated</span>'):'')+(r?row('Racket',esc(r.name||'Racket')+' (level '+r.level+')')+row('Pays per day',esc(pays(r))+(worth(r)===null?'':' ($'+cf(worth(r))+')')):'')+(war?row('War','<span class="bad">'+esc(who((war.aggressor||{}).id))+' attacking</span>'):'')+row('Borders',t.neighbors.join(', '));
 $('mclose').onclick=()=>{sel=-1;el.hidden=true;dirty=true}}
function pick(i,f){sel=i;if(f)fly(i);info();dirty=true;const w=own[T[i].code];if(w&&w.f&&!names[w.f])naming([w.f])}
function tap(x,y){const p=proj();let best=-1,bd=1e12;T.forEach((t,i)=>{const h=heights[i]*grow+2;let inside=false,depth=0,n=t.p.length,pts=[];
  for(const a of t.p){const q=p.at(a[0],a[1],h);if(!q)return;pts.push(q);depth+=q[2]/n}
  for(let a=0,b=n-1;a<n;b=a++){const A=pts[a],B=pts[b];if((A[1]>y)!==(B[1]>y)&&x<(B[0]-A[0])*(y-A[1])/(B[1]-A[1])+A[0])inside=!inside}
  if(inside&&depth<bd){bd=depth;best=i}});
 if(best>=0)pick(best,false);else{sel=-1;$('mapsel').hidden=true;dirty=true}}

function stop(){if(!tour)return;clearInterval(tour.a);clearInterval(tour.b);tour=null;document.querySelector('[data-k=tour]').textContent='Tour';note('')}
/* Gestures: one finger moves, two fingers pinch and twist, two fingers up or down tilt */
const pts=new Map();let moved=0,prev=null;
const at=e=>{const r=ov.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
function hold(from,to,zoom,turn){const a=proj().ground(from[0],from[1]);cam.zoom*=zoom;cam.yaw+=turn;clamp();const b=proj().ground(to[0],to[1]);cam.x+=a[0]-b[0];cam.y+=a[1]-b[1];clamp()}
ov.onpointerdown=e=>{if(!cam)return;stop();ov.setPointerCapture(e.pointerId);if(!pts.size)moved=0;pts.set(e.pointerId,at(e));prev=null};
ov.onpointermove=e=>{if(!pts.has(e.pointerId))return;const old=pts.get(e.pointerId),now=at(e);pts.set(e.pointerId,now);moved+=Math.hypot(now[0]-old[0],now[1]-old[1]);
 if(pts.size===1){if(e.buttons&2||e.shiftKey){cam.yaw+=(now[0]-old[0])*.008;cam.pitch+=(now[1]-old[1])*.006;clamp()}else hold(old,now,1,0);return}
 const [a,b]=[...pts.values()],m=[(a[0]+b[0])/2,(a[1]+b[1])/2],d=Math.hypot(a[0]-b[0],a[1]-b[1]),g=Math.atan2(b[1]-a[1],b[0]-a[0]);
 if(prev){let turn=g-prev.g;if(turn>Math.PI)turn-=2*Math.PI;if(turn<-Math.PI)turn+=2*Math.PI;const dy=m[1]-prev.m[1];
  if(Math.abs(dy)>Math.abs(d-prev.d)*1.5&&Math.abs(turn)<.03){cam.pitch+=dy*.008;clamp()}else hold(prev.m,m,d/(prev.d||d),turn)}prev={m,d,g};moved=99};
ov.onpointerup=ov.onpointercancel=e=>{const p=pts.get(e.pointerId);pts.delete(e.pointerId);prev=null;if(e.type==='pointerup'&&p&&!pts.size&&moved<8)tap(p[0],p[1])};
ov.oncontextmenu=e=>e.preventDefault();
ov.onwheel=e=>{if(!cam)return;e.preventDefault();hold(at(e),at(e),Math.exp(-e.deltaY*.0015),0)};
$('mapctl').onclick=e=>{const b=e.target.closest('button');if(!b||!cam)return;const k=b.dataset.k;
 if(k==='in')cam.zoom*=1.5;if(k==='out')cam.zoom/=1.5;if(k==='rot')cam.yaw+=Math.PI/8;if(k==='tilt')cam.pitch=cam.pitch>1.1?.35:cam.pitch+.3;
 if(k==='2d'){flat=!flat;b.textContent=flat?'3D':'2D';cam.pitch=flat?0:.85;paintData()}
 if(k==='tour'){if(tour)return stop();const l=rich().slice(0,5);if(!l.length){note('No rackets to tour yet.',true);return}let n=0;
  const next=()=>{const r=l[n++%l.length];pick(IDX[r.t],false);fly(IDX[r.t],.55);note('Tour '+((n-1)%l.length+1)+' of '+l.length+': '+r.t+(r.v?', $'+cf(r.v)+' per day':''))};
  next();tour={a:setInterval(next,4500),b:setInterval(()=>{cam.yaw+=.012;dirty=true},50)};b.textContent='Stop';return}
 stop();if(k==='home'){sel=-1;$('mapsel').hidden=true;home()}else clamp()};
$('mh').onchange=e=>{mode=e.target.value;if(gl)paintData()};
$('mrk').onchange=()=>{dirty=true};
$('mref').onclick=()=>started?refresh(true):start();
$('mapq').onchange=e=>{const q=e.target.value.trim().toLowerCase();if(!q||!cam)return;let i=IDX[q.toUpperCase()];
 if(i===undefined){const f=Object.keys(names).find(k=>names[k].toLowerCase().includes(q)),c=f&&Object.keys(own).find(c=>own[c].f===+f);if(c)i=IDX[c]}
 if(i===undefined)note('No territory code or loaded faction name matches "'+q+'".',true);else{note('');pick(i,true)}};
$('mapsec').addEventListener('click',e=>{const r=e.target.closest('[data-tc]');if(!r||!cam)return;const i=IDX[r.dataset.tc];if(i!==undefined){pick(i,true);box.scrollIntoView({block:'start',behavior:'smooth'})}});
const opened=()=>{if($('mapsec').hidden)return;if(!started)start();else if(cam){resize();refresh(false);run()}};
new MutationObserver(opened).observe($('mapsec'),{attributes:true,attributeFilter:['hidden']});
addEventListener('resize',()=>{if(cam&&!$('mapsec').hidden){resize();clamp()}});
opened();
})();
