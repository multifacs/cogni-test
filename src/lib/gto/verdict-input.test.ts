import { describe, expect, test } from 'vitest';
import type { ParticipantMetrics } from '$lib/server/db/controllers/gto';
import { buildVerdictInput } from './verdict-input';
import { computeVerdicts, NO_MEDALS_WARNING } from './verdict';

/** Участник добавлен в сессию, но ни одного теста не проходил. */
function emptyParticipant(): ParticipantMetrics {
	const emptyStage = { meanTime: null, stdDevTime: null, accuracy: 0 };
	return {
		participantId: 'p1',
		userId: 'u1',
		firstname: 'Иван',
		lastname: 'Иванов',
		sex: 'male',
		age: 30,
		missingSurveyFields: [],
		stroop: { stage1: emptyStage, stage2: emptyStage, stage3: emptyStage },
		math: emptyStage,
		munsterberg: { meanTime: null, stdDevTime: null, fractionGuessed: 0, totalWordsHidden: 0 },
		campimetry: {
			stage1: { meanTime: null, stdDevTime: null, meanDelta: 0 },
			stage2: { meanTime: null, stdDevTime: null, meanDelta: 0 },
			stage2Breakdown: { underPress: 0, exact: 0, overPress: 0 }
		},
		memory: emptyStage,
		swallow: { meanTime: null, stdDevTime: null, accuracy: 0, totalTime: 0 },
		raven: {
			totalQuestions: 0,
			correctCount: 0,
			accuracy: 0,
			averageResponseTimeMs: 0,
			byDifficulty: {
				level1: { correct: 0, total: 0, accuracy: 0 },
				level2: { correct: 0, total: 0, accuracy: 0 },
				level3: { correct: 0, total: 0, accuracy: 0 }
			},
			byTaskClass: {}
		},
		editableMetrics: {
			id: null,
			balanceTest: null,
			mazeQ1: null,
			mazeQ2: null,
			mazeQ3: null,
			mazeVRNumber: null,
			mazeVRFileName: null,
			buttonTestNumber: null,
			buttonTestFileName: null,
			logic: null,
			wordSetNumber: null,
			verdict: null
		},
		wordScore: null,
		submittedWords: null
	} as unknown as ParticipantMetrics;
}

describe('buildVerdictInput', () => {
	test('нулевое время Равена из контроллера превращается в «нет данных»', () => {
		const input = buildVerdictInput(emptyParticipant(), { left: null, right: null });
		expect(input.figures.timeMs).toBeNull();
	});

	test('пустая сессия: адаптер + движок дают статус участника, а не золото', () => {
		const input = buildVerdictInput(emptyParticipant(), { left: null, right: null });
		const [result] = computeVerdicts([input]);
		expect(result.points).toBe(0);
		expect(result.warning).toBe(NO_MEDALS_WARNING);
		expect(result.verdict).toBe('УЧАСТНИК');
	});
});
