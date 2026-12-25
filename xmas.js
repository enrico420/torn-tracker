/* Christmas Town tracker. Entered by hand: the tracker does not read or control the game map. */
(function(){
const box=document.getElementById('xmas');if(!box)return;
const day=()=>new Date().toISOString().slice(0,10);
const pid=()=>String((EX.px&&!EX.px._e&&EX.px.player_id)||'me');
const read=()=>{try{const d=JSON.parse(ls.get('tct')||'{}');d.p=d.p||{};return d}catch(e){return {p:{}}}};
const mine=d=>{const m=d.p[pid()]=d.p[pid()]||{};m.santa=m.santa||{};m.games=m.games||{};m.inv=m.inv||{};m.loot=m.loot||[];return m};
const edit=fn=>{const d=read();fn(mine(d));ls.set('tct',JSON.stringify(d));draw()};
/* Automatic loot: reads the Christmas Town entries in the player's own activity log. */
let busy=false,last=0,note='',sample='';
function found(data){const out=[],add=(id,q)=>{id=+id;q=+q||1;if(ITEMS[id]&&q>0)out.push([id,q])};
 const one=(x,q)=>{if(x&&typeof x==='object')add(x.id||x.ID||x.item,x.qty||x.quantity||x.amount||q);else add(x,q)},d=data||{},l=d.items!==undefined?d.items:d.items_gained;
 if(Array.isArray(l))l.forEach(x=>one(x));else if(l&&typeof l==='object')Object.keys(l).forEach(k=>{const v=l[k];if(v&&typeof v==='object')one(v);else add(k,v)});
 else if(d.item!==undefined)one(d.item,d.quantity||d.qty||d.amount);
 return out}
async function sync(){
 if(busy||!KEY||!Object.keys(ITEMS).length)return;busy=true;last=Date.now();note='Reading your Torn log...';draw();
 const who=pid(),key=encodeURIComponent(KEY),from=Math.floor(Date.UTC(new Date().getUTCFullYear(),11,19)/1000);
 try{
  const c=await api('https://api.torn.com/torn/?selections=logcategories&key='+key),cat=Object.entries(c.logcategories||{}).find(x=>/christmas town/i.test(x[1]));
  if(!cat)throw new Error('Torn did not list a Christmas Town log category.');
  const all={};let to=0,full=false;
  for(let i=0;i<10;i++){
   const j=await api('https://api.torn.com/user/?selections=log&cat='+cat[0]+'&from='+from+(to?'&to='+to:'')+'&key='+key),L=Object.entries(j.log||{}),before=Object.keys(all).length;
   L.forEach(x=>all[x[0]]=x[1]);
   if(L.length<100||Object.keys(all).length===before){full=false;break}
   full=true;to=Math.min(...L.map(x=>x[1].timestamp))}
  const d=read(),m=d.p[who]=d.p[who]||{};m.loot=m.loot||[];m.gone=m.gone||[];
  const have=new Set(m.loot.map(x=>String(x.at)).concat(m.gone));let added=0,unread=0;sample='';
  Object.entries(all).forEach(([id,e])=>{
   if(/\b(buy|bought|sell|sold|use|used|lose|lost|stole|stolen|grinch)\b/i.test(e.title||''))return;
   const f=found(e.data);
   if(!f.length){unread++;if(!sample)sample=JSON.stringify({title:e.title,data:e.data});return}
   f.forEach(([item,q],n)=>{const at=id+'_'+item+'_'+n;if(have.has(at))return;added++;
    m.loot.push({at:at,d:new Date(e.timestamp*1000).toISOString().slice(0,10),t:e.timestamp,auto:1,id:item,n:ITEMS[item].name,q:q,v:ITEMS[item].market_value||0})})});
  ls.set('tct',JSON.stringify(d));
  note=Object.keys(all).length?'Updated. '+added+' new find'+(added===1?'':'s')+'.'+(unread?' '+unread+' log entries had no item the tracker could read.':'')+(full?' Older entries were not read.':''):'Your log has no Christmas Town entries yet.';
 }catch(e){note=/error 16\b|access level/i.test(e.message)?'Your key cannot read your log. Use a Full Access key, or a custom key that includes the user log.':'Log sync failed: '+e.message}
 busy=false;draw()}
const INV=[['bronze','Bronze keys'],['silver','Silver keys'],['gold','Gold keys'],['bucks','Christmas Bucks'],['coupons','Prize Coupons']];
const m0=v=>String(v).replace(/,/g,'');
const step=(a,k,v,label)=>'<div class="row xr"><span>'+label+'</span><span class="xs"><button data-'+a+'="'+k+'" data-d="-1" aria-label="Remove one, '+label+'">&minus;</button>'+(a==='inv'?'<input type="number" inputmode="numeric" min="0" data-set="'+k+'" value="'+m0(v)+'" aria-label="'+label+'" style="width:72px;text-align:center">':'<b>'+v+'</b>')+'<button data-'+a+'="'+k+'" data-d="1" aria-label="Add one, '+label+'">+</button></span></div>';
function left(){const n=new Date(),y=n.getUTCFullYear(),a=Date.UTC(y,11,19),z=Date.UTC(y,11,31,23,59,59);
 if(n<a)return 'Starts on 19 December.';if(n>z)return 'Christmas Town has ended for this year.';
 const s=Math.floor((z-n)/1000),d=Math.floor(s/86400),h=Math.floor(s%86400/3600);return (d?d+'d ':'')+h+'h '+Math.floor(s%3600/60)+'m left (ends about 31 December)'}
function draw(){
 if(!box.firstChild){box.innerHTML='<div class="card"><b id="xleft"></b></div><h2>Today</h2><div class="card" id="xday"></div><h2>You hold</h2><div class="card" id="xinv"></div><h2>Loot log</h2><div class="card"><button id="xsync" style="margin:0 0 6px;width:100%">Sync from Torn log</button><div class="m" id="xnote" style="margin-bottom:8px"></div><button id="xcopy" hidden>Copy unread entry</button><div class="m">Add a find by hand only if sync misses it.</div><input id="xitem" list="xlist" placeholder="Item name" autocomplete="off"><datalist id="xlist"></datalist><div class="two" style="margin-top:8px"><input id="xqty" type="number" min="1" value="1" aria-label="Quantity"><button id="xadd" style="margin:0">Add find</button></div><div id="xmsg" class="bad"></div></div><div class="card" id="xloot"></div>'}
 const m=mine(read()),t=day(),g=m.games[t]||0,y=t.slice(0,4);
 $('xleft').textContent=left();$('xnote').textContent=note;$('xcopy').hidden=!sample;$('xsync').disabled=busy;
 $('xday').innerHTML='<label class="row xr"><span>Santa gift collected</span><input type="checkbox" id="xsanta"'+(m.santa[t]?' checked':'')+'></label>'+step('game','g',g+' / 5','Games played');
 $('xinv').innerHTML=INV.map(x=>step('inv',x[0],m.inv[x[0]]||0,x[1])).join('');
 const names=Object.values(ITEMS).map(i=>i.name);
 if($('xlist').children.length!==names.length)$('xlist').innerHTML=names.map(n=>'<option value="'+esc(n).replace(/"/g,'&quot;')+'">').join('');
 const L=m.loot.filter(x=>x.d.slice(0,4)===y),sum=a=>a.reduce((s,x)=>s+x.q*x.v,0);
 $('xloot').innerHTML='<div class="row"><span>Today</span><b>'+fmt(sum(L.filter(x=>x.d===t)))+'</b></div><div class="row"><span>This event</span><b>'+fmt(sum(L))+'</b></div>'+L.slice().sort((a,b)=>(a.t||a.at/1000)-(b.t||b.at/1000)).reverse().slice(0,20).map(x=>'<div class="row xr"><span>'+x.q+' &times; '+esc(x.n)+'<div class="m">'+x.d.slice(5)+', '+fmt(x.q*x.v)+'</div></span><button class="xdel" data-del="'+x.at+'" aria-label="Delete this find">&times;</button></div>').join('')}
box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=+b.dataset.d,t=day();
 if(b.dataset.game)edit(m=>{const o=m.games[t]||0,n=Math.max(0,Math.min(5,o+d));m.games[t]=n;m.inv.coupons=Math.max(0,(m.inv.coupons||0)+n-o)});
 else if(b.dataset.inv)edit(m=>{m.inv[b.dataset.inv]=Math.max(0,(m.inv[b.dataset.inv]||0)+d)});
 else if(b.dataset.del)edit(m=>{m.gone=(m.gone||[]).concat(b.dataset.del);m.loot=m.loot.filter(x=>String(x.at)!==b.dataset.del)});
 else if(b.id==='xsync')sync();
 else if(b.id==='xcopy'){navigator.clipboard.writeText(sample).then(()=>{note='Copied. Paste it into the chat.';draw()},()=>{note=sample;draw()})}
 else if(b.id==='xadd'){const q=$('xitem').value.trim().toLowerCase(),id=Object.keys(ITEMS).find(k=>ITEMS[k].name.toLowerCase()===q),n=Math.floor(+$('xqty').value);
  if(!id){$('xmsg').textContent=Object.keys(ITEMS).length?'Pick an item name from the list.':'Load your data in Settings first.';return}
  if(!(n>0)){$('xmsg').textContent='Enter a quantity of 1 or more.';return}
  $('xmsg').textContent='';$('xitem').value='';$('xqty').value=1;
  edit(m=>m.loot.push({at:Date.now(),d:t,id:+id,n:ITEMS[id].name,q:n,v:ITEMS[id].market_value||0}))}});
box.addEventListener('change',e=>{const k=e.target.dataset.set;if(k){const n=Math.max(0,Math.floor(+e.target.value)||0);edit(m=>{m.inv[k]=n});return}
 if(e.target.id==='xsanta')edit(m=>{m.santa[day()]=e.target.checked?1:0})});
let seen='';TICK.push(()=>{const k=[pid(),day(),Object.keys(ITEMS).length].join();if(k!==seen){seen=k;draw()}else $('xleft').textContent=left();
 if(window._tab==='Xmas'&&!document.hidden&&Date.now()-last>3e5)sync()});
draw();
})();
