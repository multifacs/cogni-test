import Chart from 'chart.js/auto';
import { render, cleanup } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import localforage from 'localforage';
import Page from './+page.svelte';

// app.css подключает Tailwind — без него утилиты не сгенерируются
// в тестовом окружении, и trusted-клик может промахиваться по мишеням
import '../../../app.css';

import { streaming } from '$lib/stores/streaming.svelte';

// ─── Хоистированные моки ──────────────────────────────────────────────

const navMocks = vi.hoisted(() => ({
	goto: vi.fn<(path: string) => Promise<void>>(() => Promise.resolve()),
	resolve: vi.fn<(path: string) => string>((path: string) => path)
}));

// ─── Моки ─────────────────────────────────────────────────────────────

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => navMocks.goto(...(args as [string]))
}));

vi.mock('$app/paths', () => ({
	resolve: (path: string) => navMocks.resolve(path)
}));

vi.mock('$app/environment', () => ({
	browser: true
}));

// ─── Фикстуры ─────────────────────────────────────────────────────────

function makeData(
	options: {
		hasData?: boolean;
		hasUnfinishedTests?: boolean;
		loggedInAdmin?: string;
		predictedAge?: number | null;
	} = {}
) {
	return {
		cognitiveSkills: [
			{ skill: 'memory', score: options.hasData === false ? null : 30, updatedAt: null },
			{ skill: 'attention', score: null, updatedAt: null }
		],
		hasUnfinishedTests: options.hasUnfinishedTests ?? false,
		loggedInAdmin: options.loggedInAdmin,
		isDevMode: false,
		predictedAge: options.predictedAge ?? null
	};
}

// ─── Хелперы ──────────────────────────────────────────────────────────

async function mountPage(data: ReturnType<typeof makeData>) {
	const result = await render(Page, { props: { data: data as never } });
	// onMount с await localforage... выполняется асинхронно;
	// даём достаточно времени на отработку микрозадач и рендер
	await new Promise((r) => requestAnimationFrame(() => r(undefined)));
	await new Promise((r) => setTimeout(r, 80));
	return result;
}

// ─── Хуки ─────────────────────────────────────────────────────────────

beforeEach(async () => {
	await localforage.clear();
	streaming.pendingStart = false; // сброс in-memory store между тестами
	navMocks.goto.mockClear();
	navMocks.resolve.mockClear();
});

afterEach(async () => {
	cleanup();
	vi.clearAllMocks();
	await localforage.clear();
});

// ─── Тесты ────────────────────────────────────────────────────────────

it('не показывает ссылку на ИИ вне DEV', async () => {
	await mountPage(makeData());
	await expect.element(page.getByRole('link', { name: 'ИИ-влияние' })).not.toBeInTheDocument();
});

describe('/home page — cognitive skills', () => {
	it('renders a skill on the absolute 0–100 scale and marks missing measurements', async () => {
		await mountPage(makeData());
		const chart = page.getByRole('region', { name: 'Когнитивные навыки' });
		const figure = chart.getByRole('img', {
			name: 'Лепестковая диаграмма когнитивных навыков'
		});
		await expect.element(figure).toBeVisible();
		expect(
			Chart.getChart(figure.element().querySelector('canvas')!)?.data.datasets[0].data
		).toEqual([30, null]);
		expect(chart.element().querySelector('details')).toBeNull();
		expect(chart.element().textContent).toContain('Нет замера');
		await expect
			.element(chart.getByRole('link', { name: 'Подробнее в профиле' }))
			.toHaveAttribute('href', '/profile');
	});

	it('shows an empty state when there are no measurements', async () => {
		const { container } = await mountPage(makeData({ hasData: false }));
		const summary = page.getByText(
			'Оценки появятся после первого замера в ежедневной тренировке.'
		);
		const profileLink = page.getByRole('link', { name: 'Подробнее в профиле' });
		await expect.element(summary).toBeVisible();
		expect(summary.element().getBoundingClientRect().top).toBeGreaterThan(
			profileLink.element().getBoundingClientRect().bottom
		);
		expect(container.querySelector('[role="meter"]')).toBeNull();
	});

	it('centers desktop cards when they fit and stretches the empty skills card', async () => {
		const { innerWidth, innerHeight } = window;
		try {
			await page.viewport(1280, 900);
			const { container } = await mountPage(makeData({ hasData: false }));
			const main = container.querySelector('main')!;
			main.style.height = '850px';
			main.style.overflowY = 'auto';

			const cards = Array.from(main.children, (element) => element.getBoundingClientRect());
			const bounds = main.getBoundingClientRect();
			expect(cards[0].top - bounds.top).toBeGreaterThan(0);
			expect(cards[0].top - bounds.top).toBeCloseTo(bounds.bottom - cards.at(-1)!.bottom);

			const skills = page.getByRole('region', { name: 'Когнитивные навыки' }).element();
			expect(skills.getBoundingClientRect().bottom).toBeCloseTo(
				container.querySelector('.age-slot')!.getBoundingClientRect().bottom
			);

			main.style.height = '100px';
			expect(main.firstElementChild!.getBoundingClientRect().top).toBeCloseTo(
				main.getBoundingClientRect().top
			);
			expect(main.scrollHeight).toBeGreaterThan(main.clientHeight);
		} finally {
			await page.viewport(innerWidth, innerHeight);
		}
	});

	it('displays a measured zero as a score', async () => {
		const data = makeData();
		data.cognitiveSkills[0].score = 0;
		await mountPage(data);
		const figure = page.getByRole('img', { name: 'Лепестковая диаграмма когнитивных навыков' });
		await expect.element(figure).toBeVisible();
		expect(
			Chart.getChart(figure.element().querySelector('canvas')!)?.data.datasets[0].data
		).toEqual([0, null]);
	});
	it('opens the daily training explanation from the question mark', async () => {
		await mountPage(makeData());
		const icon = page.getByRole('button', {
			name: 'Как тренировка влияет на когнитивные навыки'
		});
		const button = icon.element();
		button.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
		await expect
			.element(page.getByRole('tooltip'))
			.toHaveTextContent(
				'Зачтённые результаты ежедневной тренировки обновляют диаграмму когнитивных навыков.'
			);
	});

	it('shows undiagnosed branch when hasUnfinishedTests and not admin', async () => {
		const data = makeData({ hasUnfinishedTests: true, loggedInAdmin: undefined });
		const { container } = await mountPage(data);

		expect(container.textContent).toContain('Пройдите начальную диагностику');
	});

	it('клик «Пройти диагностику» ставит streaming.pendingStart и уходит на /tests', async () => {
		const data = makeData({ hasUnfinishedTests: true, loggedInAdmin: undefined });
		await mountPage(data);

		expect(streaming.pendingStart).toBe(false);

		await page.getByRole('button', { name: 'Пройти диагностику' }).click();

		expect(streaming.pendingStart).toBe(true);
		expect(navMocks.goto).toHaveBeenCalledTimes(1);
		expect(navMocks.goto).toHaveBeenCalledWith('/tests');
	});
});
