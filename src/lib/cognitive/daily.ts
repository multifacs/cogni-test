export type SkillState = { skill: string; score: number | null; updatedAt: string | null };
export type Candidate = {
	id: string;
	section: string;
	title: string;
	skill: string;
	lastPlayed: string | null;
};
export type Selection = Candidate & {
	reason: 'Низкий скор' | 'Давно не обновлялся' | 'Первый замер';
	completedAt: string | null;
};
const age = (value: string | null) => (value ? Date.parse(value) : -Infinity);
/** Use wall-clock calendar parts, avoiding UTC-offset and DST assumptions. */
export function trainingDay(now: Date, timezone: string): string {
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone: timezone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		hourCycle: 'h23'
	}).formatToParts(now);
	const part = (key: string) => Number(parts.find((p) => p.type === key)?.value);
	const date = new Date(Date.UTC(part('year'), part('month') - 1, part('day')));
	if (part('hour') < 6) date.setUTCDate(date.getUTCDate() - 1);
	return date.toISOString().slice(0, 10);
}
export function selectDaily(skills: SkillState[], candidates: Candidate[]): Selection[] {
	const selected: Selection[] = [];
	const usedSkills = new Set<string>();
	const pick = (s: SkillState, reason: Selection['reason']) => {
		const task = candidates
			.filter(
				(t) =>
					t.skill === s.skill &&
					!selected.some((x) => x.id === t.id && x.section === t.section)
			)
			.sort((a, b) => age(a.lastPlayed) - age(b.lastPlayed) || a.id.localeCompare(b.id))[0];
		if (!task) return false;
		selected.push({
			...task,
			reason: task.lastPlayed === null && s.score === null ? 'Первый замер' : reason,
			completedAt: null
		});
		usedSkills.add(s.skill);
		return true;
	};
	const low = skills
		.filter((s) => s.score !== null)
		.sort(
			(a, b) =>
				a.score! - b.score! ||
				age(a.updatedAt) - age(b.updatedAt) ||
				a.skill.localeCompare(b.skill)
		);
	for (const s of low) {
		if (selected.length === 3) break;
		pick(s, 'Низкий скор');
	}
	const old = [...skills].sort(
		(a, b) =>
			age(a.updatedAt) - age(b.updatedAt) ||
			(a.score ?? -1) - (b.score ?? -1) ||
			a.skill.localeCompare(b.skill)
	);
	// Fill the first group with unmeasured skills when fewer than three scores exist.
	for (const s of old.filter((s) => s.score === null && !usedSkills.has(s.skill))) {
		if (selected.length === 3) break;
		pick(s, 'Первый замер');
	}
	for (const distinct of [true, false])
		for (const s of old) {
			if (selected.length === 6) return selected;
			if (distinct && usedSkills.has(s.skill)) continue;
			pick(s, s.score === null ? 'Первый замер' : 'Давно не обновлялся');
		}
	while (selected.length < 6) {
		const before = selected.length;
		for (const s of old) {
			if (selected.length === 6) break;
			pick(s, s.score === null ? 'Первый замер' : 'Давно не обновлялся');
		}
		if (selected.length === before) break;
	}
	return selected;
}
