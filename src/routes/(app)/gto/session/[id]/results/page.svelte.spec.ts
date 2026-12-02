import { render, cleanup } from 'vitest-browser-svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Page from './+page.svelte';
import type { PageProps } from './$types';

// app.css подключает Tailwind — без него утилиты не сгенерируются
// в тестовом окружении, и trusted-клик может промахиваться по мишеням
// (см. AGENTS.md: campimetry click-through)
import '../../../../../../app.css';

// ─── Хоистированные моки ──────────────────────────────────────────────

const navMocks = vi.hoisted(() => ({
	goto: vi.fn<(url?: string | URL) => Promise<void>>(() => Promise.resolve()),
	resolve: vi.fn<(path: string) => string>((path: string) => path)
}));

const certMocks = vi.hoisted(() => ({
	downloadCertificatePdf: vi.fn<() => Promise<void>>(() => Promise.resolve())
}));

// ─── Моки ─────────────────────────────────────────────────────────────

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => navMocks.goto(...(args as [(string | URL)?]))
}));

vi.mock('$app/paths', () => ({
	resolve: (path: string) => navMocks.resolve(path)
}));

vi.mock('$lib/certificate/generate', () => ({
	downloadCertificatePdf: () => certMocks.downloadCertificatePdf()
}));

// ─── Фикстуры ─────────────────────────────────────────────────────────

function makeMetrics(): PageProps['data']['metrics'] {
	return {
		participantId: 'p1',
		userId: 'u1',
		firstname: 'Дмитрий',
		lastname: 'Иванов',
		email: null,
		sex: 'male',
		age: 20,
		missingSurveyFields: [] as string[],
		stroop: {
			stage1: { meanTime: 1500, stdDevTime: 200, accuracy: 0.9 },
			stage2: { meanTime: 1700, stdDevTime: 300, accuracy: 0.8 },
			stage3: { meanTime: 2000, stdDevTime: 400, accuracy: 0.7 }
		},
		math: { meanTime: 3100, stdDevTime: 500, accuracy: 0.85 },
		munsterberg: { meanTime: 2000, stdDevTime: 500, fractionGuessed: 0.6, totalWordsHidden: 20 },
		campimetry: {
			stage1: { meanTime: 800, stdDevTime: 100, meanDelta: 0.05 },
			stage2: { meanTime: 900, stdDevTime: 100, meanDelta: 0.07 },
			stage2Breakdown: { underPress: 1, exact: 2, overPress: 3 }
		},
		memory: { meanTime: 4200, stdDevTime: 600, accuracy: 0.75 },
		swallow: { meanTime: 30000, stdDevTime: 1000, accuracy: 0.9, totalTime: 60000 },
		raven: {
			totalQuestions: 12,
			correctCount: 8,
			accuracy: 0.66,
			averageResponseTimeMs: 5000,
			byDifficulty: {
				level1: { correct: 3, total: 4, accuracy: 0.75 },
				level2: { correct: 3, total: 4, accuracy: 0.75 },
				level3: { correct: 2, total: 4, accuracy: 0.5 }
			},
			byTaskClass: {} as Record<string, { correct: number; total: number; label: string }>
		},
		editableMetrics: {
			id: null,
			balanceTest: '45-60',
			mazeQ1: 1,
			mazeQ2: 1,
			mazeQ3: 0,
			mazeVRNumber: null,
			mazeVRFileName: null,
			buttonTestNumber: 5,
			buttonTestFileName: null,
			logic: 1,
			wordSetNumber: 7,
			verdict: 'СЕРЕБРО'
		},
		wordScore: 4,
		submittedWords: ['кот', 'дом']
	};
}

function makeData(status: PageProps['data']['session']['status']): PageProps['data'] {
	return {
		session: {
			id: 'gto-1',
			name: 'Сессия ГТО',
			type: 'standard',
			status,
			createdAt: '2026-09-01 10:00:00',
			participants: []
		},
		user: {
			id: 'u1',
			firstname: 'Дмитрий',
			lastname: 'Ив',
			birthday: new Date('2000-01-01'),
			sex: 'male'
		},
		profileSurvey: { userId: 'u1', gtoId: '0006' },
		undiagnosed: false,
		allowedPaths: ['/gto'],
		isDevMode: false,
		metrics: makeMetrics(),
		gtoId: '0006'
	};
}

