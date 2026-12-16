'use strict';
const COINS=[['bitcoin','BTC','Bitcoin'],['ethereum','ETH','Ethereum'],['binancecoin','BNB','BNB'],['solana','SOL','Solana'],['ripple','XRP','XRP'],['dogecoin','DOGE','Dogecoin'],['cardano','ADA','Cardano'],['tron','TRX','TRON']];
const FALLBACK={bitcoin:{usd:0,usd_24h_change:0},ethereum:{usd:0,usd_24h_change:0}};
let prices={};
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:n<1?6:2}):'—';
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600);}
function store(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function read(k,d){try{const v=JSON.parse(localStorage.getItem(k));if(v==null)return d;if(Array.isArray(d)&&!Array.isArray(v))return d;if(d&&typeof d==='object'&&!Array.isArray(d)&&(typeof v!=='object'||Array.isArray(v)))return d;return v;}catch(e){return d;}}
const num=id=>{const v=parseFloat($(id).value);return Number.isFinite(v)&&v>=0&&v<=1e12?v:NaN;};

// Tabs
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('active',x===b));
  document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('active',p.id==='tab-'+b.dataset.tab));
});

// Coin selects
for(const id of ['alertCoin','convCoin','pfCoin']){
  $(id).innerHTML=COINS.map(c=>`<option value="${c[0]}">${c[1]} — ${c[2]}</option>`).join('');
}

