export const MILESTONES = [
 {target: 100, name: 'Spaghetti for Breakfast'},
 {target: 200, name: 'Guess Who Game'},
 {target: 300, name: 'Body Shower with Bag'},
 {target: 400, name: 'Nerf Gun Game'},
 {target: 500, name: 'Water Slide into Pool'},
];
export function milestoneProgress(total){
 const rows=MILESTONES.map(m=>({...m,unlocked:total>=m.target,remaining:Math.max(0,m.target-total)}));
 return {rows,next:rows.find(m=>!m.unlocked)||null};
}
let lastTotal=null;
export function renderMilestones(total){
 if(!Number.isSafeInteger(total)||total<0||lastTotal===total)return;
 lastTotal=total;const {rows,next}=milestoneProgress(total),format=n=>n.toLocaleString('en-US');
 document.getElementById('milestone-total').textContent=format(total)+' subs';
 document.getElementById('next-milestone').textContent=next?'Next: '+next.name+' — '+format(next.remaining)+' more '+(next.remaining===1?'sub':'subs')+' needed ('+format(next.target)+' total).':'All milestones unlocked!';
 const body=document.getElementById('milestone-rows');body.replaceChildren();
 for(const m of rows){const tr=document.createElement('tr');tr.className=m.unlocked?'milestone-unlocked':next?.target===m.target?'milestone-next':'';for(const text of [m.name,format(m.target),m.unlocked ? '✓ Unlocked' : format(m.remaining) + (m.remaining === 1 ? ' sub to go' : ' subs to go')]){const td=document.createElement('td');td.textContent=text;tr.append(td);}body.append(tr);}
}
