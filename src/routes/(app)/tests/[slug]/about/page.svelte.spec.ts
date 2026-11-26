import { render, cleanup } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startStreaming } from '$lib/stores/streaming.svelte';
import type { TestData } from '$lib/tests';
import Page from './+page.svelte';
import AboutStub from '$lib/testing/game-stub.svelte';

// app.css подключает Tailwind — без него утилиты не сгенерируются
// в тестовом окружении (обязательный импорт browser-спеков проекта)
import '../../../../../app.css';

// ─── Хоистированные моки ──────────────────────────────────────────────

const navMocks = vi.hoisted(() => ({
	goto: vi.fn<(path: string, opts?: { invalidateAll?: boolean }) => Promise<void>>(() =>
		Promise.resolve()
	),
	resolve: vi.fn((path: string) => path),
	url: {
		pathname: '/tests/stroop/about',
		searchParams: new URLSearchParams()
	}
}));

vi.mock('$app/state', () => ({
	page: { url: navMocks.url }
}));

// Button.svelte импортирует goto из $app/navigation — мок обязателен
vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => navMocks.goto(...(args as [string, { invalidateAll?: boolean }]))
}));

vi.mock('$app/paths', () => ({
	resolve: (path: string) => navMocks.resolve(path)
}));

// Реестр тестов заменён стабом: about-страница рендерит `<Component></Component>`
// без пропсов — game-stub подходит как about-контент. Реализация about()
// переключается тестом (resolved / pending) через хоистированный шпион.
const registryMocks = vi.hoisted(() => ({
	about: vi.fn(async () => ({ default: null as unknown }))
}));

vi.mock('$lib/tests', () => ({
	testRegistry: {
		stroop: {
			title: 'Струп',
			about: () => registryMocks.about()
		}
	}
}));

// ─── Хелперы ──────────────────────────────────────────────────────────

/** Даёт $effect и промису about() отработать. */
async function settle(ms = 50) {
	await new Promise((r) => setTimeout(r, ms));
}

// Фикстура streaming-очереди: stroop (текущий) + math (другой)
const STREAM_TESTS: TestData[] = [
	{ name: 'stroop', title: 'Струп', path: '/tests/stroop/about', img: '' },
	{ name: 'math', title: 'Быстрый счет', path: '/tests/math/about', img: '' }
];

async function mountPage(data: Record<string, unknown>) {
	const result = await render(Page, { props: { data } as never });
	await settle();
	return result;
}

// ─── Хуки ─────────────────────────────────────────────────────────────

beforeEach(() => {
	// streaming-store — module-level $state: сброс между кейсами обязателен,
	// иначе очередь утекает в следующий тест
	startStreaming([], {});
	navMocks.url.searchParams = new URLSearchParams();
	registryMocks.about.mockReset();
	registryMocks.about.mockImplementation(async () => ({ default: AboutStub }));
});

afterEach(() => {
	cleanup();
	navMocks.goto.mockClear();
	navMocks.resolve.mockClear();
	registryMocks.about.mockClear();
});

// ─── Тесты ────────────────────────────────────────────────────────────

