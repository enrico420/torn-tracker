/* Racing tab, level holding card and festive theme. */
const XS=(sel)=>document.querySelector(sel);
const STATS=[['top_speed','Top speed'],['acceleration','Acceleration'],['braking','Braking'],['handling','Handling'],['safety','Safety'],['dirt','Dirt'],['tarmac','Tarmac']];
const show_=v=>v===undefined||v===null?'–':num(v);
let CARS=[],RSTAT=null;

function drawCars(){
 const cls=XS('#rcls').value,by=XS('#rsort').value;
 const list=CARS.filter(c=>cls==='all'||c.class===cls).sort((a,b)=>(b[by]||0)-(a[by]||0));
 const bar=(c,[k,l])=>'<div class="row"><span>'+l+'</span><b>'+show_(c[k])+'</b></div><progress max="'+Math.max(1,...CARS.map(x=>x[k]||0))+'" value="'+(c[k]||0)+'"></progress>';
 XS('#rcars').innerHTML=list.map(c=>'<details class="card"><summary><b>'+esc(c.name||c.car_item_name)+'</b> · class '+esc(c.class)+'<div class="m">'+esc(c.car_item_name)+' · '+show_(c.races_won)+' wins of '+show_(c.races_entered)+' · '+STATS.find(s=>s[0]===by)?.[1]+' '+show_(c[by])+'</div></summary>'+STATS.map(s=>bar(c,s)).join('')+'</details>').join('')||'<div class="card m">No cars found for this class.</div>';
}
function drawRacing(){
 const p=RSTAT||{},rate=p.racesentered?Math.round(p.raceswon/p.racesentered*100)+'%':'–';
 XS('#rsum').innerHTML=kv([['Racing skill',p.racingskill??'–'],['Races entered',show_(p.racesentered)],['Races won',show_(p.raceswon)],['Win rate',rate],['Racing points',show_(p.racingpointsearned)],['Cars available',CARS.length]]);
 XS('#rbest').innerHTML=kv(CARS.length?STATS.map(([k,l])=>{const c=CARS.reduce((a,b)=>(b[k]||0)>(a[k]||0)?b:a);return [l,esc(c.name||c.car_item_name)+' ('+show_(c[k])+')']}):[['Best cars','–']]);
 const classes=[...new Set(CARS.map(c=>c.class))].sort(),old=XS('#rcls').value;
 XS('#rcls').innerHTML=['all',...classes].map(c=>'<option value="'+esc(c)+'">'+(c==='all'?'All classes':'Class '+esc(c))+'</option>').join('');
 XS('#rcls').value=classes.includes(old)?old:'all';
 drawCars();
}
async function loadRacing(){
 if(!KEY)return;
 const k='&key='+encodeURIComponent(KEY);
 XS('#rmsg').textContent='Loading your garage...';
 const [s,c]=await Promise.all([opt(()=>api('https://api.torn.com/user/?selections=personalstats'+k)),opt(()=>api('https://api.torn.com/v2/user/enlistedcars?'+k.slice(1)))]);
 RSTAT=s.personalstats||null;
 CARS=(c.enlistedcars||[]).filter(x=>!x.is_removed);
 XS('#rmsg').textContent=[s._e,c._e].filter(Boolean).join(' ');
 drawRacing();
}
XS('#rsort').innerHTML=STATS.concat([['races_won','Wins']]).map(([k,l])=>'<option value="'+k+'">Sort by '+l.toLowerCase()+'</option>').join('');
XS('#rsort').onchange=XS('#rcls').onchange=drawCars;
const needRacing=()=>{if(window._tab==='Racing'&&!XS('#rmsg').textContent&&!RSTAT)loadRacing()};
document.addEventListener('click',()=>setTimeout(needRacing));
document.addEventListener('painted',needRacing);

/* Level holding: Torn gives the shown level only. The true level is typed in by hand. */
const lv=document.createElement('div');lv.className='card';
lv.innerHTML='<b>Level holding</b><div id="lvnow"></div><label class="m">True level from a Candle Shop check<input id="lvtrue" type="number" min="1" max="100" inputmode="numeric"></label><button id="lvsave">Save check</button>';
XS('section[data-t="Overview"]').append(lv);
function drawLevel(){
 const d=JSON.parse(ls.get('tlevel')||'null'),now=EX.px&&EX.px.level;
 XS('#lvnow').innerHTML=kv([['Level shown in Torn',now??'–'],['True level, last checked',d?d.v:'Not checked'],['Check date',d?d.on:'–']]);
}
XS('#lvsave').onclick=()=>{const v=Math.floor(+XS('#lvtrue').value);if(v<1||v>100)return;ls.set('tlevel',JSON.stringify({v:v,on:new Date().toLocaleDateString('en-ZA')}));drawLevel()};
document.addEventListener('painted',drawLevel);drawLevel();

