(()=>{
const root=new URL('../',document.currentScript.src);
if(document.getElementById('huntJar'))return;
document.body.insertAdjacentHTML('beforeend','<button id="huntJar" type="button" aria-label="Christmas tree collection, 0 of 12"><div class="jar-lid"></div><div class="jar-glass" id="huntGlass"><span id="huntCount" aria-live="polite">0 / 12</span></div></button><div id="huntToast" role="status" hidden></div>');
const key='chamber-christmas-hunt-2026',jar=document.getElementById('huntJar'),glass=document.getElementById('huntGlass'),count=document.getElementById('huntCount'),toast=document.getElementById('huntToast');
const trees=[...document.querySelectorAll('img[data-hunt-tree]')];
let found=new Set();try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))found=new Set(saved.filter(n=>Number.isInteger(n)&&n>=1&&n<=12));}catch(e){}
let timer;function say(t){toast.textContent=t;toast.hidden=false;clearTimeout(timer);timer=setTimeout(()=>toast.hidden=true,4000)}
function render(){glass.querySelectorAll('img').forEach(x=>x.remove());[...found].forEach(n=>{const im=document.createElement('img');im.src=new URL('images/christmas/tree-'+String(n).padStart(2,'0')+'.svg',root).href;im.alt='';glass.insertBefore(im,count)});count.textContent=found.size+' / 12';jar.setAttribute('aria-label','Christmas tree collection, '+found.size+' of 12');}
function collect(im,n){if(found.has(n))return;const a=im.getBoundingClientRect(),b=glass.getBoundingClientRect();found.add(n);const completedThisTree=found.size===12;try{localStorage.setItem(key,JSON.stringify([...found]))}catch(e){}im.classList.add('caught');im.tabIndex=-1;im.setAttribute('aria-hidden','true');
const finish=()=>{render();window.dispatchEvent(new CustomEvent("chamber:tree-landed",{detail:{complete:completedThisTree}}));if(jar.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const base=getComputedStyle(jar).transform;jar.animate([{transform:base},{transform:base+' translateY(-8px) scale(1.08)'},{transform:base}],{duration:320,easing:'ease-out'});}if(completedThisTree)say('You found all 12 Chamber trees! Merry Christmas!')};
if(matchMedia('(prefers-reduced-motion: reduce)').matches||!im.animate){finish();return}const fly=document.createElement('img');fly.src=im.src;fly.alt='';Object.assign(fly.style,{position:'fixed',left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px',objectFit:'contain',zIndex:'10001',pointerEvents:'none'});document.body.append(fly);const dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2;const anim=fly.animate([{transform:'translate(0,0) scale(1)'},{transform:`translate(${dx*.5}px,${dy*.5-50}px) rotate(15deg) scale(.65)`,offset:.5},{transform:`translate(${dx}px,${dy}px) rotate(30deg) scale(.12)`,opacity:.5}],{duration:650,easing:'ease-in-out',fill:'forwards'});anim.onfinish=()=>{fly.remove();finish()};}
trees.forEach(im=>{const n=Number(im.getAttribute('src').match(/tree-(\d+)\.svg/)[1]);im.dataset.huntTree=n;im.removeAttribute('aria-hidden');im.setAttribute('role','button');im.setAttribute('aria-label','Collect Christmas tree '+n);im.tabIndex=0;if(found.has(n)){im.classList.add('caught');im.tabIndex=-1;im.setAttribute('aria-hidden','true')}im.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();collect(im,n)});im.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();collect(im,n)}})});
window.addEventListener('storage',e=>{if(e.key!==key)return;try{found=new Set(JSON.parse(e.newValue||'[]').filter(n=>Number.isInteger(n)&&n>=1&&n<=12));}catch(e){return}trees.forEach(im=>{const caught=found.has(Number(im.dataset.huntTree));im.classList.toggle('caught',caught);im.tabIndex=caught?-1:0;if(caught)im.setAttribute('aria-hidden','true');else im.removeAttribute('aria-hidden')});render()});
if(!document.getElementById('festive-audio')){window.addEventListener('chamber:tree-landed',e=>{try{if(localStorage.getItem('chamber-festive-audio-2026')==='off')return;const a=new Audio(new URL('sounds/'+(e.detail.complete?'christmas-win.mp3':'tree-collect.mp3'),root));a.volume=e.detail.complete?.5:.4;a.play().catch(()=>{});}catch(e){}});}
/* Christmas hunt introduction */
const introKey = 'chamber-christmas-intro-2026';

document.body.insertAdjacentHTML('beforeend', `
  <div id="huntIntro" role="region"
       aria-label="Christmas tree hunt instructions" hidden>

    <button id="huntIntroClose" type="button"
            aria-label="Close instructions">×</button>

    <h3>Christmas Tree Hunt!</h3>

    <p>12 little Christmas trees are hiding around
    Chamber Games. Can you find them all?</p>

    <p class="hunt-intro-hint">
      Click a tree to collect it in your jar!
    </p>

    <button id="huntIntroStart" type="button">
      LET'S HUNT!
    </button>
  </div>
`);

const intro = document.getElementById('huntIntro');

function showIntro() {
  intro.hidden = false;
  jar.classList.add('hunt-attention');
}

function closeIntro() {
  intro.hidden = true;
  jar.classList.remove('hunt-attention');

  try {
    localStorage.setItem(introKey, 'seen');
  } catch(e) {}
}

document.getElementById('huntIntroClose')
  .addEventListener('click', closeIntro);

document.getElementById('huntIntroStart')
  .addEventListener('click', closeIntro);

let introSeen = false;

try {
  introSeen = localStorage.getItem(introKey) === 'seen';
} catch(e) {}

if (!introSeen && found.size === 0) {
  setTimeout(() => {
    if (found.size === 0 && !introSeen) showIntro();
  }, 2000);
}

jar.addEventListener('click', () => {
  if (found.size === 12) {
    say('Collection complete! Merry Christmas!');
  } else {
    if (intro.hidden) showIntro();
    else closeIntro();
  }
});

window.addEventListener('chamber:tree-landed', () => {
  closeIntro();
});

render();
})();