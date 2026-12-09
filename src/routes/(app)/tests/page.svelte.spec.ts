import { render, cleanup } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Page from './+page.svelte';

// app.css подключает Tailwind — без него утилиты не сгенерируются
// в тестовом окружении, и trusted-клик может промахиваться по мишеням
import '../../../app.css';

import { streaming, startStreaming, requestStreamingStart } from '$lib/stores/streaming.svelte';
import { ageTests } from '$lib/tests';
import { testTitle, testLabel } from '$lib/i18n/task-titles';

// i18n: серверный load материализует title/label из локализуемых функций;
// фикстура в спеке повторяет этот контракт (в тестах локаль ru — baseLocale).
const visibleTests = ageTests.map((t) => ({ ...t, title: testTitle(t.name), label: testLabel(t.name) }));

// ─── Хоистированные моки navigation ───────────────────────────────────

const navMocks = vi.hoisted(() => ({
	goto: vi.fn<(path: string) => Promise<void>>(() => Promise.resolve()),
	resolve: vi.fn<(path: string) => string>((path: string) => path),
	// Страница читает page.url.searchParams (?from=ai) — управляем через
	// реальный URL, как в questionary/page.svelte.test.ts
	pageUrl: new URL('http://localhost/tests')
}));

vi.mock('$app/state', () => ({
	page: { url: navMocks.pageUrl }
}));

// ─── Моки ─────────────────────────────────────────────────────────────

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => navMocks.goto(...(args as [string]))
}));

vi.mock('$app/paths', () => ({
	resolve: (path: string) => navMocks.resolve(path),
	// $app/state (импортится страницей для ?from=ai ссылки) требует
	// именованные экспорты assets/base из paths-модуля — без них
	// named-import падает на загрузке спека
	assets: '',
	base: ''
}));

vi.mock('$app/environment', () => ({
	browser: true
}));

// ─── Фикстуры ─────────────────────────────────────────────────────────

const testsFixture = [
	{
		name: 'stroop',
		title: 'Цвет и смысл',
		path: '/tests/stroop/about',
		img: '/tests/stroop.svg'
	},
	{ name: 'math', title: 'Быстрый счет', path: '/tests/math/about', img: '/tests/math1.svg' },
	{
		name: 'munsterberg',
		title: 'Поиск слов',
		path: '/tests/munsterberg/about',
		img: '/tests/munsterberg1.svg'
	}
];

function makeData(options: { testSessionCounts?: Record<string, number> } = {}) {
	return {
		tests: testsFixture,
		testSessionCounts: options.testSessionCounts ?? {}
	};
}

// ─── Хелперы ──────────────────────────────────────────────────────────

async function mountPage(data: ReturnType<typeof makeData>) {
	const result = await render(Page, { props: { data: data as never } });
	// onMount синхронен, но рендер после него асинхронен — даём кадр
	await new Promise((r) => requestAnimationFrame(() => r(undefined)));
	await new Promise((r) => setTimeout(r, 20));
	return result;
}

// ─── Хуки ─────────────────────────────────────────────────────────────

