import catalog from '$lib/cognitive/catalog.json';
import { isSearchType } from '$lib/cognitive/search';
import { isChoiceType } from '$lib/cognitive/choice';
import { isStreamType } from '$lib/cognitive/stream';
import type { SkillMetric } from '$lib/types';
import type { Component } from 'svelte';
import type { TestType } from './types';

export type TestData = {
	name: string;
	primarySkill?: SkillMetric;
	title: string;
	path: string;
	label?: string;
	img: string;
	hidden?: boolean;
	admin_metrics?: SkillMetric[];
	user_metrics?: SkillMetric[];
};

export const tests: TestData[] = [
	{
		name: 'stroop',
		title: 'Цвет и смысл',
		path: '/tests/stroop/about',
		label: 'Тест Струпа',
		img: '/tests/stroop.svg',
		admin_metrics: ['executive_function', 'attention', 'thinking'],
		user_metrics: ['executive_function']
	},
	{
		name: 'math',
		title: 'Быстрый счет',
		path: '/tests/math/about',
		img: '/tests/math.svg',
		label: '\u00A0',
		admin_metrics: ['attention', 'thinking', 'reaction_speed'],
		user_metrics: ['reaction_speed']
	},
	{
		name: 'munsterberg',
		title: 'Поиск слов',
		path: '/tests/munsterberg/about',
		label: 'Тест Мюнстерберга',
		img: '/tests/munsterberg.svg',
		admin_metrics: ['attention', 'verbal_function'],
		user_metrics: ['attention']
	},
	{
		name: 'campimetry',
		title: 'Скрытая фигура',
		path: '/tests/campimetry/about',
		label: 'Кампиметрия',
		img: '/tests/campimetry.svg',
		admin_metrics: ['attention', 'color_perception'],
		user_metrics: ['color_perception']
	},
	{
		name: 'memory',
		title: 'Слова и повторы',
		path: '/tests/memory/about',
		label: '\u00A0',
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
		title: 'Полет птицы',
		path: '/tests/swallow/about',
		label: 'Тест "Ласточка"',
		img: '/tests/swallow1.svg',
		admin_metrics: ['executive_function', 'spacial_perception', 'working_memory'],
		user_metrics: ['spacial_perception']
	},
	{
		name: 'numericStroop',
		title: 'Число и размер',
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
export const GTO_TEST_ORDER: { type: string; route: string }[] = [
	{ type: 'stroop', route: '/tests/stroop' },
	{ type: 'math', route: '/tests/math' },
	{ type: 'munsterberg', route: '/tests/munsterberg' },
	{ type: 'campimetry', route: '/tests/campimetry' },
	{ type: 'memory', route: '/tests/memory' },
	{ type: 'swallow', route: '/tests/swallow' },
	{ type: 'ravenMatrices', route: '/exercises/raven-matrices' }
];

/**
 * Given a test type from the GTO battery, return the about page URL
 * with the gtoSessionId param appended.
 */
export function gtoTestAboutUrl(testType: string, index: number, gtoSessionId: string): string {
	const entry = GTO_TEST_ORDER[index] ?? GTO_TEST_ORDER.find((e) => e.type === testType);
	if (!entry) return '/gto';
	return `${entry.route}/about?gtoSessionId=${gtoSessionId}`;
}

for (const item of tests) {
	if (isStreamType(item.name))
		testRegistry[item.name].playground = () => import('$lib/cognitive/StreamPlayground.svelte');
}

for (const item of tests) {
	if (isSearchType(item.name))
		testRegistry[item.name].playground = () => import('$lib/cognitive/SearchPlayground.svelte');
	if (isChoiceType(item.name))
		testRegistry[item.name].playground = () => import('$lib/cognitive/ChoicePlayground.svelte');
}

testRegistry.campimetry.playground = () => import('$lib/cognitive/NativeTestPlayground.svelte');

for (const item of tests) {
	const task = catalog.tasks.find((t) => t.id === item.name && t.section === 'tests');
	if (task) {
		item.primarySkill = task.primarySkill as SkillMetric;
	}
}