async function loadPrices(force){
  const cached=read('ceh_prices',null);
  if(!force&&cached&&cached.data&&Date.now()-cached.at<5*60*1000){prices=cached.data;renderPrices('Cached price • '+new Date(cached.at).toLocaleTimeString());checkAlerts();renderPortfolio();return;}
  $('priceStatus').textContent='Loading live price…';
  try{
    const ids=COINS.map(c=>c[0]).join(',');
    const r=await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`);
    if(!r.ok)throw new Error('HTTP '+r.status);
    prices=await r.json();
    store('ceh_prices',{at:Date.now(),data:prices});
    renderPrices('Live • '+new Date().toLocaleTimeString());
  }catch(e){
    if(cached&&cached.data){prices=cached.data;renderPrices('API limit/offline — cached price from '+new Date(cached.at).toLocaleString());}
    else{prices=FALLBACK;renderPrices('Price load হয়নি (API limit/offline) — Refresh চাপুন');}
  }
  checkAlerts();renderPortfolio();
}
function renderPrices(status){
  $('priceStatus').textContent=status;
  $('priceGrid').innerHTML=COINS.map(c=>{
    const p=prices[c[0]]||{};const ch=p.usd_24h_change;
    return `<div class="coin"><div>${c[1]} <span class="muted">${c[2]}</span></div><b>$${p.usd?fmt(p.usd):'—'}</b><div class="${ch>=0?'up':'down'}">${Number.isFinite(ch)?(ch>=0?'+':'')+ch.toFixed(2)+'% (24h)':'—'}</div></div>`;
  }).join('');
}
$('refreshBtn').onclick=()=>loadPrices(true);

// Alerts
function renderAlerts(){
  const a=read('ceh_alerts',[]);
  $('alertList').innerHTML=a.map((x,i)=>`<li><span>${esc(x.coin)} ${x.dir==='below'?'below':'above'} $${fmt(x.price)}</span><button data-del-alert="${i}" class="btn ghost">Delete</button></li>`).join('')||'<li>No alert</li>';
  document.querySelectorAll('[data-del-alert]').forEach(b=>b.onclick=()=>{const a2=read('ceh_alerts',[]);a2.splice(+b.dataset.delAlert,1);store('ceh_alerts',a2);renderAlerts();});
}
const firedAlerts=new Set();
function checkAlerts(){
  for(const a of read('ceh_alerts',[])){const key=a.coin+a.dir+a.price;if(firedAlerts.has(key))continue;
    const p=prices[a.coin]&&prices[a.coin].usd;if(!p)continue;
    if((a.dir==='above'&&p>=a.price)||(a.dir==='below'&&p<=a.price)){firedAlerts.add(key);toast(`🔔 ${a.coin} $${fmt(p)} — alert hit!`);}
  }
}
$('alertBtn').onclick=()=>{
  const price=num('alertPrice');if(!price){toast('Target price দিন');return;}
  const a=read('ceh_alerts',[]);a.push({coin:$('alertCoin').value,dir:$('alertDir').value,price});store('ceh_alerts',a);renderAlerts();toast('Alert set ✅');
};

// Calculators
$('profitBtn').onclick=()=>{
  const buy=num('pBuy'),sell=num('pSell'),amt=num('pAmt'),fee=num('pFee');
  if([buy,sell,amt,fee].some(Number.isNaN)||buy===0||fee>100){$('profitOut').textContent='সব ঘরে ঠিক number দিন';return;}
  const cost=buy*amt*(1+fee/100),rev=sell*amt*(1-fee/100),pl=rev-cost;
  $('profitOut').textContent=`${pl>=0?'Profit':'Loss'}: $${fmt(Math.abs(pl))} (${(pl/cost*100).toFixed(2)}%)`;
};
$('stakeBtn').onclick=()=>{
  const amt=num('sAmt'),apy=num('sApy'),days=num('sDays');
  if([amt,apy,days].some(Number.isNaN)||apy>1000||days>36500){$('stakeOut').textContent='সব ঘরে ঠিক number দিন';return;}
  const reward=amt*(Math.pow(1+apy/100,days/365)-1);
  $('stakeOut').textContent=`Estimated reward: $${fmt(reward)} • Total: $${fmt(amt+reward)}`;
};
$('dcaBtn').onclick=()=>{
  const amt=num('dAmt'),count=num('dCount'),price=num('dPrice');
  if([amt,count,price].some(Number.isNaN)||price===0||count<1){$('dcaOut').textContent='সব ঘরে ঠিক number দিন';return;}
  $('dcaOut').textContent=`Total invest: $${fmt(amt*count)} • Approx coins: ${fmt(amt*count/price)}`;
};
$('convBtn').onclick=()=>{
  const coin=$('convCoin').value,amt=num('convAmt'),p=prices[coin]&&prices[coin].usd;
  $('convOut').textContent=p&&!Number.isNaN(amt)?`$${fmt(amt*p)}`:'Price এখনো load হয়নি — Prices tab-এ Refresh করুন';
};

// Portfolio
function renderPortfolio(){
  const pf=read('ceh_portfolio',[]);let total=0,cost=0;
  $('pfList').innerHTML=pf.map((x,i)=>{
    const p=prices[x.coin]&&prices[x.coin].usd||0;const val=p*x.amt;total+=val;cost+=x.buy*x.amt;
    return `<li><span>${esc(x.coin)}: ${fmt(x.amt)} • Value $${fmt(val)}</span><button data-del-pf="${i}" class="btn ghost">Delete</button></li>`;
  }).join('')||'<li>Portfolio খালি</li>';
  $('pfTotal').textContent=pf.length?`Total value: $${fmt(total)} • Cost: $${fmt(cost)} • ${total>=cost?'Profit':'Loss'}: $${fmt(Math.abs(total-cost))}`:'';
  document.querySelectorAll('[data-del-pf]').forEach(b=>b.onclick=()=>{const a=read('ceh_portfolio',[]);a.splice(+b.dataset.delPf,1);store('ceh_portfolio',a);renderPortfolio();});
}
$('pfAdd').onclick=()=>{
  const amt=num('pfAmt'),buy=num('pfBuy');
  if(!amt||Number.isNaN(buy)){toast('Amount ও buy price দিন');return;}
  const pf=read('ceh_portfolio',[]);pf.push({coin:$('pfCoin').value,amt,buy});store('ceh_portfolio',pf);renderPortfolio();toast('Added ✅');
};

// Affiliate + tasks
function validHttps(u){try{const x=new URL(u);return x.protocol==='https:'&&x.hostname.includes('.')&&u.length<=500;}catch(e){return false;}}
async function renderAffiliate(){
  let cfg=read('ceh_affiliate',null);
  if(!cfg){try{const r=await fetch('config.json');if(r.ok)cfg=await r.json();}catch(e){}}
  const box=$('affiliateBox');
  if(cfg&&cfg.affiliateUrl&&validHttps(cfg.affiliateUrl)){
    box.innerHTML=`<a class="aff" href="${esc(cfg.affiliateUrl)}" target="_blank" rel="noopener sponsored">${esc(cfg.affiliateName||'Join')} →</a><p class="muted small">Affiliate link — join করলে site owner commission পেতে পারে।</p>`;
    $('affName').value=cfg.affiliateName||'';$('affUrl').value=cfg.affiliateUrl;
  }else box.innerHTML='<p class="muted">Affiliate link এখনো বসানো হয়নি — Admin tab-এ বসান।</p>';
}
$('affSave').onclick=()=>{
  const url=$('affUrl').value.trim();
  if(!validHttps(url)){toast('শুধু ঠিক https link চলবে');return;}
  store('ceh_affiliate',{affiliateName:($('affName').value.trim()||'Join').slice(0,60),affiliateUrl:url});renderAffiliate();toast('Saved ✅');
};
$('affClear').onclick=()=>{localStorage.removeItem('ceh_affiliate');renderAffiliate();toast('Cleared');};

const TASKS=['১টা Bengali crypto guide post','Site link ৩ জায়গায় share','Price alert check','Official testnet/airdrop task check (seed phrase নয়)','AdSense/affiliate dashboard check'];
function renderTasks(){
  const today=new Date().toLocaleDateString('en-CA');const done=read('ceh_tasks',{});
  $('taskBox').innerHTML=TASKS.map((t,i)=>`<label class="task"><input type="checkbox" data-task="${i}" ${done[today+':'+i]?'checked':''}> ${esc(t)}</label>`).join('');
  document.querySelectorAll('[data-task]').forEach(c=>c.onchange=()=>{const d=read('ceh_tasks',{});d[today+':'+c.dataset.task]=c.checked;store('ceh_tasks',d);});
}

// PWA install + SW
let deferred=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;$('installBtn').hidden=false;});
$('installBtn').onclick=async()=>{if(deferred){deferred.prompt();await deferred.userChoice;deferred=null;$('installBtn').hidden=true;}};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

renderAlerts();renderTasks();renderAffiliate();loadPrices(false);setInterval(()=>loadPrices(false),5*60*1000);
