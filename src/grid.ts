export const liveries = [
  ['Frost','#f4faff','#00cee7','#112b44'],
  ['Inferno','#15171e','#ff620c','#fff1d3'],
  ['Arctic','#f8f9ff','#214ce3','#081852'],
  ['Crimson','#cb1027','#161722','#fff3e5'],
  ['Midnight','#252c38','#b8c9da','#edf7ff'],
  ['Aurora','#51199a','#20edc4','#cebfff']
] as const;

export function driverName(value: string, index: number) {
  return Array.from(value.trim()).slice(0,16).join('') || 'Player '+(index+1);
}

export class Grid {
  names = ['Player 1','Player 2'];
  picks = [1,0];
  ready = [false,false];
  cycle(i:number, step:number) {
    this.ready[i] = false;
    this.picks[i] = (this.picks[i]+step+liveries.length)%liveries.length;
  }
}
