/* Racing tab, level holding card, vault and company. */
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
XS('section[data-t="Level"]').append(lv);
function drawLevel(){
 const d=JSON.parse(ls.get('tlevel')||'null'),now=EX.px&&EX.px.level;
 XS('#lvnow').innerHTML=kv([['Level shown in Torn',now??'–'],['True level, last checked',d?d.v:'Not checked'],['Check date',d?d.on:'–']]);
}
XS('#lvsave').onclick=()=>{const v=Math.floor(+XS('#lvtrue').value);if(v<1||v>100)return;ls.set('tlevel',JSON.stringify({v:v,on:new Date().toLocaleDateString('en-ZA')}));drawLevel()};
document.addEventListener('painted',drawLevel);drawLevel();

/* Vault tracker: saves each change in the Private Island vault. */
const vc=document.createElement('div');vc.className='card';
XS('#cash').closest('section').append(vc);
const signed=n=>(n>0?'+':'')+fmt(n);
/* Owner split: a move counts as mine until it is marked as my spouse's. */
vc.innerHTML='<b>Private Island vault</b><div id="vrows"></div><label class="m">Set the share of <span id="vsn">your spouse</span> now ($)<input id="vshare" inputmode="numeric"></label><button id="vsave">Save share</button><div class="m" id="vmsg" role="status">A change is saved when the app sees it. Several moves between two checks show as one. Set the share again to correct it.</div>';
let spouse='Spouse',asked=false;
/* The spouse name comes from the profile. One call each time the app opens. */
async function loadSpouse(){
 if(!KEY||asked)return;
 asked=true;
 const p=await opt(()=>api('https://api.torn.com/user/?selections=profile&key='+encodeURIComponent(KEY)));
 asked=!p._e;
 if(!p.married?.spouse_id)return;
 spouse=p.married.spouse_name;
 drawVault();
}
document.addEventListener('painted',loadSpouse);
const vlog=()=>JSON.parse(ls.get('tvault')||'[]');
const own=()=>JSON.parse(ls.get('tvown')||'{"s":0,"t":0}');
const share=(log,o)=>log.reduce((n,e,i)=>i&&e.w&&e.t>o.t?n+e.v-log[i-1].v:n,o.s);
function saveVault(log){
 const cut=log.length-500,o=own();
 /* Keep the share of moves that drop off the log. */
 if(cut>0)ls.set('tvown',JSON.stringify({s:share(log.slice(0,cut+1),o),t:o.t}));
 ls.set('tvault',JSON.stringify(log.slice(-500)));
}
const who=(e,o)=>e.t>o.t?' <button class="lk" data-v="'+e.t+'">'+(e.w?esc(spouse):'Me')+'</button>':'';
function drawVault(){
 const u=LAST&&LAST[0];
 if(!u||u.vault_amount===undefined)return;
 const log=vlog(),now=u.vault_amount;
 if(!log.length||log[log.length-1].v!==now){log.push({t:Date.now(),v:now});saveVault(log)}
 const since=days=>{const old=[...log].reverse().find(e=>e.t<=Date.now()-days*864e5)||log[0];return signed(now-old.v)};
 const o=own(),wife=share(log,o);
 const rows=log.slice(-11).map((e,i,a)=>i?[new Date(e.t).toLocaleString('en-ZA',{dateStyle:'medium',timeStyle:'short'}),signed(e.v-a[i-1].v)+' → '+fmt(e.v)+who(e,o)]:null).filter(Boolean).reverse();
 XS('#vsn').textContent=spouse;
 XS('#vrows').innerHTML=kv([['In the vault now',fmt(now)],['My money',fmt(now-wife)],['Money of '+esc(spouse),fmt(wife)],['Change in 24 hours',since(1)],['Change in 7 days',since(7)],...rows]);
}
vc.onclick=ev=>{
 const b=ev.target.closest('[data-v]');
 if(!b)return;
 const log=vlog(),e=log.find(x=>x.t===+b.dataset.v);
 if(!e)return;
 e.w=e.w?0:1;saveVault(log);drawVault();
};
XS('#vsave').onclick=()=>{
 const raw=XS('#vshare').value.replace(/[$, ]/g,''),n=Number(raw),now=LAST&&LAST[0]&&LAST[0].vault_amount;
 if(!/^\d+$/.test(raw)||!(n<=now)){XS('#vmsg').textContent='Type a whole amount that is not more than the vault holds.';return}
 ls.set('tvown',JSON.stringify({s:n,t:Date.now()}));XS('#vshare').value='';XS('#vmsg').textContent='Share saved.';drawVault();
};
document.addEventListener('painted',drawVault);drawVault();

/* Company tab: addiction, job and effectiveness. One point is saved per Torn company day. */
const label=k=>k.charAt(0).toUpperCase()+k.slice(1).replace(/_/g,' ');
const card=(title,rows)=>'<h2>'+title+'</h2><div class="card">'+kv(rows)+'</div>';
function saveJob(add,total){
 const log=JSON.parse(ls.get('tjob')||'{}');
 /* The company report is made shortly after 18:00 Torn time. */
 log[new Date(Date.now()-658e5).toISOString().slice(0,10)]={a:add,e:total};
 ls.set('tjob',JSON.stringify(Object.fromEntries(Object.entries(log).sort().slice(-90))));
}
function showCompany(me){
 const eff=me.effectiveness||{},add=eff.addiction||0,tone=add<=-5?'down':add<0?'warn':'ok';
 saveJob(add,eff.total??null);
 const parts=Object.entries(eff).filter(([k])=>k!=='addiction'&&k!=='total').map(([k,v])=>[esc(label(k)),v]);
 XS('#jmsg').textContent='';
 XS('#jbody').innerHTML='<div class="card"><div class="row"><span>Addiction level</span><b class="'+tone+'">'+add+'</b></div></div>'
  +card('My job',[['Position',esc(me.position?.name||me.position||'–')],['Days in company',me.days_in_company??'–']])
  +card('Effectiveness',parts.concat([['Total',eff.total??'–']]));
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

/* Big clock in Torn time. It changes once a minute. */
const tclock=document.createElement('div');tclock.id='clock';tclock.className='card';
XS('section[data-t="Overview"]').prepend(tclock);
function drawClock(){const d=new Date().toISOString();tclock.innerHTML='<b>'+d.slice(11,16)+'</b><span class="m">'+d.slice(0,10)+' TCT</span>';setTimeout(drawClock,6e4-Date.now()%6e4)}
drawClock();
