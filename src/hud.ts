import type { Car } from './physics.ts';
import type { Transmission } from './transmission.ts';
import { CONFIG } from './config.ts';

const point = (angle: number, radius: number) => {
  const a = angle*Math.PI/180;
  return [140+Math.cos(a)*radius, 140+Math.sin(a)*radius];
};
function arc(start: number, end: number, radius: number, width: number, stroke: string, id = '') {
  return `<path ${id ? `id="${id}"` : ""} d="M${point(start,radius)} A${radius} ${radius} 0 ${end-start>180?1:0} 1 ${point(end,radius)}" fill="none" stroke="${stroke}" stroke-width="${width}" pathLength="100"/>`;
}
const scale = Array.from({length:41}, (_,i) => {
  const a = 140+i*6.5, major = i%5 === 0;
  const [x,y] = point(a,89), color = i>=35 ? '#ff5750' : i>=30 ? '#ffab65' : 'white';
  return `<path d="M${point(a,113)} L${point(a,major?102:108)}" stroke="${color}" stroke-width="${major?2:1}" />
    ${major?`<text x="${x}" y="${y+5}" fill="${color}" font-size="14">${i/5}</text>`:''}`;
}).join('');

export function icon(path: string) {
  return `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}
export const soundIcon = icon('M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 5q7 7 0 14');
export const hudMarkup = `
<div class="hud-buttons">
  <button id="audio" title="Audio settings" aria-label="Audio settings">${soundIcon}</button>
  <button id="pause" title="Pause (Esc)" aria-label="Pause">${icon('M8 5h2v14H8z M15 5h2v14h-2z')}</button>
</div>
<div class="hud-status">${icon('M12 2v20M3 7l18 10M3 17L21 7M9 4l3 3 3-3M9 20l3-3 3 3')}<span id="surface"></span>
<span id="damage">${icon('M2 9h3l3-3h7l3 3v2l4-2v9l-4-2v2H9l-4-4H2z M9 3h6M12 3v3')}<span id="wear"></span></span></div>
<div class="driving-hint" id="driving-hint">
  <kbd>WASD</kbd> or <kbd>↑ ← ↓ →</kbd> Drive &nbsp; <kbd>Shift</kbd> Toggle drift &nbsp; <kbd>E / Enter</kbd> Start / cancel boost &nbsp; <kbd>R</kbd> Reset
</div>
<div class="instrument">
  <div id="drift-indicator"></div><div id="xp"></div>
  <svg viewBox="0 0 280 280" role="img" aria-label="Speed, engine RPM, automatic gear and boost">
    <circle cx="140" cy="140" r="134" fill="#0c1622" fill-opacity=".86" stroke="#ffffff68"/>
    <circle cx="140" cy="140" r="127" stroke="#64717e" fill="none" stroke-width=".7"/>
    ${arc(140,400,120,7,'#56616b')}${arc(367.5,400,120,7,'#aa3939')}
    <defs><mask id="segments"><g stroke-dasharray="1.98 .52">${arc(140,400,120,9,'white')}</g></mask></defs>
    <g mask="url(#segments)">${arc(140,400,120,7,'white','rpm')}</g>${scale}
    <g id="lights">${Array.from({length:5},(_,i)=>`<rect x="${106+14*i}" y="68" width="11" height="4" rx="1"/>`).join('')}</g>
    <text x="140" y="89" font-size="9" letter-spacing="1.3" fill="#c4ced9">RPM × 1000</text>
    <text id="speed" x="138" y="149" font-size="68" font-style="italic" letter-spacing="-3">0</text>
    <text x="140" y="168" font-size="12" letter-spacing="2">KM/H</text>
    <path d="M92 181H188" stroke="#657284"/>
    <text x="123" y="208" id="gear" fill="#ffab65" font-size="29" font-style="italic">N</text>
    <text x="160" y="203" font-size="10" letter-spacing="1">AUTO</text>
    <text x="140" y="233" id="boost" font-size="11" letter-spacing="1">BOOST 0%</text>
    <g stroke-dasharray="3.4 .6">${arc(46,134,119,9,'#515c69')}${arc(46,134,119,9,'#ff994b','charge')}</g>
  </svg>
</div>`;

export const secondHud = hudMarkup.slice(hudMarkup.indexOf('<div class="hud-status">'))
  .replaceAll('id="', 'id="p2-').replace('url(#segments)', 'url(#p2-segments)');

export function createHud(prefix = '') {
  const get = (id: string) => document.getElementById(prefix + id)!;
  const rpm = get('rpm'), gear = get('gear'), charge = get('charge'), lights = Array.from(get('lights').children);
  const xp = get('xp'), drift = get('drift-indicator');
  let lastXP = 0, chain = 0, timer = 0;
  function showGuide() {
    const hint = get('driving-hint');
    hint.getAnimations().forEach(animation => animation.cancel());
    hint.animate([{opacity:1},{opacity:1,offset:.8},{opacity:0}], 5200);
  }
  return {
    showGuide,
    reset(score: number) {
      timer = chain = 0; lastXP = Math.floor(score);
      xp.textContent = '';
      xp.classList.remove('visible');
      drift.classList.remove('visible');
      showGuide();
    },
    update(car: Car, speed: number, box: Transmission, armed: boolean, dt: number) {
      get('speed').textContent = String(Math.round(speed*3.6));
      if (gear.textContent !== box.label) {
        gear.textContent = box.label;
        gear.animate([{opacity:.35},{opacity:1}],130);
      }
      rpm.style.strokeDasharray = box.rpm/80+' 100';
      rpm.style.stroke = box.rpm > 6600 ? '#ff5346' : box.rpm > 5400 ? '#ff993f' : 'white';
      lights.forEach((l,i)=>l.setAttribute('fill', box.rpm > 5100+i*390 ? i>2?'#ff5448':'#ffab65' : '#506073'));
      const percent = car.charge*100/CONFIG.boostCapacity;
      const length = Math.max(.001,percent*.88);
      charge.setAttribute('d', `M${point(46,119)} A119 119 0 0 1 ${point(46+length,119)}`);
      charge.setAttribute('pathLength', String(length/.88));
      charge.style.opacity = percent ? '1' : '0';
      charge.classList.toggle('firing',car.boosting);
      get('boost').textContent = (car.boosting?'ACTIVE ':'BOOST ')+Math.ceil(percent)+'%';
      get('surface').textContent = car.surface.toUpperCase();
      get('wear').textContent = Math.round(car.damage)+'%';
      get('damage').style.color = car.damage >= 65 ? '#ff635b' : car.damage ? '#ffab65' : 'white';
      drift.textContent = car.drift ? 'DRIFT ACTIVE' : 'DRIFT READY';
      drift.classList.toggle('visible', armed || car.drift);
      const score = Math.floor(car.xp);
      if (score > lastXP) {
        chain += score-lastXP; timer = 1.35;
        xp.textContent = '+'+chain+' DRIFT XP';
      }
      lastXP = score;
      timer -= dt;
      if (timer <= 0) chain = 0;
      xp.classList.toggle('visible',timer>0);
    }
  };
}
