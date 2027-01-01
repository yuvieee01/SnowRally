import { Grid, driverName, liveries } from './grid.ts';
import { center, TAU, SAMPLES } from './track.ts';
import { defaults, lapChoices } from './race.ts';

const switches = { collisions: 'Vehicle contact', damage: 'Damage', nitro: 'Nitro', catchUp: 'Catch-up assistance' };
const route = Array.from({length:SAMPLES},(_,i)=>{
  const p=center(i*TAU/SAMPLES);
  return p.x.toFixed(1)+','+(-p.z).toFixed(1);
}).join(' ');
const grid = new Grid();
export const names = grid.names, picks = grid.picks;
const key = 'sr-drivers';
const nav=(title:string,id:string)=>`<div class="pit-nav"><button type="button" class="back">← Back</button>
<button type="button" class="primary" id="${id}">${title} <span>↗</span></button></div>`;
const title=(step:number,text:string)=>`<div class="eyebrow">SR &nbsp; / &nbsp; HEAD-TO-HEAD &nbsp; • &nbsp; 0${step} / 03</div><h2>${text}</h2>`;
export const setupMarkup=`<dialog id="race-setup" class="race-panel">
<section class="pit">
${title(1,'Drivers')}
${names.map((_,i)=>`<label class="entry crew${i}"><strong>P${i+1}</strong><input aria-label="Player ${i+1} name" maxlength="16" placeholder="Player ${i+1}" autocomplete="off" spellcheck="false"><small>${i?'↑ ← ↓ →':'W A S D'}</small></label>`).join('')}
${nav('Choose liveries','garage-next')}</section>
<section id="garage" hidden>
${names.map((_,i)=>`<div class="bay crew${i}">
<header><b>P${i+1}</b> <strong></strong></header>
<div class="spec"><small></small><div class="swatch"></div><h2></h2>
<div class="browse"><button aria-label="P${i+1} previous">${i?'←':'A'}</button><button aria-label="P${i+1} next">${i?'→':'D'}</button><button class="ready" aria-pressed="false"></button></div></div></div>`).join('')}
${nav('Race settings','settings-next')}</section>
<section class="pit" hidden>
${title(3,'Race setup')}
<form>
<div class="route"><svg viewBox="-165 -110 330 220"><polygon points="${route}" fill="none" stroke="white" stroke-width="8"/><circle cx="150" cy="0" r="13" fill="#ff9840"/></svg>
<div>Snowy Pine Forest<b id="direction"></b></div></div>
<fieldset><legend>Laps</legend>${lapChoices.map(n=>`<label><input type="radio" name="laps" value="${n}" ${n===defaults.laps?'checked':''}><span>${n}</span></label>`).join('')}</fieldset>
<fieldset><legend>Light</legend>${['Daylight','Evening'].map((n,i)=>`<label><input type="radio" name="light" value="${n}" ${i?'':'checked'}><span>${n}</span></label>`).join('')}</fieldset>
${Object.entries(switches).map(([k,label])=>`<label class="race-switch">${label}<input type="checkbox" name="${k}" ${defaults[k as keyof typeof switches]?'checked':''}></label>`).join('')}
</form>
${nav('Start race','start-race')}</section></dialog>`;

export function paddock(dialog:HTMLDialogElement, preview:(picks:number[]|null)=>void, click:()=>void) {
  const sections=Array.from(dialog.querySelectorAll('section'));
  const inputs=Array.from(dialog.querySelectorAll<HTMLInputElement>('.entry input'));
  const bays=Array.from(dialog.querySelectorAll<HTMLElement>('.bay'));
  const next=dialog.querySelector<HTMLButtonElement>('#settings-next')!;
  const readyKeys=['F','Enter'];
  let stage=0;
  try {
    const saved=JSON.parse(localStorage.getItem(key) || '[]');
    inputs.forEach((input,i)=>{ if(typeof saved?.[i]==='string') input.value=driverName(saved[i],i); });
  } catch { /* Storage is optional. */ }
  function refresh(){
    bays.forEach((bay,i)=>{
      const index=grid.picks[i], [name,body,accent]=liveries[index];
      bay.querySelector('strong')!.textContent=names[i];
      bay.querySelector('small')!.textContent='NORD 27   /   0'+(index+1)+' — 06';
      const heading=bay.querySelector('h2')!;
      if(heading.textContent!==name){
        heading.textContent=name;
        heading.animate([{opacity:.2,transform:'translateX(10px)'},{opacity:1}],{duration:170});
      }
      bay.style.setProperty('--base',body);bay.style.setProperty('--stripe',accent);
      const button=bay.querySelector('button.ready')!;
      button.setAttribute('aria-pressed',String(grid.ready[i]));
      button.textContent=(grid.ready[i]?'✓ Ready':'Ready up')+'  ·  '+readyKeys[i];
    });
    next.disabled=!grid.ready.every(Boolean);
    preview(grid.picks);
  }
  function show(n:number){
    stage=n;
    sections.forEach((s,i)=>s.hidden=i!==n);
    dialog.dataset.step=String(n);
    if(n===1) refresh();
    else if(!n) preview(null);
    (n===0?inputs[0]:sections[n].querySelector<HTMLElement>('button, input:checked'))?.focus();
  }
  function back(){
    if(stage) show(stage-1);
    else dialog.close();
  }
  dialog.querySelectorAll<HTMLButtonElement>('.back').forEach(button=>button.onclick=back);
  dialog.oncancel=e=>{e.preventDefault();back();};
  dialog.querySelector<HTMLButtonElement>('#garage-next')!.onclick=()=>{
    inputs.forEach((input,i)=>names[i]=input.value=driverName(input.value,i));
    try { localStorage.setItem(key,JSON.stringify(names)); } catch { /* Session only. */ }
    show(1);
  };
  next.onclick=()=>show(2);
  function change(i:number,action:number){
    if(action) grid.cycle(i,action);
    else grid.ready[i]=!grid.ready[i];
    refresh();
  }
  bays.forEach((bay,i)=>bay.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>change(i,[-1,1,0][j])));
  dialog.onkeydown=e=>{
    if(stage!==1 || e.metaKey || e.ctrlKey || e.altKey) return;
    const k=['KeyA','KeyD','KeyF','ArrowLeft','ArrowRight','Enter'].indexOf(e.code);
    if(k<0) return;
    e.preventDefault();
    if(!e.repeat){click();change(Math.floor(k/3),[-1,1,0][k%3]);}
  };
  return (step=0)=>{
    grid.ready.fill(step===2);
    dialog.showModal();
    if(step===2) refresh();
    show(step);
  };
}
