import type { Report } from './scoring';

type Hand = { avgReaction: number | null; accuracy?: number | null };
export type MotorPair = { left: Hand | null; right: Hand | null };
export type MotorReadings = Record<string, MotorPair>;

export function readingKey(id: string, file: string, button: number) {
 return JSON.stringify([id,file,button]);
}

export function mergeReadings(saved?: MotorPair, fresh?: MotorPair): MotorPair {
 function hand(previous?: Hand | null, current?: Hand | null): Hand | null {
  if (!previous && !current) return null;
  return {avgReaction:current?.avgReaction ?? previous?.avgReaction ?? null,
          accuracy:current?.accuracy ?? previous?.accuracy ?? null};
 }
 return {left:hand(saved?.left,fresh?.left),right:hand(saved?.right,fresh?.right)};
}

export function restoreMotorReadings(reports: Report[], bindings: Map<string,string>) {
 const readings:MotorReadings={};
 for(const report of reports){
  const key=bindings.get(report.id);
  if(!key)continue;
  const pair:MotorPair={left:null,right:null};
  for(const detail of report.details)for(const m of detail.metrics){
   if(m.unit!=='мс'||m.value===null||m.value<=0)continue;
   if(m.source==='Кнопка справа')pair.right={avgReaction:m.value};
   if(m.source==='Кнопка слева')pair.left={avgReaction:m.value};
  }
  if(pair.left||pair.right)readings[key]=mergeReadings(readings[key],pair);
 }
 return readings;
}
