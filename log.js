/* Activity log: automatic vault share and reports. Needs a key that can read the user log. */
const vc=document.createElement('div');vc.className='card';
XS('#cash').closest('section').append(vc);
const signed=n=>(n>0?'+':'')+fmt(n);
const json=(k,d)=>JSON.parse(ls.get(k)||d);
const tornUrl=q=>'https://api.torn.com/'+q+'&key='+encodeURIComponent(KEY);
const num0=v=>Number(v)||0;
const first=(d,keys)=>keys.map(k=>d[k]).find(v=>v!==undefined);

/* Torn returns 100 entries at most, newest first. Page back until the list is short. */
async function readLog(query,max){
 const all={};let to='';
 for(let i=0;i<max;i++){
  const a=Object.entries((await api(tornUrl('user/?selections=log'+query+to))).log||{});
  a.forEach(([id,e])=>all[id]=e);
  if(a.length<100)return {list:Object.values(all),cut:false};
  to='&to='+Math.min(...a.map(x=>x[1].timestamp));
 }
 return {list:Object.values(all),cut:true};
}

/* Vault share */
vc.innerHTML='<b>Vault share</b><div id="vrows"></div><label class="m">Set my share now ($)<input id="vshare" inputmode="numeric"></label><button id="vsave">Save share</button><div class="m" id="vmsg" role="status"></div>';
let names={me:'Me',spouse:'Spouse'},named=false,syncing=false;
async function loadNames(){
 if(named)return;
 const p=await api(tornUrl('user/?selections=profile'));
 named=true;
 names={me:p.name||'Me',spouse:p.married?.spouse_id?p.married.spouse_name:'Spouse'};
}
function vaultMove(e){
 const v=first(e.data||{},['deposited','withdrawn','deposit','withdraw','withdrawal','amount','money']);
 if(v===undefined)throw new Error('Unknown vault entry. Fields: '+Object.keys(e.data||{}).join(', '));
 return /withdr/i.test(e.title)||+e.log===5851?-num0(v):num0(v);
}
async function syncShare(){
 const s=json('tvshare','null');
 if(!s)return;
 const r=await readLog('&log=5850,5851&from='+(s.t+1),20);
 if(r.cut)throw new Error('Too many vault moves. Set your share again.');
 if(!r.list.length)return;
 ls.set('tvshare',JSON.stringify({m:r.list.reduce((n,e)=>n+vaultMove(e),s.m),t:Math.max(...r.list.map(e=>e.timestamp))}));
}
const side=(name,v,align)=>'<div style="text-align:'+align+'"><span style="color:var(--ac)">'+esc(name)+'</span><br><b class="ok">'+v+'</b></div>';
function drawVault(){
 const u=LAST&&LAST[0];
 if(!u||u.vault_amount===undefined)return;
 const now=u.vault_amount,log=json('tvault','[]'),s=json('tvshare','null');
 if(!log.length||log[log.length-1].v!==now){log.push({t:Date.now(),v:now});ls.set('tvault',JSON.stringify(log.slice(-500)))}
 const since=days=>{const old=[...log].reverse().find(e=>e.t<=Date.now()-days*864e5)||log[0];return signed(now-old.v)};
 const split='<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin:10px 0">'+side(names.me,s?fmt(s.m):'–','left')+'<b style="align-self:center">'+fmt(now)+'</b>'+side(names.spouse,s?fmt(now-s.m):'–','right')+'</div>';
 XS('#vrows').innerHTML=split+kv([['Change in 24 hours',since(1)],['Change in 7 days',since(7)]]);
}
async function updateVault(){
 if(!KEY||syncing)return;
 syncing=true;
 drawVault();
 const r=await opt(async()=>{await loadNames();await syncShare()});
 XS('#vmsg').textContent=r?._e?'The share is not up to date. '+r._e:'';
 syncing=false;
 drawVault();
}
XS('#vsave').onclick=()=>{
 const raw=XS('#vshare').value.replace(/[$, ]/g,''),now=LAST&&LAST[0]&&LAST[0].vault_amount;
 if(!/^\d+$/.test(raw)||!(+raw<=now)){XS('#vmsg').textContent='Type a whole amount that is not more than the vault holds.';return}
 ls.set('tvshare',JSON.stringify({m:+raw,t:Math.floor(Date.now()/1000)}));
 XS('#vshare').value='';
 updateVault();
};
document.addEventListener('painted',updateVault);

