import { liveries } from './grid.ts';

const key='sr-solo-look-v1';
export const soloPaints=[['Original','#db2932','#ffffff'],...liveries] as const;
export type SoloLook={paint:number; evening:boolean};

// The original solo finish uses -1 in paintSelector. Store names so
// reordering the garage does not change a driver's saved paint.
export function loadLook(initial:boolean,store?:Storage):SoloLook {
  try {
    const saved=JSON.parse((store??localStorage).getItem(key)??'null');
    return {
      paint:Math.max(0,soloPaints.findIndex(([name])=>name===saved?.livery))-1,
      evening:typeof saved?.evening==='boolean'?saved.evening:initial
    };
  } catch { return {paint:-1,evening:initial}; }
}

export function saveLook(look:SoloLook,store?:Storage){
  try {
    (store??localStorage).setItem(key,JSON.stringify({
      livery:soloPaints[look.paint+1][0],evening:look.evening
    }));
  } catch { /* Keep the active selection in memory when storage is blocked. */ }
}
