import { saveLook, soloPaints, type SoloLook } from './soloLook.ts';
import { lapChoices } from './race.ts';
import { clock } from './standings.ts';
import { personalBest, type Solo } from './solo.ts';

export const soloDialogs=`
<dialog id="trial" class="race-panel">
  <form>
    <div class="eyebrow">SNOWY PINE FOREST</div><h2>Against the Clock</h2>
    <fieldset class="solo-paint"><legend>Livery · A / D</legend>
      <button type="button" aria-label="Previous livery">‹</button>
      <output aria-live="polite"></output>
      <button type="button" aria-label="Next livery">›</button>
    </fieldset>
    <fieldset><legend>Laps</legend>${lapChoices.map(n=>`<label><input name="laps" type="radio" value="${n}" ${n===1?'checked':''}><span>${n}</span></label>`).join('')}</fieldset>
    <fieldset><legend>Lighting</legend>
      <label><input name="light" type="radio" value="day" checked><span>Daylight</span></label>
      <label><input name="light" type="radio" value="evening"><span>Evening</span></label>
    </fieldset>
    <p>Random direction · One shared best time.<br>Press W or ↑ at GO for a Perfect Launch.</p>
    <div class="eyebrow">PERSONAL BEST</div><p id="records"></p>
    <button class="primary">Start run <span>↗</span></button>
    <button class="secondary" type="button">Back</button>
  </form>
</dialog>
<dialog id="trial-end" class="race-panel">
  <div class="eyebrow"></div><h2></h2><p></p>
  <button class="primary">Try again <span>↗</span></button>
  <button class="secondary">Run settings</button>
  <button class="secondary">Main menu</button>
</dialog>`;

export function soloControls(hud:HTMLElement,look:SoloLook,preview:()=>void,start:()=>void,exit:()=>void){
  const setup=document.querySelector<HTMLDialogElement>('#trial')!;
  const form=setup.querySelector('form')!;
  const end=document.querySelector<HTMLDialogElement>('#trial-end')!;
  const options=()=>({laps:Number(form.laps.value)});
  form.light.value=look.evening?'evening':'day';
  const output=form.querySelector('output')!;
  function displayPaint(){
    const [name,body,accent]=soloPaints[look.paint+1];
    output.textContent=name;
    output.style.setProperty('--paint',body);
    output.style.setProperty('--stripe',accent);
  }
  function applyLook(){
    displayPaint();
    preview();
    saveLook(look);
  }
  function cycle(step:number){
    look.paint=(look.paint+1+step+soloPaints.length)%soloPaints.length-1;
    applyLook();
  }
  displayPaint();
  const arrows=form.querySelectorAll<HTMLButtonElement>('.solo-paint button');
  arrows[0].onclick=()=>cycle(-1);
  arrows[1].onclick=()=>cycle(1);
  setup.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey) return;
    if(e.code==='KeyA'||e.code==='KeyD'){
      e.preventDefault();
      if(!e.repeat) cycle(e.code==='KeyA'?-1:1);
    }
  };
  const records=()=>{
    form.querySelector('#records')!.textContent=clock(personalBest(options().laps));
  };
  const open=()=>{ records();setup.showModal(); };
  form.onchange=e=>{
    if(e.target instanceof HTMLInputElement && e.target.name==='light'){
      look.evening=form.light.value==='evening';
      applyLook();
    } else records();
  };
  form.onsubmit=e=>{e.preventDefault();setup.close();start();};
  form.querySelector<HTMLButtonElement>('button.secondary')!.onclick=()=>setup.close();
  end.oncancel=e=>e.preventDefault();
  const buttons=end.querySelectorAll('button');
  buttons[0].onclick=()=>{end.close();start();};
  buttons[1].onclick=()=>{end.close();exit();open();};
  buttons[2].onclick=()=>{end.close();exit();};
  const [lap,total,label,best]=Array.from(hud.querySelector('.race-info')!.children);
  const signal=hud.querySelector('.signal')!, notice=hud.querySelector('.notice')!;
  function update(s:Solo){
    const p=s.progress;
    lap.textContent='LAP '+Math.min(p.laps+1,s.laps)+' / '+s.laps;
    total.textContent=clock(s.time);
    label.textContent='PERSONAL BEST';
    best.textContent=clock(s.best);
    signal.textContent=s.count?String(s.count):s.time<.8?'GO!':'';
    notice.textContent=s.count?s.label.toUpperCase():p.warning || (p.perfect?'PERFECT LAUNCH':'');
  }
  function finish(s:Solo){
    end.querySelector('.eyebrow')!.textContent=s.record?'NEW PERSONAL BEST':'RUN COMPLETE';
    end.querySelector('h2')!.textContent=clock(s.time);
    end.querySelector('p')!.textContent=`${s.label} · ${s.evening?'Evening':'Daylight'} · ${s.laps} lap${s.laps===1?'':'s'}\nBest lap    ${clock(s.progress.best)}\nPersonal best    ${clock(s.best)}`;
    end.showModal();
  }
  return {open,options,update,finish,end};
}
