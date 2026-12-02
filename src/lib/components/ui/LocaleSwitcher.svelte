<script lang="ts">
	// Переключатель языка (Фаза 1 i18n): с url-стратегией Paraglide setLocale
	// выполняет переход на локализованный URL (/en/... для английского;
	// baseLocale ru — без префикса) и перезагружает документ.
	import { getLocale, localizeUrl, locales, setLocale } from '$lib/paraglide/runtime';

	type Locale = (typeof locales)[number];

	const labels: Record<string, string> = {
		ru: '🇷🇺',
		en: '🇬🇧'
	};

	function switchTo(locale: Locale) {
		// Тупик paraglide (runtime.js, ветка «locale is already set»): если cookie
		// уже содержит целевую локаль, а страница осталась в другой (bfcache после
		// «назад» на не-локализованный URL, либо прошлый переход сорвался на полпути
		// и cookie успел записаться), setLocale не делает ничего — дёргаем переход
		// на локализованный URL вручную.
		const target = localizeUrl(window.location.href, { locale });
		if (
			typeof window !== 'undefined' &&
			getLocale() === locale &&
			new URL(target).pathname !== window.location.pathname
		) {
			window.location.assign(target);
			return;
		}
		setLocale(locale);
	}
</script>

<div class="flex items-center gap-1" aria-label="Язык / Language">
	{#each locales as locale (locale)}
		<button
			type="button"
			class="locale-button"
			class:active={locale === getLocale()}
			aria-pressed={locale === getLocale()}
			aria-label={locale === 'ru' ? 'Русский' : 'English'}
			onclick={() => switchTo(locale)}
			disabled={locale === getLocale()}
		>
			{labels[locale] ?? locale.toUpperCase()}
		</button>
	{/each}
</div>

<style>
	/* Компактный переключатель в шапке: стили локальные, т.к. активное
	   состояние проще держать рядом с кнопками, а не в глобальном Tailwind-слое. */
	.locale-button {
		padding: 0.25rem 0.5rem;
		border: none;
		border-radius: var(--radius-lg, 0.5rem);
		background-color: transparent;
		color: inherit;
		font-size: 0.8rem;
		font-weight: 500;
		line-height: 1rem;
		cursor: pointer;
		transition:
			background-color 0.2s ease-in,
			color 0.2s ease-in;
	}

	.locale-button:hover:not(:disabled) {
		background-color: #4286f41b;
	}

	.locale-button:disabled,
	.locale-button.active {
		background-color: #4286f438;
		font-weight: var(--font-weight-bold, 700);
		cursor: default;
	}
</style>