/* Festive theme: CSS only, so it costs little power. */
const css=document.createElement('style');
css.textContent='.fest body,html.fest{--up:#4ade80}.fest h1{color:#ffd76a}.fest .card{border-color:#1f7a45}.fest button{background:#c62839;color:#fff;border-color:#ffd76a}.fest #lights{display:flex;justify-content:space-between;pointer-events:none;position:fixed;left:6px;right:6px;top:env(safe-area-inset-top,0px);z-index:40}#lights,#snow{display:none}.fest #lights i{width:7px;height:10px;border-radius:50%;background:#e5383b}#lights i:nth-child(3n+2){background:#ffd76a!important}#lights i:nth-child(3n){background:#2fbf71!important}.fest #snow{display:block}#snow i{position:fixed;top:-12px;pointer-events:none;z-index:39;width:5px;height:5px;border-radius:50%;background:#fff;opacity:.6;animation:snow linear infinite}@keyframes snow{to{transform:translate(24px,105vh)}}@media(prefers-reduced-motion:reduce){#snow{display:none!important}}progress{width:100%;height:6px;accent-color:#e5383b}';
document.head.append(css);
document.body.insertAdjacentHTML('beforeend','<div id="lights" aria-hidden="true">'+'<i></i>'.repeat(15)+'</div><div id="snow" aria-hidden="true">'+Array.from({length:14},(_,i)=>'<i style="left:'+(i*7+3)+'%;animation-duration:'+(9+i%5*2)+'s;animation-delay:-'+i+'s"></i>').join('')+'</div>');
const fb=document.createElement('button');XS('section[data-t="Settings"]').prepend(fb);
function festive(on){document.documentElement.classList.toggle('fest',on);fb.textContent=on?'Turn festive theme off':'Turn festive theme on'}
fb.onclick=()=>{const on=ls.get('tfest')==='0';ls.set('tfest',on?'1':'0');festive(on)};
festive(ls.get('tfest')!=='0');

/* Vault tracker: saves each change in the Private Island vault. */
const vc=document.createElement('div');vc.className='card';
XS('#cash').closest('section').append(vc);
const signed=n=>(n>0?'+':'')+fmt(n);
function drawVault(){
 const u=LAST&&LAST[0];
 if(!u||u.vault_amount===undefined)return;
 const log=JSON.parse(ls.get('tvault')||'[]'),now=u.vault_amount;
 if(!log.length||log[log.length-1].v!==now){log.push({t:Date.now(),v:now});ls.set('tvault',JSON.stringify(log.slice(-500)))}
 const since=days=>{const old=[...log].reverse().find(e=>e.t<=Date.now()-days*864e5)||log[0];return signed(now-old.v)};
 const rows=log.slice(-11).map((e,i,a)=>i?[new Date(e.t).toLocaleString('en-ZA',{dateStyle:'medium',timeStyle:'short'}),signed(e.v-a[i-1].v)+' → '+fmt(e.v)]:null).filter(Boolean).reverse();
 vc.innerHTML='<b>Private Island vault</b>'+kv([['In the vault now',fmt(now)],['Change in 24 hours',since(1)],['Change in 7 days',since(7)],...rows])+'<div class="m">A change is saved when the app sees it. Several moves between two checks show as one.</div>';
}
document.addEventListener('painted',drawVault);drawVault();

/* Company card: your own effectiveness and addiction, one saved point per Torn company day. */
const jc=document.createElement('div');jc.className='card';
jc.innerHTML='<b>My company and addiction</b><div id="jmsg" class="m">Loading company data...</div><div id="jbody"></div>';
XS('section[data-t="Overview"]').prepend(jc);
const label=k=>k.charAt(0).toUpperCase()+k.slice(1).replace(/_/g,' ');
function showCompany(me){
 const eff=me.effectiveness||{},add=eff.addiction||0,log=JSON.parse(ls.get('tjob')||'{}');
 /* The company report is made shortly after 18:00 Torn time. */
 const day=new Date(Date.now()-658e5).toISOString().slice(0,10);
 log[day]={a:add,e:eff.total??null};
 const days=Object.keys(log).sort().slice(-90);
 ls.set('tjob',JSON.stringify(Object.fromEntries(days.map(d=>[d,log[d]]))));
 const colour=add<=-5?'#ff6b6b':add<0?'#ffd76a':'#4ade80';
 const bars=days.slice(-14).reverse().map(d=>'<div class="row"><span>'+d+'</span><b>'+log[d].a+' · total '+(log[d].e??'–')+'</b></div><progress max="30" value="'+Math.min(30,Math.abs(log[d].a))+'"></progress>').join('');
 XS('#jmsg').textContent='';
 XS('#jbody').innerHTML='<div class="m">Addiction penalty</div><div style="font-size:2.4rem;font-weight:700;color:'+colour+'">'+add+'</div>'+kv(Object.entries(eff).map(([k,v])=>[esc(label(k)),v]).concat([['Position',esc(me.position?.name||me.position||'–')],['Days in company',me.days_in_company??'–']]))+'<b>History</b>'+bars;
}
async function loadCompany(){
 if(!KEY)return;
 const k='key='+encodeURIComponent(KEY);
 const [u,c]=await Promise.all([opt(()=>api('https://api.torn.com/user/?selections=basic&'+k)),opt(()=>api('https://api.torn.com/v2/company/employees?'+k))]);
 const me=Object.values(c.employees||{}).find(x=>x.id===u.player_id);
 if(me)return showCompany(me);
 XS('#jmsg').textContent=u._e||c._e||'No company record found. You need a job and a Limited Access key.';
}
document.addEventListener('painted',loadCompany);
