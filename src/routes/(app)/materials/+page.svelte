<script lang="ts">
	import RecommendationCard from '$lib/components/ui/RecommendationCard.svelte';
	import { getContext, onMount } from 'svelte';
	import { articles } from '$lib/articles';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import * as msg from '$lib/paraglide/messages.js';

	const headerContext = getContext<{ value: string }>('headerText');

	onMount(() => {
		if (headerContext) {
			headerContext.value = msg.nav_articles();
		}
	});

	/** Плюрализация минут — паттерн *_one/_few/_many (ICU-plural не поддерживается плагином). */
	function minutesLabel(n: number): string {
		if (n === 1) return msg.arts_minutes_one();
		if ([2, 3, 4].includes(n)) return msg.arts_minutes_few();
		return msg.arts_minutes_many();
	}

	function readTimeLabel(time: string): string {
		const n = Number(time);
		return msg.arts_read_time({ n: String(n), minutes: minutesLabel(n) });
	}
</script>

<main class="main flex w-full flex-col items-center justify-center-safe">
	<div class="flex w-full max-w-5xl flex-col items-center justify-center-safe gap-4 sm:gap-6">
		{#each articles as article (article.slug)}
			<RecommendationCard
				title={getLocale() === 'en' ? article.titleEn : article.title}
				text={readTimeLabel(article.time)}
				icon={article.emoji}
				goto={`/materials/${article.slug}`}
				button_text={msg.arts_read_button()}
			/>
		{/each}
	</div>
</main>
