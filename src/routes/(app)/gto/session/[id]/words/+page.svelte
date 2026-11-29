<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import AttemptExit from '$lib/components/ui/AttemptExit.svelte';
	import Toast from '$lib/components/ui/Toast.svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { PathnameWithSearchOrHash } from '$app/types';
	import { computeRemainingMs } from '$lib/gto/words-cooldown';
	import { getContext, onMount } from 'svelte';
	import TextInput from '$lib/components/ui/login-form/TextInput.svelte';

	let { data } = $props();

	let wordInputs = $state<string[]>([]);
	let started = $state(false);
	let saved = $state(false);
	$effect(() => {
		// сброс при переходе между сессиями — компонент переиспользуется
		const wordCount = data.wordCount;
		wordInputs = Array(wordCount).fill('');
		started = false;
		saved = false;
	});
	let isSubmitting = $state(false);
	let toastMessage = $state<string | null>(null);
	let toastType = $state<'error' | 'success' | 'info'>('info');

	// ─── Cooldown before word input (long-term memory check) ───────────

	let nowMs = $state(Date.now());

	$effect(() => {
		// lastResultAt — реактивная зависимость: при переходе между сессиями
		// (компонент переиспользуется) эффект перезапускается с новым интервалом
		const lastResultAt = data.lastResultAt;

		const interval = setInterval(() => {
			nowMs = Date.now();
			if (computeRemainingMs(lastResultAt, nowMs) <= 0) {
				clearInterval(interval);
			}
		}, 1000);

		return () => clearInterval(interval);
	});

	const secondsRemaining = $derived(
		Math.ceil(computeRemainingMs(data.lastResultAt, nowMs) / 1000)
	);
	const cooldownMinutes = $derived(Math.ceil(secondsRemaining / 60));
	const cooldownMinutesLabel = $derived(
		cooldownMinutes === 1 ? 'минуту' : [2, 3, 4].includes(cooldownMinutes) ? 'минуты' : 'минут'
	);
	const countdownLabel = $derived(
		`${String(Math.floor(secondsRemaining / 60)).padStart(2, '0')}:${String(secondsRemaining % 60).padStart(2, '0')}`
	);

	// resolve() возвращает ResolvedPathname (plain string) — сужаем до типа
	// goto-пропа Button (PathnameWithSearchOrHash), как это сделано в самом Button.svelte
	const questionaryUrl = (resolve('/questionary') + '?gto=false') as PathnameWithSearchOrHash;

	async function submitWords() {
		isSubmitting = true;

		try {
			const response = await fetch(`/gto/session/${data.sessionId}/words`, {
				method: 'POST',
				body: JSON.stringify({
					words: wordInputs.map((w) => w.toLowerCase().replace(/ё/g, 'е'))
				}),
				headers: { 'Content-Type': 'application/json' }
			});
			if (!response.ok) {
				const err = await response.json().catch(() => null);
				throw new Error(err?.error || 'Не удалось сохранить слова. Попробуйте снова.');
			}
			saved = true;
			await goto(resolve('/gto'), { invalidateAll: true });
		} catch (error) {
			toastMessage =
				error instanceof TypeError || !(error instanceof Error)
					? 'Не удалось сохранить слова. Попробуйте снова.'
					: error.message;
			toastType = 'error';
		} finally {
			isSubmitting = false;
		}
	}

	const headerContext = getContext<{ value: string }>('headerText');

	onMount(() => {
		if (headerContext) {
			headerContext.value = 'Последовательность слов';
		}
	});
</script>

<!-- <section class="banner">
	<h1 class="text-center text-2xl font-bold">Последовательность слов</h1>
	<p class="text-gray-400">{data.sessionName}</p>
	{#if !data.hasWordSet}
		<p class="text-sm text-yellow-400">
			Сет слов ещё не назначен — введите слова, и результат будет посчитан после назначения
		</p>
	{/if}
</section> -->

<main class="main flex w-full flex-col items-center gap-4">
	<AttemptExit
		back={resolve('/gto')}
		required={started}
		canLeave={!started || saved}
		discard={() => {}}
	/>
	<div class="flex w-full flex-1 flex-col items-center justify-center gap-4">
		{#if secondsRemaining > 0}
			<!-- Ожидание перед вводом слов — проверка долгосрочной памяти -->
			<div
				class="flex w-full max-w-xs flex-col items-center gap-4 rounded-xl bg-white px-6 py-8 ring-1 ring-gray-600"
			>
				<p class="text-6xl font-bold tabular-nums sm:text-7xl">{countdownLabel}</p>
				<p class="text-center text-sm text-gray-600">
					Отдохните от тестов и займитесь другими делами — слова можно будет ввести через
					{cooldownMinutes}
					{cooldownMinutesLabel}, чтобы проверить долгосрочную память
				</p>
				<Button color="green" goto={questionaryUrl}
					>Пока отдыхаете — заполните анкету</Button
				>
			</div>
		{:else if !started}
			<h1>Последовательность слов</h1>
			<Button color="green" onclick={() => (started = true)}>Готов</Button>
		{:else}
			<div class="flex w-full max-w-xs flex-col gap-3">
				{#each Array.from({ length: wordInputs.length }, (_, i) => i) as i (i)}
					<div class="flex flex-col gap-1">
						<label for="word-{i}" class="text-sm text-gray-600">{i + 1}-е слово</label>
						<!-- <input
						id="word-{i}"
						type="text"
						bind:value={wordInputs[i]}
						class="rounded-lg bg-gray-800 px-3 py-2 ring-1 ring-gray-600 outline-none focus:ring-blue-500"

					/> -->
						<TextInput
							id="word-{i}"
							bind:value={wordInputs[i]}
							placeholder="Введите слово"
						/>
					</div>
				{/each}

				<Button
					color="green"
					onclick={submitWords}
					disabled={isSubmitting || wordInputs.some((w) => !w.trim())}
				>
					{isSubmitting ? 'Отправка...' : 'Отправить'}
				</Button>
			</div>
		{/if}
	</div>
</main>

{#if toastMessage}
	<Toast message={toastMessage} type={toastType} onDismiss={() => (toastMessage = null)} />
{/if}
