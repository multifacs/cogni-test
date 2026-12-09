import { render, cleanup } from 'vitest-browser-svelte';
import { createRawSnippet, getContext, mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AppLayout from './+layout.svelte';
import HomePage from './home/+page.svelte';
import ScrollCue from '$lib/components/ui/ScrollCue.svelte';
import type { LayoutData } from './$types';
import type { DevAction } from '$lib/types/header-action';
import { page, userEvent } from 'vitest/browser';

// app.css подключает Tailwind — без него утилиты layout'а
// не сгенерируются в тестовом окружении
import '../../app.css';

// ─── Моки SvelteKit-окружения ─────────────────────────────────────────

// vi.hoisted: vi.mock поднимается в начало файла, обычные top-level
// переменные внутри фабрики будут undefined
const mocks = vi.hoisted(() => ({
	// isAiFlowUrl(page.url) в layout читает searchParams.get('from') —
	// без searchParams мок падает с TypeError. URLSearchParams реалистичнее
	// get: () => null: покрывает и .get, и .set в тестах AI-потока.
	url: { pathname: '/', searchParams: new URLSearchParams() }
}));

vi.mock('$app/state', () => ({
	page: { url: mocks.url }
}));

vi.mock('$app/paths', () => ({
	resolve: (path: string) => path,
	assets: '',
	base: ''
}));

// push-подписка в тесте не нужна — избегаем реального pushService
vi.mock('$lib/utils/push', () => ({
	isSubscribed: async () => true
}));

vi.mock('$lib/pushService', () => ({
	pushService: null
}));

// ─── Хелперы ──────────────────────────────────────────────────────────

const children = createRawSnippet(() => ({
	render: () => '<p data-testid="page-content">Контент страницы</p>'
}));

// минимальные данные LayoutData: layout использует только undiagnosed
// и allowedPaths (для NavBar); user/profileSurvey кладутся в сторы
const layoutData = {
	user: undefined,
	profileSurvey: undefined,
	undiagnosed: false,
	allowedPaths: []
} as unknown as LayoutData;

async function mountLayout(pathname: string, search?: string) {
	mocks.url.pathname = pathname;
	// Свежие searchParams на каждый маунт: без сброса from=ai протекал бы
	// в следующие тесты (vi.clearAllMocks не трогает URLSearchParams)
	mocks.url.searchParams = new URLSearchParams(search);
	return await render(AppLayout, {
		props: { data: layoutData, children }
	});
}

function getNavSlot(container: HTMLElement): HTMLElement {
	const slot = container.querySelector('.nav-slot') as HTMLElement | null;
	if (!slot) throw new Error('.nav-slot not rendered');
	return slot;
}

function getDevActionButton(container: HTMLElement): HTMLButtonElement {
	const btn = container.querySelector('header .banner .dev-action') as HTMLButtonElement | null;
	if (!btn) throw new Error('.dev-action button not rendered');
	return btn;
}

// ─── Контекст headerText (devAction) ───────────────────────────────────

type HeaderContext = {
	value: string;
	devAction: DevAction;
};

// Probe-сниппет: createRawSnippet вызывает fn в момент @render внутри
// шаблона AppLayout — эффект восстанавливает component_context, поэтому
// getContext здесь видит контекст layout'а (как реальный child-компонент).
let headerCtx: HeaderContext | undefined;

const probingChildren = createRawSnippet(() => {
	headerCtx = getContext<HeaderContext>('headerText');
	return { render: () => '<p data-testid="page-content">Контент страницы</p>' };
});

async function mountLayoutWithProbe(pathname: string) {
	headerCtx = undefined;
	mocks.url.pathname = pathname;
	return await render(AppLayout, {
		props: { data: layoutData, children: probingChildren }
	});
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

it('показывает ссылку на ИИ справа снизу на десктопе и слева над навбаром на телефоне', async () => {
	const { innerWidth, innerHeight } = window;
	const home = createRawSnippet(() => ({
		render: () => '<div style="display: contents"></div>',
		setup(target) {
			const instance = mount(HomePage, {
				target,
				props: {
					data: {
						...layoutData,
						isDevMode: true,
						hasUnfinishedTests: true,
						loggedInAdmin: undefined,
						recommendations: [],
						cognitiveSkills: [],
						predictedAge: null
					}
				}
			});
			return () => void unmount(instance);
		}
	}));
	try {
		await page.viewport(1280, 900);
		mocks.url.pathname = '/home';
		mocks.url.searchParams = new URLSearchParams();
		const { container } = await render(AppLayout, {
			props: { data: layoutData, children: home }
		});
		const shortcut = page.getByRole('link', { name: 'ИИ-влияние' });
		await expect.element(shortcut).toHaveAttribute('href', '/ai');

		const layout = container.querySelector('.container')!;
		const nav = layout.querySelector('nav')!;
		const tallContent = document.createElement('div');
		tallContent.style.minHeight = '100vh';
		tallContent.style.flexShrink = '0';
		layout.querySelector('main')!.append(tallContent);
		await render(ScrollCue, { props: { side: 'down' } });
		const scrollCue = page.getByRole('button', { name: 'Прокрутить вниз' });
		await expect.element(scrollCue).toHaveAttribute('tabindex', '0');

		const desktop = shortcut.element().getBoundingClientRect();
		const desktopLayout = layout.getBoundingClientRect();
		expect(desktopLayout.right - desktop.right).toBeCloseTo(16);
		expect(desktopLayout.bottom - desktop.bottom).toBeCloseTo(16);
		expect(scrollCue.element().getBoundingClientRect().bottom).toBeLessThan(desktop.top);

		await page.viewport(390, 844);
		const mobile = shortcut.element().getBoundingClientRect();
		expect(mobile.left - layout.getBoundingClientRect().left).toBeCloseTo(16);
		expect(nav.getBoundingClientRect().top - mobile.bottom).toBeCloseTo(16);
		expect(scrollCue.element().getBoundingClientRect().left).toBeGreaterThan(mobile.right);
	} finally {
		await page.viewport(innerWidth, innerHeight);
	}
});

// ─── Тесты ────────────────────────────────────────────────────────────

describe('(app) layout — скрытие нижней навигации на <sm', () => {
	it('на внутренней странице раздела (<sm) навбар скрыт, а сам nav остаётся в DOM', async () => {
		await page.viewport(320, 433);
		const { container } = await mountLayout('/materials/sleep');
		const slot = getNavSlot(container);

		expect(slot.querySelector('nav.nav')).not.toBeNull();
		expect(getComputedStyle(slot).display).toBe('none');
	});

	it('граница брейкпоинта sm: 639px скрыт, 640px виден', async () => {
		const { container } = await mountLayout('/tests/munsterberg/playground');
		const slot = getNavSlot(container);

		await page.viewport(639, 900);
		expect(getComputedStyle(slot).display).toBe('none');

		await page.viewport(640, 900);
		expect(getComputedStyle(slot).display).toBe('contents');
	});

	it('на корне раздела навбар остаётся даже на 320px (иначе тупик без «Назад»)', async () => {
		await page.viewport(320, 433);
		const { container } = await mountLayout('/materials');
		const slot = getNavSlot(container);

		expect(getComputedStyle(slot).display).not.toBe('none');
	});

	it('на страницах вне разделов навбар не скрывается', async () => {
		await page.viewport(320, 433);
		const { container } = await mountLayout('/home');
		const slot = getNavSlot(container);

		expect(getComputedStyle(slot).display).not.toBe('none');
	});
});

describe('(app) layout — скрытие навбара на ИИ-потоке', () => {
	// AI-flow скрывает навбар на ВСЕХ брейкпоинтах (в отличие от <sm) —
	// проверяем на широком viewport, чтобы изолировать от мобильного скрытия
	it('/ai: nav-slot получает nav-flow-hidden (display: none), но nav остаётся в DOM', async () => {
		await page.viewport(1280, 800);
		const { container } = await mountLayout('/ai');
		const slot = getNavSlot(container);

		expect(slot.classList.contains('nav-flow-hidden')).toBe(true);
		expect(getComputedStyle(slot).display).toBe('none');
		// NavBar не выносится из DOM — только скрывается стилем
		expect(slot.querySelector('nav.nav')).not.toBeNull();
	});

	it('/tests?from=ai: навбар скрыт', async () => {
		await page.viewport(1280, 800);
		const { container } = await mountLayout('/tests', 'from=ai');
		const slot = getNavSlot(container);

		expect(slot.classList.contains('nav-flow-hidden')).toBe(true);
		expect(getComputedStyle(slot).display).toBe('none');
	});

	it('/home?from=ai: навбар скрыт', async () => {
		await page.viewport(1280, 800);
		const { container } = await mountLayout('/home', 'from=ai');
		const slot = getNavSlot(container);

		expect(slot.classList.contains('nav-flow-hidden')).toBe(true);
		expect(getComputedStyle(slot).display).toBe('none');
	});

	it('контроль: /home без query — класс nav-flow-hidden отсутствует, навбар виден', async () => {
		await page.viewport(1280, 800);
		const { container } = await mountLayout('/home');
		const slot = getNavSlot(container);

		expect(slot.classList.contains('nav-flow-hidden')).toBe(false);
		expect(getComputedStyle(slot).display).not.toBe('none');
	});
});

describe('(app) layout — devAction в баннере', () => {
	it('по умолчанию devAction равен null и кнопка в Header не рендерится', async () => {
		await page.viewport(320, 433);
		const { container } = await mountLayoutWithProbe('/home');

		expect(headerCtx).toBeDefined();
		expect(headerCtx!.devAction).toBeNull();
		// i18n: в баннере всегда есть кнопки LocaleSwitcher, поэтому проверяем
		// именно отсутствие devAction-кнопки, а не любых button в баннере.
		expect(container.querySelector('header .banner .dev-action')).toBeNull();
	});

	it('установка devAction из потомка (через контекст) рендерит кнопку с label', async () => {
		await page.viewport(1024, 768);
		const { container } = await mountLayoutWithProbe('/tests/munsterberg/playground');

		const onclick = vi.fn(() => Promise.resolve());
		headerCtx!.devAction = { label: 'Автопрохождение', onclick };
		await tick();

		const btn = getDevActionButton(container);
		expect(btn.getAttribute('aria-label')).toBe('Автопрохождение');
		expect(btn.textContent).toContain('Автопрохождение');
		expect(btn.disabled).toBe(false);

		headerCtx!.devAction = null;
		await tick();
		expect(container.querySelector('header .banner .dev-action')).toBeNull();
	});

	it('клик вызывает callback, кнопка блокируется на время pending и не даёт двойной клик', async () => {
		await page.viewport(1024, 768);
		const { container } = await mountLayoutWithProbe('/tests/munsterberg/playground');

		let resolveAction: () => void = () => {};
		const onclick = vi.fn(
			() =>
				new Promise<void>((resolve) => {
					resolveAction = resolve;
				})
		);
		headerCtx!.devAction = { label: 'Автопрохождение', onclick };
		await tick();

		const btn = getDevActionButton(container);
		await userEvent.click(btn);

		// pending: кнопка disabled, показан спиннер, повторный вызов не проходит
		expect(onclick).toHaveBeenCalledTimes(1);
		expect(btn.disabled).toBe(true);
		expect(container.querySelector('.dev-action-spinner')).not.toBeNull();

		resolveAction();
		await tick();

		expect(onclick).toHaveBeenCalledTimes(1);
		expect(btn.disabled).toBe(false);
		expect(container.querySelector('.dev-action-spinner')).toBeNull();
	});

	it('rejection в onclick сбрасывает pending: кнопка не остаётся disabled, спиннер исчезает', async () => {
		await page.viewport(1024, 768);
		const { container } = await mountLayoutWithProbe('/tests/munsterberg/playground');

		// Глотаем unhandled rejection от onclick: reject распространяется
		// наружу из handleActionClick (Svelte игнорирует returned promise),
		// а нас интересует UI-состояние после rejection, не падение рана.
		const onUnhandled = (e: PromiseRejectionEvent) => e.preventDefault();
		window.addEventListener('unhandledrejection', onUnhandled);

		try {
			const onclick = vi.fn(() => Promise.reject(new Error('boom')));
			headerCtx!.devAction = { label: 'Автопрохождение', onclick };
			await tick();

			const btn = getDevActionButton(container);
			await userEvent.click(btn);

			// Даём rejection settle: finally в handleActionClick обязан
			// сбросить pending независимо от исхода промиса.
			await tick();
			await new Promise((resolve) => setTimeout(resolve, 0));

			expect(onclick).toHaveBeenCalledTimes(1);
			expect(btn.disabled).toBe(false);
			expect(container.querySelector('.dev-action-spinner')).toBeNull();
		} finally {
			window.removeEventListener('unhandledrejection', onUnhandled);
		}
	});
});
