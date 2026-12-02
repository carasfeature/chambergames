
(()=>{
const root=new URL('../',document.currentScript.src);
if(document.getElementById('huntJar'))return;

document.body.insertAdjacentHTML('beforeend','<button id="huntJar" type="button" aria-label="Christmas tree collection, 0 of 12"><div class="jar-lid"></div><div class="jar-glass" id="huntGlass"><span id="huntCount" aria-live="polite">0 / 12</span></div></button><div id="huntToast" role="status" hidden></div>');

const key='chamber-christmas-hunt-2026',
jar=document.getElementById('huntJar'),
glass=document.getElementById('huntGlass'),
count=document.getElementById('huntCount'),
toast=document.getElementById('huntToast');

const trees=[...document.querySelectorAll('img[data-hunt-tree]')];

let found=new Set();

try{
  const saved=JSON.parse(localStorage.getItem(key)||'[]');
  if(Array.isArray(saved)){
    found=new Set(saved.filter(n=>Number.isInteger(n)&&n>=1&&n<=12));
  }
}catch(e){}

let timer;

function say(t){
  toast.textContent=t;
  toast.hidden=false;
  clearTimeout(timer);
  timer=setTimeout(()=>toast.hidden=true,4000);
}

function render(){
  glass.querySelectorAll('img').forEach(x=>x.remove());

  [...found].forEach(n=>{
    const im=document.createElement('img');
    im.src=new URL(
      'images/christmas/tree-'+String(n).padStart(2,'0')+'.svg',
      root
    ).href;
    im.alt='';
    glass.insertBefore(im,count);
  });

  count.textContent=found.size+' / 12';

  jar.setAttribute(
    'aria-label',
    'Christmas tree collection, '+found.size+' of 12'
  );
}

function collect(im,n){
  if(found.has(n))return;

  const a=im.getBoundingClientRect();
  const b=glass.getBoundingClientRect();

  found.add(n);

  const completedThisTree=found.size===12;

  try{
    localStorage.setItem(key,JSON.stringify([...found]));
  }catch(e){}

  im.classList.add('caught');
  im.tabIndex=-1;
  im.setAttribute('aria-hidden','true');

  const finish=()=>{
    render();

    window.dispatchEvent(
      new CustomEvent('chamber:tree-landed',{
        detail:{complete:completedThisTree}
      })
    );

    if(
      jar.animate &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ){
      const base=getComputedStyle(jar).transform;

      jar.animate([
        {transform:base},
        {transform:base+' translateY(-8px) scale(1.08)'},
        {transform:base}
      ],{
        duration:320,
        easing:'ease-out'
      });
    }

    if(completedThisTree){
      say('You found all 12 Chamber trees! Merry Christmas!');
    }
  };

  if(
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !im.animate
  ){
    finish();
    return;
  }

  const fly=document.createElement('img');

  fly.src=im.src;
  fly.alt='';

  Object.assign(fly.style,{
    position:'fixed',
    left:a.left+'px',
    top:a.top+'px',
    width:a.width+'px',
    height:a.height+'px',
    objectFit:'contain',
    zIndex:'10001',
    pointerEvents:'none'
  });

  document.body.append(fly);

  const dx=b.left+b.width/2-a.left-a.width/2;
  const dy=b.top+b.height/2-a.top-a.height/2;

  const anim=fly.animate([
    {
      transform:'translate(0,0) scale(1)'
    },
    {
      transform:`translate(${dx*.5}px,${dy*.5-50}px) rotate(15deg) scale(.65)`,
      offset:.5
    },
    {
      transform:`translate(${dx}px,${dy}px) rotate(30deg) scale(.12)`,
      opacity:.5
    }
  ],{
    duration:650,
    easing:'ease-in-out',
    fill:'forwards'
  });

  anim.onfinish=()=>{
    fly.remove();
    finish();
  };
}

trees.forEach(im=>{
  const n=Number(
    im.getAttribute('src').match(/tree-(\d+)\.svg/)[1]
  );

  im.dataset.huntTree=n;
  im.removeAttribute('aria-hidden');
  im.setAttribute('role','button');
  im.setAttribute('aria-label','Collect Christmas tree '+n);
  im.tabIndex=0;

  if(found.has(n)){
    im.classList.add('caught');
    im.tabIndex=-1;
    im.setAttribute('aria-hidden','true');
  }

  im.addEventListener('click',e=>{
    e.preventDefault();
    e.stopPropagation();
    collect(im,n);
  });

  im.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      e.stopPropagation();
      collect(im,n);
    }
  });
});