// ─── Хелперы ──────────────────────────────────────────────────────────

function findButtonByText(container: HTMLElement, text: string): HTMLButtonElement | undefined {
	return [...container.querySelectorAll('button')].find((b) => b.textContent?.includes(text)) as
		HTMLButtonElement | undefined;
}

async function flushUpdate(): Promise<void> {
	await new Promise((r) => requestAnimationFrame(() => r(undefined)));
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

// ─── Тесты ────────────────────────────────────────────────────────────

describe('/gto/session/[id]/results — вкладки', () => {
	it('по умолчанию открыта вкладка «Результаты»', async () => {
		const { container } = await render(Page, {
			props: { data: makeData('completed'), params: { id: 'gto-1' }, form: null }
		});

		const tabs = [...container.querySelectorAll('[role="tab"]')];
		expect(tabs.map((t) => t.textContent?.trim())).toEqual(['Результаты', 'Сертификат']);
		expect(tabs[0].getAttribute('aria-selected')).toBe('true');
		expect(tabs[1].getAttribute('aria-selected')).toBe('false');
		expect(container.textContent).toContain('Последовательность слов');
		const arithmetic = [...container.querySelectorAll('article')].find((card) =>
			card.textContent?.includes('Арифметика')
		);
		expect([...arithmetic!.querySelectorAll('dd')].map((value) => value.textContent)).toEqual([
			'3,1 с',
			'0,5 с'
		]);
		expect(container.textContent).toContain('Струп');
	});

	it('вкладка «Сертификат» появляется только для завершённой сессии', async () => {
		const { container } = await render(Page, {
			props: { data: makeData('active'), params: { id: 'gto-1' }, form: null }
		});

		expect(findButtonByText(container, 'Результаты')).toBeTruthy();
		expect(findButtonByText(container, 'Сертификат')).toBeUndefined();
		expect(container.textContent).not.toContain('Скачать сертификат');
	});
});

describe('/gto/session/[id]/results — сертификат', () => {
	it('показывает предупреждение и блокирует скачивание, пока данные не готовы', async () => {
		const data = makeData('completed');
		data.metrics = {
			...data.metrics,
			editableMetrics: { ...data.metrics.editableMetrics, verdict: null, logic: null }
		};

		const { container } = await render(Page, {
			props: { data, params: { id: 'gto-1' }, form: null }
		});

		const tab = findButtonByText(container, 'Сертификат')!;
		tab.click();
		await flushUpdate();

		expect(container.textContent).toContain('Сертификат ещё готовится');
		expect(container.textContent).toContain('Итоговый вердикт');
		expect(container.textContent).toContain('Логика');
		expect(container.textContent).not.toContain('Скачать сертификат — в разработке');

		const button = findButtonByText(container, 'Скачать сертификат');
		expect(button?.disabled).toBe(true);
		button?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		expect(certMocks.downloadCertificatePdf).not.toHaveBeenCalled();
	});

	it('готовый сертификат скачивается с ID, именем и вердиктом', async () => {
		const { container } = await render(Page, {
			props: { data: makeData('completed'), params: { id: 'gto-1' }, form: null }
		});

		const tab = findButtonByText(container, 'Сертификат')!;
		tab.click();
		await flushUpdate();

		expect(container.textContent).toContain('Статус:');
		expect(container.textContent).toContain('СЕРЕБРО');
		expect(container.textContent).not.toContain('Сертификат ещё готовится');

		const button = findButtonByText(container, 'Скачать сертификат');
		expect(button?.disabled).toBe(false);
		button!.click();

		await vi.waitFor(() => {
			expect(certMocks.downloadCertificatePdf).toHaveBeenCalledTimes(1);
		});
	});
});
