import { render, cleanup } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import QuestionField from './QuestionField.svelte';
import type { Question } from './flows';

import '../../../app.css';

import { profileSurveyStore } from '$lib/stores/user';
import { flushAutosave } from './autosave';

const rangeQuestion: Question = {
	key: 'height',
	label: 'Рост',
	type: { kind: 'range', min: 0, max: 250, default: 150 }
};

const choiceQuestion: Question = {
	key: 'currentOccupation',
	label: 'Занятие',
	type: {
		kind: 'choice',
		options: [
			{
				label: 'Ученик средней школы, гимназии, ПТУ, профессионального училища, профессионального лицея, техникума, колледжа',
				value: 'student'
			},
			{ label: 'Работаю', value: 'employed' }
		]
	}
};

afterEach(async () => {
	await page.viewport(1280, 720);
	cleanup();
	flushAutosave();
	profileSurveyStore.set(null);
	vi.useRealTimers();
	vi.clearAllMocks();
	vi.unstubAllGlobals();
});

function watchAutosave() {
	profileSurveyStore.set({ userId: 'fixture', height: 150 });
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	const fetchSpy = vi.fn().mockResolvedValue({ ok: true });
	vi.stubGlobal('fetch', fetchSpy);
	return fetchSpy;
}

describe('QuestionField (range defaults)', () => {
	it('применяет default при value === null и не шлёт fetch/autosave при монтировании', async () => {
		const fetchSpy = watchAutosave();
		const { container } = await render(QuestionField, {
			props: { question: rangeQuestion, value: null }
		});
		const input = container.querySelector('input[type="number"]') as HTMLInputElement;
		expect(input.value).toBe('150');
		await vi.advanceTimersByTimeAsync(1000);
		expect(fetchSpy).not.toHaveBeenCalled();
		container.querySelector<HTMLButtonElement>('[aria-label="Увеличить"]')!.click();
		await vi.advanceTimersByTimeAsync(1000);
		expect(fetchSpy).toHaveBeenCalledTimes(1);
	});

	it('применяет default при value === undefined', async () => {
		const fetchSpy = watchAutosave();
		const { container } = await render(QuestionField, {
			props: { question: rangeQuestion, value: undefined }
		});
		const input = container.querySelector('input[type="number"]') as HTMLInputElement;
		expect(input.value).toBe('150');
		await vi.advanceTimersByTimeAsync(1000);
		expect(fetchSpy).not.toHaveBeenCalled();
	});

	it('не применяет default при существующем значении', async () => {
		const fetchSpy = watchAutosave();
		const { container } = await render(QuestionField, {
			props: { question: rangeQuestion, value: 42 }
		});
		const input = container.querySelector('input[type="number"]') as HTMLInputElement;
		expect(input.value).toBe('42');
		await vi.advanceTimersByTimeAsync(1000);
		expect(fetchSpy).not.toHaveBeenCalled();
	});
});

describe('QuestionField (choice cards)', () => {
	it('длинная метка не переполняет карточку и переносится на несколько строк', async () => {
		await page.viewport(375, 667);
		const { container } = await render(QuestionField, {
			props: { question: choiceQuestion, value: null }
		});
		const cards = container.querySelectorAll('label');
		expect(cards.length).toBe(2);

		const longCard = cards[0] as HTMLLabelElement;
		const textSpan = longCard.querySelector('span:last-of-type') as HTMLElement;
		expect(textSpan.scrollWidth).toBeLessThanOrEqual(textSpan.clientWidth + 1);
		const range = document.createRange();
		range.selectNodeContents(textSpan);
		const lines = [...range.getClientRects()];
		expect(new Set(lines.map((line) => line.top)).size).toBeGreaterThan(1);
		expect(range.getBoundingClientRect().bottom).toBeLessThanOrEqual(
			longCard.getBoundingClientRect().bottom
		);
	});

	it('короткая метка сохраняет базовую высоту карточки (~56px)', async () => {
		const { container } = await render(QuestionField, {
			props: { question: choiceQuestion, value: null }
		});
		const cards = container.querySelectorAll('label');
		const shortCard = cards[1] as HTMLLabelElement;
		expect(shortCard.clientHeight).toBeGreaterThanOrEqual(55);
		expect(shortCard.clientHeight).toBeLessThanOrEqual(57);
	});
});
