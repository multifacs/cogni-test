import { trainerTestSlug } from '$lib/cognitive/versions';
import type { SkillMetric } from '$lib/types';
import type { Component } from 'svelte';
import type { TestType } from './types';

export type TestData = {
	name: string;
	path: string;
	img: string;
	hidden?: boolean;
	admin_metrics?: SkillMetric[];
	user_metrics?: SkillMetric[];
};

// i18n: заголовки/подзаголовки тестов — в src/lib/i18n/task-titles.ts
// (testTitle/testLabel), не в литералах реестра (spread в testRegistry
// вычислил бы локаль один раз на module init и заморозил её).

export const tests: TestData[] = [
	{
		name: 'stroop',
		path: '/tests/stroop/about',
		img: '/tests/stroop.svg',
		admin_metrics: ['executive_function', 'attention', 'thinking'],
		user_metrics: ['executive_function']
	},
	{
		name: 'math',
		path: '/tests/math/about',
		img: '/tests/math.svg',
		admin_metrics: ['attention', 'thinking', 'reaction_speed'],
		user_metrics: ['reaction_speed']
	},
	{
		name: 'munsterberg',
		path: '/tests/munsterberg/about',
		img: '/tests/munsterberg.svg',
		admin_metrics: ['attention', 'verbal_function'],
		user_metrics: ['attention']
	},
	{
		name: 'campimetry',
		path: '/tests/campimetry/about',
		img: '/tests/campimetry.svg',
		admin_metrics: ['attention', 'color_perception'],
		user_metrics: ['color_perception']
	},
	{
		name: 'memory',
		path: '/tests/memory/about',
		img: '/tests/memory.svg',
		admin_metrics: [
			'attention',
			'reaction_speed',
			'verbal_function',
			'short_memory',
			'working_memory'
		],
		user_metrics: ['memory']
	},
	{
		name: 'swallow',
		path: '/tests/swallow/about',
		img: '/tests/swallow1.svg',
		admin_metrics: ['executive_function', 'spacial_perception', 'working_memory'],
		user_metrics: ['spacial_perception']
	},
	{
		name: 'numericStroop',
		hidden: true,
		path: '/tests/numericStroop/about',
		img: '/tests/numeric-stroop1.svg',
		admin_metrics: ['executive_function', 'attention'],
		user_metrics: ['executive_function']
	}
];

export const TEST_ORDER: TestType[] = tests.map((t) => t.name as TestType);

// Компонент с произвольными пропсами: страницы передают gameEnd/sendResults/data. Контракт завершения: gameEnd() переключает страницу в локальный финальный UI без навигации; sendResults(results) — асинхронный оркестратор, страница сохраняет результат и навигирует ТОЛЬКО после подтверждения сервера (или offline-enqueue). Игровой компонент не должен полагаться на навигацию после gameEnd().
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyComponent = Component<any>;

type TestLoader = {
	about: () => Promise<{ default: AnyComponent }>;
	playground: () => Promise<{ default: AnyComponent }>;
	resultsChart?: () => Promise<{ default: AnyComponent }>;
};

const testLoaders: Record<string, TestLoader> = {
	stroop: {
		about: () => import('./stroop/About.svelte'),
		playground: () => import('./stroop/Playground.svelte'),
		resultsChart: () => import('./stroop/ResultsChart.svelte')
	},
	math: {
		about: () => import('./math/About.svelte'),
		playground: () => import('./math/Playground.svelte'),
		resultsChart: () => import('./math/ResultsChart.svelte')
	},
	munsterberg: {
		about: () => import('./munsterberg/About.svelte'),
		playground: () => import('./munsterberg/Playground.svelte'),
		resultsChart: () => import('./munsterberg/ResultsChart.svelte')
	},
	campimetry: {
		about: () => import('./campimetry/About.svelte'),
		playground: () => import('./campimetry/Playground.svelte'),
		resultsChart: () => import('./campimetry/ResultsChart.svelte')
	},
	memory: {
		about: () => import('./memory/About.svelte'),
		playground: () => import('./memory/Playground.svelte'),
		resultsChart: () => import('./memory/ResultsChart.svelte')
	},
	swallow: {
		about: () => import('./swallow/About.svelte'),
		playground: () => import('./swallow/Playground.svelte'),
		resultsChart: () => import('./swallow/ResultsChart.svelte')
	},
	numericStroop: {
		about: () => import('./numeric-stroop/About.svelte'),
		playground: () => import('./numeric-stroop/Playground.svelte'),
		resultsChart: () => import('./numeric-stroop/ResultsChart.svelte')
	}
};

export const testRegistry: Record<string, TestData & TestLoader> = Object.fromEntries(
	tests.map((t) => [t.name, { ...t, ...testLoaders[t.name] }])
);

/**
 * GTO test order — includes all tests in the GTO battery,
 * even those that live under /exercises/ (e.g. ravenMatrices).
 * Maps each test type to its playground route prefix.
 */
export const GTO_TEST_ORDER = [
	{ type: 'stroop', route: `/exercises/${trainerTestSlug('stroop')}` },
	{ type: 'math', route: `/exercises/${trainerTestSlug('math')}` },
	{ type: 'munsterberg', route: `/exercises/${trainerTestSlug('munsterberg')}` },
	{ type: 'campimetry', route: `/exercises/${trainerTestSlug('campimetry')}` },
	{ type: 'memory', route: `/exercises/${trainerTestSlug('memory')}` },
	{ type: 'swallow', route: `/exercises/${trainerTestSlug('swallow')}` },
	{ type: 'ravenMatrices', route: '/exercises/raven-matrices' }
] as const;

export const ageTests: TestData[] = GTO_TEST_ORDER.map(({ type }) => {
	const test = tests.find((entry) => entry.name === type);
	return {
		...test,
		name: type,
		path: `/tests/v2/${type}/about`,
		img: test?.img ?? '/exercises/raven-matrices.svg'
	};
});

/**
 * Given a test type from the GTO battery, return the about page URL
 * with the gtoSessionId param appended.
 */
export function gtoTestAboutUrl(testType: string, index: number, gtoSessionId: string): string {
	const entry = GTO_TEST_ORDER[index] ?? GTO_TEST_ORDER.find((e) => e.type === testType);
	if (!entry) return '/gto';
	return `${entry.route}/about?gtoSessionId=${gtoSessionId}`;
}
