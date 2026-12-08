const routes = {
  'content-ideas': ['Content Ideas', 'content'],
  'technical-ideas': ['Content Ideas', 'technical'],
  'technical-tasks': ['Tasks', 'technical'],

  home: ['Production Team'], content: ['Content Team','home'], technical: ['Technical Production','home'],
  stream: ['For Stream','home'], controls: ['Controls Panel','home'], games: ['Games','controls'],
  tournaments: ['Tournaments','controls'], settings: ['Website Settings','controls'],
  wheel: ['Naughty or Naughtier','stream'], caption: ['Caption This v2','games']
};
const ideasNotes = document.querySelector('.idea-notes');
const ideasPanel = ideasNotes.parentElement;
const fullIdeas = document.getElementById('content-ideas');
const checklistPanel = document.querySelector('.team-tasks');
const workspaceSide = checklistPanel.parentElement;
const workspaceGrid = workspaceSide.parentElement;
const checklistHeading = document.getElementById('team-todo-title');
const checklistInput = document.getElementById('team-task');

function route() {
  const hash = location.hash.slice(1);
  const requested = hash === 'content-calendar' ? 'content'
    : hash === 'technical-calendar' ? 'technical'
    : hash;
  const key = Object.hasOwn(routes, requested) ? requested : 'home';
  const ideasPage = key === 'content-ideas' || key === 'technical-ideas';
  const visibleSection = key === 'technical' ? 'content' : ideasPage ? 'content-ideas' : key;
  for (const section of document.querySelectorAll('main > section')) section.hidden = section.id !== visibleSection;
  const ideasDestination = ideasPage ? fullIdeas : ideasPanel;
  const technical = key === 'technical';
  document.getElementById('content').classList.toggle('technical-workspace', technical);
  document.querySelectorAll('.technical-projects, .technical-ideas-link').forEach(panel => { panel.hidden = !technical; });
  if (visibleSection === 'content') {
    const checklistDestination = technical ? workspaceGrid : workspaceSide;
    if (checklistPanel.parentElement !== checklistDestination) {
      if (technical) workspaceGrid.insertBefore(checklistPanel, workspaceSide);
      else workspaceSide.prepend(checklistPanel);
    }
    checklistHeading.textContent = technical ? 'To Do' : 'Stream Topics';
    checklistInput.placeholder = technical ? 'Add a task' : 'Add a topic';
    checklistInput.setAttribute('aria-label', technical ? 'New task' : 'New topic');
    const ideasHash = key === 'technical' ? '#technical-ideas' : '#content-ideas';
    for (const link of ideasPanel.querySelectorAll('.ideas-panel-heading a')) link.href = ideasHash;
  }
  if (ideasNotes.parentElement !== ideasDestination) ideasDestination.append(ideasNotes);
  const [title,parent] = routes[key];
  document.querySelector('#heading').textContent = title;
  document.querySelector('#backbar').hidden = !parent;
  document.querySelector('#back').href = '#' + (parent || 'home');
  for (const frame of document.getElementById(visibleSection).querySelectorAll('iframe[data-src]')) {
    if (!frame.closest('[hidden]') && !frame.hasAttribute('src')) frame.src = frame.dataset.src;
  }
  window.scrollTo(0,0);
}
addEventListener('hashchange',route);
route();
function theme(mode) {
  document.documentElement.classList.toggle('light',mode === 'light');
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.mode === mode)));
}
theme(localStorage.getItem('production-theme') || 'dark');
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
  theme(b.dataset.mode);
  localStorage.setItem('production-theme',b.dataset.mode);
});
const clocks = [...document.querySelectorAll('[data-zone]')].map(clock => ({
    clock,
    format: new Intl.DateTimeFormat('en-US', {
      timeZone: clock.dataset.zone, hour: 'numeric', minute: '2-digit', hour12: true
    })
  }));
  function updateTimes() {
    const now = new Date();
    clocks.forEach(({clock, format}) => { clock.textContent = format.format(now); });
  }
  updateTimes();
  setInterval(updateTimes, 1000);
const date=document.getElementById('release-date'),tba=document.getElementById('release-tba'),zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
document.getElementById('timezone').textContent='Timezone: '+zone+'. The release represents the same moment for all viewers.';
const saved=JSON.parse(localStorage.getItem('chamber-admin-local-db')||'{}').tournament?.gameRelease;
if(saved?.at){const d=new Date(saved.at);date.value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
tba.checked=!saved?.at;date.disabled=tba.checked;tba.onchange=()=>date.disabled=tba.checked;
document.getElementById('settings-form').onsubmit=async e=>{e.preventDefault();const status=document.getElementById('settings-status');if(!tba.checked&&!date.value){status.textContent='Choose a date and time or select TBA.';return}try{await localFirebase.set('tournament/gameRelease',tba.checked?null:{at:new Date(date.value).getTime(),timeZone:zone});status.textContent='Saved locally. The live website is unchanged.'}catch{status.textContent='Unable to save. Check browser storage availability.'}};

const currentSubs = document.querySelector('#current-subs');
async function refreshCurrentSubs() {
  const token = sessionStorage.getItem('chamber-admin-token');
  if (!token || document.hidden) return;
  try {
    const response = await fetch('https://chamber-production-counter.swer538.chatgpt.site/api/counter', {
      method: 'POST',
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'active-subs-total' }),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) return;
    const { total } = await response.json();
    if (Number.isSafeInteger(total)) currentSubs.textContent = total.toLocaleString('en-US') + ' SUBS';
  } catch {
    // Keep the link usable while the counter service reconnects.
  }
}
refreshCurrentSubs();
setInterval(refreshCurrentSubs, 30000);
document.addEventListener('visibilitychange', refreshCurrentSubs);
