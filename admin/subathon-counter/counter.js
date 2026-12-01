import {START,CHANNEL,normalize} from './core.mjs?v=server-feed-20261029';
const CLIENT='ube5lbxw2yje55kku6hckuturx6s0g',REDIRECT='https://chambergames.app/admin/subathon-counter/';
const ENDPOINT='https://chamber-production-counter.swer538.chatgpt.site/api/counter',TOKEN='subathon-twitch-token',PENDING='subathon-pending-20261029',STATE='subathon-oauth-state';
const $=id=>document.getElementById(id);
let token='',userId='',broadcaster='',socket=null,stopped=true,subscribed=false,adminReady=false,dbConnected=false,retryTimer=null,retries=0,heartbeatTimer=null,offset=0,collectors={},writing=false;
let pending=[];try{pending=JSON.parse(sessionStorage.getItem(PENDING)||'[]');if(!Array.isArray(pending))pending=[];}catch{}
const collectorId=sessionStorage.getItem('subathon-collector')||crypto.randomUUID();sessionStorage.setItem('subathon-collector',collectorId);
const now=()=>Date.now()+offset;
function phase(){if(automaticEnabled){$('shared-status').textContent=!dbConnected?'Display reconnecting — automatic counting continues on the server.':!serverActive?'Twitch subscription connection needs attention.':countingStopped?'Waiting for the next stream — counting starts automatically.':'Stream live — counting automatically.';return;}if(countingStopped){$('shared-status').textContent='Counting stopped — saved in PAST STREAMS.';return;}if(serverActive){$('shared-status').textContent=dbConnected?'Server counting connected — continues when all pages are closed.':'Counter display offline — the server keeps counting.';return;}const before=now()<START;const active=Object.values(collectors).some(c=>c.connected&&now()-c.at<45000);$('shared-status').textContent=!dbConnected?'Shared counter offline — reconnecting…':active?'Production listener connected.':before?'Connect Twitch on the production computer before the start.':'No active production listener — new announcements may be missed.';}
function savePending(){try{sessionStorage.setItem(PENDING,JSON.stringify(pending));}catch{$('error').textContent='Local backup is unavailable. Keep this page open.';}}
async function shared(data){
 const adminToken=sessionStorage.getItem('chamber-admin-token');
 if(!adminToken||!sessionStorage.getItem('chamber-admin-session')){location.replace('/admin/login.html?next=/admin/subathon-counter/');throw Error('Admin login required.');}
 const response=await fetch(ENDPOINT,{method:data?'POST':'GET',cache:'no-store',headers:{Authorization:'Bearer '+adminToken,...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});
 if(response.status===401){sessionStorage.removeItem('chamber-admin-token');location.replace('/admin/login.html?next=/admin/subathon-counter/');throw Error('Admin login expired.');}
 if(!response.ok)throw Error('Shared counter connection interrupted.');return response.json();
}
let serverActive=false,countingStopped=false,automaticEnabled=false,polling=false;
async function refresh(){if(polling)return;polling=true;try{const state=await shared();dbConnected=true;offset=state.now-Date.now();collectors=state.collectors||{};serverActive=state.server?.status==='enabled';countingStopped=!!state.countingStopped;automaticEnabled=!!state.automaticEnabled;renderPastStreams(state.pastStreams||[]);$('server-setup').hidden=serverActive;$('listener-note').textContent=serverActive?'Counting runs on the server. You can close this page.':'Keep one production computer connected until server counting is enabled.';if(serverActive){if(!stopped)stop();$('connect').hidden=true;$('disconnect').hidden=true;$('connection').textContent='Connected to Christina & Amber’s Twitch announcements.';}else if(stopped){$('connect').hidden=false;}$('total').textContent=(countingStopped?0:state.total).toLocaleString('en-US');if(countingStopped){$('connect').hidden=true;$('disconnect').hidden=true;$('server-setup').hidden=true;$('connection').textContent='';$('listener-note').textContent=automaticEnabled?'Streams start and stop counting automatically, even with admin closed.':'The saved total will not change.';}if(!adminReady){adminReady=true;$('connect').disabled=false;if(token&&!serverActive)start();}flush();}catch{dbConnected=false;}finally{polling=false;phase();}}
async function flush(){if(writing||!adminReady||!dbConnected)return;writing=true;try{while(pending.length){const batch=pending.slice(0,100);await shared({action:'events',events:batch});pending.splice(0,batch.length);savePending();}if($('error').textContent.startsWith('Saving interrupted.'))$('error').textContent='';}catch{$('error').textContent='Saving interrupted. Received announcements are queued on this computer.';}finally{writing=false;}}
async function heartbeat(){if(!adminReady)return;try{await shared({action:'heartbeat',id:collectorId,connected:subscribed&&!stopped});refresh();}catch{}}
async function api(path,options={}){const response=await fetch('https://api.twitch.tv/helix/'+path,{...options,headers:{'Client-Id':CLIENT,'Authorization':'Bearer '+token,'Content-Type':'application/json',...(options.headers||{})}});if(response.status===401){sessionStorage.removeItem(TOKEN);throw Error('Twitch sign-in expired. Click Connect Twitch again.');}if(!response.ok)throw Error('Twitch connection failed ('+response.status+'). Try connecting again.');return response.json();}
async function validate(){const response=await fetch('https://id.twitch.tv/oauth2/validate',{headers:{Authorization:'OAuth '+token}});if(!response.ok)throw Error('Twitch sign-in expired. Click Connect Twitch again.');const v=await response.json();if(v.client_id!==CLIENT||!v.scopes?.includes('user:read:chat'))throw Error('Connect Twitch and approve read-chat access.');userId=v.user_id;return v;}
function disconnected(){subscribed=false;heartbeat();$('connection').textContent=stopped?'Disconnected on this computer.':'Reconnecting to Twitch…';if(now()>=START&&!stopped)$('error').textContent='Twitch connection interrupted. Announcements during the gap may be missed.';phase();}
function reconnect(){if(stopped||retryTimer)return;retryTimer=setTimeout(()=>{retryTimer=null;openSocket();},Math.min(30000,1000*2**Math.min(retries++,5)));}
function openSocket(url='wss://eventsub.wss.twitch.tv/ws?keepalive_timeout_seconds=30',old=null){
 if(stopped)return;
 let ws,watchdog,handedOver=false;
 try{const u=new URL(url);if(u.protocol!=='wss:'||u.hostname!=='eventsub.wss.twitch.tv')throw Error('Invalid Twitch reconnect address');ws=new WebSocket(url);}catch{disconnected();reconnect();return;}
 const watch=()=>{clearTimeout(watchdog);watchdog=setTimeout(()=>ws.close(),45000);};watch();
 if(!old)socket=ws;
 ws.onmessage=async message=>{watch();let packet;try{packet=JSON.parse(message.data);}catch{return;}
  const type=packet.metadata?.message_type;
  try{
   if(type==='session_welcome'){
    if(stopped){ws.close();return;}
    if(!old)await api('eventsub/subscriptions',{method:'POST',body:JSON.stringify({type:'channel.chat.notification',version:'1',condition:{broadcaster_user_id:broadcaster,user_id:userId},transport:{method:'websocket',session_id:packet.payload.session.id}})});
    else{socket=ws;old.handoff=true;old.close();}
    if(stopped){ws.close();return;}socket=ws;subscribed=true;retries=0;$('connection').textContent='Connected to Christina & Amber’s Twitch announcements.';$('connect').hidden=true;$('disconnect').hidden=false;heartbeat();phase();
   }else if(type==='notification'){
    if(packet.metadata.subscription_type!=='channel.chat.notification')return;
    const entry=normalize(packet.payload.event,packet.metadata,broadcaster);
    if(entry){pending.push(entry);savePending();flush();}
   }else if(type==='session_reconnect'){
    if(!handedOver){handedOver=true;openSocket(packet.payload.session.reconnect_url,ws);}
   }else if(type==='revocation'){throw Error('Twitch permission was revoked. Connect Twitch again.');}
  }catch(error){$('error').textContent=error.message;stop();$('connect').hidden=false;$('connect').disabled=false;}
 };
 ws.onclose=()=>{clearTimeout(watchdog);if(ws.handoff)return;if(old&&socket!==ws){old.close();return;}if(socket!==ws)return;disconnected();reconnect();};
 ws.onerror=()=>ws.close();
}
function stop(){stopped=true;subscribed=false;clearTimeout(retryTimer);retryTimer=null;if(socket){socket.close();socket=null;}clearInterval(heartbeatTimer);heartbeat();$('connect').hidden=false;$('disconnect').hidden=true;$('connection').textContent='Disconnected on this computer.';phase();}
async function start(){if(!adminReady)return;try{$('error').textContent='';$('connect').disabled=true;const v=await validate();const users=await api('users?login='+CHANNEL);broadcaster=users.data?.[0]?.id;if(!broadcaster)throw Error('Channel not found.');stopped=false;openSocket();clearInterval(heartbeatTimer);heartbeatTimer=setInterval(heartbeat,15000);}catch(error){sessionStorage.removeItem(TOKEN);token='';$('error').textContent=error.message;stop();}finally{$('connect').disabled=false;}}
$('connect').onclick=()=>{if(token){start();return;}const state=crypto.randomUUID();sessionStorage.setItem(STATE,JSON.stringify({state,at:Date.now()}));const params=new URLSearchParams({client_id:CLIENT,redirect_uri:REDIRECT,response_type:'token',scope:'user:read:chat',state});location.assign('https://id.twitch.tv/oauth2/authorize?'+params);};
$('disconnect').onclick=()=>{stop();sessionStorage.removeItem(TOKEN);token='';};
const hash=new URLSearchParams(location.hash.slice(1));
if(hash.has('access_token')||hash.has('error')){
 history.replaceState(null,'',location.pathname);
 try{const saved=JSON.parse(sessionStorage.getItem(STATE)||'null');sessionStorage.removeItem(STATE);if(!saved||saved.state!==hash.get('state')||Date.now()-saved.at>600000)throw Error('Sign-in verification failed. Connect Twitch again.');if(hash.has('error'))throw Error('Twitch connection was not approved.');token=hash.get('access_token');sessionStorage.setItem(TOKEN,token);}catch(error){$('error').textContent=error.message;}
}else token=sessionStorage.getItem(TOKEN)||'';
refresh();setInterval(refresh,2000);
setInterval(phase,5000);setInterval(flush,5000);
setInterval(async()=>{if(!stopped&&token)try{await validate();}catch(error){$('error').textContent=error.message;stop();sessionStorage.removeItem(TOKEN);token='';}},3600000);


let pastSignature='';
function renderPastStreams(streams){
 const signature=JSON.stringify(streams);if(signature===pastSignature)return;pastSignature=signature;
 const root=$('past-streams-list');root.replaceChildren();
 if(!streams.length){const p=document.createElement('p');p.textContent='No past streams saved yet.';root.append(p);return;}
 for(const stream of streams){
  const row=document.createElement('article');row.className='past-stream';
  const date=document.createElement('p'),total=document.createElement('strong'),duration=document.createElement('p');
  date.textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Los_Angeles',day:'numeric',month:'long',year:'numeric'}).format(new Date(stream.startedAt))+' · LA';
  total.textContent=Number(stream.total).toLocaleString('en-US')+' subs';
  const seconds=Math.floor(stream.durationMs/1000);duration.textContent='Stream length: '+Math.floor(seconds/3600)+'h '+Math.floor(seconds%3600/60)+'m '+seconds%60+'s';
  row.append(date,total,duration);root.append(row);
 }
}

let activeSubsLoading=false;
async function refreshActiveSubs(){
 if(activeSubsLoading)return;activeSubsLoading=true;
 try{
  const state=await shared({action:'active-subs-total'});
  $('active-total-label').textContent=state.status==='estimated'?'ESTIMATED ACTIVE CHANNEL SUBS':'TOTAL ACTIVE CHANNEL SUBS';
  $('active-total').textContent=Number.isSafeInteger(state.total)?state.total.toLocaleString('en-US'):'—';
  $('connect-active-subs').hidden=!['not_connected','needs_authorization'].includes(state.status);
  renderDrops(state.drops);
  const updated=state.updatedAt?new Date(state.updatedAt).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true}):'';
  $('active-status').textContent=state.status==='estimated'?'Started at '+state.baseline.toLocaleString('en-US')+' · adds new subs and gifts; scheduled drops deducted.':state.status==='connected'?'Updated '+updated+' · refreshes every 30 seconds':state.status==='not_connected'?'Requires authorization from christinaandamber.':state.status==='needs_authorization'?'Reconnect christinaandamber to refresh this total.':state.status==='updating'?'Updating from Twitch…':state.total!==null?'Last updated '+updated+' · refresh delayed.':'Twitch total is temporarily unavailable.';
 }catch{$('active-status').textContent='Unable to refresh channel total.';}finally{activeSubsLoading=false;}
}
$('connect-active-subs').onclick=async()=>{
 const button=$('connect-active-subs');button.disabled=true;
 try{const response=await shared({action:'active-subs-begin'});sessionStorage.setItem('active-subs-oauth',JSON.stringify({state:response.state,at:Date.now()}));location.assign(response.url);}
 catch(error){$('active-status').textContent=error.message;button.disabled=false;}
};
refreshActiveSubs();setInterval(refreshActiveSubs,5000);

