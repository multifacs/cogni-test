import {expect,it} from 'vitest';
import {mergeReadings,readingKey} from './motor-readings';
it('сохраняет каждую руку и точность при пропуске, а новую реакцию принимает',()=>{
 const old={left:{avgReaction:485,accuracy:0},right:{avgReaction:450,accuracy:1}};
 expect(mergeReadings(old)).toEqual(old);
 expect(mergeReadings(old,{left:null,right:{avgReaction:492,accuracy:null}})).toEqual({left:old.left,right:{avgReaction:492,accuracy:1}});
 expect(readingKey('p','A',1)).not.toBe(readingKey('p','A',2));
 expect(readingKey('p','A',1)).not.toBe(readingKey('p','B',1));
});