window.addEventListener('storage',e=>{
  if(e.key!==key)return;

  try{
    found=new Set(
      JSON.parse(e.newValue||'[]')
      .filter(n=>Number.isInteger(n)&&n>=1&&n<=12)
    );
  }catch(e){
    return;
  }

  trees.forEach(im=>{
    const caught=found.has(Number(im.dataset.huntTree));

    im.classList.toggle('caught',caught);
    im.tabIndex=caught?-1:0;

    if(caught){
      im.setAttribute('aria-hidden','true');
    }else{
      im.removeAttribute('aria-hidden');
    }
  });

  render();
});

/* Collection sounds */

if(!document.getElementById('festive-audio')){
  window.addEventListener('chamber:tree-landed',e=>{
    try{
      if(
        localStorage.getItem('chamber-festive-audio-2026')==='off'
      )return;

      const a=new Audio(
        new URL(
          'sounds/'+(
            e.detail.complete
            ?'christmas-win.mp3'
            :'tree-collect.mp3'
          ),
          root
        )
      );

      a.volume=e.detail.complete?.5:.4;
      a.play().catch(()=>{});

    }catch(e){}
  });
}

/* Christmas hunt introduction */

const introKey='chamber-christmas-intro-2026';

document.body.insertAdjacentHTML('beforeend',`
  <div id="huntIntro" role="region"
       aria-label="Christmas tree hunt instructions" hidden>

    <button id="huntIntroClose" type="button"
            aria-label="Close instructions">×</button>

    <h3>Christmas Tree Hunt!</h3>

    <p>12 little Christmas trees are hiding around
    Chamber Games. Can you find them all?</p>

    <p class="hunt-intro-hint">
      Catch a tree to collect it in your jar!
    </p>

    <button id="huntIntroStart" type="button">
      LET'S HUNT!
    </button>
  </div>
`);

const intro=document.getElementById('huntIntro');

function showIntro(){
  intro.hidden=false;
  jar.classList.add('hunt-attention');
}

function closeIntro(){
  intro.hidden=true;
  jar.classList.remove('hunt-attention');

  try{
    localStorage.setItem(introKey,'seen');
  }catch(e){}
}

document.getElementById('huntIntroClose')
  .addEventListener('click',closeIntro);

document.getElementById('huntIntroStart')
  .addEventListener('click',closeIntro);

let introSeen=false;

try{
  introSeen=localStorage.getItem(introKey)==='seen';
}catch(e){}

if(!introSeen&&found.size===0){
  setTimeout(()=>{
    if(found.size===0&&!introSeen)showIntro();
  },2000);
}

jar.addEventListener('click',()=>{
  if(found.size===12){
    say('Collection complete! Merry Christmas!');
  }else{
    if(intro.hidden)showIntro();
    else closeIntro();
  }
});

window.addEventListener('chamber:tree-landed',()=>{
  closeIntro();
});

render();

/* =========================================
   CONTINUOUS CHRISTMAS TREE CHASE SYSTEM
   ========================================= */

const reducedMotion=matchMedia(
  '(prefers-reduced-motion: reduce)'
);

const speeds=[
  55,85,140,65,240,95,
  75,180,110,280,85,160
];

const mouse={
  x:-9999,
  y:-9999
};

document.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse')return;

  mouse.x=e.clientX;
  mouse.y=e.clientY;
});

document.addEventListener('pointerleave',()=>{
  mouse.x=-9999;
  mouse.y=-9999;
});

window.addEventListener('blur',()=>{
  mouse.x=-9999;
  mouse.y=-9999;
});

const clamp=(v,min,max)=>
  Math.max(min,Math.min(max,v));

const roamers=trees.map(im=>{

  const area=im.closest(
    '.games-tab-panel, .app-section, .christmas-hero-art, .menu-wrap'
  )||im.parentElement;

  return {
    im,
    area,
    n:Number(im.dataset.huntTree),
    x:0,
    y:0,
    vx:0,
    vy:0,
    tx:0,
    ty:0,
    next:0,
    pauseUntil:0,
    escapeUntil:0,
    escapeCooldown:0,
    ready:false,
    phase:Math.random()*Math.PI*2
  };
});

let lastFrame=0;

