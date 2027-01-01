import { clock, resultsMarkup, showResults } from './standings.ts';
import { type Race } from './race.ts';

import { setupMarkup, names } from './paddock.ts';
export const raceDialogs = `<aside id="broadcast" hidden><b>SNOWY PINE FOREST</b><span></span><button id="skip">Skip · Space</button></aside>${setupMarkup}
  <dialog id="confirm-race" class="race-panel">
    <form method="dialog"><div class="eyebrow">HEAD-TO-HEAD</div><h2 id="confirm-title"></h2>
    <p>Current race progress will be lost.</p>
    <button class="primary" value="yes">Confirm</button><button class="secondary" value="cancel">Cancel</button></form>
  </dialog>
  ${resultsMarkup}`;

export function readSettings(form: HTMLFormElement) {
  const data = new FormData(form);
  return { laps:Number(data.get('laps')), collisions:data.has('collisions'), damage:data.has('damage'),
    nitro:data.has('nitro'), catchUp:data.has('catchUp') };
}

export const racingInfo = '<div class="race-info"><b></b><span></span><time></time><time></time></div><div class="signal"></div><div class="notice"></div><canvas class="locator" width="320" height="240"></canvas><div class="victory"><small>1ST PLACE</small><strong></strong><span></span></div>';

function text(node:Element, value:string) {
  if (node.textContent!==value) node.textContent=value;
}
let rows:NodeListOf<HTMLElement>;
export function updateRace(race: Race) {
  if (race.classification) return showResults(race.classification);
  rows ??= document.querySelectorAll<HTMLElement>('.race-info');
  rows.forEach((row,i)=>{
    const p = race.players[i], total = p.finish ?? Math.min(race.time,race.deadline);
    const [rank,lap,split,elapsed] = Array.from(row.children);
    const panel=row.parentElement!;
    const tag=panel.querySelector<HTMLElement>('.player-tag')!;
    if(tag.textContent!==names[i]) tag.textContent=names[i];
    const won=p.finished && p.position===1;
    panel.classList.toggle('won',won);
    if(won && p.result){
      text(panel.querySelector('.victory strong')!,names[i]);
      text(panel.querySelector('.victory span')!,'TOTAL '+clock(total)+'   /   BEST '+clock(p.best)+'   /   '+p.result.xp+' XP');
    }
    if(rank.textContent && rank.textContent!==(p.position===1?'1ST':'2ND')) rank.animate([{scale:'1.25'},{scale:'1'}],{duration:260});
    text(rank,p.position === 1 ? '1ST' : '2ND');
    const lapText = 'LAP '+Math.min(p.laps+1,race.settings.laps)+' / '+race.settings.laps;
    if(lap.textContent && lap.textContent!==lapText) lap.animate([{color:'#ff994d',scale:'1.14'},{scale:'1'}],{duration:480});
    text(lap,lapText);
    split.textContent = p.finish === undefined ? clock(total-p.lapStart) : 'BEST '+clock(p.best);
    elapsed.textContent = 'TOTAL '+clock(total);
    const signal = row.nextElementSibling!, notice = signal.nextElementSibling!;
    text(signal,p.finished ? '' : race.count ? String(race.count) : race.go ? 'GO!' : '');
    text(notice,p.finished ? 'FINISHED · AUTO DRIVE'
      : race.grid ? (race.resuming ? 'RESUMING' : race.label.toUpperCase())
      : p.warning || (p.perfect ? 'PERFECT LAUNCH' : Number.isFinite(race.deadline)
        ? 'FINISH IN '+Math.max(0,Math.ceil(race.deadline-race.time))+'s' : ''));
    if (!race.settings.nitro) document.getElementById(i?'p2-boost':'boost')!.textContent = 'NITRO OFF';
  });
}