/* Reports. Read only on request and kept in memory, to save data and battery. */
const rep=XS('section[data-t="Reports"]');
rep.innerHTML='<div class="card"><button data-days="7">Load 7 days</button> <button data-days="30">Load 30 days</button><div class="m" id="pmsg" role="status">Figures are estimates from your activity log.</div></div><div id="pbody"></div>';
const amount=d=>num0(first(d,['money_gained','cost_total','total_cost','cost','money','won_amount','winnings','bet_amount','bet','total_value','pay']));
const add=(map,key,i,v)=>{map[key]=map[key]||[0,0];map[key][i]+=v};
const table=(title,rows)=>'<h2>'+title+'</h2><div class="card">'+(rows.length?kv(rows):'<span class="m">No entries found.</span>')+'</div>';
function moneyReport(list){
 const cat={};let skipped=0;
 list.filter(e=>!/vault|bank|deposit|withdraw/i.test(e.title)&&amount(e.data||{})).forEach(e=>{
  const out=/buy|bought|purchase|send|sent|fee|upkeep|rehab|\bbet\b|lose|lost/i.test(e.title);
  if(!out&&!/sell|sold|sale|receive|\bwon\b|\bwin|pay|dividend|interest|gain|success/i.test(e.title)){skipped++;return}
  add(cat,e.category||'Other',out?1:0,amount(e.data));
 });
 const rows=Object.entries(cat).map(([k,v])=>[esc(k),'+'+fmt(v[0])+' / -'+fmt(v[1])]);
 const sum=i=>Object.values(cat).reduce((n,v)=>n+v[i],0);
 return table('Money in / out',rows.concat([['Net',signed(sum(0)-sum(1))],['Entries not counted',skipped]]));
}
function tradeReport(list,items){
 const got={},sold={};
 list.forEach(e=>{
  const d=e.data||{},buy=/buy|bought/i.test(e.title),sell=/sell|sold/i.test(e.title);
  const lines=d.items?Object.values(d.items):d.item?[{id:d.item,qty:d.quantity||1}]:[];
  /* One item per entry only, because a total cannot be split between items. */
  if(!(buy||sell)||lines.length!==1)return;
  const q=num0(lines[0].qty)||1,total=amount(d)||num0(d.cost_each)*q,map=buy?got:sold;
  if(!total)return;
  add(map,lines[0].id,0,q);add(map,lines[0].id,1,total);
 });
 const rows=Object.keys(sold).filter(id=>got[id]).map(id=>[id,sold[id][1]-got[id][1]/got[id][0]*sold[id][0]])
  .sort((a,b)=>b[1]-a[1]).slice(0,15).map(([id,p])=>[esc(items[id]?.name||'Item '+id),signed(Math.round(p))]);
 return table('Trading profit',rows);
}
function trainingReport(list){
 const t={};let rehab=0;
 const count=(k,v)=>t[k]=(t[k]||0)+v;
 list.forEach(e=>{
  const d=e.data||{};
  Object.keys(d).filter(k=>/_increased$/.test(k)).forEach(k=>count(k.replace('_increased',' gained'),num0(d[k])));
  if(e.category==='Gym')count('energy used',num0(d.energy_used));
  if(/^item use.*(xanax|vicodin|ecstasy|lsd|opium|pcp|speed|shrooms|cannabis|ketamine|love juice)/i.test(e.title))count('drugs used',1);
  if(/overdose/i.test(e.title))count('overdoses',1);
  if(/rehab/i.test(e.title))rehab+=amount(d);
 });
 const rows=Object.entries(t).map(([k,v])=>[esc(label(k)),num(Math.round(v*100)/100)]);
 return table('Training and drugs',rows.concat(rehab?[['Rehab cost',fmt(rehab)]]:[]));
}
function gameReport(list){
 const g={};
 list.filter(e=>/crime|casino/i.test(e.category||'')).forEach(e=>{
  const d=e.data||{},casino=/casino/i.test(e.category);
  const net=casino?num0(first(d,['won_amount','winnings']))-num0(first(d,['bet_amount','bet','cost'])):num0(d.money_gained);
  const key=casino?String(e.title).replace(/ (win|lose|start|lost|won).*$/i,''):'Crimes';
  add(g,key,0,1);add(g,key,1,net);
 });
 return table('Crime and casino',Object.entries(g).map(([k,v])=>[esc(k)+' ('+v[0]+')',signed(v[1])]));
}
rep.onclick=async ev=>{
 const days=+ev.target.dataset.days;
 if(!days)return;
 if(!KEY){XS('#pmsg').textContent='Add your key in Settings first.';return}
 const buttons=rep.querySelectorAll('button'),busy=on=>buttons.forEach(b=>b.disabled=on);
 busy(true);XS('#pmsg').textContent='Loading. A long log can take a minute.';
 const r=await opt(async()=>{
  const log=await readLog('&from='+(Math.floor(Date.now()/1000)-days*86400),30);
  const items=(await api(tornUrl('torn/?selections=items'))).items||{};
  return {log,items};
 });
 busy(false);
 if(r._e){XS('#pmsg').textContent='Could not load. '+r._e;return}
 const l=r.log.list;
 XS('#pbody').innerHTML=moneyReport(l)+tradeReport(l,r.items)+trainingReport(l)+gameReport(l);
 XS('#pmsg').textContent=l.length+' entries read.'+(r.log.cut?' Older entries were left out.':'')+' Figures are estimates.';
};
