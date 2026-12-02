import { render, cleanup } from 'vitest-browser-svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Page from './+page.svelte';
import type { PageProps } from './$types';
import { formatUserLocalDate } from '$lib/utils/common';

// app.css подключает Tailwind — без него утилиты не сгенерируются
// в тестовом окружении, и trusted-клик может промахиваться по мишеням
// (см. AGENTS.md: campimetry click-through)
import '../../../app.css';

// ─── Хоистированные моки ──────────────────────────────────────────────

const navMocks = vi.hoisted(() => ({
	goto: vi.fn<(target?: string | URL) => Promise<void>>(() => Promise.resolve()),
	invalidateAll: vi.fn(() => Promise.resolve())
}));

// ─── Моки ─────────────────────────────────────────────────────────────

vi.mock('$app/navigation', () => ({
	goto: (target?: string | URL) => navMocks.goto(target),
	invalidateAll: () => navMocks.invalidateAll()
}));

vi.mock('$app/paths', () => ({
	resolve: (path: string) => path
}));

vi.mock('$app/forms', () => ({
	enhance: () => () => {}
}));

// Реестры тестов/упражнений заменены стабами: спек проверяет wiring кнопки
// анкеты, а не рендер конкретных тестов (см. playground-спек)
vi.mock('$lib/tests', () => ({
	GTO_TEST_ORDER: [
		{ type: 'stroop', route: '/tests/stroop' },
		{ type: 'math', route: '/tests/math' }
	],
	testRegistry: {
		stroop: { title: 'Струп' },
		math: { title: 'Математика' }
	}
}));

vi.mock('$lib/exercises', () => ({
	exerciseRegistry: {}
}));

// ─── Фикстуры ─────────────────────────────────────────────────────────

function makeData(
	overrides: Partial<
		Pick<
			PageProps['data'],
			'profileSurvey' | 'activeSessions' | 'completedSessions' | 'memorization'
		>
	> = {}
): PageProps['data'] {
	return {
		activeSessions: [],
		wordSets: [],
		memorization: null,
		completedSessions: [],
		userId: 'user-1',
		// Данные родительского layout ((app)/+layout.server.ts)
		user: {
			id: 'user-1',
			firstname: 'NM',
			lastname: 'USR',
			birthday: new Date('2000-01-01'),
			sex: 'male'
		},
		profileSurvey: { userId: 'user-1', gtoId: 'GTO-123' },
		undiagnosed: false,
		allowedPaths: ['/home', '/tests', '/profile', '/admin', '/gto', '/questionary'],
		isDevMode: false,
		...overrides
	};
}

// ─── Хелперы ──────────────────────────────────────────────────────────

function findButtonByText(container: HTMLElement, text: string): HTMLButtonElement | undefined {
	return [...container.querySelectorAll('button')].find((b) => b.textContent?.includes(text)) as
		HTMLButtonElement | undefined;
}

function clickButton(button: HTMLButtonElement): void {
	button.dispatchEvent(new MouseEvent('click', { cancelable: true, bubbles: true }));
}

async function flushUpdate(): Promise<void> {
	await new Promise((r) => requestAnimationFrame(() => r(undefined)));
}

// ─── Хуки ─────────────────────────────────────────────────────────────

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

// ─── Тесты ────────────────────────────────────────────────────────────

it('скрывает слова при потере фокуса и PrintScreen, блокирует копирование', async () => {
	const { container } = await render(Page, {
		props: {
			data: makeData({ memorization: { sessionId: 'sess-2', words: ['река'] } }),
			form: null
		}
	});
	const words = container.querySelector('dialog ol')!;
	const copy = new Event('copy', { bubbles: true, cancelable: true });
	words.dispatchEvent(copy);
	expect(copy.defaultPrevented).toBe(true);

	window.dispatchEvent(new Event('blur'));
	await flushUpdate();
	expect(words.classList.contains('invisible')).toBe(true);

	window.dispatchEvent(new Event('focus'));
	await flushUpdate();
	expect(words.classList.contains('invisible')).toBe(false);

	window.dispatchEvent(new KeyboardEvent('keyup', { key: 'PrintScreen' }));
	await flushUpdate();
	expect(words.classList.contains('invisible')).toBe(true);
});

