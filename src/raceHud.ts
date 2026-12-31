import { defaults, lapChoices, type Race } from './race.ts';

const switches = { collisions: 'Vehicle contact', damage: 'Damage', nitro: 'Nitro', catchUp: 'Catch-up assistance' };
export const raceDialogs = `
  <dialog id="race-setup" class="race-panel">
    <form method="dialog">
      <div class="dialog-head"><span class="eyebrow">SR / LOCAL RACING</span><button aria-label="Back" value="back">×</button></div>
      <h2>Head-to-Head</h2>
      <div class="course-line">Snowy Pine Forest <b id="direction"></b></div>
      <fieldset><legend>Laps</legend>${lapChoices.map(n=>`<label><input type="radio" name="laps" value="${n}" ${n===defaults.laps?'checked':''}><span>${n}</span></label>`).join('')}</fieldset>
      ${Object.entries(switches).map(([k,label])=>`<label class="race-switch">${label}<input type="checkbox" name="${k}" ${defaults[k as keyof typeof switches]?'checked':''}></label>`).join('')}
      <p>Tap W or ↑ just as GO appears for a perfect launch with nitro enabled.</p>
      <button class="primary" value="start" id="start-race">Start race <span>↗</span></button>
    </form>
  </dialog>
  <dialog id="confirm-race" class="race-panel">
    <form method="dialog"><div class="eyebrow">HEAD-TO-HEAD</div><h2 id="confirm-title"></h2>
    <p>Current race progress will be lost.</p>
    <button class="primary" value="yes">Confirm</button><button class="secondary" value="cancel">Cancel</button></form>
  </dialog>
  <dialog id="race-end" class="race-panel">
    <div class="eyebrow">CHEQUERED FLAG</div><h2 id="winner"></h2>
    <div id="classification"></div>
    <button class="primary" id="new-race">Race setup <span>↗</span></button>
    <button class="secondary" id="leave-race">Main menu</button>
  </dialog>`;

export function readSettings(form: HTMLFormElement) {
  const data = new FormData(form);
  return { laps:Number(data.get('laps')), collisions:data.has('collisions'), damage:data.has('damage'),
    nitro:data.has('nitro'), catchUp:data.has('catchUp') };
}

function clock(seconds: number) {
  const ms = Math.round(seconds*1000);
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}
export const racingInfo = '<div class="race-info"><b></b><span></span><time></time><time></time></div><div class="signal"></div><div class="notice"></div>';

export function updateRace(race: Race) {
  document.querySelectorAll<HTMLElement>('.race-info').forEach((row,i)=>{
    const p = race.players[i], total = p.finish ?? Math.min(race.time,race.deadline);
    const [rank,lap,split,elapsed] = Array.from(row.children);
    rank.textContent = p.position === 1 ? '1ST' : '2ND';
    lap.textContent = 'LAP '+Math.min(p.laps+1,race.settings.laps)+' / '+race.settings.laps;
    split.textContent = p.finish === undefined ? clock(total-p.lapStart) : 'BEST '+clock(p.best);
    elapsed.textContent = 'TOTAL '+clock(total);
    const signal = row.nextElementSibling!, notice = signal.nextElementSibling!;
    signal.textContent = p.finished ? '' : race.count ? String(race.count) : race.go ? 'GO!' : '';
    notice.textContent = p.dnf ? 'DNF' : p.finished ? (race.complete ? 'FINISHED' : 'FINISHED · AUTO DRIVE')
      : race.grid ? (race.resuming ? 'RESUMING' : race.label.toUpperCase())
      : p.warning || (p.perfect ? 'PERFECT LAUNCH' : Number.isFinite(race.deadline)
        ? 'FINISH IN '+Math.max(0,Math.ceil(race.deadline-race.time))+'s' : '');
    if (!race.settings.nitro) document.getElementById(i?'p2-boost':'boost')!.textContent = 'NITRO OFF';
  });
  if (!race.complete) return;
  const order = race.players.map((p,i)=>({p,i})).sort((a,b)=>a.p.position-b.p.position);
  document.getElementById('winner')!.textContent = 'Player '+(order[0].i+1)+' wins';
  document.getElementById('classification')!.innerHTML = order.map(({p,i})=>
    `<p>P${i+1} · ${p.dnf?'DNF':clock(p.finish!)} · Best ${Number.isFinite(p.best)?clock(p.best):'—'} · ${Math.floor(race.drivers[i].car.xp)} XP</p>`).join('');
  (document.getElementById('race-end') as HTMLDialogElement).showModal();
}