function roam(now){

  const dt=Math.min(
    (now-(lastFrame||now))/1000,
    .035
  );

  lastFrame=now;

  if(document.hidden){
    requestAnimationFrame(roam);
    return;
  }

  for(const t of roamers){

    const im=t.im;

    if(
      im.classList.contains('caught')||
      !im.getClientRects().length
    )continue;

    /* Accessibility */

    if(reducedMotion.matches){
      im.style.translate='';
      im.style.rotate='';

      t.x=0;
      t.y=0;
      t.vx=0;
      t.vy=0;
      t.ready=false;

      continue;
    }

    /* Stop in place during keyboard interaction */

    if(document.activeElement===im){
      t.vx=0;
      t.vy=0;
      continue;
    }

    const r=im.getBoundingClientRect();
    const area=t.area.getBoundingClientRect();

    if(!area.width||!area.height)continue;

    const width=im.offsetWidth||r.width;
    const height=im.offsetHeight||r.height;

    const baseX=r.left+r.width/2-width/2-t.x;
    const baseY=r.top+r.height/2-height/2-t.y;

    const padding=12;

    const minX=
      Math.max(padding,area.left+padding)-baseX;

    const maxX=
      Math.min(innerWidth-padding,area.right-padding)
      -baseX-width;

    const minY=area.top+padding-baseY;

    const maxY=
      area.bottom-height-padding-baseY;

    if(maxX<minX||maxY<minY)continue;

    if(!t.ready){
      t.ready=true;
      t.next=0;
    }

    const distance=Math.hypot(
      t.tx-t.x,
      t.ty-t.y
    );

    /* Select a new destination */

    if(now>t.next||distance<12){

      t.tx=minX+Math.random()*(maxX-minX);
      t.ty=minY+Math.random()*(maxY-minY);

      t.next=now+2500+Math.random()*3500;

      /* Occasionally stop to let players catch up */

      if(Math.random()<.18){
        t.pauseUntil=now+600+Math.random()*1000;
      }
    }

    t.tx=clamp(t.tx,minX,maxX);
    t.ty=clamp(t.ty,minY,maxY);

    let dx=t.tx-t.x;
    let dy=t.ty-t.y;

    let speed=speeds[t.n-1]||90;

    /* Cursor detection */

    const mouseDX=r.left+r.width/2-mouse.x;
    const mouseDY=r.top+r.height/2-mouse.y;

    const mouseDistance=Math.hypot(
      mouseDX,
      mouseDY
    );

    const runaway=[3,5,8,10,12].includes(t.n);

    if(
      runaway &&
      mouseDistance<100 &&
      mouseDistance>30 &&
      now>t.escapeCooldown
    ){
      t.escapeUntil=now+900;
      t.escapeCooldown=now+3500;
      t.pauseUntil=0;

      const length=mouseDistance||1;

      t.tx=clamp(
        t.x+mouseDX/length*240,
        minX,maxX
      );

      t.ty=clamp(
        t.y+mouseDY/length*240,
        minY,maxY
      );

      t.next=now+1500;
    }

    if(now<t.escapeUntil){
      speed*=1.6;
    }

    dx=t.tx-t.x;
    dy=t.ty-t.y;

    const length=Math.hypot(dx,dy)||1;

    let targetVX=dx/length*speed;
    let targetVY=dy/length*speed;

    /* Natural resting periods */

    if(now<t.pauseUntil){
      targetVX=0;
      targetVY=0;
    }

    /* Smooth acceleration and turning */

    const ease=1-Math.exp(-5*dt);

    t.vx+=(targetVX-t.vx)*ease;
    t.vy+=(targetVY-t.vy)*ease;

    /* Keep the trees within their active section */

    const newX=t.x+t.vx*dt;
    const newY=t.y+t.vy*dt;

    t.x=clamp(newX,minX,maxX);
    t.y=clamp(newY,minY,maxY);

    if(newX!==t.x)t.vx=0;
    if(newY!==t.y)t.vy=0;

    /* Running animation */

    const movingSpeed=Math.hypot(t.vx,t.vy);

    const wiggle=
      Math.sin(now/85+t.phase)*
      Math.min(8,movingSpeed/15);

    im.style.translate=`${t.x}px ${t.y}px`;
    im.style.rotate=`${wiggle}deg`;
    
const cycle = (now + t.n * 1300) % 10000;

im.classList.toggle(
  'hunt-in-front',
  cycle < 6500
);
  }

  requestAnimationFrame(roam);
}

requestAnimationFrame(roam);

})();