describe('/gto — кнопка «Заполнить анкету»', () => {
	it('рендерится при установленном gtoId и пустом списке сессий (empty state)', async () => {
		const { container } = await render(Page, {
			props: { data: makeData(), form: null }
		});

		expect(container.textContent).toContain('У вас нет сессий ГТО-М');
		const btn = findButtonByText(container, 'Заполнить анкету');
		expect(btn).toBeTruthy();
	});

	it('открывает результаты завершённой сессии при наличии активной', async () => {
		const { container } = await render(Page, {
			props: {
				data: makeData({
					activeSessions: [
						{
							gtoSessionId: 'sess-active',
							gtoId: 'GTO-123',
							name: 'Активная сессия',
							status: 'active',
							hasCompletedTests: false,
							hasSubmittedWords: false,
							currentTestIndex: 0,
							wordSetId: null,
							wordSetSelectedAt: null,
							isMemorizingWords: false
						}
					],
					completedSessions: [
						{
							gtoSessionId: 'sess-1',
							gtoId: 'GTO-123',
							name: 'Завершённая сессия',
							status: 'completed',
							createdAt: '2026-09-01 10:00:00',
							hasCompletedTests: true,
							hasSubmittedWords: true,
							currentTestIndex: 7,
							wordScore: 4
						}
					]
				}),
				form: null
			}
		});

		expect(container.textContent).toContain('Активная сессия');
		const cards = [...container.querySelectorAll('.glass-card')];
		const active = cards.find((card) => card.querySelector('h2')?.textContent?.includes('Активная сессия'))!;
		const completed = cards.find((card) => card.querySelector('h2')?.textContent?.includes('Завершённая сессия'))!;
		expect(active.parentElement).toBe(completed.parentElement);
		const filter = container.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
		expect(filter.closest('label')?.parentElement).toBe(active.parentElement);
		expect(active.parentElement?.classList.contains('flex-col')).toBe(true);
		const resultsButton = findButtonByText(container, 'Просмотр результатов');
		expect(resultsButton).toBeTruthy();
		clickButton(resultsButton!);
		expect(navMocks.goto).toHaveBeenCalledWith('/gto/session/sess-1/results');
		expect(container.textContent).toContain('Завершённая сессия');
		expect(findButtonByText(container, 'Заполнить анкету')).toBeTruthy();
	});

	it('filters sessions by the current ID by default and shows all after unchecking', async () => {
		const { container } = await render(Page, {
			props: {
				data: makeData({
					completedSessions: [
						{ gtoSessionId: 'current', gtoId: 'GTO-123', name: 'Текущая', status: 'completed',
							createdAt: '2026-09-01 10:00:00', hasCompletedTests: true,
							hasSubmittedWords: true, currentTestIndex: 7, wordScore: 4 },
						{ gtoSessionId: 'previous', gtoId: 'OLD', name: 'Предыдущая', status: 'completed',
							createdAt: '2026-08-01 10:00:00', hasCompletedTests: true,
							hasSubmittedWords: true, currentTestIndex: 7, wordScore: 3 }
					]
				}),
				form: null
			}
		});
		const filter = container.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
		expect(filter.checked).toBe(true);
		expect(container.textContent).toContain('Текущая');
		expect(container.textContent).not.toContain('Предыдущая');
		filter.click();
		await flushUpdate();
		expect(container.textContent).toContain('Предыдущая');
	});

	it('opens the ID editor with the current ID and saved options', async () => {
		const { container } = await render(Page, {
			props: {
				data: makeData({
					profileSurvey: {
						userId: 'user-1',
						gtoId: 'CURRENT',
						gtoIds: ['PREVIOUS', 'CURRENT']
					}
				}),
				form: null
			}
		});
		const button = findButtonByText(container, 'Ввести другой ID');
		expect(button).toBeTruthy();
		clickButton(button!);
		await flushUpdate();

		const input = container.querySelector<HTMLInputElement>('input[name="gtoId"]')!;
		expect(input.value).toBe('CURRENT');
		expect([...input.list!.options].map(({ value }) => value)).toEqual(['PREVIOUS', 'CURRENT']);
	});

	it('рендерит createdAt завершённой сессии локально (zone-less как UTC)', async () => {
		const { container } = await render(Page, {
			props: {
				data: makeData({
					completedSessions: [
						{
							gtoSessionId: 'sess-date',
							gtoId: 'GTO-123',
							name: 'Сессия с датой',
							status: 'completed',
							createdAt: '2026-09-01 10:00:00',
							hasCompletedTests: true,
							hasSubmittedWords: true,
							currentTestIndex: 7,
							wordScore: null
						}
					]
				}),
				form: null
			}
		});

		// Ожидание вычисляем тем же форматтером — TZ раннера не влияет на детерминизм
		const expected = formatUserLocalDate('2026-09-01 10:00:00');
		expect(container.textContent).toContain(expected);
	});

	it('рендерится при наличии активных сессий', async () => {
		const { container } = await render(Page, {
			props: {
				data: makeData({
					activeSessions: [
						{
							gtoSessionId: 'sess-2',
							gtoId: 'GTO-123',
							name: 'Активная сессия',
							status: 'active',
							hasCompletedTests: false,
							wordSetId: null,
							wordSetSelectedAt: null,
							isMemorizingWords: false,
							hasSubmittedWords: false,
							currentTestIndex: 0
						}
					]
				}),
				form: null
			}
		});

		expect(container.textContent).toContain('Активная сессия');
		expect(findButtonByText(container, 'Заполнить анкету')).toBeTruthy();
	});

	it('НЕ рендерится, когда gtoId не задан (ветка ввода ID)', async () => {
		const { container } = await render(Page, {
			props: {
				data: makeData({ profileSurvey: { userId: 'user-1', gtoId: null } }),
				form: null
			}
		});

		expect(container.textContent).toContain('Введите ваш ГТО-М ID');
		expect(findButtonByText(container, 'Заполнить анкету')).toBeUndefined();
	});

	it('клик по кнопке ведёт на /questionary?gto=false', async () => {
		const { container } = await render(Page, {
			props: { data: makeData(), form: null }
		});

		const btn = findButtonByText(container, 'Заполнить анкету');
		expect(btn).toBeTruthy();
		clickButton(btn!);
		await flushUpdate();

		expect(navMocks.goto).toHaveBeenCalledWith('/questionary?gto=false');
	});
});

