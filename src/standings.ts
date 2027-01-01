import { liveries } from './grid.ts';
import { names, picks } from './paddock.ts';
import { Session, type Classification, type Standing } from './results.ts';

export function clock(seconds:number) {
  if (!Number.isFinite(seconds)) return '—';
  const ms=Math.round(seconds*1000);
  return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}

const fields: [string,(p:Standing)=>string, ((p:Standing)=>number)?][] = [
  ['Position',p=>p.dnf?'DNF':p.position===1?'1ST':'2ND'],
  ['Total time',p=>p.finish===undefined?'—':clock(p.finish)],
  ['Best lap',p=>clock(p.best),p=>-p.best],
  ['Drift XP',p=>String(p.xp),p=>p.xp],
  ['Top speed',p=>p.top+' km/h',p=>p.top],
  ['Longest drift',p=>p.longest.toFixed(2)+' s',p=>p.longest],
  ['Boosts used',p=>String(p.boosts)],
  ['Total damage',p=>p.damage.toFixed(1)+'%',p=>-p.damage],
  ['Manual resets',p=>String(p.resets),p=>-p.resets]
];
const session = new Session();
export const resultsMarkup = `<dialog id="race-end" aria-labelledby="winner">
  <div class="finish-sheet">
    <header>
      <div class="finish-kicker"><i></i>Race complete<i></i></div>
      <h2 id="winner"></h2>
      <div class="finish-meta"></div>
    </header>
    <table aria-label="Race comparison"><thead><tr><th>Driver</th><th class="crew0"></th><th class="crew1"></th></tr></thead>
    <tbody>${fields.map(([label])=>'<tr><th scope="row">'+label+'</th><td></td><td></td></tr>').join('')}</tbody>
    <tfoot><tr><th colspan="3" aria-live="polite"></th></tr>
    <tr><th>Session wins</th><td class="crew0"></td><td class="crew1"></td></tr>
    <tr><th>Session best</th><td></td><td></td></tr></tfoot></table>
    <small>Damage adds up across recoveries and can exceed 100%.</small>
    <button class="primary" autofocus id="rematch">Rematch <span>↗</span></button>
    <nav aria-label="After race"><button id="paints">Change liveries</button><button id="rules">Change race settings</button>
    <button id="new-race">Multiplayer setup</button><button id="leave-race">Main menu</button></nav>
    <button id="reset-session">Reset session scoreboard</button>
  </div>
</dialog>`;

export function showResults(result:Classification) {
  const dialog=document.querySelector<HTMLDialogElement>('#race-end')!;
  const {rows,direction}=result;
  const winner=rows.findIndex(p=>p.position===1);
  session.award(result);
  const table=dialog.querySelector('table')!;
  const title=dialog.querySelector('h2')!;
  title.textContent=names[winner];
  title.title=names[winner];
  title.className='crew'+winner;
  const won=rows[winner];
  dialog.querySelector('.finish-meta')!.textContent='1ST PLACE   /   '+liveries[picks[winner]][0]+'   /   '+clock(won.finish!);
  rows.forEach((p,i)=>{
    const heading=table.tHead!.rows[0].cells[i+1];
    heading.textContent=names[i];
    heading.title=names[i];
    fields.forEach(([,format,rank],j)=>{
      const cell=table.tBodies[0].rows[j].cells[i+1];
      const other=rows[1-i];
      cell.textContent=format(p);
      cell.classList.toggle('record',!!rank && format(p)!==format(other) && rank(p)>rank(other));
      cell.classList.toggle('dnf',!j && p.dnf);
    });
  });
  const foot=table.tFoot!.rows;
  function refresh(){
    const {wins}=session.scores;
    const lead=wins[0]===wins[1]?'Session tied':'P'+(wins[1]>wins[0]?2:1)+' · '+names[Number(wins[1]>wins[0])]+' leads';
    foot[0].cells[0].textContent=lead+'   /   '+(direction===1?'Clockwise':'Anticlockwise');
    rows.forEach((_,i)=>{
      foot[1].cells[i+1].textContent=String(wins[i]);
      foot[2].cells[i+1].textContent=clock(session.records(direction)[i] || Infinity);
    });
  }
  refresh();
  dialog.querySelector<HTMLButtonElement>('#reset-session')!.onclick=()=>{
    const confirm=document.querySelector<HTMLDialogElement>('#confirm-race')!;
    confirm.querySelector('h2')!.textContent='Reset session scores?';
    confirm.querySelector('p')!.textContent='All victories and session records will be cleared. Your names and settings will stay.';
    confirm.returnValue='';
    confirm.onclose=()=>{ if(confirm.returnValue==='yes'){session.reset();refresh();} };
    confirm.showModal();
    confirm.querySelector<HTMLButtonElement>('[value=cancel]')!.focus();
  };
  dialog.showModal();
}