let dropSignature='';
const estDate=value=>new Intl.DateTimeFormat('en-US',{timeZone:'Etc/GMT+5',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(value));
function renderDrops(drops){
 const daily = $('daily-drops');
 if (!drops) {
  $('drop-summary').textContent = 'No drop schedule available.';
  daily.replaceChildren();
  return;
 }
 $('drop-summary').textContent='Deducted since starting total: '+drops.applied.toLocaleString('en-US')+' · Remaining today: '+drops.remainingToday.toLocaleString('en-US')+' · '+(drops.next?'Next / ongoing: '+estDate(drops.next.start)+' EST ('+drops.next.amount.toLocaleString('en-US')+' subs)':'No automatic drops remaining.');
 const today = new Date(now() - 5 * 3600000).toISOString().slice(0, 10);
 const month = drops.rows.some(row => row.date.startsWith(today.slice(0, 7)))
  ? today.slice(0, 7)
  : drops.rows.map(row => row.date.slice(0, 7)).sort().at(-1);
 const days = new Map();
 for (const row of drops.rows) {
  if (!row.date.startsWith(month)) continue;
  const entry = days.get(row.date) || { amount: 0, deducted: 0 };
  entry.amount += row.amount;
  entry.deducted += row.deducted || 0;
  days.set(row.date, entry);
 }
 const rows = [...days.entries()].sort(([first], [second]) => first.localeCompare(second));
 const dailySignature = JSON.stringify(rows);
 if (daily.dataset.signature !== dailySignature) {
  daily.replaceChildren(...rows.map(([date, entry]) => {
   const item = document.createElement('li');
   const label = document.createElement('time');
   label.dateTime = date;
   label.textContent = estDate(date + 'T12:00:00-05:00').split(',')[0];
   const amount = document.createElement('strong');
   amount.textContent = entry.deducted > 0 && entry.deducted < entry.amount
    ? entry.deducted.toLocaleString('en-US') + ' of ' + entry.amount.toLocaleString('en-US')
    : entry.amount.toLocaleString('en-US') + (entry.deducted ? ' deducted' : ' scheduled');
   item.append(label, amount);
   return item;
  }));
  daily.dataset.signature = dailySignature;
 }
 const d=drops.rows.find(d=>!d.start);
 const signature=JSON.stringify(d);if(signature===dropSignature)return;dropSignature=signature;
 $('manual-drop').replaceChildren();
 if(d){const button=document.createElement('button');button.type='button';button.textContent=d.appliedAt?'November 20 offline drop applied':'Apply November 20 offline drop ('+d.amount+')';button.disabled=!!d.appliedAt;button.onclick=async()=>{button.disabled=true;try{await shared({action:'drop-apply',id:d.id});dropSignature='';await refreshActiveSubs();}catch{$('drop-feedback').textContent='Could not apply drop.';button.disabled=false;}};$('manual-drop').append(button);}
}

$('rebase-form').onsubmit=async e=>{e.preventDefault();const button=e.currentTarget.querySelector('button');button.disabled=true;try{await shared({action:'active-subs-baseline',total:Number($('confirmed-total').value),startedAt:now()});$('drop-feedback').textContent='Current total saved. Only future gains and drops will change it.';await refreshActiveSubs();}catch{$('drop-feedback').textContent='Could not save current total.';}finally{button.disabled=false;}};

for (const button of document.querySelectorAll('[data-mode]')) {
 button.addEventListener('click', () => {
  document.documentElement.classList.toggle('light', button.dataset.mode === 'light');
  for (const option of document.querySelectorAll('[data-mode]')) {
   option.setAttribute('aria-pressed', String(option === button));
  }
 });
}
