import '../../../app.css';
import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Result from './Result.svelte';
import type { SyllableFormationAttemptRow } from './types';

const mockResults: SyllableFormationAttemptRow[] = [
	{
		pairIndex: 1,
		phrase: 'ба-ко-ми ло-те-су',
		association: 'бак с комом земли у лодки',
		isCorrect: true,
		reactionTimeMs: 21_500,
		timedOut: false,
		associationMs: 34_000,
		recalledPhrase: 'ба-ко-ми ло-те-су'
	},
	{
		pairIndex: 2,
		phrase: 'ри-мо-та зу-па',
		association: 'римская мозаика из зубров',
		isCorrect: false,
		reactionTimeMs: 43_200,
		timedOut: false,
		associationMs: 51_000,
		recalledPhrase: 'ри-мо-та па-зу'
	},
	{
		pairIndex: 3,
		phrase: 'гу-си-но ле-то',
		association: null,
		isCorrect: false,
		reactionTimeMs: 0,
		timedOut: true,
		associationMs: 120_000
	},
	{
		pairIndex: 4,
		phrase: 'ду-ша-ка ми-ро',
		association: 'душная погода в мире',
		isCorrect: false,
		reactionTimeMs: 120_000,
		timedOut: true,
		associationMs: 25_000,
		recalledPhrase: 'душака'
	},
	{
		pairIndex: 5,
		phrase: 'ти-ку-ла но-са',
		association: 'тихая кукла без носа',
		isCorrect: true,
		reactionTimeMs: 8_900,
		timedOut: false,
		associationMs: 40_000,
		recalledPhrase: 'ти-ку-ла но-са'
	}
];

describe('Syllable formation result', () => {
	it('shows a five-pair total and both times in the detailed table', async () => {
		await render(Result, { results: mockResults });
		await expect.element(page.getByText('2 из 5')).toBeVisible();
		await expect.element(page.getByRole('table')).toBeVisible();
		const rows = page.getByTestId('result-row').elements();
		expect(rows).toHaveLength(5);
		expect(rows[0].textContent).toContain('34 с');
		expect(rows[0].textContent).toContain('21,5 с');
		expect(rows[0].textContent).toContain('Верно');
		expect(rows[1].textContent).toContain('Не совпало');
	});

	it('keeps the partial answer visible on a timeout', async () => {
		await render(Result, { results: mockResults });
		const rows = page.getByTestId('result-row').elements();
		const answers = page.getByTestId('result-answer').elements();
		expect(answers[3].textContent).toBe('душака');
		expect(rows[3].textContent).toContain('120 с · Время вышло');
		expect(rows[3].textContent).toContain('Не совпало');
		expect(rows[2].textContent).toContain('Нет ответа');
	});
});