describe('tests about — Назад ведёт на /home в потоковом режиме', () => {
	it('(a) resolved-ветка: очередь непуста → «Назад» активна и ведёт на /home; пустая — ведёт на /tests', async () => {
		startStreaming(STREAM_TESTS, {});
		await mountPage({ slug: 'stroop' });

		// about() уже разрешился → resolved-ветка (Component загружен)
		await expect
			.element(page.getByRole('heading', { name: 'Цвет и смысл', exact: true }))
			.toBeVisible();
		const back = page.getByRole('button', { name: 'Назад' });
		await expect.element(back).toBeEnabled();
		await back.click();

		// Button зовёт gotoSvelte(resolvePathname(goto), { invalidateAll })
		expect(navMocks.goto).toHaveBeenCalledWith('/home', { invalidateAll: false });

		// пере-маунт с пустой очередью (не-GTO resolved-ветка → /tests)
		cleanup();
		startStreaming([], {});
		await mountPage({ slug: 'stroop' });

		await expect
			.element(page.getByRole('heading', { name: 'Цвет и смысл', exact: true }))
			.toBeVisible();
		const backIdle = page.getByRole('button', { name: 'Назад' });
		await expect.element(backIdle).toBeEnabled();
		await backIdle.click();

		expect(navMocks.goto).toHaveBeenCalledWith('/tests', { invalidateAll: false });
	});

	it('(b) pending-ветка (Spinner): очередь непуста → «Назад» активна, клик ведёт на /home', async () => {
		startStreaming(STREAM_TESTS, {});
		// about() никогда не разрешается — страница остаётся в loading-ветке
		registryMocks.about.mockImplementation(() => new Promise(() => {}));

		await mountPage({ slug: 'stroop' });

		await expect.element(page.getByText('Загрузка теста stroop...')).toBeVisible();
		const back = page.getByRole('button', { name: 'Назад' });
		await expect.element(back).toBeEnabled();
		await back.click();

		expect(navMocks.goto).toHaveBeenCalledTimes(1);
		expect(navMocks.goto).toHaveBeenCalledWith('/home', { invalidateAll: false });
	});

	it('(c) GTO: очередь непуста + gtoSessionId → «Назад» активна, клик ведёт на /gto', async () => {
		startStreaming(STREAM_TESTS, {});
		navMocks.url.searchParams = new URLSearchParams('gtoSessionId=42');

		await mountPage({ slug: 'stroop' });

		await expect
			.element(page.getByRole('heading', { name: 'Цвет и смысл', exact: true }))
			.toBeVisible();
		const back = page.getByRole('button', { name: 'Назад' });
		await expect.element(back).toBeEnabled();
		await back.click();

		// GTO не использует стрим — обычная цель /gto
		expect(navMocks.goto).toHaveBeenCalledTimes(1);
		expect(navMocks.goto).toHaveBeenCalledWith('/gto', { invalidateAll: false });
	});
});

describe('tests about — from=ai прокидывается в навигацию', () => {
	it('?from=ai: «Назад» ведёт на /tests?from=ai, «Начать» — на playground?from=ai', async () => {
		navMocks.url.searchParams = new URLSearchParams('from=ai');
		await mountPage({ slug: 'stroop' });

		await expect
			.element(page.getByRole('heading', { name: 'Цвет и смысл', exact: true }))
			.toBeVisible();

		const back = page.getByRole('button', { name: 'Назад' });
		await back.click();
		expect(navMocks.goto).toHaveBeenCalledWith('/tests?from=ai', { invalidateAll: false });

		const start = page.getByRole('button', { name: 'Начать' });
		await start.click();
		expect(navMocks.goto).toHaveBeenCalledWith('/tests/stroop/playground?from=ai', {
			invalidateAll: false
		});
	});

	it('?from=ai + gtoSessionId: «Начать» сохраняет оба query-параметра', async () => {
		navMocks.url.searchParams = new URLSearchParams('gtoSessionId=42&from=ai');
		await mountPage({ slug: 'stroop' });

		await expect
			.element(page.getByRole('heading', { name: 'Цвет и смысл', exact: true }))
			.toBeVisible();

		await page.getByRole('button', { name: 'Начать' }).click();
		expect(navMocks.goto).toHaveBeenCalledWith(
			'/tests/stroop/playground?gtoSessionId=42&from=ai',
			{
				invalidateAll: false
			}
		);
	});
});

describe('tests about — StreamingBadge удалён со страницы', () => {
	it('(a) resolved-ветка + очередь непуста: бейджа нет', async () => {
		startStreaming(STREAM_TESTS, {});
		await mountPage({ slug: 'stroop' });

		await expect
			.element(page.getByRole('heading', { name: 'Цвет и смысл', exact: true }))
			.toBeVisible();
		await expect.element(page.getByText('Потоковое прохождение')).not.toBeInTheDocument();
	});

	it('(b) pending-ветка (Spinner) + очередь непуста: бейджа нет', async () => {
		startStreaming(STREAM_TESTS, {});
		// about() никогда не разрешается — страница остаётся в loading-ветке
		registryMocks.about.mockImplementation(() => new Promise(() => {}));

		await mountPage({ slug: 'stroop' });

		await expect.element(page.getByText('Загрузка теста stroop...')).toBeVisible();
		await expect.element(page.getByText('Потоковое прохождение')).not.toBeInTheDocument();
	});
});