beforeEach(() => {
	// Сброс in-memory store между тестами через публичный API
	startStreaming([], {});
	navMocks.goto.mockClear();
	navMocks.resolve.mockClear();
	// from=ai не должен протекать между тестами
	navMocks.pageUrl.searchParams.delete('from');
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

// ─── Тесты ────────────────────────────────────────────────────────────

it('показывает каноничные названия тестов в заголовках карточек', async () => {
	await mountPage({ ...makeData(), tests: visibleTests });

	const wordSearch = page.getByRole('link').filter({ hasText: 'Тест Мюнстерберга' });
	await expect
		.element(wordSearch.getByRole('heading', { level: 2 }))
		.toHaveTextContent('Тест Мюнстерберга 2.0');
	await expect
		.element(wordSearch.getByRole('heading', { name: 'Поиск слов', level: 3 }))
		.toBeVisible();

	const swallow = page.getByRole('link').filter({ hasText: 'Ласточка' });
	await expect
		.element(swallow.getByRole('heading', { level: 2 }))
		.toHaveTextContent('Тест "Ласточка" 2.0');
	await expect
		.element(swallow.getByRole('heading', { name: 'Направление', level: 3 }))
		.toBeVisible();

	await expect
		.element(page.getByRole('heading', { name: 'Быстрый счет 2.0', level: 2 }))
		.toBeVisible();
});

describe('/tests page — переход из ИИ (?from=ai)', () => {
	it('при ?from=ai рендерится кнопка «Меню ИИ-влияние», клик ведёт на /ai', async () => {
		navMocks.pageUrl.searchParams.set('from', 'ai');
		const { container } = await mountPage(makeData());

		const aiButton = page.getByRole('button', { name: 'Меню ИИ-влияние' });
		expect(await aiButton.query()).toBeTruthy();

		// untrusted DOM-click по прецеденту questionary/page.svelte.test.ts:
		// кнопка может лежать вне viewport (main justify-center-safe без
		// layout-скролла), обработчик от trusted-клика не отличается
		const btn = [...container.querySelectorAll('button')].find((b) =>
			b.textContent?.includes('Меню ИИ-влияние')
		);
		btn?.click();
		await new Promise((r) => setTimeout(r, 25));

		// Button с goto-prop вызывает goto(resolve(path), { invalidateAll: false })
		expect(navMocks.goto).toHaveBeenCalledTimes(1);
		expect(navMocks.goto.mock.calls[0]?.[0]).toBe('/ai');
	});

	it('без ?from=ai кнопка «Меню ИИ-влияние» отсутствует', async () => {
		await mountPage(makeData());

		expect(await page.getByRole('button', { name: 'Меню ИИ-влияние' }).query()).toBeFalsy();
	});
});

describe('/tests page — from=ai прокидывается в карточки тестов', () => {
	it('при ?from=ai карточки (a.card) ведут на about?from=ai', async () => {
		navMocks.pageUrl.searchParams.set('from', 'ai');
		const { container } = await mountPage(makeData());

		// Сетка тестов (ExerciseCard); отдельно RecommendationCard тоже
		// рендерит a.card (goto /tests) — его исключаем скоупом .grid
		const cards = container.querySelectorAll('.grid a.card');
		expect(cards.length).toBeGreaterThan(0);
		for (const card of cards) {
			expect(card.getAttribute('href')).toContain('from=ai');
		}
	});

	it('без query карточки не содержат from=ai', async () => {
		const { container } = await mountPage(makeData());

		const cards = container.querySelectorAll('.grid a.card');
		expect(cards.length).toBeGreaterThan(0);
		for (const card of cards) {
			expect(card.getAttribute('href')).not.toContain('from=ai');
		}
	});
});

describe('/tests page — streaming store wiring', () => {
	it('из меню ИИ запускает серию 2.0 с меткой from=ai', async () => {
		navMocks.pageUrl.searchParams.set('from', 'ai');
		const data = { ...makeData({ testSessionCounts: { stroop: 1 } }), tests: visibleTests };
		const { container } = await mountPage(data);
		const link = container.querySelector('a.card');
		expect(link).toBeTruthy();
		link!.dispatchEvent(new MouseEvent('click', { cancelable: true, bubbles: true }));

		expect(navMocks.goto).toHaveBeenCalledExactlyOnceWith('/tests/math2/about?from=ai');
	});

	it('возобновляет старую очередь на маршруте 2.0 с меткой ИИ', async () => {
		navMocks.pageUrl.searchParams.set('from', 'ai');
		startStreaming(testsFixture, {});
		await mountPage({ ...makeData(), tests: visibleTests });

		expect(navMocks.goto).toHaveBeenCalledExactlyOnceWith('/tests/stroop2/about?from=ai');
	});

	it('клик по карточке запуска строит очередь в store и переходит к первому непройденному тесту', async () => {
		const data = makeData({ testSessionCounts: { stroop: 1 } }); // stroop пройден → очередь из math и munsterberg
		const { container } = await mountPage(data);

		// Trusted userEvent.click промахивался по adaptive-раскладке
		// RecommendationCard в headless Chromium; trusted click + Enter
		// покрыты RecommendationCard.svelte.test.ts. Здесь — page-level wiring.
		const link = container.querySelector('a.card');
		expect(link).toBeTruthy();
		const event = new MouseEvent('click', { cancelable: true, bubbles: true });
		link!.dispatchEvent(event);

		// Очередь построена в store: непройденные по порядку реестра
		expect(streaming.queue.map((item) => item.name)).toEqual(['math', 'munsterberg']);

		// Переход к первому непройденному
		expect(navMocks.goto).toHaveBeenCalledTimes(1);
		expect(navMocks.goto).toHaveBeenCalledWith('/tests/math/about');
	});

	it('заход на страницу с живой очередью в store сразу уходит к первому тесту очереди', async () => {
		startStreaming(testsFixture, { stroop: 0 }); // живая очередь: stroop, math, munsterberg
		const data = makeData({ testSessionCounts: { stroop: 0 } });
		await mountPage(data);

		expect(navMocks.goto).toHaveBeenCalledTimes(1);
		expect(navMocks.goto).toHaveBeenCalledWith('/tests/stroop/about');
	});

	it('регрессия: все counts ≥1 + живая очередь из всех тестов → goto первого, без ухода на /home', async () => {
		// Раньше localforage-флаг сбрасывался и страница уходила на /home
		startStreaming(testsFixture, {}); // очередь из всех тестов (режим повтора серии)
		const data = makeData({
			testSessionCounts: { stroop: 1, math: 2, munsterberg: 1 }
		});
		await mountPage(data);

		expect(navMocks.goto).toHaveBeenCalledTimes(1);
		expect(navMocks.goto).toHaveBeenCalledWith('/tests/stroop/about');
		const gotoArgs = navMocks.goto.mock.calls.map((call) => call[0]);
		expect(gotoArgs).not.toContain('/home');
	});

	it('pendingStart=true (после home-кнопки) материализует очередь из data и уходит к первому', async () => {
		requestStreamingStart();
		const data = makeData({ testSessionCounts: { stroop: 1 } }); // первый непройденный — math
		await mountPage(data);

		expect(streaming.pendingStart).toBe(false);
		expect(streaming.queue.map((item) => item.name)).toEqual(['math', 'munsterberg']);
		expect(navMocks.goto).toHaveBeenCalledTimes(1);
		expect(navMocks.goto).toHaveBeenCalledWith('/tests/math/about');
	});

	it('пустая очередь без pendingStart — обычная сетка без goto', async () => {
		const data = makeData();
		const { container } = await mountPage(data);

		expect(navMocks.goto).not.toHaveBeenCalled();
		// Сетка тестов отрендерена
		const cards = container.querySelectorAll('a.card');
		expect(cards.length).toBeGreaterThan(0);
		expect(container.textContent).toContain('Цвет и смысл');
	});
});
