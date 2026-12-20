import { verdictForPosition, validDistribution } from './verdict';
import { expect,it } from 'vitest';
import {rank,type Report} from './scoring';
function report(id:string,time:number|null,accuracy:number|null):Report {
 const metrics=[time,accuracy].map((value,i)=>({source:'тест',sign:i?'≥':'≤',unit:i?'доля':'с',value,limits:[1,2,3]}));
 return {id,gtoId:id,firstname:id,points:0,verdict:'УЧАСТНИК',details:[{name:'Тест',code:'test',medal:null,status:'',metrics}]};
}
it('ограничивает отображаемый рейтинг снизу и исключает неполные результаты',()=>{
 const rows=rank([report('a',1,1),report('b',2,1),report('c',3,1),report('d',4,null),report('e',null,null)]);
 expect(rows.map(r=>r.comparisons?.Тест)).toEqual(['Результат выше, чем у 100% участников','Результат выше, чем у 50% участников','Результат выше, чем у 25% участников','—','—']);
 expect(rank([report('a',1,1)])[0].comparisons?.Тест).toBe('—');
});
it('распределяет места по накопительным границам сессии',()=>{
 const d={gold:20,silver:40,bronze:70};
 expect(validDistribution(d)).toBe(true);
 expect(validDistribution({...d,gold:50})).toBe(false);
 const results=Array.from({length:10},(_,i)=>verdictForPosition(i+1,10,d));
 expect(['ЗОЛОТО','СЕРЕБРО','БРОНЗА','УЧАСТНИК'].map(v=>results.filter(x=>x===v).length)).toEqual([2,2,3,3]);
});
