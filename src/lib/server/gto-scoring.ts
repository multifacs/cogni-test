import {readingKey,restoreMotorReadings,type MotorReadings} from '$lib/gto/motor-readings';
import { db } from './db';
import { gtoScoring,gtoSessionParticipant,gtoEditableMetric } from './db/schema';
import { eq, sql,and,isNull } from 'drizzle-orm';
import { defaults, type Config, type Report } from '$lib/gto/scoring';

export async function scoringState(key: string) {
	const [row] = await db.select().from(gtoScoring).where(eq(gtoScoring.key, key));
	if (!row) return null;
	const config: Config = row.config.startsWith('{') ? JSON.parse(row.config) : defaults();
	config.munsterTable ??= 1;
	if (row.config === 'exclude-logic') config.enabled.logic = false;
	const draft=JSON.parse(row.draft??'null') as Report[]|null;
 const published=JSON.parse(row.published??'null') as Report[]|null;
 let readings:MotorReadings=JSON.parse(row.motorReadings??'{}');
 if(row.motorReadings===null && (draft?.length||published?.length)){
 const linked=await db.select({id:gtoSessionParticipant.id,file:gtoEditableMetric.buttonTestFileName,button:gtoEditableMetric.buttonTestNumber}).from(gtoSessionParticipant).innerJoin(gtoEditableMetric,eq(gtoEditableMetric.participantId,gtoSessionParticipant.id)).where(eq(gtoSessionParticipant.gtoSessionId,key));
 const bindings=new Map(linked.flatMap(p=>p.file&&p.button!==null?[[p.id,readingKey(p.id,p.file,p.button)] as const]:[]));
 readings=restoreMotorReadings([...(published??[]),...(draft??[])],bindings);
 await db.update(gtoScoring).set({motorReadings:JSON.stringify(readings)}).where(and(eq(gtoScoring.key,key),eq(gtoScoring.revision,row.revision),isNull(gtoScoring.motorReadings)));
 }
 return {
		...row,
		config,
		motorReadings:readings,draft,published
	};
}
export async function ensureScoring(key: string) {
	const current = await scoringState(key);
	if (current) return current;
	const c =
		key === 'defaults' ? defaults() : ((await scoringState('defaults'))?.config ?? defaults());
	if (key !== 'defaults') {
		const last = structuredClone(c);
		last.enabled.logic = false;
		await db.run(sql`INSERT INTO gto_scoring (key,config)
    SELECT id, CASE WHEN ROW_NUMBER() OVER (ORDER BY created_at DESC,rowid DESC)=1 THEN ${JSON.stringify(last)} ELSE ${JSON.stringify(c)} END
    FROM gto_session WHERE id NOT IN (SELECT key FROM gto_scoring)`);
		return (await scoringState(key))!;
	}
	await db
		.insert(gtoScoring)
		.values({ key, config: JSON.stringify(c) })
		.onConflictDoNothing();
	return (await scoringState(key))!;
}