it('offers the DEV timer action while a words timer is running', async () => {
	const header = { value: '', devAction: null as null | { label: string; onclick: () => Promise<void> } };
	const fetchMock = vi.fn().mockResolvedValue({ ok: true });
	vi.stubGlobal('fetch', fetchMock);
	try {
		await render(Page, {
			props: {
				data: {
					...makeData({
						activeSessions: [{
							gtoSessionId: 'running',
							gtoId: 'GTO-123',
							name: 'Сессия',
							status: 'active',
							hasCompletedTests: true,
							hasSubmittedWords: false,
							currentTestIndex: 2,
							wordSetId: 'set-1',
							wordSetSelectedAt: new Date().toISOString(),
							isMemorizingWords: false
						}]
					}),
					isDevMode: true
				},
				form: null
			},
			context: new Map([['headerText', header]])
		});
		await flushUpdate();
		expect(header.devAction?.label).toBe('Таймеры на 5 секунд');
		await header.devAction!.onclick();
		expect(fetchMock).toHaveBeenCalledWith(
			'?/shortenTimers',
			expect.objectContaining({ method: 'POST', body: expect.any(URLSearchParams) })
		);
		const request = new Request('http://localhost/gto?/shortenTimers', fetchMock.mock.calls[0][1]);
		expect(request.headers.get('content-type')).toContain('application/x-www-form-urlencoded');
		expect(navMocks.invalidateAll).toHaveBeenCalled();
		cleanup();
		expect(header.devAction).toBeNull();
	} finally {
		vi.unstubAllGlobals();
	}
});
