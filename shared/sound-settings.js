(()=>{
'use strict';
const key='chamber-sound-settings-2026',legacy='chamber-festive-audio-2026';
const defaults={music:true,effects:true,musicVolume:10,effectsVolume:40};
function read(){try{const raw=localStorage.getItem(key);if(!raw){const on=localStorage.getItem(legacy)!=='off';return {...defaults,music:on,effects:on}}const s=JSON.parse(raw);return {music:s.music!==false,effects:s.effects!==false,musicVolume:clamp(s.musicVolume,10),effectsVolume:clamp(s.effectsVolume,40)}}catch{return {...defaults}}}
function clamp(v,d){return typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(100,v)):d}
let state=read();const listeners=new Set();
const style=document.createElement('style');style.textContent=`#chamberSoundDialog{position:fixed;inset:0;margin:auto;width:min(360px,calc(100vw - 32px));max-height:90vh;overflow:auto;box-sizing:border-box;background:#FDEDD9;color:#24231e;border:3px solid #24231e;border-radius:16px;padding:22px;box-shadow:5px 5px 0 #24231e;font:600 14px Quicksand,sans-serif;z-index:10050;text-align:left}#chamberSoundDialog::backdrop{background:#172d2499}#chamberSoundDialog h2{font:400 26px Milonga,serif;color:#C72B42;margin:0 0 18px;text-transform:none;letter-spacing:0}#chamberSoundDialog .cs-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:12px 0}#chamberSoundDialog input[type=range]{flex:1;min-width:0;accent-color:#247A50;cursor:pointer}#chamberSoundDialog button{font:700 13px Quicksand,sans-serif;border:2px solid #24231e;border-radius:8px;padding:7px 12px;background:#247A50;color:white;cursor:pointer}#chamberSoundDialog button[aria-pressed=false]{background:#ddd;color:#24231e}#chamberSoundDialog .cs-close{float:right;background:#FBB924;color:#24231e}#chamberSoundDialog .cs-reset{width:100%;background:#B892EF;color:#24231e;margin-top:12px}#chamberSoundDialog small{display:block;text-align:center;margin-top:12px;color:#51483e}#chamberSoundDialog hr{border:0;border-top:1px dashed #247A50}`;document.head.append(style);
const dialog=document.createElement('dialog');dialog.id='chamberSoundDialog';dialog.setAttribute('aria-labelledby','cs-title');dialog.innerHTML=`<button type="button" class="cs-close" aria-label="Close sound settings">×</button><h2 id="cs-title">Sound Settings</h2><div class="cs-row"><label for="cs-music">Background music</label><button type="button" id="cs-music"></button></div><div class="cs-row"><input id="cs-musicVolume" aria-label="Music volume" type="range" min="0" max="100"><output id="cs-musicVolume-out"></output></div><hr><div class="cs-row"><label for="cs-effects">Sound effects</label><button type="button" id="cs-effects"></button></div><div class="cs-row"><input id="cs-effectsVolume" aria-label="Sound effects volume" type="range" min="0" max="100"><output id="cs-effectsVolume-out"></output></div><button type="button" class="cs-reset">Reset to default</button><small>Preferences saved automatically</small>`;document.body.append(dialog);
function render(){for(const k of ['music','effects']){const b=dialog.querySelector('#cs-'+k),v=k+'Volume',r=dialog.querySelector('#cs-'+v);b.textContent=state[k]?'ON':'OFF';b.setAttribute('aria-pressed',String(state[k]));r.value=state[v];r.disabled=!state[k];dialog.querySelector('#cs-'+v+'-out').textContent=state[v]+'%'}}
function notify(){render();listeners.forEach(fn=>fn({...state}))}
function save(p){state={...state,...p};try{localStorage.setItem(key,JSON.stringify(state));localStorage.setItem(legacy,state.music||state.effects?'on':'off')}catch{}notify()}
for(const k of ['music','effects']){dialog.querySelector('#cs-'+k).onclick=()=>save({[k]:!state[k]});const v=k+'Volume';dialog.querySelector('#cs-'+v).oninput=e=>save({[v]:Number(e.target.value)})}
dialog.querySelector('.cs-close').onclick=()=>dialog.close();dialog.querySelector('.cs-reset').onclick=()=>save(defaults);window.addEventListener('storage',e=>{if(e.key===key||e.key===null){state=read();notify()}});window.addEventListener('pageshow',()=>{state=read();notify()});
window.ChamberSound={get:()=>({...state}),subscribe(fn){listeners.add(fn);fn({...state});return()=>listeners.delete(fn)},bind(button){button.removeAttribute('aria-pressed');button.setAttribute('aria-haspopup','dialog');button.title='Sound settings';button.setAttribute('aria-label','Sound settings');button.addEventListener('click',()=>{if(!dialog.open)dialog.showModal()})}};render();

const buttonClick = new Audio('/sounds/button-click.wav');
buttonClick.preload = 'auto';

document.addEventListener('click', (event) => {
    const button = event.target.closest(
        'button, a[href], [role="button"], .game-card'
    );

    if (!button) return;

    if (
        button.disabled ||
        button.getAttribute('aria-disabled') === 'true'
    ) return;

    if (!state.effects || state.effectsVolume === 0) return;

   
    buttonClick.volume = (state.effectsVolume / 100) * 0.5;

    buttonClick.currentTime = 0;
    buttonClick.play().catch(() => {});
}, true);
})();